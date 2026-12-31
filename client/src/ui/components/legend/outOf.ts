// Where an attack leaves the body of whoever makes it (owner's call, 2026-12-31: the effects are to fit the 3D bodies). The rules know places on the ground only; a beam that starts at the boss's feet looks as if it came out of
// the floor. What is drawn starts at the mouth (or the middle of the body) and sinks to the ground's line within a short way: from there on the picture is exactly what the rules hit.
import { angleOf, lit, wrap, type Haz } from '../../../game/legend/engine';
import type { Beat, Spots } from '../../scene/monFight';
import { hyp } from './hexc';

/** what is let go: how far beside and above the ground's line it starts (px), how far out over the ground, and after how long a way it has come down to it */
export interface Rise { ex: number; ey: number; u0: number; D: number }
/** how much of the start's offset is left after `d` px of the way */
export const left = (r: Rise, d: number): number => { const t = 1 - Math.max(0, d - r.u0) / r.D; return t <= 0 ? 0 : t >= 1 ? 1 : t * t; };
/** From a body at (bx, by) looking along `face`, for something that goes along `a` from (x, y) on the ground: out of the mouth where it looks that way, else out of its middle. */
export function riseOf(s: Spots, bx: number, by: number, face: number, x: number, y: number, a: number, long = 1e9): Rise {
  const c = Math.cos(a), q = Math.sin(a), mouth = Math.cos(wrap(a - face)) > 0.45, u0 = mouth ? Math.max(0, Math.min(46, s.gx * c + s.gy * q)) : 0, ex = bx + (mouth ? s.mx : s.cx) - x - c * u0, ey = by + (mouth ? s.my : s.cy) - y - q * u0;
  const flat = q < 0.2 && ey < 0 ? Math.min(190, (-2.3 * ey) / Math.max(0.2, -q)) : 0; // (going away from us it must not dip first: it sinks more slowly)
  return { ex, ey, u0, D: Math.max(20, Math.min(long * 0.75, Math.max(56, 2.3 * Math.hypot(ex, ey), flat))) };
}
/** The way along the ground's line of a point of the picture (dx, dy from where the line starts), the sinking taken out: [along, across]. The shader's 'beam' (scene/patch.ts) does the same. */
export function alongRise(r: Rise, c: number, s: number, dx: number, dy: number): [number, number] {
  const p = r.ex * c + r.ey * s, K = dx * c + dy * s - r.u0, k = r.D - K, t = k <= 0 ? 0 : Math.min(1, (2 * k) / (r.D + Math.sqrt(Math.max(0, r.D * r.D - 4 * p * k)))), X = dx - r.ex * t * t, Y = dy - r.ey * t * t;
  return [X * c + Y * s, -X * s + Y * c];
}

const BLOWS = new Set(['cut', 'claw', 'slam', 'slash', 'wave', 'lance', 'quake']), NOT = new Set(['pool', 'zone', 'vortex', 'trail', 'body', 'fall', 'spike', 'blast', 'bolt', 'pillar', 'bloom', 'field', 'tide', 'dash', 'lava', 'frost', 'spikefield', 'meteor', 'whirl', 'breach']);
const stOf = (h: Haz) => { const i = h.look.search(/[.:]/); return i < 0 ? h.look : h.look.slice(0, i); };
/** Does this attack leave a body standing at (x, y)? */
export const leaves = (h: Haz, x: number, y: number, r: number) => h.dmg > 0 && !h.warn && !NOT.has(stOf(h)) && (h.k === 'line' || h.k === 'cone' || h.k === 'shot' || h.k === 'ring' || h.k === 'circle') && hyp(h.x - x, h.y - y) < r;
/** The next (or last) moment something leaves the body, and which way that is (null = to all sides). */
export function beatOf(haz: Haz[], x: number, y: number, r: number): { beat: Beat; way: number | null } | null {
  let due = 1e9, since = 1e9, hold = false, blow = false, near = 1e9, n = 0, c = 0, s = 0;
  for (const h of haz) {
    if (h.k === 'shot' && lit(h) && h.t - h.tell > 0.4) continue; if (!leaves(h, x, y, h.k === 'shot' && lit(h) ? r + 60 : r)) continue; const on = h.t >= h.tell, d = on ? h.t - h.tell : h.tell - h.t; if (on && !lit(h) && d > 0.4) continue;
    if (on) since = Math.min(since, d); else due = Math.min(due, d); if (lit(h) && (h.k === 'line' || h.k === 'cone') && h.live > 0.45) hold = true; if (d < near) { near = d; blow = BLOWS.has(stOf(h)); }
    if (d < 0.6 || (on && hold)) { n++; if (h.k !== 'circle' && !(h.k === 'ring' && h.half === undefined)) { const a = h.k === 'shot' ? Math.atan2(h.vy ?? 0, h.vx ?? 0) : angleOf(h); c += Math.cos(a); s += Math.sin(a); } }
  }
  if (due > 1e8 && since > 1e8) return null; return { beat: { due, since, hold, blow }, way: n && Math.hypot(c, s) / n > 0.75 ? Math.atan2(s, c) : null };
}
