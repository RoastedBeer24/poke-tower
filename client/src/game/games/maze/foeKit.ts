// 시공의 미궁: how a foe is written down (foes.ts, foesMore.ts), and the pieces their attacks are put together from.
import type { FAct, Foe, FoeDef, MzIn, World } from './engine';
import type { Script } from '../../legend/engine';
import { rep, TAU } from '../../legend/kit';

const { sin, cos } = Math;
export type Run = (g: World, c: Script, f: Foe) => number;
/** id, move, weight, nearest, farthest, rest after it, what it does. */
export type A = [string, string, number, number, number, number, Run, Partial<FAct>?];
const acts = (l: A[]): FAct[] => l.map(([id, move, w, lo, hi, rest, run, o]) => ({ id, move, w, lo, hi, rest, run, ...o }));
export const foe = (sp: string, hp: number, walk: number, mode: FoeDef['mode'], el: string, cost: number, l: A[], o: Partial<FoeDef> = {}): [string, FoeDef] => [sp, { sp, hp, body: 10, walk, mode, el, cost, acts: acts(l), ...o }];
export const boss = (sp: string, title: string, hp: number, walk: number, mode: FoeDef['mode'], el: string, say: [string, string], l: A[], o: Partial<FoeDef> = {}): [string, FoeDef] => [sp, { sp, title, hp, body: 20, walk, mode, el, cost: 0, say, acts: acts(l), ...o }];

/** Several runs at the hero, one after the other; answers when the last one ends. */
export const rushes = (g: World, c: Script, n: number, o: { dmg: number; tell: number; v: number; w?: number; past?: number; anim?: string }, first = o.tell + 0.18) => { let t = 0; for (let i = 0; i < n; i++) t = g.rush(c, i ? t - 0.2 : 0, { ...o, tell: i ? o.tell : first }); return t; };
/** Things coming down: every `aim`-th where the hero is heading, the others round it. */
export const rain = (g: World, c: Script, t: number, n: number, dt: number, look: string, r: number, tell: number, dmg: number, aim = 3, lo = 36, hi = 150) => rep(c, t, n, dt, i => { const [x, y] = i % aim === 0 ? g.lead(0.35) : g.near(g.rnd(lo, hi)); g.circ(look, x, y, r, tell, dmg); });
/** Rows of things breaking out of the ground, away from the foe: one row for each of `dirs` (off the way it looks). */
export const rows = (g: World, dirs: number[], n: number, look: string, r: number, dmg: number, a = g.aim(), step = 34, t0 = 0.6) => { for (const d of dirs) for (let i = 0; i < n; i++) g.circ(look, g.me.x + cos(a + d) * (40 + i * step), g.me.y + sin(a + d) * (40 + i * step), r, t0 + i * 0.09, dmg); };
/** Gone under the ground (or up into the air): it comes down `n` times where the hero is heading and stays out at the last, when `land` runs. */
export const dive = (g: World, c: Script, f: Foe, n: number, gap: number, look: string, r: number, tell: number, dmg: number, land?: (x: number, y: number) => void, each?: (x: number, y: number) => void, t0 = 0.6) => {
  g.pose('charge', 0.4); g.fx('dive', f.x, f.y); f.airTo = 1;
  for (let i = 0; i < n; i++) c.at(t0 + i * gap, () => { const [x, y] = g.lead(0.25); g.circ(look, x, y, r, tell, dmg); if (each) c.at(t0 + i * gap + tell, () => each(x, y)); if (i === n - 1) c.at(t0 + i * gap + tell - 0.06, () => { g.me.x = x; g.me.y = y; g.me.airTo = 0; g.pose('attack', 0.5); land?.(x, y); }); });
  return t0 + (n - 1) * gap + tell + 0.5;
};
/** A swing round the foe: a bar that turns from one side of where it looks to the other. */
export const swing = (g: World, f: Foe, look: string, w: number, len: number, tell: number, dmg: number, d = g.side, speed = 4.4, live = 0.65, from = 1.4, a = g.aim()) => { g.pose('swing', tell + live, a); return g.line(look, f.x, f.y, a - d * from, w, tell, dmg, { len, spin: d * speed, live, tick: 9 }); };
/** Shots thrown out all round, turned a little further each time. */
export const spiral = (g: World, c: Script, t: number, n: number, dt: number, look: string, arms: number, v: number, r: number, dmg: number, twist = 0.24, o: Partial<MzIn> = {}, gap = 0) => { const off = g.rnd(0, TAU); return rep(c, t, n, dt, i => g.around(look, arms, v, r, dmg, o, off + i * twist, gap)); };
/** A leap to where the hero is heading, landing hard; `after` runs as it lands. */
export const leap = (g: World, c: Script, t: number, look: string, r: number, tell: number, dmg: number, after?: (x: number, y: number) => void, lead = 0.2) => {
  c.at(t, () => { const f = g.me, [x, y] = g.lead(lead); g.pose('hop', tell + 0.1, g.aim()); g.circ(look, x, y, r, tell, dmg); g.go(x, y, Math.max(120, Math.hypot(x - f.x, y - f.y) / Math.max(0.2, tell - 0.05))); if (after) c.at(t + tell + 0.02, () => after(x, y)); });
  return t + tell + 0.4;
};
/** Bars laid across the whole room side by side along angle `a`, `gap` apart: the way out is between them. */
export const lanes = (g: World, look: string, a: number, n: number, gap: number, w: number, tell: (i: number) => number, dmg: number, o: Partial<MzIn> = {}, cx = 480, cy = 380) => { for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2, x = cx - sin(a) * k * gap, y = cy + cos(a) * k * gap; g.line(look, x - cos(a) * 440, y - sin(a) * 440, a, w, tell(i), dmg, { len: 880, spin: 1e-6, ...o }); } };
/** 소환: calls two of `kid` to its side; it never has more than `cap` of its own about. */
export const calls = (move: string, kid: string, cap = 2): A => ['call', move, 4, 0, 560, 5, (g, c) => { g.pose('charge', 0.9); g.fx('call', g.me.x, g.me.y, 40); c.at(0.8, () => g.call(kid, 1, cap)); return 1.2; }, { can: (g, f) => g.kids(f) < cap, blind: true }];
