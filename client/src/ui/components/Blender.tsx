// 포켓블럭 (해송 콘테스트 회장, the berry blender lady): put in a berry, two helpers add theirs, and press when the
// spinning blender's marker passes the top (Emerald's berry blender graphics, public/contest). Good timing spins it
// faster: a stronger, smoother Pokéblock. Then feed blocks to your Pokémon to raise their contest conditions.
import { useEffect, useRef, useState } from 'react';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Modal } from './bits';
import { Kbd } from './Kbd';
import { Sprite } from './Sprite';
import { koSpecies } from '../../game/dex';
import { itemName, bagOf } from '../../game/asdalBag';
import { blend, blendable, blocksOf, feed, condOf, CATS, CAT_KO, type Block } from '../../game/contest';
import { keyFor, keyOf } from '../keymap';

const BASE = import.meta.env.BASE_URL + 'contest/';
const useMeta = () => useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
const HELPERS = ['oranberry', 'pechaberry', 'cheriberry', 'chestoberry', 'rawstberry'];
const SPIN_MS = 15000;

export function Blender({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [tab, setTab] = useState<'make' | 'feed'>('make');
  const [berry, setBerry] = useState<string | null>(null);
  const [made, setMade] = useState<Block | null>(null);
  const [pick, setPick] = useState<number | null>(null);
  const bag = meta.asdal?.bag ?? {};
  const berries = Object.entries(bag).filter(([id, n]) => blendable(id) && n > 0);
  const blocks = meta.asdal?.blocks ?? [];
  if (berry) return <Spin berry={berry} onDone={(b, speed) => {
    updateSlot(s => { const bg = bagOf(s.meta); bg[berry] = Math.max(0, (bg[berry] ?? 0) - 1); const list = blocksOf(s.meta); if (list.length < 40) list.push(b); });
    sfx(speed > 0.6 ? 'level' : 'confirm');
    setMade(b);
    setBerry(null);
  }} />;
  return (
    <Modal title="포켓블럭" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 6 }}>
          <button className={`btn small${tab === 'make' ? ' primary' : ''}`} onClick={() => setTab('make')}>블럭 만들기</button>
          <button className={`btn small${tab === 'feed' ? ' primary' : ''}`} onClick={() => setTab('feed')}>먹이기 ({blocks.length})</button>
        </div>
        {tab === 'make' && (
          <>
            <span className="muted" style={{ fontSize: 13 }}>열매를 하나 넣으면 두 사람이 함께 돌려 줍니다. 표시가 맨 위를 지날 때 맞춰 누르면 블렌더가 빨라져 더 좋은 블럭이 나와요.</span>
            {made && <span>방금 만든 블럭: <BlockIcon b={made} /> {blockText(made)}</span>}
            {berries.length ? berries.map(([id, n]) => (
              <button key={id} className="btn" onClick={() => { setMade(null); setBerry(id); }}>{itemName(id)} 넣기 <span className="muted">({n}개)</span></button>
            )) : <span className="muted">블렌더에 넣을 열매가 없다. 열매나무에서 따 오자.</span>}
          </>
        )}
        {tab === 'feed' && (
          <>
            {blocks.length ? (
              <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                {blocks.map((b, i) => (
                  <button key={i} className={`btn small${pick === i ? ' primary' : ''}`} title={blockText(b)} onClick={() => setPick(i)}><BlockIcon b={b} /> {blockText(b)}</button>
                ))}
              </div>
            ) : <span className="muted">포켓블럭이 없다.</span>}
            {pick !== null && blocks[pick] && (meta.storage?.mons ?? []).map(m => {
              const c = condOf(structuredClone(m));
              return (
                <div key={m.uid} className="row" style={{ gap: 8, alignItems: 'center' }}>
                  <Sprite species={m.species} shiny={m.shiny} size={40} />
                  <span className="grow" style={{ fontSize: 12 }}>{m.nickname ?? koSpecies(m.species)} · {CATS.map(k => `${CAT_KO[k]} ${c[k]}`).join(' · ')} · 윤기 {c.sheen}</span>
                  <button className="btn small" disabled={c.sheen >= 255} onClick={() => {
                    let ok = false;
                    updateSlot(s => { const mm = s.meta.storage?.mons.find(x => x.uid === m.uid); const list = blocksOf(s.meta); if (mm && list[pick]) { ok = feed(mm, list[pick]); if (ok) list.splice(pick, 1); } });
                    if (ok) { sfx('heal'); toast(`${m.nickname ?? koSpecies(m.species)}에게 포켓블럭을 먹였다. 맛있게 먹었다!`); setPick(null); }
                    else toast('배가 불러서 더 먹지 못한다.');
                  }}>{c.sheen >= 255 ? '배부름' : '먹이기'}</button>
                </div>
              );
            })}
          </>
        )}
      </div>
    </Modal>
  );
}

