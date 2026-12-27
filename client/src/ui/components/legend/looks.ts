// How the attacks of the 전설 보스전 look: `<shape>.<element>` (the shape = what it does on the ground, the element = whose power it is). The first three bosses keep their own
// looks (scene.ts); everything here is asked by the scene for a look with a dot in it. What is shown on the ground is always the engine's own shape.
import { angleOf, lit, radiusOf, wallAt, wrap, type Haz, type Thing } from '../../../game/legend/engine';
import { at, bolt, createFrame, crystal, forks, hex, P, painterFor, PF, Rng, WHITE, type Painter } from '../../../vendor/pixelfx/index.js';
import type { Scene } from './scene';
import { fxOf } from '../../../game/games/maze/moveFx';

const TAU = Math.PI * 2, PI = Math.PI, clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export type Tex = 'crack' | 'water' | 'psy' | 'ice' | 'leaf' | 'volt' | 'wind' | 'rune' | 'bubble' | 'star' | 'hex' | 'scale';
export interface El { ramp: number[]; css: string[]; edge: number; fill: number; hot: number; tex: Tex; dust: string; bit: 'spark' | 'ember' | 'fire' | 'drop' | 'leaf' | 'star' | 'smoke' | 'stone' | 'snow' | 'petal' }
const RAMP_CSS: Record<string, string[]> = { fire: ['#4a1118', '#8c1d1c', '#cc3a1a', '#f2701f', '#ffae35', '#ffe27a', '#fff8d6'], water: ['#0e2e5a', '#14508c', '#1c76bc', '#36a2e0', '#78ccf4', '#c4ecff', '#ffffff'], volt: ['#5e3a0c', '#a8680f', '#e8a218', '#ffd23c', '#fff08a', '#ffffff', '#ffffff'], leaf: ['#163418', '#225224', '#357530', '#4f9a3a', '#7cc048', '#b4e070', '#e4ffb0'], ice: ['#162c5c', '#1f4f94', '#2f7fcc', '#58b4ec', '#9bdcff', '#d8f4ff', '#ffffff'], neon: ['#3d0a33', '#701560', '#b0228f', '#f53cd1', '#ff86e6', '#ffd2f6', '#ffffff'], arcane: ['#2b1252', '#481c88', '#6b2cc0', '#9a48ec', '#c684ff', '#ecc8ff', '#ffffff'], shadow: ['#0f0a18', '#1c1230', '#2c1a4a', '#432468', '#5e3290', '#8048b8', '#a970e0'], poison: ['#2a1038', '#4a1c60', '#742c90', '#a044c0', '#c870e0', '#e8a8f8', '#ffffff'], earth: ['#2a1e14', '#47321e', '#69492a', '#8e6638', '#b88a52', '#dcb47c', '#f4dcb0'], stone: ['#1c1c24', '#2c2c38', '#42424f', '#5c5c6b', '#7d7d8c', '#a4a4b2', '#d0d0da'], metal: ['#1c2230', '#2e3648', '#4a5468', '#6e7a90', '#9aa6ba', '#d0d8e6', '#ffffff'], bone: ['#3a352c', '#5e5648', '#8a806c', '#b8ad96', '#e4dcc8', '#fffaf0', '#ffffff'], cyber: ['#08303a', '#0c5260', '#108088', '#18b4b0', '#4ce8d8', '#b4fff0', '#ffffff'], holy: ['#5a3e10', '#9a6c18', '#d8a428', '#ffd84a', '#fff09a', '#fffbe6', '#ffffff'], blood: ['#3a0a14', '#6a101c', '#a01824', '#d42a30', '#ff5a50', '#ff9a8a', '#ffe0d8'], ember: ['#3d1012', '#701a14', '#a8301a', '#e0561e', '#ff8a2a', '#ffc46a', '#fff0d0'] };
const R = (l: string[]) => l.map(hex);
const E = (ramp: string | string[], edge: string, fill: string, hot: string, tex: Tex, dust: string, bit: El['bit']): El => { const css = typeof ramp === 'string' ? (RAMP_CSS[ramp] ?? []) : ramp; return { ramp: R(css), css, edge: hex(edge), fill: hex(fill), hot: hex(hot), tex, dust, bit }; };
export const EL: Record<string, El> = {
  fire: E('fire', '#ff7a2a', '#c4200f', '#ffd25a', 'crack', '#7a4a3c', 'fire'),
  bluefire: E(['#0c1a4a', '#14389c', '#1f66e0', '#3ca0ff', '#8cd4ff', '#d8f4ff', '#ffffff'], '#6cc0ff', '#1a4ae0', '#ffffff', 'crack', '#5a6a90', 'ember'),
  water: E('water', '#9be8ff', '#1f6fe0', '#ffffff', 'water', '#9bdcff', 'drop'),
  grass: E('leaf', '#c4f07a', '#2f8a3a', '#f4ffd0', 'leaf', '#8aa860', 'leaf'),
  volt: E('volt', '#fff08a', '#e8a218', '#ffffff', 'volt', '#c8b070', 'spark'),
  ice: E('ice', '#d8f4ff', '#58b4ec', '#ffffff', 'ice', '#d8f0ff', 'snow'),
  psy: E('neon', '#ff9af0', '#a02cd8', '#ffffff', 'psy', '#d0a0d8', 'spark'),
  ghost: E(['#120824', '#26104a', '#481c88', '#6b2cc0', '#9a5cf0', '#c8a0ff', '#f4e8ff'], '#b080ff', '#3a1478', '#ecc8ff', 'psy', '#7a6a98', 'smoke'),
  dark: E(['#0c0610', '#200a20', '#4a1030', '#8a1840', '#d02850', '#ff6a78', '#ffd0d0'], '#ff5a70', '#50102c', '#ffc0c8', 'scale', '#5a4858', 'smoke'),
  dragon: E(['#140a3a', '#28187c', '#4430c8', '#6c5cff', '#a094ff', '#d4ccff', '#ffffff'], '#a094ff', '#3a24b8', '#ffffff', 'scale', '#8880b8', 'spark'),
  fairy: E(['#5a1840', '#a03070', '#e0589c', '#ff8cc4', '#ffbade', '#ffe2f2', '#ffffff'], '#ffbade', '#e0589c', '#ffffff', 'star', '#f0c0d8', 'petal'),
  poison: E('poison', '#e08aff', '#7a2c98', '#ffd8ff', 'bubble', '#9a70a8', 'smoke'),
  ground: E('earth', '#ffb347', '#a85a1a', '#fff0a0', 'crack', '#a07c58', 'stone'),
  rock: E('stone', '#e0d0b0', '#6a5a48', '#ffffff', 'crack', '#8c8478', 'stone'),
  steel: E('metal', '#d0e4ff', '#5a7094', '#ffffff', 'hex', '#a0a8b8', 'spark'),
  fight: E('ember', '#ffa060', '#c03c1c', '#fff0d0', 'wind', '#b08068', 'spark'),
  normal: E('bone', '#fff4d8', '#9a8c74', '#ffffff', 'wind', '#c0b49c', 'star'),
  wind: E(['#1c3c50', '#30687c', '#58a0a8', '#90d0c8', '#c4f0e0', '#ecfff4', '#ffffff'], '#d0fff0', '#4c98a0', '#ffffff', 'wind', '#c8d8d0', 'spark'),
  bug: E(['#1e2c08', '#3c5410', '#668a18', '#98c02c', '#ccec58', '#f0ffa8', '#ffffff'], '#e0ff70', '#6a8c18', '#ffffff', 'hex', '#a0a870', 'spark'),
  gold: E('holy', '#fff0a0', '#d8a428', '#ffffff', 'rune', '#d8c090', 'star'),
  moon: E(['#1a2050', '#34408c', '#5a70c8', '#8ca8ec', '#c0d4ff', '#e8f0ff', '#ffffff'], '#d0dcff', '#4a5cb8', '#ffffff', 'star', '#a8b0d0', 'star'),
  space: E(['#10061c', '#2c1048', '#602080', '#b03cb0', '#f070c8', '#ffb8e0', '#ffffff'], '#ff9ad8', '#582080', '#ffffff', 'star', '#a080b0', 'star'),
  time: E(['#04182c', '#083c64', '#0c6ca4', '#1ca4d8', '#68dcf4', '#c4fbff', '#ffffff'], '#8cf0ff', '#1468a8', '#ffffff', 'rune', '#90b8c8', 'spark'),
  light: E(['#605038', '#a89068', '#dcc898', '#f8ecc8', '#fffaea', '#ffffff', '#ffffff'], '#ffffff', '#e0c890', '#ffffff', 'rune', '#e8dcc0', 'star'),
  rainbow: E(['#c03060', '#f07030', '#f8d040', '#60d060', '#40b0f0', '#a070f0', '#ffffff'], '#ffffff', '#c86ad0', '#fff8c0', 'star', '#f0e0f0', 'star'),
  lava: E(['#380a10', '#6e1210', '#ac2410', '#e8501a', '#ff8c2a', '#ffd25a', '#fff0b0'], '#ffb03c', '#b8260c', '#fff0a0', 'crack', '#8a5a48', 'fire'),
  blood: E('blood', '#ff7a70', '#98182c', '#ffe0d8', 'scale', '#8a5050', 'ember'),
  neon: E('cyber', '#7cfff0', '#0c7088', '#ffffff', 'hex', '#90c0c0', 'spark'),
};
const cache = new Map<string, [string, El] | null>();
/** A look taken apart, or null for one of the scene's own. */
export function split(look: string): [string, El, string] | null { let q = cache.get(look); if (q === undefined) { const i = look.indexOf('.'), j = look.indexOf(':'); q = i < 0 ? null : [look.slice(0, j >= 0 && j < i ? j : i), EL[look.slice(i + 1)] ?? EL.normal!]; cache.set(look, q); } return q ? [q[0], q[1], look.slice(look.indexOf('.') + 1)] : null; }

