import { angleOf, lit, radiusOf, type Haz } from '../../../game/legend/engine';
import { EL, split, type El } from '../legend/looks';

/** What lies on a room's floor, as pixelfx pictures (tools/movefx/own/floor): the warning of an attack, an area that stays, a wave that widens. One rule for foes, devices and heroes, for the host and a guest:
 *  the rim of every picture is where the attack hurts (`covers`), the inside lets the floor through. A warning fills up and its rim blinks at the end; an area that hurts has a double rim and its element's marks. */
export interface Piece {
  /** The effect and the options it is drawn with once (a strip, `Px.strip`): whole numbers and few of them, so that attacks alike share a strip. */
  id: 'floor/tell' | 'floor/area' | 'floor/crest'; o: Record<string, unknown>; box: number[];
  x: number; y: number; a: number;
  /** 0..1 through a warning; seconds for one that loops. */
  u: number; fade: number; n?: number;
  /** The rim blinks in this colour (a warning about to land). */
  swap?: number; skip?: number[];
  /** A wave: the strip is one piece of its front, laid side by side round `R` (between `a` ± `half`, outside the gaps). */
  ring?: { R: number; half?: number; gaps?: { p: number; w: number }[] };
}
type Z = Haz & { own?: number; dv?: string; vis?: boolean; fin?: boolean };
const css = (n: number) => `#${[n & 255, (n >>> 8) & 255, (n >>> 16) & 255].map(v => v.toString(16).padStart(2, '0')).join('')}`, q2 = (v: number) => Math.round(v * 20) / 20, PI = Math.PI;
const cols = (E: El) => ({ edge: css(E.edge), fill: css(E.fill), hot: css(E.hot) });
/** Areas whose look says they stay; any other attack that goes on hurting (`tick`) lies there too. */
const STAY: Record<string, string> = { pool: 'pool', zone: 'zone', lane: 'lane', trail: 'trail', breath: 'breath', zonecone: 'breath', vortex: 'vortex' };
const coneBox = (r: number, half: number) => (half >= PI / 2 ? [-r, -r, r, r] : [-1, -Math.sin(half) * r - 1, r, Math.sin(half) * r + 1]);
/** Is this attack one that lies on the floor while it hurts (drawn here, not by a strike's picture)? */
export const stays = (z: Z, st: string) => z.k !== 'shot' && z.k !== 'wall' && z.k !== 'field' && (z.k === 'ring' ? z.half === undefined : !!STAY[st] || (!!z.tick && z.live > 0.3));

