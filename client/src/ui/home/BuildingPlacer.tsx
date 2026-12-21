// 건물 배치: the farm seen from above with the building being moved under the cursor (mouse: point and click;
// keyboard / pad: arrows or WASD move it, Enter / Space puts it down, Esc = 닫기). Green = it fits, red = why not.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '../components/bits';
import { Kbd } from '../components/Kbd';
import { sfx } from '../audio';
import { BUILDINGS, FARM_H, FARM_W, buildable, firstFree, lotProblem, type BuildingId, type Lots } from '../../game/homeLots';

const BASE = import.meta.env.BASE_URL;
const imgs = new Map<string, Promise<HTMLImageElement>>();
function img(src: string) {
  if (!imgs.has(src)) imgs.set(src, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = BASE + src; }));
  return imgs.get(src)!;
}
const T = 16;

export function BuildingPlacer({ id, lots, taken, onDone, onClose }: { id: BuildingId; lots: Lots; taken: Set<number>; onDone: (at: [number, number]) => void; onClose: () => void }) {
  const b = BUILDINGS[id];
  const others = useMemo(() => Object.fromEntries(Object.entries(lots).filter(([k]) => k !== id)) as Lots, [lots, id]);
  const [at, setAt] = useState<[number, number]>(() => lots[id] ?? firstFree(id, others, taken) ?? [2, 2]);
  const why = lotProblem(id, at, others, taken);
  const cv = useRef<HTMLCanvasElement>(null);
  const [pics, setPics] = useState<Record<string, HTMLImageElement>>({});
  useEffect(() => {
    const want = ['region/asdal/home_below.png', 'region/asdal/home_above.png', ...new Set(Object.values(BUILDINGS).map(x => `town/chars/${x.gfx}.png`))];
    void Promise.all(want.map(w => img(w).then(i => [w, i] as const, () => null))).then(r => setPics(Object.fromEntries(r.filter(Boolean) as [string, HTMLImageElement][])));
  }, []);
  // Draw: the farm, the tiles nothing may stand on dimmed, the other buildings, then this one (see-through) over a
  // green / red footprint.
  useEffect(() => {
    const c = cv.current?.getContext('2d');
    if (!c) return;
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
  }, [pics, at, why, others, id, b, taken]);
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
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * FARM_W), y = Math.floor(((e.clientY - r.top) / r.height) * FARM_H);
    return clamp(x - Math.floor(b.w / 2), y - b.h + 1);
  };
  return (
    <Modal title={`건물 배치 · ${b.name}`} onClose={onClose} className="placer">
      <div className="col" style={{ gap: 8 }}>
        <span className="muted" style={{ fontSize: 13 }}>
          빈 풀밭 어디에나 지을 수 있어요. 길과 밭, 문 앞은 비워 둬야 해요. <Kbd k="←→↑↓" />옮기기 <Kbd k="Enter" />여기에 짓기
        </span>
        <canvas ref={cv} width={FARM_W * T} height={FARM_H * T} className="placer-map"
          onPointerMove={e => { if (e.pointerType === 'mouse' || e.buttons) setAt(cellOf(e)); }}
          onPointerDown={e => setAt(cellOf(e))}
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