// ---- the ground's pattern
const nz = (S: Scene, x: number, y: number) => S.nz(x, y), ck = (S: Scene, x: number, y: number) => S.ck(x, y);
export function texOf(S: Scene, t: Tex, x: number, y: number): number {
  const T = S.t;
  switch (t) {
    case 'crack': return ck(S, x * 1.4, y * 1.4) < 1.6 ? 1 : 0;
    case 'water': return Math.abs(nz(S, x * 1.5 + T * 14, y * 1.5) - nz(S, x * 1.5 - T * 11 + 40, y * 1.5 + 50)) < 0.035 ? 1 : 0;
    case 'ice': return ck(S, x * 2 + 30, y * 2) < 1.2 ? 1 : 0;
    case 'psy': return ((x + y * 0.6 + T * 26) & 7) < 1 ? 1 : 0;
    case 'leaf': { const u = ((x + y) % 14 + 14) % 14, v = ((x - y + 1400) % 18); return (Math.abs(v - 9) < 0.8 && u > 3) || (Math.abs(Math.abs(v - 9) - (u - 4) * 0.7) < 0.7 && u > 4 && u < 9) ? 1 : 0; }
    case 'volt': { const u = (y + T * 50) % 12, k = Math.abs(((u + 12) % 12) - 6); return Math.abs((((x + k * 1.2) % 22) + 22) % 22 - 8) < 0.9 ? 1 : 0; }
    case 'wind': { const w = y + Math.sin(x * 0.07 + T * 5) * 4; return ((w % 9) + 9) % 9 < 1 && nz(S, x * 1.2 - T * 60, y) > 0.46 ? 1 : 0; }
    case 'rune': { const u = ((x % 16) + 16) % 16, v = ((y % 16) + 16) % 16, d = Math.hypot(u - 8, v - 8); return Math.abs(d - 5) < 0.6 || (Math.abs(u - 8) < 0.6 && d < 5 && Math.floor(T * 4) % 2 === 0) || (Math.abs(v - 8) < 0.6 && d < 5) ? 1 : 0; }
    case 'hex': { const h = ((y / 9) | 0) & 1, u = (((x + h * 5) % 10) + 10) % 10, v = ((y % 9) + 9) % 9; return u < 1 || v < 1 ? 1 : 0; }
    case 'bubble': { const u = ((x % 13) + 13) % 13 - 6, v = (((y + T * 12) % 13) + 13) % 13 - 6, d = Math.hypot(u, v); return Math.abs(d - 3.4) < 0.7 ? 1 : 0; }
    case 'star': { const u = Math.abs((((x + ((y / 15) | 0) * 7) % 15) + 15) % 15 - 7), v = Math.abs(((y % 15) + 15) % 15 - 7); return (u < 0.8 && v < 3) || (v < 0.8 && u < 3) ? 1 : 0; }
    case 'scale': { const h = ((y / 6) | 0) & 1, u = (((x + h * 5) % 10) + 10) % 10 - 5, v = ((y % 6) + 6) % 6; return Math.abs(Math.hypot(u, v) - 5) < 0.75 ? 1 : 0; }
  }
}

// ---- small things that fly off
export function bits(S: Scene, e: El, x: number, y: number, n: number, v: number, up = 0.35) {
  const r = S.r; if (S.low) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) {
    const a = r.next() * TAU, s = v * r.range(0.35, 1), vx = Math.cos(a) * s, vy = Math.sin(a) * s * 0.75 - v * up, c = at(e.ramp, r.range(0.45, 1));
    switch (e.bit) {
      case 'fire': if (i % 2) S.parts.spawn(P.FIRE, x, y, vx * 0.55, vy * 0.5, r.range(0.3, 0.6), 0, r.range(2.6, 4.6), 0, i % 4 === 1 ? PF.SMOKES! : 0); else S.parts.spawn(P.SPARK, x, y, vx, vy, 0.5, c, 1); break;
      case 'ember': S.parts.spawn(i % 2 ? P.EMBER : P.SPARK, x, y, vx, vy, r.range(0.4, 0.9), c, 1); break;
      case 'smoke': if (i % 2) S.dust.spawn(P.DUST, x, y, vx * 0.5, vy * 0.4, r.range(0.4, 0.8), e.css[2] ?? '#432468', r.range(2.4, 4.6)); else S.parts.spawn(P.MOTE, x, y, vx, vy, r.range(0.35, 0.7), c, 1); break;
      case 'stone': if (i % 2) S.dust.spawn(P.DUST, x, y, vx * 0.5, vy * 0.4, r.range(0.4, 0.8), e.dust, r.range(2.4, 4.4)); else S.parts.spawn(P.GRIT, x, y, vx, vy - 40, r.range(0.5, 0.9), c, r.range(1, 2)); break;
      case 'leaf': case 'petal': case 'snow': S.parts.spawn(P.FLAKE, x, y, vx * 0.8, vy * 0.8, r.range(0.6, 1.1), c, r.range(1, 2)); break;
      case 'star': S.parts.spawn(i % 3 ? P.MOTE : P.STAR, x, y, vx, vy, r.range(0.4, 0.8), c, 1); break;
      default: S.parts.spawn(P.SPARK, x, y, vx, vy, r.range(0.35, 0.65), c, 1);
    }
  }
}
const glow = (S: Scene, e: El, x: number, y: number, r: number, k = 0.8, life = 0.35) => S.lights.add(x, y, r, at(e.ramp, 0.62), k, life);
const spikeRamp = (e: El) => e.css;

/** An attack lands. */
export function liveLook(S: Scene, h: Haz, st: string, e: El) {
  const r = S.r, x = h.x, y = h.y, a = angleOf(h);
  switch (st) {
    case 'spike': S.spikes.push({ x: x + r.range(-2, 2), y: y + 3, h: r.range(1.5, 2.1) * h.r! + 8, w: Math.min(18, h.r! * 0.95), lean: r.range(-5, 5), t: 0, life: 0.8, ramp: spikeRamp(e) }, { x: x - h.r! * 0.5, y: y + 5, h: h.r! + 2, w: h.r! * 0.55, lean: -4, t: -0.03, life: 0.7, ramp: spikeRamp(e) }, { x: x + h.r! * 0.55, y: y + 4, h: h.r! * 0.9, w: h.r! * 0.5, lean: 4, t: -0.05, life: 0.7, ramp: spikeRamp(e) }); bits(S, e, x, y - 4, 6, 90); S.glows.add(x, y, h.r! * 1.7, e.edge, 0.5, 0.4); S.quake(2.2); break;
    case 'blast': {
      if (e.bit === 'fire') S.fx('smallExplosion', x, y + 6, { size: Math.min(1.7, h.r! / 30) }); else { S.marks.push({ k: 'wave', x, y, r: h.r! * 1.25, t: 0, life: 0.45, c: e.edge }, { k: 'wave', x, y, r: h.r! * 0.8, t: -0.06, life: 0.4, c: WHITE }); bits(S, e, x, y - 4, 20, h.r! * 3.6, 0.5); }
      bits(S, e, x, y - 6, 10, h.r! * 2.6, 0.9); glow(S, e, x, y - 6, h.r! * 2.6, 0.95, 0.4); S.quake(4); if (e.bit === 'fire' || e.bit === 'stone' || e.bit === 'spark') S.marks.push({ k: 'scorch', x, y, r: h.r! * 0.9, t: 0, life: 3, c: 0 }); break;
    }
    case 'fall': bits(S, e, x, y - 3, 14, 130, 0.5); glow(S, e, x, y - 4, h.r! * 2.4, 0.9, 0.35); S.marks.push({ k: 'wave', x, y, r: h.r! * 1.35, t: 0, life: 0.3, c: e.edge }); S.quake(2.8); break;
    case 'bolt': S.quake(3.5); S.flash = Math.max(S.flash, 0.1); S.flashC = '#ffffff'; glow(S, e, x, y - 10, 100, 0.95, 0.25); bits(S, e, x, y - 2, 12, 140); S.marks.push({ k: 'wave', x, y, r: h.r! + 8, t: 0, life: 0.35, c: e.edge }, { k: 'scorch', x, y, r: h.r! * 0.8, t: 0, life: 1.6, c: 0 }); break;
    case 'pillar': S.quake(2.5); glow(S, e, x, y - 10, h.r! * 3, 0.8, 0.5); bits(S, e, x, y, 12, 90, 1.1); break;
    case 'bloom': S.marks.push({ k: 'wave', x, y, r: h.r! * 1.15, t: 0, life: 0.5, c: e.edge }); for (let i = 0; i < 22; i++) { const q = (i / 22) * TAU, v = h.r! * 2.4; S.parts.spawn(P.FLAKE, x + Math.cos(q) * 5, y + Math.sin(q) * 4, Math.cos(q) * v, Math.sin(q) * v * 0.8, r.range(0.4, 0.8), at(e.ramp, r.range(0.5, 1)), 2); } glow(S, e, x, y, h.r! * 2, 0.7, 0.45); S.quake(1.8); break;
    case 'slam': S.quake(7); S.stop = Math.max(S.stop, 0.035); if (h.k === 'cone') { for (let i = 0; i < 24; i++) { const q = a + r.range(-1, 1) * h.half!, d = r.range(16, h.r!); bits(S, e, x + Math.cos(q) * d, y + Math.sin(q) * d, 1, 90); S.dust.spawn(P.DUST, x + Math.cos(q) * d, y + Math.sin(q) * d, Math.cos(q) * 60, Math.sin(q) * 50, r.range(0.4, 0.8), e.dust, r.range(2.4, 4.6)); } S.marks.push({ k: 'crack', x: x + Math.cos(a) * h.r! * 0.55, y: y + Math.sin(a) * h.r! * 0.55, r: h.r! * 0.45, t: 0, life: 2, c: 0 }); } else { S.puff(x, y, 18, 100, e.dust); bits(S, e, x, y - 4, 14, 130, 0.7); S.marks.push({ k: 'crack', x, y, r: h.r!, t: 0, life: 2.4, c: 0 }, { k: 'wave', x, y, r: h.r! * 1.3, t: 0, life: 0.35, c: e.edge }); glow(S, e, x, y, h.r! * 2, 0.6, 0.3); } break;
    case 'wave': S.quake(4); S.puff(x, y, 8, 70, e.dust); glow(S, e, x, y, 60, 0.6, 0.4); break;
    case 'cut': S.quake(1.6); glow(S, e, x + Math.cos(h.a!) * 20, y + Math.sin(h.a!) * 20, 46, 0.7, 0.25); break;
    case 'claw': S.quake(3); { for (let i = 0; i < 12; i++) { const q = a + r.range(-1, 1) * h.half!, d = r.range(20, h.r!); S.parts.spawn(P.SPARK, x + Math.cos(q) * d, y + Math.sin(q) * d - 6, Math.cos(q + 1.4) * 90, Math.sin(q + 1.4) * 70, 0.35, at(e.ramp, r.range(0.5, 1)), 1); } } break;
    case 'breath': S.quake(2); break;
    case 'slash': S.quake(2.2); glow(S, e, x + Math.cos(a) * h.len! * 0.5, y + Math.sin(a) * h.len! * 0.5, 80, 0.5, 0.25); break;
    case 'beam': S.quake(4); break;
    case 'lane': S.quake(2.4); break;
    case 'lance': S.quake(2); glow(S, e, x + Math.cos(a) * 120, y + Math.sin(a) * 120, 80, 0.6, 0.3); break;
    case 'tide': S.quake(3); break;
    case 'field': {
      S.quake(9); S.flash = 0.28; S.flashC = e.css[4] ?? '#fff'; const d = S.f.def, s = S.f.shrink, solid = e.bit === 'stone' || e.bit === 'snow' || e.tex === 'hex';
      for (let gy = -d.ry; gy < d.ry; gy += solid ? 22 : 30) for (let gx = -d.rx; gx < d.rx; gx += solid ? 26 : 34) { const px = gx + r.range(-8, 8), py = gy + r.range(-7, 7); if (Math.hypot(px / (d.rx - s), py / (d.ry - s * 0.8)) > 0.97 || h.safe!.some(q => Math.hypot(px - q.x, py - q.y) < q.r + 6)) continue; if (solid) S.spikes.push({ x: px, y: py + 4, h: r.range(26, 44), w: r.range(12, 17), lean: r.range(-6, 6), t: -r.range(0, 0.1), life: 0.95, ramp: spikeRamp(e) }); else { bits(S, e, px, py, 3, 90, 1.2); if (r.chance(0.35)) S.lights.add(px, py - 8, 44, at(e.ramp, 0.6), 0.6, r.range(0.25, 0.5)); } }
      break;
    }
  }
}
export function endLook(S: Scene, h: Haz, st: string, e: El) { if (h.k === 'shot' && (h.hit.size || st === 'orb')) bits(S, e, h.x, h.y - 6, h.hit.size ? 8 : 3, 80); }

