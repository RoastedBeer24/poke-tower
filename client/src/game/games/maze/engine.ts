// 시공의 미궁 (owner's call, 2026-12: a roguelite in real time, no tiles, free movement): one room of it. You ARE the Pokemon: walk any way, aim, four moves, roll. 1/60 s steps, seeded, the same
// input gives the same room (tests/maze.test.ts). The attacks' shapes, and the test of who stands in them, are the boss fights' (legend/engine.ts `Haz`, `covers`): what is drawn is what hits.
// Two players: the host runs the whole room; a guest's own World (`guest`) runs only its hero, what is in the air and the foes' last reported places, and judges by itself what hits it (net.ts).
import { covers, lit, wrap, Script, type Haz, type HazIn, type LEvent } from '../../legend/engine';
import { Dex, species } from '../../dex';
import { Rng } from '../../rng';
import { BOONS, GEM, resIn, type GemType } from './boons';
import { BASIC_ARC, BASIC_DASH, BASIC_K, basicK, BASIC_T, edition, mmove, type Ail, type MMove } from './moves';
import { cellXY, clear, dist, flowTo, follow, ray, RH, roomOf, RW, slide, type Flow, type Room } from './rooms';
import { Final, finalsLoaded } from './final';
import { DEVS, type TrialKind } from './devs';
import * as F2 from './feats';

export const DT = 1 / 60, TAU = Math.PI * 2, BODY = 7;
/** How fast an attack already begun can swing after the hero (rad a second): about 45° a second, a 우두머리 a little faster. */
export const TURN = 0.8, TURN_BOSS = 1.15;
/** A 수호하는 정예: the others within `GUARD_R` of it take `GUARD` of the damage. */
export const GUARD = 0.6, GUARD_R = 140;
/** Small foes' wide attacks (waves, big bursts): after one ends, so long until any small foe in the room starts the next (owner's call, 2026-12: several at once left nowhere to stand). */
export const WIDE_GAP = 1.6;
/** How far a 중력의 비석 pulls. Room devices keep to their corner of a room (owner's call, 2026-12: they took too much of it): the widest of them covers about a tenth of the ground. */
export const WELL_R = 70;
/** A blow that touches breaks a small foe's attack off while it is still being wound up (0.7 s): how often for the first move, for the others (a move from afar: never, 0.4 within 0.5 s). Whoever fights up close stands in everything, so this is what they get for it (owner's call, 2026-12). */
export const FLINCH = [0.3, 0.7];
/** Close quarters: for so many seconds after a blow of its own that touches landed, a hero takes this share of the damage (those who fight up close are hit more: `MAZEHERO` shows by how much). */
export const CLOSE: [number, number] = [2, 0.8];
/** a move that raises one's own stats: how long it lasts, how much more one stage of attack does */ export const UP_SECS = 10, UP_ATK = 0.24;
/** What lies on the floor and goes on hurting (pools, clouds, a device's ground; owner's call, 2026-12: they caught too easily and hurt too much): one must stand `FLOOR_IN` s inside it, with one's middle
 *  on the picture itself (no body's width more), before it first does anything, and it hurts `FLOOR_K` of what it says. */
export const FLOOR_IN = 0.3, FLOOR_K = 0.75;
export const lying = (z: Mz) => z.own < 0 && !!z.tick && z.k === 'circle' && !z.on && z.tick < 5;
/** How fast one walks while a move is under way (before it comes out, after): blows let go sooner than what is thrown, so whoever fights up close can step out (owner's call, 2026-12). */
export const ACT_WALK = { blow: [0.55, 0.85], far: [0.45, 0.7] } as const;
export const RUN = 108, ROLL_V = 268, ROLL_T = 0.34, ROLL_SAFE = 0.3, ROLL_CD = 0.75, HURT_INV = 0.7;
const { sin, cos, atan2, hypot, min, max, floor } = Math, clamp = (v: number, a: number, b: number) => max(a, min(b, v));

// ---------------- what a hero brings along (run.ts builds it) ----------------
export interface Build { sp: string; stage: number; moves: (string | null)[]; ups: number[]; gems: Record<string, number>; fus: string[]; items: string[]; ability: string; pow: number; /** its 희귀 주얼 */ rare?: string; /** the coins held as the room began (황금의 주얼) */ gold?: number }
export interface Buff { atk: number; def: number; spe: number }
interface Act { slot: number; m: MMove; t: number; done: boolean; a: number; ad: number; step: number }
export interface Hero {
  /** until when its close-quarters guard holds (`CLOSE`) */ cq?: number; /** 미궁 2.0: what its moves have set up (feats.ts) */ kit?: F2.Kit;
  i: number; b: Build; x: number; y: number; vx: number; vy: number; face: number; hp: number; max: number; inv: number; roll: number; rcd: number; rx: number; ry: number; rolls: number; hurt: number; slow: number;
  cds: number[]; act: Act | null; step: number; stepT: number; dash: { vx: number; vy: number; t: number } | null; buf: { k: number; t: number; a: number; ad: number } | null;
  up: Buff; upT: Buff; veil: number; veilCd: number; armor: number; guard: number; anim: string; a0: number; loop: boolean; flash: number; down: number; raise: number; gone: boolean; aimT: number;
  m: Record<string, number>;      // small counters of the boons, by name
  last: string; dealt: number; took: number; kills: number; dodges: number; remote: boolean; tx?: number; ty?: number;
  /** 메아리의 주얼: the move that comes once more */ echo?: { t: number; slot: number; m: MMove; a: number; ad: number };
}
export interface Status { brn: number; brnT: number; psn: number; psnT: number; wet: number; chill: number; chillT: number; frz: number; seed: number; curse: number; curseD: number; weak: number; par: number; slow: number; atk: number; def: number; spe: number }
export interface Foe {
  id: number; sp: string; d: FoeDef; x: number; y: number; face: number; hp: number; max: number; born: number; anim: string; a0: number; loop: boolean; once: number; cur: { act: FAct; s: Script; t: number; end: number; bx?: number; by?: number; dt?: number } | null; rest: number; tg: number;
  goal: { x: number; y: number; v: number } | null; kx: number; ky: number; stun: number; st: Status; by: number; flash: number; elite: string; phase: number; safe: number; air: number; airTo: number; last: string; mem: Record<string, number>; link: [number, number]; linkCd: number; steam: number; used: Map<string, number>; roam: number; tx?: number; ty?: number;
}
export interface FAct { id: string; move: string; w: number; lo: number; hi: number; rest: number; run: (g: World, c: Script, f: Foe) => number; ph?: number; blind?: boolean; big?: boolean; /** only while this holds */ can?: (g: World, f: Foe) => boolean; /** a small foe's attack that takes much ground (a wave, a big burst): only one of these is under way in a room at a time (`WIDE_GAP`) */ wide?: boolean }
export interface FoeDef { sp: string; hp: number; body: number; walk: number; mode: 'chase' | 'keep' | 'flit' | 'still' | 'circle'; float?: boolean; el: string; cost: number; acts: FAct[]; title?: string; say?: [string, string]; hop?: boolean; /** how far a `keep` one stays off (140) */ keep?: number; /** 소환 · 돌진 · 저격: what it is there for (written over its head) */ role?: 'call' | 'charge' | 'snipe'; /** a 우두머리: how dangerous its attacks are by themselves, next to the others (a run takes it out again) */ sting?: number }
/** An attack: a foe's (`own` < 0) or a hero's. */
export interface Mz extends Haz { own: number; src: number; m?: MMove; slot: number; pw: number; kb: number; type: string; soft?: boolean; pierce?: boolean; seek?: boolean; floor?: boolean; tag?: string; vis?: boolean; who: number; /** a line that follows its target: how far it may reach (its length is measured anew as it turns) */ reach?: number; /** a room device's: its kind (it hurts foes too, `pw` of their health a hit) */ dv?: string; /** (미궁 2.0) both devices have it already */ twin?: boolean; /** a 최종 보스's (final.ts): `fin` = it is drawn as in the boss fights; `ext` = its brain moves it, the room only judges whom it hits (the host's; a guest moves its copy itself, like any other attack) */ fin?: boolean; ext?: boolean }
export type MzIn = Partial<HazIn> & Pick<HazIn, 'k' | 'look' | 'x' | 'y' | 'tell' | 'live' | 'dmg'> & Partial<Pick<Mz, 'm' | 'slot' | 'pw' | 'kb' | 'type' | 'soft' | 'pierce' | 'seek' | 'floor' | 'tag' | 'vis' | 'dv' | 'reach'>>;
export interface Drop { id: number; x: number; y: number; vx: number; vy: number; k: 'coin' | 'berry'; n: number; t: number }
export type Act2 = { k: 'c'; slot: number; a: number; ad: number; step: number; x: number; y: number; full: number; ctr: number } | { k: 'r' | 're'; a: number; x: number; y: number };
/** Something to walk up to: the reward, a door, the spring, the shop. */
export interface Spot { id: string; k: string; x: number; y: number; r: number; on: boolean; tag?: string }
export type MEvent =
  | { k: 'hit'; x: number; y: number; n: number; crit: boolean; eff: number; type: string; by: number; slot: number; dot?: boolean } | { k: 'kill'; x: number; y: number; sp: string; boss: boolean; elite: boolean } | { k: 'spawn'; x: number; y: number; sp: string; t: number }
  | { k: 'live'; h: Mz } | { k: 'end'; h: Mz } | { k: 'cast'; i: number; m: string; slot: number; x: number; y: number; a: number } | { k: 'foecast'; id: number; move: string; big?: boolean } | { k: 'roll'; i: number; x: number; y: number } | { k: 'dodge'; i: number; x: number; y: number }
  | { k: 'hurt'; i: number; n: number; x: number; y: number; type: string } | { k: 'block'; i: number; x: number; y: number } | { k: 'heal'; i: number; n: number; x: number; y: number } | { k: 'down'; i: number } | { k: 'up'; i: number } | { k: 'say'; id: number; text: string }
  | { k: 'fx'; f: string; x: number; y: number; r?: number; x2?: number; y2?: number } | { k: 'coin'; n: number; x: number; y: number } | { k: 'wave'; n: number; of: number } | { k: 'clear' } | { k: 'lose' } | { k: 'phase'; id: number } | { k: 'res'; i: number; type: GemType } | { k: 'link'; x: number; y: number } | { k: 'use'; i: number; id: string } | { k: 'trial'; ok: boolean } | { k: 'legend'; e: LEvent };
export interface Input { mx: number; my: number; aim?: number; ad?: number; roll?: boolean; cast?: number | null; use?: boolean }
export interface Opts { seed: number; pow: number; hpk: number; asc: number; waves: [string, string?][][]; defs: Record<string, FoeDef>; coin: number; quiet?: boolean; gate?: number; /** room devices, by kind */ devs?: string[]; trial?: { k: TrialKind; n: number }; /** the 최종 보스's room: who it is */ final?: string }
/** A 최종 보스's ground as it is now, and what the boss fight shows of the boss (final.ts writes it each step; a guest gets it from the host): the ellipse and how much of it is lost, the wind (px a second), a
 *  heavy air, water and the dry places in it, the dark, the weather; `boss` = its foe, `hid` = not to be seen (gone, or among its copies), `open` = seconds it stands open (blows count for more), `ward` = half the
 *  angle before its face that blows glance off (0 = none), `dr` = the share of a blow that counts, `look` = the element it glows in; `things` = [foe, look, seconds it has stood, seconds it has left] of what it set up, `clones` = [foe, 1 = the true one]. */
export interface Arena { sp: string; rx: number; ry: number; shrink: number; wind: [number, number]; heavy: boolean; water: number; isles: { x: number; y: number; r: number }[]; dark: number; weather: string;
  boss: number; hid: boolean; open: number; ward: number; dr: number; look: string | null; things: [number, string, number, number][]; clones: [number, number][] }
/** In a 최종 보스's room a roll comes back as fast as in the boss fights, for which its attacks were made (a roll every 0.84 s). */
export const ROLL_CD_FINAL = 0.5;
/** Against a 최종 보스 the hero is as hard to hit as the trainer of the boss fights, for whom its attacks were made and tried: a roll is safe this long, a hit leaves it untouchable this long (a tick: this long), and its body is this wide. */
/** How far a roll goes on open ground (its speed dies away: the sum of `ROLL_V` over `ROLL_T`), and 텔레포트 (`psychic3`): no roll at all, the hero is somewhere else at once, whatever stood between.
 * `GONE` = seconds it cannot be seen for, `warps` = has it. */
export const ROLL_LEN = 72, GONE = 0.1, warps = (h: Hero) => bn(h, 'psychic3') > 0;
export const FINAL_SAFE = 0.33, FINAL_INV = 1.1, FINAL_INV_TICK = 0.45, FINAL_BODY = 6;
/** A room device at work: `t` = seconds to its next turn, `a` = the way it points, `on` = until when it is doing something that lasts. */
export interface Dev { k: string; x: number; y: number; t: number; a: number; on: number }
/** A 도전 방's condition: `left` = seconds (time, hold) or damage (clean) still to spare, `ok` = how it ended (null = still open). */
export interface Trial { k: TrialKind; n: number; left: number; ok: boolean | null }

const noSt = (): Status => ({ brn: 0, brnT: 0, psn: 0, psnT: 0, wet: 0, chill: 0, chillT: 0, frz: 0, seed: 0, curse: 0, curseD: 0, weak: 0, par: 0, slow: 0, atk: 0, def: 0, spe: 0 });
const effs = new Map<string, number>();
/** How well a type does against a Pokemon here: gentler than in a battle (x1.4 / x1.8, x0.72 / x0.55, never nothing). */
export function effOf(type: string, sp: string): number { const k = type + sp, g = effs.get(k); if (g !== undefined) return g; let e = 0, no = false; for (const t of species(sp).types) { if (!Dex.getImmunity(type, t)) no = true; e += Dex.getEffectiveness(type, t); } const v = no ? 0.45 : e >= 2 ? 1.8 : e === 1 ? 1.4 : e === 0 ? 1 : e === -1 ? 0.72 : 0.55; effs.set(k, v); return v; }
export function newHero(i: number, b: Build, hp: number, mx: number): Hero {
  return { i, b, x: 0, y: 0, vx: 0, vy: 0, face: -Math.PI / 2, hp, max: mx, inv: 0, roll: 0, rcd: 0, rx: 0, ry: 0, rolls: 0, hurt: 0, slow: 0, cds: [0, 0, 0, 0], act: null, step: 0, stepT: 0, dash: null, buf: null, up: { atk: 0, def: 0, spe: 0 }, upT: { atk: 0, def: 0, spe: 0 },
    veil: 0, veilCd: 0, armor: 0, guard: 0, anim: 'idle', a0: 0, loop: true, flash: 0, down: 0, raise: 0, gone: false, aimT: 0, m: {}, last: '', dealt: 0, took: 0, kills: 0, dodges: 0, remote: false };
}
const lv = (h: Hero, id: string) => h.b.gems[id] ?? 0;
/** The number a boon stands at now (0 = it isn't there). */
export const bn = (h: Hero, id: string) => { const l = lv(h, id); return l ? BOONS[id]!.n[l - 1]! : 0; };
const resOf = (h: Hero, t: GemType) => resIn(h.b.gems, t), rare = (h: Hero, id: string) => h.b.rare === id, ab = (h: Hero, id: string) => h.b.ability === id;
/** How many types its 주얼 are of. */
const kinds = (h: Hero) => new Set(Object.keys(h.b.gems).map(id => BOONS[id]!.type)).size;
const has = (h: Hero, item: string) => h.b.items.includes(item), fus = (h: Hero, f: string) => h.b.fus.includes(f);
export const cdOf = (h: Hero, k: number) => { const m = h.b.moves[k] ? mmove(h.b.moves[k]!) : null; return m ? m.cd * (1 - bn(h, 'psychic4') / 100) * (1 - 0.06 * (h.b.ups[k] ?? 0)) * (rare(h, 'onemove') ? 2 : 1) * (rare(h, 'echo') ? 1.15 : 1) * (has(h, 'choiceband') ? 1.15 : 1) : 1; };

