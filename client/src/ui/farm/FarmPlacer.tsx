// 건물 자리 고르기: the building yard as the town draws it, the building under the mouse (or moved with the arrows), green where it fits.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '../components/bits';
import { Kbd } from '../components/Kbd';
import { sfx } from '../audio';
import { askYes } from '../ask';
import { DECOR, FARM, decorTiles, homeOf, seasonAt } from '../../game/home';
import { tpText } from '../../game/tp';
import { BUILDS, PLAN, lvOf } from '../../game/farm/build';
import { buildCost, farmRanks } from '../../game/farm/farm';
import { freeLot, lotWhy, prefabNow } from '../../game/farm/lots';
import type { BuildId, FarmSave } from '../../game/farm/types';
import { SMITHIES, costText } from '../../game/forge';
import PREFABS from '../../data/prefabs.json';
import { homeFrame, homeViewOk, trace, type HomeFrame, type HomeShow } from '../home/homeView';
import { useFarmNow } from './kit';

export interface Placing { b: BuildId; fresh: boolean }
const Y = { x: 24, y: 9, w: 28, h: 25 };
/** What stands on the farm, for the overview (the building in hand left out). */
export function farmShow(f: FarmSave, placed: { id: string; map: string; x: number; y: number; f?: boolean }[], skip?: BuildId): HomeShow {
  const built: NonNullable<HomeShow['built']> = [], stand: NonNullable<HomeShow['stand']> = [];
  for (const [b, s] of Object.entries(f.build) as [BuildId, NonNullable<FarmSave['build'][BuildId]>][]) if (b !== skip) built.push({ key: prefabNow(b, s.lv, seasonAt() === 'winter', PREFABS), x: s.x + Math.floor(BUILDS[b].w / 2), y: s.y + BUILDS[b].h - 1 });
  for (const p of placed) { const d = DECOR[p.id]; if (p.map !== FARM || !d) continue; if (p.id in PREFABS) built.push({ key: p.id, x: p.x, y: p.y, flip: p.f }); else stand.push({ gfx: p.id, w: d.w, x: p.x, y: p.y, flip: p.f, flat: d.flat }); }
  return { built, stand };
}
export function FarmPlacer({ p, onDone, onClose }: { p: Placing; onDone: (at: [number, number]) => void; onClose: () => void }) {
  const { meta, f } = useFarmNow(), d = BUILDS[p.b], placed = homeOf(meta).placed, lv = Math.max(1, lvOf(f, p.b)), ok = useMemo(homeViewOk, []);
  const taken = useMemo(() => new Set(placed.filter(x => x.map === FARM).flatMap(x => decorTiles(x).map(t => t.join()))), [placed]);
  const [at, setAt] = useState<[number, number]>(() => { const s = f.build[p.b]; return s ? [s.x, s.y] : freeLot(f, p.b, taken) ?? [PLAN.lots.farm[0], PLAN.lots.farm[1]]; });
  const why = lotWhy(f, p.b, at[0], at[1], taken), cv = useRef<HTMLCanvasElement>(null), view = useRef<HomeFrame | null>(null), [, again] = useState(0);
  useEffect(() => {
    const el = cv.current, c = el?.getContext('2d'); if (!el || !c) return;
    const show = farmShow(f, placed, p.b); show.built!.push({ key: prefabNow(p.b, lv, seasonAt() === 'winter', PREFABS), x: at[0] + Math.floor(d.w / 2), y: at[1] + d.h - 1 }); show.box = [Y.x, Y.y, Y.x + Y.w, Y.y + Y.h];
    const v = view.current = ok ? homeFrame(FARM, show, 2, () => again(n => n + 1)) : null; if (ok && !v) return;
    if (v) { if (el.width !== v.w || el.height !== v.h) { el.width = v.w; el.height = v.h; } v.draw(c); }
    else { el.width = Y.w * 20; el.height = Y.h * 20; c.fillStyle = '#6aa84f'; c.fillRect(0, 0, el.width, el.height); }
    const quad = (x: number, y: number, w = 1, h = 1): [number, number][] => (v ? v.quad(x, y, w, h) : [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([a, b]) => [(a! - Y.x) * 20, (b! - Y.y) * 20] as [number, number]));
    c.fillStyle = 'rgba(10,14,30,.4)';
    for (let y = Y.y; y <= Y.y + Y.h; y++) for (let x = Y.x; x <= Y.x + Y.w; x++) if (PLAN.yard[y]?.[x] !== '1') { trace(c, quad(x, y)); c.fill(); }
    trace(c, quad(at[0], at[1], d.w, d.h)); c.fillStyle = why ? 'rgba(230,60,60,.42)' : 'rgba(80,220,120,.34)'; c.fill(); c.strokeStyle = why ? '#ff6b6b' : '#7cf29a'; c.lineWidth = 3; c.stroke();
    if (d.door !== null) { trace(c, quad(at[0] + d.door, at[1] + d.h)); c.fillStyle = 'rgba(255,224,102,.75)'; c.fill(); }
  });
  const clamp = (x: number, y: number): [number, number] => [Math.max(Y.x, Math.min(Y.x + Y.w - d.w, x)), Math.max(Y.y, Math.min(Y.y + Y.h - d.h, y))];
  const put = async () => {
    if (why) { sfx('error'); return; }
    if (p.fresh) { const s = p.b === 'smithy' ? undefined : buildCost(p.b, 0, farmRanks(meta))!, q = SMITHIES[0]!; if (!(await askYes(s ? `${tpText(s.tp)}와 나무 ${s.wood}, 돌 ${s.stone}으로 여기에 지을까요?` : `${q.price ? `${tpText(q.price)}와 ` : ''}${costText(0, q.ores)}로 여기에 지을까요?`))) return; }
    onDone(at);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (document.querySelector('.modal.ask')) return;
      const m = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] } as Record<string, [number, number]>)[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (m) { e.preventDefault(); setAt(q => clamp(q[0] + m[0], q[1] + m[1])); } else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); void put(); }
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  const cellOf = (e: React.PointerEvent): [number, number] | null => { const r = cv.current!.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height, g = view.current, c = g ? g.cell(u * g.w, v * g.h) : [Y.x + Math.floor(u * Y.w), Y.y + Math.floor(v * Y.h)] as [number, number]; return c && clamp(c[0] - Math.floor(d.w / 2), c[1] - d.h + 1); };
  const over = (e: React.PointerEvent) => { const c = cellOf(e); if (c) setAt(q => (q[0] === c[0] && q[1] === c[1] ? q : c)); };
  return (
    <Modal title={`${d.name} ${p.fresh ? '지을' : '옮길'} 자리`} onClose={onClose} className="placer">
      <div className="col" style={{ gap: 8 }}>
        <span className="muted" style={{ fontSize: 13 }}>밝은 곳 어디에나 놓을 수 있어요. 문 앞(노란 칸)은 비워 둬야 해요. <Kbd k="←→↑↓" />옮기기 <Kbd k="Enter" />여기에 놓기</span>
        <canvas ref={cv} width={800} height={520} className="placer-map tilted" onPointerMove={e => { if (e.pointerType === 'mouse' || e.buttons) over(e); }} onPointerDown={over} onClick={e => { if ((e.nativeEvent as PointerEvent).pointerType !== 'touch') void put(); }} />
        <div className="spread"><b style={{ color: why ? '#c8352a' : '#2e8b4a' }}>{why || '여기에 놓을 수 있어요.'}</b><span className="row"><button className="btn" onClick={onClose}>취소</button><button className="btn primary" disabled={!!why} onClick={() => void put()}>여기에 놓기</button></span></div>
      </div>
    </Modal>
  );
}