/** What goes on giving off things while it lasts (and before, for what falls or gathers). */
export function runLook(S: Scene, h: Haz, st: string, e: El, go: (rate: number) => boolean) {
  const r = S.r, a = angleOf(h), c = (lo = 0.5) => at(e.ramp, r.range(lo, 1));
  const kind = e.bit === 'fire' || e.bit === 'ember' ? P.EMBER : e.bit === 'leaf' || e.bit === 'petal' || e.bit === 'snow' ? P.FLAKE : P.MOTE;
  if (!lit(h)) {
    if ((st === 'pillar' || st === 'blast' || st === 'bolt') && go(12)) { const q = r.next() * TAU, d = r.range(0.4, 1) * h.r!; S.parts.spawn(P.MOTE, h.x + Math.cos(q) * d, h.y + Math.sin(q) * d, -Math.cos(q) * d, -Math.sin(q) * d - 16, 0.5, c(), 1); }
    if ((st === 'beam' || st === 'breath') && go(26)) { const q = r.next() * TAU, d = r.range(20, 44); S.parts.spawn(P.MOTE, h.x + Math.cos(q) * d, h.y - 14 + Math.sin(q) * d * 0.8, -Math.cos(q) * d * 1.7, -Math.sin(q) * d * 1.4, 0.5, c(), 1); }
    if (st === 'field' && go(50)) { const x = r.range(-S.f.def.rx, S.f.def.rx) * 0.85, y = r.range(-S.f.def.ry, S.f.def.ry) * 0.85; if (!h.safe!.some(q => Math.hypot(x - q.x, y - q.y) < q.r)) S.parts.spawn(kind, x, y, 0, -30, 0.8, c(), 1); }
    return;
  }
  switch (st) {
    case 'wave': { const R0 = radiusOf(h); for (let i = 0; i < 2; i++) if (go(50)) { const q = r.next() * TAU; if (h.gaps?.some(g => Math.abs(wrap(q - g.p)) < g.w)) break; const x = h.x + Math.cos(q) * R0, y = h.y + Math.sin(q) * R0; if (e.bit === 'stone') S.dust.spawn(P.DUST, x, y, Math.cos(q) * 20, -8, 0.45, e.dust, 3); S.parts.spawn(kind, x, y - 3, Math.cos(q) * 30, -r.range(20, 70), 0.45, c(), 1); } break; }
    case 'trail': for (let i = 0; i < 3; i++) if (go(50)) { const d = r.range(0, h.len!), w = r.range(-0.4, 0.4) * h.w!; const x = h.x + Math.cos(a) * d - Math.sin(a) * w, y = h.y + Math.sin(a) * d + Math.cos(a) * w; if (e.bit === 'fire') S.parts.spawn(P.FIRE, x, y, 0, -30, r.range(0.25, 0.45), 0, r.range(3, 5)); else S.parts.spawn(kind, x, y, 0, -r.range(20, 60), 0.5, c(), 1); } break;
    case 'pool': if (go(4)) S.parts.spawn(kind, h.x + r.range(-0.6, 0.6) * h.r!, h.y + r.range(-0.5, 0.5) * h.r!, 0, -26, 0.8, c(), 1); break;
    case 'zone': if (go(10)) { const q = r.next() * TAU; S.parts.spawn(kind, h.x + Math.cos(q) * h.r!, h.y + Math.sin(q) * h.r!, 0, -22, 0.7, c(), 1); } break;
    case 'vortex': if (go(26)) { const q = r.next() * TAU, d = h.pullR ?? h.r!; S.parts.spawn(P.STREAK, h.x + Math.cos(q) * d, h.y + Math.sin(q) * d, -Math.cos(q - 0.7) * d * 1.3, -Math.sin(q - 0.7) * d * 1.3, 0.55, c(), 1); } break;
    case 'pillar': for (let i = 0; i < 2; i++) if (go(40)) S.parts.spawn(e.bit === 'fire' ? P.FIRE : kind, h.x + r.range(-0.7, 0.7) * h.r!, h.y + r.range(-4, 4), 0, -r.range(90, 200), r.range(0.3, 0.6), e.bit === 'fire' ? 0 : c(), e.bit === 'fire' ? 4 : 1); break;
    case 'beam': for (let i = 0; i < 3; i++) if (go(60)) { const d = r.range(16, Math.min(h.len!, 340)), s = r.range(-1, 1) * h.w! * 0.6; S.parts.spawn(kind === P.EMBER ? P.EMBER : P.SPARK, h.x + Math.cos(a) * d - Math.sin(a) * s, h.y + Math.sin(a) * d + Math.cos(a) * s, Math.cos(a) * 90 - Math.sin(a) * s * 4, Math.sin(a) * 90 + Math.cos(a) * s * 4 - 30, 0.42, c(), 1); } break;
    case 'breath': for (let i = 0; i < 5; i++) if (go(60)) { const q = a + r.range(-0.9, 0.9) * h.half!, v = h.r! * r.range(1.6, 2.6); if (e.bit === 'fire') S.parts.spawn(P.FIRE, h.x + Math.cos(q) * 14, h.y - 10 + Math.sin(q) * 12, Math.cos(q) * v, Math.sin(q) * v, r.range(0.3, 0.5), 0, r.range(3, 6)); else if (e.bit === 'smoke') S.dust.spawn(P.DUST, h.x + Math.cos(q) * 14, h.y - 8 + Math.sin(q) * 12, Math.cos(q) * v, Math.sin(q) * v, r.range(0.3, 0.55), e.css[3] ?? '#666', r.range(3, 6)); else S.parts.spawn(kind === P.FLAKE ? P.FLAKE : P.MOTE, h.x + Math.cos(q) * 14, h.y - 10 + Math.sin(q) * 12, Math.cos(q) * v, Math.sin(q) * v, r.range(0.3, 0.5), c(), kind === P.FLAKE ? 2 : 1); } break;
    case 'lane': if (go(40)) { const d = r.range(0, h.len!), s = r.range(-0.5, 0.5) * h.w!; S.parts.spawn(kind, h.x + Math.cos(a) * d - Math.sin(a) * s, h.y + Math.sin(a) * d + Math.cos(a) * s, 0, -r.range(60, 120), 0.5, c(), 1); } break;
    case 'tide': for (let i = 0; i < 2; i++) if (go(60)) { const v = r.range(-260, 260), u = wallAt(h) + h.w! / 2; if (h.gaps!.some(g => Math.abs(v - g.p) < g.w)) break; S.parts.spawn(kind === P.MOTE ? P.SPARK : kind, Math.cos(a) * u - Math.sin(a) * v, Math.sin(a) * u + Math.cos(a) * v - 10, Math.cos(a) * 70, Math.sin(a) * 70 - r.range(20, 90), 0.5, c(), 1); } break;
    case 'body': if (go(40)) bits(S, e, h.x, h.y - 6, 2, 60); break;
    default: if (h.k === 'shot' && go(st === 'flame' ? 34 : 9)) { if (st === 'flame' && e.bit === 'fire') S.parts.spawn(P.FIRE, h.x, h.y - 6, -h.vx! * 0.15, -h.vy! * 0.15, 0.3, 0, h.r! * 0.5); else S.parts.spawn(kind, h.x + r.range(-2, 2), h.y - 6 + r.range(-2, 2), -h.vx! * 0.12, -h.vy! * 0.12, 0.35, c(), 1); }
  }
}

