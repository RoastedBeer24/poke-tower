// 시공의 미궁: each move's own picture (game/games/maze/moveFx.ts says which). A swing, a dash, a burst, a thing landing and a move on yourself are over in a moment, so each is an
// `Act`: begun once (dust, sparks, a shake), then drawn for its short life on the ground and over everybody. Rays and breaths last as long as their attack and are drawn from it.
// Everything here is made of plain shapes: arcs, slivers, rings, a few small signs (a fist, a foot, an eye, a sword...) and the flying things' pictures.
import { at, hex, P, Rng, WHITE, type Painter } from '../../../vendor/pixelfx/index.js';
import { bits, EL, shapeAt, type El } from '../legend/looks';
import type { Scene } from '../legend/scene';

const PI = Math.PI, TAU = PI * 2, { sin, cos, min, max, hypot, atan2 } = Math, clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export type ActWay = 'arc' | 'dash' | 'burst' | 'fall' | 'self';
export interface Act { way: ActWay; k: string; x: string[]; e: El; px: number; py: number; a: number; r: number; half: number; x2: number; y2: number; t: number; life: number; seed: number; i: number }
const LIFE: Record<ActWay, number> = { arc: 0.27, dash: 0.32, burst: 0.55, fall: 0.5, self: 0.75 };
export const newAct = (way: ActWay, k: string, x: string[], e: El, px: number, py: number, o: Partial<Act> = {}): Act => ({ way, k, x, e, px, py, a: 0, r: 40, half: 0.9, x2: px, y2: py, t: 0, life: LIFE[way] * (k === 'rain' || k === 'roots' || k === 'block' ? 1.5 : 1), seed: 1, i: 0, ...o });

// ---- small signs, pointing right (y down); several outlines = several pieces
const SIGN: Record<string, number[][][]> = {
  fist: [[[1.05, -0.9], [1.35, -0.7], [1.15, -0.45], [1.4, -0.22], [1.15, 0], [1.4, 0.22], [1.15, 0.45], [1.35, 0.7], [1.05, 0.9], [-0.55, 0.9], [-1.15, 0.45], [-1.15, -0.5], [-0.55, -0.9]]],
  foot: [[[1.5, -0.15], [1.36, 0.5], [0.3, 0.64], [-1, 0.56], [-1.36, 0.05], [-1.2, -0.56], [-0.3, -0.64], [0.6, -0.6]]],
  palm: [[[0.3, -1], [1, -0.86], [1.26, -0.3], [1.26, 0.3], [1, 0.86], [0.3, 1], [-0.8, 0.7], [-1.06, 0], [-0.8, -0.7]]],
  eye: [[[-1.5, 0], [-0.6, -0.74], [0.6, -0.74], [1.5, 0], [0.6, 0.74], [-0.6, 0.74]]],
  sword: [[[2, 0], [1.5, 0.24], [-0.45, 0.24], [-0.45, 0.7], [-0.75, 0.7], [-0.75, 0.2], [-1.6, 0.15], [-1.6, -0.15], [-0.75, -0.2], [-0.75, -0.7], [-0.45, -0.7], [-0.45, -0.24], [1.5, -0.24]]],
  shield: [[[-0.92, -1], [0.92, -1], [0.92, 0.15], [0, 1.16], [-0.92, 0.15]]],
  zee: [[[-0.8, -0.9], [0.8, -0.9], [0.8, -0.5], [-0.2, 0.5], [0.8, 0.5], [0.8, 0.9], [-0.8, 0.9], [-0.8, 0.5], [0.2, -0.5], [-0.8, -0.5]]],
  bang: [[[-0.3, -1.1], [0.3, -1.1], [0.2, 0.3], [-0.2, 0.3]], [[-0.26, 0.6], [0.26, 0.6], [0.26, 1.1], [-0.26, 1.1]]],
  quest: [[[-0.7, -0.55], [-0.4, -1.1], [0.4, -1.1], [0.75, -0.6], [0.3, 0.05], [0.25, 0.4], [-0.2, 0.4], [-0.2, -0.1], [0.25, -0.6], [0.1, -0.75], [-0.2, -0.7], [-0.32, -0.45]], [[-0.24, 0.65], [0.24, 0.65], [0.24, 1.1], [-0.24, 1.1]]],
  chevron: [[[0.95, 0], [-0.25, 0.95], [-0.95, 0.95], [0.25, 0], [-0.95, -0.95], [-0.25, -0.95]]],
  up: [[[0, -1.1], [0.85, 0], [0.32, 0], [0.32, 1], [-0.32, 1], [-0.32, 0], [-0.85, 0]]],
  lips: [[[-1.3, 0], [-0.6, -0.62], [0, -0.3], [0.6, -0.62], [1.3, 0], [0.6, 0.66], [-0.6, 0.66]]],
  block: [[[-1, -1], [1, -1], [1, 1], [-1, 1]]],
  moon: [[[0.35, -1], [-0.45, -0.85], [-0.95, -0.25], [-0.95, 0.25], [-0.45, 0.85], [0.35, 1], [-0.1, 0.5], [-0.3, 0], [-0.1, -0.5]]],
  tooth: [[[-0.5, 0], [0.5, 0], [0, 1]]],
};
/** A sign at (x, y), `s` big, turned by `q`: a dark rim, its colour, a lighter upper side. */
function sign(p: Painter, name: string, x: number, y: number, s: number, q: number, C: number[], al = 1, tone = 0.7, rim = 0.1) {
  const c = cos(q), n = sin(q), pt = (o: number[], m: number, ox = 0, oy = 0): [number, number] => [x + (c * (o[0]! * m + ox) - n * (o[1]! * m + oy)) * s, y + (n * (o[0]! * m + ox) + c * (o[1]! * m + oy)) * s];
  for (const l of SIGN[name] ?? SIGN.block!) { const cx = l.reduce((v, o) => v + o[0]!, 0) / l.length, cy = l.reduce((v, o) => v + o[1]!, 0) / l.length, grow = (o: number[], m: number): [number, number] => pt([o[0]! - cx, o[1]! - cy], m, cx, cy);
    p.poly(l.map(o => grow(o, 1.22)), at(C, rim), al); p.poly(l.map(o => grow(o, 1)), tone >= 1 ? WHITE : at(C, tone), al); if (tone < 1) p.poly(l.map(o => grow([o[0]!, min(cy, o[1]!)], 0.8)), at(C, min(1, tone + 0.2)), al); }
}
/** A thin pointed sliver from one point to another. */
function sliver(p: Painter, x0: number, y0: number, x1: number, y1: number, w: number, c: number, al = 1, core = true) {
  const dx = x1 - x0, dy = y1 - y0, l = hypot(dx, dy) || 1, nx = (-dy / l) * w, ny = (dx / l) * w, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  p.poly([[x0, y0], [mx + nx, my + ny], [x1, y1], [mx - nx, my - ny]], c, al); if (core) p.poly([[x0 + dx * 0.1, y0 + dy * 0.1], [mx + nx * 0.4, my + ny * 0.4], [x1 - dx * 0.1, y1 - dy * 0.1], [mx - nx * 0.4, my - ny * 0.4]], WHITE, al);
}
/** A spiky burst: where something hits hard. */
function star(p: Painter, x: number, y: number, r: number, C: number[], al = 1, n = 8, q = 0) {
  const l: [number, number][] = [], m: [number, number][] = []; for (let i = 0; i < n * 2; i++) { const u = q + (i / (n * 2)) * TAU, d = i % 2 ? 0.45 : 1; l.push([x + cos(u) * r * d, y + sin(u) * r * d]); m.push([x + cos(u) * r * d * 0.55, y + sin(u) * r * d * 0.55]); }
  p.poly(l, at(C, 0.82), al); p.poly(m, WHITE, al);
}
/** A four-pointed glint. */
function glint(p: Painter, x: number, y: number, r: number, al = 1, c: number = WHITE) { sliver(p, x - r, y, x + r, y, r * 0.22, c, al, false); sliver(p, x, y - r, x, y + r, r * 0.22, c, al, false); p.px(x, y, WHITE); }
/** A ring with teeth. */
function jag(p: Painter, x: number, y: number, r: number, amp: number, n: number, c: number, al = 1, q = 0) { const l: [number, number][] = []; for (let i = 0; i <= n * 2; i++) { const u = q + (i / (n * 2)) * TAU, d = r + (i % 2 ? amp : -amp); l.push([x + cos(u) * d, y + sin(u) * d * 0.9]); } p.polyline(l, c, al); p.polyline(l.map(o => [o[0], o[1] + 1] as [number, number]), c, al * 0.7); }
const out3 = (u: number) => 1 - (1 - clamp(u)) ** 3;

