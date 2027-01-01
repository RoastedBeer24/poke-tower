// 전설 보스전 (owner's call, 2026-12): a wild 전설급 Pokemon is met in a place of its own and fought in real time. The player walks and rolls freely, orders the four
// moves of the box Pokemon that is out, and changes between three; the boss's attacks are shown on the ground before they land. This file = the rules only: 1/60 s
// steps, seeded, the same input gives the same fight (tests/legend.test.ts plays them with bots). What each boss does is its own file (bosses/*.ts), the picture is
// ui/components/legend/. Lengths are game pixels, times seconds, angles radians; (0, 0) = the middle of the place.
import { Dex, species } from '../dex';
import type { Mon } from '../types';
import { Rng } from '../rng';
import { typesOf, type Side } from '../battle/calc';
import { blow, lmove, sideOf, BUFF_T, type LMove } from './moves';
import tune from './tune.json';

/** HP and strength per boss, found by playing them (`LEGTUNE=1`, tests/legend.test.ts). */
export const TUNE = tune as unknown as Record<string, [number, number]>;

export const DT = 1 / 60;
const TAU = Math.PI * 2;
export const wrap = (a: number) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ---------------- numbers ----------------
export const RUN = 96, ROLL_V = 232, ROLL_T = 0.4, ROLL_SAFE = 0.33, ROLL_CD = 0.45, BODY = 6;
/** Math.hypot is many times slower than this, and asked for thousands of times a second. */
export const hyp = (x: number, y: number) => Math.sqrt(x * x + y * y);
export const TRAINER_HP = 100, HURT_INV = 1.1, HEALS = 3, SWAP_CD = 1.4, GAUGE = 100, MEGA_T = 28, SURGE_T = 14;
/** A boss's HP in units of the battle formula's own HP: how many times over it has to be knocked out. */
export const BOSS_LEVEL = 70, MON_HURT = 0.12, MON_CAP = 0.26, HERO_HURT = 0.85, EXPOSED = 1.5;

// ---------------- attacks on the ground ----------------
export interface Haz {
  warn?: { dmg: number; live: number };   // harmless itself, but something comes along it (rush)
  id: number; k: 'circle' | 'ring' | 'line' | 'cone' | 'shot' | 'wall' | 'field';
  look: string;                 // how the scene draws it
  move: string;                 // the boss's real move (damage on Pokemon)
  x: number; y: number; t: number;
  tell: number;                 // seconds shown before it can hurt
  live: number;                 // seconds it hurts
  r?: number;                   // circle, cone, shot: size
  r0?: number; rv?: number;     // ring: radius when it goes live, its speed (negative = closing in)
  w?: number;                   // ring, line, wall: thickness
  a?: number; half?: number;    // line, cone, wall: heading; cone / ring part: half its angle
  len?: number; spin?: number;  // line: length, radians a second once live
  vx?: number; vy?: number; turn?: number;   // shot: velocity, how fast it can turn after the trainer
  gaps?: { p: number; w: number }[];         // ring: angle, half-width; wall: place along it, half-width
  safe?: { x: number; y: number; r: number }[];   // field: hurts everywhere but here
  dmg: number;                  // of the trainer's 100
  tick?: number;                // hurts again after this long
  slow?: number; pull?: number; pullR?: number;
  track?: number;               // follows the trainer until this age
  on?: boolean;                 // starts at the boss wherever it goes
  trail?: { every: number; at: number; make: () => HazIn };   // leaves these behind while live
  mv?: (h: Haz, dt: number, g: Fight) => void;   // moves / bends it every step once it is live (also before with `early`)
  early?: boolean; acc?: number; bend?: number;  // shot: speed gained a second (share), radians a second it curves
  bounce?: number;              // shot: how often it comes back from the edge
  all?: boolean;                // (레이드) lies for all of them already: never laid again for the others it is after
  who?: number;                 // (레이드) whom it is after: a place in `Fight.crew`
  hit: Map<string, number>;
}
export type HazIn = Omit<Haz, 'id' | 't' | 'hit' | 'who'>;

export const lit = (h: Haz) => h.t >= h.tell && h.t < h.tell + h.live;
export const angleOf = (h: Haz) => (h.a ?? 0) + (h.spin ?? 0) * Math.max(0, Math.min(h.live, h.t - h.tell));
export const radiusOf = (h: Haz) => (h.k === 'ring' ? Math.max(0, (h.r0 ?? 0) + (h.rv ?? 0) * Math.max(0, h.t - h.tell)) : h.r ?? 0);
/** Where the wall's middle is along its way. */
export const wallAt = (h: Haz) => (h.r0 ?? 0) + (h.rv ?? 0) * Math.max(0, h.t - h.tell);
/** Is a body of radius `b` at (x, y) touched by the attack's shape right now (whether or not it is live)? */
export function covers(h: Haz, x: number, y: number, b: number): boolean {
  const dx = x - h.x, dy = y - h.y, d = hyp(dx, dy);
  switch (h.k) {
    case 'circle': return d < h.r! + b * 0.5;
    case 'shot': return d < h.r! + b * 0.8;
    case 'cone': return d < h.r! + b * 0.5 && (d < b || Math.abs(wrap(Math.atan2(dy, dx) - h.a!)) < h.half! + (b * 0.4) / Math.max(d, 1));
    case 'ring': {
      const r = radiusOf(h); if (Math.abs(d - r) > h.w! / 2 + b * 0.4) return false;
      const a = Math.atan2(dy, dx); if (h.half !== undefined && Math.abs(wrap(a - h.a!)) > h.half) return false;
      return !h.gaps?.some(g => Math.abs(wrap(a - g.p)) < g.w);
    }
    case 'line': { const a = angleOf(h), c = Math.cos(a), s = Math.sin(a), u = dx * c + dy * s, v = -dx * s + dy * c; return u > -b && u < h.len! + b && Math.abs(v) < h.w! / 2 + b * 0.5; }
    case 'wall': { const a = h.a!, c = Math.cos(a), s = Math.sin(a), u = dx * c + dy * s - wallAt(h), v = -dx * s + dy * c; return Math.abs(u) < h.w! / 2 + b * 0.4 && !h.gaps?.some(g => Math.abs(v - g.p) < g.w - b * 0.3); }
    case 'field': return !h.safe!.some(s => hyp(x - s.x, y - s.y) < s.r);
  }
}

