// How the Game Corner's two machines move (ui/components/games/Slots3d.tsx, Capsule3d.tsx). Pure: the rules (corner.ts, gp.ts) decide first, this only ends on what they decided.
import { REEL, type Reel } from '../corner';
import type { V3 } from './tableMotion';

// ---- the slot machine's reels ----
/** One reel's strip: what lies round it. Every picture is on it, the common ones more often. */
export const STRIP: Reel[] = ['seven', 'cherry', 'oddish', 'marill', 'cherry', 'pikachu', 'oddish', 'bar', 'marill', 'cherry', 'pikachu', 'oddish', 'marill', 'cherry'];
export const STEP = Math.PI * 2 / STRIP.length, STOPS = [1.05, 1.6, 2.2] as const, SPUN = STOPS[2] + 0.25, PULL = 0.42;
export interface Reels { a0: number[]; a1: number[] }
/** Angles for a pull: from `from` on to the pictures of `end`, always the same way round and at least three turns. `r` 0-1 picks among a picture's places. */
export function reelsTo(end: readonly Reel[], from: readonly number[], r: () => number): Reels {
  const a1 = end.map((s, i) => { const at = STRIP.flatMap((x, k) => (x === s ? [k] : [])), k = at[Math.min(at.length - 1, Math.floor(r() * at.length))]!, T = Math.PI * 2, turns = Math.ceil((from[i]! - k * STEP) / T) + 3 + i * 2; return k * STEP + turns * T; });
  return { a0: [...from], a1 };
}
/** Reel `i`'s angle `t` seconds after the pull: up to speed, steady, then it falls into place with a little spring. */
export function reelAt(q: Reels, i: number, t: number): number {
  const a = q.a0[i]!, b = q.a1[i]!, S = STOPS[i]!, W = 0.16; if (t <= W) return a; if (t >= S + 0.22) return b;
  if (t > S) { const u = (t - S) / 0.22; return b + Math.sin(u * Math.PI) * (1 - u) * STEP * 0.22; }
  const R = 0.3, len = S - W, u = t - W, v = (b - a) / (len - R / 2); return u < R ? a + v * u * u / (2 * R) : a + v * (u - R / 2);
}
/** which picture stands on the line at angle `a` */
export const shownAt = (a: number): Reel => STRIP[((Math.round(a / STEP) % STRIP.length) + STRIP.length) % STRIP.length]!;
/** the lever: 0 = up, 1 = pulled down */
export const leverAt = (t: number) => (t < 0 || t > PULL + 0.5 ? 0 : t < 0.2 ? Math.sin(t / 0.2 * Math.PI / 2) : t < PULL ? 1 : Math.pow(1 - (t - PULL) / 0.5, 2) * Math.cos((t - PULL) * 14));
/** The lever under a hand: it follows a little stiffly, clicks home at the bottom (once a pull), and springs up when it is let go. */
export class Lever {
  l = 0; to = 0; v = 0; held = false; private home = false;
  grab() { this.held = true; this.to = this.l; this.v = 0; }
  pull(d: number) { this.to = Math.max(0, Math.min(1, this.to + d)); }
  free() { this.held = false; }
  /** a moment later; true as it comes to the bottom */
  step(dt: number): boolean {
    if (this.held) { this.l += (this.to - this.l) * Math.min(1, dt * 20); if (this.l > 0.93 && !this.home) { this.home = true; return true; } if (this.l < 0.35) this.home = false; return false; }
    for (let i = 0; i < 3; i++) { this.v += (-this.l * 190 - this.v * 12) * dt / 3; this.l += this.v * dt / 3; } if (Math.abs(this.l) < 0.004 && Math.abs(this.v) < 0.1) this.l = this.v = 0; if (this.l < 0.35) this.home = false; this.to = Math.max(0, this.l); return false;
  }
}
export const symbols = REEL;
/** Coin `i` of a win, `t` seconds after it is told: out of the slot and into the tray (null = not out yet). `W` = half the tray's width. */
export function coinAt(i: number, t: number, W: number): { p: V3; tilt: number; turn: number } | null {
  const u = t - i * 0.055; if (u < 0) return null; const h = (n: number) => { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); }, x1 = (h(1) * 2 - 1) * W, y1 = (h(2) - 0.5) * 0.12, z1 = 0.02 + Math.floor(i / 9) * 0.02 + h(3) * 0.012, T = 0.4, k = Math.min(1, u / T);
  const hop = u > T ? Math.max(0, Math.sin(Math.min(1, (u - T) / 0.2) * Math.PI)) * 0.03 : 0;
  return { p: [x1 * k, y1 * k + (1 - k) * 0.06, (0.24 - z1) * (1 - k * k) + z1 + hop], tilt: (1 - k) * 1.4 + (h(4) - 0.5) * 0.5 * k, turn: h(5) * 6.3 + u * (1 - k) * 9 };
}