/** What an act throws up as it begins. */
export function actBegin(S: Scene, A: Act) {
  const R = S.r, e = A.e, C = e.ramp, x = A.px, y = A.py, c = cos(A.a), s = sin(A.a), tx = x + c * A.r * 0.85, ty = y + s * A.r * 0.85, has = (k: string) => A.x.includes(k), col = (lo = 0.5) => at(C, R.range(lo, 1));
  const drift = (kind: number, n: number, v: number, life = 0.6, size = 1) => { for (let i = 0; i < (S.low ? Math.ceil(n / 2) : n); i++) { const q = R.next() * TAU; S.parts.spawn(kind, x + cos(q) * 6, y - 8 + sin(q) * 5, cos(q) * v * R.range(0.4, 1), sin(q) * v * 0.75 * R.range(0.4, 1), life * R.range(0.6, 1.2), col(), size); } };
  if (A.way === 'arc') {
    S.lights.add(tx, ty - 6, A.r * 0.8, at(C, 0.62), 0.5, 0.2); if (!has('big') && A.k !== 'press' && A.k !== 'foot') bits(S, e, tx, ty - 6, 3, 70, 0.3);
    if (has('boom') || has('big')) S.quake(3); if (has('chips')) bits(S, EL.rock!, tx, ty - 4, 10, 120, 0.6); if (has('drain')) for (let i = 0; i < 9; i++) S.parts.spawn(P.MOTE, tx + R.range(-8, 8), ty - 8 + R.range(-8, 8), (x - tx) * 2.4, (y - ty) * 2.4, 0.4, hex('#7ee88a'), 1, 0.12 + i * 0.02);
    if (A.k === 'wing') for (let i = 0; i < 5; i++) S.parts.spawn(P.FLAKE, x + c * 14 + R.range(-12, 12), y - 10 + s * 14 + R.range(-8, 8), c * 40 + R.range(-30, 30), s * 40 - 10, 0.7, col(0.7), 2);
    if (A.k === 'sweep' || A.k === 'foot' || A.k === 'press' || A.k === 'toss') S.puff(x + c * A.r * 0.6, y + s * A.r * 0.6 + 2, 7, 60, e.dust, 3); if (A.k === 'press' || A.k === 'foot') { S.quake(has('big') ? 5 : 2.5); S.marks.push({ k: 'crack', x: x + c * A.r * 0.55, y: y + s * A.r * 0.55, r: A.r * 0.4, t: -0.09, life: 1.6, c: 0 }); }
    if (A.k === 'wave') for (let i = 0; i < 10; i++) { const q = A.a + R.range(-1, 1) * A.half; S.parts.spawn(P.SPARK, x + cos(q) * A.r * 0.8, y - 8 + sin(q) * A.r * 0.8, cos(q) * 80, sin(q) * 60 - 50, 0.5, col(0.7), 1); }
    if (A.k === 'kiss') for (let i = 0; i < 3; i++) S.parts.spawn(P.STAR, tx + R.range(-8, 8), ty - 10, R.range(-12, 12), -R.range(20, 40), 0.6, at(C, 0.9), 1, i * 0.06);
  } else if (A.way === 'dash') {
    const L = hypot(A.x2 - x, A.y2 - y), n = 8; for (let i = 0; i < n; i++) { const u = i / n; if (A.k === 'drill' || A.k === 'heavy') S.dust.spawn(P.DUST, x + (A.x2 - x) * u, y + (A.y2 - y) * u + 2, R.range(-20, 20), -R.range(4, 22), R.range(0.4, 0.8), e.dust, R.range(2.6, 4.4)); else bits(S, e, x + (A.x2 - x) * u, y + (A.y2 - y) * u - 6, 1, 46, 0.4); }
    if (A.k === 'drill') for (let i = 0; i < 8; i++) S.parts.spawn(P.GRIT, x + (A.x2 - x) * R.next(), y + (A.y2 - y) * R.next(), R.range(-40, 40), -R.range(50, 110), 0.6, hex(R.chance(0.5) ? '#8e6638' : '#5c4a36'), R.range(1, 2));
    if (A.k === 'wing') for (let i = 0; i < 7; i++) S.parts.spawn(P.FLAKE, x + (A.x2 - x) * R.next(), y - 8 + (A.y2 - y) * R.next(), R.range(-30, 30), R.range(-10, 20), 0.8, col(0.7), 2);
    S.lights.add(A.x2, A.y2 - 6, 34, at(C, 0.6), 0.5, 0.3); S.puff(x, y + 2, 4, 46, e.dust); if (has('boom')) S.quake(3); void L;
  } else if (A.way === 'burst') {
    const k = A.k; S.lights.add(x, y - 6, A.r * 1.6, at(C, 0.6), 0.5, 0.35);
    if (k === 'stomp' || k === 'quake') { S.quake(k === 'quake' ? 7 : 3.5); S.puff(x, y, k === 'quake' ? 20 : 12, 110, e.dust, 3.4); for (let i = 0; i < (k === 'quake' ? 5 : 2); i++) { const q = R.next() * TAU, d = A.r * R.range(0.3, 0.75); S.marks.push({ k: 'crack', x: x + cos(q) * d, y: y + sin(q) * d * 0.8, r: A.r * 0.34, t: -i * 0.03, life: 2, c: 0 }); } }
    else if (k === 'forks' || k === 'zapring') { for (let i = 0; i < (k === 'forks' ? 7 : 3); i++) { const q = R.next() * TAU, n = 5, l: [number, number][] = []; for (let j = 0; j <= n; j++) { const d = (A.r * j) / n; l.push([x + cos(q) * d + (j % n ? R.range(-7, 7) : 0), y - 8 + sin(q) * d * 0.85 + (j % n ? R.range(-6, 6) : 0)]); } for (let j = 0; j < n; j++) S.rays.push({ x0: l[j]![0], y0: l[j]![1], x1: l[j + 1]![0], y1: l[j + 1]![1], t: -i * 0.02, life: 0.2, ramp: C, w: 1.7 }); } S.quake(1.5); }
    else if (k === 'plume') { for (let i = 0; i < 16; i++) { const q = R.next() * TAU, d = R.range(0.2, 0.9) * A.r; S.parts.spawn(P.FIRE, x + cos(q) * d * 0.4, y - 4, cos(q) * d * 1.5, -R.range(90, 180), R.range(0.4, 0.7), 0, R.range(3, 5)); } S.puff(x, y - 6, 10, 70, '#4a4040', 4); S.quake(3); }
    else if (k === 'flames' || k === 'wisps') for (let i = 0; i < 12; i++) { const q = (i / 12) * TAU; S.parts.spawn(P.FIRE, x + cos(q) * A.r * 0.5, y - 4 + sin(q) * A.r * 0.4, cos(q) * 50, -R.range(30, 70), R.range(0.3, 0.55), k === 'wisps' ? at(C, 0.8) : 0, R.range(2.5, 4)); }
    else if (k === 'powder') for (let i = 0; i < 26; i++) { const q = R.next() * TAU, d = R.range(0.1, 1) * A.r; S.parts.spawn(P.MOTE, x + cos(q) * d * 0.4, y - 14 + sin(q) * d * 0.3, cos(q) * d * 1.3, sin(q) * d + R.range(4, 16), R.range(0.6, 1.1), col(0.4), 1, R.range(0, 0.1)); }
    else if (k === 'tide' || k === 'swell') { for (let i = 0; i < 18; i++) { const q = R.next() * TAU; S.parts.spawn(P.SPARK, x + cos(q) * A.r * 0.5, y - 6 + sin(q) * A.r * 0.4, cos(q) * 110, sin(q) * 80 - 60, 0.55, k === 'tide' ? col(0.7) : hex('#b88a52'), 1, 0.08); } S.quake(2.5); }
    else if (k === 'twist') for (let i = 0; i < 16; i++) { const q = R.next() * TAU, d = R.range(0.3, 1) * A.r; S.parts.spawn(P.STREAK, x + cos(q) * d, y - 6 + sin(q) * d * 0.8, -sin(q) * 130, cos(q) * 100 - 20, 0.5, col(0.6), 1); }
    else if (k === 'dazzle') { S.flash = max(S.flash, 0.16); S.flashC = '#ffffff'; drift(P.STAR, 10, 120, 0.5); }
    else if (k === 'roar' || k === 'jag' || k === 'rings') S.quake(k === 'rings' ? 2.4 : 1.6);
    else drift(e.bit === 'leaf' || e.bit === 'petal' ? P.FLAKE : P.MOTE, 6, 60, 0.5);
  } else if (A.way === 'fall') {
    const k = A.k, r = A.r, big = has('big');
    switch (k) {
      case 'bolt': { for (let b = 0; b < (big ? 3 : 1); b++) { const n = 8, sx = x + R.range(-34, 34) + (b - 1) * (big ? 16 : 0), l: [number, number][] = []; for (let j = 0; j <= n; j++) l.push([sx + ((x + (b - 1) * (big ? 10 : 0) - sx) * j) / n + (j % n ? R.range(-9, 9) : 0), y - 230 + (230 * j) / n]); for (let j = 0; j < n; j++) S.rays.push({ x0: l[j]![0], y0: l[j]![1], x1: l[j + 1]![0], y1: l[j + 1]![1], t: -b * 0.05, life: big ? 0.26 : 0.18, ramp: C, w: big ? 3 : 2 }); } S.flash = max(S.flash, big ? 0.22 : 0.1); S.flashC = '#ffffff'; S.quake(big ? 6 : 3.5); bits(S, e, x, y - 2, big ? 20 : 12, 150); S.marks.push({ k: 'scorch', x, y, r: r * (big ? 1.1 : 0.8), t: 0, life: 1.6, c: 0 }, { k: 'wave', x, y, r: r + (big ? 18 : 8), t: 0, life: 0.35, c: e.edge }); if (big) S.puff(x, y - 150, 10, 60, '#5a5a70', 5); break; }
      case 'burst': case 'meteor': if (e.bit === 'fire' || k === 'meteor') S.fx('smallExplosion', x, y + 6, { size: min(1.8, r / 26) }); bits(S, e, x, y - 6, 18, r * 3.2, 0.7); S.marks.push({ k: 'scorch', x, y, r: r * 0.95, t: 0, life: 3, c: 0 }, { k: 'wave', x, y, r: r * 1.3, t: 0, life: 0.4, c: e.edge }); S.lights.add(x, y - 6, r * 2.6, at(C, 0.62), 0.95, 0.4); S.quake(k === 'meteor' ? 5 : 4); break;
      case 'edge': case 'spears': case 'icicle': case 'erupt': case 'gem': { const n = k === 'spears' || k === 'edge' ? 3 : k === 'erupt' ? 2 : 1, thin = k === 'spears' ? 0.34 : k === 'icicle' ? 0.8 : k === 'gem' ? 0.62 : 0.55; for (let i = 0; i < n; i++) S.spikes.push({ x: x + (n > 1 ? (i - (n - 1) / 2) * r * 0.62 : 0) + R.range(-2, 2), y: y + 3 + (i % 2) * 2, h: r * (k === 'icicle' || k === 'gem' ? 2.2 : R.range(1.3, 1.9)) + 8, w: max(5, r * thin), lean: R.range(-5, 5), t: -i * 0.04, life: 0.85, ramp: e.css }); bits(S, e, x, y - 4, 8, 100); S.quake(k === 'icicle' ? 3.2 : 2.2); S.glows.add(x, y, r * 1.7, e.edge, 0.5, 0.4); if (k === 'erupt') { for (let i = 0; i < 10; i++) S.parts.spawn(P.FIRE, x + R.range(-0.5, 0.5) * r, y - 4, R.range(-40, 40), -R.range(90, 170), R.range(0.35, 0.6), 0, R.range(3, 5)); S.marks.push({ k: 'scorch', x, y, r: r * 0.8, t: 0, life: 2, c: 0 }); } break; }
      case 'pillar': for (let i = 0; i < 14; i++) S.parts.spawn(e.bit === 'fire' ? P.FIRE : e.bit === 'leaf' ? P.FLAKE : P.SPARK, x + R.range(-0.6, 0.6) * r, y - R.range(0, 20), R.range(-20, 20), -R.range(110, 230), R.range(0.35, 0.65), e.bit === 'fire' ? 0 : col(0.6), e.bit === 'fire' ? 4 : e.bit === 'leaf' ? 2 : 1); S.quake(2.6); S.marks.push({ k: 'wave', x, y, r: r * 1.2, t: 0, life: 0.4, c: e.edge }); break;
      case 'vortex': case 'storm': case 'petals': for (let i = 0; i < (k === 'storm' ? 22 : 14); i++) { const q = R.next() * TAU, d = R.range(0.3, 1) * r; S.parts.spawn(e.bit === 'fire' ? P.FIRE : k === 'vortex' && e.bit !== 'leaf' ? P.STREAK : P.FLAKE, x + cos(q) * d, y - 6 + sin(q) * d * 0.8, -sin(q) * d * 4, cos(q) * d * 3 - R.range(10, 50), R.range(0.4, 0.75), e.bit === 'fire' ? 0 : col(0.55), e.bit === 'fire' ? 3.4 : k === 'vortex' ? 1 : 2, R.range(0, 0.15)); } S.quake(1.6); break;
      case 'rain': for (let i = 0; i < 6; i++) S.marks.push({ k: 'wave', x: x + R.range(-0.7, 0.7) * r, y: y + R.range(-0.5, 0.5) * r, r: R.range(5, 10), t: -R.range(0.1, 0.55), life: 0.3, c: e.edge }); break;
      case 'moon': for (let i = 0; i < 12; i++) S.parts.spawn(P.STAR, x + R.range(-0.8, 0.8) * r, y - R.range(0, 40), R.range(-8, 8), R.range(8, 26), R.range(0.4, 0.8), col(0.7), 1, R.range(0, 0.2)); S.marks.push({ k: 'wave', x, y, r: r * 1.2, t: 0, life: 0.5, c: e.edge }); S.lights.add(x, y - 10, r * 2.6, at(C, 0.7), 0.9, 0.45); break;
      case 'curse': bits(S, e, x, y - 8, 12, 80, 0.5); S.marks.push({ k: 'wave', x, y, r: r * 1.1, t: 0, life: 0.45, c: e.edge }); break;
      case 'roots': S.puff(x, y, 8, 50, '#6a5a3c', 3); S.quake(2); break;
      case 'relic': bits(S, e, x, y - 4, 10, 110, 0.5); S.puff(x, y, 10, 80, e.dust); S.marks.push({ k: 'crack', x, y, r: r * 0.8, t: 0, life: 2, c: 0 }, { k: 'wave', x, y, r: r * 1.3, t: 0, life: 0.5, c: hex('#c684ff') }, { k: 'wave', x, y, r: r * 0.8, t: -0.1, life: 0.5, c: hex('#c684ff') }); S.quake(3); break;
      default: { const small = k === 'chunk'; bits(S, e, x, y - 4, small ? 8 : 14, small ? 100 : 130, 0.5); S.puff(x, y, small ? 6 : 12, 90, e.dust, 3.2); S.marks.push({ k: 'crack', x, y, r: r * (small ? 0.6 : 0.9), t: 0, life: 2.2, c: 0 }, { k: 'wave', x, y, r: r * 1.3, t: 0, life: 0.3, c: e.edge }); S.lights.add(x, y - 4, r * 2, at(C, 0.6), 0.6, 0.3); S.quake(k === 'block' ? 3.6 : small ? 2 : 2.8); }
    }
  } else {
    const k = A.k; S.lights.add(x, y - 8, 40, at(C, 0.62), 0.6, 0.4);
    if (k === 'shatter') { for (let i = 0; i < 12; i++) { const q = (i / 12) * TAU; S.parts.spawn(P.GRIT, x + cos(q) * 8, y - 8 + sin(q) * 6, cos(q) * 120, sin(q) * 90 - 40, 0.55, col(0.5), R.range(1, 2)); } S.quake(2.4); }
    else if (k === 'steam') for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) S.dust.spawn(P.DUST, x + sd * 6, y - 14, sd * R.range(40, 80), -R.range(4, 24), R.range(0.4, 0.7), '#f0ece4', R.range(2.6, 4.2), i * 0.04);
    else if (k === 'feathers') for (let i = 0; i < 9; i++) S.parts.spawn(P.FLAKE, x + R.range(-16, 16), y - R.range(26, 44), R.range(-14, 14), R.range(16, 34), R.range(0.6, 1), col(0.75), 2, i * 0.04);
    else if (k === 'dew' || k === 'melt') for (let i = 0; i < 9; i++) S.parts.spawn(P.SPARK, x + R.range(-11, 11), y - R.range(k === 'dew' ? 30 : 14, k === 'dew' ? 44 : 22), 0, R.range(40, 70), 0.5, col(0.7), 1, i * 0.05);
    else if (k === 'charge') for (let i = 0; i < 14; i++) { const q = R.next() * TAU, d = R.range(22, 36); S.parts.spawn(P.SPARK, x + cos(q) * d, y - 8 + sin(q) * d * 0.8, -cos(q) * d * 2.6, -sin(q) * d * 2.1, 0.36, col(0.7), 1, i * 0.02); }
    else if (k === 'sprout' || k === 'sun' || k === 'moon' || k === 'calm') for (let i = 0; i < 10; i++) S.parts.spawn(k === 'sprout' ? P.FLAKE : P.STAR, x + R.range(-13, 13), y - (k === 'sprout' ? 2 : R.range(30, 46)), R.range(-6, 6), k === 'sprout' ? -R.range(24, 50) : R.range(14, 34), R.range(0.5, 0.9), col(0.7), k === 'sprout' ? 2 : 1, i * 0.04);
    else if (k === 'brace' || k === 'flex' || k === 'coil' || k === 'swords') for (let i = 0; i < 8; i++) S.parts.spawn(P.MOTE, x + R.range(-11, 11), y - R.range(0, 6), 0, -R.range(40, 80), 0.5, col(0.6), 1, i * 0.03);
  }
}

