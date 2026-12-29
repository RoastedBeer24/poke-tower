// How the dice fall and the ball runs in the Game Corner's 3D tables (ui/components/games/table3d.ts draws them). Pure and seeded. The RULES decide the result first (sicbo.ts rollDice, wheel.ts spinWheel);
// what is worked out here only ends on it: the dice are really thrown (a small rigid body simulation) and then numbered so that the faces that came up are the ones rolled; the ball's way is laid backwards from its pocket.
import { WHEEL_ORDER } from './wheel';

export type V3 = [number, number, number];
export type Quat = [number, number, number, number]; // x y z w
export const seeded = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (t: number) => Math.max(0, Math.min(1, t));

// ---- quaternions ----
export const qMul = (a: Quat, b: Quat): Quat => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qNorm = (q: Quat): Quat => { const l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
/** The rotation as three columns (where x, y and z go). */
export function qAxes([x, y, z, w]: Quat): [V3, V3, V3] {
  return [[1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]];
}
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Apply columns `m` to v. */
export const turn = (m: [V3, V3, V3], v: V3): V3 => [m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2], m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2], m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2]];
const slerp = (a: Quat, b: Quat, t: number): Quat => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1; return qNorm([mix(a[0], b[0] * s, t), mix(a[1], b[1] * s, t), mix(a[2], b[2] * s, t), mix(a[3], b[3] * s, t)]); };

