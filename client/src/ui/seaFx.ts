// The sea's own movement on the town canvas (해저): the currents' streaks and the swirls under everyone, schools of fish and
// jellyfish among them (sorted by their foot like people: `seaSwimmers`), and above the light where you can go up and bubbles (pixelfx, tools/movefx/minifx.mjs sea_*). All
// of it follows from the time, so there is nothing to keep but the bubbles on their way up.
import { mini } from './miniFx';
import type { FxLayer } from './fxKit';
import { DIVES, SEAFLOOR, TRENCH, SEA_FINDS } from '../game/seaLife';

const TILE = 16;
export interface SeaView { x: number; y: number; w: number; h: number }
const layers = new Map<string, FxLayer[]>();
const layersOf = (id: string): FxLayer[] => {
  if (!layers.has(id)) { layers.set(id, []); void mini.fxIndex().then(ix => { layers.set(id, ix?.[id]?.layers ?? []); }); }
  return layers.get(id)!;
};
/** One frame of an effect at (x, y) px, `t` seconds in; a looping layer goes round. */
function drawFx(g: CanvasRenderingContext2D, id: string, t: number, x: number, y: number, k: number, flip = false, alpha = 1) {
  for (const L of layersOf(id)) {
    let fr = Math.floor((t - L.t) * L.fps);
    if (fr < 0) continue;
    if (L.loop) fr %= L.n; else if (fr >= L.n) continue;
    const im = mini.fxImage(L.img);
    if (!im.complete || !im.naturalWidth) continue;
    const s = k * L.scale, sx = (fr % L.cols) * L.w, sy = Math.floor(fr / L.cols) * L.h;
    g.save();
    g.globalAlpha = alpha;
    g.translate(x, y);
    if (flip) g.scale(-1, 1);
    g.drawImage(im, sx, sy, L.w, L.h, -L.pivot[0] * s, -L.pivot[1] * s, L.w * s, L.h * s);
    g.globalCompositeOperation = 'lighter';
    g.drawImage(im, sx, sy + L.rows * L.h, L.w, L.h, -L.pivot[0] * s, -L.pivot[1] * s, L.w * s, L.h * s);
    g.restore();
  }
}
const inView = (v: SeaView, x: number, y: number, m = 60) => x > v.x - m && y > v.y - m && x < v.x + v.w + m && y < v.y + v.h + m;
const FLOW: Record<string, [number, number]> = { '<': [-1, 0], '>': [1, 0], '^': [0, -1], v: [0, 1] };

/** Under everyone: the currents (always drawn: they are the way) and the swirls in the still water between them. */
export function drawSeaBelow(g: CanvasRenderingContext2D, key: string, flow: string[] | undefined, v: SeaView, still: boolean, plain: boolean) {
  const now = still ? 0 : performance.now();
  if (flow) {
    const x0 = Math.max(0, Math.floor(v.x / TILE)), y0 = Math.max(0, Math.floor(v.y / TILE));
    g.save();
    for (let y = y0; y < Math.min(flow.length, y0 + Math.ceil(v.h / TILE) + 1); y++) for (let x = x0; x < Math.min(flow[y]!.length, x0 + Math.ceil(v.w / TILE) + 1); x++) {
      const d = FLOW[flow[y]![x]!];
      if (!d) continue;
      g.beginPath(); g.rect(x * TILE, y * TILE, TILE, TILE);
      g.fillStyle = 'rgba(214,206,255,0.10)'; g.fill();
      // two streaks a cell, each with its own lane and beat; they run on from cell to cell
      for (let i = 0; i < 2; i++) {
        const along = d[0] ? x : y, across = d[0] ? y : x, sign = d[0] + d[1];
        const lane = 3 + i * 7 + ((across * 5 + i * 3) % 4), len = i ? 6 : 9;
        const p = ((now / 1000) * 34 * 1 + (across * 11 + i * 9)) % TILE, at = sign > 0 ? p : TILE - p;
        for (const q of [at - TILE, at, at + TILE]) {
          const a = Math.max(0, Math.min(q, q - sign * len)), b = Math.min(TILE, Math.max(q, q - sign * len));
          if (b <= a) continue;
          g.fillStyle = i ? 'rgba(200,190,255,0.45)' : 'rgba(236,232,255,0.7)';
          const s = along * TILE + Math.round(a), l = Math.max(1, Math.round(b - a));
          if (d[0]) g.fillRect(s, y * TILE + lane, l, 1); else g.fillRect(x * TILE + lane, s, 1, l);
        }
      }
      // an arrowhead every third cell: which way it goes, also with animations off
      if ((x + y * 2) % 3 === 0) {
        const cx = x * TILE + 8, cy = y * TILE + 8;
        g.fillStyle = 'rgba(255,255,255,0.55)';
        for (let k = 0; k < 4; k++) for (const s of [-1, 1]) g.fillRect(cx + (d[0] ? d[0] * (2 - k) : s * k), cy + (d[1] ? d[1] * (2 - k) : s * k), 1, 1);
      }
    }
    g.restore();
  }
  if (!plain && key === SEAFLOOR) for (const f of SEA_FINDS) if (f.map === key && inView(v, f.x * TILE, f.y * TILE)) drawFx(g, 'sea_swirl', now / 1000, f.x * TILE + 8, f.y * TILE + 10, 0.42, false, 0.75);
}

