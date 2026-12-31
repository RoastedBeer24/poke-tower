// 시공의 미궁 2.0: the ground everything stands on. Height is real: terraces a STEP apart with cliffs between them, slopes that join them, water one wades or swims in, tall grass, trees and rocks. The rules and the picture read the very same shape
// (`edge` = how far inside a terrace a point is: the cliff runs where it is 0), so what looks open is open. px: x east, y south, z up; a cell is 16 px. Nothing here is taken from the first maze.
export const CELL = 16, STEP = 24, FINE = 4;
/** what a cell is: . meadow  , tall grass  : path  s sand  ~ shallow water  w deep water  T tree  R rock  X cracked rock (can be broken)  # outside */
export type Kind = '.' | ',' | ':' | 's' | '~' | 'w' | 'T' | 'R' | 'X' | '#';
export interface LandSrc { name: string; /** levels 0-9 a cell; ^ v < > = a slope that rises that way */ up: string[]; is: string[]; /** named places: [x, y] cells */ at?: Record<string, [number, number][]> }
export interface Gait { swim?: boolean; fly?: boolean }
interface Ramp { a: number; b: number; /** cells of the run, which one this is, counted from its foot */ n: number; i: number; dx: number; dy: number }
/** what fights leave on the ground for a while */
export interface Mark { k: 'burnt' | 'ice' | 'broken'; /** world time it ends (Infinity = for good) */ till: number }
const hash = (x: number, y: number, s: number) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** smooth noise, 0..1 */
export function noise(x: number, y: number, s = 1): number { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, U = u * u * (3 - 2 * u), V = v * v * (3 - 2 * v); return (hash(i, j, s) * (1 - U) + hash(i + 1, j, s) * U) * (1 - V) + (hash(i, j + 1, s) * (1 - U) + hash(i + 1, j + 1, s) * U) * V; }
export const fbm = (x: number, y: number, s = 1) => noise(x, y, s) * 0.55 + noise(x * 2.1, y * 2.1, s + 7) * 0.29 + noise(x * 4.3, y * 4.3, s + 13) * 0.16;
export class Land {
  readonly w: number; readonly h: number; readonly W: number; readonly H: number; readonly kind: Kind[]; readonly lv: Float32Array; readonly ramp: (Ramp | null)[]; readonly top: number;
  private fine: Uint8Array; private wet: Uint8Array; private fw: number; marks = new Map<number, Mark>(); /** counts up with every change of the marks (the picture follows it) */ ver = 0;
  constructor(readonly src: LandSrc) {
    const w = this.w = src.up[0]!.length, h = this.h = src.up.length; this.W = w * CELL; this.H = h * CELL;
    for (const rows of [src.up, src.is]) if (rows.length !== h || rows.some(r => r.length !== w)) throw new Error(`${src.name}: rows of different lengths (${rows.map(r => r.length).join(' ')})`);
    this.kind = src.is.join('').split('') as Kind[]; this.ramp = Array(w * h).fill(null); this.lv = new Float32Array(w * h);
    const c = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? '#' : src.up[y]![x]!), DIR: Record<string, [number, number]> = { '^': [0, -1], v: [0, 1], '<': [-1, 0], '>': [1, 0] };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = c(x, y), d = DIR[q]; if (!d) { this.lv[y * w + x] = Number(q); continue; }
      let i = 0, n = 1; while (c(x - d[0] * (i + 1), y - d[1] * (i + 1)) === q) i++; while (c(x + d[0] * n, y + d[1] * n) === q) n++; const a = Number(c(x - d[0] * (i + 1), y - d[1] * (i + 1))), b = Number(c(x + d[0] * n, y + d[1] * n)); if (!(b > a)) throw new Error(`${src.name}: the slope at ${x},${y} goes from ${a} to ${b}`); this.ramp[y * w + x] = { a, b, n: n + i, i, dx: d[0], dy: d[1] }; this.lv[y * w + x] = a; }
    this.top = Math.max(...this.lv, 0);
    const fw = this.fw = this.W / FINE; this.fine = new Uint8Array(fw * this.H / FINE); this.wet = new Uint8Array(this.fine.length);
    for (let j = 0; j < this.H / FINE; j++) for (let i = 0; i < fw; i++) { const x = (i + 0.5) * FINE, y = (j + 0.5) * FINE; let l = 0; while (l < this.top && this.edge(x, y, l + 1) > 0) l++; this.fine[j * fw + i] = l; this.wet[j * fw + i] = this.pool(x, y) > 0 ? (this.deepness(x, y) > 0.5 ? 2 : 1) : 0; }
  }
  cell(x: number, y: number) { const i = Math.floor(x / CELL), j = Math.floor(y / CELL); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
  /** a number a cell, run smoothly from middle to middle */
  private blend(x: number, y: number, f: (i: number) => number) { const X = x / CELL - 0.5, Y = y / CELL - 0.5, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, at = (a: number, b: number) => f(Math.max(0, Math.min(this.h - 1, b)) * this.w + Math.max(0, Math.min(this.w - 1, a))); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; }
  /** how ragged edges are here: not at all beside a slope */
  private rag(x: number, y: number) { const n = this.blend(x, y, i => (this.ramp[i] ? 1 : 0)); return (fbm(x / 26, y / 26, 3) - 0.5) * 0.5 * Math.max(0, 1 - n * 3); }
  /** > 0 = within the terrace of level k (or higher) */
  edge(x: number, y: number, k: number) { return this.blend(x, y, i => (this.lv[i]! >= k ? 1 : 0)) - 0.5 + this.rag(x, y); }
  /** > 0 = water */
  pool(x: number, y: number) { return this.blend(x, y, i => (this.kind[i] === '~' || this.kind[i] === 'w' ? 1 : 0)) - 0.5 + (fbm(x / 22 + 40, y / 22, 5) - 0.5) * 0.4; }
  deepness(x: number, y: number) { return this.blend(x, y, i => (this.kind[i] === 'w' ? 1 : 0)); }
  rampAt(x: number, y: number): Ramp | null { const c = this.cell(x, y); return c < 0 ? null : this.ramp[c]!; }
  /** the ground's height */
  z(x: number, y: number): number {
    const c = this.cell(x, y); if (c < 0) return this.top * STEP + 60; const r = this.ramp[c];
    if (r) { const u = r.dx ? (r.dx > 0 ? x / CELL - Math.floor(x / CELL) : 1 - (x / CELL - Math.floor(x / CELL))) : r.dy > 0 ? y / CELL - Math.floor(y / CELL) : 1 - (y / CELL - Math.floor(y / CELL)); return (r.a + (r.b - r.a) * (r.i + u) / r.n) * STEP; }
    return this.fine[Math.floor(y / FINE) * this.fw + Math.floor(x / FINE)]! * STEP;
  }
  /** 0 dry, 1 one wades, 2 one swims (frozen water is ground) */
  water(x: number, y: number): 0 | 1 | 2 { const c = this.cell(x, y); if (c < 0 || this.marks.get(c)?.k === 'ice') return 0; return this.wet[Math.floor(y / FINE) * this.fw + Math.floor(x / FINE)] as 0 | 1 | 2; }
  kindAt(x: number, y: number): Kind { const c = this.cell(x, y); return c < 0 ? '#' : this.kind[c]!; }
  mark(x: number, y: number) { const c = this.cell(x, y); return c < 0 ? undefined : this.marks.get(c); }
  grass(x: number, y: number) { const c = this.cell(x, y); return c >= 0 && this.kind[c] === ',' && !this.marks.has(c); }
  /** a tree, a rock: nobody walks or flies through it */
  solid(x: number, y: number) { const c = this.cell(x, y); if (c < 0) return true; const k = this.kind[c]!; if (k === '#') return true; if (k === 'X') return this.marks.get(c)?.k !== 'broken'; if (k !== 'T' && k !== 'R') return false; const dx = x - (c % this.w + 0.5) * CELL, dy = y - (Math.floor(c / this.w) + 0.5) * CELL; return dx * dx + dy * dy < (k === 'T' ? 50 : 90); }
  /** may a body that stands at height z go there? */
  open(x: number, y: number, z: number, g: Gait) { if (this.solid(x, y)) return false; if (!g.fly && this.z(x, y) > z + 6) return false; return g.fly || g.swim || this.water(x, y) < 2; }
  put(c: number, m: Mark) { this.marks.set(c, m); this.ver++; }
  tick(now: number) { for (const [c, m] of this.marks) if (m.till <= now) { this.marks.delete(c); this.ver++; } }
  /** does the ground stand in the way of a straight line between two points in the air? null = it is clear, else where it strikes */
  hits(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): { x: number; y: number; z: number; u: number } | null { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5)); for (let i = 1; i <= n; i++) { const u = i / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u, z = z0 + (z1 - z0) * u; if (this.z(x, y) > z + 1 || (this.solid(x, y) && z < this.z(x, y) + 26)) return { x, y, z, u }; } return null; }
  /** Cells from one place to another for somebody who moves like that (the ways down a cliff count, at a price); null = there is none. */
  way(x0: number, y0: number, x1: number, y1: number, g: Gait, max = 900): [number, number][] | null {
    const s = this.cell(x0, y0), e = this.cell(x1, y1), w = this.w; if (s < 0 || e < 0) return null; if (s === e) return [[x1, y1]];
    const cost = new Map<number, number>([[s, 0]]), from = new Map<number, number>(), heap: [number, number][] = [[0, s]], mid = (c: number): [number, number] => [(c % w + 0.5) * CELL, (Math.floor(c / w) + 0.5) * CELL]; let n = 0, best = s, bd = 1e9;
    const push = (p: number, c: number) => { heap.push([p, c]); let i = heap.length - 1; while (i) { const q = (i - 1) >> 1; if (heap[q]![0] <= heap[i]![0]) break; [heap[q], heap[i]] = [heap[i]!, heap[q]!]; i = q; } }, pop = () => { const t = heap[0]!, l = heap.pop()!; if (heap.length) { heap[0] = l; let i = 0; for (;;) { let k = i * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1]![0] < heap[k]![0]) k++; if (heap[i]![0] <= heap[k]![0]) break; [heap[k], heap[i]] = [heap[i]!, heap[k]!]; i = k; } } return t[1]; };
    const ex = e % w, ey = Math.floor(e / w);
    while (heap.length && n++ < max) {
      const c = pop(), cx = c % w, cy = Math.floor(c / w), d = Math.hypot(cx - ex, cy - ey); if (d < bd) { bd = d; best = c; } if (c === e) break; const [mx, my] = mid(c), z = this.z(mx, my);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const X = cx + dx, Y = cy + dy; if (X < 0 || Y < 0 || X >= w || Y >= this.h) continue; const q = Y * w + X, [px, py] = mid(q), zz = this.z(px, py); const same = this.ramp[c] || this.ramp[q] ? Math.abs(zz - z) < STEP * 0.8 : Math.abs(zz - z) < 2; if (this.solid(px, py)) continue; if (!g.fly && !same && zz > z) continue; if (!g.fly && !g.swim && this.water(px, py) === 2) continue;
        if (dx && dy && (!this.open(mx + dx * 16, my, z, g) || !this.open(mx, my + dy * 16, z, g))) continue;
        const v = cost.get(c)! + (dx && dy ? 1.42 : 1) * (this.water(px, py) === 1 && !g.swim && !g.fly ? 1.5 : 1) + (!g.fly && !same ? 7 : 0); if (v < (cost.get(q) ?? 1e9)) { cost.set(q, v); from.set(q, c); push(v + Math.hypot(X - ex, Y - ey), q); }
      }
    }
    const end = cost.has(e) ? e : best; if (end === s) return null; const out: [number, number][] = [end === e ? [x1, y1] : mid(end)]; for (let c = from.get(end)!; c !== undefined && c !== s; c = from.get(c)!) out.push(mid(c)); return out.reverse();
  }
}
