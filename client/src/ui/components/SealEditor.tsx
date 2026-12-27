// 볼 꾸미기: Platinum's Ball Capsule screen. The ball on the left (drag stickers, right click or Del takes one off), the sticker case on the right,
// a stage under the ball where the send-out can be watched. Rules in game/seals.ts, effects in ui/sealFx.ts.
import { useEffect, useRef, useState } from 'react';
import { Modal } from './bits';
import { Sprite } from './Sprite';
import { useMeta } from './games/frame';
import { useTab } from '../remember';
import { ballSheet } from '../../game/balls';
import { SEALS, SEAL_FAMS, SEAL_MAX, KIT_MAX, buySeals, cleanSeals, hasSeal, onBall, sealDef, sealsOf, setSeals, type Seal } from '../../game/seals';
import { koSpecies } from '../../game/dex';
import { storageOf } from '../../game/storage';
import type { Mon } from '../../game/types';
import { playSeals, preloadSeals } from '../sealFx';
import { sfx } from '../audio';
import { toast } from '../store';
import { updateSlot } from '../save';
import type { Meta } from '../../game/types';
import { askYes, askLine } from '../ask';

const act = (fn: (m: Meta) => boolean | void, ok: string) => {
  let done: boolean | void = false;
  updateSlot(s => { done = fn(s.meta); });
  if (done === false) { sfx('error'); return; }
  sfx('confirm'); toast(ok);
};

const R = 132; // the ball's radius on screen
/** One sticker's picture. */
export function SealPic({ id, size = 48 }: { id: string; size?: number }) {
  const i = sealDef(id)?.i ?? 0, k = size / 24;
  return <span aria-hidden style={{ display: 'inline-block', width: size, height: size, flex: 'none', imageRendering: 'pixelated', background: `url(${import.meta.env.BASE_URL}balls/seals.png) -${(i % 16) * size}px -${Math.floor(i / 16) * size}px / ${16 * 24 * k}px auto no-repeat` }} />;
}

