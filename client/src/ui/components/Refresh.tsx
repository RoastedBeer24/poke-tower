// 포켓리프레 (game/refresh.ts): pet a box Pokemon (drag over it), feed it a treat from the farm, play ball. Friendship
// only: hearts, its reactions, the diary and two ribbons. Opened from the X menu (pick any box Pokemon) or the box.
import { poffinsOf } from '../../game/poffin';
import { useEffect, useRef, useState } from 'react';
import { Modal } from './bits';
import { Kbd } from './Kbd';
import { Sprite } from './Sprite';
import { useMeta } from './games/frame';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { mini } from '../miniFx';
import { koSpecies, species } from '../../game/dex';
import { iga, eul } from '../../game/battle/josa';
import { storageOf } from '../../game/storage';
import { homeOf, haveGood, goodIcon, GOOD_NAME } from '../../game/home';
import { FLAVOR_KO } from '../../game/games/cafe';
import { TREATS, REFRESH_DAY, heartsOf, leftToday, refresh, refreshLine, tasteOf, type RefreshAct, type RefreshResult } from '../../game/refresh';
import type { GoodId } from '../../game/home';

interface Pop { id: number; x: number; y: number; t: string }

export function RefreshWindow({ uid: start, onClose }: { uid?: string; onClose: () => void }) {
  const meta = useMeta();
  const mons = storageOf(structuredClone(meta)).mons.filter(m => !m.trialDay);
  const [uid, setUid] = useState(start ?? mons[0]?.uid);
  const mon = mons.find(m => m.uid === uid);
  const [line, setLine] = useState('');
  const [hop, setHop] = useState(0);
  const [pops, setPops] = useState<Pop[]>([]);
  const stage = useRef<HTMLDivElement>(null);
  const stroke = useRef({ down: false, dist: 0, last: 0, x: 0, y: 0 });
  const popId = useRef(0);
  const h = homeOf(structuredClone(meta));
  useEffect(() => { setLine(''); }, [uid]);
  if (!mon) return <Modal title="💗 포켓리프레" onClose={onClose}><p className="muted">박스에 포켓몬이 없어요. 스카우트에서 포켓몬을 데려와 보세요.</p></Modal>;
  const name = mon.nickname ?? koSpecies(mon.species);
  const hearts = heartsOf(mon.friendship), left = leftToday(mon);
  const pop = (t: string, x?: number, y?: number) => {
    const b = stage.current, id = ++popId.current;
    const px = x ?? (b ? b.clientWidth / 2 : 120), py = y ?? (b ? b.clientHeight / 2 - 30 : 80);
    setPops(p => [...p.slice(-12), { id, x: px + (Math.random() - 0.5) * 30, y: py, t }]);
    setTimeout(() => setPops(p => p.filter(q => q.id !== id)), 1100);
  };
  const act = (a: RefreshAct, good?: GoodId | `poffin:${string}`, at?: [number, number]) => {
    let r: RefreshResult | null = null;
    updateSlot(s => { const m = storageOf(s.meta).mons.find(x => x.uid === uid); if (m) r = refresh(s.meta, m, a, good); });
    const res = r as RefreshResult | null;
    if (!res) { sfx('error'); return; }
    setHop(n => n + 1);
    pop(res.taste === 'disliked' ? '💧' : '💗', at?.[0], at?.[1]);
    if (a !== 'pet' || res.newHeart) setLine(refreshLine(name, a, res, iga) + (res.capped ? ' (오늘은 더 친해지기 어려울 것 같다.)' : ''));
    if (res.newHeart) { mini.sound('achieve'); pop('✨'); setLine(`${iga(name)} 마음을 더 열어 주었다! ♥${res.hearts}`); }
    else if (a !== 'pet') sfx('confirm');
    if (res.ribbon) setTimeout(() => setLine(`${iga(name)} ${eul(res.ribbon!)} 받았다!`), 900);
  };
  // petting: drag over it; every ~60 px stroked (at most every 0.35 s) counts once
  const move = (e: React.PointerEvent) => {
    const s = stroke.current;
    if (!s.down) return;
    s.dist += Math.hypot(e.clientX - s.x, e.clientY - s.y); s.x = e.clientX; s.y = e.clientY;
    const now = performance.now();
    if (s.dist > 60 && now - s.last > 350) {
      s.dist = 0; s.last = now;
      const b = stage.current!.getBoundingClientRect();
      act('pet', undefined, [e.clientX - b.left, e.clientY - b.top - 20]);
    }
  };
  const treats = TREATS.filter(t => haveGood(h, t.good) > 0);
  const poffins = [...poffinsOf(meta)].sort((a, b) => b.lv - a.lv);
  return (
    <Modal title="💗 포켓리프레" className="wide" help="refresh" onClose={onClose}>
      <div className="row" style={{ gap: 12, alignItems: 'stretch', flexWrap: 'wrap' }}>
        <div className="col" style={{ gap: 4, maxHeight: 420, overflowY: 'auto', minWidth: 150 }}>
          {mons.map(m => (
            <button key={m.uid} className={`btn small${m.uid === uid ? ' primary' : ''}`} style={{ justifyContent: 'flex-start', gap: 6 }} onClick={() => setUid(m.uid)}>
              <img src={iconOf(m.species)} alt="" width={32} height={24} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />
              <span style={{ flex: 1, textAlign: 'left' }}>{m.nickname ?? koSpecies(m.species)}</span>
              <span style={{ color: '#ff6f9a', fontSize: 11 }}>{'♥'.repeat(heartsOf(m.friendship))}</span>
            </button>
          ))}
        </div>
        <div className="col" style={{ gap: 8, flex: 1, minWidth: 280 }}>
          <div className="spread">
            <b>{name}</b>
            <span style={{ color: '#ff6f9a', letterSpacing: 2 }}>{'♥'.repeat(hearts)}<span style={{ opacity: 0.3 }}>{'♥'.repeat(5 - hearts)}</span></span>
          </div>
          <div ref={stage} className="refresh-stage" style={{ position: 'relative', height: 220, borderRadius: 10, background: 'linear-gradient(#bfe6ff, #e9f7d8 70%, #cde6a8)', overflow: 'hidden', cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
            onPointerDown={e => { stroke.current = { ...stroke.current, down: true, dist: 0, x: e.clientX, y: e.clientY }; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); }}
            onPointerUp={() => { stroke.current.down = false; }} onPointerLeave={() => { stroke.current.down = false; }} onPointerMove={move}>
            <div key={hop} className={hop ? 'refresh-hop' : ''} style={{ position: 'absolute', left: '50%', bottom: 18, transform: 'translateX(-50%)' }}>
              <Sprite species={mon.species} shiny={mon.shiny} size={150} />
            </div>
            {pops.map(p => <span key={p.id} className="refresh-pop" style={{ position: 'absolute', left: p.x, top: p.y, fontSize: 22, pointerEvents: 'none' }}>{p.t}</span>)}
          </div>
          <div className="box" style={{ fontSize: 13, minHeight: 38 }}>{line || `${eul(name)} 쓰다듬어 보세요. (포켓몬 위를 마우스로 문지르기)`}</div>
          <div className="spread" style={{ fontSize: 12 }}>
            <span className="muted">오늘 더 친해질 수 있는 만큼: {left} / {REFRESH_DAY}</span>
            <button className="btn small" data-numkeys onClick={() => act('ball')}><Kbd k="1" />⚾ 공 놀이</button>
          </div>
          <div className="col" style={{ gap: 4 }}>
            <b style={{ fontSize: 13 }}>간식 주기</b>
            {poffins.length > 0 && <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {poffins.slice(0, 8).map(p => {
                const taste = p.f[0] ? tasteOf(mon, p.f[0]) : 'disliked';
                return <button key={p.id} className="btn small" title={p.f.map(f => FLAVOR_KO[f]).join(' · ') || '맛이 없다'} onClick={() => act('treat', `poffin:${p.id}`)}>🧁 {p.name} Lv.{p.lv}{taste === 'liked' ? ' 😋' : taste === 'disliked' ? ' 😖' : ''}</button>;
              })}
              {poffins.length > 8 && <span className="muted" style={{ fontSize: 12 }}>외 {poffins.length - 8}개</span>}
            </div>}
            {!treats.length && <span className="muted" style={{ fontSize: 12 }}>간식이 없어요. 농장에서 열매 · 꿀 · 딸기 · 잼 · 허브차 같은 것을 거둬 오세요.</span>}
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {treats.map(t => {
                const taste = tasteOf(mon, t.flavor);
                return (
                  <button key={t.good} className="btn small" title={`${FLAVOR_KO[t.flavor]}${taste === 'liked' ? ' · 좋아하는 맛' : taste === 'disliked' ? ' · 싫어하는 맛' : ''}`} onClick={() => act('treat', t.good)}>
                    <img src={goodIcon(t.good)} alt="" width={22} height={22} style={{ imageRendering: 'pixelated' }} />
                    {GOOD_NAME[t.good]} ×{haveGood(h, t.good)}{taste === 'liked' ? ' 😋' : taste === 'disliked' ? ' 😖' : ''}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
const iconOf = (sp: string) => { const n = species(sp).num, PK = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/'; return n <= 809 ? `${PK}versions/generation-vii/icons/${n}.png` : `${PK}${n}.png`; };