/** On the floor, under everybody. */
export function actGround(S: Scene, p: Painter, A: Act) {
  const u = clamp(A.t / A.life), k = 1 - u, e = A.e, C = e.ramp, x = A.px, y = A.py, a = A.a, c = cos(a), s = sin(a), r = A.r, T = S.t, has = (q: string) => A.x.includes(q), big = has('big') ? 1.5 : 1;
  if (A.way === 'arc') {
    const tx = x + c * r * 0.55, ty = y + s * r * 0.55;
    switch (A.k) {
      case 'sweep': { const f = min(1, u * 3.2), sp = A.half * 1.4, m = A.i % 2 ? -1 : 1, a0 = m > 0 ? a - sp : a + sp - 2 * sp * f, a1 = m > 0 ? a - sp + 2 * sp * f : a + sp; p.arc(x, y + 3, r * 0.95, (q: number) => 7 * sin(q * PI), a0, a1, (_q: number, v: number) => (v > 0.6 ? at(C, 0.85) : at(C, 0.5)), k * 0.9); p.arc(x, y + 3, r * 1.08, 2, a0, a1, hex(e.dust), k * 0.6); break; }
      case 'press': case 'foot': case 'toss': { const land = A.k === 'toss' ? 0.55 : 0.34; if (u < land) p.ellipse(tx, ty + 2, r * 0.36 * big * (0.5 + u / land / 2), r * 0.24 * big * (0.5 + u / land / 2), 0xff000000, 0.2 + 0.25 * (u / land)); else { const v = (u - land) / (1 - land); p.ring(tx, ty, r * 0.85 * big * out3(v) + 3, 2.6 * (1 - v) + 0.8, e.edge, 1 - v); p.ring(tx, ty, r * 0.55 * big * out3(v) + 2, 1.6, WHITE, (1 - v) * 0.8); } break; }
      case 'spin': p.ring(x, y + 2, r * 0.9 * out3(u * 1.6), 1.4, e.edge, k * 0.6); break;
      case 'aura': p.ring(x, y + 2, r * 0.95 * out3(u), 3 * k + 1, e.edge, k); p.glow(x, y, r, at(C, 0.6), 0.5 * k); break;
    }
    return;
  }
  if (A.way === 'dash') {
    if (A.k === 'drill') { const g = new Rng(A.seed); for (let i = 0; i < 6; i++) { const v = (i + 0.5) / 6; p.ellipse(x + (A.x2 - x) * v + g.range(-3, 3), y + (A.y2 - y) * v + 3, 7, 4, hex('#3a2c20'), 0.55 * k); p.ellipse(x + (A.x2 - x) * v, y + (A.y2 - y) * v + 1, 5, 2.4, hex('#8e6638'), 0.6 * k); } }
    return;
  }
  if (A.way === 'burst') {
    const ring = (rad: number, w: number, col: number, al: number) => { if (rad > 1 && al > 0.02) p.ring(x, y, rad, w, col, al); };
    switch (A.k) {
      case 'roar': for (let i = 0; i < 3; i++) { const v = clamp(u * 1.5 - i * 0.16); if (v <= 0 || v >= 1) continue; const rr = r * out3(v); for (let j = 0; j < 8; j++) p.arc(x, y, rr, 2.6 * (1 - v) + 1, (j / 8) * TAU + i * 0.3, (j / 8) * TAU + i * 0.3 + 0.5, i ? at(C, 0.7) : e.edge, 1 - v); } break;
      case 'rings': for (let i = 0; i < 2; i++) { const v = clamp(u * 1.3 - i * 0.22); if (v > 0 && v < 1) { ring(r * out3(v), 4.5 * (1 - v) + 1.4, i ? at(C, 0.7) : e.edge, 1 - v); ring(r * out3(v) - 3, 1, WHITE, (1 - v) * 0.8); } } break;
      case 'ripple': for (let i = 0; i < 5; i++) { const v = clamp(u * 1.6 - i * 0.14); if (v > 0 && v < 1) ring(r * v, 1, i % 2 ? WHITE : e.edge, 1 - v); } break;
      case 'jag': for (let i = 0; i < 2; i++) { const v = clamp(u * 1.4 - i * 0.2); if (v > 0 && v < 1) jag(p, x, y, r * out3(v), 4 * (1 - v) + 2, 12, i ? at(C, 0.7) : e.edge, 1 - v, i * 0.26); } break;
      case 'zapring': { const v = out3(u * 1.4); jag(p, x, y, r * v, 3 + 2 * sin(T * 40), 14, WHITE, k, T * 6); jag(p, x, y, r * v - 3, 3, 14, e.edge, k * 0.8, -T * 5); break; }
      case 'web': { const v = out3(u * 1.7), al = u > 0.6 ? (1 - u) * 2.5 : 1; for (let i = 0; i < 8; i++) { const q = (i / 8) * TAU + 0.2; p.line(x, y, x + cos(q) * r * v, y + sin(q) * r * v * 0.9, at(C, 0.9), al); } for (let j = 1; j <= 3; j++) { const l: [number, number][] = []; for (let i = 0; i <= 8; i++) { const q = (i / 8) * TAU + 0.2; l.push([x + cos(q) * r * v * (j / 3) * 0.96, y + sin(q) * r * v * (j / 3) * 0.86]); } p.polyline(l, j === 3 ? WHITE : at(C, 0.75), al); } break; }
      case 'swell': case 'tide': { const v = out3(u * 1.2), w = A.k === 'tide' ? 11 : 8; ring(r * v, w * k + 2, at(C, A.k === 'tide' ? 0.55 : 0.4), 0.85 * k + 0.1); ring(r * v, 2.2, A.k === 'tide' ? WHITE : at(C, 0.8), k); if (A.k === 'tide') ring(r * v * 0.62, 1.6, at(C, 0.8), k * 0.7); break; }
      case 'stomp': case 'quake': { const v = out3(u * 1.4); ring(r * v, 3 * k + 1, hex(e.dust), k * 0.9); if (A.k === 'quake') { const g = new Rng(A.seed); for (let i = 0; i < 7; i++) { const q = g.next() * TAU; let px = x, py = y; const l: [number, number][] = [[px, py]]; for (let j = 0; j < 5; j++) { px += cos(q + g.range(-0.5, 0.5)) * r * 0.2 * v; py += sin(q + g.range(-0.5, 0.5)) * r * 0.17 * v; l.push([px, py]); } p.polyline(l, hex('#1a1010'), 0.4 + k * 0.6); p.polyline(l.map(o => [o[0] + 1, o[1]] as [number, number]), at(C, 0.75), k); } } break; }
      case 'spiral': { const l: [number, number][] = []; for (let i = 0; i < 44; i++) { const q = i * 0.42 + T * 9, d = (i / 44) * r * out3(u * 1.5); l.push([x + cos(q) * d, y + sin(q) * d * 0.9]); } p.polyline(l, e.edge, k); p.polyline(l.map(o => [o[0], o[1] + 1] as [number, number]), WHITE, k * 0.7); break; }
      case 'twist': for (let i = 0; i < 3; i++) { const q = T * 11 + i * (TAU / 3), rr = r * (0.35 + i * 0.3) * out3(u * 1.6); p.arc(x, y, rr, (v: number) => 5 * sin(v * PI), q, q + 2.2, (_q: number, v: number) => (v > 0.6 ? WHITE : at(C, 0.7)), k); } break;
      case 'dazzle': case 'gleam': case 'glare': case 'dots': case 'anger': case 'zzz': case 'kiss': case 'squiggle': case 'fan': ring(r * out3(u * 1.5), 1.4, e.edge, k * 0.8); break;
      case 'powder': case 'drip': case 'tears': ring(r * out3(u * 1.3), 1.2, at(C, 0.6), k * 0.6); break;
      default: ring(r * out3(u * 1.4), 2 * k + 0.8, e.edge, k * 0.85);
    }
    return;
  }
  if (A.way === 'fall') {
    switch (A.k) {
      case 'vortex': case 'storm': case 'petals': { const n = A.k === 'storm' ? 4 : 3, f = min(1, u * 5) * min(1, k * 3); for (let i = 0; i < n; i++) { const q = T * (A.k === 'storm' ? 13 : 9) + i * (TAU / n); p.arc(x, y, r * (0.4 + 0.6 * ((i + 1) / n)), (v: number) => (A.k === 'storm' ? 6 : 8) * sin(v * PI), q, q + 2.4, (_q: number, v: number) => (v > 0.7 ? (A.k === 'vortex' ? e.hot : WHITE) : at(C, 0.45 + v * 0.4)), f * 0.95); } p.glow(x, y, r * 1.4, at(C, 0.6), 0.4 * f); break; }
      case 'pillar': p.ring(x, y, r * (0.7 + 0.3 * out3(u)), 2.4, e.edge, k); p.circle(x, y, r * 0.7, at(C, 0.7), 0.35 * k); break;
      case 'relic': for (let i = 0; i < 2; i++) p.ring(x, y, r * (0.6 + i * 0.3), 1.2, hex('#c684ff'), k * 0.8); break;
      case 'moon': p.circle(x, y, r * 0.9, at(C, 0.8), 0.3 * k); p.ring(x, y, r * 0.9, 1.4, WHITE, k); break;
      case 'curse': { p.ring(x, y, r * 0.9, 1.4, e.edge, k); for (let i = 0; i < 5; i++) { const q = (i / 5) * TAU - PI / 2 + T * 0.8, q2 = ((i + 2) / 5) * TAU - PI / 2 + T * 0.8; p.line(x + cos(q) * r * 0.9, y + sin(q) * r * 0.8, x + cos(q2) * r * 0.9, y + sin(q2) * r * 0.8, at(C, 0.7), k * 0.9); } break; }
      case 'rain': p.circle(x, y, r, at(C, 0.6), 0.16 * min(1, k * 3)); break;
      case 'roots': p.ring(x, y, r * 0.9, 1.6, hex('#4f6a2a'), k); break;
    }
    return;
  }
  // on yourself
  switch (A.k) {
    case 'calm': for (let i = 0; i < 3; i++) { const v = clamp(u * 1.3 - i * 0.2); if (v > 0 && v < 1) p.ring(x, y, 46 * (1 - v) + 6, 1.4, i % 2 ? WHITE : e.edge, v); } break;
    case 'dome': case 'plate': case 'curl': p.ring(x, y + 1, 17, 1.6, e.edge, k); break;
    case 'speed': case 'polish': break;
    default: p.ring(x, y + 1, 12 + 22 * out3(u), 1.6 * k + 0.6, e.edge, k * 0.8);
  }
}

