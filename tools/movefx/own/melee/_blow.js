// Shared by 포켓몬 타워's own blows (시공의 미궁: punch, palm, kick, chop, slap, stomp, tail...): small marks sized for a 20 px body,
// all a function of time alone. Files starting with _ are helpers, not effects.
import { rng, clamp, fly, WHITE, TAU } from "../../core/index.js";

/** The moment every blow of this family lands. */
export const HIT = 0.07;
/** Fast in, slow out. */
export const out = (x) => 1 - (1 - clamp(x)) * (1 - clamp(x));

/** Rays round a white core: the mark of a blow landing. `u` 0..1 = its age; every other ray is shorter. */
export function pop(p, x, y, r, n, rot, C, u) {
  if (u >= 1 || u < 0) return;
  const L = r * (0.45 + 0.55 * out(u / 0.35)), from = u < 0.4 ? 0 : ((u - 0.4) / 0.6) * 0.85, fade = u < 0.5 ? 1 : 1 - (u - 0.5) / 0.5;
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU, len = L * (i % 2 ? 0.6 : 1), c = Math.cos(a), s = Math.sin(a);
    for (let d = from * len; d <= len; d += 0.5) {
      const v = d / len;
      p.dot(x + c * d, y + s * d, v < 0.35 ? WHITE : v < 0.7 ? C[5] : C[4], fade);
      if (r > 9 && v < 0.3) { p.dot(x + c * d - s, y + s * d + c, C[5], fade); p.dot(x + c * d + s, y + s * d - c, C[5], fade); }
    }
  }
  if (u < 0.35) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) p.px(x + dx, y + dy, WHITE);
}

/** A thin ring that opens and thins. `sy` = how flat it lies (1 = upright circle). */
export function ring(p, x, y, r0, r1, sy, C, u) {
  if (u >= 1 || u < 0) return;
  const r = r0 + (r1 - r0) * out(u), a = u < 0.35 ? 1 : 1 - (u - 0.35) / 0.65, n = Math.max(12, Math.round(r * 7));
  for (let i = 0; i < n; i++) { const g = (i / n) * TAU; p.dot(x + Math.cos(g) * r, y + Math.sin(g) * r * sy, u < 0.25 ? C[6] : u < 0.6 ? C[5] : C[4], a); }
}

/** Bits thrown out in a cone about `dir`, falling: stone chips, drops, splinters. The first `big` of them are two pixels. */
export function chips(p, age, x, y, n, seed, dir, spread, v0, v1, g, life, cols, big = 0) {
  for (let i = 0; i < n; i++) {
    const r = rng(seed, i), a = dir + r.range(-spread, spread), v = r.range(v0, v1), L = life * r.range(0.65, 1);
    if (age >= L) continue;
    const [px, py] = fly(x, y, Math.cos(a) * v, Math.sin(a) * v, age, g, 2.5), u = age / L, c = cols[Math.min(cols.length - 1, Math.floor(u * cols.length))];
    const al = u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4;
    p.dot(px, py, c, al);
    if (i < big) { p.dot(px + 1, py, c, al); p.dot(px, py + 1, cols[cols.length - 1], al); }
  }
}

/** Sparks: short streaks along their flight, white at the head. */
export function sparks(p, age, x, y, n, seed, dir, spread, v0, v1, life, C) {
  for (let i = 0; i < n; i++) {
    const r = rng(seed, i), a = dir + r.range(-spread, spread), v = r.range(v0, v1), L = life * r.range(0.6, 1);
    if (age >= L) continue;
    const [x1, y1] = fly(x, y, Math.cos(a) * v, Math.sin(a) * v, age, 240, 5), [x0, y0] = fly(x, y, Math.cos(a) * v, Math.sin(a) * v, Math.max(0, age - 0.035), 240, 5), u = age / L;
    p.line(x0, y0, x1, y1, (w) => (w > 0.6 ? (u < 0.5 ? WHITE : C[5]) : C[4]), u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4);
  }
}

/** Low puffs of dust that drift apart and thin out. */
export function dust(p, age, x, y, n, seed, r, v, life, col) {
  for (let i = 0; i < n; i++) {
    const q = rng(seed, i), a = q.range(0, TAU), L = life * q.range(0.7, 1);
    if (age >= L) continue;
    const u = age / L, d = v * out(u) * q.range(0.5, 1);
    p.disc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.45 - u * 3, r * q.range(0.6, 1) * (0.6 + 0.6 * u), col, 0.55 * (1 - u));
  }
}

/**
 * The path of a limb: a band along a circle about (cx, cy), flattened by sy, from angle a0 to a1. `head` 0..1 = how far the sweep has
 * come, `tail` = how much of the way is still drawn behind it, w = half its thickness at the head. White on the leading edge.
 */
export function sweep(p, cx, cy, R, sy, a0, a1, head, tail, w, C, fade = 1) {
  if (fade <= 0) return;
  const ah = a0 + (a1 - a0) * clamp(head), span = Math.abs(a1 - a0) * tail * Math.min(1, head * 1.6 + 0.15), dirn = Math.sign(a1 - a0) || 1, n = Math.max(6, Math.round(R * span * 1.7));
  for (let i = 0; i <= n; i++) {
    const v = i / n, a = ah - dirn * span * v, hw = w * (1 - v) ** 1.4;
    for (let k = -hw; k <= hw; k += 0.5) {
      const rr = R + k, e = Math.abs(k) / Math.max(0.5, hw);
      p.dot(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * sy, v < 0.1 && e < 0.7 ? WHITE : e > 0.72 ? C[3] : v < 0.45 ? C[5] : C[4], fade * (1 - v * 0.75));
    }
  }
}

/** Lines of speed behind something that moves along +x. */
export function speed(p, x, y, n, gap, len, C, a = 1) {
  for (let i = 0; i < n; i++) { const yy = y + (i - (n - 1) / 2) * gap, L = len * (i === (n - 1) / 2 ? 1 : 0.7); p.line(x, yy, x - L, yy, (v) => (v < 0.3 ? C[5] : C[4]), (v) => a * (1 - v)); }
}

/** A heart `s` px across its lobes, lit on its upper left. */
export function heart(p, x, y, s, C, a = 1) {
  const R = Math.ceil(s);
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const u = dx / s * 1.25, v = -dy / s * 1.25 + 0.25, f = (u * u + v * v - 1) ** 3 - u * u * v * v * v;
    if (f > 0) continue;
    p.dot(x + dx, y + dy, f > -0.08 ? C[2] : dx < 0 && dy < 0 ? C[6] : dy < 0 ? C[5] : C[4], a);
  }
}