const blockText = (b: Block) => CATS.filter(k => b[k] > 0).map(k => `${CAT_KO[k]}+${b[k]}`).join(' ') + ` (부드러움 ${b.feel})`;
function BlockIcon({ b }: { b: Block }) {
  return <img src={`${BASE}block_${b.color}.png`} alt="" style={{ width: 16, height: 16, imageRendering: 'pixelated', verticalAlign: 'middle' }} />;
}

/** The blender itself: the centre spins, press when its pointer is at the top. */
function Spin({ berry, onDone }: { berry: string; onDone: (b: Block, speed: number) => void }) {
  const st = useRef({ angle: 0, rpm: 0.35, start: performance.now(), hits: [] as number[], msg: '', msgAt: 0 });
  const [, force] = useState(0);
  const helpers = useRef([HELPERS[Math.floor(Math.random() * HELPERS.length)], HELPERS[Math.floor(Math.random() * HELPERS.length)]]);
  const press = () => {
    const s = st.current;
    const a = ((s.angle % 360) + 360) % 360, d = Math.min(a, 360 - a);
    const v = d < 14 ? 1 : d < 34 ? 0.6 : 0;
    s.hits.push(v);
    s.rpm = Math.max(0.25, Math.min(1.6, s.rpm + (v === 1 ? 0.12 : v ? 0.05 : -0.08)));
    s.msg = v === 1 ? '최고!' : v ? '좋아!' : '아쉽다…';
    s.msgAt = performance.now();
    sfx(v ? 'hit' : 'weak');
  };
  useEffect(() => {
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      const s = st.current;
      s.angle += s.rpm * 360 * ((now - last) / 1000);
      last = now;
      if (now - s.start >= SPIN_MS) {
        const speed = Math.min(1, (s.rpm - 0.25) / 1.2);
        onDone(blend([berry, ...helpers.current], speed), speed);
        return;
      }
      force(n => n + 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const kd = (e: KeyboardEvent) => { if ((e.key === ' ' || keyOf(e) === keyFor('A') || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(); } };
    window.addEventListener('keydown', kd);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const s = st.current, left = Math.max(0, SPIN_MS - (performance.now() - s.start));
  return (
    <Modal title="열매 블렌더" onClose={() => undefined}>
      <div className="col" style={{ gap: 8, alignItems: 'center' }}>
        <span className="muted" style={{ fontSize: 13 }}>{itemName(berry)} + {helpers.current.map(itemName).join(' + ')} · 남은 시간 {Math.ceil(left / 1000)}초</span>
        <div style={{ position: 'relative', width: 256, height: 256 }} onPointerDown={press}>
          <img src={`${BASE}blender_center.png`} alt="" style={{ position: 'absolute', inset: 0, width: 256, height: 256, imageRendering: 'pixelated', transform: `rotate(${s.angle}deg) scale(1.6)` }} />
          <div style={{ position: 'absolute', left: 112, top: -6, width: 32, height: 32, background: `url(${BASE}blender_arrow.png) 0 0 / 32px 128px`, imageRendering: 'pixelated' }} />
          {performance.now() - s.msgAt < 600 && <b style={{ position: 'absolute', left: 0, right: 0, top: 110, textAlign: 'center', fontSize: 22, textShadow: '0 0 4px #000', color: '#fff' }}>{s.msg}</b>}
        </div>
        <span>회전 속도 {Math.round(s.rpm * 100)} RPM</span>
        <button className="btn primary" onClick={press}><Kbd k="Space" />지금!</button>
      </div>
    </Modal>
  );
}