// ---- the capsule machine ----
export const CAP_R = 0.115, DOME_R = 0.5;
/** Capsules lying in the dome's bowl: worked out once, the same everywhere. Middle of the dome = 0,0,0. */
export function heap(n = 24): V3[] {
  let s = 77; const r = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }, p: V3[] = Array.from({ length: n }, () => [(r() - 0.5) * 0.6, (r() - 0.5) * 0.6, r() * 0.6]);
  const FLOOR = -0.2, D = CAP_R * 2;
  for (let step = 0; step < 900; step++) {
    for (const q of p) q[2] -= 0.004 * (step < 760 ? 1 : 0.25);
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const a = p[i]!, b = p[j]!, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as V3, l = Math.hypot(...d) || 1e-6; if (l < D) { const m = (D - l) / 2 / l; for (let c = 0; c < 3; c++) { a[c]! -= d[c]! * m; b[c]! += d[c]! * m; } } }
      for (const q of p) { const l = Math.hypot(...q), R = DOME_R - CAP_R - 0.012; if (l > R) for (let c = 0; c < 3; c++) q[c]! *= R / l; if (q[2] < FLOOR + CAP_R) q[2] = FLOOR + CAP_R; }
    }
  }
  return p;
}
/** The capsules as they tumble while the knob is turned: the same heap, let go. `stir` = how fast the knob turns (radians a second); the wheel under them pushes them round and up. Only for the eye: nothing is decided here. */
export class Tumble {
  v: V3[]; /** how each lies: a quaternion */ q: [number, number, number, number][]; private n = 0; private quiet = 9;
  constructor(public p: V3[] = heap()) { this.v = p.map(() => [0, 0, 0]); this.q = p.map((_, i) => { const a = i * 1.2, k = Math.hypot(1, 0.6, 0.4); return [Math.sin(a) / k, Math.sin(a) * 0.6 / k, Math.sin(a) * 0.4 / k, Math.cos(a)]; }); }
  /** left alone long enough: they lie still (and are not worked out any more) */
  get calm() { return this.quiet > 2.5; }
  step(dt: number, stir: number) {
    this.quiet = stir > 0.2 ? 0 : this.quiet + dt; if (this.calm) return;
    const N = this.p.length, D = CAP_R * 2, R = DOME_R - CAP_R - 0.012, h = Math.min(dt, 1 / 30) / 3; this.n++;
    for (let s = 0; s < 3; s++) {
      for (let i = 0; i < N; i++) { const p = this.p[i]!, v = this.v[i]!; v[2] -= 3.4 * h; if (stir > 0.2 && p[2] < 0.12) { const k = Math.min(1, stir / 6) * h, w = Math.sin(this.n * 0.37 + i * 2.4), r = Math.hypot(p[0], p[1]) + 0.05; v[0] += (p[1] / r * 5 + w * 4) * k; v[1] += (-p[0] / r * 5 + Math.cos(this.n * 0.29 + i) * 4) * k; v[2] += Math.max(0, Math.sin(this.n * 0.21 + i * 1.7)) * 11 * k; } const f = 1 - (stir > 0.2 ? 1.6 : 6) * h; for (let c = 0; c < 3; c++) { v[c]! *= f; p[c]! += v[c]! * h; } }
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const a = this.p[i]!, b = this.p[j]!, x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z) || 1e-6; if (l >= D) continue; const m = (D - l) * 0.5 / l, va = this.v[i]!, vb = this.v[j]!, rel = ((va[0] - vb[0]) * x + (va[1] - vb[1]) * y + (va[2] - vb[2]) * z) / l, e = Math.max(0, rel) * 0.56 / l; for (const [c, d] of [[0, x], [1, y], [2, z]] as const) { a[c] -= d * m; b[c] += d * m; va[c] -= d * e; vb[c] += d * e; } }
      for (let i = 0; i < N; i++) { const p = this.p[i]!, v = this.v[i]!, l = Math.hypot(...p); if (l > R) { const x = p.map(c => c / l) as V3, out = v[0] * x[0] + v[1] * x[1] + v[2] * x[2]; for (let c = 0; c < 3; c++) { p[c] = x[c]! * R; if (out > 0) v[c]! -= x[c]! * out * 1.25; } } if (p[2] < -0.2 + CAP_R) { p[2] = -0.2 + CAP_R; if (v[2] < 0) v[2] *= -0.2; v[0] *= 0.94; v[1] *= 0.94; } }
    }
    for (let i = 0; i < N; i++) { const v = this.v[i]!, q = this.q[i]!, k = Math.min(dt, 1 / 30) / CAP_R / 2, x = -v[1] * k, y = v[0] * k, [a, b, c, w] = q, n: [number, number, number, number] = [a + x * w + y * c, b + y * w - x * c, c + x * b - y * a, w - x * a - y * b], l = Math.hypot(...n); this.q[i] = n.map(o => o / l) as typeof q; }
  }
}
/** The knob under a hand: it only goes on clockwise, a whole turn brings a capsule. A tooth every eighth of a turn keeps it from slipping back; it follows the hand a little late, as a stiff thing does. */
export const NEED = Math.PI * 2, TOOTH = Math.PI / 4;
export class Knob {
  at = 0; to = 0; speed = 0;
  /** the hand goes on by `da` radians (clockwise > 0); `most` = how far it may go as yet (the coin isn't in) */
  pull(da: number, most = NEED) { this.to = Math.max(Math.floor((this.at + 1e-6) / TOOTH) * TOOTH, Math.min(most, this.to + da)); }
  /** let go: it settles on its last tooth. */
  free() { this.to = Math.max(Math.floor((this.at + 1e-6) / TOOTH) * TOOTH, 0); }
  /** a moment later: how many teeth went by, and whether it has gone round */
  step(dt: number): { teeth: number; done: boolean } { const was = this.at, d = Math.max(-6 * dt, Math.min(9 * dt, (this.to - was) * Math.min(1, dt * 16))); this.at = was + d; if (Math.abs(this.to - this.at) < 0.004) this.at = this.to; this.speed = dt > 0 ? Math.max(0, (this.at - was) / dt) : 0; return { teeth: Math.max(0, Math.floor((this.at + 1e-6) / TOOTH) - Math.floor((was + 1e-6) / TOOTH)), done: this.at >= NEED - 0.005 }; }
  again() { this.at = this.to = this.speed = 0; }
}
/** seconds: the capsule falls out, lies still, is open */
export const DROP = 1.05, LIES = 1.95, OPEN = 2.5, CAPSULE_T = 3;
/** The capsule that comes out: from the mouth at `a` to `b` before the machine, with one hop; `roll` = how far it has rolled, `open` 0-1 = its halves apart. */
export function outAt(t: number, a: V3, b: V3): { p: V3; roll: number; open: number } | null {
  if (t < DROP) return null; const T = LIES - DROP, u = Math.min(1, (t - DROP) / T), k = 1 - Math.pow(1 - u, 2.2), f = 0.34, y = a[1] + (b[1] - a[1]) * k, x = a[0] + (b[0] - a[0]) * k;
  const z = u < f ? a[2] + (b[2] - a[2]) * (u / f) ** 2 : b[2] + Math.abs(Math.sin((u - f) / (1 - f) * Math.PI * 2)) * 0.1 * Math.pow(1 - (u - f) / (1 - f), 1.6), o = Math.max(0, Math.min(1, (t - OPEN) / 0.4));
  return { p: [x, y, z], roll: (1 - k) * Math.hypot(b[0] - a[0], b[1] - a[1]) / CAP_R, open: o * o * (3 - 2 * o) };
}
