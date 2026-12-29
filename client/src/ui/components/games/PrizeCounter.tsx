// 게임코너 경품 교환소 + 캡슐 머신 (game/games/gp.ts): GP earned in the Game Corner's games turns into prizes, or spins the
// capsule machine (furniture, a little GP back, or 꽝; repeats become pieces traded for a capsule prize you choose).
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Modal } from '../bits';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { toast } from '../../store';
import { useTab } from '../../remember';
import { useMeta } from './frame';
import { useBeat, BEAT } from '../../beat';
import { BeatBanner } from '../BeatBanner';
import { holdInput } from '../../inputGuard';
import { mini } from '../../miniFx';
import { eul } from '../../../game/battle/josa';
import { DECOR } from '../../../game/home';
import { CATCH_BALLS, type BallId } from '../../../game/catch';
import { cardFrame } from '../../../game/cardThemes';
import { PRIZES, CAPSULE_GP, CAPSULE_SWAP, CAPSULE_DECOR, CAPSULE_ODDS, gpOf, prizeOwned, takePrize, spinCapsule, swapPieces, type Prize, type Capsule } from '../../../game/games/gp';
import { askYes } from '../../ask';
import { useCardTable } from './cardTable';

/* the machine as a solid thing (from 그래픽 「보통」 up) */
const CapsuleStage = lazy(() => import('./Capsule3d').then(m => ({ default: m.CapsuleStage })));
const BASE = import.meta.env.BASE_URL;
function DecorPic({ id, size = 30 }: { id: string; size?: number }) {
  const d = DECOR[id];
  if (!d) return null;
  const k = Math.min(size / d.w, size / d.h);
  return <span aria-hidden="true" style={{ width: size, height: size, display: 'grid', placeItems: 'center', flex: 'none' }}>
    <span style={{ width: d.w * k, height: d.h * k, background: `url(${BASE}town/chars/${id}.png) 0 0 / ${d.w * d.frames * k}px ${d.h * k}px`, imageRendering: 'pixelated' }} />
  </span>;
}
function PrizePic({ p }: { p: Prize }) {
  if (p.kind === 'decor') return <DecorPic id={p.key} />;
  if (p.kind === 'ball') return <img src={`${BASE}catch/${CATCH_BALLS[p.key as BallId].item}.png`} alt="" width={30} height={30} style={{ imageRendering: 'pixelated', flex: 'none', objectFit: 'contain' }} />;
  if (p.kind === 'wall') return <img src={`${BASE}box/${p.key}.png`} alt="" width={40} style={{ imageRendering: 'pixelated', flex: 'none' }} />;
  return <span style={{ width: 40, height: 26, borderRadius: 6, background: cardFrame(p.key).bg, flex: 'none', boxShadow: cardFrame(p.key).glow }} />;
}