const bubbles: { x: number; y: number; t0: number; k: number }[] = [];
let nextBubble = 0;
const rnd = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
/** Where jellyfish drift (tiles). */
const JELLY: Record<string, [number, number][]> = { [TRENCH]: [[20, 12], [34, 14], [12, 24], [33, 27], [22, 33], [38, 36]], [SEAFLOOR]: [[24, 17], [15, 32]] };
const jellies = (key: string, t: number) => (JELLY[key] ?? []).map(([jx, jy], i) => ({ x: jx * TILE + Math.sin(t * 0.11 + i * 2) * 40, y: jy * TILE + Math.sin(t * 0.17 + i * 1.3) * 26, t: t + i * 0.7 }));
/** What swims about by itself: `y` = the px row it hovers over, so the town draws it behind whoever stands further south. */
export function seaSwimmers(key: string, size: { w: number; h: number }, v: SeaView): { x: number; y: number; draw: (g: CanvasRenderingContext2D) => void }[] {
  const t = performance.now() / 1000, out: { x: number; y: number; draw: (g: CanvasRenderingContext2D) => void }[] = [];
  // schools swim across the map one after another, each crossing on its own row
  if (key === SEAFLOOR) for (let i = 0; i < 3; i++) {
    const span = size.w * TILE + 240, sp = 20 + i * 5, run = span / sp, n = Math.floor(t / run + i * 0.37), u = t / run + i * 0.37 - n;
    const left = rnd(n * 7 + i) < 0.5, x = left ? size.w * TILE + 120 - u * span : -120 + u * span;
    const y = (4 + rnd(n * 3 + i * 5) * (size.h - 8)) * TILE + Math.sin(t * 0.6 + i) * 5;
    if (inView(v, x, y, 80)) out.push({ x, y: y + 14, draw: g => drawFx(g, 'sea_school', t + i, x, y, 0.55 + i * 0.08, left, 0.9) });
  }
  for (const j of jellies(key, t)) if (inView(v, j.x, j.y, 70)) out.push({ x: j.x, y: j.y + 18, draw: g => drawFx(g, 'sea_jelly', j.t, j.x, j.y, 0.42, false, 0.92) });
  return out;
}
/** Over everyone: the light, the bubbles, and in the trench the jellyfish glowing in the dark beyond your light (`lit`). */
export function drawSeaAbove(g: CanvasRenderingContext2D, key: string, breathers: { x: number; y: number }[], v: SeaView, still: boolean, lit: { x: number; y: number; r: number } | null, at: (x: number, y: number) => { x: number; y: number } = (x, y) => ({ x, y })) {
  const now = performance.now(), t = now / 1000;
  if (key === SEAFLOOR) for (const d of DIVES) {
    const { x, y } = at(d.light[0] * TILE + 8, d.light[1] * TILE + 12);
    if (inView(v, x, y, 180)) drawFx(g, 'sea_light', still ? 1 : t, x, y, 0.62, false, 0.8);
  }
  if (still) return;
  if (lit) for (const j0 of jellies(key, t)) {
    const j = { ...j0, ...at(j0.x, j0.y) };
    const far = Math.min(1, Math.max(0, (Math.hypot(j.x - lit.x, j.y - lit.y) / lit.r - 0.55) / 0.45));
    if (far > 0 && inView(v, j.x, j.y, 70)) drawFx(g, 'sea_jelly', j.t, j.x, j.y, 0.42, false, 0.92 * far);
  }
  if (now > nextBubble && breathers.length) {
    nextBubble = now + 1500 + Math.random() * 1700;
    const b = breathers[Math.random() < 0.5 ? 0 : Math.floor(Math.random() * breathers.length)]!;   // you, or anyone near
    bubbles.push({ x: b.x, y: b.y, t0: now, k: 0.9 + Math.random() * 0.4 });
  }
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i]!;
    if (now - b.t0 > 2400) { bubbles.splice(i, 1); continue; }
    if (inView(v, b.x, b.y)) drawFx(g, 'sea_bubble', (now - b.t0) / 1000, b.x, b.y, b.k);
  }
}
/** Off to another map: no bubbles left over from the last one. */
export const clearSea = () => { bubbles.length = 0; };