export function SealEditor({ mon, onClose }: { mon: Mon | null; onClose: () => void }) {
  const meta = useMeta();
  const save = sealsOf(meta);
  const cur = (mon ? mon.seals : save.all) ?? [];
  const [seals, setS] = useState<Seal[]>(() => cur.map(s => [...s] as Seal));
  const [sel, setSel] = useState(-1);
  const [fam, setFam] = useTab('seals', SEAL_FAMS[0]!, v => SEAL_FAMS.includes(v));
  const [busy, setBusy] = useState(false);
  const face = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const dirty = JSON.stringify(seals) !== JSON.stringify(cur);
  const missing = [...new Set(seals.map(s => s[0]))].filter(id => !hasSeal(meta, id));
  const cost = (ids: string[]) => ids.reduce((n, id) => n + (sealDef(id)?.price ?? 0), 0);
  const list = SEALS.filter(s => s.fam === fam);
  const unowned = list.filter(s => !hasSeal(meta, s.id)).map(s => s.id);
  const name = mon ? String(mon.nickname ?? koSpecies(mon.species)) : '모든 포켓몬';

  useEffect(() => preloadSeals(seals), [seals]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.key === 'Delete' || e.key === 'Backspace') && sel >= 0 && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); drop(sel); } };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  });
  const drop = (i: number) => { setS(a => a.filter((_, j) => j !== i)); setSel(-1); };
  const add = (id: string) => {
    if (seals.length >= SEAL_MAX) return;
    // The next free place round the ball: the first in the middle, the rest in a ring.
    const spots: [number, number][] = [[0, 0], ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7 - 0.25) * Math.PI * 2; return onBall(Math.cos(a) * 64, Math.sin(a) * 64); })];
    const at = spots.find(([x, y]) => !seals.some(s => Math.hypot(s[1] - x, s[2] - y) < 20)) ?? [0, 0];
    setS([...seals, [id, ...at]]); setSel(seals.length); sfx('select');
  };
  const move = (e: React.PointerEvent) => {
    const i = drag.current, b = face.current?.getBoundingClientRect();
    if (i === null || !b) return;
    const [x, y] = onBall(((e.clientX - b.left - b.width / 2) / (b.width / 2)) * 100, ((e.clientY - b.top - b.height / 2) / (b.height / 2)) * 100);
    setS(a => a.map((s, j) => (j === i ? [s[0], x, y] : s)));
  };
  const watch = async () => {
    const el = stage.current;
    if (!el || busy) return;
    setBusy(true);
    try { await playSeals(el, el.clientWidth / 2, el.clientHeight / 2, seals, 1.7, 1); } finally { setBusy(false); }
  };
  const buy = async (ids: string[], what: string) => {
    const n = cost(ids);
    if (!ids.length || !(await askYes(`${what} ${n.toLocaleString()} TP에 살까요?\n한 번 사면 어느 볼에든 몇 번이고 붙일 수 있어요.`))) return;
    act(m => buySeals(m, ids), `${what} 샀다!`);
  };
  const apply = () => act(m => {
    if (!mon) { if (seals.some(s => !hasSeal(m, s[0]))) return false; const c = cleanSeals(seals); if (c) sealsOf(m).all = c; else delete sealsOf(m).all; return true; }
    const x = storageOf(m).mons.find(y => y.uid === mon.uid);
    return !!x && setSeals(m, x, seals);
  }, seals.length ? `${name}의 볼을 꾸몄다!` : `${name}의 볼에서 실을 모두 뗐다.`);
  const kits = save.kits ?? [];

  return (
    <Modal title={`볼 꾸미기 · ${name}`} className="wide" help="seals" onClose={async () => { if (!dirty || (await askYes('붙인 내용을 저장하지 않고 닫을까요?'))) onClose(); }}>
      <div className="seal-win">
        <div className="col" style={{ gap: 8, alignItems: 'center' }}>
          <div className="seal-stage" ref={stage}>
            <div ref={face} className={'seal-ball' + (busy ? ' off' : '')} style={{ width: R * 2, height: R * 2 }} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerDown={e => { if (e.target === e.currentTarget) setSel(-1); }}>
              <span className="seal-face" style={{ backgroundImage: `url(${ballSheet(mon?.ball ?? 'pokeball')})` }} />
              {seals.map((s, i) => (
                <button key={i} type="button" className={'seal-on' + (sel === i ? ' on' : '')} style={{ left: `${50 + s[1] / 2}%`, top: `${50 + s[2] / 2}%` }} title={`${sealDef(s[0])?.ko} (끌어서 옮기기, 우클릭으로 떼기)`}
                  onPointerDown={e => { if (e.button) return; drag.current = i; setSel(i); face.current?.setPointerCapture(e.pointerId); }}
                  onContextMenu={e => { e.preventDefault(); e.stopPropagation(); drop(i); }}><SealPic id={s[0]} /></button>
              ))}
            </div>
            {busy && mon && <div className="seal-mon"><Sprite species={mon.species} size={150} shiny={mon.shiny} /></div>}
          </div>
          <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
            <span className="chip">{seals.length} / {SEAL_MAX}개</span>
            <button className="btn small" disabled={!seals.length || busy} onClick={() => void watch()}>▶ 꺼내 보기</button>
            <button className="btn small" disabled={sel < 0} onClick={() => drop(sel)}>고른 실 떼기</button>
            <button className="btn small" disabled={!seals.length} onClick={() => { setS([]); setSel(-1); }}>모두 떼기</button>
          </div>
          {missing.length > 0 && <button className="btn small" disabled={meta.tp < cost(missing)} onClick={() => buy(missing, `아직 없는 실 ${missing.length}종을`)}>붙인 실 중 없는 것 사기 · {cost(missing).toLocaleString()} TP</button>}
          <button className="btn primary" disabled={!dirty || missing.length > 0} onClick={apply}>{missing.length ? '없는 실이 있어요' : dirty ? '이대로 붙이기' : '저장되어 있어요'}</button>
          <div className="col" style={{ gap: 4, width: '100%' }}>
            <b style={{ fontSize: 12 }}>보관한 장식 {kits.length} / {KIT_MAX}</b>
            {kits.map((k, i) => (
              <div key={i} className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'nowrap' }}>
                <span className="grow" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{k.n}</span>
                <span className="row" style={{ gap: 0, flexWrap: 'nowrap' }}>{k.s.slice(0, 8).map((s, j) => <SealPic key={j} id={s[0]} size={24} />)}</span>
                <button className="btn small" onClick={() => { setS(k.s.map(s => [...s] as Seal)); setSel(-1); }}>불러오기</button>
                <button className="btn small dark" onClick={async () => { if ((await askYes(`보관한 장식 「${k.n}」을 지울까요?`))) act(m => { sealsOf(m).kits = (sealsOf(m).kits ?? []).filter((_, j) => j !== i); }, '지웠다.'); }}>지우기</button>
              </div>
            ))}
            <button className="btn small" disabled={!seals.length || kits.length >= KIT_MAX} onClick={async () => { const n = (await askLine('장식의 이름을 정해 주세요.', `${name}의 장식`))?.trim().slice(0, 16); if (n) act(m => { sealsOf(m).kits = [...(sealsOf(m).kits ?? []), { n, s: cleanSeals(seals) ?? [] }].slice(0, KIT_MAX); }, `「${n}」을 보관했다!`); }}>지금 장식 보관하기</button>
          </div>
        </div>
        <div className="col" style={{ gap: 8, minWidth: 0 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><span className="chip">보유 {meta.tp.toLocaleString()} TP</span><span className="muted" style={{ fontSize: 12 }}>눌러서 볼에 붙여 보세요. 사기 전에도 꺼내 볼 수 있어요.</span></div>
          <div className="tabs">{SEAL_FAMS.map(f => <button key={f} className={'tab' + (fam === f ? ' on' : '')} onClick={() => setFam(f)}>{f}</button>)}</div>
          {unowned.length > 1 && <button className="btn small" disabled={meta.tp < cost(unowned)} onClick={() => buy(unowned, `${fam} ${unowned.length}종을 모두`)}>{fam} 남은 {unowned.length}종 모두 사기 · {cost(unowned).toLocaleString()} TP</button>}
          <div className="grid seal-list">
            {list.map(s => (
              <div key={s.id} className="box col" style={{ gap: 4, alignItems: 'center', padding: 6 }}>
                <button type="button" className="btn small seal-pick" disabled={seals.length >= SEAL_MAX} title={`${s.ko} 붙이기`} onClick={() => add(s.id)}><SealPic id={s.id} /></button>
                <span style={{ fontSize: 12 }}>{s.ko}</span>
                {hasSeal(meta, s.id) ? <span className="muted" style={{ fontSize: 11 }}>가지고 있음</span>
                  : <button className="btn small" disabled={meta.tp < s.price} onClick={() => buy([s.id], `${s.ko}`)}>{s.price.toLocaleString()} TP</button>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
