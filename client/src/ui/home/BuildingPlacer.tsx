// 건물 배치: the whole farm as the town draws it (ui/home/homeView.ts; a device without it: the flat pictures) with the building
// being moved under the cursor (mouse: point and click; keyboard / pad: arrows or WASD move it, Enter / Space puts it down,
// Esc = 닫기). Green = it fits, red = why not.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '../components/bits';
import { Kbd } from '../components/Kbd';
import { sfx } from '../audio';
import { BUILDINGS, FARM_H, FARM_W, buildable, firstFree, lotProblem, picSpot, type BuildingId, type Lots } from '../../game/homeLots';
import { homeFrame, homeViewOk, trace, type HomeFrame } from './homeView';

const BASE = import.meta.env.BASE_URL;
const imgs = new Map<string, Promise<HTMLImageElement>>();
function img(src: string) {
  if (!imgs.has(src)) imgs.set(src, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = BASE + src; }));
  return imgs.get(src)!;
}
const T = 16;
/** The part of the farm shown: everything that can be built on, with a tile round it (the woods beyond are left out). */
export const FARM_SHOWN: [number, number, number, number] = (() => { let x0 = FARM_W, y0 = FARM_H, x1 = 0, y1 = 0; for (let y = 0; y < FARM_H; y++) for (let x = 0; x < FARM_W; x++) if (buildable(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [Math.max(0, x0 - 1), Math.max(0, y0 - 1), Math.min(FARM_W - 1, x1 + 1), Math.min(FARM_H - 1, y1 + 1)]; })();

export function BuildingPlacer({ id, lots, taken, onDone, onClose }: { id: BuildingId; lots: Lots; taken: Set<number>; onDone: (at: [number, number]) => void; onClose: () => void }) {
  const b = BUILDINGS[id];
  const others = useMemo(() => Object.fromEntries(Object.entries(lots).filter(([k]) => k !== id)) as Lots, [lots, id]);
  const [at, setAt] = useState<[number, number]>(() => lots[id] ?? firstFree(id, others, taken) ?? [2, 2]);
  const why = lotProblem(id, at, others, taken);
  const cv = useRef<HTMLCanvasElement>(null);
  const [pics, setPics] = useState<Record<string, HTMLImageElement>>({});
  useEffect(() => {
    if (homeViewOk()) return;
    const want = ['region/asdal/home_below.png', 'region/asdal/home_above.png', ...new Set(Object.values(BUILDINGS).map(x => `town/chars/${x.gfx}.png`))];
    void Promise.all(want.map(w => img(w).then(i => [w, i] as const, () => null))).then(r => setPics(Object.fromEntries(r.filter(Boolean) as [string, HTMLImageElement][])));
  }, []);
  const tilted = useMemo(homeViewOk, []), view = useRef<HomeFrame | null>(null), [, again] = useState(0);
  // Draw: the farm, the tiles nothing may stand on dimmed, the other buildings, then this one over a green / red footprint.
  useEffect(() => {
    const el = cv.current, c = el?.getContext('2d');
    if (!el || !c) return;
    if (tilted) {
      const spot = (bid: BuildingId, p: [number, number]) => { const [x, y] = picSpot(bid, p); return { key: BUILDINGS[bid].gfx, x, y }; };
      const f = view.current = homeFrame('asdal/home', { box: FARM_SHOWN, built: [...(Object.entries(others) as [BuildingId, [number, number]][]).map(([k, p]) => spot(k, p)), spot(id, at)] }, 2, () => again(n => n + 1));
      if (!f) return;
      if (el.width !== f.w || el.height !== f.h) { el.width = f.w; el.height = f.h; }
      f.draw(c);
      c.fillStyle = 'rgba(10, 14, 30, 0.38)';
      for (let y = 0; y < FARM_H; y++) for (let x = 0; x < FARM_W; x++) if (!buildable(x, y) || taken.has(y * FARM_W + x)) { trace(c, f.quad(x, y)); c.fill(); }
      trace(c, f.quad(at[0], at[1], b.w, b.h));
      c.fillStyle = why ? 'rgba(230, 60, 60, 0.4)' : 'rgba(80, 220, 120, 0.32)'; c.fill();
      c.strokeStyle = why ? '#ff6b6b' : '#7cf29a'; c.lineWidth = 3; c.stroke();
      if (b.door) { const q = f.quad(at[0] + b.door[0], at[1] + b.door[1] + 1), mx = (q[0]![0] + q[2]![0]) / 2, my = (q[0]![1] + q[2]![1]) / 2; c.fillStyle = '#ffe066'; c.fillRect(mx - 6, my - 6, 12, 12); }
      return;
    }
    if (el.width !== FARM_W * T || el.height !== FARM_H * T) { el.width = FARM_W * T; el.height = FARM_H * T; }
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, FARM_W * T, FARM_H * T);
    const below = pics['region/asdal/home_below.png'], above = pics['region/asdal/home_above.png'];
    if (below) c.drawImage(below, 0, 0);
    if (above) c.drawImage(above, 0, 0);
    c.fillStyle = 'rgba(10, 14, 30, 0.38)';
    for (let y = 0; y < FARM_H; y++) for (let x = 0; x < FARM_W; x++) if (!buildable(x, y) || taken.has(y * FARM_W + x)) c.fillRect(x * T, y * T, T, T);
    const draw = (bid: BuildingId, [x, y]: [number, number], alpha: number) => {
      const p = pics[`town/chars/${BUILDINGS[bid].gfx}.png`];
      if (!p) return;
      const B = BUILDINGS[bid], cx = (x + Math.floor(B.w / 2)) * T + 8, by = (y + B.h) * T;
      c.globalAlpha = alpha;
      c.drawImage(p, cx - p.width / 2, by - p.height);
      c.globalAlpha = 1;
    };
    for (const [k, p] of Object.entries(others) as [BuildingId, [number, number]][]) draw(k, p, 1);
    c.fillStyle = why ? 'rgba(230, 60, 60, 0.45)' : 'rgba(80, 220, 120, 0.4)';
    c.fillRect(at[0] * T, at[1] * T, b.w * T, b.h * T);
    draw(id, at, 0.8);
    c.strokeStyle = why ? '#ff6b6b' : '#7cf29a';
    c.lineWidth = 2;
    c.strokeRect(at[0] * T + 1, at[1] * T + 1, b.w * T - 2, b.h * T - 2);
    if (b.door) { c.fillStyle = '#ffe066'; c.fillRect((at[0] + b.door[0]) * T + 5, (at[1] + b.door[1] + 1) * T + 5, 6, 6); }
  });
  const clamp = (x: number, y: number): [number, number] => [Math.max(0, Math.min(FARM_W - b.w, x)), Math.max(0, Math.min(FARM_H - b.h, y))];
  const put = () => { if (why) { sfx('error'); return; } onDone(at); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.repeat && (e.key === 'Enter' || e.key === ' ')) return;
      const d: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
      const m = d[e.key] ?? d[e.key.toLowerCase()];
      if (m) { e.preventDefault(); setAt(p => clamp(p[0] + m[0], p[1] + m[1])); return; }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); put(); }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  });
  // The pointer holds the building by its bottom middle (where its door is).
  const cellOf = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height, f = view.current;
    const [x, y] = tilted ? (f?.cell(u * f.w, v * f.h) ?? [at[0] + Math.floor(b.w / 2), at[1] + b.h - 1]) : [Math.floor(u * FARM_W), Math.floor(v * FARM_H)];
    return clamp(x - Math.floor(b.w / 2), y - b.h + 1);
  };
  const moveTo = (p: [number, number]) => setAt(q => (q[0] === p[0] && q[1] === p[1] ? q : p));
  return (
    <Modal title={`건물 배치 · ${b.name}`} onClose={onClose} className="placer">
      <div className="col" style={{ gap: 8 }}>
        <span className="muted" style={{ fontSize: 13 }}>
          빈 풀밭 어디에나 지을 수 있어요. 길과 밭, 문 앞은 비워 둬야 해요. <Kbd k="←→↑↓" />옮기기 <Kbd k="Enter" />여기에 짓기
        </span>
        <canvas ref={cv} width={FARM_W * T} height={FARM_H * T} className={'placer-map' + (tilted ? ' tilted' : '')}
          onPointerMove={e => { if (e.pointerType === 'mouse' || e.buttons) moveTo(cellOf(e)); }}
          onPointerDown={e => moveTo(cellOf(e))}
          onClick={e => { if ((e.nativeEvent as PointerEvent).pointerType !== 'touch') put(); }} />
        <div className="row" style={{ gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ color: why ? 'var(--bad, #ff6b6b)' : 'var(--good, #7cf29a)', fontWeight: 600 }}>{why || '여기에 지을 수 있어요.'}</span>
          <span className="row" style={{ gap: 6 }}>
            <button className="btn" onClick={onClose}>취소</button>
            <button className="btn primary" disabled={!!why} onClick={put}>여기에 짓기</button>
          </span>
        </div>
      </div>
    </Modal>
  );
}