/** What lies on the ground while it lasts. */
export function groundLook(S: Scene, h: Haz, p: Painter, st: string, e: El) {
  const C = e.ramp, a = angleOf(h), T = S.t;
  switch (st) {
    case 'wave': {
      const r = radiusOf(h), w = h.w!; if (r < 3) break;
      S.each(h.x - r - w, h.y - r - w, h.x + r + w, h.y + r + w, (x, y, i) => {
        const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy), v = (d - r) / (w / 2); if (Math.abs(v) > 1.3) return; const q = Math.atan2(dy, dx);
        if (h.gaps) for (const g of h.gaps) { const m = Math.abs(wrap(q - g.p)) - g.w; if (m < 0) { if (m > -2.2 / d) S.over(i, hex('#b8ffd8'), 0.9); return; } }
        const n = nz(S, x * 2 + T * 20, y * 2), k = Math.abs(v + (n - 0.5) * 0.8); if (k > 1.05) return; S.over(i, k < 0.22 ? WHITE : at(C, clamp(1.02 - k * 0.62)), k < 0.7 ? 0.95 : 0.55);
      });
      if (!S.low) p.glowRing(h.x, h.y, r, 15, at(C, 0.6), 0.36); break;
    }
    case 'pool': {
      const u = h.t - h.tell, g = Math.min(1, u * 4) * Math.min(1, (h.tell + h.live - h.t) * 1.5), r = h.r! * g; if (g <= 0) break; const flow = e.bit === 'fire' || e.tex === 'bubble' || e.bit === 'drop';
      S.each(h.x - r - 4, h.y - r - 4, h.x + r + 4, h.y + r + 4, (x, y, i) => { const d = Math.hypot(x - h.x, y - h.y) + (nz(S, x * 3 + h.id * 13, y * 3) - 0.5) * 8; if (d > r) return; if (d > r - 1.5) { S.over(i, e.edge, 0.85); return; } const n = flow ? nz(S, x * 1.6 + T * 9, y * 1.6 + T * 5) : nz(S, x * 2, y * 2), v = n * 0.7 + (1 - d / Math.max(1, h.r!)) * 0.25; S.over(i, texOf(S, e.tex, x, y) ? e.hot : at(C, clamp(v + 0.1)), flow ? 0.9 : 0.6); });
      if (e.bit === 'fire' || e.bit === 'spark') p.glow(h.x, h.y, r * 1.5, at(C, 0.6), 0.32 * g); break;
    }
    case 'zone': { const r = h.r!, pulse = 0.32 + 0.08 * Math.sin(T * 6); S.each(h.x - r, h.y - r, h.x + r, h.y + r, (x, y, i) => { const d = Math.hypot(x - h.x, y - h.y); if (d > r) return; if (d > r - 1.4) S.over(i, e.hot, 0.85); else if (texOf(S, e.tex, x, y)) S.over(i, e.edge, 0.55); else S.over(i, e.fill, pulse); }); p.glow(h.x, h.y, r * 1.2, at(C, 0.55), 0.25); break; }
    case 'vortex': {
      const on = lit(h), k = on ? Math.min(1, (h.tell + h.live - h.t) * 1.5) : clamp(h.t / h.tell) * 0.45, r = h.pullR ?? h.r! * 3, sg = (h.pull ?? 1) < 0 ? -1 : 1;
      S.each(h.x - r, h.y - r, h.x + r, h.y + r, (x, y, i) => { const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy) / r; if (d > 1) return; const arm = (Math.atan2(dy, dx) * 3 / TAU + Math.log(d + 0.06) * 1.9 * sg + T * 1.5) % 1, v = (arm + 1) % 1, core = d * r < h.r!, f = k * (1 - d) * 1.15; if (core) S.over(i, v < 0.3 ? at(C, 0.95) : v < 0.55 ? at(C, 0.6) : at(C, 0.12), k * 0.95); else if (v < 0.14) S.over(i, at(C, 0.9), Math.min(0.9, f * 1.1)); else if (v < 0.42) S.over(i, at(C, 0.5), Math.min(0.7, f * 0.75)); });
      if (on) { p.ring(h.x, h.y, h.r! + 1, 1.3, e.hot, 0.8 * k); p.glow(h.x, h.y, r * 0.8, at(C, 0.6), 0.25 * k); } break;
    }
    case 'trail': case 'lane': {
      const c = Math.cos(a), s = Math.sin(a), L = h.len!, w = h.w! / 2, long = st === 'trail', k = long ? Math.min(1, (h.t - h.tell) * 6) * Math.min(1, (h.tell + h.live - h.t) * 2.5) : 1 - ((h.t - h.tell) / h.live) * 0.5;
      S.each(Math.min(h.x, h.x + c * L) - w * Math.abs(s) - 2, Math.min(h.y, h.y + s * L) - w * Math.abs(c) - 2, Math.max(h.x, h.x + c * L) + w * Math.abs(s) + 2, Math.max(h.y, h.y + s * L) + w * Math.abs(c) + 2, (x, y, i) => { const dx = x - h.x, dy = y - h.y, u = dx * c + dy * s; if (u < -2 || u > L + 2) return; const n = nz(S, x * 2 - c * T * 90, y * 2 - s * T * 90), v = Math.abs(-dx * s + dy * c) / w + (n - 0.5) * 0.35; if (v > 1) return; S.over(i, v < 0.3 ? at(C, 0.98) : at(C, clamp(1 - v * 0.62)), k * (v < 0.7 ? 0.9 : 0.6)); });
      if (!S.low) p.glowLine(h.x, h.y, h.x + c * L, h.y + s * L, w * 2, at(C, 0.6), 0.35 * k); break;
    }
    case 'tide': {
      const c = Math.cos(a), s = Math.sin(a), mid = wallAt(h), half = h.w! / 2;
      S.each(-320, -240, 320, 240, (x, y, i) => { const u = x * c + y * s - mid; if (u > half || u < -half * 2.4) return; const v = -x * s + y * c; if (h.gaps!.some(g => Math.abs(v - g.p) < g.w)) return; const n = nz(S, v * 2 + T * 30, u * 3); if (u < -half) { S.over(i, at(C, 0.8), n > 0.55 ? 0.4 * (1 + (u + half) / (half * 1.4)) : 0); return; } const q = (u + half) / (half * 2); S.over(i, q > 0.88 ? WHITE : at(C, clamp(0.35 + q * 0.5 + (n - 0.5) * 0.4)), 0.92); }); break;
    }
    case 'breath': case 'zonecone': { const r = h.r!, k = Math.min(1, (h.t - h.tell) * 8); S.each(h.x - r, h.y - r, h.x + r, h.y + r, (x, y, i) => { const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy); if (d > r * k || d < 8) return; const da = Math.abs(wrap(Math.atan2(dy, dx) - a)); if (da > h.half!) return; const n = nz(S, x * 2 - Math.cos(a) * T * 150, y * 2 - Math.sin(a) * T * 150); S.over(i, at(C, clamp(1 - d / r * 0.5 + (n - 0.5) * 0.7 - (da / h.half!) * 0.15)), (0.75 - 0.4 * (d / r)) * (n > 0.36 ? 1 : 0.55)); }); if (!S.low) p.glow(h.x + Math.cos(a) * r * 0.4, h.y + Math.sin(a) * r * 0.4, r * 0.7, at(C, 0.6), 0.4); break; }
  }
}