/** The floor pictures of one attack at this moment. `T` = the scene's clock, `late` = whether a warning's rim is in its bright half-blink. Null = nothing of it lies on the floor. */
export function floorOf(z: Z, T: number, haz: Haz[]): Piece[] | null {
  if (z.fin || z.k === 'shot' || z.k === 'wall' || z.k === 'field') return null;
  const on = lit(z), friend = (z.own ?? -1) >= 0;
  if (z.vis) return on ? [{ id: 'floor/area', o: { kind: 'caltrop', palette: ['#2a2420', '#4a4038', '#6e6050', '#8c7a64', '#b8a890', '#d8ccb4', '#fff8e0'] }, box: [-10, -14, 10, 5], x: z.x, y: z.y, a: 0, u: T + z.id * 0.37, fade: 1 }] : null;
  if (z.look.startsWith('dash')) return on ? null : [{ id: 'floor/tell', o: { ...cols(EL.fire!), shape: 'runway', len: Math.round(z.len!), w: Math.round(z.w!) }, box: [0, -z.w! / 2, z.len!, z.w! / 2], x: z.x, y: z.y, a: z.a!, u: z.t / z.tell, fade: 1, ...blink(z, T, EL.fire!) }];
  const L = split(z.look); if (!L) return null; const [st, E] = L, C = cols(E), k = z.tell > 0 ? Math.min(1, z.t / z.tell) : 1, a = angleOf(z);
  if (z.dv === 'well' && z.pull) { const R = Math.round(z.pullR!); return [{ id: 'floor/area', o: { palette: E.css, edge: C.edge, hot: C.hot, kind: 'well', pull: R }, box: [-R - 2, -R - 2, R + 2, R + 2], x: z.x, y: z.y, a: 0, u: T, fade: on ? Math.min(1, (z.tell + z.live - z.t) * 1.5, (z.t - z.tell) * 3 + 0.5) : 0.35 + 0.3 * k }]; }
  if (z.k === 'ring') {
    if (z.half !== undefined) { // a blade that flies: where it will pass
      if (on) return null; const R = Math.round(z.rv! * z.live), half = q2(z.half);
      return [{ id: 'floor/tell', o: { ...C, shape: 'fan', tex: E.tex, r: R, half }, box: coneBox(R, half), x: z.x, y: z.y, a: z.a!, u: k, fade: 1 }];
    }
    const r0 = Math.round(z.r0 ?? 16), rv = z.rv ?? 0, R = Math.round(r0 + rv * z.live), far = Math.max(r0, R), gaps = (z.gaps ?? []).map(g => [Math.round(g.p * 100) / 100, Math.round(g.w * 100) / 100]);
    const reach: Piece = { id: 'floor/tell', o: { edge: C.edge, hot: C.hot, shape: 'wave', r: R, r0, closing: rv < 0, live: on, gaps }, box: [-far - 8, -far - 8, far + 8, far + 8], x: z.x, y: z.y, a: 0, u: on ? 1 : k, fade: 1, ...(on ? { n: 1 } : {}) };
    if (!on) return [reach]; const w = Math.max(6, Math.round(z.w!)), Rn = radiusOf(z); if (Rn < 4) return [reach];
    return [reach, { id: 'floor/crest', o: { palette: E.css, edge: C.edge, hot: C.hot, w, back: rv < 0, friend }, box: [-w / 2, -5, w / 2, 5], x: z.x, y: z.y, a: 0, u: T, fade: 1, ring: { R: Rn, ...(z.gaps ? { gaps: z.gaps } : {}) } }];
  }
  const out: Piece[] = [], end = z.tell + z.live - z.t;
  // ---- the shape it has: a disc, a slice of one, a bar
  let shape: Record<string, unknown>, box: number[];
  if (z.k === 'circle' || (z.k === 'cone' && z.half! >= PI)) { const r = Math.round(z.r!); shape = { shape: 'disc', r }; box = [-r, -r, r, r]; }
  else if (z.k === 'cone') { const r = Math.round(z.r!), half = q2(z.half!); shape = { shape: 'cone', r, half }; box = coneBox(r, half); }
  else { const len = Math.round(z.len!), w = Math.round(z.w!); shape = { shape: 'bar', len, w }; box = [0, -w / 2, len, w / 2]; }
  if (!on) {
    if (friend) { if (z.tell > 0.1 && z.k !== 'line') out.push({ id: 'floor/tell', o: { edge: C.edge, ...shape, friend: true }, box, x: z.x, y: z.y, a, u: 1, fade: 0.5 + 0.5 * k, n: 1 }); return out; }
    if (st === 'vortex') { const R = Math.round(z.pullR ?? z.r! * 3), r = Math.round(z.r!); out.push({ id: 'floor/area', o: { palette: E.css, ...C, kind: 'vortex', r, pull: R, out: (z.pull ?? 1) < 0 }, box: [-R - 2, -R - 2, R + 2, R + 2], x: z.x, y: z.y, a: 0, u: T, fade: 0.25 + 0.3 * k }); }
    if (z.k === 'line' && z.track && z.t < z.track) { const len = Math.round(z.len!); out.push({ id: 'floor/tell', o: { edge: C.edge, shape: 'aim', len }, box: [0, -2, len, 2], x: z.x, y: z.y, a, u: (T * 1.4) % 1, fade: 1 }); return out; }
    const B = blink(z, T, E), p: Piece = { id: 'floor/tell', o: { ...C, ...shape, tex: E.tex, ...(st === 'lane' ? { across: true } : {}) }, box, x: z.x, y: z.y, a, u: k, fade: 1, ...B };
    if (st === 'spike') { const nx = haz.find(o => o.id === z.id + 1); if (nx && nx.look === z.look && !lit(nx) && Math.hypot(nx.x - z.x, nx.y - z.y) < z.r! * 2) p.skip = [nx.x, nx.y, nx.r!]; } // a row of them reads as one track
    out.push(p);
    if (z.k === 'line' && z.spin) for (let n = 1; n <= 3; n++) { const len = Math.round(Math.min(z.len!, 300)); out.push({ id: 'floor/tell', o: { edge: C.edge, shape: 'aim', len }, box: [0, -2, len, 2], x: z.x, y: z.y, a: a + z.spin * z.live * (n / 3.4), u: (T * 1.4) % 1, fade: 0.75 - n * 0.17 }); } // which way it is going to sweep
    return out;
  }
  if (!stays(z, st)) return null;
  const kind = STAY[st] ?? (z.k === 'circle' ? 'zone' : z.k === 'cone' ? 'breath' : 'lane'), fade = Math.min(1, (z.t - z.tell) * 6 + 0.4, end * 2.5 + 0.15);
  if (kind === 'vortex') { const R = Math.round(z.pullR ?? z.r! * 3), r = Math.round(z.r!); return [{ id: 'floor/area', o: { palette: E.css, ...C, kind, r, pull: R, out: (z.pull ?? 1) < 0 }, box: [-R - 2, -R - 2, R + 2, R + 2], x: z.x, y: z.y, a: 0, u: T, fade }]; }
  return [{ id: 'floor/area', o: { palette: E.css, ...C, ...shape, kind, tex: E.tex, friend }, box, x: z.x, y: z.y, a, u: T + z.id * 0.21, fade }];
}
/** A warning in its last fifth: the rim flickers bright. */
function blink(z: Haz, T: number, E: El): { swap?: number } { return z.t / z.tell > 0.82 && Math.floor(T * 14) % 2 === 0 ? { swap: (E.hot | 0xff000000) >>> 0 } : {}; }