// ---- the dice ----
/** A die's edge, the tray's inner radius (table units). */
export const DIE = 0.27, TRAY = 0.98;
/** Which way each number looks on the die as it is modelled (opposite ones make seven). */
export const FACE: Record<number, V3> = { 1: [0, 0, 1], 6: [0, 0, -1], 2: [0, 1, 0], 5: [0, -1, 0], 3: [1, 0, 0], 4: [-1, 0, 0] };
/** Samples a second in a throw. */
export const RATE = 120;
export interface Throw { /** per die: x y z and the quaternion, a sample after another */ path: Float32Array[]; /** how each die is numbered: columns that turn the modelled die before it is thrown */ label: [V3, V3, V3][]; n: number }
/** The columns that bring the modelled die's side `v` to the axis `up`. */
export function labelOf(v: number, up: V3): [V3, V3, V3] {
  const side = (n: V3): V3 => (Math.abs(n[2]) > 0.5 ? [1, 0, 0] : [0, 0, 1]);
  const f = FACE[v]!, p = side(f), r = cross(f, p), q = side(up), s = cross(up, q);
  const at = (e: V3): V3 => { const a = dot(e, f), b = dot(e, p), c = dot(e, r); return [up[0] * a + q[0] * b + s[0] * c, up[1] * a + q[1] * b + s[1] * c, up[2] * a + q[2] * b + s[2] * c]; };
  return [at([1, 0, 0]), at([0, 1, 0]), at([0, 0, 1])];
}
interface Body { p: V3; v: V3; q: Quat; w: V3 }
const CORNERS: V3[] = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x * DIE / 2, y * DIE / 2, z * DIE / 2] as V3)));
const INERTIA = DIE * DIE / 6, G = 15, STEP = 1 / 480;
function hit(b: Body, r: V3, n: V3, bounce: number, mu: number) {
  const wr = cross(b.w, r), vr: V3 = [b.v[0] + wr[0], b.v[1] + wr[1], b.v[2] + wr[2]], vn = dot(vr, n); if (vn >= 0) return;
  const push = (d: V3, j: number) => { const k = cross(r, d); for (let i = 0; i < 3; i++) { b.v[i] = b.v[i]! + d[i]! * j; b.w[i] = b.w[i]! + k[i]! * j / INERTIA; } };
  const rn = cross(r, n), jn = -(1 + (vn < -0.7 ? bounce : 0)) * vn / (1 + dot(rn, rn) / INERTIA); push(n, jn);
  const t: V3 = [vr[0] - n[0] * vn, vr[1] - n[1] * vn, vr[2] - n[2] * vn], tl = Math.hypot(...t); if (tl < 1e-5) return;
  const d: V3 = [-t[0] / tl, -t[1] / tl, -t[2] / tl], rt = cross(r, d); push(d, Math.min(mu * jn, tl / (1 + dot(rt, rt) / INERTIA)));
}
const AXES: V3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const upOf = (q: Quat) => { const m = qAxes(q); let best = AXES[0]!, z = -2; for (const a of AXES) { const v = turn(m, a)[2]; if (v > z) { z = v; best = a; } } return { axis: best, z }; };
function tryThrow(rnd: () => number, count: number, from: V3): { path: number[][]; up: V3[] } | null {
  const bodies: Body[] = Array.from({ length: count }, (_, i) => ({ p: [from[0] - 0.06 - i * 0.02, from[1] + (i - (count - 1) / 2) * DIE * 1.45, from[2] + (i % 2) * 0.1], v: [-1.05 - rnd() * 0.8, (i - (count - 1) / 2) * 0.7 + (rnd() - 0.5) * 1.3, -0.2 - rnd() * 0.8],
    q: qNorm([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]), w: [(rnd() - 0.5) * 24, -8 - rnd() * 14, (rnd() - 0.5) * 18] }));
  const path: number[][] = bodies.map(() => []), rest = bodies.map(() => 0), every = Math.round(1 / STEP / RATE);
  for (let s = 0; s < 1.7 / STEP; s++) {
    if (s % every === 0) bodies.forEach((b, i) => path[i]!.push(...b.p, ...b.q));
    for (const [i, b] of bodies.entries()) {
      b.v[2] -= G * STEP; for (let k = 0; k < 3; k++) b.p[k] = b.p[k]! + b.v[k]! * STEP;
      const dq = qMul([b.w[0], b.w[1], b.w[2], 0], b.q); b.q = qNorm([b.q[0] + dq[0] * STEP / 2, b.q[1] + dq[1] * STEP / 2, b.q[2] + dq[2] * STEP / 2, b.q[3] + dq[3] * STEP / 2]);
      const m = qAxes(b.q); let low = 0, out = 0, nx = 0, ny = 0;
      for (const c of CORNERS) {
        const r = turn(m, c), z = b.p[2] + r[2], x = b.p[0] + r[0], y = b.p[1] + r[1], d = Math.hypot(x, y);
        if (z < 0) { low = Math.min(low, z); hit(b, r, [0, 0, 1], 0.38, 0.42); }
        if (d > TRAY && z < 0.6) { const n: V3 = [-x / d, -y / d, 0]; if (d - TRAY > out) { out = d - TRAY; nx = n[0]; ny = n[1]; } hit(b, r, n, 0.45, 0.2); }
      }
      b.p[2] -= low * 0.6; b.p[0] += nx * out * 0.6; b.p[1] += ny * out * 0.6;
      for (let k = 0; k < 3; k++) { b.w[k] = b.w[k]! * (1 - 0.7 * STEP); b.v[k] = b.v[k]! * (1 - 0.15 * STEP); }
      rest[i] = Math.hypot(...b.v) < 0.12 && Math.hypot(...b.w) < 0.6 && upOf(b.q).z > 0.995 ? rest[i]! + STEP : 0;
    }
    // dice keep apart as balls a little wider than themselves
    for (let i = 0; i < count; i++) for (let j = i + 1; j < count; j++) {
      const a = bodies[i]!, b = bodies[j]!, d: V3 = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]], l = Math.hypot(...d) || 1e-6, gap = DIE * 1.42 - l; if (gap <= 0) continue;
      const n: V3 = [d[0] / l, d[1] / l, d[2] / l], vn = (b.v[0] - a.v[0]) * n[0] + (b.v[1] - a.v[1]) * n[1] + (b.v[2] - a.v[2]) * n[2];
      for (let k = 0; k < 3; k++) { a.p[k] = a.p[k]! - n[k]! * gap * 0.3; b.p[k] = b.p[k]! + n[k]! * gap * 0.3; if (vn < 0) { a.v[k] = a.v[k]! + n[k]! * vn * 0.7; b.v[k] = b.v[k]! - n[k]! * vn * 0.7; } }
    }
    if (rest.every(r => r > 0.05)) {
      // lie down flat, exactly
      const up = bodies.map(b => upOf(b.q).axis), ends = bodies.map((b, i): Quat => { const u = turn(qAxes(b.q), up[i]!), ax = cross(u, [0, 0, 1]), q = qNorm([ax[0], ax[1], ax[2], 1 + u[2]]); return qNorm(qMul(q, b.q)); });
      for (let k = 1; k <= 10; k++) bodies.forEach((b, i) => path[i]!.push(b.p[0], b.p[1], mix(b.p[2], DIE / 2, k / 10), ...slerp(b.q, ends[i]!, k / 10)));
      const apart = bodies.every((a, i) => bodies.every((b, j) => j <= i || Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) > DIE * 1.3));
      return apart ? { path, up } : null;
    }
  }
  return null;   // leaning on something: thrown again
}
/** Three dice thrown from `from` that come to rest showing `dice`. */
export function throwDice(dice: readonly number[], seed: number, from: V3 = [0.62, 0, 0.62]): Throw {
  const rnd = seeded(seed);
  for (let k = 0; k < 60; k++) {
    const t = tryThrow(rnd, dice.length, from); if (!t) continue;
    return { path: t.path.map(p => Float32Array.from(p)), label: t.up.map((u, i) => labelOf(dice[i]!, u)), n: t.path[0]!.length / 7 };
  }
  return lying(dice, rnd);
}
/** Dice that already lie there (before the first throw, or without motion). */
export function lying(dice: readonly number[], rnd: () => number = seeded(7)): Throw {
  return { path: dice.map((_, i) => { const a = (rnd() - 0.5) * 1.2; return Float32Array.from([(i - (dice.length - 1) / 2) * DIE * 1.9, (rnd() - 0.5) * 0.24 - 0.12, DIE / 2, 0, 0, Math.sin(a / 2), Math.cos(a / 2)]); }), label: dice.map(v => labelOf(v, [0, 0, 1])), n: 1 };
}
/** Die i at `t` seconds after it left the cup: its place and how it is turned (numbering included). */
export function dieAt(th: Throw, i: number, t: number): { p: V3; m: [V3, V3, V3] } {
  const f = Math.max(0, Math.min(th.n - 1, t * RATE)), a = Math.floor(f), b = Math.min(th.n - 1, a + 1), k = f - a, P = th.path[i]!, g = (o: number, j: number) => P[o * 7 + j]!;
  const q = slerp([g(a, 3), g(a, 4), g(a, 5), g(a, 6)], [g(b, 3), g(b, 4), g(b, 5), g(b, 6)], k), m = qAxes(q), L = th.label[i]!;
  return { p: [mix(g(a, 0), g(b, 0), k), mix(g(a, 1), g(b, 1), k), mix(g(a, 2), g(b, 2), k)], m: [turn(m, L[0]), turn(m, L[1]), turn(m, L[2])] };
}