const SHAPE: Record<string, number[][]> = { // small pictures, pointing right: outlines in the shot's own size
  shard: [[1.8, 0], [0, 0.8], [-1.3, 0], [0, -0.8]], needle: [[2.6, 0], [0, 0.38], [-2, 0], [0, -0.38]], blade: [[1.6, 0], [0.2, 0.9], [-1.2, 1.3], [-0.4, 0], [-1.2, -1.3], [0.2, -0.9]], leaf: [[1.7, 0], [0.5, 0.75], [-0.9, 0.55], [-1.6, 0], [-0.9, -0.55], [0.5, -0.75]], feather: [[2.1, 0.1], [0.7, 0.55], [-1.4, 0.6], [-2, 0], [-1.2, -0.35], [0.7, -0.4]], heart: [[1.3, 0], [0.2, 1.15], [-0.7, 1.1], [-1, 0.45], [-0.6, 0], [-1, -0.45], [-0.7, -1.1], [0.2, -1.15]],
};
/** One flying thing, drawn over everybody. */
export function shotLook(S: Scene, h: Haz, p: Painter, st: string, e: El) {
  const k = lit(h) ? Math.min(1, (h.t - h.tell) * 9 + 0.4) : clamp(h.t / Math.max(h.tell, 0.01)), r = h.r! * k, y = h.y - 7, x = h.x, C = e.ramp; if (r < 0.8) return;
  shapeAt(S, p, fxOf(h.look)[0] || st, x, y, r, Math.atan2(h.vy!, h.vx!), e, S.t + h.id * 0.37, h.id);
  p.glow(x, y, r * 2.4, at(C, 0.6), 0.4); if (!S.low) S.each(x - r, h.y - r * 0.5, x + r, h.y + r * 0.5, (xx, yy, i) => { if (Math.hypot(xx - x, (yy - h.y) * 2) < r) S.over(i, 0xff000000, 0.28); });
}
const SPIN: Record<string, number> = { star: 9, blade: 9, rock: 9, shuriken: 15, bone: 11, prism: 4, tri: 5, lotus: 2.5, flake: 3, glyph: 3, clod: 6 };
/** A small picture of a flying thing's kind at (x, y), `r` big, heading `q0`: what flies in a fight, and what a move scatters about (ui/components/maze/acts.ts). */
export function shapeAt(S: Scene, p: Painter, st: string, x: number, y: number, r: number, q0: number, e: El, T: number, id = 0, al = 1) {
  const C = e.ramp, q = q0 + (SPIN[st] ?? 0) * T, c = Math.cos(q), s = Math.sin(q), c0 = Math.cos(q0), s0 = Math.sin(q0), pt = (u: number, v: number, m = 1): [number, number] => [x + (c * u - s * v) * r * m, y + (s * u + c * v) * r * m];
  const poly = (l: number[][], lo = 0.22, mid = 0.62, hi = 0.86) => { p.poly(l.map(o => pt(o[0]!, o[1]!, 1.18)), at(C, lo), al); p.poly(l.map(o => pt(o[0]!, o[1]!, 0.88)), at(C, mid), al); p.poly(l.map(o => pt(o[0]! * 0.8, Math.min(0, o[1]!) * 0.7, 0.88)), at(C, hi), al); };
  switch (st) {
    case 'shard': case 'needle': case 'blade': case 'leaf': case 'feather': case 'heart': poly(SHAPE[st]!); if (st === 'leaf' || st === 'feather') p.line(...pt(-1.4, 0, 0.9), ...pt(1.2, 0, 0.9), at(C, 0.98), al); else p.line(...pt(-0.5, 0, 0.9), ...pt(1.2, 0, 0.9), WHITE, al); break;
    case 'star': { const l: number[][] = []; for (let i = 0; i < 10; i++) { const u = (i / 10) * TAU, d = i % 2 ? 0.62 : 1.4; l.push([Math.cos(u) * d, Math.sin(u) * d]); } p.poly(l.map(o => pt(o[0]!, o[1]!, 1.15)), at(C, 0.4), al); p.poly(l.map(o => pt(o[0]!, o[1]!, 0.85)), at(C, 0.9), al); p.circle(x, y, r * 0.35, WHITE, al); break; }
    case 'rock': { const l = [[1, 0.1], [0.5, 0.9], [-0.4, 1], [-1.05, 0.3], [-0.8, -0.7], [0.1, -1.05], [0.9, -0.6]]; p.poly(l.map(o => pt(o[0]!, o[1]!, 1.2)), at(C, 0.12), al); p.poly(l.map(o => pt(o[0]!, o[1]!, 1)), at(C, 0.5), al); p.poly([[x - r * 0.7, y - r * 0.1], [x - r * 0.1, y - r * 0.8], [x + r * 0.5, y - r * 0.45], [x, y + r * 0.1]], at(C, 0.78), al); break; }
    case 'bubble': p.ring(x, y, r + Math.sin(T * 7) * 0.5, 1.2, at(C, 0.85), 0.95 * al); p.circle(x, y, r - 1.2, at(C, 0.55), 0.35 * al); p.dot(x - r * 0.4, y - r * 0.45, WHITE, al); p.dot(x - r * 0.4 + 1, y - r * 0.45, WHITE, al); break;
    case 'disc': p.ring(x, y, r, 1.6, at(C, 0.9), al); p.ring(x, y, r * 0.55, 1.2, at(C, 0.65), 0.9 * al); { const u = T * 10; for (let i = 0; i < 3; i++) p.line(x + Math.cos(u + i * 2.1) * r * 0.5, y + Math.sin(u + i * 2.1) * r * 0.5, x + Math.cos(u + i * 2.1) * r, y + Math.sin(u + i * 2.1) * r, WHITE, al); } break;
    case 'note': { const b = Math.sin(T * 8) * 1.5; p.ellipse(x - 2, y + r * 0.7 + b, r * 0.62, r * 0.45, at(C, 0.85), al); p.line(x - 2 + r * 0.6, y + r * 0.6 + b, x - 2 + r * 0.6, y - r + b, at(C, 0.95), al); p.line(x - 1 + r * 0.6, y - r + b, x + 1 + r * 0.95, y - r * 0.4 + b, at(C, 0.95), al); break; }
    case 'spark': { const g = new Rng(id * 31 + Math.floor(S.t * 22)), l: [number, number][] = []; for (let i = 0; i <= 5; i++) l.push([x - c0 * r * (i - 1.2) * 0.9 + g.range(-r, r) * 0.55, y - s0 * r * (i - 1.2) * 0.9 + g.range(-r, r) * 0.55]); p.polyline(l.map(o => [o[0] + 1, o[1]]), at(C, 0.65), al); p.polyline(l, WHITE, al); p.circle(x, y, r * 0.55, at(C, 0.92), al); break; }
    case 'flame': p.circle(x, y, r + 0.8, (d: number) => (d < 0.4 ? WHITE : d < 0.72 ? at(C, 0.85) : at(C, 0.6)), al); { const u = q0 + PI; p.poly([[x + Math.cos(u + 1.3) * r, y + Math.sin(u + 1.3) * r], [x + Math.cos(u) * r * (2.4 + Math.sin(T * 24) * 0.4), y + Math.sin(u) * r * 2.4], [x + Math.cos(u - 1.3) * r, y + Math.sin(u - 1.3) * r]], at(C, 0.62), 0.9 * al); } break;
    case 'dorb': p.circle(x, y, r + 1, (d: number) => (d > 0.82 ? at(C, 0.86) : d > 0.55 ? at(C, 0.45) : at(C, 0.08)), al); p.px(x - 2, y - 3, WHITE); break;
    // ---- the moves' own
    case 'shuriken': { // four hooked blades round a hub, spinning fast
      for (const m of [1.18, 0.9]) for (let i = 0; i < 4; i++) { const b = q + i * (PI / 2), o = (d: number, w: number): [number, number] => [x + Math.cos(b + w) * r * d * m, y + Math.sin(b + w) * r * d * m]; p.poly([o(1.9, 0), o(0.95, 0.62), o(0.42, PI / 4), o(0.5, -0.3)], at(C, m > 1 ? 0.18 : i % 2 ? 0.7 : 0.86), al); }
      for (let i = 0; i < 4; i++) { const b = q + i * (PI / 2); p.line(x + Math.cos(b) * r * 0.5, y + Math.sin(b) * r * 0.5, x + Math.cos(b) * r * 1.6, y + Math.sin(b) * r * 1.6, WHITE, al); }
      p.circle(x, y, r * 0.5, at(C, 0.2), al); p.ring(x, y, r * 0.42, 1.1, at(C, 0.9), al); p.px(x, y, WHITE); break;
    }
    case 'crescent': { const cx = x - c0 * r * 1.1, cy = y - s0 * r * 1.1; p.arc(cx, cy, r * 2.3, (u: number) => r * 1.15 * Math.sin(u * PI) ** 0.8, q0 - 1, q0 + 1, (_u: number, v: number) => (v > 0.7 ? WHITE : v > 0.35 ? at(C, 0.84) : at(C, 0.5)), (_u: number, v: number) => (0.3 + v * 0.7) * al); break; }
    case 'pulse': { for (let i = 0; i < 3; i++) { const f = (T * 1.9 + i / 3) % 1; p.ring(x, y, r * (0.5 + f * 1.25), 1.4, at(C, 0.9 - f * 0.3), (1 - f) * al); } p.circle(x, y, r * 0.42, WHITE, al); break; }
    case 'wave': { const cx = x - c0 * r * 1.6, cy = y - s0 * r * 1.6; for (let i = 0; i < 3; i++) p.arc(cx, cy, r * (1.3 + i * 0.75), 1.7, q0 - 0.62 + i * 0.08, q0 + 0.62 - i * 0.08, i === 2 ? WHITE : at(C, 0.6 + i * 0.14), (0.5 + i * 0.25) * al); break; }
    case 'drop': { const u = q0 + PI; p.poly([[x + Math.cos(u + 1.25) * r * 1.05, y + Math.sin(u + 1.25) * r * 1.05], [x + Math.cos(u) * r * 2.5, y + Math.sin(u) * r * 2.5], [x + Math.cos(u - 1.25) * r * 1.05, y + Math.sin(u - 1.25) * r * 1.05]], at(C, 0.5), al); p.circle(x, y, r + 0.6, at(C, 0.3), al); p.circle(x, y, r - 0.4, (d: number) => (d > 0.72 ? at(C, 0.62) : at(C, 0.8)), al); p.dot(x - r * 0.35, y - r * 0.4, WHITE, al); p.dot(x - r * 0.35 + 1, y - r * 0.4, WHITE, al); break; }
    case 'spray': { const g = new Rng(id * 17 + 5); for (let i = 0; i < 6; i++) { const u = g.range(-1.5, 1.2), v = g.range(-1, 1), w = Math.sin(T * 9 + i) * 0.15, rr = r * g.range(0.28, 0.5), px = x + (c0 * u - s0 * (v + w)) * r, py = y + (s0 * u + c0 * (v + w)) * r; p.circle(px, py, rr + 0.6, at(C, 0.34), al); p.circle(px, py, rr, at(C, 0.78), al); p.dot(px - 1, py - 1, WHITE, al); } break; }
    case 'steam': { for (let i = 1; i <= 2; i++) p.circle(x - c0 * r * i * 1.1 + Math.sin(T * 6 + i) * 1.5, y - s0 * r * i * 1.1 - i * 1.5, r * (0.85 - i * 0.15), WHITE, (0.4 - i * 0.1) * al); p.circle(x, y, r + 0.6, at(C, 0.4), al); p.circle(x, y, r - 0.4, (d: number) => (d < 0.45 ? WHITE : d < 0.75 ? hex('#ffd0b0') : at(C, 0.8)), al); break; }
    case 'seed': poly([[1.25, 0], [0.5, 0.62], [-0.7, 0.58], [-1.2, 0], [-0.7, -0.58], [0.5, -0.62]], 0.05, 0.38, 0.6); p.line(...pt(-0.8, 0, 0.9), ...pt(0.9, 0, 0.9), at(C, 0.92), al); break;
    case 'bomb': { p.circle(x, y, r + 1, at(C, 0.05), al); p.circle(x, y, r, (d: number, w: number) => (d < 0.55 && Math.sin(w) < 0 ? at(C, 0.62) : at(C, 0.34)), al); const u = q0 + PI; for (const w of [-0.5, 0.5]) p.poly([[x + Math.cos(u) * r * 0.8, y + Math.sin(u) * r * 0.8], [x + Math.cos(u + w) * r * 2, y + Math.sin(u + w) * r * 2], [x + Math.cos(u + w * 2.2) * r * 1.2, y + Math.sin(u + w * 2.2) * r * 1.2]], at(C, 0.86), al); if (Math.floor(T * 14) % 2) p.px(x + Math.cos(u) * r * 2.1, y + Math.sin(u) * r * 2.1, WHITE); break; }
    case 'glob': { const l: [number, number][] = []; for (let i = 0; i < 12; i++) { const u = (i / 12) * TAU, d = 1 + 0.22 * Math.sin(u * 3 + T * 11) + 0.1 * Math.sin(u * 5 - T * 7); l.push([x + Math.cos(u) * r * d * 1.1, y + Math.sin(u) * r * d * 1.1]); } p.poly(l.map(o => [x + (o[0] - x) * 1.16, y + (o[1] - y) * 1.16]), at(C, 0.12), al); p.poly(l, at(C, 0.46), al); p.circle(x - r * 0.25, y - r * 0.3, r * 0.42, at(C, 0.8), al); for (let i = 1; i <= 2; i++) p.circle(x - c0 * r * (1.3 + i * 0.9), y - s0 * r * (1.3 + i * 0.9) + i, r * (0.48 - i * 0.12), at(C, 0.46), al); break; }
    case 'clod': { const l = [[1, 0.2], [0.55, 0.85], [-0.3, 0.95], [-1, 0.4], [-0.95, -0.5], [-0.2, -0.95], [0.75, -0.7]]; p.poly(l.map(o => pt(o[0]!, o[1]!, 1.2)), at(C, 0.06), al); p.poly(l.map(o => pt(o[0]!, o[1]!, 1)), at(C, 0.3), al); p.circle(x - r * 0.2, y - r * 0.25, r * 0.4, at(C, 0.5), al); for (let i = 1; i <= 3; i++) p.dot(x - c0 * r * (1.2 + i * 0.6) + Math.sin(i * 4 + T * 9) * 2, y - s0 * r * (1.2 + i * 0.6) + i * 1.2, at(C, 0.4), al); break; }
    case 'sand': { const g = new Rng(id * 13 + Math.floor(T * 12)); p.circle(x, y, r * 1.5, at(C, 0.55), 0.22 * al); for (let i = 0; i < 16; i++) { const u = g.range(-2.6, 1.2), v = g.range(-1, 1) * (1.1 - u * 0.2); p.dot(x + (c0 * u - s0 * v) * r, y + (s0 * u + c0 * v) * r, at(C, g.range(0.5, 1)), al); } p.circle(x + c0 * r * 0.4, y + s0 * r * 0.4, r * 0.6, at(C, 0.8), 0.7 * al); break; }
    case 'bone': { const a0 = pt(-1.5, 0), a1 = pt(1.5, 0); p.beam(a0[0], a0[1], a1[0], a1[1], Math.max(2.4, r * 0.62), at(C, 0.2), al); p.beam(a0[0], a0[1], a1[0], a1[1], Math.max(1.4, r * 0.36), at(C, 0.92), al); for (const [u, v] of [[-1.6, 0.42], [-1.6, -0.42], [1.6, 0.42], [1.6, -0.42]] as const) { const o = pt(u, v); p.circle(o[0], o[1], Math.max(1.3, r * 0.4), at(C, 0.92), al); } break; }
    case 'arrow': { const a0 = pt(-1.9, 0), a1 = pt(1, 0); p.beam(a0[0], a0[1], a1[0], a1[1], Math.max(1.6, r * 0.34), at(C, 0.5), al); p.line(a0[0], a0[1], a1[0], a1[1], WHITE, al); p.poly([pt(2.4, 0), pt(0.8, 0.82), pt(1.1, 0), pt(0.8, -0.82)], at(C, 0.2), al); p.poly([pt(2.2, 0), pt(0.95, 0.6), pt(1.2, 0), pt(0.95, -0.6)], at(C, 0.9), al); for (const v of [0.7, -0.7]) p.poly([pt(-1.2, 0), pt(-2.1, v), pt(-1.8, 0)], at(C, 0.7), al); break; }
    case 'zap': { const l = [[2, 0], [0.5, 0.8], [0.7, 0.2], [-0.8, 0.75], [-2, 0.15], [-0.5, -0.8], [-0.7, -0.2], [0.8, -0.75]]; p.poly(l.map(o => pt(o[0]!, o[1]!, 1.22)), at(C, 0.3), al); p.poly(l.map(o => pt(o[0]!, o[1]!, 1)), at(C, 0.8), al); p.poly(l.map(o => pt(o[0]!, o[1]!, 0.5)), WHITE, al); break; }
    case 'glyph': { for (const m of [1, 0.55]) for (let i = 0; i < 5; i++) { const b = q - PI / 2 + i * (TAU / 5), L = r * (i === 0 ? 1.5 : 2) * (0.92 + 0.08 * Math.sin(T * 20 + i)); p.beam(x, y, x + Math.cos(b) * L, y + Math.sin(b) * L, r * 0.85 * m, m < 1 ? at(C, 0.92) : at(C, 0.55), al); } p.circle(x, y, r * 0.6, WHITE, al); break; }
    case 'fireorb': { p.circle(x, y, r + 1.2, at(C, 0.4), al); p.circle(x, y, r, (d: number, w: number) => { const v = (w / TAU + d * 1.3 - T * 2.4) % 1; return ((v + 2) % 1) < 0.35 ? at(C, 0.95) : d > 0.7 ? at(C, 0.6) : at(C, 0.78); }, al); for (let i = 0; i < 3; i++) { const b = T * 5 + i * 2.1; p.poly([[x + Math.cos(b - 0.4) * r, y + Math.sin(b - 0.4) * r], [x + Math.cos(b + 0.5) * r * 1.8, y + Math.sin(b + 0.5) * r * 1.8], [x + Math.cos(b + 0.4) * r, y + Math.sin(b + 0.4) * r]], at(C, 0.7), 0.9 * al); } p.circle(x, y, r * 0.35, WHITE, al); break; }
    case 'orbit': { p.ring(x, y, r * 1.25, 1, at(C, 0.5), 0.5 * al); p.circle(x, y, r * 0.45, at(C, 0.9), al); for (let i = 0; i < 3; i++) { const b = T * 7 + i * (TAU / 3), px = x + Math.cos(b) * r * 1.25, py = y + Math.sin(b) * r * 1.25; p.circle(px, py, r * 0.5 + 0.6, at(C, 0.4), al); p.circle(px, py, r * 0.5, at(C, 0.86), al); p.px(px, py, WHITE); } break; }
    case 'lotus': { for (const [m, n, tone] of [[1.9, 6, 0.6], [1.25, 6, 0.84]] as const) for (let i = 0; i < n; i++) { const b = q + (i + (m < 1.5 ? 0.5 : 0)) * (TAU / n), o = (d: number, w: number): [number, number] => [x + Math.cos(b + w) * r * d, y + Math.sin(b + w) * r * d]; p.poly([o(0.2, 0), o(m * 0.6, 0.42), o(m, 0), o(m * 0.6, -0.42)], at(C, tone), al); } p.circle(x, y, r * 0.42, WHITE, al); break; }
    case 'saturn': { const el = (front: boolean) => { for (let i = 0; i < 28; i++) { const u = (i / 28) * TAU; if ((Math.sin(u) > 0) !== front) continue; const ex = Math.cos(u) * r * 1.9, ey = Math.sin(u) * r * 0.6; p.dot(x + ex * 0.92 - ey * 0.38, y + ex * 0.38 + ey * 0.92, front ? WHITE : at(C, 0.6), al); p.dot(x + ex * 0.92 - ey * 0.38 + 1, y + ex * 0.38 + ey * 0.92, at(C, 0.8), al); } }; el(false); p.circle(x, y, r + 0.5, (d: number) => (d < 0.4 ? WHITE : d < 0.7 ? at(C, 0.88) : at(C, 0.6)), al); el(true); break; }
    case 'prism': { for (let i = 0; i < 3; i++) { const b = q + i * (TAU / 3), px = x + Math.cos(b) * r * 0.95, py = y + Math.sin(b) * r * 0.95, d = r * 0.75; p.poly([[px, py - d * 1.25], [px + d * 0.7, py], [px, py + d * 1.25], [px - d * 0.7, py]], at(C, 0.3), al); p.poly([[px, py - d], [px + d * 0.5, py], [px, py + d], [px - d * 0.5, py]], at(C, 0.82), al); p.poly([[px, py - d], [px, py], [px - d * 0.5, py]], WHITE, 0.8 * al); } break; }
    case 'tri': { const l: [number, number][] = []; for (let i = 0; i < 3; i++) l.push([x + Math.cos(q + i * (TAU / 3)) * r * 1.6, y + Math.sin(q + i * (TAU / 3)) * r * 1.6]); for (let i = 0; i < 3; i++) { const a0 = l[i]!, a1 = l[(i + 1) % 3]!; p.beam(a0[0], a0[1], a1[0], a1[1], 2.4, at(C, 0.6), al); p.line(a0[0], a0[1], a1[0], a1[1], WHITE, al); } p.circle(x, y, r * 0.45, at(C, 0.9), al); break; }
    case 'coin': { const w = Math.max(0.18, Math.abs(Math.cos(T * 9))); p.ellipse(x, y, (r + 1.2) * w + 0.6, r + 1.2, at(C, 0.25), al); p.ellipse(x, y, r * w + 0.3, r, (d: number) => (d > 0.72 ? at(C, 0.92) : at(C, 0.7)), al); if (w > 0.5) p.line(x - r * 0.25 * w, y - r * 0.45, x - r * 0.25 * w, y + r * 0.45, WHITE, al); break; }
    case 'flake': { for (let i = 0; i < 6; i++) { const b = q + i * (PI / 3), ex = x + Math.cos(b) * r * 1.7, ey = y + Math.sin(b) * r * 1.7; p.line(x, y, ex, ey, at(C, 0.9), al); for (const w of [0.6, -0.6]) p.line(x + Math.cos(b) * r, y + Math.sin(b) * r, x + Math.cos(b) * r + Math.cos(b + w) * r * 0.55, y + Math.sin(b) * r + Math.sin(b + w) * r * 0.55, WHITE, al); } p.circle(x, y, r * 0.4, WHITE, al); break; }
    default: { const n = Math.sin(T * 18) * 0.5; p.circle(x, y, r + 0.5 + n * 0.6, (d: number) => (d < 0.4 ? WHITE : d < 0.7 ? at(C, 0.88) : at(C, 0.6)), al); }
  }
}

