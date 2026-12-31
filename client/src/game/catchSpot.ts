// Where a catch is staged (ui/components/catch/stage3d.ts): the eye stands some way south of the wild Pokemon and looks along the ground, so the ground before it must be open and level, and nothing may stand between the two. Pure; tests/catchSpot.test.ts looks for a spot on every map wild Pokemon live on.
export interface SpotMap { w: number; h: number; walk: ArrayLike<ArrayLike<string | number>>; grass?: ArrayLike<ArrayLike<string | number>>; /** currents of the sea floor: '<' '>' '^' 'v' */ flow?: ArrayLike<string> }
/** the ground of a cell, px, and how high whatever stands in it rises over that (grass, a stone, a crown) */
export interface Lie { z: (x: number, y: number) => number; up?: (x: number, y: number) => number }
/** how many rows south the eye stands at most (a big Pokemon is looked at from further off) */
export const EYE_ROWS = 12;
const on = (l: ArrayLike<ArrayLike<string | number>> | undefined, x: number, y: number) => { const r = l?.[y]; return !!r && x >= 0 && x < r.length && String(r[x]) === '1'; };
/** may a Pokemon stand at (x, y) and be looked at from the south? `most` = how high a thing before it may be, px */
export function clearSpot(m: SpotMap, l: Lie, x: number, y: number, most = 4, rows = EYE_ROWS): boolean {
  if (!on(m.walk, x, y) || !on(m.walk, x, y + 1)) return false; const f = l.z(x, y);
  // (water or a lower bank before it is fine to look over: only what rises is in the way)
  const ok = (a: number, b: number, rise: number) => a >= 0 && b >= 0 && a < m.w && b < m.h && !/[<>^v]/.test(m.flow?.[b]?.[a] ?? '') && l.z(a, b) - f <= rise && (most > 90 || (!on(m.grass, a, b) && l.z(a, b) - f + (l.up?.(a, b) ?? 0) <= Math.max(most, rise)));
  for (let b = 0; b <= 3; b++) for (let a = -1; a <= 1; a++) if (!ok(x + a, y + b, 1.5) || (b < 3 && Math.abs(l.z(x + a, y + b) - f) > 6)) return false;
  // the way to the eye narrows like the picture does; it may rise a little less than the line of sight, never stand in it
  for (let r = 4; r <= rows; r++) { const half = r < 7 ? 1 : 0; for (let a = -half; a <= half; a++) if (!ok(x + a, y + r, r * 0.8)) return false; }
  return true;
}
/** the clear spot nearest to where the Pokemon was met (at most `far` cells off), else one of the map's by `n` (any number, so that it isn't always the same one); null = the map has none */
export function standSpot(m: SpotMap, l: Lie, at: { x: number; y: number } | null, n = 0, rows = EYE_ROWS, far = 14): { x: number; y: number } | null {
  if (at) for (const most of [4, 9]) { let best: { x: number; y: number } | null = null, d = 1e9; const X = Math.round(at.x), Y = Math.round(at.y); for (let y = Y - far; y <= Y + far; y++) for (let x = X - far; x <= X + far; x++) { const q = Math.hypot(x - at.x, y - at.y); if (q < d && q <= far && clearSpot(m, l, x, y, most, rows)) { d = q; best = { x, y }; } } if (best) return best; }
  for (const most of [4, 9, 99]) { const all: { x: number; y: number }[] = []; for (let y = 1; y < m.h - rows; y++) for (let x = 1; x < m.w - 1; x++) if (clearSpot(m, l, x, y, most, rows)) all.push({ x, y }); if (all.length) return all[Math.abs(Math.floor(n)) % all.length]!; } return null;
}
/** how high things rise in each cell, read off a drawing: `each` gives the box of every face there is (west, north, east, south, its top) */
export function clutter(w: number, h: number, z: (x: number, y: number) => number, each: (f: (x0: number, y0: number, x1: number, y1: number, top: number) => void) => void): (x: number, y: number) => number {
  const g = new Float32Array(w * h), base = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) base[y * w + x] = z(x, y);
  each((x0, y0, x1, y1, top) => { const a0 = Math.max(0, Math.floor((x0 + 0.5) / 16)), a1 = Math.min(w - 1, Math.floor((x1 - 0.5) / 16)), b0 = Math.max(0, Math.floor((y0 + 0.5) / 16)), b1 = Math.min(h - 1, Math.floor((y1 - 0.5) / 16)); for (let b = b0; b <= Math.max(b0, b1); b++) for (let a = a0; a <= Math.max(a0, a1); a++) if (a < w && b < h) { const i = b * w + a, up = top - base[i]!; if (up > g[i]!) g[i] = up; } });
  return (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : g[y * w + x]!);
}
