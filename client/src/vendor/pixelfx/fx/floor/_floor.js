// What lies on the floor of 포켓몬 타워's 시공의 미궁: the shapes an attack can cover (exactly the ones the rules ask about) and the patterns of the elements.
// Shared by floor/tell (a warning), floor/area (what stays and hurts) and floor/crest (a wave's front).
import { hash } from "../../core/index.js";

const PI = Math.PI;
export const md = (a, m) => ((a % m) + m) % m;
export const h2 = (x, y, s) => hash(x | 0, y | 0, s) / 4294967296;

/** A shape facing right, its origin where the attack's is: `box`, `sd(x, y)` = how far outside its edge a point is (negative inside), and after each call `q` = how far along the point is (0 at the start, 1 at the far edge). */
export function shapeOf(o) {
  const S = { q: 0, box: [0, 0, 0, 0], sd: null };
  switch (o.shape) {
    case "cone": case "fan": { const r = o.r, half = Math.min(o.half, PI), wide = half >= PI / 2, in0 = o.shape === "fan" ? 14 : 0;
      S.box = [wide ? -r : -1, wide ? -r : -Math.sin(half) * r - 1, r, wide ? r : Math.sin(half) * r + 1];
      S.sd = (x, y) => { const d = Math.hypot(x, y); S.q = d / r; if (d < in0) return 9; if (half >= PI) return d - r; const da = Math.abs(Math.atan2(y, x)); return Math.max(d - r, (da - half) * d); }; break; }
    case "bar": case "aim": case "runway": { const L = o.len, w = (o.shape === "aim" ? 3 : o.w) / 2, far = Math.min(L, 330);
      S.box = [0, -w, L, w]; S.sd = (x, y) => { const v = Math.abs(y); S.q = o.across ? v / w : x / far; return Math.max(-x, x - L, v - w); }; break; }
    default: { const r = o.r; S.box = [-r, -r, r, r]; S.sd = (x, y) => { const d = Math.hypot(x, y); S.q = d / r; return d - r; }; }
  }
  return S;
}

// the borders between the cells of a jittered grid: cracks, ice
function cell(x, y, s, seed) {
  const gx = Math.floor(x / s), gy = Math.floor(y / s); let a = 1e9, b = 1e9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = (gx + i + h2(gx + i, gy + j, seed)) * s, cy = (gy + j + h2(gx + i, gy + j, seed + 7)) * s, d = Math.hypot(x - cx, y - cy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return b - a;
}
// A pattern that never moves is worked out once a pixel (the cells' borders are the dearest thing on the floor): 0 not asked yet, 1 off, 2 on.
function kept(fn) { const N = 1024, memo = new Uint8Array(N * N); return (x, y) => { const i = Math.floor(x) + N / 2, j = Math.floor(y) + N / 2; if (i < 0 || j < 0 || i >= N || j >= N) return fn(x, y); const q = j * N + i, v = memo[q]; if (v) return v === 2; const on = fn(x, y); memo[q] = on ? 2 : 1; return on; }; }
/** The elements' patterns: sparse marks, so that the floor shows through. `ph` = 0..1 once round a loop (each comes back to where it began). */
export const TEX = {
  crack: kept((x, y) => cell(x, y, 24, 1) < 1),
  ice: kept((x, y) => cell(x, y, 17, 2) < 0.8 || h2(x / 2, y / 2, 9) > 0.985),
  water: (x, y, ph) => { const gx = Math.floor(x / 20), gy = Math.floor(y / 14), u = x - (gx + 0.5) * 20, v = (y - (gy + 0.5) * 14) * 1.6, q = md(ph + h2(gx, gy, 3), 1); return q < 0.8 && v < 1 && Math.abs(Math.hypot(u, v) - (1.5 + q * 7)) < 0.65; },
  psy: (x, y, ph) => md(x + y * 0.6 + ph * 16, 16) < 1 && md(x - y, 7) < 4,
  leaf: (x, y) => { const gy = Math.floor(y / 11), u = md(x + (gy & 1) * 8, 16) - 8, v = md(y, 11) - 5.5; return Math.abs(u) < 3.6 && Math.abs(v) < 2.3 - Math.abs(u) * 0.62 && Math.abs(v) > 0.5; },
  volt: (x, y, ph) => { const yy = y + ph * 24, k = Math.abs(md(yy, 12) - 6); return Math.abs(md(x + k * 1.2, 24) - 8) < 0.9 && md(yy, 24) < 15; },
  wind: (x, y, ph) => { const row = Math.floor(y / 7); return md(y, 7) < 1 && md(x - ph * 36 + h2(row, 0, 5) * 36, 36) < 11; },
  rune: (x, y, ph) => { const gx = Math.floor(x / 18), gy = Math.floor(y / 18), u = x - (gx + 0.5) * 18, v = y - (gy + 0.5) * 18, d = Math.hypot(u, v); return Math.abs(d - 5) < 0.6 || (d < 5 && ((Math.abs(u) < 0.6 && md(ph * 2 + h2(gx, gy, 6), 1) < 0.5) || Math.abs(v) < 0.6)); },
  hex: (x, y) => { const h = Math.floor(y / 9) & 1; return md(x + h * 6, 12) < 1 || md(y, 9) < 1; },
  bubble: (x, y, ph) => { const gx = Math.floor(x / 14), u = md(x, 14) - 7, v = md(y + (ph + h2(gx, 0, 7)) * 14, 14) - 7; return Math.abs(Math.hypot(u, v) - 3.2) < 0.7; },
  star: (x, y, ph) => { const gy = Math.floor(y / 15), xx = x + (gy & 1) * 8, gx = Math.floor(xx / 16), u = Math.abs(md(xx, 16) - 8), v = Math.abs(md(y, 15) - 7.5), on = md(ph + h2(gx, gy, 8), 1) < 0.62; return on && ((u < 0.7 && v < 3) || (v < 0.7 && u < 3)); },
  scale: (x, y) => { const h = Math.floor(y / 7) & 1, u = md(x + h * 6, 12) - 6, v = md(y, 7); return Math.abs(Math.hypot(u, v) - 6) < 0.7; },
};
/** Whether an angle (from the shape's own heading) lies in one of a ring's gaps ([angle, half width] each). */
export const inGap = (gaps, a) => { for (const g of gaps) if (Math.abs(Math.atan2(Math.sin(a - g[0]), Math.cos(a - g[0]))) < g[1]) return true; return false; };