/** A tumbling block: seven corners, the lit side always up and to the left, whichever way it has turned. */
function boulder(p: Painter, x: number, y: number, r: number, q: number, C: El['ramp']) {
  const n = 7, R = [1, 0.84, 1.04, 0.9, 1.02, 0.82, 0.96], pt = (i: number, m: number): [number, number] => { const a = q + (i / n) * TAU; return [x + Math.cos(a) * r * R[i % n]! * m, y + Math.sin(a) * r * R[i % n]! * m]; }, core: [number, number] = [x - r * 0.12, y - r * 0.16];
  p.poly(Array.from({ length: n }, (_, i) => pt(i, 1.16)), at(C, 0.06));
  for (let i = 0; i < n; i++) { const a = q + ((i + 0.5) / n) * TAU, l = (Math.cos(a) * -0.6 + Math.sin(a) * -0.8 + 1) / 2; p.poly([pt(i, 1), pt((i + 1) % n, 1), core], at(C, 0.26 + l * 0.5)); }
  p.poly(Array.from({ length: n }, (_, i) => { const [u, v] = pt(i, 0.42); return [u - r * 0.12, v - r * 0.16] as [number, number]; }), at(C, 0.62));
  const c = pt(2, 0.9), d = pt(5, 0.7); p.line(c[0], c[1], core[0], core[1], at(C, 0.16)); p.line(core[0], core[1], d[0], d[1], at(C, 0.2));
}
/** An icicle, point first. */
function icicle(p: Painter, x: number, y: number, r: number, C: El['ramp']) {
  const w = r * 0.62, h = r * 2.6;
  p.poly([[x, y + 2], [x - w - 1.5, y - h * 0.72], [x - w * 0.4, y - h - 2], [x + w * 0.6, y - h * 0.92], [x + w + 1.5, y - h * 0.66]], at(C, 0.12));
  p.poly([[x, y], [x - w, y - h * 0.72], [x - w * 0.35, y - h]], at(C, 0.92)); p.poly([[x, y], [x - w * 0.35, y - h], [x + w * 0.35, y - h * 0.7]], at(C, 0.74)); p.poly([[x, y], [x + w * 0.35, y - h * 0.7], [x + w, y - h * 0.66]], at(C, 0.5)); p.poly([[x - w * 0.35, y - h], [x + w * 0.6, y - h * 0.9], [x + w, y - h * 0.66], [x + w * 0.35, y - h * 0.7]], at(C, 0.62));
}
/** Rays, pillars, claws, falling things: over everybody. */
export function frontLook(S: Scene, h: Haz, p: Painter, st: string, e: El) {
  const on = lit(h), a = angleOf(h), C = e.ramp;
  if (h.k === 'shot') { shotLook(S, h, p, st, e); return; }
  if (st === 'fall' && !on) { if (h.t < h.tell - 0.55) return; const u = (h.tell - h.t) / 0.55, x = h.x + u * 46, y = h.y - u * 210, r = Math.max(6, h.r! * 0.55); if (e.bit === 'stone' || e === EL.steel) boulder(p, x, y, r * 1.05, u * 5 + h.x, C); else if (e.bit === 'snow') icicle(p, x, y + 6, r, C); else { p.circle(x, y, r * 0.8, (d: number) => (d < 0.45 ? WHITE : d < 0.75 ? at(C, 0.86) : at(C, 0.6))); p.beam(x, y, x + 14, y - 60, r * 0.8, (q: number) => at(C, 0.85 - q * 0.5), (q: number) => 0.8 * (1 - q)); } p.glow(x, y, r * 3, at(C, 0.62), 0.6); return; }
  if (!on) return;
  const u = clamp((h.t - h.tell) / h.live);
  switch (st) {
    case 'beam': {
      const t = h.t - h.tell, k = Math.min(1, t * 14) * Math.min(1, (h.live - t) * 9), c = Math.cos(a), s = Math.sin(a), w = (h.w! / 2) * k, L = h.len!, x1 = h.x + c * L, y1 = h.y + s * L, m = S.front, ox = m.ox, oy = m.oy;
      const xa = Math.max(0, Math.floor(Math.min(h.x, x1) - w - ox)), xb = Math.min(S.w, Math.ceil(Math.max(h.x, x1) + w - ox)), ya = Math.max(0, Math.floor(Math.min(h.y, y1) - w - 1 - oy)), yb = Math.min(S.h, Math.ceil(Math.max(h.y, y1) + w - oy));
      for (let yy = ya; yy < yb; yy++) for (let xx = xa; xx < xb; xx++) { const dx = xx + ox + 0.5 - h.x, dy = yy + oy + 0.5 - h.y, uu = dx * c + dy * s, v = -dx * s + dy * c; if (uu < 8 || uu > L) continue; const n = nz(S, uu * 0.9 - S.t * 300, v * 2 + 20), q = (Math.abs(v) + (n - 0.5) * w * 0.55) / (w * Math.min(1, 0.45 + uu / 46)); if (q > 1) continue; m.color[yy * S.w + xx] = q < 0.34 ? WHITE : at(C, clamp(1.04 - q * 0.6 + (n - 0.5) * 0.25)); }
      p.glowLine(h.x, h.y, h.x + c * Math.min(L, 420), h.y + s * Math.min(L, 420), w * 2.3, at(C, 0.6), 0.5 * k); p.glow(h.x + c * 14, h.y + s * 14 - 4, 44, at(C, 0.75), 0.65 * k); return;
    }
    case 'pillar': { const k = Math.min(1, (h.t - h.tell) * 12) * Math.min(1, (h.tell + h.live - h.t) * 6), w = h.r! * 0.82 * k, H = 230; S.eachF(h.x - w - 2, h.y - H, h.x + w + 2, h.y + h.r! * 0.4, (x, y, i) => { const v = Math.abs(x - h.x) / Math.max(1, w), up = (h.y - y) / H, bow = y > h.y ? Math.sqrt(Math.max(0, 1 - v * v)) * h.r! * 0.4 : 1e9; if (v > 1 || y - h.y > bow) return 0; const n = nz(S, x * 2, y * 0.8 + S.t * 220), q = v + (n - 0.5) * 0.7 + up * 0.35; if (q > 1) return 0; void i; return q < 0.3 ? WHITE : at(C, clamp(1.02 - q * 0.62)); }); p.glowLine(h.x, h.y, h.x, h.y - 150, w * 2, at(C, 0.62), 0.5 * k); p.glow(h.x, h.y, h.r! * 1.8, at(C, 0.6), 0.6 * k); return; }
    case 'bolt': { const rr = new Rng(h.id * 7 + Math.floor(h.t * 30)), path = bolt(rr, h.x + rr.range(-30, 30), h.y - 230, h.x, h.y, { jag: 0.18 }); p.polyline(path.map(q => [q[0]! + 1, q[1]!]), at(C, 0.62)); p.polyline(path.map(q => [q[0]! - 1, q[1]!]), at(C, 0.62)); p.polyline(path, WHITE); for (const q of forks(rr, path, { count: 4, len: 46 })) p.polyline(q, at(C, 0.8)); for (let i = 2; i < path.length; i += 4) p.glow(path[i]![0]!, path[i]![1]!, 24, at(C, 0.68), 0.38); return; }
    case 'cut': { const r = radiusOf(h), k = 1 - u * 0.45, l = h.half!; p.arc(h.x, h.y - 4, r + h.w! / 2, (q: number) => h.w! * Math.sin(q * PI) ** 0.7, a - l, a + l, (_q: number, v: number) => (v > 0.72 ? WHITE : v > 0.4 ? at(C, 0.86) : at(C, 0.5)), (_q: number, v: number) => (0.35 + v * 0.65) * k); p.glow(h.x + Math.cos(a) * r, h.y + Math.sin(a) * r, 38, at(C, 0.65), 0.38 * k); return; }
    case 'slash': { const c = Math.cos(a), s = Math.sin(a), L = h.len!, k = 1 - u, w = h.w! * 0.8 * k, f = Math.min(1, u * 5); p.poly([[h.x, h.y - 5], [h.x + c * L * f * 0.5 - s * w * 0.5, h.y - 5 + s * L * f * 0.5 + c * w * 0.5], [h.x + c * L * f, h.y - 5 + s * L * f], [h.x + c * L * f * 0.5 + s * w * 0.5, h.y - 5 + s * L * f * 0.5 - c * w * 0.5]], at(C, 0.72)); p.poly([[h.x + c * 6, h.y - 5 + s * 6], [h.x + c * L * f * 0.5 - s * w * 0.22, h.y - 5 + s * L * f * 0.5 + c * w * 0.22], [h.x + c * L * f * 0.96, h.y - 5 + s * L * f * 0.96], [h.x + c * L * f * 0.5 + s * w * 0.22, h.y - 5 + s * L * f * 0.5 - c * w * 0.22]], WHITE); p.glowLine(h.x, h.y, h.x + c * L * f, h.y + s * L * f, 16, at(C, 0.65), 0.5 * k); return; }
    case 'claw': { const r = h.r!, f = Math.min(1, u * 3); for (let i = 0; i < 3; i++) { const R0 = r * (0.5 + i * 0.2); p.arc(h.x, h.y - 6, R0, (q: number) => 6 * Math.sin(Math.min(1, q) * PI), a - h.half!, a - h.half! + 2 * h.half! * f, (_q: number, v: number) => (v > 0.45 ? WHITE : at(C, 0.75)), 1 - u * 0.7); } p.glow(h.x + Math.cos(a) * r * 0.6, h.y + Math.sin(a) * r * 0.6, r * 0.7, at(C, 0.6), 0.4 * (1 - u)); return; }
    case 'slam': if (h.k === 'circle' && u < 0.5) p.glow(h.x, h.y, h.r! * 1.4, WHITE, 0.5 * (1 - u * 2)); return;
    case 'lance': { const c = Math.cos(a), s = Math.sin(a), d = u * h.len!, x = h.x + c * d, y = h.y + s * d - 6, pt = (q: number, v: number): [number, number] => [x + c * q - s * v, y + s * q + c * v]; p.beam(x - c * 90, y - s * 90, x, y, h.w! * 0.5, (q: number) => at(C, 0.3 + q * 0.6), (q: number) => q * 0.8); p.poly([pt(28, 0), pt(4, 9), pt(-18, 5), pt(-18, -5), pt(4, -9)], at(C, 0.15)); p.poly([pt(25, 0), pt(4, 7), pt(-16, 3), pt(-16, 0)], at(C, 0.55)); p.poly([pt(25, 0), pt(4, -7), pt(-16, -4), pt(-16, 0)], at(C, 0.88)); p.glow(x, y, 42, at(C, 0.62), 0.65); return; }
    case 'tide': { const c = Math.cos(a), s = Math.sin(a), mid = wallAt(h) + h.w! / 2, H = e.bit === 'drop' || e.bit === 'fire' ? 12 : 26; for (let v = -280; v < 280; v++) { if (h.gaps!.some(g => Math.abs(v - g.p) < g.w)) continue; const n = nz(S, v * 3 + S.t * 60, 30), l = H * (0.6 + n * 0.7), x = c * mid - s * v, y = s * mid + c * v; for (let q = 0; q < l; q += Math.abs(c) > 0.5 ? 3 : 1) p.dot(x, y - q, q > l - 2.5 ? WHITE : at(C, 0.4 + (q / l) * 0.5), 0.85 - (q / l) * 0.35); } return; }
  }
}