// ---- the wheel ----
/** The wheel cut through: radius → height of what the ball runs on. */
export const RING = 0.99, POCKET_OUT = 0.735, POCKET_IN = 0.55, BALL = 0.043;
const FLOOR: [number, number][] = [[0.5, -0.03], [POCKET_OUT, -0.03], [POCKET_OUT + 0.02, 0.022], [RING, 0.035], [1.18, 0.085], [1.25, 0.12]];
export const wheelFloor = (r: number) => { for (let i = 1; i < FLOOR.length; i++) if (r <= FLOOR[i]![0]) { const [a, za] = FLOOR[i - 1]!, [b, zb] = FLOOR[i]!; return mix(za, zb, clamp((r - a) / (b - a))); } return 0.12; };
export const POCKET = Math.PI * 2 / 37;
/** Where on the wheel (before it turns) number n's pocket is. The numbers go clockwise, as on a real one. */
export const pocketAngle = (n: number) => -WHEEL_ORDER.indexOf(n) * POCKET;
/** When the ball leaves the rim, when it lies still, when the wheel does (seconds). */
export const LEAVE = 2.75, SETTLE = 4.1, STOP = 4.9;
/** When the cup lets the dice go; when the result is told (ms after the button). */
export const POUR = 1.18, DICE_MS = 3000, WHEEL_MS = Math.round((SETTLE + 0.55) * 1000);
export interface Spin { from: number; to: number; hops: { t: number; off: number; r: number; up: number }[]; n: number }
/** The wheel's turn from angle `from` to one with n's pocket before the player, and the ball's hops into it. */
export function spinTo(n: number, from: number, seed: number): Spin {
  const rnd = seeded(seed), end = -Math.PI / 2 + (rnd() - 0.5) * 0.5 - pocketAngle(n), two = Math.PI * 2, to = from + two * 2 + ((end - from) % two + two) % two;
  const over = rnd() < 0.4 ? -1 : 1 + Math.floor(rnd() * 2);
  return { from, to, n, hops: [{ t: LEAVE, off: 11 + rnd() * 3, r: 1.18, up: 0 }, { t: LEAVE + 0.44, off: 4.6 + rnd() * 1.6, r: 0.93, up: 0.02 }, { t: LEAVE + 0.78, off: over + 1, r: 0.78, up: 0.17 + rnd() * 0.06 }, { t: LEAVE + 1.05, off: over, r: 0.68, up: 0.1 }, { t: LEAVE + 1.27, off: 0, r: 0.655, up: 0.075 }, { t: SETTLE, off: 0, r: 0.64, up: 0.012 }] };
}
const run = (u: number) => { const a = 0.08; u = clamp(u); return u < a ? u * u / a : 1 - (1 - u) * (1 - u) / (1 - a); };
export const rotorAt = (s: Spin, t: number) => mix(s.from, s.to, run(t / STOP));
/** The ball at `t` seconds: its place over the table. */
export function ballAt(s: Spin, t: number): V3 {
  const home = pocketAngle(s.n), put = (a: number, r: number, z: number): V3 => [Math.cos(a) * r, Math.sin(a) * r, z];
  if (t < LEAVE) { const left = LEAVE - Math.max(0, t), a = rotorAt(s, LEAVE) + home + s.hops[0]!.off * POCKET + 2.3 * left + 2.1 * left * left; return put(a, 1.195 - 0.015 * clamp(1 - left / 0.5), wheelFloor(1.19) + BALL); }
  let i = 1; while (i < s.hops.length - 1 && t > s.hops[i]!.t) i++;
  const a = s.hops[i - 1]!, b = s.hops[i]!, k = clamp((t - a.t) / (b.t - a.t)), r = mix(a.r, b.r, k), off = mix(a.off, b.off, k), lift = 4 * b.up * k * (1 - k), base = i <= 1 ? wheelFloor(r) : mix(wheelFloor(a.r), wheelFloor(b.r), k);
  return put(rotorAt(s, t) + home + off * POCKET, r, base + BALL + lift);
}