// ---------------- people ----------------
export interface Hero { x: number; y: number; vx: number; vy: number; face: number; hp: number; inv: number; roll: number; rcd: number; rx: number; ry: number; slow: number; hurt: number }
export interface Ally {
  mon: Mon; form: string; hp: number; cds: number[]; moves: LMove[]; boosts: Partial<Record<string, number>>; buffT: number; out: boolean;
  x: number; y: number; face: number; anim: string; a0: number; order: Order | null; sash: boolean; berry: boolean; flash: number;
}
interface Order { slot: number; m: LMove; t: number; hits: number; next: number; gone: boolean; to: number; bx: number; by: number }
export interface Flying { /** whose Pokemon it came from */ w: number; x: number; y: number; m: LMove; share: number; crit: boolean; eff: number; to: number; t: number; v: number; last: boolean }
export interface Clone { id: number; x: number; y: number; real: boolean; born: number }
/** Something that can be struck down (a totem, a crystal, a mask): `look` as an attack's, `pop` when it breaks. */
export interface Thing { id: number; x: number; y: number; look: string; hp: number; max: number; until: number; born: number; flash: number; pop?: (g: Fight, t: Thing) => void; end?: (g: Fight, t: Thing) => void; mv?: (t: Thing, dt: number, g: Fight) => void }
export interface BossState {
  x: number; y: number; form: string; face: number; hp: number; phase: number; anim: string; a0: number; once: number; loop: boolean;
  goal: { x: number; y: number; v: number } | null; rest: number; exposed: number; safe: number; gone: boolean; z: number; lift: number;
  boosts: Partial<Record<string, number>>; boostT: number; ail: { k: 'brn' | 'par' | 'psn' | 'slow'; t: number } | null; ailCd: number; flash: number;
  air: number; airTo: number;                     // 0 on the ground .. 1 high up, out of reach
  ward: { half: number; until: number } | null;   // blows from within this angle of its face do nothing
  dr: { k: number; until: number } | null;        // takes only this share of the damage
  look: string | null; lookT: number;             // glows in an element's colours
}
/** `w` = whom it happened to (a place in `Fight.crew`; always 0 when one fights alone). */
export type LEvent = { w?: number } & (
  | { k: 'cast'; move: string; big?: boolean } | { k: 'say'; text: string } | { k: 'live'; h: Haz } | { k: 'end'; h: Haz }
  | { k: 'order'; move: string; way: string; x: number; y: number; type: string } | { k: 'hit'; x: number; y: number; n: number; crit: boolean; eff: number; type: string; way: string; clone?: boolean; last?: boolean }
  | { k: 'hurt'; n: number; x: number; y: number; type: string } | { k: 'monhurt'; n: number; x: number; y: number; eff: number } | { k: 'faint'; i: number } | { k: 'dodge'; x: number; y: number }
  | { k: 'swap'; i: number; from: number } | { k: 'mega'; form: string | null; x: number; y: number } | { k: 'heal'; x: number; y: number; n: number; who: 'hero' | 'mon' }
  | { k: 'phase'; n: number } | { k: 'expose'; t: number } | { k: 'blink'; x: number; y: number; x2: number; y2: number } | { k: 'pop'; x: number; y: number; real: boolean } | { k: 'crack'; x: number; y: number; look: string; broke: boolean }
  | { k: 'roll'; x: number; y: number } | { k: 'guard'; x: number; y: number } | { k: 'boom'; look: string; x: number; y: number; r?: number } | { k: 'win' } | { k: 'lose'; why: 'hero' | 'mons' | 'time' } | { k: 'no'; text: string }
  | { k: 'down'; x: number; y: number; t: number } | { k: 'up'; x: number; y: number } | { k: 'out'; t: number } | { k: 'back'; i: number; x: number; y: number } | { k: 'cheer'; c: number } | { k: 'shell'; on: boolean } | { k: 'evolve'; form: string; text: string } | { k: 'dyna'; on: boolean; x: number; y: number });

export interface Input { mx: number; my: number; roll?: boolean; order?: number | null; swap?: number | null; mega?: boolean; heal?: boolean; aim?: { x: number; y: number } | null; /** (레이드) which of the three cheers */ cheer?: number | null }

// ---------------- a boss's script ----------------
export interface Act {
  id: string; move: string;     // the move it is announced as, and hurts like
  show?: string;                // (레이드) another name to announce it by: a Max Move
  big?: boolean;                // the great attack: getting through it leaves the boss open
  phases: number[]; w: number;
  when?: (g: Fight) => boolean;
  rest: number;                 // seconds before the next one
  run: (g: Fight, c: Script) => number;   // sets everything up, answers how long it lasts
}
export interface BossDef {
  sp: string; title: string; place: string; bgm?: string; hpk?: number; pow?: number;
  forms: [string, string, string];        // its look in each phase
  look?: string;                          // its element (the scene's colours) when it is not its first type's
  weather?: (string | undefined)[];
  rx: number; ry: number; shrink?: [number, number, number];   // the ground it stands on (an ellipse), how much of it is lost by phase
  walk: number; float?: boolean; body: number;
  acts: Act[]; intro: string; lines: [string, string, string];
  drift: (g: Fight) => void;              // where it goes between attacks
  onPhase?: (g: Fight, n: number) => void;
}
/** What an attack may set in time: everything is dropped when the attack is broken off. */
export class Script { list: { t: number; fn: () => void }[] = []; at(t: number, fn: () => void) { this.list.push({ t, fn }); } }

/** One trainer in a fight, with their three Pokemon and everything that is theirs alone. */
export class Crew {
  act = 0; gauge = 0; surge = 0; mega = 0; heals = HEALS; swapCd = 0; guard = 0; dealt = 0; hits = 0; dodges = 0;
  constructor(public hero: Hero, public team: Ally[]) { }
}
const crewOf = (team: Mon[], x: number, y: number) => new Crew({ x, y, vx: 0, vy: 0, face: -Math.PI / 2, hp: TRAINER_HP, inv: 0, roll: 0, rcd: 0, rx: 0, ry: 0, slow: 0, hurt: 0 },
  team.map((mon, i) => ({ mon, form: mon.species, hp: 1, cds: [0, 0, 0, 0], moves: mon.moves.map(m => lmove(m.id, species(mon.species).baseStats.spe)), boosts: {}, buffT: 0, out: i === 0, x, y: y + 24, face: -Math.PI / 2, anim: 'idle', a0: 0, order: null, sash: mon.item === 'focussash', berry: mon.item === 'sitrusberry', flash: 0 })));