// ---- what can be struck down: drawn once, then stamped
const things = new Map<string, HTMLCanvasElement>();
export function thingPic(look: string): HTMLCanvasElement {
  let cv = things.get(look); if (cv) return cv;
  const [st, e] = split(look) ?? ['orb', EL.normal!], C = e.ramp, fr = createFrame(44, 56), p = painterFor(fr), x = 22, b = 52;
  switch (st) {
    case 'crystal': crystal(p, x - 9, b, 20, 9, -5, e.css); crystal(p, x + 9, b, 24, 10, 5, e.css); crystal(p, x, b + 1, 40, 16, 0, e.css); break;
    case 'totem': p.rect(x - 9, b - 34, 18, 34, at(C, 0.2)); p.rect(x - 8, b - 33, 16, 32, (u: number, v: number) => (u < 0.2 ? at(C, 0.7) : u > 0.8 ? at(C, 0.32) : Math.floor(v * 32) % 11 === 10 ? at(C, 0.22) : at(C, 0.5))); for (let i = 0; i < 3; i++) { p.rect(x - 5, b - 29 + i * 11, 3, 3, WHITE); p.rect(x + 2, b - 29 + i * 11, 3, 3, WHITE); p.line(x - 4, b - 24 + i * 11, x + 3, b - 24 + i * 11, at(C, 0.12)); } break;
    case 'egg': p.ellipse(x, b - 13, 11, 14, at(C, 0.18)); p.ellipse(x, b - 13, 10, 13, (u: number, v: number) => (u * u + v * v < 0.4 && u < 0 ? at(C, 0.88) : at(C, 0.6))); p.ellipse(x + 2, b - 9, 3, 2.5, at(C, 0.35)); p.ellipse(x - 4, b - 17, 2.4, 2, at(C, 0.98)); break;
    case 'flower': for (let i = 0; i < 6; i++) { const q = (i / 6) * TAU; p.ellipse(x + Math.cos(q) * 8, b - 16 + Math.sin(q) * 7, 6, 5, at(C, i % 2 ? 0.62 : 0.8)); } p.circle(x, b - 16, 4.5, hex('#ffe27a')); p.line(x, b - 9, x, b, hex('#357530')); p.line(x + 1, b - 9, x + 1, b, hex('#4f9a3a')); break;
    case 'mask': p.ellipse(x, b - 20, 12, 15, at(C, 0.15)); p.ellipse(x, b - 20, 11, 14, (u: number) => at(C, u < 0 ? 0.78 : 0.55)); p.poly([[x - 7, b - 25], [x - 2, b - 22], [x - 7, b - 20]], hex('#140a12')); p.poly([[x + 7, b - 25], [x + 2, b - 22], [x + 7, b - 20]], hex('#140a12')); p.line(x - 4, b - 13, x + 4, b - 13, hex('#140a12')); break;
    case 'gate': for (let i = 0; i < 3; i++) p.ring(x, b - 22, 20 - i * 5, 2.4, at(C, 0.9 - i * 0.2)); p.circle(x, b - 22, 6, WHITE); break;
    case 'coin': p.circle(x, b - 14, 12, at(C, 0.25)); p.circle(x, b - 14, 11, (d: number) => (d > 0.8 ? at(C, 0.9) : at(C, 0.66))); p.text('G', x - 2, b - 17, at(C, 0.98)); break;
    default: p.circle(x, b - 16, 13, at(C, 0.2)); p.circle(x, b - 16, 12, (d: number) => (d < 0.3 ? WHITE : d < 0.6 ? at(C, 0.88) : d < 0.85 ? at(C, 0.65) : at(C, 0.42))); p.ellipse(x - 4, b - 21, 3, 2, WHITE);
  }
  cv = document.createElement('canvas'); cv.width = 44; cv.height = 56; cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(fr.color.buffer as ArrayBuffer), 44, 56), 0, 0); things.set(look, cv); return cv;
}
export function thingAir(S: Scene, t: Thing, p: Painter) { const e = split(t.look)?.[1] ?? EL.normal!, left = t.until - S.f.t; p.glow(t.x, t.y - 14, 30, at(e.ramp, 0.6), 0.3 + 0.12 * Math.sin(S.t * 6)); if (left < 2 && Math.floor(S.t * 8) % 2) p.glow(t.x, t.y - 14, 24, WHITE, 0.4); if (t.hp < t.max) { const w = 20; p.rect(t.x - w / 2, t.y + 5, w, 3, hex('#140a12')); p.rect(t.x - w / 2, t.y + 5, Math.max(1, Math.round((w * t.hp) / t.max)), 3, e.hot); } }
