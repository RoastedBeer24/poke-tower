// The sea's own movement on the town canvas (해저): the currents' streaks and the swirls under everyone, and above the light where you can go up
// and bubbles (pixelfx, tools/movefx/minifx.mjs sea_*). Nothing living is drawn (owner's call, 2026-12: no ordinary fish or jellyfish, and Pokemon are never scenery). All
// of it follows from the time, so there is nothing to keep but the bubbles on their way up.
import { mini } from './miniFx';
import type { FxLayer } from './fxKit';
import { DIVES, SEAFLOOR, SEA_FINDS } from '../game/seaLife';

const TILE = 16;
export interface SeaView { x: number; y: number; w: number; h: number }
const layers = new Map<string, FxLayer[]>();
const layersOf = (id: string): FxLayer[] => {
  if (!layers.has(id)) { layers.set(id, []); void mini.fxIndex().then(ix => { layers.set(id, ix?.[id]?.layers ?? []); }); }
  return layers.get(id)!;
};
/** One frame of an effect at (x, y) px, `t` seconds in; a looping layer goes round. */
function drawFx(g: CanvasRenderingContext2D, id: string, t: number, x: number, y: number, k: number, flip = false, alpha = 1, part: 'both' | 'light' = 'both') {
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
    if (part === 'both') { g.drawImage(im, sx, sy, L.w, L.h, -L.pivot[0] * s, -L.pivot[1] * s, L.w * s, L.h * s); g.globalCompositeOperation = 'lighter'; }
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
const LIGHT_K = 0.62;
/** The light where you can go up, for a tilted map (which adds its light itself: on a clear canvas the frames' dark ground would show): each one's box and foot in map px and its painter. */
export function seaLights(key: string, still: boolean): { box: [number, number, number, number]; foot: number; paint: (g: CanvasRenderingContext2D) => void }[] {
  if (key !== SEAFLOOR) return [];
  const L = layersOf('sea_light')[0];
  if (!L) return [];
  return DIVES.map(d => { const x = d.light[0] * TILE + 8, y = d.light[1] * TILE + 12;
    return { box: [x - L.pivot[0] * LIGHT_K, y - L.pivot[1] * LIGHT_K, L.w * LIGHT_K, L.h * LIGHT_K] as [number, number, number, number], foot: y, paint: (g: CanvasRenderingContext2D) => drawFx(g, 'sea_light', still ? 1 : performance.now() / 1000, x, y, LIGHT_K, false, 0.8, 'light') }; });
}
/** Over everyone: the light where you can go up (`lights` false = the caller draws them: seaLights), and the bubbles. */
export function drawSeaAbove(g: CanvasRenderingContext2D, key: string, breathers: { x: number; y: number }[], v: SeaView, still: boolean, lights = true) {
  const now = performance.now(), t = now / 1000;
  if (lights && key === SEAFLOOR) for (const d of DIVES) {
    const x = d.light[0] * TILE + 8, y = d.light[1] * TILE + 12;
    if (inView(v, x, y, 180)) drawFx(g, 'sea_light', still ? 1 : t, x, y, LIGHT_K, false, 0.8);
  }
  if (still) return;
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