/** Over everybody. */
export function actFront(S: Scene, p: Painter, A: Act) {
  const u = clamp(A.t / A.life), k = 1 - u, e = A.e, C = e.ramp, x = A.px, y = A.py - 8, a = A.a, c = cos(a), s = sin(a), r = A.r, H = A.half, T = S.t, has = (q: string) => A.x.includes(q), big = has('big') ? 1.5 : 1, m = A.i % 2 ? -1 : 1, quick = out3(u * 2.6);
  const fw = (d: number, side = 0): [number, number] => [x + c * d - s * side, y + s * d + c * side], tip = fw(r * 0.85), col2 = (_q: number, v: number) => (v > 0.55 ? WHITE : at(C, 0.78));
  if (A.way === 'arc') {
    const span = (sp: number): [number, number] => { const f = min(1, u * 3.4); return m > 0 ? [a - sp, a - sp + 2 * sp * f] : [a + sp - 2 * sp * f, a + sp]; };
    switch (A.k) {
      case 'slash': { const [a0, a1] = span(H); p.arc(x, y, r * (0.72 + 0.28 * out3(u)) * big, (q: number) => 10 * big * sin(q * PI) * (1 - u * 0.6), a0, a1, col2, 1 - u * 0.6); break; }
      case 'claw': { const [a0, a1] = span(H); for (let i = 0; i < 3; i++) p.arc(x, y, r * (0.52 + i * 0.22), (q: number) => 5.5 * sin(min(1, q) * PI), a0, a1, (_q: number, v: number) => (v > 0.45 ? WHITE : at(C, 0.75)), 1 - u * 0.7); break; }
      case 'scratch': { const f = min(1, u * 4), d = a + 0.95 * m, dc = cos(d), ds = sin(d), L = r * 0.75; for (let i = -1; i <= 1; i++) { const o = fw(r * 0.62 + i * r * 0.2, -m * r * 0.22); sliver(p, o[0] - dc * L * 0.5, o[1] - ds * L * 0.5, o[0] - dc * L * 0.5 + dc * L * f, o[1] - ds * L * 0.5 + ds * L * f, 2.4 * k + 0.6, at(C, 0.8), k + 0.2); } break; }
      case 'blade': { const [a0, a1] = span(H * 1.05), q = m > 0 ? a1 : a0, L = r * 1.3 * big; p.arc(x, y, L, L * 0.72, a0, a1, at(C, 0.75), 0.3 * k); p.arc(x, y, L, 2.5, a0, a1, WHITE, 0.8 * k); sliver(p, x + cos(q) * 6, y + sin(q) * 6, x + cos(q) * L, y + sin(q) * L, 3.2, at(C, 0.9), min(1, k * 1.6)); break; }
      case 'cross': for (let i = 0; i < 2; i++) { const v = clamp(u * 2.4 - i * 0.4); if (v <= 0) continue; const d = a + (i ? -0.8 : 0.8), o = fw(r * 0.62), L = r * 1.2 * big; sliver(p, o[0] - cos(d) * L * 0.5, o[1] - sin(d) * L * 0.5, o[0] - cos(d) * L * 0.5 + cos(d) * L * min(1, v * 1.6), o[1] - sin(d) * L * 0.5 + sin(d) * L * min(1, v * 1.6), 4 * k + 0.8, at(C, 0.82), k + 0.15); } break;
      case 'chop': { const o = fw(r * 0.7), L = r * 1.25 * min(1, u * 5); sliver(p, o[0] + s * L * 0.5, o[1] - c * L * 0.5, o[0] - s * L * 0.5, o[1] + c * L * 0.5, 5 * k + 1, at(C, 0.82), k + 0.15); for (let i = 0; i < 4; i++) { const q = a + (i - 1.5) * 0.5; p.line(o[0] + cos(q) * 8, o[1] + sin(q) * 8, o[0] + cos(q) * (12 + u * 16), o[1] + sin(q) * (12 + u * 16), WHITE, k); } break; }
      case 'stab': { const L = r * 1.3 * min(1, u * 5) * big, o = fw(L); p.poly([fw(6, 3.4), o, fw(6, -3.4)], at(C, 0.8), k + 0.15); p.line(...fw(8), ...o, WHITE, k + 0.15); p.ring(o[0], o[1], 5 + u * 12, 1.3, e.edge, k); break; }
      case 'bite': { const o = fw(r * 0.72), gap = r * 0.5 * (1 - out3(u * 2.3)), w = r * 0.2, n = 4, shut = u > 0.42; for (const sd of [1, -1]) for (let i = 0; i < n; i++) { const d = (i - (n - 1) / 2) * w * 1.15, bx = o[0] + c * d - s * (gap + w * 1.05) * sd, by = o[1] + s * d + c * (gap + w * 1.05) * sd, tx = o[0] + c * d - s * gap * sd * 0.3, ty = o[1] + s * d + c * gap * sd * 0.3; p.poly([[bx - c * w * 0.72, by - s * w * 0.72], [tx, ty], [bx + c * w * 0.72, by + s * w * 0.72]], at(C, 0.3), min(1, k * 2.4)); p.poly([[bx - c * w * 0.5, by - s * w * 0.5], [tx, ty], [bx + c * w * 0.5, by + s * w * 0.5]], WHITE, min(1, k * 2.4)); }
        if (shut) { const v = (u - 0.42) / 0.58; p.ring(o[0], o[1], r * 0.3 + v * r * 0.4, 1.5, e.edge, 1 - v); if (has('crack')) for (let i = 0; i < 6; i++) { const q = i * 1.05 + 0.3; p.line(o[0] + cos(q) * 4, o[1] + sin(q) * 4, o[0] + cos(q) * (8 + v * r * 0.6), o[1] + sin(q) * (8 + v * r * 0.6), i % 2 ? WHITE : at(C, 0.85), 1 - v); } } break; }
      case 'fist': { const d = r * (0.22 + 0.62 * quick), o = fw(d), sz = r * 0.27 * big; for (const sd of [-0.5, 0, 0.5]) p.line(...fw(d - sz * 3.4, sd * sz * 2), ...fw(d - sz * 1.4, sd * sz * 2), at(C, 0.85), k); sign(p, 'fist', o[0], o[1], sz, a, C, min(1, k * 2.2)); for (let i = -1; i <= 1; i++) p.line(...fw(d + sz * 0.5, i * sz * 0.45), ...fw(d + sz * 1.15, i * sz * 0.45), at(C, 0.2), min(1, k * 2.2)); if (u > 0.3 && !has('boom')) p.ring(tip[0], tip[1], (u - 0.3) * r * 0.85 * big + 3, 1.6, WHITE, k); break; }
      case 'kick': { const copies: [number, number][] = has('twin') ? [[0, -0.34], [0.3, 0.34]] : [[0, 0]]; for (const [du, off] of copies) { const v = clamp(u * (has('twin') ? 1.4 : 1) - du); if (v <= 0) continue; const f = out3(v * 2.6), th = a + off - m * 0.95 * (1 - f), R0 = r * 0.8, ox = x + cos(th) * R0, oy = y + sin(th) * R0, lo = min(th, a + off - m * 0.95), hi = max(th, a + off - m * 0.95); if (hi - lo > 0.02) p.arc(x, y, R0 + 3, 4.5, lo, hi, at(C, 0.8), (1 - v) * 0.8); sign(p, 'foot', ox, oy, r * 0.24 * big, th + m * 1.1, C, min(1, (1 - v) * 2.2)); if (v > 0.35 && !has('boom')) glint(p, ox + cos(th) * 6, oy + sin(th) * 6, 5 + v * 7, 1 - v, e.hot); } break; }
      case 'foot': { const o = fw(r * 0.55), f = out3(u * 3); sign(p, 'foot', o[0], o[1] - (1 - f) * 34, r * 0.34 * (1 + (1 - f) * 0.5) * big, a, C, min(1, k * 2)); break; }
      case 'palm': { const d = r * (0.26 + 0.34 * quick), o = fw(d); sign(p, 'palm', o[0], o[1], r * 0.24, a, C, min(1, k * 2.2)); for (let i = 0; i < 3; i++) { const v = (u * 1.4 + i * 0.22) % 1; p.arc(x + c * r * 0.42, y + s * r * 0.42, r * (0.22 + v * 0.72), 2, a - 0.6, a + 0.6, i ? at(C, 0.8) : WHITE, (1 - v) * k * 1.3); } break; }
      case 'swat': { const copies: [number, number][] = has('twin') ? [[0, 1], [0.34, -1]] : [[0, m]]; for (const [du, dir] of copies) { const v = clamp(u * (has('twin') ? 1.5 : 1) - du); if (v <= 0) continue; const f = min(1, v * 3.4), q = dir > 0 ? a - H + 2 * H * f : a + H - 2 * H * f, lo = dir > 0 ? a - H : q, hi = dir > 0 ? q : a + H; if (hi - lo > 0.02) p.arc(x, y, r * 0.84, 4, lo, hi, at(C, 0.8), (1 - v) * 0.9); sign(p, 'palm', x + cos(q) * r * 0.8, y + sin(q) * r * 0.8, r * 0.2, q + dir * 1.2, C, min(1, (1 - v) * 2.4)); if (v > 0.45) star(p, x + cos(a + dir * H * 0.5) * r * 0.85, y + sin(a + dir * H * 0.5) * r * 0.85, 4 + (v - 0.45) * 12, C, 1 - v, 5, v * 2); } break; }
      case 'grab': { const o = fw(r * 0.7), rr = r * 0.46 * (1 - 0.62 * quick); for (const sd of [1, -1]) p.arc(o[0], o[1], rr + 3, 3.4, a + sd * (PI / 2) - 1, a + sd * (PI / 2) + 1, col2, min(1, k * 2)); if (u > 0.42) shapeAt(S, p, 'star', o[0], o[1], 3 + (u - 0.42) * 9, T * 3, e, T, 0, k * 1.6); break; }
      case 'tail': { const [a0, a1] = span(H * 1.35); p.arc(x, y, r * 0.92 * big, (q: number) => 14 * big * (m > 0 ? q : 1 - q) * (1 - u * 0.5) + 1, a0, a1, (_q: number, v: number) => (v > 0.7 ? WHITE : v > 0.3 ? at(C, 0.8) : at(C, 0.5)), 1 - u * 0.65); break; }
      case 'whip': { const L = r * 1.32 * big * min(1, u * 3.2), n = 16, l: [number, number][] = []; for (let i = 0; i <= n; i++) { const d = 6 + ((L - 6) * i) / n; l.push(fw(d, sin((i / n) * TAU - u * 15) * r * 0.17 * (1 - (i / n) * 0.4) * m)); } for (let i = 0; i < n; i++) p.beam(l[i]![0], l[i]![1], l[i + 1]![0], l[i + 1]![1], (big > 1 ? 4.4 : 3) * (1 - (i / n) * 0.6), at(C, 0.45 + (i / n) * 0.3), min(1, k * 2)); p.polyline(l, at(C, 0.95), min(1, k * 2)); if (u > 0.28) star(p, l[n]![0], l[n]![1], 4 + (u - 0.28) * 12 * big, C, k, 6, u * 3); break; }
      case 'wing': { const f = min(1, u * 3); for (const sd of [1, -1]) { const lo = sd > 0 ? a + 0.2 : a - 0.2 - 1.15 * f, hi = sd > 0 ? a + 0.2 + 1.15 * f : a - 0.2; p.arc(x, y, r * 0.88, (q: number) => 9 * sin(q * PI) * (1 - u * 0.5), lo, hi, col2, 1 - u * 0.6); p.arc(x, y, r * 0.6, (q: number) => 5 * sin(q * PI), lo, hi, at(C, 0.7), (1 - u) * 0.7); } break; }
      case 'spin': { const f = min(1, u * 2.4), a0 = a - PI * m; p.arc(x, y, r * 0.86, (q: number) => 10 * (m > 0 ? q : 1 - q) + 1.5, m > 0 ? a0 : a0 - TAU * f, m > 0 ? a0 + TAU * f : a0, col2, 1 - u * 0.6); break; }
      case 'press': if (u < 0.34) { const o = fw(r * 0.55), v = u / 0.34; p.circle(o[0], o[1] - (1 - v) * 52, r * 0.26 * big, (d: number) => (d < 0.5 ? at(C, 0.9) : at(C, 0.6)), 0.9); p.beam(o[0], o[1] - (1 - v) * 52 - 4, o[0], o[1] - (1 - v) * 52 - 30, r * 0.3 * big, at(C, 0.7), 0.4); } else p.glow(...fw(r * 0.55), r * big, at(C, 0.65), 0.6 * k); break;
      case 'toss': { const w = min(1, u * 1.8), o = fw(r * 0.85), ht = (v: number) => sin(v * PI) * 40, pos = (v: number): [number, number] => [x + (o[0] - x) * v, y + (o[1] - y) * v - ht(v)], l: [number, number][] = []; for (let i = 0; i <= 8; i++) l.push(pos(max(0, w - (8 - i) * 0.045))); p.polyline(l, at(C, 0.8), k + 0.2); p.polyline(l.map(q => [q[0], q[1] + 1] as [number, number]), WHITE, k); if (w < 1) shapeAt(S, p, 'rock', ...pos(w), 5, T * 10, e, T * 2); else star(p, o[0], o[1], 5 + (u - 0.55) * 34, C, k * 1.8, 8, 0.3); break; }
      case 'aura': { const g = new Rng(A.seed); for (let i = 0; i < 9; i++) { const ox = g.range(-14, 14), ph = (u * 1.6 + g.next()) % 1; p.line(x + ox, y + 12 - ph * 44, x + ox, y + 4 - ph * 44, i % 3 ? at(C, 0.85) : WHITE, (1 - ph) * k * 1.4); } sign(p, 'fist', ...fw(r * (0.3 + 0.5 * quick)), r * 0.3, a, C, min(1, k * 2)); break; }
      case 'kiss': { const sz = r * 0.2 * (0.5 + out3(u * 2.2) * 0.9); shapeAt(S, p, 'heart', tip[0], tip[1] - u * 6, sz, -PI / 2, e, T, 0, min(1, k * 2.2)); for (const sd of [-1, 1]) shapeAt(S, p, 'heart', tip[0] + sd * 11, tip[1] - 6 - u * 16, sz * 0.5, -PI / 2, e, T, 0, k); break; }
      case 'lick': { const L = r * 1.15 * min(1, u * 3.4), n = 10, pink = hex('#ff8fb0'), dark = hex('#c84a78'); let prev = fw(6); for (let i = 1; i <= n; i++) { const d = 6 + ((L - 6) * i) / n, o = fw(d, sin((i / n) * PI) * r * 0.24 * m); p.beam(prev[0], prev[1], o[0], o[1], 6.4 - (i / n) * 2, dark, min(1, k * 2)); p.beam(prev[0], prev[1], o[0], o[1], 4.4 - (i / n) * 1.6, pink, min(1, k * 2)); prev = o; } p.circle(prev[0], prev[1], 3.2, pink, min(1, k * 2)); break; }
      case 'boo': { const o = fw(r * 0.55); jag(p, o[0], o[1], r * (0.22 + 0.34 * out3(u)), 4, 10, e.edge, k, 0.2); jag(p, o[0], o[1], r * (0.16 + 0.2 * out3(u)), 3, 8, WHITE, k, 0.5); sign(p, 'bang', o[0], o[1] - 18 - out3(u * 2) * 6, 5.5, 0, C, min(1, k * 2), 1); break; }
      case 'swarm': { const g = new Rng(A.seed), o = fw(r * 0.6); for (let i = 0; i < 14; i++) { const bx = g.range(-1, 1) * r * 0.5, by = g.range(-1, 1) * r * 0.4, ph = g.next() * TAU, px = o[0] + bx + sin(T * 17 + ph) * 4, py = o[1] + by + cos(T * 14 + ph) * 3; p.dot(px, py, at(C, 0.2), k + 0.2); p.dot(px + 1, py, at(C, 0.9), k + 0.2); p.dot(px, py - 1, WHITE, (k + 0.2) * (i % 2)); } break; }
      case 'scuffle': { const o = fw(r * 0.6), g = new Rng(A.seed); for (let i = 0; i < 3; i++) p.circle(o[0] + sin(T * 13 + i * 2) * 6 + (i - 1) * 7, o[1] + cos(T * 11 + i) * 4, r * 0.24 + i * 1.5, hex(e.dust), 0.5 * k + 0.1); for (let i = 0; i < 4; i++) { const v = (u * 1.6 + i * 0.25) % 1, q = g.next() * TAU; shapeAt(S, p, 'star', o[0] + cos(q) * r * 0.42, o[1] + sin(q) * r * 0.34, 2 + v * 3, T * 2 + i, e, T, 0, (1 - v) * min(1, k * 2)); } for (let i = 0; i < 3; i++) { const q = g.next() * TAU; p.line(o[0] + cos(q) * r * 0.3, o[1] + sin(q) * r * 0.26, o[0] + cos(q) * r * 0.52, o[1] + sin(q) * r * 0.44, WHITE, k); } break; }
      case 'snare': { const o = fw(r * 0.7), rr = r * (0.5 - 0.3 * quick); p.ring(o[0], o[1], rr + 1.2, 3.4, at(C, 0.3), min(1, k * 2)); p.ring(o[0], o[1], rr, 1.8, at(C, 0.85), min(1, k * 2)); p.line(o[0] - c * rr, o[1] - s * rr, x + c * 8, y + s * 8, at(C, 0.75), min(1, k * 2)); for (const sd of [1, -1]) shapeAt(S, p, 'leaf', o[0] - s * rr * sd, o[1] + c * rr * sd, 3, a + sd * 1.2, e, T, 0, min(1, k * 2)); if (u > 0.5) glint(p, o[0], o[1], 3 + (u - 0.5) * 12, k * 2); break; }
      case 'wave': { const [a0, a1] = span(H * 1.1), g = new Rng(A.seed); p.arc(x, y, r * (0.8 + 0.3 * out3(u)), (q: number) => 17 * sin(q * PI) * (1 - u * 0.4), a0, a1, (_q: number, v: number) => (v > 0.78 ? WHITE : v > 0.4 ? at(C, 0.7) : at(C, 0.45)), 1 - u * 0.5); for (let i = 0; i < 9; i++) { const q = a - H + g.next() * 2 * H; if (q < a0 || q > a1) continue; p.dot(x + cos(q) * r * (1.12 + u * 0.2), y + sin(q) * r * (1.12 + u * 0.2) - 2 + u * 8, WHITE, k); } break; }
      default: { const [a0, a1] = span(H); p.arc(x, y, r * (0.6 + 0.35 * u), (q: number) => 7 * sin(q * PI) * (1 - u * 0.6), a0, a1, col2, 1 - u * 0.6); }
    }
    if (has('boom') && u > 0.28) { const v = (u - 0.28) / 0.72; star(p, tip[0], tip[1], (6 + out3(v) * r * 0.5) * big, C, 1 - v * v, 8, v); p.glow(tip[0], tip[1], r * 0.9, at(C, 0.65), 0.6 * (1 - v)); }
    if (has('flash') && u < 0.5) { const v = u / 0.5; p.ring(x, y, 8 + v * 22, 1.6, WHITE, 1 - v); glint(p, x + 6, y - 10, 4 + v * 6, 1 - v); }
    return;
  }
  if (A.way === 'dash') {
    const L = hypot(A.x2 - x, A.y2 + -8 - y) || 1, ex = A.x2, ey = A.y2 - 8, at2 = (v: number, side = 0): [number, number] => [x + c * L * v - s * side, y + s * L * v + c * side], g = new Rng(A.seed);
    switch (A.k) {
      case 'blur': for (let i = 0; i < 4; i++) { const o = at2(0.15 + i * 0.22); p.ellipse(o[0], o[1], 6, 9, i === 3 ? WHITE : at(C, 0.8), k * (0.18 + i * 0.14)); } p.line(...at2(0, -7), ...at2(1, -7), WHITE, k * 0.7); p.line(...at2(0.1, 7), ...at2(1, 7), WHITE, k * 0.7); break;
      case 'comet': p.poly([at2(1, 7), at2(0, 0), at2(1, -7)], at(C, 0.6), k * 0.85); p.poly([at2(1, 3.4), at2(0.25, 0), at2(1, -3.4)], at(C, 0.9), k); p.circle(ex, ey, 7.5 * (0.6 + k * 0.4), (d: number) => (d < 0.5 ? WHITE : at(C, 0.85)), min(1, k * 1.8)); p.glow(ex, ey, 30, at(C, 0.65), 0.6 * k); break;
      case 'heavy': for (const sd of [-6, 6]) { p.beam(...at2(u * 0.5, sd), ...at2(1, sd), 4.6, at(C, 0.55), k); p.line(...at2(u * 0.5, sd), ...at2(1, sd), at(C, 0.92), k); } p.arc(ex - c * 4, ey - s * 4, 13, 3.4, a - 1, a + 1, WHITE, k); break;
      case 'horn': for (let i = 0; i < 3; i++) { const o = at2(0.4 + i * 0.28); sign(p, 'chevron', o[0], o[1], 5 + i * 2, a, C, k * (0.5 + i * 0.25), 0.85); } break;
      case 'spin': for (let i = 0; i < 4; i++) { const o = at2(0.14 + i * 0.26), l: [number, number][] = []; for (let j = 0; j <= 12; j++) { const q = (j / 12) * TAU + T * 20 + i; l.push([o[0] + c * cos(q) * 3.4 - s * sin(q) * 10, o[1] + s * cos(q) * 3.4 + c * sin(q) * 10]); } p.polyline(l, i % 2 ? WHITE : at(C, 0.85), k * (0.4 + i * 0.2)); } break;
      case 'loop': { p.line(...at2(0), ...at2(1), at(C, 0.85), k); const o = at2(1, 9 * m), l: [number, number][] = []; for (let j = 0; j <= 14; j++) { const q = a - (PI / 2) * m + (j / 14) * TAU * 0.8 * m * min(1, u * 3); l.push([o[0] + cos(q) * 9, o[1] + sin(q) * 9]); } p.polyline(l, WHITE, k + 0.1); p.polyline(l.map(q => [q[0], q[1] + 1] as [number, number]), at(C, 0.85), k); const h = l[l.length - 1]!; glint(p, h[0], h[1], 4, k); break; }
      case 'flurry': for (let i = 0; i < 6; i++) { const v = clamp(u * 2 - i * 0.13); if (v <= 0 || v >= 1) continue; const o = at2(g.range(0.45, 1.05), g.range(-10, 10)); star(p, o[0], o[1], 3 + v * 6, C, 1 - v, 6, i); } p.line(...at2(0.1, -3), ...at2(0.9, -3), at(C, 0.85), k * 0.8); p.line(...at2(0.2, 4), ...at2(1, 4), at(C, 0.85), k * 0.8); break;
      case 'drill': for (let i = 0; i < 3; i++) { const o = at2(0.3 + i * 0.3); p.arc(o[0], o[1] + 6, 7, 2.4, PI, TAU, at(C, 0.8), k * (0.4 + i * 0.3)); } break;
      case 'wing': for (const sd of [1, -1]) p.arc(...at2(0.12), 16, (q: number) => 6 * sin(q * PI), a + PI + sd * 0.35 - (sd < 0 ? 1 : 0), a + PI + sd * 0.35 + (sd > 0 ? 1 : 0), (_q: number, v: number) => (v > 0.55 ? WHITE : at(C, 0.78)), k); for (let i = 0; i < 3; i++) p.line(...at2(0.3, (i - 1) * 6), ...at2(1, (i - 1) * 6), at(C, 0.85), k * 0.7); break;
      case 'cut': { const al = u < 0.3 ? 1 : (1 - u) / 0.7; sliver(p, x, y, ex, ey, 2.6, at(C, 0.85), al); p.glowLine(x, y, ex, ey, 9, at(C, 0.65), 0.5 * al); if (u > 0.3) { const o = at2(0.6), v = (u - 0.3) / 0.7, d = a + 1.15; sliver(p, o[0] - cos(d) * 16, o[1] - sin(d) * 16, o[0] + cos(d) * 16, o[1] + sin(d) * 16, 3.2 * (1 - v) + 0.6, WHITE, 1 - v, false); } break; }
      default: for (let i = 0; i < 5; i++) { const sd = g.range(-8, 8); p.line(...at2(min(0.9, u * 0.9 + g.next() * 0.2), sd), ...at2(1, sd), i % 2 ? WHITE : at(C, 0.85), k); }
    }
    if (has('boom') && u > 0.3) { const v = (u - 0.3) / 0.7; star(p, ex, ey, 6 + out3(v) * 16, C, 1 - v * v, 8, v); }
    return;
  }
  if (A.way === 'burst') {
    const fly = (shape: string, n: number, sz: number, o: { spin?: number; up?: number; face?: boolean; from?: number } = {}) => { const v = out3(u * 1.25); for (let i = 0; i < n; i++) { const q = (i / n) * TAU + (o.spin ?? 0) * u + A.seed, d = (o.from ?? 0.15) * r + (r - (o.from ?? 0.15) * r) * v; shapeAt(S, p, shape, x + cos(q) * d, y + sin(q) * d * 0.86 - (o.up ?? 0) * u, sz, o.face === false ? -PI / 2 : q, e, T + i, i, min(1, k * 2.2)); } };
    const g = new Rng(A.seed);
    switch (A.k) {
      case 'stars': fly('star', 8, 4, { spin: 1.2 }); break;
      case 'hearts': fly('heart', 7, 4, { face: false, up: 10 }); break;
      case 'notes': fly('note', 6, 4.2, { face: false, up: 6, spin: 0.6 }); break;
      case 'leaves': fly('leaf', 10, 4, { spin: 2.6 }); break;
      case 'feathers': fly('feather', 8, 3.6, { spin: -1, up: -8 }); break;
      case 'seeds': fly('seed', 7, 3, { spin: 0.4 }); break;
      case 'blades': fly('crescent', 6, 4.4, { spin: 0.8 }); break;
      case 'wisps': fly('flame', 6, 3.6, { spin: 3.2, from: 0.5 }); break;
      case 'flames': for (let i = 0; i < 10; i++) { const q = (i / 10) * TAU, d = r * (0.3 + 0.6 * out3(u * 1.5)), h = (9 + 7 * sin(T * 22 + i)) * min(1, k * 2.2), bx = x + cos(q) * d, by = y + 6 + sin(q) * d * 0.86; p.poly([[bx - 3.4, by], [bx + sin(T * 15 + i) * 2, by - h], [bx + 3.4, by]], at(C, 0.62), min(1, k * 2)); p.poly([[bx - 1.6, by], [bx, by - h * 0.6], [bx + 1.6, by]], at(C, 0.95), min(1, k * 2)); } break;
      case 'tears': case 'drip': for (let i = 0; i < 12; i++) { const q = g.next() * TAU, d = g.range(0.25, 0.95) * r, ph = (u * 1.5 + g.next()) % 1; shapeAt(S, p, 'drop', x + cos(q) * d, y - 30 + ph * 34 + sin(q) * d * 0.8, 2.2, PI / 2, e, T, i, (1 - ph * 0.6) * min(1, k * 2.4)); } break;
      case 'zzz': for (let i = 0; i < 3; i++) { const v = clamp(u * 1.5 - i * 0.2); if (v > 0) sign(p, 'zee', x + 8 + i * 7 + sin(v * 4) * 3, y - 12 - v * 22 - i * 5, 3 + i * 1.3, 0.2, C, min(1, (1 - v) * 2.4), 0.92); } p.ring(x + 6, y - 6, 5 + u * 4, 1, at(C, 0.8), k); break;
      case 'dots': for (let i = 0; i < 3; i++) if (u * 4 > i) p.circle(x - 8 + i * 8, y - 22, 2.6, i % 2 ? WHITE : at(C, 0.9), min(1, k * 2.4)); break;
      case 'anger': { const ox = x + 9, oy = y - 20, al = min(1, k * 2.4), red = hex('#ff4a3a'), d = 3 + out3(u * 3) * 2; for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) p.arc(ox + sx * d * 1.5, oy + sy * d * 1.5, d * 1.4, 2, atan2(-sy, -sx) - 0.8, atan2(-sy, -sx) + 0.8, red, al); break; }
      case 'glare': for (const sd of [-1, 1]) { const ox = x + sd * 8, oy = y - 14, sz = 4.4 * out3(u * 3); sign(p, 'eye', ox, oy, sz, 0, C, min(1, k * 2.2), 1, 0.05); p.circle(ox, oy, sz * 0.5, at(C, 0.3), min(1, k * 2.2)); p.px(ox - 1, oy - 1, WHITE); } break;
      case 'gleam': { const al = u < 0.35 ? 1 : (1 - u) / 0.65; sliver(p, x - 16, y - 6, x + 18, y - 16, 2.2, WHITE, al, false); glint(p, x + 8, y - 13, 5 + u * 5, al, e.hot); break; }
      case 'kiss': sign(p, 'lips', x, y - 20 - u * 6, 5 * out3(u * 3), 0, [hex('#7a1030'), hex('#c02858'), hex('#ff6a98'), hex('#ffb0c8'), WHITE], min(1, k * 2.2), 0.5); shapeAt(S, p, 'heart', x + 12, y - 26 - u * 12, 3, -PI / 2, e, T, 0, k); break;
      case 'squiggle': for (let i = 0; i < 5; i++) { const q = (i / 5) * TAU + A.seed, l: [number, number][] = [], v = out3(u * 1.4); for (let j = 0; j <= 10; j++) { const d = r * (0.2 + 0.75 * v * (j / 10)), w = sin(j * 1.6 + T * 14) * 3.4; l.push([x + cos(q) * d - sin(q) * w, y + sin(q) * d * 0.86 + cos(q) * w]); } p.polyline(l, i % 2 ? WHITE : at(C, 0.85), k); } break;
      case 'fan': for (let i = 0; i < 3; i++) { const q = a + PI + sin(T * 16 + i * 0.7) * 0.7; p.arc(x, y, 12 + i * 5, 2, q - 0.45, q + 0.45, i % 2 ? WHITE : at(C, 0.85), k); } break;
      case 'dazzle': for (let i = 0; i < 12; i++) { const q = (i / 12) * TAU + T * 0.8, d0 = 8, d1 = d0 + r * 0.9 * out3(u * 1.6) * (i % 2 ? 0.7 : 1); sliver(p, x + cos(q) * d0, y + sin(q) * d0, x + cos(q) * d1, y + sin(q) * d1 * 0.9, 2.6 * k + 0.5, i % 2 ? at(C, 0.9) : WHITE, k, false); } p.circle(x, y, 7 * k + 2, WHITE, k); break;
      case 'plume': for (let i = 0; i < 5; i++) { const q = g.next() * TAU, d = g.range(0.3, 0.9) * r, v = clamp(u * 1.3 - g.next() * 0.2); if (v <= 0 || v >= 1) continue; p.circle(x + cos(q) * d * v, y + sin(q) * d * 0.8 * v - sin(v * PI) * 38, 3.4, (dd: number) => (dd < 0.5 ? at(C, 0.98) : at(C, 0.7)), 1); } break;
      case 'powder': for (let i = 0; i < 18; i++) { const q = g.next() * TAU, d = g.range(0.1, 1) * r * out3(u * 1.3), tw = sin(T * 12 + i) > 0; p.dot(x + cos(q) * d, y - 6 + sin(q) * d * 0.8 + u * 8, tw ? WHITE : at(C, 0.75), k); } break;
    }
    return;
  }
  if (A.way === 'fall') {
    const gy = A.py, g = new Rng(A.seed);
    switch (A.k) {
      case 'pillar': { const f = min(1, u * 9) * min(1, k * 3.4), w = min(15, r * 0.5) * f, Hh = 120; p.beam(x, gy - 2, x, gy - Hh, w * 2, (_q: number, v: number) => (v < 0.16 ? WHITE : v < 0.55 ? at(C, 0.86) : at(C, 0.55)), (q: number, v: number) => (1 - q * 0.8) * (v > 0.8 ? 0.55 : 0.9) * min(1, f + 0.2)); for (let i = 0; i < 5; i++) { const ph = (T * 2.6 + i / 5) % 1; p.line(x + (g.next() - 0.5) * w * 1.5, gy - ph * Hh, x + (g.next() - 0.5) * w * 1.5, gy - ph * Hh - 14, WHITE, (1 - ph) * f); } p.glowLine(x, gy, x, gy - 90, w * 2, at(C, 0.62), 0.35 * f); break; }
      case 'block': { const al = u > 0.7 ? (1 - u) / 0.3 : 1, sz = r * 0.5; p.poly([[x - sz - 1.5, gy - sz * 1.9 - 1.5], [x + sz + 1.5, gy - sz * 1.9 - 1.5], [x + sz + 1.5, gy + 2], [x - sz - 1.5, gy + 2]], at(C, 0.1), al); p.poly([[x - sz, gy - sz * 1.9], [x + sz, gy - sz * 1.9], [x + sz, gy], [x - sz, gy]], at(C, 0.45), al); p.poly([[x - sz, gy - sz * 1.9], [x + sz, gy - sz * 1.9], [x + sz * 0.6, gy - sz * 1.45], [x - sz * 0.6, gy - sz * 1.45]], at(C, 0.75), al); p.line(x - sz * 0.5, gy - sz, x + sz * 0.2, gy - sz * 0.5, at(C, 0.15), al); break; }
      case 'relic': for (let i = 0; i < 4; i++) { const q = T * 4 + i * (PI / 2); shapeAt(S, p, 'shard', x + cos(q) * r * 0.75, y + 2 + sin(q) * r * 0.55 - u * 10, 3, -PI / 2, e, T, i, k); } break;
      case 'gem': for (let i = 0; i < 8; i++) { const q = (i / 8) * TAU + 0.2; sliver(p, x + cos(q) * 6, y - 12 + sin(q) * 6, x + cos(q) * (10 + r * out3(u * 1.6)), y - 12 + sin(q) * (10 + r * out3(u * 1.6)) * 0.9, 2.2 * k + 0.4, i % 2 ? at(C, 0.9) : WHITE, k, false); } glint(p, x, y - 14, 6 + u * 6, k); break;
      case 'storm': for (let i = 0; i < 6; i++) { const q = T * 7 + i * (TAU / 6), d = r * (0.35 + 0.55 * ((i * 0.37) % 1)); shapeAt(S, p, e.bit === 'snow' ? 'flake' : e.bit === 'leaf' ? 'leaf' : 'sand', x + cos(q) * d, y + sin(q) * d * 0.8 - 4 - i * 2, 2.6, q + PI / 2, e, T, i, min(1, k * 2.4)); } break;
      case 'petals': for (let i = 0; i < 10; i++) { const q = T * 6 + i * (TAU / 10), d = r * (0.3 + 0.65 * ((i * 0.31) % 1)); shapeAt(S, p, 'leaf', x + cos(q) * d, y + sin(q) * d * 0.8 - 2 - (i % 3) * 5, 2.8, q * 2, e, T, i, min(1, k * 2.4)); } break;
      case 'vortex': { const f = min(1, u * 5) * min(1, k * 3); for (let i = 0; i < 3; i++) { const hh = 10 + i * 13, rr = r * (0.42 + i * 0.2), q = T * 12 + i * 2; p.arc(x, gy - hh, rr, 3, q, q + 2.6, i === 2 ? WHITE : at(C, 0.7 + i * 0.1), f * 0.9); } break; }
      case 'roots': { const grow = out3(u * 2.4), al = u > 0.75 ? (1 - u) / 0.25 : 1; for (let i = 0; i < 5; i++) { const bx = x + (g.next() - 0.5) * r * 1.5, by = gy + (g.next() - 0.5) * r * 0.9, hh = (20 + g.next() * 16) * grow, lean = (g.next() - 0.5) * 14, n = 7; let prev: [number, number] = [bx, by]; for (let j = 1; j <= n; j++) { const v = j / n, o: [number, number] = [bx + lean * v + sin(v * 5 + i) * 3, by - hh * v]; p.beam(prev[0], prev[1], o[0], o[1], 5 - v * 3.6, hex('#2f4a1c'), al); p.beam(prev[0], prev[1], o[0], o[1], 3 - v * 2.2, hex('#6a9a3a'), al); if (j % 2 === 0) p.line(o[0], o[1], o[0] + (j % 4 ? 4 : -4), o[1] - 2, hex('#b4e070'), al); prev = o; } } break; }
      case 'moon': { const al = min(1, k * 2.2); p.beam(x, gy, x, gy - 130, r * 0.9, at(C, 0.8), (q: number) => 0.35 * (1 - q) * al); sign(p, 'moon', x, y - 30 - u * 8, 8, 0.35, C, al, 0.92, 0.3); break; }
      case 'curse': for (let i = 0; i < 3; i++) { const q = T * 5 + i * (TAU / 3); shapeAt(S, p, 'flame', x + cos(q) * r * 0.7, y + sin(q) * r * 0.5, 3.6, -PI / 2, e, T + i, i, min(1, k * 2.2)); } sign(p, 'eye', x, y - 18, 5.5 * out3(u * 3), 0, C, min(1, k * 2.2), 0.86, 0.05); p.circle(x, y - 18, 2.4, at(C, 0.1), min(1, k * 2.2)); break;
      case 'rain': for (let i = 0; i < 18; i++) { const ox = (g.next() - 0.5) * r * 1.8, oy = (g.next() - 0.5) * r * 1.1, ph = (u * 2.2 + g.next()) % 1, top = gy + oy - 70 + ph * 70; p.line(x + ox + 3 - ph * 3, top - 8, x + ox - ph * 3, top, i % 3 ? at(C, 0.85) : WHITE, (0.5 + ph * 0.5) * min(1, k * 3)); } break;
      case 'erupt': for (let i = 0; i < 4; i++) { const q = g.next() * TAU, d = g.range(0.3, 0.9) * r, v = clamp(u * 1.3 - g.next() * 0.25); if (v <= 0 || v >= 1) continue; p.circle(x + cos(q) * d * v, gy + sin(q) * d * 0.8 * v - sin(v * PI) * 34, 3, (dd: number) => (dd < 0.5 ? at(C, 0.98) : at(C, 0.7)), 1); } break;
    }
    return;
  }
  // on yourself
  const pop = out3(u * 3), al = min(1, k * 2.4), g = new Rng(A.seed);
  switch (A.k) {
    case 'curl': { const l: [number, number][] = []; for (let i = 0; i < 36; i++) { const q = i * 0.5 - T * 6, d = 3 + (i / 36) * 15 * pop; l.push([x + cos(q) * d, y + sin(q) * d * 0.9]); } p.polyline(l, e.edge, al); p.polyline(l.map(o => [o[0] + 1, o[1]] as [number, number]), WHITE, al * 0.6); break; }
    case 'brace': for (let i = 0; i < 7; i++) { const ox = (i - 3) * 4.4, ph = (u * 1.8 + i * 0.17) % 1; p.line(x + ox, y + 10 - ph * 34, x + ox, y + 2 - ph * 34, i % 2 ? hex('#ff6a4a') : WHITE, (1 - ph) * al); } p.ring(x, y, 12 + sin(T * 30) * 1.5, 1.4, hex('#ff6a4a'), al); break;
    case 'dome': { const rr = 19 * pop; p.arc(x, y + 6, rr, 2, PI, TAU, WHITE, al); p.arc(x, y + 6, rr - 2, rr - 2, PI, TAU, at(C, 0.8), 0.22 * al); for (let i = 1; i < 4; i++) { const q = PI + (i / 4) * PI; p.line(x + cos(q) * rr, y + 6 + sin(q) * rr, x + cos(q) * rr * 0.35, y + 6 + sin(q) * rr * 0.35, at(C, 0.9), al * 0.7); } p.arc(x, y + 6, rr * 0.62, 1, PI, TAU, at(C, 0.9), al * 0.7); break; }
    case 'plate': sign(p, 'shield', x, y - 2, 9 * pop, 0, C, al, 0.72); glint(p, x - 3, y - 7, 3 + u * 5, al); break;
    case 'swords': for (let i = 0; i < 2; i++) { const q = T * 7 + i * PI, ox = x + cos(q) * 13, oy = y - 4 + sin(q) * 6; sign(p, 'sword', ox, oy, 6.5, -PI / 2 + cos(q) * 0.5, C, al * (sin(q) > -0.2 ? 1 : 0.6), 0.86); } break;
    case 'steam': p.ring(x, y - 14, 4 + u * 5, 1.2, WHITE, al); break;
    case 'shatter': jag(p, x, y, 8 + 22 * pop, 4, 9, e.edge, al, 0.3); jag(p, x, y, 5 + 12 * pop, 3, 7, WHITE, al, 0.8); break;
    case 'howl': for (let i = 0; i < 3; i++) { const v = clamp(u * 1.5 - i * 0.2); if (v > 0 && v < 1) { const l: [number, number][] = []; for (let j = 0; j <= 16; j++) { const q = (j / 16) * TAU; l.push([x + cos(q) * (8 + v * 12), y - 14 - v * 30 + sin(q) * (3 + v * 3)]); } p.polyline(l, i % 2 ? WHITE : e.edge, 1 - v); } } break;
    case 'sun': { const oy = y - 34; for (let i = 0; i < 5; i++) { const ox = (i - 2) * 9; p.beam(x + ox * 0.4, oy, x + ox, y + 8, 3.4, at(C, 0.9), (q: number) => 0.5 * al * (1 - q * 0.6)); } p.circle(x, oy, 6 * pop, (d: number) => (d < 0.55 ? WHITE : at(C, 0.9)), al); for (let i = 0; i < 8; i++) { const q = (i / 8) * TAU + T; p.line(x + cos(q) * 8 * pop, oy + sin(q) * 8 * pop, x + cos(q) * 12 * pop, oy + sin(q) * 12 * pop, at(C, 0.95), al); } break; }
    case 'blank': for (let i = 0; i < 3; i++) { const v = clamp(u * 1.5 - i * 0.18); if (v > 0) sign(p, 'quest', x - 10 + i * 10, y - 18 - v * 12 - (i === 1 ? 5 : 0), 4.4, (i - 1) * 0.25, C, min(1, (1 - v) * 2.4), 0.92); } break;
    case 'speed': for (let i = 0; i < 6; i++) { const oy = -12 + i * 4.6, ph = (u * 2.4 + g.next()) % 1; for (const sd of [-1, 1]) p.line(x + sd * (8 + ph * 22), y + oy, x + sd * (16 + ph * 22), y + oy, i % 2 ? WHITE : at(C, 0.85), (1 - ph) * al); } break;
    case 'polish': for (let i = 0; i < 3; i++) { const v = clamp(u * 1.6 - i * 0.22); if (v > 0 && v < 1) glint(p, x - 9 + i * 9, y - 12 + (i % 2) * 8, 3 + sin(v * PI) * 5, sin(v * PI), i % 2 ? e.hot : WHITE); } sliver(p, x - 12 + u * 24, y - 16, x - 6 + u * 24, y + 6, 1.6, WHITE, al, false); break;
    case 'gleam': for (let i = 0; i < 3; i++) { const v = clamp(u * 1.8 - i * 0.16); if (v > 0 && v < 1) { const ox = x - 9 + i * 9; sliver(p, ox - 3, y - 4, ox + 4, y - 18, 2, at(C, 0.9), sin(v * PI)); glint(p, ox + 4, y - 18, 2 + sin(v * PI) * 4, sin(v * PI)); } } break;
    case 'idea': sign(p, 'bang', x, y - 26 - pop * 4, 6, 0, C, al, 1); for (let i = 0; i < 6; i++) { const q = PI + (i / 5) * PI; p.line(x + cos(q) * 9, y - 26 + sin(q) * 9, x + cos(q) * (12 + pop * 5), y - 26 + sin(q) * (12 + pop * 5), at(C, 0.9), al); } break;
    case 'flex': for (let i = 0; i < 3; i++) { const v = (u * 1.6 + i / 3) % 1; sign(p, 'up', x - 12 + i * 12, y - 4 - v * 22, 4, 0, C, (1 - v) * al, 0.86); } for (let i = 0; i < 8; i++) { const q = (i / 8) * TAU; p.line(x + cos(q) * 12, y + sin(q) * 10, x + cos(q) * (14 + pop * 8), y + sin(q) * (12 + pop * 6), WHITE, k); } break;
    case 'eye': sign(p, 'eye', x, y - 24, 7, 0, C, al, 1, 0.05); p.circle(x, y - 24, 3 * pop, at(C, 0.3), al); p.px(x - 1, y - 25, WHITE); p.ring(x, y - 24, 8 + u * 16, 1, e.edge, k); break;
    case 'sprout': for (const sd of [1, -1]) shapeAt(S, p, 'leaf', x + sd * 5 * pop, y + 4 - 6 * pop, 4.5 * pop, -PI / 2 + sd * 0.8, e, T, 0, al); p.line(x, y + 8, x, y + 8 - 8 * pop, at(C, 0.6), al); break;
    case 'dew': for (let i = 0; i < 3; i++) { const v = clamp(u * 1.5 - i * 0.2); if (v > 0 && v < 1) shapeAt(S, p, 'drop', x - 8 + i * 8, y - 34 + v * 30, 2.6, PI / 2, e, T, i, 1 - v * 0.5); } break;
    case 'coil': { const l: [number, number][] = []; for (let i = 0; i < 40; i++) { const q = i * 0.5 + T * 10, hh = (i / 40) * 40 * pop; l.push([x + cos(q) * (13 - (i / 40) * 5), y + 8 - hh + sin(q) * 4]); } p.polyline(l, e.edge, al); p.polyline(l.map(o => [o[0], o[1] + 1] as [number, number]), WHITE, al * 0.7); break; }
    case 'moon': sign(p, 'moon', x, y - 32, 7.5 * pop, 0.35, C, al, 0.92, 0.3); p.beam(x, y - 26, x, y + 6, 16, at(C, 0.8), (q: number) => 0.3 * al * (1 - q)); break;
    case 'melt': for (let i = 0; i < 5; i++) { const ox = (i - 2) * 5, ph = (u * 1.6 + g.next()) % 1; p.beam(x + ox, y - 12, x + ox, y - 12 + ph * 20, 2.6, at(C, 0.75), (1 - ph * 0.5) * al); p.circle(x + ox, y - 12 + ph * 20, 1.8, at(C, 0.9), al); } break;
    case 'charge': jag(p, x, y, 16 - 8 * pop + sin(T * 40) * 1.5, 3, 10, WHITE, al, T * 8); break;
    case 'calm': case 'feathers': break;
  }
}