export class World {
  t = 0; rng: Rng; room: Room; heroes: Hero[]; foes: Foe[] = []; haz: Mz[] = []; drops: Drop[] = []; spots: Spot[] = []; ev: MEvent[] = []; o: Opts;
  wave = -1; phase: 'in' | 'fight' | 'clear' | 'open' | 'lost' = 'in'; coins = 0; guest = false; meI = 0; hurts: { id: number; n: number }[] = [];
  me!: Foe; tg!: Hero; log: Act2[] = []; /* what a guest's own hero did, for the host */ private n = 1; private flows = new Map<number, Flow>(); private flowT = 0; private gate = 0; /** until when no small foe starts another wide attack */ wideAt = 0; private births: { t: number; sp: string; elite: string; x: number; y: number }[] = []; private waveT = 0; kills = 0; paused = 0; devs: Dev[] = []; trial: Trial | null = null; private drng: Rng; /** a 최종 보스's room: its brain (the host's only) and its ground as it is now (everybody's) */ final: Final | null = null; arena: Arena | null = null; /** 미궁 2.0: weather, terrain... (none = the first maze) */ w2: F2.W2 | null = edition() === 2 ? F2.newW2() : null; readonly dt = DT; /** 미궁 2.0: what is made now the guest makes for itself too (not told) */ twin = false;
  constructor(room: string, heroes: Hero[], o: Opts, guest = false) {
    if (guest) { this.guest = true; this.n = 1e6; }
    this.room = roomOf(room); this.rng = new Rng(o.seed); this.o = o; this.heroes = heroes; const [sx, sy] = this.room.start;
    heroes.forEach((h, i) => { [h.x, h.y] = slide(this.room.walk, sx + (heroes.length > 1 ? (i ? 14 : -14) : 0), sy, BODY); h.vx = h.vy = 0; h.inv = 1; h.armor = (bn(h, 'rock4') + (fus(h, 'bastion') ? 15 : 0)) * (has(h, 'lightclay') ? 1.6 : 1); delete h.echo; if (this.w2) h.kit = F2.newKit(); h.m = {}; h.act = null; h.dash = null; h.roll = 0; h.cds = h.cds.map(() => 0); });
    this.drng = new Rng(o.seed + 501); if (o.trial) this.trial = { ...o.trial, left: o.trial.n, ok: null }; if (!guest && o.waves.length) this.layDevs(o.devs ?? []);
    if (!o.waves.length && !guest) this.phase = 'open';
  }
  // ---- helpers for the scripts (as the boss fights'): `me` = whose turn it is, `tg` = the hero it is after
  rnd(a = 0, b = 1) { return a + (b - a) * this.rng.next(); }
  get side() { return this.rng.next() < 0.5 ? -1 : 1; }
  /** Where the one acting points. Once an attack has begun it goes on aiming at where it believes the hero is, and that belief only swings after the hero slowly (`TURN` rad a second, as seen
   * from the foe), so stepping round behind it is a way out. Its own moving about (a leap, a rush) costs it nothing; a blink and the next attack start afresh. What is meant to follow has `turn`. */
  aim(lead = 0) {
    const h = this.tg, f = this.me, off = this.w2 ? F2.offOf(this, f) : 0, tx = h.x + h.vx * lead, ty = h.y + h.vy * lead, q = atan2(ty - f.y, tx - f.x), c = f.cur; if (!c) return q;
    if (c.bx === undefined) { c.bx = tx; c.by = ty; c.dt = c.t; return q + off; }
    const was = atan2(c.by! - f.y, c.bx - f.x), lim = (f.d.title ? TURN_BOSS : TURN) * max(0, c.t - c.dt!), a = was + clamp(wrap(q - was), -lim, lim), d = hypot(tx - f.x, ty - f.y);
    c.bx = f.x + cos(a) * d; c.by = f.y + sin(a) * d; c.dt = c.t; return a + off;
  }
  dist(f = this.me) { const h = this.heroes[f.tg] ?? this.tg; return hypot(h.x - f.x, h.y - f.y); }
  lead(t = 0.35): [number, number] { const h = this.tg; return slide(this.room.walk, h.x + h.vx * t, h.y + h.vy * t, 8); }
  near(d: number, a = this.rnd(0, TAU)): [number, number] { return slide(this.room.walk, this.tg.x + cos(a) * d, this.tg.y + sin(a) * d, 12); }
  add(z: MzIn, own = -1, src = this.me?.id ?? 0): Mz { const x: Mz = { move: 'tackle', type: 'Normal', slot: -1, pw: 1, kb: 60, ...z, own, src, who: own < 0 ? this.me?.tg ?? 0 : own, id: this.n++, t: 0, hit: new Map() } as Mz; this.haz.push(x); return x; }
  pose(anim: string, dur = 0, face?: number) { const f = this.me; f.anim = anim; f.a0 = this.t; f.once = dur ? this.t + dur : 0; f.loop = !dur; if (face !== undefined) f.face = face; }
  go(x: number, y: number, v: number) { const [a, b] = slide(this.me.d.float ? this.room.fly : this.room.walk, x, y, this.me.d.body); this.me.goal = { x: a, y: b, v }; }
  blink(x: number, y: number) { const f = this.me, [a, b] = slide(this.room.walk, x, y, f.d.body + 4); this.fx('blink', f.x, f.y); f.x = a; f.y = b; f.goal = null; if (f.cur) f.cur.bx = undefined; f.face = this.aim(); this.fx('blink', a, b); }
  fx(f: string, x: number, y: number, r?: number, x2?: number, y2?: number) { this.ev.push({ k: 'fx', f, x, y, ...(r !== undefined ? { r } : {}), ...(x2 !== undefined ? { x2, y2 } : {}) }); }
  private el(l: string) { return l.includes('.') ? l : `${l}.${this.me.d.el}`; }
  private z(look: string, dmg: number, o: Partial<MzIn>): Pick<MzIn, 'look' | 'dmg'> & Partial<MzIn> { const m = this.me.cur?.act.move ?? 'tackle'; return { look: this.el(look), dmg, move: m, type: Dex.moves.get(m).type, ...o }; }
  circ(look: string, x: number, y: number, r: number, tell: number, dmg: number, o: Partial<MzIn> = {}) { return this.add({ k: 'circle', x, y, r, tell, live: 0.22, ...this.z(look, dmg, o) }); }
  line(look: string, x: number, y: number, a: number, w: number, tell: number, dmg: number, o: Partial<MzIn> = {}) { return this.add({ k: 'line', x, y, a, w, tell, live: 0.3, ...this.z(look, dmg, o), len: o.spin ? o.len ?? 420 : ray(this.room.fly, x, y, a, o.len ?? 420, 3) } as MzIn); }
  cone(look: string, a: number, half: number, r: number, tell: number, dmg: number, o: Partial<MzIn> = {}) { return this.add({ k: 'cone', x: this.me.x, y: this.me.y, a, half, r, tell, live: 0.18, ...this.z(look, dmg, o) }); }
  ring(look: string, x: number, y: number, tell: number, dmg: number, o: Partial<MzIn> = {}) { return this.add({ k: 'ring', x, y, r0: 14, rv: 130, w: 14, tell, live: 1.5, ...this.z(look, dmg, o) }); }
  arc(look: string, a: number, half: number, tell: number, dmg: number, o: Partial<MzIn> = {}) { return this.add({ k: 'ring', x: this.me.x, y: this.me.y, a, half, r0: 14, rv: 200, w: 14, tell, live: 0.85, ...this.z(look, dmg, o) }); }
  shot(look: string, x: number, y: number, a: number, v: number, r: number, dmg: number, o: Partial<MzIn> = {}) { return this.add({ k: 'shot', x, y, r, vx: cos(a) * v, vy: sin(a) * v, tell: 0, live: 3.6, ...this.z(look, dmg, o) }); }
  fan(look: string, n: number, spread: number, a: number, v: number, r: number, dmg: number, o: Partial<MzIn> = {}) { for (let i = 0; i < n; i++) this.shot(look, o.x ?? this.me.x, o.y ?? this.me.y, a + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), v, r, dmg, o); }
  around(look: string, n: number, v: number, r: number, dmg: number, o: Partial<MzIn> = {}, off = this.rnd(0, TAU), gap = 0) { for (let i = 0; i < n - gap; i++) this.shot(look, o.x ?? this.me.x, o.y ?? this.me.y, off + (i / n) * TAU, v, r, dmg, o); }
  /** Lies on the ground and hurts whoever stands in it. */
  pool(look: string, x: number, y: number, r: number, live: number, dmg: number, o: Partial<MzIn> = {}) { return this.circ(look, x, y, r, 0.5, dmg, { live, tick: 0.6, floor: true, kb: 0, ...o }); }
  /** Runs along a line shown first; answers how long it takes. */
  rush(c: Script, t: number, o: { tell?: number; v?: number; w?: number; dmg: number; past?: number; len?: number; a?: () => number; lead?: number; anim?: string; done?: () => void }) {
    const f = this.me, tell = o.tell ?? 0.55, v = o.v ?? 330, w = o.w ?? f.d.body * 2 + 4;
    c.at(t, () => {
      const a = o.a?.() ?? this.aim(o.lead ?? 0.15), d = max(20, ray(f.d.float ? this.room.fly : this.room.walk, f.x, f.y, a, o.len ?? this.dist(f) + (o.past ?? 60), f.d.body)), x = f.x + cos(a) * d, y = f.y + sin(a) * d;
      this.pose('charge', tell, a); this.line('dash', f.x, f.y, a, w, tell, 0, { len: d, live: 0.05 });
      c.at(t + tell, () => { this.pose(o.anim ?? 'attack', d / v + 0.12, a); f.goal = { x, y, v }; this.circ('none', f.x, f.y, w / 2, 0, o.dmg, { on: true, live: d / v + 0.03, kb: 120 }); });
      if (o.done) c.at(t + tell + d / v + 0.03, o.done);
    });
    return t + tell + 0.6;
  }
  /** 돌진: a long run across the room, shown first. Running into a wall leaves it dazed (`daze` s): the moment to strike back. Answers how long it all takes. */
  charge(c: Script, o: { dmg: number; tell?: number; v?: number; len?: number; w?: number; daze?: number; anim?: string; t?: number; /** the caller ends the attack itself (something follows the run) */ hold?: boolean; done?: (wall: boolean) => void }) {
    const f = this.me, t = o.t ?? 0, tell = o.tell ?? 0.8, v = o.v ?? 460, len = o.len ?? 380, w = o.w ?? f.d.body * 2 + 6, daze = o.daze ?? 1.3, end = t + tell + len / v + daze + 0.1;
    c.at(t, () => {
      const a = this.aim(0.2), d = max(20, ray(f.d.float ? this.room.fly : this.room.walk, f.x, f.y, a, len, f.d.body)), x = f.x + cos(a) * d, y = f.y + sin(a) * d, wall = d < len - 4;
      this.pose('charge', tell, a); this.line('dash', f.x, f.y, a, w, tell, 0, { len: d, live: 0.05 });
      c.at(t + tell, () => { this.pose(o.anim ?? 'attack', d / v + 0.1, a); f.goal = { x, y, v }; this.circ('none', f.x, f.y, w / 2, 0, o.dmg, { on: true, live: d / v + 0.03, kb: 150 }); });
      c.at(t + tell + d / v + 0.04, () => { if (wall) { this.fx('crack', f.x, f.y); this.pose('hurt', daze); } o.done?.(wall); if (!o.hold && f.cur) f.cur.end = f.cur.t + (wall ? daze : 0.3); });
    });
    return end;
  }
  /** 저격: a thin line that follows the hero, holds still for `lock` s, then lands. */
  snipe(o: { dmg: number; look?: string; w?: number; tell?: number; lock?: number; len?: number; t?: number; c?: Script }) {
    const f = this.me, tell = o.tell ?? 1.25, len = o.len ?? 540, go = () => { const a = this.aim(); this.pose('shoot', tell + 0.2, a); this.line(o.look ?? 'beam', f.x, f.y, a, o.w ?? 10, tell, o.dmg, { len, reach: len, track: tell - (o.lock ?? 0.45), live: 0.14, kb: 90 }); };
    if (o.c && o.t) o.c.at(o.t, go); else go(); return (o.t ?? 0) + tell + 0.35;
  }
  say(text: string) { this.ev.push({ k: 'say', id: this.me.id, text }); }
  /** The ones the acting foe has called and that still stand. */
  kids(f = this.me) { return this.foes.filter(g => g.mem.mom === f.id && !g.mem.dead).length; }
  /** Calls `n` small ones to its side, `cap` at most at a time: weaker than their kind, and worth no coins. */
  call(sp: string, n: number, cap: number) { const f = this.me; for (let i = this.kids(f); i < cap && n > 0; i++, n--) { const a = this.rnd(0, TAU), [x, y] = slide(this.room.walk, f.x + cos(a) * 44, f.y + sin(a) * 44, 12), k = this.spawn(sp, '', x, y, 0.7); k.hp = k.max = k.max * 0.45; k.mem.kid = 1; k.mem.mom = f.id; } this.me = f; }
  get alive() { return this.heroes.filter(h => !h.gone && h.down <= 0); }
  open(x: number, y: number, far: number, m: number): [number, number] { // a standing place away from everybody
    const S = this.room.spots; let b: [number, number] = [x, y], bd = -1; for (let i = 0; i < 24; i++) { const c = S[floor(this.rng.next() * S.length)]!, [p, q] = cellXY(this.room, c); if (dist(this.room.walk, p, q) < m) continue; const d = min(...this.alive.map(h => hypot(h.x - p, h.y - q)), 999); if (d >= far && d < far + 260) return [p, q]; if (d > bd && d < 420) { bd = d; b = [p, q]; } } return b;
  }

  // ---------------- one step ----------------
  step(inp: Input[]) {
    this.ev = []; if (this.phase === 'lost' && !this.guest) return; this.t += DT;
    this.heroes.forEach((h, i) => { if (!h.gone) this.stepHero(h, inp[i] ?? { mx: 0, my: 0 }); });
    if (!this.guest) { this.stepWaves(); if (this.o.final) this.stepFinal(); for (const f of [...this.foes]) this.stepFoe(f); this.foes = this.foes.filter(f => f.hp > 0); } else for (const f of this.foes) this.ghost(f);
    if (!this.guest && this.phase === 'fight') this.stepDevs(); this.feet(); this.stepHaz(); this.stepDrops();
    if (!this.guest && this.heroes.every(h => h.gone || h.down > 0) && this.heroes.length) { this.phase = 'lost'; this.ev.push({ k: 'lose' }); }
  }
  // ---- the hero
  private stepHero(h: Hero, i: Input) {
    const mine = !this.guest || h.i === this.meI;
    h.inv = max(0, h.inv - DT); h.hurt = max(0, h.hurt - DT); h.slow = max(0, h.slow - DT); h.flash = max(0, h.flash - DT); h.guard = max(0, h.guard - DT); h.veilCd = max(0, h.veilCd - DT); h.rcd = max(0, h.rcd - DT); if (h.rcd <= 0) h.rolls = 0; h.aimT = max(0, h.aimT - DT);
    for (const k of ['atk', 'def', 'spe'] as const) if (h.upT[k] > 0 && (h.upT[k] -= DT) <= 0) h.up[k] = 0;
    for (let k = 0; k < 4; k++) h.cds[k] = max(0, h.cds[k]! - DT); h.stepT += DT; if (h.stepT > 1.1) h.step = 0;
    if (this.w2) F2.tick(this, h, i.aim); if (h.down > 0) { if (!this.guest) this.stepDown(h); return; }
    if (!mine || h.remote) { if (h.tx !== undefined) { const k = min(1, DT * 16); h.x += (h.tx - h.x) * k; h.y += (h.ty! - h.y) * k; } h.roll = max(0, h.roll - DT); if (h.dash && (h.dash.t -= DT) <= 0) h.dash = null; this.anim(h); if (!this.guest) this.auras(h); return; }
    let mx = i.mx, my = i.my; const l = hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
    if (i.roll) this.tryRoll(h, l > 0.2 ? atan2(my, mx) : h.face);
    if (i.cast !== undefined && i.cast !== null) this.tryCast(h, i.cast, i.aim ?? h.face, i.ad ?? 120);
    else if (h.buf && this.t < h.buf.t) { const b = h.buf; if (!h.act && h.roll <= 0) { h.buf = null; this.tryCast(h, b.k, i.aim ?? b.a, i.ad ?? b.ad); } }
    const gone = h.roll > 0 && warps(h); if (gone) h.roll = max(0, h.roll - DT); /* already there: it walks on, unhurt as long as a roll is */
    if (h.roll > 0 && !gone) { h.roll -= DT; const k = clamp(h.roll / ROLL_T + 0.35, 0.45, 1); h.vx = h.rx * ROLL_V * k; h.vy = h.ry * ROLL_V * k; if (h.roll <= 0) this.rollEnd(h); }
    else if (h.dash) { h.vx = h.dash.vx; h.vy = h.dash.vy; if ((h.dash.t -= DT) <= 0) { h.dash = null; h.vx *= 0.35; h.vy *= 0.35; } }
    else {
      const A = this.arena, v = RUN * this.speed(h) * (h.act ? ACT_WALK[h.act.m.contact ? 'blow' : 'far'][h.act.done ? 1 : 0] : 1) * (A ? (A.heavy ? 0.76 : 1) * (A.water > 0.5 && !A.isles.some(q => hypot(h.x - q.x, h.y - q.y) < q.r) ? 0.74 : 1) : 1), k = min(1, DT * (l > 0.05 ? 13 : 15)); h.vx += (mx * v - h.vx) * k; h.vy += (my * v - h.vy) * k;
      if (h.act) h.face = h.act.a; else if (l > 0.2 && h.aimT <= 0) h.face = atan2(my, mx);
    }
    let px = 0, py = 0; for (const z of this.haz) if (z.pull && z.own < 0 && lit(z)) { const dx = z.x - h.x, dy = z.y - h.y, d = hypot(dx, dy); if (d < z.pullR! && d > 4) { const f = z.pull * (1 - (0.45 * d) / z.pullR!) * (h.roll > 0 ? 0.2 : 1); px += (dx / d) * f; py += (dy / d) * f; } }
    const A = this.arena; if (A) { const q = h.roll > 0 ? 0.35 : 1; px += A.wind[0] * q; py += A.wind[1] * q; }
    const fl = this.room.walk; let [x, y] = slide(fl, h.x + (h.vx + px) * DT, h.y + (h.vy + py) * DT, BODY); if (A) { const d = hypot(x / (A.rx - A.shrink - BODY), y / (A.ry - A.shrink * 0.8 - BODY)); if (d > 1) { x /= d; y /= d; } } if (h.dash && hypot(x - h.x, y - h.y) < hypot(h.vx, h.vy) * DT * 0.3) h.dash.t = 0;
    h.x = x; h.y = y; if (h.echo && this.t >= h.echo.t) { const e = h.echo; delete h.echo; if (h.down <= 0) this.fire(h, e.slot, e.m, e.a, e.ad, 9); } this.stepAct(h); this.anim(h); this.auras(h);
    if (i.use) { const s = this.spotBy(h); if (s) this.ev.push({ k: 'use', i: h.i, id: s.id }); }
  }
  spotBy(h: Hero): Spot | null { let b: Spot | null = null, d = 1e9; if (h.down > 0) return null; for (const s of this.spots) { const e = hypot(s.x - h.x, s.y - h.y); if (s.on && e < s.r && e < d) { d = e; b = s; } } return b; }
  private speed(h: Hero) { return (1 + bn(h, 'flying1') / 100 + (has(h, 'floatstone') ? 0.1 : 0) + (has(h, 'choicescarf') ? 0.14 : 0) - (has(h, 'ironball') ? 0.08 : 0) - (h.b.ability === 'thickfat' ? 0.05 : 0) + this.haste(h)) * (1 + h.up.spe * 0.12) * (h.slow > 0 && !has(h, 'covertcloak') ? 0.62 : 1) * (rare(h, 'giant') ? 0.88 : 1) * (this.w2 ? F2.walk(this, h) : 1); }
  /** What quickens both its walk and its quick attack for a while: 순풍, 기세, 용의 춤. */
  private haste(h: Hero) { return ((h.m.tail ?? 0) > this.t ? bn(h, 'flying2') / 100 : 0) + ((h.m.zeal ?? 0) > this.t ? bn(h, 'bug4') / 100 : 0) + ((h.m.dd ?? 0) > this.t ? bn(h, 'dragon4') / 100 : 0); }
  private anim(h: Hero) {
    if (h.act || h.dash) return; const mv = hypot(h.vx, h.vy) > 18, w = h.hurt > 0.05 ? 'hurt' : mv ? 'walk' : 'idle';
    if (!h.loop && this.t - h.a0 < 0.28 && w !== 'hurt') return; if (h.anim !== w) { h.anim = w; h.a0 = this.t; h.loop = w !== 'hurt'; }
  }
  tryRoll(h: Hero, a: number) {
    if (this.w2 && !F2.mayRoll(this, h)) return;
    const more = resOf(h, 'flying') ? 2 : 1; if (h.roll > 0 || h.down > 0 || (h.rcd > 0 && h.rolls >= more)) return; if (h.act && !h.act.done && h.act.slot > 0) h.cds[h.act.slot] = 0.35;
    h.act = null; h.dash = null; h.rolls = h.rcd > 0 ? h.rolls + 1 : 1; h.rx = cos(a); h.ry = sin(a); h.face = a; h.roll = ROLL_T; h.rcd = ROLL_T + (this.room.final ? ROLL_CD_FINAL : ROLL_CD) * (1 - bn(h, 'flying4') / 100) * (has(h, 'choicescarf') ? 0.85 : 1); h.anim = 'hop'; h.a0 = this.t; h.loop = false; h.aimT = 0; this.rollFx(h);
    if (warps(h)) { [h.x, h.y] = this.warpTo(h, a); h.anim = 'idle'; h.loop = true; this.rollEnd(h); }
  }
  /** Where 텔레포트 comes out: straight on as far as it goes, over pillars, pits and walls, but only on the room's floor: before what stands there, else a little to the side. */
  private warpTo(h: Hero, a: number, L = ROLL_LEN * (1 + bn(h, 'psychic3') / 100)): [number, number] {
    const fl = this.room.walk, A = this.arena, ok = (x: number, y: number) => dist(fl, x, y) >= BODY - 0.5 && (!A || hypot(x / (A.rx - A.shrink - BODY), y / (A.ry - A.shrink * 0.8 - BODY)) <= 1); let best: [number, number] = [h.x, h.y], far = 6;
    for (const o of [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95]) { for (let d = L; d * cos(o) > far; d -= 4) { const x = h.x + cos(a + o) * d, y = h.y + sin(a + o) * d; if (!ok(x, y)) continue; far = d * cos(o); best = [x, y]; break; } if (far > L * 0.6) break; }
    return best;
  }
  /** 순간이동 (미궁 2.0) */ warp(h: Hero, a: number, L: number) { const x = h.x, y = h.y; if (!h.remote) [h.x, h.y] = this.warpTo(h, a, L); h.inv = max(h.inv, 0.3); this.fx('warpout', x, y, 40, h.x, h.y); this.fx('warpin', h.x, h.y); }
  /** What a roll sets off (the host does it for a guest too). */
  rollFx(h: Hero) {
    if (this.w2) F2.rolled(h);
    if (this.guest) this.log.push({ k: 'r', a: h.face, x: h.x, y: h.y });
    this.ev.push({ k: 'roll', i: h.i, x: h.x, y: h.y }); const n = bn(h, 'fire2'); h.m.trail = n && !warps(h) ? this.t + ROLL_T : 0; h.m.trailAt = 0;
    h.m.wx = h.x; h.m.wy = h.y; this.puffs(h);
    const v = bn(h, 'water3'); if (v && h.veilCd <= 0) { h.veil = v * (resOf(h, 'water') ? 2 : 1) * (has(h, 'lightclay') ? 1.6 : 1); h.veilCd = 6; this.fx('veil', h.x, h.y); }
    const g = bn(h, 'grass3'); if (g) for (let i = 0; i < 6; i++) this.own(h, { k: 'shot', look: 'leaf.grass', x: h.x, y: h.y, r: 5, vx: cos(h.face + (i / 6) * TAU) * 230, vy: sin(h.face + (i / 6) * TAU) * 230, tell: 0, live: 0.7, dmg: g, type: 'Grass', kb: 20, tag: 'boon' });
    const s = bn(h, 'ghost2'); if (s) this.own(h, { k: 'circle', look: 'blast.ghost', x: h.x, y: h.y, r: 48, tell: 0.55, live: 0.16, dmg: s, type: 'Ghost', tag: 'boon', soft: true });
    const c = bn(h, 'ice4'); if (c) this.own(h, { k: 'circle', look: 'zone.ice', x: h.x, y: h.y, r: 34, tell: 0.05, live: 3, tick: 0.5, dmg: c / 2, type: 'Ice', kb: 0, tag: 'frost', floor: true });
    if (fus(h, 'mirage')) this.own(h, { k: 'circle', look: 'zone.ice', x: h.x, y: h.y, r: 22, tell: 0, live: 2, dmg: 0, type: 'Ice', kb: 0, tag: 'mirror' });
    if (h.b.ability === 'illusion') h.m.hide = this.t + 1.5; if (bn(h, 'flying2')) h.m.tail = this.t + 2.5; h.m.rolled = this.t;
    const w6 = bn(h, 'water6'), f5 = bn(h, 'flying5'), b2 = bn(h, 'bug2'), r6 = bn(h, 'rock6');
    if (w6 && !warps(h)) this.own(h, { k: 'circle', look: 'none', x: h.x, y: h.y, r: 20, tell: 0, live: ROLL_T, on: true, dmg: w6, type: 'Water', kb: 150, tag: 'boon' });
    if (f5) this.own(h, { k: 'circle', look: 'bloom.wind', x: h.x, y: h.y, r: 46, tell: 0.02, live: 0.14, dmg: f5, type: 'Flying', kb: 200, tag: 'boon', soft: true });
    if (b2) this.own(h, { k: 'circle', look: 'zone.bug', x: h.x, y: h.y, r: 26, tell: 0.05, live: 3, tick: 0.5, dmg: 1, type: 'Bug', kb: 0, tag: 'web', floor: true });
    if (r6) this.own(h, { k: 'shot', look: 'rock.rock', x: h.x, y: h.y, r: 9, vx: cos(h.face) * 240, vy: sin(h.face) * 240, tell: 0, live: 0.9, dmg: r6, type: 'Rock', kb: 60, tag: 'boon', pierce: true });
    if (rare(h, 'clock') && (h.m.clock ?? 0) <= this.t && !this.guest) { h.m.clock = this.t + 9; this.fx('shock', h.x, h.y, 120); for (const f of this.foes) if (this.here(f) && !f.mem.ext) { if (f.d.title) f.stun = max(f.stun, 0.4); else this.breakOff(f, 1.2); } }
  }
  /** 물보라 · 방전 구르기: where a roll begins and where it ends */ private puffs(h: Hero) { const w5 = bn(h, 'water5'); if (w5) this.own(h, { k: 'circle', look: 'bloom.water', x: h.x, y: h.y, r: 66, tell: 0.02, live: 0.14, dmg: w5, type: 'Water', tag: 'wet', soft: true }); const n = bn(h, 'electric2'); if (n) this.own(h, { k: 'circle', look: 'bloom.volt', x: h.x, y: h.y, r: 66, tell: 0.02, live: 0.14, dmg: n, type: 'Electric', tag: 'boon', soft: true }); }
  rollEnd(h: Hero) { if (this.guest) this.log.push({ k: 're', a: h.face, x: h.x, y: h.y }); this.puffs(h);
    if (warps(h)) this.warped(h, h.m.wx ?? h.x, h.m.wy ?? h.y); }
  /** What a 텔레포트 shows, and what a roll would have left on its way (불꽃 발자국, 파도타기). */
  private warped(h: Hero, x: number, y: number) {
    this.fx('warpout', x, y, 40, h.x, h.y); this.fx('warpin', h.x, h.y); const l = hypot(h.x - x, h.y - y), a = atan2(h.y - y, h.x - x), n = bn(h, 'fire2'), w6 = bn(h, 'water6');
    if (n) for (let i = 0, k = max(1, Math.round(l / 26)); i <= k; i++) { const u = i / k, X = x + (h.x - x) * u, Y = y + (h.y - y) * u; if (dist(this.room.walk, X, Y) > 0) this.own(h, { k: 'circle', look: 'zone.fire', x: X, y: Y, r: 18, tell: 0.05, live: 2.2, tick: 0.5, dmg: n / 2, type: 'Fire', kb: 0, tag: 'trail', floor: true }); }
    if (w6) this.own(h, { k: 'line', look: 'none', x, y, a, len: max(8, l), w: 40, tell: 0, live: 0.1, dmg: w6, type: 'Water', kb: 150, tag: 'boon' });
  }
  own(h: Hero, z: MzIn) { const q = this.add(z, h.i, 0); if (this.twin) q.twin = true; return q; }
  tryCast(h: Hero, k: number, a: number, ad: number) {
    const id = h.b.moves[k], m = id ? mmove(id) : null; if (!m || h.down > 0 || (this.w2 && F2.busy(this, h))) return; if (h.roll > 0.08 || h.dash || (h.act && (!h.act.done || k === 0)) || h.cds[k]! > 0) { if (h.cds[k]! < 0.18 && k > 0) h.buf = { k, t: this.t + 0.22, a, ad }; return; }
    h.act = { slot: k, m, t: 0, done: false, a, ad, step: k === 0 ? h.step : 0 }; h.face = a; h.aimT = 0.4; h.roll = 0; h.anim = m.way === 'self' || m.way === 'burst' ? 'charge' : m.contact ? 'attack' : 'shoot'; h.a0 = this.t; h.loop = false;
    if (k > 0) { h.m.full = this.t - (h.m.lastSlot ?? -9) > 2 ? 1 : 0; h.m.lastSlot = this.t; h.m.ctr = h.m.count! > this.t ? 1 : 0; h.m.count = 0; h.cds[k] = cdOf(h, k); if (has(h, 'powerherb') && !h.m.herb) { h.m.herb = 1; h.cds[k] = 0.6; } if (has(h, 'loadeddice') && this.rng.next() < 0.2) h.cds[k]! *= 0.5; const n3 = bn(h, 'normal3'); if (n3 && this.rng.next() < n3 / 100) h.cds[k] = min(h.cds[k]!, 0.5); }
    if (m.x) F2.begun(this, h, m, k); this.ev.push({ k: 'cast', i: h.i, m: m.id, slot: k, x: h.x, y: h.y, a });
  }
  private stepAct(h: Hero) {
    const c = h.act; if (!c) return; c.t += DT; const fast = c.slot === 0 ? 1 / (1 + bn(h, 'electric4') / 100 + (has(h, 'quickclaw') ? 0.15 : 0) + this.haste(h) + (rare(h, 'rapid') ? 0.7 : 0) + h.up.spe * 0.08) : 1 - bn(h, 'normal6') / 100;
    const wind = c.slot > 0 && c.m.x ? F2.windOf(this, h, c.m) : c.m.wind;
    if (!c.done && c.t >= (c.slot === 0 ? 0.07 : wind) * fast) { c.done = true; this.fire(h, c.slot, c.m, c.a, c.ad, c.step); if (c.slot === 0) { h.step = (h.step + 1) % 3; h.stepT = 0; } }
    if (c.done && c.t >= (c.slot === 0 ? BASIC_T[c.m.way] ?? 0.34 : wind + c.m.rec) * fast) h.act = null;
  }
  /** The move comes out. Also called by the host for a guest's hero. */
  fire(h: Hero, slot: number, m: MMove, a: number, ad: number, step: number) {
    if (this.guest) this.log.push({ k: 'c', slot, a, ad, step, x: h.x, y: h.y, full: h.m.full ?? 0, ctr: h.m.ctr ?? 0 });
    if (m.x) { m = F2.kinOf(this, h, m); if (step === 8) { F2.cast(this, h, slot, m, a, ad, step); return; } } if (!m.x || !F2.cast(this, h, slot, m, a, ad, step)) this.out(h, slot, m, a, ad, step);
    const echo = slot > 0 && step === 9, big = slot === 0 && step === 2, wide = has(h, 'widelens') ? 1.2 : 1, c = cos(a), s = sin(a), F = this.room.fly;
    if (echo) return; // 메아리의 주얼: only the move itself comes again, nothing it sets off
    if (m.self) for (const k of ['atk', 'def', 'spe'] as const) if (m.self[k]) { h.up[k] = clamp(max(h.up[k], 0) + m.self[k]!, -2, 2); h.upT[k] = UP_SECS; }
    if (m.heal) this.heal(h, h.max * m.heal); if (m.guard) h.guard = m.guard; if (m.recoil && slot > 0 && h.hp > 6 && !ab(h, 'rockhead')) h.hp -= m.recoil; if (m.x) F2.after(this, h, slot, m, a, ad);
    if (slot === 0) {
      h.m.basic = (h.m.basic ?? 0) + 1; h.m.fc = this.t - (h.m.fcT ?? -9) < 1.5 ? min(8, (h.m.fc ?? 0) + 1) : 0; h.m.fcT = this.t; { const b6 = bn(h, 'bug6'); h.m.dbl = b6 && this.rng.next() < b6 / 100 ? 1 : 0; } const w = bn(h, 'water2'); if (w && h.m.basic % 4 === 0) this.own(h, { k: 'line', look: 'beam.water', x: h.x + c * 8, y: h.y + s * 8, a, w: 18 * wide, len: ray(F, h.x, h.y, a, 200, 3), tell: 0, live: 0.24, dmg: w * (resOf(h, 'water') ? 2 : 1), type: 'Water', tag: 'boon' });
      if (big) {
        const g = bn(h, 'flying3'); if (g) this.own(h, { k: 'ring', look: 'cut.wind', x: h.x, y: h.y, a, half: 0.45, r0: 16, rv: 300, w: 14, tell: 0, live: 0.6, dmg: (m.dmg * BASIC_K * g) / 100 * (resOf(h, 'flying') ? 1.5 : 1), type: 'Flying', tag: 'boon' });
        const d = min(ad, 80); if (fus(h, 'quarry')) this.own(h, { k: 'circle', look: 'fall.rock', x: h.x + c * d, y: h.y + s * d, r: 30, tell: 0.3, live: 0.15, dmg: 30, type: 'Rock', tag: 'boon', soft: true });
        if (fus(h, 'thunderfist')) this.own(h, { k: 'circle', look: 'bolt.volt', x: h.x + c * min(d, 36), y: h.y + s * min(d, 36), r: 28, tell: 0.08, live: 0.14, dmg: 26, type: 'Electric', tag: 'boon', soft: true });
        const f5 = bn(h, 'fire5'), i6 = bn(h, 'ice6'), g6 = bn(h, 'ground6');
        if (f5) this.own(h, { k: 'circle', look: 'blast.fire', x: h.x + c * min(d, 150), y: h.y + s * min(d, 150), r: 40, tell: 0.06, live: 0.15, dmg: f5, type: 'Fire', tag: 'boon', soft: true });
        if (i6) for (let i = -1; i <= 1; i++) this.own(h, { k: 'shot', look: 'shard.ice', x: h.x + c * 8, y: h.y + s * 8, r: 5, vx: cos(a + i * 0.3) * 280, vy: sin(a + i * 0.3) * 280, tell: 0, live: 0.7, dmg: i6, type: 'Ice', kb: 20, tag: 'frost' });
        if (g6) this.own(h, { k: 'circle', look: 'slam.ground', x: h.x, y: h.y, r: 60, tell: 0.03, live: 0.15, dmg: g6, type: 'Ground', kb: 30, tag: 'quake', soft: true });
        { const f6 = bn(h, 'fairy6'); if (f6) for (let i = 0; i < 3; i++) { const q = a + (i - 1) * 0.7; this.own(h, { k: 'shot', look: 'star.fairy', x: h.x, y: h.y, r: 5, vx: cos(q) * 190, vy: sin(q) * 190, tell: 0, live: 2, dmg: f6, type: 'Fairy', kb: 10, seek: true, turn: 7, tag: 'boon' }); } }
        if (fus(h, 'spirit')) for (let k = 1; k < 4; k++) h.cds[k] = max(0, h.cds[k]! - 0.5);
      }
    } else { this.castFx(h, m, a); if (rare(h, 'echo') && !h.remote && m.way !== 'self') h.echo = { t: this.t + 0.45, slot, m, a, ad }; }
  }
  /** The blows of a move, there and then: answers what it set loose. */
  out(h: Hero, slot: number, m: MMove, a: number, ad: number, step: number): Mz[] {
    const from = this.haz.length, echo = slot > 0 && step === 9, big = slot === 0 && step === 2, wide = has(h, 'widelens') ? 1.2 : 1, up = 1 + 0.22 * (h.b.ups[slot] ?? 0), pw = (slot === 0 ? basicK(m) * (big ? 1.5 : 1) : echo ? 0.7 : 1) * up, base = { m, slot, type: m.type, dmg: m.dmg * pw, kb: m.kb * (slot === 0 ? (big ? 1 : 0.35) : 1), pw: 1, tag: big ? 'third' : undefined };
    const c = cos(a), s = sin(a), F = this.room.fly;
    switch (m.way) {
      case 'arc': { const n = slot === 0 ? 1 : m.n; for (let i = 0; i < n; i++) this.own(h, { ...base, k: 'cone', look: m.look, x: h.x, y: h.y, a, half: m.half * (big ? 1.25 : 1), r: (slot === 0 ? BASIC_ARC : m.len) * wide * (big ? 1.15 : 1), tell: i * 0.1, live: 0.13, dmg: base.dmg / n, on: true }); if (h.dash === null) { h.vx += c * 60; h.vy += s * 60; } break; }
      case 'dash': { const d = (slot === 0 ? BASIC_DASH : m.len) * (wide > 1 ? 1.1 : 1), v = 430; h.dash = { vx: c * v, vy: s * v, t: d / v }; h.anim = 'attack'; h.a0 = this.t; if (slot > 0) h.inv = max(h.inv, d / v); this.own(h, { ...base, k: 'circle', look: 'none', x: h.x, y: h.y, r: m.r * wide + 4, tell: 0, live: d / v + 0.05, on: true }); this.fx(`dash.${m.tint}.${slot === 0 ? '' : m.fx}`, h.x, h.y, m.r * wide + 4, h.x + c * d, h.y + s * d); break; }
      case 'bolt': { const n = slot === 0 ? 1 : m.n, gap = n > 1 ? 0.13 : 0; for (let i = 0; i < n; i++) { const q = a + (i - (n - 1) / 2) * gap; this.own(h, { ...base, k: 'shot', look: m.look, x: h.x + cos(q) * 9, y: h.y + sin(q) * 9, r: (m.r + (big ? 2 : 0)) * wide, vx: cos(q) * m.v, vy: sin(q) * m.v, tell: 0, live: m.len / m.v, dmg: base.dmg / n ** 0.82 }); } break; }
      case 'beam': this.own(h, { ...base, k: 'line', look: m.look, x: h.x + c * 8, y: h.y + s * 8, a, w: m.r * 2 * wide, len: ray(F, h.x, h.y, a, m.len, 3), tell: 0, live: 0.28 }); break;
      case 'cone': this.own(h, { ...base, k: 'cone', look: m.look, x: h.x, y: h.y, a, half: m.half * (wide > 1 ? 1.12 : 1), r: m.len * wide, tell: 0, live: 0.34, tick: 0.11, dmg: base.dmg / 3, on: true }); break;
      case 'burst': this.own(h, { ...base, k: 'circle', look: m.look, x: h.x, y: h.y, r: m.r * wide, tell: 0.02, live: 0.16 }); break;
      case 'fall': { const d = min(ad, m.len, ray(F, h.x, h.y, a, m.len, 4)); for (let i = 0; i < m.n; i++) { const q = this.rnd(0, TAU), o = m.n > 1 ? this.rnd(6, 34) : 0; this.own(h, { ...base, k: 'circle', look: m.look, x: h.x + c * d + cos(q) * o, y: h.y + s * d + sin(q) * o * 0.8, r: m.r * wide, tell: 0.3 + i * 0.11, live: 0.16, dmg: base.dmg / m.n ** 0.75, soft: true }); } break; }
      case 'self': this.fx(`self.${m.tint}.${m.fx}`, h.x, h.y); break;
    }
    return this.haz.slice(from);
  }
  private castFx(h: Hero, m: MMove, a: number) { // what every real move sets off
    h.m.casts = (h.m.casts ?? 0) + 1; h.m.d3 = h.m.casts % 3 === 0 ? 1 : 0; h.m.gale = this.t - (h.m.rolled ?? -9) < 2 ? 1 : 0; h.m.kiss = 1; this.castMore(h, a); const w4 = bn(h, 'water4'), o2 = bn(h, 'poison2'), r2 = bn(h, 'rock2'), i2 = bn(h, 'ice2'), p1 = bn(h, 'psychic1');
    if (w4) this.own(h, { k: 'ring', look: 'wave.water', x: h.x, y: h.y, r0: 12, rv: 210, w: 16, tell: 0, live: 0.42, dmg: w4 * (resOf(h, 'water') ? 2 : 1), type: 'Water', kb: 150, tag: 'boon' });
    if (o2) this.own(h, { k: 'circle', look: 'pool.poison', x: h.x, y: h.y, r: 40, tell: 0.1, live: 4, tick: 0.5, dmg: o2, type: 'Poison', kb: 0, tag: 'cloud', floor: true });
    if (r2) for (let i = 0; i < 3; i++) { const q = this.rnd(0, TAU), d = this.rnd(18, 46); this.own(h, { k: 'circle', look: 'none', x: h.x + cos(q) * d, y: h.y + sin(q) * d, r: 13, tell: 0.25, live: 8, dmg: r2, type: 'Rock', kb: 10, tag: 'spike', vis: true }); }
    if (p1) this.orbs(h, h.x, h.y, 2, p1);
    if (i2 && h.m.casts % 2 === 0) { const l = [...this.foes].filter(f => f.born <= this.t && hypot(f.x - h.x, f.y - h.y) < 240).sort((a, b) => hypot(a.x - h.x, a.y - h.y) - hypot(b.x - h.x, b.y - h.y)).slice(0, 3); l.forEach((f, i) => this.own(h, { k: 'circle', look: 'fall.ice', x: f.x, y: f.y, r: 24, tell: 0.35 + i * 0.08, live: 0.15, dmg: i2, type: 'Ice', tag: 'boon', soft: true })); }
    if (h.b.ability === 'protean') { h.m.pro = h.last && h.last !== m.type ? 1 : 0; h.last = m.type; }
  }
  /** The 주얼 of 2026-12 that answer a move. */
  private castMore(h: Hero, a: number) {
    const n = h.m.casts!, near = () => { let b: Foe | null = null, d = 260; for (const f of this.foes) if (this.here(f)) { const e = hypot(f.x - h.x, f.y - h.y); if (e < d) { d = e; b = f; } } return b as Foe | null; };
    const p5 = bn(h, 'psychic5'), g1 = bn(h, 'ground1'), g3 = bn(h, 'ground3'), r5 = bn(h, 'rock5'), s3 = bn(h, 'steel3'), d2 = bn(h, 'dragon2'), d6 = bn(h, 'dragon6'), f3 = bn(h, 'fairy3'), b1 = bn(h, 'bug1');
    if (p5) { const f = near(); this.own(h, { k: 'circle', look: 'blast.psy', x: f?.x ?? h.x, y: f?.y ?? h.y, r: 52, tell: 1.2, live: 0.16, dmg: p5, type: 'Psychic', tag: 'boon', soft: true }); }
    if (g1 && n % 2 === 0) this.own(h, { k: 'circle', look: 'slam.ground', x: h.x, y: h.y, r: 110, tell: 0.05, live: 0.16, dmg: g1, type: 'Ground', kb: 60, tag: 'boon', soft: true });
    if (g3) this.own(h, { k: 'circle', look: 'zone.ground', x: h.x, y: h.y, r: 38, tell: 0.1, live: 3.5, tick: 0.5, dmg: g3, type: 'Ground', kb: 0, tag: 'sand', floor: true });
    if (r5) { const cap = r5 * 4 * (has(h, 'lightclay') ? 1.6 : 1); if (h.armor < cap) h.armor = min(cap, h.armor + r5); }
    if (s3) h.m.wall = this.t + s3; if (bn(h, 'dragon4')) h.m.dd = this.t + 3;
    if (d2 && n % 2 === 0) this.own(h, { k: 'cone', look: 'breath.dragon', x: h.x, y: h.y, a, half: 0.5, r: 104, tell: 0, live: 0.34, tick: 0.11, dmg: d2 / 3, type: 'Dragon', kb: 20, tag: 'boon', on: true });
    if (d6) this.own(h, { k: 'shot', look: 'orb.dragon', x: h.x + cos(a) * 9, y: h.y + sin(a) * 9, r: 9, vx: cos(a) * 260, vy: sin(a) * 260, tell: 0, live: 1.1, dmg: d6, type: 'Dragon', kb: 30, tag: 'boon', pierce: true });
    if (f3 && n % 2 === 0) { const f = near(); if (f) this.own(h, { k: 'circle', look: 'pillar.fairy', x: f.x, y: f.y, r: 32, tell: 0.4, live: 0.16, dmg: f3, type: 'Fairy', tag: 'boon', soft: true }); }
    if (b1 && n % 2 === 0) this.bugs(h, h.x, h.y, 3, b1);
    if (fus(h, 'magnet')) { const f = near(); if (f) f.st.par = max(f.st.par, 2); }
  }
  private bugs(h: Hero, x: number, y: number, n: number, dmg: number) { for (let i = 0; i < n; i++) { const q = this.rnd(0, TAU); this.own(h, { k: 'shot', look: 'needle.bug', x, y, r: 4, vx: cos(q) * 170, vy: sin(q) * 170, tell: 0, live: 2.2, dmg, type: 'Bug', kb: 10, seek: true, turn: 7, tag: 'boon' }); } }
  private orbs(h: Hero, x: number, y: number, n: number, dmg: number) { if (resOf(h, 'psychic')) n *= 2; for (let i = 0; i < n; i++) { const q = this.rnd(0, TAU); this.own(h, { k: 'shot', look: 'orb.psy', x, y, r: 5, vx: cos(q) * 150, vy: sin(q) * 150, tell: 0, live: 2.6, dmg, type: 'Psychic', kb: 10, seek: true, turn: 6, tag: 'boon' }); } }
  private auras(h: Hero) {
    const n = bn(h, 'fire2'); if (n && h.m.trail! > this.t && this.t >= (h.m.trailAt ?? 0)) { h.m.trailAt = this.t + 0.1; this.own(h, { k: 'circle', look: 'zone.fire', x: h.x, y: h.y, r: 18, tell: 0.05, live: 2.2, tick: 0.5, dmg: n / 2, type: 'Fire', kb: 0, tag: 'trail', floor: true }); }
    if (this.guest || !this.foes.length) return; const tick = (k: string, every: number) => { if ((h.m[k] ?? 0) > this.t) return false; h.m[k] = this.t + every; return true; };
    const r3 = bn(h, 'rock3'); if (r3 && tick('orbit', 0.1)) for (let i = 0; i < r3; i++) { const q = this.t * 2.6 + (i / r3) * TAU, x = h.x + cos(q) * 38, y = h.y + sin(q) * 32; for (const f of this.foes) if (this.here(f) && hypot(f.x - x, f.y - y) < f.d.body + 8 && (f.mem['o' + h.i] ?? 0) < this.t) { f.mem['o' + h.i] = this.t + 0.5; this.strike(f, h, fus(h, 'magma') ? 24 : 12, { type: 'Rock', kb: 60, a: atan2(f.y - h.y, f.x - h.x), tag: 'boon' }); if (fus(h, 'magma')) this.burn(f, h, 2); } }
    if (fus(h, 'cloud') && tick('cloud', 3)) { const l = this.foes.filter(f => this.here(f) && hypot(f.x - h.x, f.y - h.y) < 220); if (l.length) { const f = l[floor(this.rng.next() * l.length)]!; this.own(h, { k: 'circle', look: 'bolt.volt', x: f.x, y: f.y, r: 30, tell: 0.3, live: 0.14, dmg: 34, type: 'Electric', tag: 'boon', soft: true }); } }
    if (fus(h, 'blizzard') && tick('bliz', 0.4)) for (const f of this.foes) if (this.here(f) && hypot(f.x - h.x, f.y - h.y) < 84) { this.chill(f, h, 0.7); this.strike(f, h, 3, { type: 'Ice', dot: true }); }
    const p6 = bn(h, 'psychic6'), s5 = bn(h, 'steel5'), n2 = bn(h, 'normal2');
    if (p6 && tick('fore', 4)) { let b: Foe | null = null, d = 260; for (const f of this.foes) if (this.here(f)) { const e = hypot(f.x - h.x, f.y - h.y); if (e < d) { d = e; b = f; } } if (b) this.own(h, { k: 'circle', look: 'pillar.psy', x: b.x, y: b.y, r: 32, tell: 0.45, live: 0.16, dmg: p6, type: 'Psychic', tag: 'boon', soft: true }); else h.m.fore = 0; }
    if (s5 && tick('gear', 2)) this.own(h, { k: 'circle', look: 'bloom.steel', x: h.x, y: h.y, r: 48, tell: 0.05, live: 0.14, dmg: s5, type: 'Steel', kb: 40, tag: 'boon', soft: true, on: true });
    if (n2 && !h.m.aid && h.hp < h.max * 0.3 && h.down <= 0) { h.m.aid = 1; this.heal(h, n2); }
    if (fus(h, 'sandstorm') && tick('storm', 4)) { this.fx('sand', h.x, h.y, 90); for (const f of this.foes) if (this.here(f) && hypot(f.x - h.x, f.y - h.y) < 96) { this.strike(f, h, 14, { type: 'Ground', dot: true }); f.st.slow = max(f.st.slow, 2); } }
    if (h.b.ability === 'sandstream' && tick('sand', 4)) { this.fx('sand', h.x, h.y, 90); for (const f of this.foes) if (this.here(f) && hypot(f.x - h.x, f.y - h.y) < 96) this.strike(f, h, 10, { type: 'Rock', dot: true }); }
  }
  heal(h: Hero, n: number, quiet = false, own = false) {
    if (h.down > 0 || n <= 0) return; n *= (has(h, 'bigroot') ? 1.35 : 1) * (resOf(h, 'grass') ? 1.5 : 1) * (rare(h, 'vampire') && !own ? 0.5 : 1); const was = h.hp; h.hp = min(h.max, h.hp + n); const got = h.hp - was; if (!quiet && got >= 0.5) this.ev.push({ k: 'heal', i: h.i, n: Math.round(got), x: h.x, y: h.y });
    if (got <= 0) return; if (resOf(h, 'fairy')) h.veil = min(max(h.veil, 25), h.veil + got / 2);
    const g6 = bn(h, 'grass6'); if (g6 && got >= 0.2 && (h.m.pollen ?? 0) <= this.t && this.foes.length) { h.m.pollen = this.t + 1; this.own(h, { k: 'circle', look: 'bloom.grass', x: h.x, y: h.y, r: 58, tell: 0.02, live: 0.14, dmg: g6, type: 'Grass', tag: 'boon', soft: true }); }
  }
  /** A blow lands on the hero. Answers whether it counted. */
  hurt(h: Hero, n: number, type: string, src: Foe | undefined, o: { tick?: boolean; x?: number; y?: number; kb?: number; /** the move it came of */ mv?: string } = {}): boolean {
    if (h.down > 0 || h.gone) return false; if (h.guard > 0) { this.ev.push({ k: 'block', i: h.i, x: h.x, y: h.y }); h.inv = max(h.inv, 0.3); if (this.w2) F2.guarded(this, h, src); return false; }
    if (!o.tick && ((has(h, 'airballoon') && !h.m.balloon && (h.m.balloon = 1)) || (has(h, 'brightpowder') && this.rng.next() < 0.08))) { this.ev.push({ k: 'block', i: h.i, x: h.x, y: h.y }); h.inv = max(h.inv, 0.5); return false; }
    if (this.w2) { n = F2.taken(this, h, n, type, src, o); if (n < 0) return false; }
    { const far = src ? hypot(src.x - h.x, src.y - h.y) : 1e9, hi = h.hp >= h.max * 0.7; n *= (h.hp < h.max / 2 ? 1 - bn(h, 'fighting5') / 100 : 1) * (hi ? 1 - bn(h, 'dragon3') / 100 : 1) * ((h.m.wall ?? 0) > this.t ? 0.7 : 1) * (rare(h, 'giant') ? 0.85 : 1) * (has(h, 'eviolite') && h.b.stage < 2 ? 0.78 : 1) * (ab(h, 'flowerveil') && hi ? 0.82 : 1);
      if (src) n *= ((src.mem.mud ?? 0) > this.t ? 1 - (src.mem.mudN ?? 0) / 100 : 1) * (far < 110 ? (1 - bn(h, 'fairy4') / 100) * (ab(h, 'intimidate') ? 0.85 : 1) : 1); }
    n *= (1 - bn(h, 'rock1') / 100) * (1 - bn(h, 'ground5') / 300) * (has(h, 'assaultvest') ? 0.87 : 1) * (has(h, 'lifeorb') ? 1.1 : 1) * (h.up.def > 0 ? 1 - 0.15 * h.up.def : 1 - 0.12 * h.up.def) * (h.b.ability === 'thickfat' ? 0.88 : 1) * (h.b.ability === 'marvelscale' && h.hp < h.max / 2 ? 0.8 : 1) * (h.b.ability === 'innerfocus' && h.act && !h.act.done ? 0.65 : 1) * ((h.cq ?? 0) > this.t ? CLOSE[1] : 1);
    if (src) n *= (src.st.psn > 0 ? 1 - bn(h, 'poison4') / 100 : 1) * (src.st.brn > 0 ? 0.92 : 1) * (src.st.atk < 0 ? 0.78 : 1);
    if (resOf(h, 'steel')) n = max(1, n - (o.tick ? 1 : 3));
    h.inv = (this.room.final ? (o.tick ? FINAL_INV_TICK : FINAL_INV) : o.tick ? 0.25 : HURT_INV) + (!o.tick && bn(h, 'ghost4') ? 1 : 0); const soak = (k: 'armor' | 'veil') => { const u = min(h[k], n); h[k] -= u; n -= u; };
    soak('armor'); soak('veil'); if (n < 0.5) { this.ev.push({ k: 'block', i: h.i, x: h.x, y: h.y }); return true; }
    n = Math.round(n); h.took += n; h.hp -= n; h.hurt = o.tick ? 0.08 : 0.22; h.flash = 0.12; if (!o.tick && h.dash === null) { const a = atan2(h.y - (o.y ?? h.y), h.x - (o.x ?? h.x)), v = o.kb ?? 60; h.vx = cos(a) * v * 1.4; h.vy = sin(a) * v * 1.4; }
    this.ev.push({ k: 'hurt', i: h.i, n, x: h.x, y: h.y, type });
    if (!o.tick) {
      const q = bn(h, 'ghost4'); if (q) this.own(h, { k: 'circle', look: 'blast.ghost', x: h.x, y: h.y, r: 60, tell: 0.02, live: 0.15, dmg: q, type: 'Ghost', tag: 'boon', soft: true });
      if (resOf(h, 'rock')) this.own(h, { k: 'circle', look: 'slam.rock', x: h.x, y: h.y, r: 66, tell: 0.02, live: 0.15, dmg: 34, type: 'Rock', kb: 120, tag: 'boon', soft: true });
      if (has(h, 'weaknesspolicy')) h.m.wp = this.t + 5; if (has(h, 'ejectbutton')) { h.rcd = 0; h.rolls = 0; }
      if (h.b.ability === 'cursedbody') h.m.wrath = this.t + 4; if (src && src.hp > 0 && this.here(src)) { const g6 = bn(h, 'ghost6'); if (g6) this.strike(src, h, (n * g6) / 100 / max(1, h.b.pow), { type: 'Ghost', tag: 'boon' }); if (ab(h, 'gooey')) src.st.slow = max(src.st.slow, 3); if (has(h, 'redcard') && !src.d.title && !src.mem.ext && src.hp > 0) { const q = atan2(src.y - h.y, src.x - h.x); src.kx += cos(q) * 420; src.ky += sin(q) * 420; this.breakOff(src, 1); } if (has(h, 'rockyhelmet')) this.strike(src, h, 40, { type: 'Rock', tag: 'boon' }); if (h.b.ability === 'roughskin') this.strike(src, h, 30, { type: 'Dragon', tag: 'boon' }); if (h.b.ability === 'static') src.st.par = 3; }
    }
    if (h.hp <= 0) this.fall(h); return true;
  }
  private fall(h: Hero) {
    if (this.w2 && F2.bond(this, h)) return;
    if (has(h, 'focussash') && !h.b.items.includes('#sash')) { h.b.items.push('#sash'); h.hp = 1; h.inv = 1.6; this.ev.push({ k: 'say', id: -1 - h.i, text: '기합의띠로 버텼다!' }); return; }
    if (has(h, 'focusband') && this.rng.next() < 0.12) { h.hp = 1; h.inv = 1.4; this.ev.push({ k: 'say', id: -1 - h.i, text: '기합의머리띠로 버텼다!' }); return; }
    const r = h.b.items.indexOf('maxrevive'); if (r >= 0) { h.b.items.splice(r, 1); h.hp = Math.round(h.max / 2); h.inv = 2.4; this.fx('revive', h.x, h.y); this.ev.push({ k: 'say', id: -1 - h.i, text: '기력의덩어리로 다시 일어났다!' }); return; }
    h.hp = 0; h.act = null; h.dash = null; h.roll = 0; h.vx = h.vy = 0; h.down = 1; h.raise = 0; h.anim = 'hurt'; h.a0 = this.t; h.loop = false; this.ev.push({ k: 'down', i: h.i });
  }
  private stepDown(h: Hero) { // the other one stands beside it for a while
    const o = this.heroes.find(q => q !== h && !q.gone && q.down <= 0); if (o && (hypot(o.x - h.x, o.y - h.y) < 34 || !this.foes.length && this.phase !== 'fight')) h.raise += DT * (this.foes.length ? 1 : 3); else h.raise = max(0, h.raise - DT * 0.5);
    if (h.raise >= 2.4) { h.down = 0; h.raise = 0; h.hp = Math.round(h.max * 0.4); h.inv = 2; this.fx('revive', h.x, h.y); this.ev.push({ k: 'up', i: h.i }); }
  }

  // ---------------- hurting foes ----------------
  /** The 최종 보스: its brain is set going once the boss stands there (and its scripts have come), then steps with the room. */
  private stepFinal() { if (this.final) { this.final.step(this); return; } const f = this.foes.find(q => q.d.title && q.born <= this.t && q.hp > 0); if (!f) return; if (finalsLoaded()) this.final = new Final(this, f, this.o.final!); else f.safe = 0.5; /* its scripts are still on the way: nothing can be done to it meanwhile */ }
  here(f: Foe) { return f.hp > 0 && f.born <= this.t && f.air < 0.4 && !f.mem.hid; }
  strike(f: Foe, h: Hero, dmg: number, o: { m?: MMove; slot?: number; type: string; kb?: number; a?: number; dot?: boolean; tag?: string; crit?: number }) {
    if (this.guest || f.hp <= 0) return; if (f.safe > 0) { if (!o.dot) this.ev.push({ k: 'hit', x: f.x, y: f.y, n: 0, crit: false, eff: 0, type: o.type, by: h.i, slot: o.slot ?? -1 }); return; }
    const s = f.st, b = h.b, m = o.m, slot = o.slot ?? -1, third = o.tag === 'third', eff = effOf(o.type, f.sp); let k = b.pow * eff, crit = false;
    if (f.mem.ext && this.final) { const q = this.final.takes(f, h); if (q <= 0) { if (!o.dot) this.ev.push({ k: 'hit', x: f.x, y: f.y, n: 0, crit: false, eff: 0, type: o.type, by: h.i, slot }); return; } k *= q; }
    if (m) { k *= species(b.sp).types.includes(o.type) ? (b.ability === 'adaptability' ? 1.42 : 1.22) : 1; const st = species(b.sp).baseStats, u = (st.atk - st.spa) / (st.atk + st.spa); k *= 1 + (m.phys ? u : -u) * 0.35; if (h.up.atk) k *= 1 + UP_ATK * h.up.atk;
      if (m.phys && has(h, 'muscleband')) k *= 1.18; if (!m.phys && has(h, 'wiseglasses')) k *= 1.18; if (eff > 1 && has(h, 'expertbelt')) k *= 1.25; if (m.way === 'burst' && has(h, 'throatspray')) k *= 1.3; if (m.way === 'dash' && has(h, 'blackbelt')) k *= 1.3; if (m.way === 'bolt' && b.ability === 'longreach') k *= 1.15;
      if (slot === 0) k *= (1 + bn(h, 'normal1') / 100 + ((h.m.fc ?? 0) * bn(h, 'bug3')) / 100) * (resOf(h, 'normal') ? 1.3 : 1) * (b.ability === 'technician' ? 1.25 : 1) * (has(h, 'choiceband') ? 1.35 : 1) * (has(h, 'choicespecs') ? 0.85 : 1) * (h.m.dbl ? 2 : 1);
      else if (slot > 0) k *= (rare(h, 'onemove') ? 2.3 : 1) * (rare(h, 'rapid') ? 0.7 : 1) * (has(h, 'choicespecs') ? 1.3 : 1) * (h.m.gale && fus(h, 'galewing') ? 1.4 : 1) * (m.cd >= 5 ? 1 + bn(h, 'steel4') / 100 : 1);
      if (m.way === 'arc' || m.way === 'dash') k *= 1 + bn(h, 'steel2') / 100; if (m.punch && b.ability === 'ironfist') k *= 1.25; if (m.way === 'dash' && b.ability === 'rockhead') k *= 1.2; if (!m.phys && b.ability === 'solarpower' && h.hp >= h.max * 0.7) k *= 1.25; if (eff < 1) k *= 1 + bn(h, 'bug5') / 100;
      const low = h.hp < h.max / 2; if (low && (b.ability === 'overgrow' && o.type === 'Grass' || b.ability === 'blaze' && o.type === 'Fire' || b.ability === 'torrent' && o.type === 'Water')) k *= 1.4; if (b.ability === 'flashfire' && o.type === 'Fire') k *= 1.12; if (h.m.pro) k *= 1.15; }
    if (this.w2) k *= F2.power(this, f, h, o.type, m, o.dot);
    if (!o.dot) {
      let add = 0; if (hypot(f.x - h.x, f.y - h.y) < f.d.body + 46) add += bn(h, 'fighting1'); if (h.hp < h.max / 2) add += bn(h, 'fighting3'); if (h.hp >= h.max * 0.7) add += bn(h, 'grass4'); if (s.brn > 0) add += bn(h, 'fire3'); if (s.wet > 0) add += bn(h, 'water1'); if (s.chill > 0 || s.frz > 0) add += bn(h, 'ice3'); if (f.hp < f.max * 0.35) add += bn(h, 'dark2'); add += min(10, h.m.kills ?? 0) * bn(h, 'ghost3'); if (third) add += bn(h, 'fighting2'); if (h.m.wrath! > this.t) add += 25;
      if (slot > 0 && h.m.ctr) add += bn(h, 'fighting4'); if (slot > 0 && h.m.full) add += bn(h, 'electric3');
      { const far = hypot(f.x - h.x, f.y - h.y), big = !!f.elite || !!f.d.title, still = s.slow > 0 || s.spe < 0;
        if (s.par > 0) add += bn(h, 'electric6'); add += min(10, s.psn) * bn(h, 'poison6'); if (f.hp >= f.max * 0.9) add += bn(h, 'dark5'); if (bn(h, 'normal5')) add += kinds(h) * bn(h, 'normal5'); const held = still || f.stun > 0.1 || s.frz > 0; if (held) add += bn(h, 'ground4') + (resOf(h, 'ground') ? 20 : 0); if (resOf(h, 'dragon') && h.hp >= h.max / 2) add += 20; if (resOf(h, 'fairy') && h.veil > 0) add += 20; if (resOf(h, 'steel') && h.armor > 0) add += 10;
        if ((h.m.keen ?? 0) > this.t) add += bn(h, 'steel6'); if ((h.m.rageT ?? 0) > this.t) add += min(5, h.m.rage ?? 0) * bn(h, 'dragon1'); if (big) add += bn(h, 'dragon5'); if (this.t < 10) add += bn(h, 'fire6'); if (h.m.cmbId === f.id) add += (h.m.cmb ?? 0) * bn(h, 'fighting6');
        if ((h.m.wp ?? 0) > this.t) add += 30; if (far > 150 && has(h, 'zoomlens')) add += 20; if (fus(h, 'meadow') && h.hp >= h.max) add += 12; if (fus(h, 'mud') && s.wet > 0) add += 10; if (rare(h, 'gold')) add += min(60, floor((b.gold ?? 0) / 25) * 3); if (rare(h, 'lantern')) add += (1 - h.hp / h.max) * 100; if (rare(h, 'hunter')) add += big ? 45 : -15; }
      if (has(h, 'metronome')) { h.m.metro = this.t - (h.m.metroT ?? -9) < 3 ? min(30, (h.m.metro ?? 0) + 1.5) : 0; h.m.metroT = this.t; add += h.m.metro; } 
      k *= 1 + add / 100; const p = 0.06 + bn(h, 'dark1') / 100 + (has(h, 'scopelens') ? 0.12 : 0) + (b.ability === 'keeneye' ? 0.15 : 0) + (s.brn > 0 && fus(h, 'dragonfire') ? 0.2 : 0) + (m?.crit ?? 0) + (o.crit ?? 0) + (this.w2 ? F2.crit(this, h) : 0); if ((third && fus(h, 'assassin')) || (fus(h, 'ambush') && this.t - (h.m.rolled ?? -9) < 1.2 && !!m) || this.rng.next() < p) { crit = true; k *= 1.6 + bn(h, 'dark4') / 100 + (has(h, 'razorclaw') ? 0.35 : 0) + ((s.chill > 0 || s.frz > 0) && fus(h, 'frostbite') ? 0.5 : 0); }
      if (rare(h, 'gambler')) k *= this.rnd(0.3, 2.3);
    }
    if (has(h, 'lifeorb')) k *= 1.22; if (has(h, 'ironball')) k *= 1.15; if (rare(h, 'glass')) k *= 1.6; if (s.weak > 0) k *= 1 + (f.mem.weak ?? 12) / 100; if (s.def < 0) k *= 1.2; if (f.elite === 'tough' && !(this.w2 && F2.plain(this, f))) k *= 0.72; if (this.guarded(f)) k *= GUARD;
    const n = max(1, Math.round(dmg * k * this.rnd(0.94, 1.06))); f.hp -= n; f.flash = 0.08; h.dealt += n; f.by = h.i; if (m?.contact && !o.dot) h.cq = this.t + CLOSE[0]; if (s.curse > 0) s.curseD += n;
    this.ev.push({ k: 'hit', x: f.x, y: f.y, n, crit, eff, type: o.type, by: h.i, slot, ...(o.dot ? { dot: true } : {}) });
    if (rare(h, 'vampire')) { if ((h.m.vampT ?? -9) < this.t - 1) { h.m.vampT = this.t; h.m.vamp = 0; } const g = min(4 - (h.m.vamp ?? 0), n * 0.03); if (g > 0) { h.m.vamp = (h.m.vamp ?? 0) + g; this.heal(h, g, true, true); } }
    if (has(h, 'shellbell')) { if ((h.m.shellT ?? -9) < this.t - 1) { h.m.shellT = this.t; h.m.shell = 0; } const g = min(2 - (h.m.shell ?? 0), n * 0.01); if (g > 0) { h.m.shell = (h.m.shell ?? 0) + g; this.heal(h, g, true); } } if (m?.drain) this.heal(h, min(6, n * m.drain * (slot === 0 ? 0.6 : 1)), slot === 0);
    if (!o.dot && !f.d.title) { const kb = ((o.kb ?? 0) / (f.elite ? 2 : 1)) * (has(h, 'ironball') ? 2 : 1), a = o.a ?? atan2(f.y - h.y, f.x - h.x); f.kx += cos(a) * kb * 1.7; f.ky += sin(a) * kb * 1.7; { const ct = !!o.m?.contact, p = slot > 0 ? (ct ? FLINCH[1] : 0.4) : ct ? FLINCH[0] : 0; if (p && !f.elite && f.cur && f.cur.t < (ct ? 0.7 : 0.5) && this.rng.next() < p) { this.breakOff(f, 0.45); if (ct) f.rest = max(f.rest, 1); } else f.stun = max(f.stun, 0.08); } }
    if (m && !o.dot) {
      h.m.rage = (h.m.rageT ?? 0) > this.t ? min(5, (h.m.rage ?? 0) + 1) : 1; h.m.rageT = this.t + 3; if (h.m.cmbId === f.id) h.m.cmb = min(5, (h.m.cmb ?? 0) + 1); else { h.m.cmbId = f.id; h.m.cmb = 0; }
      if (third) { if (fus(h, 'forge')) this.burn(f, h, 3); if (fus(h, 'stinger')) this.venom(f, h, 5); }
      this.onHit(f, h, m, slot, crit, n);
    }
    if (crit && bn(h, 'steel6')) h.m.keen = this.t + 3;
    if (f.hp > 0 && resOf(h, 'dark') && !f.d.title && f.hp < f.max * 0.12) { f.hp = 0; this.fx('exec', f.x, f.y); }
    if (f.hp <= 0) this.kill(f, h);
  }
  private onHit(f: Foe, h: Hero, m: MMove, slot: number, crit: boolean, n: number) {
    const s = f.st, long = (h.b.ability === 'synchronize' ? 1.5 : 1) * (has(h, 'gripclaw') ? 1.4 : 1), soft = slot > 0 ? 1 : 0.4, R = () => this.rng.next(); f.mem.long = long;
    if (m.ail && R() < m.ailP * (slot > 0 ? 1 : 0.35)) this.ail(f, h, m.ail); if (this.w2) F2.landed(this, f, h, m, slot); if (m.foe && (!m.x?.foeP || R() < m.x.foeP * (slot > 0 ? 1 : 0.35))) for (const k of ['atk', 'def', 'spe'] as const) if (m.foe[k]) { s[k] = min(s[k], m.foe[k]!); f.mem.dropT = this.t + 7 * long; }
    if (bn(h, 'fire1') && R() < soft) this.burn(f, h, 1); if (bn(h, 'water1') && (slot > 0 || R() < 0.4)) s.wet = 4 * long; if (bn(h, 'grass1') && slot > 0) this.seed(f, h); if (bn(h, 'poison1')) this.venom(f, h, slot > 0 ? 2 : 1); if (bn(h, 'ice1')) this.chill(f, h, bn(h, 'ice1') * (slot > 0 ? 1 : 0.45));
    if (bn(h, 'electric1') && (slot > 0 || R() < 0.3)) this.arcs(f, h, bn(h, 'electric1')); if (bn(h, 'psychic2') && slot > 0) { s.weak = 5 * long; f.mem.weak = bn(h, 'psychic2'); } if (bn(h, 'ghost1') && slot > 0 && s.curse <= 0) { s.curse = 2; s.curseD = 0; }
    if (resOf(h, 'ground')) s.slow = max(s.slow, 1.5 * long);
    if (slot > 0) {
      const g5 = bn(h, 'grass5'), e5 = bn(h, 'electric5'), g2 = bn(h, 'ground2'), f1 = bn(h, 'fairy1'), f2 = bn(h, 'fairy2');
      if (g5) s.slow = max(s.slow, g5 * long); if (e5 && R() < e5 / 100) s.par = max(s.par, 3 * long); if (g2) { f.mem.mud = this.t + 4; f.mem.mudN = g2; }
      if (f1 && !f.d.title && !f.mem.ext && R() < f1 / 100) { this.breakOff(f, 1.2); f.mem.charm = this.t + 1.2; this.fx('ping', f.x, f.y); } if (f2 && h.m.kiss) { h.m.kiss = 0; this.heal(h, f2, true); }
      if (has(h, 'toxicorb')) this.venom(f, h, 2); if (has(h, 'flameorb')) this.burn(f, h, 1);
    }
    if (fus(h, 'mud') && s.wet > 0) s.slow = max(s.slow, 2);
    if (crit && fus(h, 'fangs')) this.venom(f, h, 4); if (slot > 0 && has(h, 'kingsrock') && R() < 0.15) this.breakOff(f, 0.8);
    if (fus(h, 'steam') && s.brn > 0 && s.wet > 0 && f.steam < this.t) { f.steam = this.t + 1.5; this.fx('steam', f.x, f.y, 52); for (const g of this.foes) if (this.here(g) && hypot(g.x - f.x, g.y - f.y) < 52) this.strike(g, h, 45, { type: 'Water', tag: 'boon', kb: 40, a: atan2(g.y - f.y, g.x - f.x) }); }
    if (resOf(h, 'fighting')) { h.m.hits = (h.m.hits ?? 0) + 1; if (h.m.hits % 10 === 0) { this.fx('shock', h.x, h.y, 78); for (const g of this.foes) if (this.here(g) && hypot(g.x - h.x, g.y - h.y) < 78 + g.d.body) this.strike(g, h, 40, { type: 'Fighting', tag: 'boon', kb: 130 }); } }
    // both players on the same foe: their moves join
    if (slot > 0 && this.heroes.length > 1) { f.link[h.i] = this.t; if (this.t - f.link[1 - h.i]! < 2.5 && f.linkCd < this.t) { f.linkCd = this.t + 4; s.weak = max(s.weak, 3); f.mem.weak = max(f.mem.weak ?? 0, 20); this.ev.push({ k: 'link', x: f.x, y: f.y }); this.strike(f, h, 45, { type: m.type, tag: 'boon' }); } }
    void n;
  }
  ail(f: Foe, h: Hero, a: Ail) { const L = f.mem.long ?? 1; if (a === 'brn') this.burn(f, h, 2); else if (a === 'psn') this.venom(f, h, 3); else if (a === 'chill') this.chill(f, h, 1.2); else if (a === 'seed') this.seed(f, h); else if (a === 'par') f.st.par = max(f.st.par, 3 * L); else f.st.slow = max(f.st.slow, 3 * L); }
  burn(f: Foe, h: Hero, n: number) { f.st.brn = min(resOf(h, 'fire') ? 8 : 5, f.st.brn + n); f.st.brnT = 4 * (f.mem.long ?? 1); f.mem.brnBy = h.i; }
  venom(f: Foe, h: Hero, n: number) { f.st.psn = min(resOf(h, 'poison') ? 20 : 10, f.st.psn + n); f.st.psnT = 5 * (f.mem.long ?? 1) * (1 + bn(h, 'poison5') / 100); f.mem.psnBy = h.i; }
  seed(f: Foe, h: Hero) { f.st.seed = 4 * (f.mem.long ?? 1); f.mem.seedBy = h.i; }
  chill(f: Foe, h: Hero, n: number) { const s = f.st; if (s.frz > 0 || f.d.title && s.chill >= 4) { s.chillT = 3; return; } s.chill += n; s.chillT = 3 * (f.mem.long ?? 1); f.mem.iceBy = h.i; if (s.chill >= 5 && !f.d.title) { s.chill = 0; s.frz = (f.elite ? 0.9 : 1.7) ; f.mem.shat = 1; this.breakOff(f, s.frz); this.fx('freeze', f.x, f.y); } }
  private arcs(f: Foe, h: Hero, dmg: number) { const n = resOf(h, 'electric') ? 3 : 1, wet = fus(h, 'storm'); let from = f; const done = new Set([f.id]); for (let i = 0; i < n; i++) { let b: Foe | null = null, d = 130; for (const g of this.foes) if (this.here(g) && !done.has(g.id)) { const e = hypot(g.x - from.x, g.y - from.y); if (e < d) { d = e; b = g; } } if (!b) { if (i === 0) this.strike(f, h, dmg * 0.5 * (wet && f.st.wet > 0 ? 3 : 1), { type: 'Electric', tag: 'boon' }); return; } done.add(b.id); this.fx('arc', from.x, from.y, undefined, b.x, b.y); this.strike(b, h, dmg * (wet && b.st.wet > 0 ? 3 : 1), { type: 'Electric', tag: 'boon' }); from = b; } }
  /** 혹한 */ private thaw(f: Foe, h: Hero) { const n = bn(h, 'ice5'); if (!n) return; this.boom(f, h, 'blast.ice', 66, n, 'Ice'); for (const g of this.foes) if (g !== f && this.here(g) && g.hp > 0 && hypot(g.x - f.x, g.y - f.y) < 66 + g.d.body * 0.5) this.chill(g, h, 1.5); }
  private boom(f: Foe, h: Hero, look: string, r: number, dmg: number, type: string, not = true) { this.fx(look, f.x, f.y, r); for (const g of this.foes) if ((!not || g !== f) && this.here(g) && hypot(g.x - f.x, g.y - f.y) < r + g.d.body * 0.5) this.strike(g, h, dmg, { type, tag: 'boon', kb: 50, a: atan2(g.y - f.y, g.x - f.x) }); }
  kill(f: Foe, h: Hero) {
    if (f.mem.dead) return; f.mem.dead = 1; f.hp = 0; const mine = !!f.mem.ext && !f.d.title; /* what a 최종 보스 set up, or a copy of it: the boss fight's own event tells of its end */ this.kills++; h.kills++; h.m.kills = (h.m.kills ?? 0) + 1; if (!mine) this.ev.push({ k: 'kill', x: f.x, y: f.y, sp: f.sp, boss: !!f.d.title, elite: !!f.elite }); this.haz = this.haz.filter(z => z.own >= 0 || z.src !== f.id || (lit(z) && !z.on));
    const s = f.st, g4 = bn(h, 'fire4'), g2 = bn(h, 'grass2'), d3 = bn(h, 'dark3'), p3 = bn(h, 'poison3'); if (g2) this.heal(h, g2); if (d3) for (let k = 1; k < 4; k++) h.cds[k] = max(0, h.cds[k]! - d3); if (h.remote && d3) h.m.cdr = (h.m.cdr ?? 0) + d3;
    { const g5 = bn(h, 'ghost5'), d6 = bn(h, 'dark6'), s1 = bn(h, 'steel1'); if (g5 && !this.guest) this.own(h, { k: 'shot', look: 'dorb.ghost', x: f.x, y: f.y, r: 6, vx: 0, vy: -120, tell: 0, live: 2.6, dmg: g5, type: 'Ghost', kb: 10, seek: true, turn: 7, tag: 'boon' });
      if (d6 && !f.mem.kid) this.coins += d6; if (bn(h, 'bug4')) h.m.zeal = this.t + 5; if (s1 && h.armor < 30) h.armor = min(30, h.armor + s1); if (resOf(h, 'bug') && !f.mem.kid) this.bugs(h, f.x, f.y, 2, 12);
      if (rare(h, 'chain')) { for (let k = 1; k < 4; k++) h.cds[k] = 0; if (h.remote) h.m.cdr = (h.m.cdr ?? 0) + 30; } if (fus(h, 'stardust') && (s.weak > 0 || (f.mem.charm ?? 0) > this.t - 1)) this.heal(h, 2, true); }
    if (p3 && s.psn > 0) { const n = Math.ceil((s.psn * p3) / 100); for (const g of this.foes) if (g !== f && this.here(g) && hypot(g.x - f.x, g.y - f.y) < 90) this.venom(g, h, n); this.fx('spread', f.x, f.y, 90); }
    if (fus(h, 'spore') && s.seed > 0) this.own(h, { k: 'circle', look: 'pool.poison', x: f.x, y: f.y, r: 42, tell: 0.1, live: 3.5, tick: 0.5, dmg: 9, type: 'Poison', kb: 0, tag: 'cloud', floor: true });
    if (s.frz > 0 || s.chill > 0) this.thaw(f, h); if (g4) this.boom(f, h, 'blast.fire', 58, g4, 'Fire'); if (f.mem.shat && s.frz > 0 && resOf(h, 'ice')) this.boom(f, h, 'blast.ice', 74, 60, 'Ice');
    if (f.d.title) for (const g of this.foes) if (g !== f) { g.hp = 0; g.mem.dead = 1; if (!g.mem.ext) this.ev.push({ k: 'kill', x: g.x, y: g.y, sp: g.sp, boss: false, elite: false }); }
    if (f.elite === 'split' && !this.guest) for (const d of [-1, 1]) { const [x, y] = slide(this.room.walk, f.x + d * 16, f.y + 4, 12), k = this.spawn(f.sp, '', x, y, 0.55); k.hp = k.max = k.max * 0.42; k.mem.kid = 1; }
    if (f.elite === 'blast') this.add({ k: 'circle', look: 'blast.fire', x: f.x, y: f.y, r: 62, tell: 0.95, live: 0.22, dmg: 13, type: 'Fire', move: 'explosion' } as MzIn, -1, 0);
    const c = Math.round((f.mem.kid ? 0 : f.d.title ? 40 : f.d.cost * (f.elite ? 5 : 1.6)) * this.o.coin); for (let i = 0, left = c; left > 0; i++) { const v = min(left, max(1, Math.ceil(c / 6))), q = this.rnd(0, TAU); left -= v; this.drops.push({ id: this.n++, x: f.x, y: f.y, vx: cos(q) * this.rnd(40, 100), vy: sin(q) * this.rnd(40, 100), k: 'coin', n: v, t: 0 }); }
    if (!f.mem.kid && this.rng.next() < (f.elite ? 0.5 : 0.07) + bn(h, 'normal4') / 100) this.drops.push({ id: this.n++, x: f.x, y: f.y, vx: 0, vy: 0, k: 'berry', n: 8, t: 0 });
    if (!f.mem.kid && fus(h, 'pollen') && this.rng.next() < 0.15) this.drops.push({ id: this.n++, x: f.x + 6, y: f.y, vx: 0, vy: 0, k: 'berry', n: 8, t: 0 });
  }

  // ---------------- foes ----------------
  spawn(sp: string, elite: string, x: number, y: number, delay = 0.75, d = this.o.defs[sp]!, quiet = false): Foe {
    const hp = d.hp * this.o.hpk * (elite ? 2.3 : 1); const f: Foe = { id: this.n++, sp, d, x, y, face: Math.PI / 2, hp, max: hp, born: this.t + delay, anim: 'idle', a0: this.t, loop: true, once: 0, cur: null, rest: this.rnd(0.35, 1.1), tg: 0, goal: null, kx: 0, ky: 0, stun: 0, st: noSt(), by: 0, flash: 0, elite, phase: 0, safe: 0, air: 0, airTo: 0, last: '', mem: {}, link: [-9, -9], linkCd: 0, steam: 0, used: new Map(), roam: 0 };
    if (d.title) f.rest = 1.2; if (this.o.final && d.title) f.mem.ext = 1; this.foes.push(f); if (!quiet) this.ev.push({ k: 'spawn', x, y, sp, t: delay }); return f;
  }
  private stepWaves() {
    if (this.phase === 'in') { if (this.t > 0.5) { this.phase = 'fight'; this.next(); } return; } if (this.phase !== 'fight') return;
    const T = this.trial, hold = T?.k === 'hold'; if (T && T.ok === null) { T.left = T.k === 'clean' ? T.n - this.heroes.reduce((s, h) => s + h.took, 0) : max(0, T.left - DT); if (!hold && (T.k === 'clean' ? T.left < 0 : T.left <= 0)) { T.ok = false; this.ev.push({ k: 'trial', ok: false }); } }
    if (hold && T!.left <= 0) { this.births = []; for (const f of this.foes) { f.hp = 0; f.mem.dead = 1; this.fx('blink', f.x, f.y); } this.done(); return; }
    this.waveT += DT; for (const b of this.births) if (b.t <= this.t) this.spawn(b.sp, b.elite, b.x, b.y); this.births = this.births.filter(b => b.t > this.t);
    if (this.births.length) return; const left = this.foes.length, more = hold || this.wave + 1 < this.o.waves.length;
    if (more && (left === 0 || (left <= 1 && this.waveT > 5) || this.waveT > (hold ? 8 : 26))) this.next(); else if (!more && left === 0) this.done();
  }
  /** The last foe is gone (or the time of a 버티기의 방 is up). */
  private done() { const T = this.trial; if (T && T.ok === null) { T.ok = true; this.ev.push({ k: 'trial', ok: true }); } this.phase = 'clear'; this.haz = this.haz.filter(z => z.own >= 0); this.ev.push({ k: 'clear' }); for (const h of this.heroes) if (h.down <= 0) this.heal(h, (has(h, 'leftovers') ? 4 : 0) + (fus(h, 'spring') ? 6 : 0) + (fus(h, 'meadow') ? 5 : 0) + ((h.max - h.hp) * bn(h, 'fairy5')) / 100); }
  private next() {
    const L = this.o.waves, w = L[++this.wave % L.length]!; this.waveT = 0; if (L.length > 1 && this.trial?.k !== 'hold') this.ev.push({ k: 'wave', n: this.wave + 1, of: L.length });
    w.forEach(([sp, elite], i) => { const boss = !!this.o.defs[sp]?.title, [x, y] = boss ? (this.o.final ? [0, -75] : [480, 330]) : this.open(480, 360, 120, 16); this.births.push({ t: this.t + i * 0.12, sp, elite: elite ?? '', x, y }); });
  }

  // ---------------- room devices ----------------
  private layDevs(kinds: string[]) {
    const R = this.room, S = R.spots, [sx, sy] = R.start, P = R.props, clear = (x: number, y: number) => { for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i + 1]! - x) < 30 && Math.abs(P[i + 2]! - y) < 24) return false; return true; };
    for (const k of kinds) {
      let at: [number, number] | null = null; for (let i = 0; i < 80 && !at; i++) { const c = S[floor(this.drng.next() * S.length)]!, x = (c % 240) * 4 + 2, y = floor(c / 240) * 4 + 2; if (dist(R.walk, x, y) >= 36 && hypot(x - sx, y - sy) >= 170 && !R.doors.some(d => hypot(x - d[0], y - d[1]) < 96) && !this.devs.some(d => hypot(x - d.x, y - d.y) < 150) && (i > 50 || clear(x, y))) at = [x, y]; }
      if (!at) continue; let a = 0, far = 0; for (let q = 0; q < 8; q++) { const l = ray(R.fly, at[0], at[1], (q / 8) * TAU, 520, 3); if (l > far) { far = l; a = (q / 8) * TAU; } }
      this.devs.push({ k, x: at[0], y: at[1], t: 1.2 + this.drng.next() * 3, a, on: 0 }); this.spots.push({ id: `dev${this.devs.length}`, k: 'dev', x: at[0], y: at[1], r: 0, on: false, tag: k });
    }
  }
  /** Nobody walks through what stands there. */
  private feet() {
    for (const s of this.spots) { const r0 = s.k === 'dev' ? DEVS[s.tag!]?.solid : 0; if (!r0) continue; const out = (o: { x: number; y: number }, body: number, F: Float32Array) => { const dx = o.x - s.x, dy = o.y - (s.y - 3), l = hypot(dx, dy), m = r0 + body; if (l >= m) return; [o.x, o.y] = slide(F, s.x + (l > 0.01 ? dx / l : 1) * m, s.y - 3 + (l > 0.01 ? dy / l : 0) * m, body); };
      for (const h of this.heroes) if (!h.gone && (this.guest ? h.i === this.meI : !h.remote)) out(h, BODY, this.room.walk); if (!this.guest) for (const f of this.foes) if (f.air < 0.3 && !f.d.float) out(f, f.d.body * 0.75, this.room.walk); }
  }
  private dz(z: MzIn & { dv: string; pw: number; type: string }): Mz { return this.add({ kb: 0, ...z, tag: 'dev' }, -1, 0); }
  private stepDevs() {
    const R = this.drng, rn = (a: number, b: number) => a + (b - a) * R.next(), W = this.room.walk;
    for (const d of this.devs) {
      if (d.k === 'well' && d.on > this.t) for (const f of this.foes) if (this.here(f) && !f.d.title) { const dx = d.x - f.x, dy = d.y - f.y, l = hypot(dx, dy); if (l < WELL_R && l > 8) [f.x, f.y] = slide(f.d.float ? this.room.fly : W, f.x + (dx / l) * 46 * DT, f.y + (dy / l) * 52 * DT, f.d.body * 0.75); }
      if ((d.t -= DT) > 0) continue; const { x, y, k } = d, near = (far: number): [number, number] => { const q = rn(0, TAU), l = rn(30, far); return slide(W, x + cos(q) * l, y + sin(q) * l, 10); };
      switch (k) {
        case 'spore': this.dz({ dv: k, k: 'circle', look: 'pool.poison', x, y, r: 42, tell: 0.9, live: 3, tick: 0.5, dmg: 5, pw: 5, type: 'Poison', floor: true }); d.t = rn(6.5, 8.5); break;
        case 'thorn': this.dz({ dv: k, k: 'circle', look: 'spike.grass', x, y, r: 38, tell: 0.85, live: 0.22, dmg: 12, pw: 20, type: 'Grass', slow: 1 }); d.t = rn(4.6, 6.2); break;
        case 'rockfall': { const [p, q] = near(95); this.dz({ dv: k, k: 'circle', look: 'fall.rock', x: p, y: q, r: 30, tell: 1, live: 0.22, dmg: 14, pw: 26, type: 'Rock', kb: 90 }); d.t = rn(3.4, 4.8); break; }
        case 'crystal': this.dz({ dv: k, k: 'ring', look: 'wave.steel', x, y, r0: 16, rv: 100, w: 12, tell: 0.9, live: 0.8, dmg: 11, pw: 15, type: 'Steel' }); d.t = rn(6.5, 8); break;
        case 'vent': this.dz({ dv: k, k: 'circle', look: 'pillar.fire', x, y, r: 32, tell: 0.95, live: 1, tick: 0.35, dmg: 8, pw: 9, type: 'Fire' }); d.t = rn(4.2, 5.6); break;
        case 'lava': this.dz({ dv: k, k: 'circle', look: 'pool.lava', x, y, r: 34, tell: d.on ? 0.02 : 1, live: 6.3, tick: 0.6, dmg: 7, pw: 8, type: 'Fire', floor: true }); d.on = 1; d.t = 6; break;
        case 'well': this.dz({ dv: k, k: 'circle', look: 'vortex.space', x, y, r: WELL_R, tell: 0.8, live: 3, dmg: 0, pw: 0, type: 'Psychic', pull: 80, pullR: WELL_R }); this.dz({ dv: k, k: 'circle', look: 'blast.space', x, y, r: 30, tell: 3.7, live: 0.22, dmg: 14, pw: 24, type: 'Psychic', kb: 110 }); d.on = this.t + 3.8; d.t = rn(9, 11); break;
        case 'warp': this.dz({ dv: k, k: 'circle', look: 'zone.time', x, y, r: 50, tell: d.on ? 0.02 : 1, live: 6.3, dmg: 0, pw: 0, type: 'Psychic', slow: 0.25 }); d.on = 1; d.t = 6; break;
        case 'icicle': { const [p, q] = near(90); this.dz({ dv: k, k: 'circle', look: 'fall.ice', x: p, y: q, r: 28, tell: 1, live: 0.22, dmg: 12, pw: 20, type: 'Ice', slow: 1.2 }); d.t = rn(3.6, 5); break; }
        case 'mist': this.dz({ dv: k, k: 'circle', look: 'zone.ice', x, y, r: 56, tell: 1, live: 4.5, tick: 0.7, dmg: 4, pw: 5, type: 'Ice', slow: 0.3 }); d.t = rn(8, 9.5); break;
        case 'rod': this.dz({ dv: k, k: 'circle', look: 'bolt.volt', x, y, r: 44, tell: 1, live: 0.22, dmg: 15, pw: 28, type: 'Electric', kb: 60 }); d.t = rn(5, 6.5); break;
        case 'gust': this.dz({ dv: k, k: 'line', look: 'lane.wind', x, y, a: d.a, w: 32, len: ray(this.room.fly, x, y, d.a, 240, 3), tell: 0.9, live: 0.5, dmg: 8, pw: 6, type: 'Flying', kb: 300 } as MzIn & { dv: string; pw: number; type: string }); d.t = rn(5.5, 7); break;
        case 'obelisk': { d.a += TAU / 8; this.dz({ dv: k, k: 'line', look: 'beam.gold', x, y, a: d.a, w: 14, len: max(70, ray(this.room.fly, x, y, d.a, 200, 3)), tell: 1, live: 0.3, dmg: 13, pw: 22, type: 'Psychic', kb: 60 } as MzIn & { dv: string; pw: number; type: string }); d.t = rn(4.4, 5.8); break; }
        case 'quicksand': this.dz({ dv: k, k: 'circle', look: 'zone.ground', x, y, r: 46, tell: d.on ? 0.02 : 1, live: 6.3, tick: 0.8, dmg: 3, pw: 3, type: 'Ground', slow: 0.35, floor: true }); d.on = 1; d.t = 6; break;
        case 'wispfire': { const [p, q] = near(85); this.dz({ dv: k, k: 'circle', look: 'pillar.ghost', x: p, y: q, r: 26, tell: 1, live: 1.6, tick: 0.4, dmg: 6, pw: 7, type: 'Ghost' }); d.t = rn(3.8, 5); break; }
        case 'grasp': { let a = d.a, far = 220; for (const o of [...this.alive, ...this.foes.filter(f => this.here(f) && !f.d.title)]) { const l = hypot(o.x - x, o.y - y); if (l < far) { far = l; a = atan2(o.y - y, o.x - x); } }
          this.dz({ dv: k, k: 'line', look: 'slash.ghost', x, y, a, w: 22, len: max(60, min(170, ray(this.room.fly, x, y, a, 170, 3))), tell: 0.9, live: 0.25, dmg: 12, pw: 20, type: 'Ghost', slow: 1 } as MzIn & { dv: string; pw: number; type: string }); d.t = rn(4.6, 6); break; }
        case 'geyser': this.dz({ dv: k, k: 'circle', look: 'pillar.water', x, y, r: 32, tell: 0.95, live: 0.5, dmg: 9, pw: 14, type: 'Water', kb: 260 }); d.t = rn(4, 5.4); break;
        case 'current': this.dz({ dv: k, k: 'line', look: 'lane.water', x, y, a: d.a, w: 34, len: max(70, ray(this.room.fly, x, y, d.a, 250, 3)), tell: d.on ? 0.02 : 1, live: 6.3, tick: 0.5, dmg: 2, pw: 2, type: 'Water', kb: 150, floor: true } as MzIn & { dv: string; pw: number; type: string }); d.on = 1; d.t = 6; break;
        default: d.t = 99;
      }
    }
  }
  /** A device's attack on the foes standing in it: `pw` of a plain foe's health, whatever the zone. */
  private devHit(z: Mz) {
    for (const f of this.foes) {
      if (!this.here(f) || f.d.title || f.safe > 0 || !covers(z, f.x, f.y, f.d.body)) continue; if (z.slow) f.st.slow = max(f.st.slow, z.slow + 0.3); const k = 'f' + f.id, last = z.hit.get(k); if (z.pw <= 0 || (last !== undefined && (!z.tick || this.t - last < z.tick))) continue; z.hit.set(k, this.t);
      const eff = effOf(z.type, f.sp), n = max(1, Math.round(z.pw * this.o.hpk * eff)); f.hp -= n; f.flash = 0.08; this.ev.push({ k: 'hit', x: f.x, y: f.y, n, crit: false, eff, type: z.type, by: -1, slot: -1, ...(z.tick ? { dot: true } : {}) });
      if (z.dv === 'rod') f.st.par = max(f.st.par, 2.5); if (z.dv === 'current') { f.kx += cos(z.a!) * 110; f.ky += sin(z.a!) * 110; } if (!z.tick) { f.stun = max(f.stun, 0.15); if (z.kb) { const a = z.k === 'line' ? z.a! : atan2(f.y - z.y, f.x - z.x); f.kx += cos(a) * z.kb * 1.2; f.ky += sin(a) * z.kb * 1.2; } }
      if (f.hp <= 0) this.kill(f, this.alive[0] ?? this.heroes[0]!);
    }
  }
  /** A place by a wall, far from the doors, the way in and the middle: where a room hides its secret. */
  nook(seed: number): [number, number] {
    const x = new Rng(seed), R = this.room, S = R.spots; let b = this.middle(), e = -1;
    for (let i = 0; i < 90; i++) { const c = S[floor(x.next() * S.length)]!, p = (c % 240) * 4 + 2, q = floor(c / 240) * 4 + 2; if (dist(R.walk, p, q) > 30) continue; const far = min(hypot(p - 480, q - 380) * 1.2, hypot(p - R.start[0], q - R.start[1]), ...R.doors.map(d => hypot(p - d[0], q - d[1]))); if (far > e) { e = far; b = [p, q]; } }
    return b;
  }
  /** A 수호하는 정예 stands by: what this one takes is cut. */
  guarded(f: Foe) { if (f.elite === 'guard' || f.d.title) return false; for (const g of this.foes) if (g.elite === 'guard' && !(this.w2 && F2.plain(this, g)) && g !== f && g.hp > 0 && g.born <= this.t && hypot(g.x - f.x, g.y - f.y) < GUARD_R) return true; return false; }
  breakOff(f: Foe, stun: number) { if (f.mem.ext) return; /* a 최종 보스 and what is its: the brain's attacks go on, so none may vanish (from the room, and so from a guest's screen) */ f.cur = null; f.goal = null; f.airTo = 0; f.stun = max(f.stun, stun); f.rest = max(f.rest, 0.4 + stun * 0.5); this.haz = this.haz.filter(z => z.src !== f.id || z.own >= 0 || (lit(z) && !z.on && z.k !== 'line')); f.anim = 'hurt'; f.a0 = this.t; f.loop = false; f.once = this.t + stun; }
  private ghost(f: Foe) { f.flash = max(0, f.flash - DT); if (f.tx !== undefined) { const k = min(1, DT * 14); f.x += (f.tx - f.x) * k; f.y += (f.ty! - f.y) * k; } }
  private stepFoe(f: Foe) {
    f.flash = max(0, f.flash - DT); f.safe = max(0, f.safe - DT); if (f.born > this.t) return; this.status(f); if (this.w2 && f.hp > 0 && F2.foeTick(this, f) && !f.mem.ext) return; if (f.hp <= 0 || f.mem.ext) return; /* a 최종 보스 and what is its: the brain moves them (final.ts) */ this.me = f; f.air += clamp(f.airTo - f.air, -DT * 4, DT * 3);
    if (f.once && this.t >= f.once) { f.once = 0; f.anim = 'idle'; f.a0 = this.t; f.loop = true; }
    if (f.elite === 'spiky' && !(this.w2 && F2.plain(this, f)) && !this.guest && f.st.frz <= 0 && (f.mem.eT ??= this.t + this.rnd(2, 3.2)) <= this.t) { f.mem.eT = this.t + this.rnd(4.2, 5.6); this.add({ k: 'circle', look: `spike.${f.d.el}`, x: f.x, y: f.y, r: f.d.body + 36, tell: 0.8, live: 0.22, dmg: 9, type: 'Grass', move: 'spikes', on: true } as MzIn, -1, f.id); }
    const F = f.d.float ? this.room.fly : this.room.walk; if (Math.abs(f.kx) + Math.abs(f.ky) > 2) { const k = Math.exp(-DT * 9); [f.x, f.y] = slide(F, f.x + f.kx * DT, f.y + f.ky * DT, f.d.body * 0.8); f.kx *= k; f.ky *= k; }
    if (f.st.frz > 0) { f.st.frz -= DT; if (f.st.frz <= 0) { const h = this.heroes[f.mem.iceBy ?? 0]!; f.mem.shat = 0; this.thaw(f, h); if (resOf(h, 'ice')) this.boom(f, h, 'blast.ice', 74, 60, 'Ice', false); } return; }
    if (f.stun > 0) { f.stun -= DT; if (!f.cur) return; }
    // whom it is after
    const L = this.alive.filter(h => !(h.m.hide! > this.t)); let best = L[0] ?? this.alive[0]; if (!best) return; if (!f.cur) { let bd = 1e9; for (const h of L) { const d = hypot(h.x - f.x, h.y - f.y) * (h.i === f.tg ? 0.8 : 1) * ((f.mem.taunt ?? 0) > this.t && f.mem.tauntBy === h.i ? 0.2 : 1); if (d < bd) { bd = d; best = h; } } f.tg = best.i; } this.tg = this.heroes[f.tg]!; if (this.tg.gone || this.tg.down > 0) { f.tg = best.i; this.tg = best; }
    if (f.d.title && f.phase === 0 && f.hp < f.max * 0.5) { f.phase = 1; this.breakOff(f, 0); this.haz = this.haz.filter(z => z.own >= 0); f.safe = 1.5; f.rest = 1.6; this.pose('roar', 1.4, this.aim()); this.ev.push({ k: 'phase', id: f.id }); if (f.d.say) this.say(f.d.say[1]); return; }
    const s = f.st, rate = (s.par > 0 ? 0.72 : 1) * (s.slow > 0 ? 0.78 : 1) * (s.spe < 0 ? 0.85 : 1) * (1 - min(5, s.chill) * (f.d.title ? 0.03 : 0.07)) * (f.elite === 'quick' && !(this.w2 && F2.plain(this, f)) ? 1.25 : 1) * (this.w2 ? F2.pace(this, f) : 1), slowW = (s.wet > 0 ? 0.8 : 1) * rate;
    if (this.w2 && f.goal && F2.held(this, f)) f.goal = null;
    if (f.goal) { const dx = f.goal.x - f.x, dy = f.goal.y - f.y, l = hypot(dx, dy), v = f.goal.v * DT * (f.cur ? 1 : slowW); if (l <= v) { f.x = f.goal.x; f.y = f.goal.y; f.goal = null; } else { const [x, y] = f.air > 0.3 ? [f.x + (dx / l) * v, f.y + (dy / l) * v] : slide(F, f.x + (dx / l) * v, f.y + (dy / l) * v, f.d.body * 0.75); if (hypot(x - f.x, y - f.y) < v * 0.25) f.goal = null; f.x = x; f.y = y; } }
    if (f.cur) { const c = f.cur, was = c.t; c.t += DT * rate; for (const e of c.s.list) if (e.t > was && e.t <= c.t && f.cur === c) e.fn(); if (f.cur === c && c.t >= c.end) { f.cur = null; f.goal = null; f.rest = c.act.rest * (f.phase ? 0.78 : 1) * this.rnd(0.85, 1.2) / (1 + this.o.asc * 0.05); this.pose('idle'); } return; }
    f.rest -= DT * rate; this.drift(f, slowW); const mv = f.anim === 'walk' || f.anim === 'idle'; if (mv && !f.once) { const w = f.mem.mv ? 'walk' : 'idle'; if (f.anim !== w) { f.anim = w; f.a0 = this.t; f.loop = true; } }
    if (f.rest <= 0 && (f.d.title || this.gate <= this.t)) this.choose(f);
  }
  private drift(f: Foe, k: number) { // where it goes between attacks, round corners if it has to
    const h = this.tg, d = hypot(h.x - f.x, h.y - f.y), F = f.d.float ? this.room.fly : this.room.walk, see = clear(F, f.x, f.y, h.x, h.y, f.d.body * 0.6), a = atan2(h.y - f.y, h.x - f.x); f.face = see ? a : f.face; f.mem.mv = 0; if (f.goal || f.d.mode === 'still' || (this.w2 && F2.held(this, f))) return;
    let q: number | null = null, v = f.d.walk; const want = f.d.mode === 'chase' ? f.d.body + 22 : f.d.mode === 'circle' ? 96 : f.d.keep ?? 140;
    if (!see) { if (this.t >= this.flowT) { this.flowT = this.t + 0.25; this.flows.clear(); } let fl = this.flows.get(h.i); if (!fl) { fl = flowTo(this.room, h.x, h.y); this.flows.set(h.i, fl); } q = f.d.float ? a : follow(fl, f.x, f.y); }
    else if (f.d.mode === 'chase') { if (d > want) q = a; } else if (f.d.mode === 'flit') { if (f.roam < this.t) { f.roam = this.t + this.rnd(0.8, 1.8); f.mem.dir = this.rnd(0, TAU); } q = d > 200 ? a : d < 70 ? a + Math.PI : f.mem.dir ?? 0; }
    else { if (f.roam < this.t) { f.roam = this.t + this.rnd(1.2, 2.6); f.mem.dir = this.side; } q = d < want * 0.7 ? a + Math.PI + (f.mem.dir ?? 1) * 0.5 : d > want * 1.35 ? a : a + (Math.PI / 2) * (f.mem.dir ?? 1); if (d >= want * 0.7 && d <= want * 1.35) v *= 0.7; }
    let x = f.x, y = f.y; if (q !== null) { x += cos(q) * v * k * DT; y += sin(q) * v * k * DT; f.mem.mv = 1; if (!see) f.face = q; }
    for (const g of this.foes) if (g !== f && g.born <= this.t) { const dx = f.x - g.x, dy = f.y - g.y, e = hypot(dx, dy), m = f.d.body + g.d.body; if (e < m && e > 0.1) { const p = ((m - e) / m) * 60 * DT; x += (dx / e) * p; y += (dy / e) * p; } }
    if (d < f.d.body + BODY - 2 && d > 0.1) { x -= ((h.x - f.x) / d) * 50 * DT; y -= ((h.y - f.y) / d) * 50 * DT; }
    const [p, r] = slide(F, x, y, f.d.body * 0.75); if (q !== null && f.d.mode !== 'chase' && hypot(p - f.x, r - f.y) < v * k * DT * 0.4) f.roam = 0; f.x = p; f.y = r;
  }
  private choose(f: Foe) {
    if (this.w2 && F2.balks(this, f)) return;
    const h = this.tg, d = hypot(h.x - f.x, h.y - f.y), see = clear(this.room.fly, f.x, f.y, h.x, h.y, 4), l = f.d.acts.filter((a, i) => (!this.w2 || F2.may(this, f, i)) && d >= a.lo && d <= a.hi && (a.blind || see) && (a.ph ?? 0) <= f.phase && (!a.can || a.can(this, f)) && (!a.wide || !!f.d.title || this.t >= this.wideAt) && (a.id !== f.last || f.d.acts.length < 2 || !f.d.title)); if (!l.length) { f.rest = 0.15; return; }
    const w = (a: FAct) => a.w / (1 + (f.used.get(a.id) ?? 0) * (f.d.title ? 0.35 : 0)); let r = this.rng.next() * l.reduce((s, a) => s + w(a), 0); const act = l.find(a => (r -= w(a)) <= 0) ?? l[0]!;
    f.last = act.id; f.used.set(act.id, (f.used.get(act.id) ?? 0) + 1); f.goal = null; this.gate = max(this.gate, this.t + (this.o.gate ?? 0.42)); this.begin(f, act); if (act.wide && !f.d.title) this.wideAt = this.t + (f.cur?.end ?? 1) + WIDE_GAP;
  }
  begin(f: Foe, act: FAct) { this.me = f; const s = new Script(), c: NonNullable<Foe['cur']> = { act, s, t: -1e-9, end: 0 }; f.cur = c; { const h = this.heroes[f.tg] ?? this.tg; if (h) { c.bx = h.x; c.by = h.y; c.dt = 0; } } this.ev.push({ k: 'foecast', id: f.id, move: act.move, ...(act.big ? { big: true } : {}) }); c.end = act.run(this, s, f); }
  private status(f: Foe) {
    const s = f.st, L = this.heroes; s.wet = max(0, s.wet - DT); s.weak = max(0, s.weak - DT); s.par = max(0, s.par - DT); s.slow = max(0, s.slow - DT); if (s.chill > 0 && (s.chillT -= DT) <= 0) s.chill = 0; if ((f.mem.dropT ?? 0) && f.mem.dropT! < this.t) { s.atk = s.def = s.spe = 0; f.mem.dropT = 0; }
    f.mem.dot = (f.mem.dot ?? 0.5) - DT; const tick = f.mem.dot <= 0; if (tick) f.mem.dot += 0.5;
    if (s.brn > 0) { const h = L[f.mem.brnBy ?? 0]!; if (tick) this.strike(f, h, ((bn(h, 'fire1') || 2) * s.brn * (resOf(h, 'fire') ? 2 : 1)) / 2, { type: 'Fire', dot: true }); if ((s.brnT -= DT) <= 0) s.brn = 0; }
    if (f.hp > 0 && s.psn > 0) { const h = L[f.mem.psnBy ?? 0]!; if (tick) this.strike(f, h, ((bn(h, 'poison1') || 1.4) * s.psn * (1 + bn(h, 'poison5') / 100)) / 2, { type: 'Poison', dot: true }); if ((s.psnT -= DT) <= 0) s.psn = 0; }
    if (f.hp > 0 && s.seed > 0) { const h = L[f.mem.seedBy ?? 0]!; if (tick) { this.strike(f, h, (bn(h, 'grass1') || 4) / 2, { type: 'Grass', dot: true }); this.heal(h, 0.25, true); if (fus(h, 'spore')) this.venom(f, h, 1); if (resOf(h, 'grass') && s.seed > 1 && this.rng.next() < 0.3) { const g = this.foes.find(q => q !== f && this.here(q) && q.st.seed <= 0 && hypot(q.x - f.x, q.y - f.y) < 90); if (g) this.seed(g, h); } } s.seed -= DT; }
    if (f.hp > 0 && s.curse > 0 && (s.curse -= DT) <= 0) { s.curse = 0; const h = L[f.by]!, n = 12 + (s.curseD * (bn(h, 'ghost1') || 28)) / 100 / max(1, h.b.pow); this.fx('curse', f.x, f.y, resOf(h, 'ghost') ? 70 : 30); if (fus(h, 'wisp')) for (const g of this.foes) if (this.here(g) && hypot(g.x - f.x, g.y - f.y) < 80) this.burn(g, h, 3); if (fus(h, 'nightmare')) this.orbs(h, f.x, f.y, 3, bn(h, 'psychic1') || 10); if (resOf(h, 'ghost')) this.boom(f, h, 'blast.ghost', 70, n * 0.6, 'Ghost'); this.strike(f, h, min(n, 260), { type: 'Ghost', tag: 'boon' }); }
  }

  // ---------------- what is on the ground and in the air ----------------
  private stepHaz() {
    const F = this.room.fly, mirrors = this.haz.filter(z => z.tag === 'mirror' && lit(z));
    for (const z of [...this.haz]) {
      if (z.ext) { if (z.k === 'shot' && lit(z) && mirrors.some(m => hypot(m.x - z.x, m.y - z.y) < m.r! + 4)) { this.fx('ping', z.x, z.y); z.t = z.tell + z.live; continue; } if (lit(z)) { const L = lying(z); for (const h of this.heroes) if (!h.gone && h.down <= 0 && (this.guest ? h.i === this.meI : !h.remote) && covers(z, h.x, h.y, L ? -1 : FINAL_BODY)) this.touch(z, h); else if (L) z.hit.delete('e' + h.i); } continue; }
      const was = z.t; z.t += DT; if (z.on) { const o = z.own >= 0 ? this.heroes[z.own] : this.foes.find(f => f.id === z.src); if (o) { z.x = o.x; z.y = o.y; } }
      if (z.track && z.t < z.track && z.own < 0) { const h = this.heroes[z.who] ?? this.heroes[0]!; if (z.k === 'line' || z.k === 'cone' || (z.k === 'ring' && z.half !== undefined)) { z.a = atan2(h.y - z.y, h.x - z.x); if (z.reach && z.k === 'line') z.len = ray(F, z.x, z.y, z.a, z.reach, 3); } else { z.x = h.x; z.y = h.y; } }
      if (was < z.tell && z.t >= z.tell || (was === 0 && z.tell <= 0)) this.ev.push({ k: 'live', h: z }); if (!lit(z)) continue;
      if (z.k === 'shot') {
        if (z.acc) { const k = 1 + z.acc * DT; z.vx! *= k; z.vy! *= k; } if (z.bend) { const c = cos(z.bend * DT), q = sin(z.bend * DT), vx = z.vx!; z.vx = vx * c - z.vy! * q; z.vy = vx * q + z.vy! * c; }
        if (z.turn) { let tx = 0, ty = 0, d = 1e9; if (z.own < 0) for (const h of this.alive) { const e = hypot(h.x - z.x, h.y - z.y); if (e < d) { d = e; tx = h.x; ty = h.y; } } else for (const f of this.foes) if (this.here(f) && !z.hit.has('f' + f.id)) { const e = hypot(f.x - z.x, f.y - z.y); if (e < d) { d = e; tx = f.x; ty = f.y; } } if (d < 1e8) { const v = hypot(z.vx!, z.vy!), c = atan2(z.vy!, z.vx!), n = c + clamp(wrap(atan2(ty - z.y, tx - z.x) - c), -z.turn * DT, z.turn * DT); z.vx = cos(n) * v; z.vy = sin(n) * v; } }
        z.x += z.vx! * DT; z.y += z.vy! * DT; const d = dist(F, z.x, z.y);
        if (d < 1.5) { if (z.bounce) { z.bounce--; const gx = dist(F, z.x + 4, z.y) - dist(F, z.x - 4, z.y), gy = dist(F, z.x, z.y + 4) - dist(F, z.x, z.y - 4), l = hypot(gx, gy) || 1, q = (z.vx! * gx + z.vy! * gy) / l; if (q < 0) { z.vx! -= (2 * q * gx) / l; z.vy! -= (2 * q * gy) / l; } z.x += (gx / l) * 3; z.y += (gy / l) * 3; } else { z.t = z.tell + z.live; continue; } }
        if (z.own < 0 && mirrors.some(m => hypot(m.x - z.x, m.y - z.y) < m.r! + 4)) { this.fx('ping', z.x, z.y); z.t = z.tell + z.live; continue; }
      }
      if (z.own < 0) { const L = lying(z); for (const h of this.heroes) if (!h.gone && h.down <= 0 && (this.guest ? h.i === this.meI : !h.remote) && covers(z, h.x, h.y, L ? -1 : z.fin ? FINAL_BODY : BODY)) this.touch(z, h); else if (L) z.hit.delete('e' + h.i); if (z.dv && !this.guest) this.devHit(z); }
      else if (!this.guest) { const h = this.heroes[z.own]!; for (const f of this.foes) { if (!this.here(f) || !covers(z, f.x, f.y, f.d.body)) continue; const k = 'f' + f.id, last = z.hit.get(k); if (last !== undefined && (!z.tick || this.t - last < z.tick)) continue; if (z.tag === 'mirror') continue; z.hit.set(k, this.t);
        const a = z.k === 'shot' ? atan2(z.vy!, z.vx!) : z.k === 'cone' || z.k === 'line' || (z.k === 'ring' && z.half !== undefined) ? z.a! : atan2(f.y - z.y, f.x - z.x);
        if (z.m && !z.m.bp) this.onHit(f, h, z.m, z.slot, false, 0); else this.strike(f, h, z.dmg, { m: z.m, slot: z.slot, type: z.type, kb: z.kb, a, tag: z.tag, dot: z.floor });
        if (this.w2 && z.tag?.startsWith('x:')) F2.stepped(this, f, h, z.tag); if (z.tag === 'web') f.st.slow = max(f.st.slow, bn(h, 'bug2')); else if (z.tag === 'sand') f.st.slow = max(f.st.slow, 1); else if (z.tag === 'wet') f.st.wet = 4; else if (z.tag === 'quake' && !f.d.title && !f.elite && !f.mem.ext) this.breakOff(f, 0.6);
        if (z.tag === 'frost') this.chill(f, h, 0.6); if (z.tag === 'trail') this.burn(f, h, 1); if (z.tag === 'cloud') this.venom(f, h, 1); if (z.tag === 'spike') { if (fus(h, 'magma')) { this.burn(f, h, 2); this.strike(f, h, z.dmg, { type: 'Fire', tag: 'boon' }); } z.t = z.tell + z.live; this.fx('crack', z.x, z.y); }
        if (z.k === 'shot' && !z.pierce) { z.t = z.tell + z.live; break; } } }
      else if (z.k === 'shot' && !z.pierce && this.foes.some(f => this.here(f) && covers(z, f.x, f.y, f.d.body))) { z.hit.set('x', this.t); z.t = z.tell + z.live; }
    }
    if (this.haz.some(z => !z.ext && z.t >= z.tell + z.live)) this.haz = this.haz.filter(z => { const on = z.ext || z.t < z.tell + z.live; if (!on) this.ev.push({ k: 'end', h: z }); return on; });
  }
  private touch(z: Mz, h: Hero) {
    const k = 'h' + h.i, last = z.hit.get(k), L = lying(z); if (last !== undefined && (!z.tick || this.t - last < z.tick)) return;
    if (L) { const e = 'e' + h.i, at = z.hit.get(e); if (at === undefined) { z.hit.set(e, this.t); return; } if (this.t - at < FLOOR_IN) return; }
    if (h.roll > ROLL_T - (this.room.final ? FINAL_SAFE : ROLL_SAFE)) { if (last === undefined && z.dmg > 0) { z.hit.set(k, z.tick ? this.t - z.tick + 0.35 : this.t); if (!z.floor) { h.dodges++; if (bn(h, 'flying6') && !this.guest) this.heal(h, bn(h, 'flying6')); if (bn(h, 'fighting4')) h.m.count = this.t + 4; this.ev.push({ k: 'dodge', i: h.i, x: h.x, y: h.y }); } } return; }
    if (z.slow && !has(h, 'covertcloak') && !(this.w2 && F2.safe(this, h))) h.slow = max(h.slow, z.slow); if (z.dmg <= 0 || h.inv > 0 || (z.floor && (has(h, 'heavydutyboots') || (h.kit?.float ?? 0) > this.t || (h.b.ability === 'flashfire' && z.type === 'Fire')))) return;
    z.hit.set(k, this.t); const f = this.foes.find(q => q.id === z.src), n = z.dmg * this.o.pow * (f?.elite ? 1.15 : 1) * (L ? FLOOR_K : 1) * (L || z.floor ? (1 - bn(h, 'ground5') / 100) / (1 - bn(h, 'ground5') / 300) : 1);
    if (this.guest) { this.hurts.push({ id: z.id, n }); h.inv = this.room.final ? (z.tick ? FINAL_INV_TICK : FINAL_INV) : z.tick ? 0.25 : HURT_INV; h.hurt = 0.2; h.flash = 0.12; } else this.hurt(h, n, z.type, f, { tick: !!z.tick, x: z.x, y: z.y, kb: z.kb, mv: z.move });
    if (z.k === 'shot') z.t = z.tell + z.live;
  }
  private stepDrops() {
    for (const d of this.drops) { d.t += DT; const k = Math.exp(-DT * 5); d.vx *= k; d.vy *= k; let b: Hero | null = null, e = 1e9; for (const h of this.alive) { const q = hypot(h.x - d.x, h.y - d.y); if (q < e) { e = q; b = h; } }
      if (b && d.t > 0.35 && (e < 62 || (this.phase !== 'fight' && this.phase !== 'in')) && (d.k === 'coin' || b.hp < b.max)) { const v = min(420, 120 + d.t * 160); d.x += ((b.x - d.x) / max(1, e)) * v * DT; d.y += ((b.y - d.y) / max(1, e)) * v * DT; if (e < 11) { d.t = 999; if (!this.guest) { if (d.k === 'coin') { this.coins += d.n; this.ev.push({ k: 'coin', n: d.n, x: b.x, y: b.y }); } else this.heal(b, d.n); } } }
      else [d.x, d.y] = slide(this.room.walk, d.x + d.vx * DT, d.y + d.vy * DT, 5); }
    this.drops = this.drops.filter(d => d.t < 900);
  }
  /** Where a thing to walk up to may stand near the room's middle. */
  middle(dx = 0): [number, number] { const S = this.room.spots, fin = this.room.final ? 1 : 0, mx = fin ? 0 : 480, my = fin ? 38 : 390; let b: [number, number] = [mx, my - 10], e = 1e9; for (const c of S) { const [x, y] = cellXY(this.room, c), d = hypot(x - mx - dx, (y - my) * 1.3); if (d < e && this.room.walk[c]! > 24) { e = d; b = [x, y]; } } return b; }
}
export { GEM, RW, RH };