export class Fight<C extends Crew = Crew> {
  /** Who fights. Alone = one. In a raid (raid.ts) `w` = whose turn it is to be stepped, or whom the boss is after: `hero`, `team`, `gauge`... are always that one's. */
  crew: C[]; w = 0;
  get me(): C { return this.crew[this.w]!; }
  get hero() { return this.me.hero; } get team() { return this.me.team; }
  get act() { return this.me.act; } set act(v) { this.me.act = v; }
  get gauge() { return this.me.gauge; } set gauge(v) { this.me.gauge = v; }
  get surge() { return this.me.surge; } set surge(v) { this.me.surge = v; }
  get mega() { return this.me.mega; } set mega(v) { this.me.mega = v; }
  get heals() { return this.me.heals; } set heals(v) { this.me.heals = v; }
  get swapCd() { return this.me.swapCd; } set swapCd(v) { this.me.swapCd = v; }
  get guard() { return this.me.guard; } set guard(v) { this.me.guard = v; }
  get dealt() { return this.me.dealt; } set dealt(v) { this.me.dealt = v; }
  get hits() { return this.me.hits; } set hits(v) { this.me.hits = v; }
  get dodges() { return this.me.dodges; } set dodges(v) { this.me.dodges = v; }
  /** (레이드) the cheers: what the trainers' Pokemon deal, what everybody takes; how much of a blow a Pokemon feels (no potions there). */
  atkK = 1; defK = 1; monK = 1; monCap = MON_CAP; heroCap = Infinity; /** how long it waits between two attacks */ restK = 1;
  t = 0; rng: Rng; def: BossDef; boss: BossState; haz: Haz[] = []; fly: Flying[] = []; clones: Clone[] = []; ev: LEvent[] = [];
  shrink = 0; over: 'win' | 'lose' | null = null; intro = 2.2;
  weather = ''; own = 0; water = 0; isles: { x: number; y: number; r: number }[] = []; things: Thing[] = []; wind: { x: number; y: number; until: number } | null = null; dark = 0; heavy = 0; hpk: number; pow: number; mem: Record<string, number> = {}; bossMon: Mon; level: number;
  /** As another game's boss (시공의 미궁's 최종 보스, games/maze/final.ts): `brain` = only the boss, what it lays and what stands about are stepped here (`brainStep`), who is hit is that game's business; `hero` is then
   *  only where the one it is after stands. `rateK` = how fast its attacks run (that game's slowing). */
  brain = false; rateK = 1; /** how soon the great attack comes (1 = as in the boss fights; a shorter fight elsewhere wants it sooner) */ bigK = 1; /** (brain) the ids of what it lays start here, clear of the other game's */ set ids(n: number) { this.n = n; }
  protected n = 1; cur: { act: Act; s: Script; t: number; end: number } | null = null; private lastId = ''; private bigT = 0; private used = new Map<string, number>();
  constructor(def: BossDef, team: Mon[], bossMon: Mon, seed: number, public hard = false) {
    const [hk, pw] = TUNE[def.sp] ?? [def.hpk ?? 10, def.pow ?? 1]; this.hpk = hk; this.pow = pw;
    this.def = def; this.rng = new Rng(seed); this.bossMon = { ...bossMon, level: BOSS_LEVEL }; this.level = BOSS_LEVEL;
    this.crew = [crewOf(team, 0, def.ry * 0.62) as C];
    this.boss = { x: 0, y: -def.ry * 0.45, form: def.forms[0], face: Math.PI / 2, hp: 1, phase: 0, anim: 'idle', a0: 0, once: 0, loop: true, goal: null, rest: 0.6, exposed: 0, safe: 0, gone: false, z: 0, lift: 0, boosts: {}, boostT: 0, ail: null, ailCd: 0, flash: 0, air: 0, airTo: 0, ward: null, dr: null, look: null, lookT: 0 };
    this.weather = def.weather?.[0] ?? '';
  }
  // ---- helpers for the scripts
  rnd(a = 0, b = 1) { return a + (b - a) * this.rng.next(); }
  aim(lead = 0) { const h = this.hero, b = this.boss; return Math.atan2(h.y + h.vy * lead - b.y, h.x + h.vx * lead - b.x); }
  dist() { return hyp(this.hero.x - this.boss.x, this.hero.y - this.boss.y); }
  add(h: HazIn) { const x: Haz = { ...h, id: this.n++, t: 0, hit: new Map(), ...(this.crew.length > 1 ? { who: this.w } : {}) }; this.haz.push(x); return x; }
  /** The boss's body: `once` seconds of a gesture (0 = until the next one). */
  pose(anim: string, dur = 0, face?: number) { const b = this.boss; b.anim = anim; b.a0 = this.t; b.once = dur ? this.t + dur : 0; b.loop = !dur; if (face !== undefined) b.face = face; }
  go(x: number, y: number, v: number) { const [a, c] = this.clip(x, y, this.def.body); this.boss.goal = { x: a, y: c, v }; }
  blink(x: number, y: number) { const b = this.boss, [a, c] = this.clip(x, y, this.def.body); this.ev.push({ k: 'blink', x: b.x, y: b.y, x2: a, y2: c }); b.x = a; b.y = c; b.goal = null; b.face = this.aim(); }
  boom(look: string, x: number, y: number, r?: number) { this.ev.push({ k: 'boom', look, x, y, r }); }
  // ---- short ways to set an attack (the move is the one being used unless `o.move` says otherwise)
  private get mv(): string { return this.cur?.act.move ?? 'tackle'; }
  circ(look: string, x: number, y: number, r: number, tell: number, dmg: number, o: Partial<HazIn> = {}) { return this.add({ k: 'circle', look, move: this.mv, x, y, r, tell, live: 0.24, dmg, ...o }); }
  line(look: string, x: number, y: number, a: number, w: number, tell: number, dmg: number, o: Partial<HazIn> = {}) { return this.add({ k: 'line', look, move: this.mv, x, y, a, w, len: 560, tell, live: 0.3, dmg, ...o }); }
  cone(look: string, a: number, half: number, r: number, tell: number, dmg: number, o: Partial<HazIn> = {}) { return this.add({ k: 'cone', look, move: this.mv, x: this.boss.x, y: this.boss.y, a, half, r, tell, live: 0.2, dmg, ...o }); }
  ring(look: string, x: number, y: number, tell: number, dmg: number, o: Partial<HazIn> = {}) { return this.add({ k: 'ring', look, move: this.mv, x, y, r0: 16, rv: 138, w: 16, tell, live: 2.8, dmg, ...o }); }
  arc(look: string, a: number, half: number, tell: number, dmg: number, o: Partial<HazIn> = {}) { return this.add({ k: 'ring', look, move: this.mv, x: this.boss.x, y: this.boss.y, a, half, r0: 16, rv: 220, w: 15, tell, live: 0.9, dmg, ...o }); }
  shot(look: string, x: number, y: number, a: number, v: number, r: number, dmg: number, o: Partial<HazIn> = {}) { return this.add({ k: 'shot', look, move: this.mv, x, y, r, vx: Math.cos(a) * v, vy: Math.sin(a) * v, tell: 0, live: 4.4, dmg, ...o }); }
  fan(look: string, n: number, spread: number, a: number, v: number, r: number, dmg: number, o: Partial<HazIn> = {}) { for (let i = 0; i < n; i++) this.shot(look, o.x ?? this.boss.x, o.y ?? this.boss.y, a + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), v, r, dmg, o); }
  around(look: string, n: number, v: number, r: number, dmg: number, o: Partial<HazIn> = {}, off = this.rnd(0, TAU), gap = 0) { for (let i = 0; i < n - gap; i++) this.shot(look, o.x ?? this.boss.x, o.y ?? this.boss.y, off + (i / n) * TAU, v, r, dmg, o); }
  wall(look: string, a: number, gaps: { p: number; w: number }[], tell: number, dmg: number, o: Partial<HazIn> = {}) { const far = (Math.abs(Math.cos(a)) > 0.5 ? this.def.rx : this.def.ry) + 26, v = o.rv ?? 150; return this.add({ k: 'wall', look, move: this.mv, x: 0, y: 0, a, r0: -far, rv: v, w: 24, gaps, tell, live: (far * 2) / v, dmg, ...o }); }
  field(look: string, safe: { x: number; y: number; r: number }[], tell: number, dmg: number, o: Partial<HazIn> = {}) { return this.add({ k: 'field', look, move: this.mv, x: 0, y: 0, safe, tell, live: 0.4, dmg, ...o }); }
  /** `n` places to stand, spread round the ground. */
  safes(n: number, r: number, lo = 0.4, hi = 0.75) { const out: { x: number; y: number; r: number }[] = [], o = this.rnd(0, TAU); for (let i = 0; i < n; i++) { const [x, y] = this.ell(o + (i / n) * TAU + this.rnd(-0.3, 0.3), this.rnd(lo, hi)); out.push({ x, y, r }); } return out; }
  /** Gaps of a wall coming along `a`: `n` of them, spread over its breadth. */
  gaps(a: number, n: number, w: number) { const side = Math.abs(Math.cos(a)) > 0.5 ? this.def.ry : this.def.rx, o = this.rnd(0, 1); return Array.from({ length: n }, (_, i) => ({ p: (((o + i / n) % 1) * 2 - 1) * side * 0.72, w })); }
  /** A place of the ground by angle and share of the way out. */
  ell(a: number, k: number): [number, number] { return [Math.cos(a) * k * (this.def.rx - this.shrink), Math.sin(a) * k * (this.def.ry - this.shrink * 0.8)]; }
  /** Where the trainer will be in `t` seconds, kept on the ground. */
  lead(t = 0.35, m = 8): [number, number] { const h = this.hero; return this.clip(h.x + h.vx * t, h.y + h.vy * t, m); }
  near(d: number, a = this.rnd(0, TAU)): [number, number] { const h = this.hero; return this.clip(h.x + Math.cos(a) * d, h.y + Math.sin(a) * d * 0.9, this.def.body); }
  get side() { return this.rng.next() < 0.5 ? -1 : 1; }
  /** The boss runs along a line shown first (`len` far, or to the trainer and `past` beyond); answers how long it takes. */
  rush(c: Script, t: number, o: { look: string; tell?: number; v?: number; w?: number; dmg: number; len?: number; past?: number; a?: () => number; anim?: string; lead?: number; done?: () => void }) {
    const tell = o.tell ?? 0.7, v = o.v ?? 430, w = o.w ?? this.def.body * 2;
    c.at(t, () => {
      const b = this.boss, a = o.a?.() ?? this.aim(o.lead ?? 0.2), l = o.len ?? this.dist() + (o.past ?? 90), [x, y] = this.clip(b.x + Math.cos(a) * l, b.y + Math.sin(a) * l, this.def.body * 0.6), d = hyp(x - b.x, y - b.y), q = Math.atan2(y - b.y, x - b.x);
      this.pose('charge', tell, q); this.line(o.look, b.x, b.y, q, w, tell, 0, { len: d, live: 0.05, warn: { dmg: o.dmg, live: d / v + 0.1 } });
      c.at(t + tell, () => { this.pose(o.anim ?? 'attack', d / v + 0.15, q); b.goal = { x, y, v }; this.circ('body', b.x, b.y, w / 2 + 2, 0, o.dmg, { on: true, live: d / v + 0.04 }); });
      if (o.done) c.at(t + tell + d / v + 0.03, o.done);
    });
    return t + tell + 0.75;
  }
  /** Something to strike down. */
  thing(look: string, x: number, y: number, hp: number, life: number, pop?: Thing['pop'], o: Partial<Thing> = {}) { const t: Thing = { id: -this.n++, x, y, look, hp, max: hp, until: this.t + life, born: this.t, flash: 0, ...(pop ? { pop } : {}), ...o }; this.things.push(t); return t; }
  up() { this.boss.airTo = 1; } down() { this.boss.airTo = 0; }
  gust(a: number, v: number, t: number) { this.wind = { x: Math.cos(a) * v, y: Math.sin(a) * v, until: this.t + t }; }
  /** The nearest standing place on the ground (an ellipse, smaller as the fight goes on). */
  clip(x: number, y: number, m = BODY): [number, number] {
    const rx = this.def.rx - this.shrink - m, ry = this.def.ry - this.shrink * 0.8 - m, d = hyp(x / rx, y / ry);
    return d <= 1 ? [x, y] : [x / d, y / d];
  }
  /** A random place on the ground, `far` from the hero at least. */
  spot(m = 30, far = 0): [number, number] {
    for (let i = 0; i < 12; i++) { const a = this.rnd(0, TAU), r = Math.sqrt(this.rnd()), x = Math.cos(a) * r * (this.def.rx - this.shrink - m), y = Math.sin(a) * r * (this.def.ry - this.shrink * 0.8 - m); if (i === 11 || hyp(x - this.hero.x, y - this.hero.y) >= far) return [x, y]; }
    return [0, 0];
  }
  /** Is this one of the crew up and fighting? */
  get stands() { return true; }
  get mon() { return this.team[this.act]!; }
  onIsle(x: number, y: number) { return this.isles.some(s => hyp(x - s.x, y - s.y) < s.r); }
  wet(x: number, y: number) { return this.water > 0.5 && !this.onIsle(x, y); }
  bossSide(): Side { const b = this.boss; return sideOf(this.bossMon, b.hp, b.boosts, { species: b.form, item: '', ability: species(b.form).abilities['0'], ...(b.ail?.k === 'brn' ? { status: 'brn' } : {}) }); }
  allySide(a: Ally): Side { return sideOf(a.mon, a.hp, a.boosts, { species: a.form, ...(a.form !== a.mon.species ? { ability: Dex.toID(species(a.form).abilities['0']) } : {}) }); }
  protected calcOpts() { return { weather: this.weather }; }

  // ---- one step
  brainStep() { this.ev = []; this.t += DT; this.stepBoss(); this.stepThings(); this.stepHaz(); }
  /** (brain) That game's heroes struck a thing down / struck a copy. */
  breakThing(id: number) { const t = this.things.find(q => q.id === id); if (!t) return; this.things = this.things.filter(q => q !== t); this.ev.push({ k: 'crack', x: t.x, y: t.y, look: t.look, broke: true }); t.pop?.(this, t); }
  hitClone(id: number) { const c = this.clones.find(q => q.id === id); if (c) this.popClone(c); }
  step(i: Input) {
    this.ev = [];
    if (this.over) return;
    this.t += DT;
    if (this.intro > 0) { this.intro -= DT; this.boss.face = this.aim(); this.stepAllies({ mx: 0, my: 0 }); return; }
    this.stepHero(i); this.stepOrders(i); this.stepAllies(i); this.stepFly(); this.stepBoss(); this.stepThings(); this.stepHaz();
    if (this.boss.hp <= 0 && !this.over) { this.over = 'win'; this.haz = []; this.fly = []; this.clones = []; this.things = []; this.dark = 0; this.wind = null; this.boss.air = 0; this.boss.gone = false; this.pose('hurt'); this.ev.push({ k: 'win' }); }
    else if (this.hero.hp <= 0 && !this.over) { this.over = 'lose'; this.ev.push({ k: 'lose', why: 'hero' }); }
    else if (this.team.every(a => a.hp <= 0) && !this.over) { this.over = 'lose'; this.ev.push({ k: 'lose', why: 'mons' }); }
  }
  protected stepHero(i: Input) {
    const h = this.hero; h.inv = Math.max(0, h.inv - DT); h.rcd = Math.max(0, h.rcd - DT); h.slow = Math.max(0, h.slow - DT); h.hurt = Math.max(0, h.hurt - DT); this.guard = Math.max(0, this.guard - DT);
    let mx = i.mx, my = i.my; const l = hyp(mx, my); if (l > 1) { mx /= l; my /= l; }
    if (h.roll > 0) { h.roll -= DT; const k = clamp(h.roll / ROLL_T + 0.35, 0.45, 1); h.vx = h.rx * ROLL_V * k; h.vy = h.ry * ROLL_V * k; }
    else {
      if (i.roll && h.rcd <= 0) { const d = l > 0.2 ? Math.atan2(my, mx) : h.face; h.rx = Math.cos(d); h.ry = Math.sin(d); h.face = d; h.roll = ROLL_T; h.rcd = ROLL_T + ROLL_CD; this.ev.push({ k: 'roll', x: h.x, y: h.y }); }
      else {
        const v = RUN * (h.slow > 0 ? 0.58 : 1) * (this.heavy > this.t ? 0.76 : 1) * (this.wet(h.x, h.y) ? 0.74 : 1), k = Math.min(1, DT * (l > 0.05 ? 15 : 19));
        h.vx += (mx * v - h.vx) * k; h.vy += (my * v - h.vy) * k;
        if (l > 0.2) h.face = Math.atan2(my, mx);
      }
    }
    let px = 0, py = 0;
    for (const z of this.haz) if (z.pull && lit(z)) { const dx = z.x - h.x, dy = z.y - h.y, d = hyp(dx, dy); if (d < z.pullR! && d > 4) { const f = z.pull * (1 - 0.45 * d / z.pullR!) * (h.roll > 0 ? 0.2 : 1); px += (dx / d) * f; py += (dy / d) * f; } }
    if (this.wind && this.t < this.wind.until) { const f = h.roll > 0 ? 0.35 : 1; px += this.wind.x * f; py += this.wind.y * f; }
    let x = h.x + (h.vx + px) * DT, y = h.y + (h.vy + py) * DT;
    const b = this.boss;   // the boss's body is in the way (not while rolling)
    if (!b.gone && b.air < 0.3 && (!b.goal || b.goal.v < 200) && h.roll <= 0 && !this.clones.length) { const dx = x - b.x, dy = (y - b.y) * 1.25, d = hyp(dx, dy), m = this.def.body * 0.8 + BODY; if (d < m && d > 0.01) { x = b.x + (dx / d) * m; y = b.y + (dy / d) * m / 1.25; } }
    [h.x, h.y] = this.clip(x, y);
  }
  protected hurtHero(z: Haz) {
    const h = this.hero, key = this.w ? `hero${this.w}` : 'hero', last = z.hit.get(key);
    if (last !== undefined && (!z.tick || this.t - last < z.tick)) return;
    if (h.roll > ROLL_T - ROLL_SAFE) { if (last === undefined) { z.hit.set(key, z.tick ? this.t - z.tick + 0.35 : this.t); this.dodges++; if (z.dmg > 0) { this.fill(z.tick ? 1 : 7); this.ev.push({ k: 'dodge', x: h.x, y: h.y }); } } return; }
    if (z.slow) h.slow = Math.max(h.slow, z.slow);
    if (z.dmg <= 0 || h.inv > 0) return;
    z.hit.set(key, this.t);
    if (this.guard > 0) { this.ev.push({ k: 'guard', x: h.x, y: h.y }); h.inv = 0.4; return; }
    const n = Math.round(Math.min(this.heroCap, z.dmg * HERO_HURT * this.pow * (this.hard ? 1.25 : 1)) * this.defK);
    h.hp = Math.max(0, h.hp - n); h.inv = z.tick ? 0.45 : HURT_INV; h.hurt = z.tick ? 0.12 : 0.3; this.hits++;
    if (!z.tick) { const d = hyp(h.x - z.x, h.y - z.y) || 1; h.vx = ((h.x - z.x) / d) * 120; h.vy = ((h.y - z.y) / d) * 120; }
    this.ev.push({ k: 'hurt', n, x: h.x, y: h.y, type: Dex.moves.get(z.move).type });
    if (!this.mon.order) this.hurtMon(this.mon, z, 0.6);   // a Pokemon at the trainer's side shares the blow
    if (h.hp <= 0) this.fell();
  }
  /** The trainer has no strength left (alone: the fight is lost, see `step`). */
  protected fell() { /* raid.ts */ }
  protected hurtMon(a: Ally, z: Haz, k = 1) {
    if (a.hp <= 0) return;
    const key = this.w ? `mon${this.w}.${this.act}` : `mon${this.act}`, last = z.hit.get(key); if (last !== undefined && (!z.tick || this.t - last < z.tick * 1.5)) return; z.hit.set(key, this.t);
    if (this.guard > 0 || z.dmg <= 0) return;
    const r = blow(z.move, this.bossSide(), this.allySide(a), this.calcOpts(), () => this.rng.next()), n = Math.min(this.monCap, r.share * MON_HURT * this.pow * this.defK * this.monK * k * (z.tick ? 0.3 : 1) * (this.hard ? 1.2 : 1));
    if (n <= 0) return;
    const full = a.hp >= 1; a.hp = Math.max(0, a.hp - n); a.flash = 0.18; if (a.hp <= 0 && full && a.sash) { a.hp = 0.01; a.sash = false; }
    if (a.hp > 0 && a.hp <= 0.5 && a.berry) { a.berry = false; a.hp += 0.25; this.ev.push({ k: 'heal', x: a.x, y: a.y, n: 25, who: 'mon' }); }
    this.ev.push({ k: 'monhurt', n: Math.max(1, Math.round(n * 100)), x: a.x, y: a.y, eff: r.eff });
    if (!a.order || a.order.gone) { a.anim = 'hurt'; a.a0 = this.t; }
    if (a.hp <= 0) this.faint(a);
  }
  protected faint(a: Ally) {
    a.order = null; a.boosts = {}; this.ev.push({ k: 'faint', i: this.act }); this.endMega();
    const next = this.team.findIndex(x => x.hp > 0); if (next >= 0) this.swap(next, true);
  }
  protected swap(n: number, forced = false) {
    const from = this.act, a = this.team[from]!, b = this.team[n]; if (!b || n === from || b.hp <= 0 || (!forced && this.swapCd > 0)) return;
    if (!forced) this.endMega();
    a.out = false; a.order = null; a.boosts = {}; a.buffT = 0; this.act = n; b.out = true; b.order = null; b.x = this.hero.x; b.y = this.hero.y + 14; b.anim = 'idle'; b.a0 = this.t; this.swapCd = SWAP_CD;
    this.ev.push({ k: 'swap', i: n, from });
  }
  protected endMega() { if (this.mega > 0) { this.mega = 0; for (const a of this.team) a.form = a.mon.species; } }
  fill(n: number) { if (this.mega <= 0 && this.surge <= 0) this.gauge = Math.min(GAUGE, this.gauge + n); }
  /** The Mega Evolution the active Pokemon's held stone allows. */
  megaForm(a = this.mon): string | null {
    const it = Dex.items.get(a.mon.item ?? '') as unknown as { megaStone?: Record<string, string> | string; megaEvolves?: string }, st = it.megaStone;
    if (!st) return null;
    const own = species(a.mon.species), f = typeof st === 'string' ? (it.megaEvolves === own.name || it.megaEvolves === own.baseSpecies ? st : null) : st[own.name] ?? null;
    return f ? species(f).id : null;
  }
  protected stepOrders(i: Input) {
    this.swapCd = Math.max(0, this.swapCd - DT); this.surge = Math.max(0, this.surge - DT);
    if (this.mega > 0) { this.mega -= DT; if (this.mega <= 0) { this.mega = 0.001; this.endMega(); } }
    for (const a of this.team) { for (let k = 0; k < 4; k++) a.cds[k] = Math.max(0, a.cds[k]! - DT * (a.out ? this.surge > 0 ? 1.7 : 1 : 0.7)); if (a.buffT > 0 && (a.buffT -= DT) <= 0) a.boosts = {}; a.flash = Math.max(0, a.flash - DT); }
    if (this.own > 0 && (this.own -= DT) <= 0) this.weather = this.def.weather?.[this.boss.phase] ?? '';
    if (i.swap !== undefined && i.swap !== null) this.swap(i.swap);
    if (i.mega && this.gauge >= GAUGE && this.mon.hp > 0) {
      const f = this.megaForm(), a = this.mon; this.gauge = 0; if (f) { this.mega = MEGA_T; a.form = f; } else this.surge = SURGE_T;
      a.cds = a.cds.map(() => 0); this.ev.push({ k: 'mega', form: f, x: a.x, y: a.y });
    }
    if (i.heal && this.heals > 0 && (this.hero.hp < TRAINER_HP || this.mon.hp < 1)) {
      this.heals--; const a = this.mon; this.hero.hp = Math.min(TRAINER_HP, this.hero.hp + 35); a.hp = Math.min(1, a.hp + 0.5);
      this.ev.push({ k: 'heal', x: this.hero.x, y: this.hero.y, n: 35, who: 'hero' }, { k: 'heal', x: a.x, y: a.y, n: 50, who: 'mon' });
    }
    const a = this.mon;
    if (i.order !== undefined && i.order !== null && a.hp > 0 && !a.order) {
      const m = a.moves[i.order];
      if (!m) return;
      if (a.cds[i.order]! > 0) return;
      if (m.none) { this.ev.push({ k: 'no', text: '이 싸움에서는 쓸 수 없는 기술이다.' }); return; }
      const to = this.target(i.aim ?? null);
      if (m.way !== 'self' && to === null) { this.ev.push({ k: 'no', text: '지금은 공격이 닿지 않는다!' }); return; }
      a.order = { slot: i.order, m, t: 0, hits: m.hits, next: 0, gone: false, to: to ?? 0, bx: a.x, by: a.y }; a.cds[i.order] = m.cd;
      a.anim = m.way === 'touch' ? 'attack' : m.bp ? 'shoot' : 'charge'; a.a0 = this.t;
      this.ev.push({ k: 'order', move: m.id, way: m.way, x: a.x, y: a.y, type: m.type });
    }
  }
  /** What an order goes for: 0 = the boss itself, else a copy; the one nearest to where the player points (else to the trainer). */
  private target(aim: { x: number; y: number } | null): number | null {
    const T = this.things, off = this.boss.gone || this.boss.air > 0.4;
    if (T.length && !this.clones.length) { const q = aim ?? this.hero, l = [...T.map(t => ({ id: t.id, d: hyp(t.x - q.x, t.y - q.y) })), ...(off ? [] : [{ id: 0, d: hyp(this.boss.x - q.x, this.boss.y - q.y) * (aim ? 1 : 1.3) }])].sort((u, v) => u.d - v.d); return l[0]!.id; }
    if (off) return null;
    if (!this.clones.length) return 0;
    const p = aim ?? this.hero, l = [...this.clones].sort((u, v) => hyp(u.x - p.x, u.y - p.y) - hyp(v.x - p.x, v.y - p.y));
    return l[0]!.id;
  }
  private at(to: number): { x: number; y: number } { const c = to < 0 ? this.things.find(q => q.id === to) : to ? this.clones.find(q => q.id === to) : null; return c ?? this.boss; }
  protected get away() { return this.boss.gone || this.boss.air > 0.4; }
  protected stepAllies(_i: Input) {
    const a = this.mon, h = this.hero, o = a.order; if (a.hp <= 0) return;
    if (!o) {   // at the trainer's side, a little behind
      const bx = h.x - Math.cos(h.face) * 20 + Math.sin(h.face) * 10, by = h.y - Math.sin(h.face) * 16 + 8, dx = bx - a.x, dy = by - a.y, d = hyp(dx, dy);
      if (d > 6) { const v = Math.min(d * 5, 260); a.x += (dx / d) * v * DT; a.y += (dy / d) * v * DT; if (d > 10) a.face = Math.atan2(dy, dx); if (a.anim !== 'walk') { a.anim = 'walk'; a.a0 = this.t; } }
      else { a.face = Math.atan2(this.boss.y - a.y, this.boss.x - a.x); if (a.anim !== 'idle' && !(a.anim === 'hurt' && this.t - a.a0 < 0.35)) { a.anim = 'idle'; a.a0 = this.t; } }
      return;
    }
    o.t += DT; const p = this.at(o.to), dx = p.x - a.x, dy = p.y - a.y, d = hyp(dx, dy) || 1, m = o.m;
    if (m.way !== 'self') a.face = Math.atan2(dy, dx);
    if (o.gone) { if (o.t > o.next) a.order = null; return; }
    if (o.to < 0 ? !this.things.some(q => q.id === o.to) : this.away && m.way !== 'self') { a.order = null; a.cds[o.slot] = 0.8; return; }
    const reach = m.way === 'touch' ? this.def.body + 8 : m.way === 'burst' ? 86 : 1e9;
    if (d > reach && m.way !== 'self') { const v = m.way === 'touch' ? 330 : 220; a.x += (dx / d) * Math.min(v * DT, d - reach); a.y += (dy / d) * Math.min(v * DT, d - reach); }
    if (o.t < m.wind || (d > reach + 4 && m.way !== 'self') || this.t < o.next) return;
    // the blow
    if (m.way === 'self') { this.useSelf(a, m); o.gone = true; o.next = o.t + 0.2; return; }
    const opts = this.calcOpts(), r = m.bp ? blow(m.id, this.allySide(a), this.bossSide(), opts, () => this.rng.next()) : { share: 0, crit: false, eff: 1 }, last = --o.hits <= 0;
    const f: Flying = { w: this.w, x: a.x, y: a.y, m, share: (r.share / m.hits) * (this.surge > 0 ? 1.3 : 1) * this.atkK, crit: r.crit, eff: r.eff, to: o.to, t: 0, v: m.way === 'shot' ? 330 : 0, last };
    if (m.way === 'shot') this.fly.push(f); else this.land(f, a);
    o.next = this.t + 0.12;
    if (last) { o.gone = true; o.next = o.t + 0.22; if (m.self && m.bp) this.stages(a, m.self); if (Dex.moves.get(m.id).selfdestruct) { a.hp = 0; this.faint(a); } }
  }
  private stages(a: Ally, s: NonNullable<LMove['self']>) { for (const [k, n] of Object.entries(s)) a.boosts[k] = clamp((a.boosts[k] ?? 0) + n!, -2, 2); a.buffT = BUFF_T; }
  private useSelf(a: Ally, m: LMove) {
    if (m.self) { this.stages(a, m.self); this.ev.push({ k: 'say', text: '능력이 올라갔다!' }); }
    if (m.heal) { a.hp = Math.min(1, a.hp + m.heal); this.ev.push({ k: 'heal', x: a.x, y: a.y, n: Math.round(m.heal * 100), who: 'mon' }); }
    if (m.guard) { this.guard = m.guard; this.ev.push({ k: 'guard', x: this.hero.x, y: this.hero.y }); }
    if (m.weather) { this.weather = m.weather; this.own = 20; }
  }
  protected stepFly() {
    const was = this.w; for (const f of this.fly) { this.w = f.w; f.t += DT; const p = this.at(f.to), dx = p.x - f.x, dy = p.y - 10 - f.y, d = hyp(dx, dy); if (f.to < 0 ? !this.things.some(q => q.id === f.to) : this.away && !f.to) { f.t = 9; continue; } if (d < f.v * DT + this.def.body * 0.5) { this.land(f, this.mon); f.t = 9; } else { f.x += (dx / d) * f.v * DT; f.y += (dy / d) * f.v * DT; } }
    this.w = was; this.fly = this.fly.filter(f => f.t < 6);
  }
  protected land(f: Flying, a: Ally) {
    if (f.to < 0) { this.strike(f, a); return; }
    const b = this.boss, m = f.m, c = f.to ? this.clones.find(q => q.id === f.to) : undefined, p = c ?? b;
    if (c) { this.ev.push({ k: 'hit', x: p.x, y: p.y, n: 0, crit: false, eff: 1, type: m.type, way: m.way, clone: !c.real, last: f.last }); this.popClone(c); if (!c.real) return; }
    if (this.away) return;
    if (b.safe > 0 || (b.ward && this.t < b.ward.until && m.bp && Math.abs(wrap(Math.atan2(a.y - b.y, a.x - b.x) - b.face)) < b.ward.half)) { this.ev.push({ k: 'hit', x: b.x, y: b.y, n: 0, crit: false, eff: 0, type: m.type, way: m.way, last: f.last }); return; }
    if (m.bp) {
      const share = (f.share * (b.exposed > 0 ? EXPOSED : 1)) / (this.hpk * (this.hard ? 1.2 : 1)) * (b.dr && this.t < b.dr.until ? b.dr.k : 1), n = Math.round(f.share * (b.exposed > 0 ? EXPOSED : 1) * (b.dr && this.t < b.dr.until ? b.dr.k : 1) * 100);
      b.hp = Math.max(0, b.hp - this.takes(share)); b.flash = 0.09; this.dealt += share; this.fill(share * 150);
      if (m.drain > 0) { a.hp = Math.min(1, a.hp + f.share * m.drain * 0.5); }
      this.ev.push({ k: 'hit', x: b.x, y: b.y, n, crit: f.crit, eff: f.share ? this.effOf(m, a) : 0, type: m.type, way: m.way, last: f.last });
    } else this.ev.push({ k: 'hit', x: b.x, y: b.y, n: 0, crit: false, eff: 1, type: m.type, way: m.way, last: true });
    if (f.last && m.foe) { for (const [k, n] of Object.entries(m.foe)) b.boosts[k] = clamp((b.boosts[k] ?? 0) + n!, -2, 2); b.boostT = 20; }
    if (f.last && m.ail && !b.ail && b.ailCd <= 0 && this.rng.next() < (m.ailChance ?? 1)) {
      const types = species(b.form).types, no = m.ail === 'brn' ? types.includes('Fire') : m.ail === 'par' ? types.includes('Electric') || (m.type === 'Electric' && types.includes('Ground')) : m.ail === 'psn' ? types.includes('Poison') || types.includes('Steel') : false;
      if (!no) { b.ail = { k: m.ail, t: m.ail === 'slow' ? 4 : 9 }; this.ev.push({ k: 'say', text: m.ail === 'brn' ? '화상을 입었다!' : m.ail === 'par' ? '마비되어 움직임이 둔해졌다!' : m.ail === 'psn' ? '독에 걸렸다!' : '움직임이 느려졌다!' }); }
    }
  }
  /** How much of a blow goes to its HP (a raid's shell takes it first). */
  protected takes(share: number) { return share; }
  /** (레이드) The next moment of a script: whom it is for. */
  protected turn(_first: boolean) { /* raid.ts */ }
  private strike(f: Flying, a: Ally) {
    const t = this.things.find(q => q.id === f.to); if (!t || !f.m.bp) return;
    t.hp -= Math.max(0.35, Math.min(1.5, f.share * 3.2)) / f.m.hits + (f.last ? 0.001 : 0); t.flash = 0.1; this.fill(1.5); void a;
    const broke = t.hp <= 0; this.ev.push({ k: 'hit', x: t.x, y: t.y, n: 0, crit: false, eff: 1, type: f.m.type, way: f.m.way, last: f.last, clone: true }, { k: 'crack', x: t.x, y: t.y, look: t.look, broke });
    if (broke) { this.things = this.things.filter(q => q !== t); this.fill(4); t.pop?.(this, t); }
  }
  protected stepThings() { for (const t of [...this.things]) { t.flash = Math.max(0, t.flash - DT); t.mv?.(t, DT, this); if (this.t >= t.until) { this.things = this.things.filter(q => q !== t); t.end?.(this, t); } } }
  effOf(m: LMove, a: Ally): number { const ts = typesOf(this.bossSide()); void a; let e = 1; for (const t of ts) { if (!Dex.getImmunity(m.type, t)) return 0; e *= 2 ** Dex.getEffectiveness(m.type, t); } return e; }
  private popClone(c: Clone) {
    this.ev.push({ k: 'pop', x: c.x, y: c.y, real: c.real });
    if (c.real) { this.clones = []; this.breakOff(); this.expose(2.6); return; }
    this.clones = this.clones.filter(q => q !== c);
    const n = 8, o = this.rnd(0, TAU); for (let i = 0; i < n; i++) { const a = o + (i / n) * TAU; this.add({ k: 'shot', look: this.def.look ? `orb.${this.def.look}` : 'psyshot', move: this.def.acts[0]!.move, x: c.x, y: c.y, r: 5, vx: Math.cos(a) * 105, vy: Math.sin(a) * 105, tell: 0.25, live: 2.4, dmg: 14 }); }
  }
  expose(t: number) { this.boss.exposed = t; this.boss.rest = t + 0.4; this.pose('hurt'); this.fill(14); this.ev.push({ k: 'expose', t }); }
  /** Stops the attack under way: nothing more comes, what is only announced is gone. */
  breakOff() { this.cur = null; this.haz = this.haz.filter(h => lit(h) && h.k !== 'line' && !h.on); this.clones = []; this.boss.goal = null; this.boss.gone = false; this.boss.z = 0; this.boss.airTo = 0; this.boss.ward = null; this.boss.dr = null; this.things = []; this.wind = null; this.dark = 0; this.heavy = 0; }
  protected stepBoss() {
    const b = this.boss, d = this.def; b.flash = Math.max(0, b.flash - DT); b.safe = Math.max(0, b.safe - DT); b.ailCd = Math.max(0, b.ailCd - DT); if (b.boostT > 0 && (b.boostT -= DT) <= 0) b.boosts = {};
    if (b.once && this.t >= b.once) { b.once = 0; b.anim = 'idle'; b.a0 = this.t; b.loop = true; }
    b.air += clamp(b.airTo - b.air, -DT * 3.4, DT * 2.6); if (b.lookT > 0 && (b.lookT -= DT) <= 0) b.look = null;
    let rate = this.rateK;
    if (b.ail) { if (b.ail.k === 'psn') b.hp = Math.max(0.001, b.hp - 0.0035 * DT); else if (b.ail.k === 'brn') b.hp = Math.max(0.001, b.hp - 0.0018 * DT); else rate = b.ail.k === 'par' ? 0.84 : 0.7; if ((b.ail.t -= DT) <= 0) { b.ail = null; b.ailCd = 18; } }
    const sh = d.shrink?.[b.phase] ?? 0; if (this.shrink < sh) this.shrink = Math.min(sh, this.shrink + 14 * DT);
    if (this.isles.length && this.water < 1) this.water = Math.min(1, this.water + DT * 0.6);
    // a new phase
    const want = b.hp <= 1 / 3 ? 2 : b.hp <= 2 / 3 ? 1 : 0;
    if (want > b.phase) {
      b.phase++; this.breakOff(); this.haz = []; b.exposed = 0; b.ail = null; b.boosts = {}; b.safe = 2.6; b.rest = 2.7; b.form = d.forms[b.phase]!; this.bossMon = { ...this.bossMon }; this.bigT = 0; b.hp = (3 - b.phase) / 3;
      if (this.own <= 0) this.weather = d.weather?.[b.phase] ?? ''; this.phased(); this.pose('roar', 2.2, this.aim()); d.onPhase?.(this, b.phase); this.ev.push({ k: 'phase', n: b.phase }); return;
    }
    if (b.goal) { const dx = b.goal.x - b.x, dy = b.goal.y - b.y, l = hyp(dx, dy), v = b.goal.v * DT; if (l <= v) { b.x = b.goal.x; b.y = b.goal.y; b.goal = null; } else { b.x += (dx / l) * v; b.y += (dy / l) * v; } }
    if (b.exposed > 0) { b.exposed -= DT; if (b.exposed <= 0) { b.exposed = 0; this.pose('idle'); } return; }
    if (this.cur) {
      const c = this.cur, was = c.t; c.t += DT * rate;
      for (const e of c.s.list) if (e.t > was && e.t <= c.t && this.cur === c) { this.turn(false); e.fn(); }
      if (this.cur === c && c.t >= c.end) { this.cur = null; b.goal = null; b.airTo = 0; /* whatever the script forgot: nobody stays out of reach between two attacks */ b.rest = c.act.rest * [1, 0.85, 0.7][b.phase]! * this.restK; this.pose('idle'); if (c.act.big) this.expose(4.6); }
      return;
    }
    b.rest -= DT * rate; this.bigT += DT;
    if (!b.goal || b.rest > 0) { b.face = this.aim(); d.drift(this); const w = b.goal ? 'walk' : 'idle'; if (b.anim !== w && !b.once) { b.anim = w; b.a0 = this.t; b.loop = true; } }
    if (b.rest <= 0) this.choose();
  }
  protected choose() {
    const b = this.boss, all = this.def.acts.filter(a => a.phases.includes(b.phase) && (!a.when || a.when(this))), big = all.find(a => a.big);
    let act: Act | undefined;
    if (big && this.bigT > (this.used.get(big.id) ? 34 : 10) * this.bigK) act = big;
    else { const l = all.filter(a => !a.big && a.id !== this.lastId), sum = l.reduce((s, a) => s + a.w / (1 + (this.used.get(a.id) ?? 0) * 0.35), 0); let r = this.rng.next() * sum; act = l.find(a => (r -= a.w / (1 + (this.used.get(a.id) ?? 0) * 0.35)) <= 0) ?? l[0]; }
    if (!act) { b.rest = 0.5; return; }
    if (act.big) this.bigT = 0;
    this.start(act);
  }
  /** (레이드) What a new phase brings besides. */
  protected phased() { /* raid.ts */ }
  start(act: Act) {
    this.turn(true);
    this.lastId = act.id; this.used.set(act.id, (this.used.get(act.id) ?? 0) + 1); this.boss.goal = null;
    const s = new Script(), c = { act, s, t: -1e-9, end: 0 }; this.cur = c; this.ev.push({ k: 'cast', move: act.show ?? act.move, big: act.big }); s.at(1e-6, () => undefined); c.end = act.run(this, s);
  }
  protected stepHaz() {
    const add: [HazIn, number][] = [], was = this.w;
    for (const z of this.haz) {
      this.w = this.crew[z.who ?? was] ? z.who ?? was : was; /* (the maze's 최종 보스: its attacks name one of the room's two heroes, the brain knows only the one it is after) */ const h = this.hero;
      const before = z.t; z.t += DT;
      if (z.on) { z.x = this.boss.x; z.y = this.boss.y; }
      if (z.track && z.t < z.track) { if (z.k === 'line' || z.k === 'cone' || (z.k === 'ring' && z.half !== undefined)) z.a = Math.atan2(h.y - z.y, h.x - z.x); else { z.x = h.x; z.y = h.y; } }
      if (before < z.tell && z.t >= z.tell) this.ev.push({ k: 'live', h: z });
      if (z.mv && (z.early || lit(z))) z.mv(z, DT, this);
      if (!lit(z)) continue;
      if (z.k === 'shot') {
        if (z.acc) { const k = 1 + z.acc * DT; z.vx = z.vx! * k; z.vy = z.vy! * k; }
        if (z.bend) { const c = Math.cos(z.bend * DT), q = Math.sin(z.bend * DT), vx = z.vx!; z.vx = vx * c - z.vy! * q; z.vy = vx * q + z.vy! * c; }
        if (z.bounce && hyp(z.x / this.def.rx, z.y / this.def.ry) > 1) { const nx = z.x / this.def.rx ** 2, ny = z.y / this.def.ry ** 2, l = hyp(nx, ny), d = (z.vx! * nx + z.vy! * ny) / l; if (d > 0) { z.bounce--; z.vx = z.vx! - (2 * d * nx) / l; z.vy = z.vy! - (2 * d * ny) / l; } }
        if (z.turn) { const v = hyp(z.vx!, z.vy!), c = Math.atan2(z.vy!, z.vx!), n = c + clamp(wrap(Math.atan2(h.y - z.y, h.x - z.x) - c), -z.turn * DT, z.turn * DT); z.vx = Math.cos(n) * v; z.vy = Math.sin(n) * v; }
        z.x += z.vx! * DT; z.y += z.vy! * DT; if (hyp(z.x / (this.def.rx + 60), z.y / (this.def.ry + 60)) > 1) z.t = z.tell + z.live;
      }
      if (z.trail) { const k = Math.floor((z.t - z.tell) / z.trail.every); if (k > z.trail.at) { z.trail.at = k; add.push([z.trail.make(), this.w]); } }
      if (this.brain) continue; // the other game judges whom it hits (and ends a shot that struck)
      for (let k = 0; k < this.crew.length; k++) { this.w = k; if (!this.stands) continue; const o = this.hero, a = this.mon; if (covers(z, o.x, o.y, BODY)) this.hurtHero(z); if (a.order && a.hp > 0 && covers(z, a.x, a.y, BODY)) this.hurtMon(a, z); }
      if (z.k === 'shot' && z.hit.size) z.t = z.tell + z.live;
    }
    for (const [z, k] of add) { this.w = k; this.add(z); }
    this.w = was;
    this.haz = this.haz.filter(z => { const on = z.t < z.tell + z.live; if (!on) this.ev.push({ k: 'end', h: z }); return on; });
  }
}