// ---- rays and breaths: as long as the attack itself
interface Zl { x: number; y: number; a?: number; w?: number; len?: number; r?: number; half?: number; t: number; tell: number; live: number; id: number }
/** A ray of a move's own kind. False = no kind of its own (the plain ray is drawn). */
export function beamFront(S: Scene, p: Painter, z: Zl, kind: string, e: El): boolean {
  const t = z.t - z.tell, k = min(1, t * 14) * min(1, (z.live - t) * 9), a = z.a ?? 0, c = cos(a), s = sin(a), w = ((z.w ?? 10) / 2) * k, L = z.len ?? 200, x0 = z.x, y0 = z.y - 6, x1 = x0 + c * L, y1 = y0 + s * L, C = e.ramp, T = S.t, pt = (d: number, side = 0): [number, number] => [x0 + c * d - s * side, y0 + s * d + c * side];
  if (k <= 0) return true;
  switch (kind) {
    case 'pulse': p.beam(x0, y0, x1, y1, w * 0.9, at(C, 0.6), 0.75 * k); for (let i = 0; i < 6; i++) { const d = ((T * 2.6 + i / 6) % 1) * L, o = pt(d); p.circle(o[0], o[1], w * 1.25 + 1, at(C, 0.45), k); p.circle(o[0], o[1], w * 0.85, (dd: number) => (dd < 0.5 ? WHITE : at(C, 0.9)), k); } break;
    case 'solar': p.beam(x0, y0, x1, y1, w * 2.6, at(C, 0.75), 0.4 * k); p.beam(x0, y0, x1, y1, w * 1.5, at(C, 0.95), 0.9 * k); p.beam(x0, y0, x1, y1, w * 0.8, WHITE, k); for (let i = 0; i < 5; i++) { const o = pt(((T * 1.7 + i / 5) % 1) * L, sin(T * 9 + i * 2) * w * 1.6); glint(p, o[0], o[1], 3, k, e.hot); } break;
    case 'ray': p.beam(x0, y0, x1, y1, w * 1.1, at(C, 0.7), 0.85 * k); p.beam(x0, y0, x1, y1, max(1.2, w * 0.45), WHITE, k); for (let d = 22; d < L; d += 26) { const o = pt(d, ((d / 26) & 1 ? 1 : -1) * (w + 3)); p.poly([[o[0], o[1] - 4], [o[0] + 2.4, o[1]], [o[0], o[1] + 4], [o[0] - 2.4, o[1]]], WHITE, k); p.poly([[o[0], o[1] - 2.4], [o[0] + 1.2, o[1]], [o[0], o[1] + 2.4], [o[0] - 1.2, o[1]]], at(C, 0.7), k); } break;
    case 'prism': { const cols = ['#ff5a6a', '#ffb03c', '#fff07a', '#6ae07a', '#5ab8ff', '#b07aff'].map(hex); for (let i = 0; i < 6; i++) { const sd = (i - 2.5) * (w * 0.42), wob = sin(T * 12 + i) * 0.6; p.beam(...pt(4, sd + wob), ...pt(L, sd * 1.25 + wob), max(1.2, w * 0.42), cols[i]!, 0.9 * k); } p.line(x0, y0, x1, y1, WHITE, k); break; }
    case 'heavy': p.beam(x0, y0, x1, y1, w * 2.5, at(C, 0.55), 0.85 * k); p.beam(x0, y0, x1, y1, w * 1.5, at(C, 0.9), k); p.beam(x0, y0, x1, y1, w * 0.7, WHITE, k); for (const ph of [0, PI]) { const l: [number, number][] = []; for (let d = 0; d <= L; d += 6) l.push(pt(d, sin(d * 0.13 - T * 22 + ph) * w * 1.7)); p.polyline(l, ph ? WHITE : at(C, 0.95), k); } break;
    case 'zig': { const l: [number, number][] = []; let i = 0; for (let d = 0; d <= L; d += 9) l.push(pt(d, (i++ % 2 ? 1 : -1) * w * 1.25)); for (let j = 0; j < l.length - 1; j++) p.beam(l[j]![0], l[j]![1], l[j + 1]![0], l[j + 1]![1], max(2.4, w * 0.8), at(C, 0.7), k); p.polyline(l, WHITE, k); break; }
    case 'flash': p.beam(x0, y0, x1, y1, w * 1.9, at(C, 0.75), 0.8 * k); p.beam(x0, y0, x1, y1, w * 1.1, WHITE, k); for (let i = 0; i < 6; i++) { const q = a + (i / 6) * TAU + T * 2; sliver(p, x0 + c * 8, y0 + s * 8, x0 + c * 8 + cos(q) * (14 + w), y0 + s * 8 + sin(q) * (14 + w), 2.4, i % 2 ? at(C, 0.9) : WHITE, k, false); } p.ring(x0 + c * 8, y0 + s * 8, 8 + (t / z.live) * 12, 1.4, WHITE, k); break;
    case 'zap': for (let n = 0; n < 2; n++) { const g = new Rng(z.id * 7 + Math.floor(T * 30) + n * 99), l: [number, number][] = []; for (let d = 0; d <= L; d += 12) l.push(pt(d, d && d < L - 6 ? g.range(-1, 1) * w * 1.6 : 0)); p.polyline(l.map(o => [o[0] + 1, o[1]] as [number, number]), at(C, 0.75), k); p.polyline(l, n ? at(C, 0.95) : WHITE, k); } break;
    case 'jet': case 'cannon': { const m = kind === 'cannon' ? 1.6 : 1; p.beam(x0, y0, x1, y1, w * 2.2 * m, at(C, 0.4), 0.9 * k); p.beam(x0, y0, x1, y1, w * 1.5 * m, at(C, 0.62), k); for (let i = 0; i < 7; i++) { const d = ((T * 3.2 + i / 7) % 1) * L, sd = sin(i * 2.4) * w * 0.9 * m; p.line(...pt(d, sd), ...pt(min(L, d + 14), sd), WHITE, k); } p.circle(x1, y1, w * 1.6 * m + 2, at(C, 0.8), 0.7 * k); for (let i = 0; i < 5; i++) { const q = a + PI + (i - 2) * 0.5, d = 6 + ((T * 4 + i * 0.3) % 1) * 14 * m; p.dot(x1 + cos(q) * d, y1 + sin(q) * d - 3, WHITE, k); }
      if (kind === 'cannon') for (let i = 0; i < 3; i++) { const d = 16 + i * 26, l: [number, number][] = [], rr = w * 2.4 + i * 2 + sin(T * 20 + i) * 1.2; for (let j = 0; j <= 12; j++) { const q = (j / 12) * TAU; l.push(pt(d + cos(q) * 3, sin(q) * rr)); } p.polyline(l, WHITE, k * 0.9); } break; }
    default: return false;
  }
  p.glowLine(x0, y0, x0 + c * min(L, 420), y0 + s * min(L, 420), w * 2.4 + 4, at(C, 0.6), 0.5 * k); p.glow(x0 + c * 12, y0 + s * 12, 36, at(C, 0.72), 0.55 * k); return true;
}
/** What a breath of a move's own kind adds over its cone. */
export function coneFront(S: Scene, p: Painter, z: Zl, kind: string, e: El) {
  const t = z.t - z.tell; if (t < 0) return; const k = min(1, t * 8) * min(1, (z.live - t) * 6), a = z.a ?? 0, R0 = z.r ?? 90, H = z.half ?? 0.45, x = z.x, y = z.y - 8, C = e.ramp, T = S.t, g = new Rng(z.id * 13 + 3), reach = R0 * min(1, t * 8);
  const pt = (d: number, q: number): [number, number] => [x + cos(a + q) * d, y + sin(a + q) * d];
  switch (kind) {
    case 'stream': p.poly([pt(10, 0.25), pt(reach, H * 0.35), pt(reach, -H * 0.35), pt(10, -0.25)], at(C, 0.7), 0.75 * k); p.poly([pt(10, 0.12), pt(reach * 0.92, H * 0.14), pt(reach * 0.92, -H * 0.14), pt(10, -0.12)], WHITE, 0.9 * k); for (let i = 0; i < 4; i++) { const d = ((T * 3 + i / 4) % 1) * reach; p.arc(x, y, d + 4, 2, a - H * 0.4, a + H * 0.4, at(C, 0.95), k * 0.8); } break;
    case 'haze': for (let i = 0; i < 5; i++) { const d = reach * (0.3 + 0.16 * i), l: [number, number][] = []; for (let j = 0; j <= 12; j++) { const q = -H + (j / 12) * 2 * H; l.push(pt(d + sin(j * 1.3 + T * 10 + i) * 3.4, q)); } p.polyline(l, i % 2 ? WHITE : at(C, 0.85), 0.75 * k); } break;
    case 'puff': for (let i = 0; i < 4; i++) { const v = (T * 2.2 + i / 4) % 1, o = pt(14 + v * (reach - 14), (g.next() - 0.5) * H * 1.2); p.circle(o[0], o[1], 4 + v * 9, at(C, 0.6 + (1 - v) * 0.3), (1 - v) * 0.8 * k); p.circle(o[0], o[1], 2 + v * 4, WHITE, (1 - v) * 0.8 * k); } break;
    case 'over': p.arc(x, y, reach, 12, a - H, a + H, (_q: number, v: number) => (v > 0.45 ? WHITE : at(C, 0.9)), 0.9 * k); p.arc(x, y, reach * 0.62, 6, a - H * 0.8, a + H * 0.8, WHITE, 0.6 * k); p.glow(...pt(reach * 0.6, 0), reach * 0.9, at(C, 0.75), 0.7 * k); break;
    case 'gust': for (let i = 0; i < 6; i++) { const q0 = -H + g.next() * 2 * H, ph = (T * 2.4 + g.next()) % 1, d0 = 12 + ph * (reach - 30), l: [number, number][] = []; for (let j = 0; j <= 7; j++) l.push(pt(d0 + j * 4, q0 + sin(j * 0.6 + ph * 5) * 0.09)); p.polyline(l, i % 2 ? WHITE : at(C, 0.85), (1 - ph) * k); } break;
    case 'powder': for (let i = 0; i < 26; i++) { const q = -H + g.next() * 2 * H, ph = (T * 0.9 + g.next()) % 1, o = pt(12 + ph * (reach - 12), q); p.dot(o[0], o[1] + sin(T * 5 + i) * 2, sin(T * 9 + i) > 0 ? WHITE : at(C, 0.8), (1 - ph * 0.6) * k); if (i % 3 === 0) p.dot(o[0] + 1, o[1] + sin(T * 5 + i) * 2, WHITE, (1 - ph) * k); } break;
    case 'wave': for (let i = 0; i < 3; i++) { const v = (T * 1.7 + i / 3) % 1; p.arc(x, y, 14 + v * (reach - 14), 6 * (1 - v) + 2, a - H, a + H, (_q: number, w: number) => (w > 0.7 ? at(C, 0.95) : at(C, 0.55)), (1 - v * 0.6) * k); } break;
    case 'cloud': for (let i = 0; i < 6; i++) { const q = -H + g.next() * 2 * H, d = reach * (0.3 + g.next() * 0.65), o = pt(d, q); p.circle(o[0] + sin(T * 3 + i) * 3, o[1] + cos(T * 2.4 + i) * 2, 7 + g.next() * 5, i % 2 ? WHITE : hex('#d8dce4'), 0.42 * k); } break;
    case 'spit': for (let i = 0; i < 7; i++) { const q = -H + g.next() * 2 * H, ph = (T * 2 + g.next()) % 1, o = pt(10 + ph * (reach - 10) * (0.6 + g.next() * 0.4), q), hh = sin(ph * PI) * 22; p.circle(o[0], o[1] - hh, 2.6, at(C, 0.4), k); p.circle(o[0], o[1] - hh, 1.8, at(C, 0.85), k); p.dot(o[0] - 1, o[1] - hh - 1, WHITE, k); } break;
  }
}
/** What comes down before it lands (the last 0.3 s of the warning). */
export function fallFront(S: Scene, p: Painter, z: Zl, kind: string, e: El) {
  const left = z.tell - z.t; if (left > 0.32 || left < 0) return; const u = left / 0.32, x = z.x + u * 34, y = z.y - 6 - u * 190, r = max(6, (z.r ?? 30) * 0.5), C = e.ramp, T = S.t;
  switch (kind) {
    case 'boulders': case 'rock': shapeAt(S, p, 'rock', x, y, r, u * 6 + z.id, e, T * 0.4, z.id); break;
    case 'chunk': shapeAt(S, p, 'rock', x, y, r * 0.62, u * 9 + z.id, e, T * 0.6, z.id); p.line(x, y, x + 10, y - 44, at(C, 0.8), 0.6); break;
    case 'relic': shapeAt(S, p, 'rock', x, y, r * 0.9, u * 3, e, 0, z.id); p.ring(x, y, r * 1.5, 1.4, hex('#c684ff'), 0.9); p.glow(x, y, r * 3, hex('#9a48ec'), 0.5); break;
    case 'block': p.poly([[x - r - 1.5, y - r - 1.5], [x + r + 1.5, y - r - 1.5], [x + r + 1.5, y + r + 1.5], [x - r - 1.5, y + r + 1.5]], at(C, 0.1)); p.poly([[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], at(C, 0.45)); p.poly([[x - r, y - r], [x + r, y - r], [x + r * 0.6, y - r * 0.5], [x - r * 0.6, y - r * 0.5]], at(C, 0.75)); break;
    case 'gem': p.poly([[x, y - r * 1.8], [x + r, y], [x, y + r * 1.8], [x - r, y]], at(C, 0.3)); p.poly([[x, y - r * 1.5], [x + r * 0.75, y], [x, y + r * 1.5], [x - r * 0.75, y]], at(C, 0.8)); p.poly([[x, y - r * 1.5], [x, y], [x - r * 0.75, y]], WHITE, 0.85); glint(p, x + 2, y - r, 5, 1); break;
    case 'icicle': case 'spears': { const n = kind === 'spears' ? 3 : 1, w = kind === 'spears' ? r * 0.3 : r * 0.7; for (let i = 0; i < n; i++) { const ox = x + (i - (n - 1) / 2) * r * 0.9, oy = y - (i % 2) * 14; p.poly([[ox, oy + 6], [ox - w - 1, oy - r * 2.6], [ox + w + 1, oy - r * 2.6]], at(C, 0.2)); p.poly([[ox, oy + 4], [ox - w, oy - r * 2.5], [ox, oy - r * 2.5]], at(C, 0.92)); p.poly([[ox, oy + 4], [ox, oy - r * 2.5], [ox + w, oy - r * 2.5]], at(C, 0.6)); } break; }
    case 'meteor': shapeAt(S, p, 'rock', x, y, r, u * 5, e, 0, z.id); p.poly([[x - r * 0.7, y - r * 0.4], [x + 26, y - 110], [x + r * 0.9, y + r * 0.2]], at(C, 0.62), 0.7); p.poly([[x - r * 0.3, y - r * 0.4], [x + 20, y - 80], [x + r * 0.5, y]], at(C, 0.9), 0.8); p.circle(x, y, r * 0.6, WHITE, 0.6); break;
    case 'moon': p.circle(x, y, r * 1.2, at(C, 0.3)); p.circle(x, y, r * 1.05, (d: number, w: number) => (d < 0.75 && cos(w) < 0.2 ? WHITE : at(C, 0.78))); break;
    default: return;
  }
  p.glow(x, y, r * 3, at(C, 0.62), 0.5);
}