export function PrizeCounter({ onClose, at }: { onClose: () => void; /** opened from the machine itself */ at?: 'capsule' }) {
  const meta = useMeta(), gp = gpOf(meta);
  const [tab, setTab] = useTab<'prize' | 'capsule'>('prizes', 'prize', v => v === 'prize' || v === 'capsule');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (at) setTab(at); }, []);
  const [last, setLast] = useState<Capsule | null>(null);
  const [spinning, setSpinning] = useState(false);
  const beat = useBeat(), d3 = useCardTable(), /** the GP shown while the capsule rolls (what is in it is in the save already) */ [held, hold] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => { clearTimeout(timer.current); }, []);
  const take = async (p: Prize) => {
    if (!(await askYes(`${p.gp.toLocaleString()} GP로 ${eul(p.name)} 받을까요?`))) return;
    let why = '';
    updateSlot(s => { why = takePrize(s.meta, p.id); });
    if (why) { sfx('error'); toast(why); } else { sfx('buy'); mini.sound('find'); toast(`${eul(p.name)} 받았다!${p.kind === 'decor' ? ' (마이 하우스 꾸미기에서 놓을 수 있어요)' : ''}`); }
  };
  const won = useRef<Capsule | null>(null), /** (the save changes a moment before the window knows) */ turning = useRef(false), [by, setBy] = useState(0), solid = d3.on && !d3.still;
  /** the GP go in: what is in the capsule is in the save from now on, told once it is open */
  const pay = () => {
    let r: Capsule | string = ''; turning.current = true;
    updateSlot(s => { r = spinCapsule(s.meta); });
    if (typeof r === 'string') { turning.current = false; sfx('error'); toast(r); return false; }
    won.current = r as Capsule; setSpinning(true); setLast(null); hold(gp - CAPSULE_GP); return true;
  };
  const told = () => {
    const res = won.current; if (!res) return; won.current = null; turning.current = false;
    setSpinning(false); hold(null); setLast(res); holdInput(300);
    if (res.k === 'decor') { mini.sound(res.dup ? 'card' : 'find'); sfx(res.dup ? 'select' : 'level'); }
    else if (res.k === 'gp') sfx('confirm');
    else sfx('error');
  };
  const spin = () => {
    if (solid) { setBy(n => n + 1); return; }
    if (spinning || beat.busy() || !pay()) return;
    mini.sound('spin'); beat.start(BEAT.step, '캡슐이 굴러 나온다…');
    timer.current = setTimeout(told, BEAT.step);
  };
  const swap = async (id: string) => {
    if (!(await askYes(`캡슐 조각 ${CAPSULE_SWAP}개로 ${eul(DECOR[id]!.name)} 받을까요?`))) return;
    let why = '';
    updateSlot(s => { why = swapPieces(s.meta, id); });
    if (why) { sfx('error'); toast(why); } else { sfx('buy'); toast(`${eul(DECOR[id]!.name)} 받았다!`); }
  };
  const capNow = meta.capsule ?? { got: [], pieces: 0 }, before = useRef(capNow); if (!spinning && !turning.current) before.current = capNow; const cap = before.current;
  return (
    <Modal title="경품 교환소" className="wide" onClose={spinning ? undefined : onClose} help="prizes">
      <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
        <b style={{ fontSize: 16 }}>🎟️ {(held ?? gp).toLocaleString()} GP</b>
        <span className="muted" style={{ fontSize: 12 }}>게임코너의 게임과 게임기를 할 때마다 GP가 쌓여요 (건 TP 100마다 1 GP, 무료 게임은 결과에 따라). TP로는 살 수 없어요.</span>
      </div>
      <div className="row" style={{ gap: 6 }}>
        <button className={'btn small' + (tab === 'prize' ? ' primary' : '')} disabled={spinning} onClick={() => setTab('prize')}>경품 교환</button>
        <button className={'btn small' + (tab === 'capsule' ? ' primary' : '')} onClick={() => setTab('capsule')}>캡슐 머신</button>
      </div>
      {tab === 'prize' && (
        <div className="pc-grid2" data-numkeys>
          {PRIZES.map(p => {
            const own = prizeOwned(meta, p);
            return (
              <div key={p.id} className="card row" style={{ gap: 8, alignItems: 'center', padding: 8 }}>
                <PrizePic p={p} />
                <div className="col grow" style={{ gap: 0 }}><b>{p.name}</b>
                  <span className="muted" style={{ fontSize: 12 }}>{p.kind === 'decor' ? `게임코너에서만 받는 가구 · 가짐 ${meta.home?.decor[p.key] ?? 0}` : p.kind === 'ball' ? `가짐 ${meta.catchBalls?.[p.key as BallId] ?? 0}개` : p.kind === 'wall' ? '포켓몬 박스에서 고를 수 있어요' : '트레이너 카드에서 고를 수 있어요'}</span>
                </div>
                <button className="btn small primary" data-num disabled={own || gp < p.gp} onClick={() => take(p)}>{own ? '받음' : `${p.gp.toLocaleString()} GP`}</button>
              </div>
            );
          })}
        </div>
      )}
      {tab === 'capsule' && (
        <div className="col" style={{ gap: 8 }}>
          <span className="muted" style={{ fontSize: 12 }}>한 번에 {CAPSULE_GP} GP. 인형·쿠션이 {Math.round(CAPSULE_ODDS.decor * 100)}%, GP가 조금 돌아오는 캡슐이 {Math.round(CAPSULE_ODDS.gp * 100)}%, 나머지는 꽝이에요. 이미 가진 가구가 나오면 캡슐 조각이 되고, 조각 {CAPSULE_SWAP}개로 원하는 캡슐 가구를 골라 받을 수 있어요.</span>
          {d3.on && <Suspense fallback={<div className="cz-3d capsule" />}><CapsuleStage pay={pay} told={told} by={by} still={d3.still} fail={() => { d3.fail(); told(); }} prize={spinning || !last || d3.still ? null : last.k === 'decor' ? <DecorPic id={last.id} size={56} /> : last.k === 'gp' ? <b>+{last.n} GP</b> : <b>꽝…</b>} /></Suspense>}
          <div className="row" style={{ gap: 12, alignItems: 'center' }}>
            <button className="btn primary" disabled={solid ? !spinning && gp < CAPSULE_GP : spinning || beat.busy() || gp < CAPSULE_GP} onClick={spin} data-numkeys>{solid && spinning ? '저절로 돌리기' : `캡슐 돌리기 (${CAPSULE_GP} GP)`}</button>
            <span>캡슐 조각 <b>{cap.pieces}</b> / {CAPSULE_SWAP} · 모은 가구 {cap.got.length} / {CAPSULE_DECOR.length}</span>
          </div>
          {!solid && <BeatBanner beat={beat} />}
          <div className="card row" style={{ gap: 10, alignItems: 'center', minHeight: 56, padding: 10 }}>
            {spinning ? <span className="pulse">{solid ? '손잡이를 끝까지 돌리고, 나온 캡슐을 눌러 여세요.' : '덜컹덜컹…'}</span>
              : !last ? <span className="muted">{solid ? '손잡이를 잡고 시계 방향으로 한 바퀴 돌려 보세요!' : '손잡이를 돌려 보세요!'}</span>
              : last.k === 'decor' ? <><DecorPic id={last.id} size={40} /><b>{DECOR[last.id]!.name}</b><span className="muted">{last.dup ? '이미 가지고 있어서 캡슐 조각 1개가 되었다.' : '새 가구! 마이 하우스 꾸미기에서 놓을 수 있어요.'}</span></>
              : last.k === 'gp' ? <b>🎟️ {last.n} GP가 들어 있었다!</b>
              : <span>텅 빈 캡슐… 꽝이다.</span>}
          </div>
          {cap.pieces >= CAPSULE_SWAP && (
            <div className="col" style={{ gap: 6 }}>
              <b style={{ fontSize: 13 }}>조각으로 바꾸기</b>
              <div className="row wrap" style={{ gap: 6 }}>
                {CAPSULE_DECOR.map(id => (
                  <button key={id} className="btn small row" style={{ gap: 4 }} onClick={() => swap(id)}><DecorPic id={id} size={22} />{DECOR[id]!.name}{cap.got.includes(id) ? '' : ' ✦'}</button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
