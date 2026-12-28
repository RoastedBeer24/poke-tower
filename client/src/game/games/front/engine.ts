// 전선: one battle. Pure, seeded, in fixed steps of 1/30 s: the same seed and the same calls give the same battle. No DOM, nothing of either game that uses it.
// Pokemon stand on cells facing one of four ways and reach the cells of their 세부 포지션; ground ones hold foes up to their 저지 수; foes walk their route, hit whoever holds them (or shoot), and cost lives when they get through.
import { Dex, species } from '../../dex';
import { DIRS, reach, STEP_K, SUBS, turn, type K, type Sub } from './subs';
import { SELF_DRAIN, skillOf, typeAil, type Ail, type Skill, type Up } from './skills';
import { TALENTS } from './talents';
import { FOES, type FoeDef } from './foes';
import { cellAt, mapH, mapW, routeCells, type FrontMap } from './maps';
import { MONS, type Mon } from './roster';
import type { Tally } from './tally';

export const DT = 1 / 30;
/** One of the team: a roster row at a 승급 step. `k` = numbers added to its own (소장품, synergies...), `form` = the species shown (else the row's form at that step). */
export interface Member { mon: string; e: 0 | 1 | 2; form?: string; k?: K; auto3?: boolean; cost?: number }
export interface Placed { i: number; x: number; y: number; dir: number }
/** `n` of a foe, `gap` seconds apart, from second `t` on, along a route. `x`: its numbers times these, `leak` = lives it costs, `bonus` = a passer-by worth a prize that costs no life. */
export interface Wave { t: number; sp: string; n: number; gap: number; route: number; x?: { hp?: number; atk?: number; spd?: number; leak?: number; bonus?: boolean } }
export interface BattleCfg {
  map: FrontMap; seed: number; team: Member[]; waves: Wave[]; /** stood up before the first step, free of cost */ units?: Placed[]; /** every 기술 goes off by itself */ auto?: boolean;
  cost0?: number; costRate?: number; /** how many may stand at once */ limit?: number; lives?: number; /** all foes' numbers times these */ foe?: { hp?: number; atk?: number; def?: number; spd?: number };
  /** battle-wide numbers: rangeCut (reach one column short), redeploy (x wait), refund (x), minion handled by `minion` */ rules?: K; minion?: string;
}
export interface Gauge { sp: number; on: number; armed: boolean }
interface Buff { up: Up; t: number; d0: number }
type Ails = Record<Ail, number>;
export interface Unit {
  id: number; i: number; mon: Mon; sub: Sub; e: number; form: string; types: string[]; x: number; y: number; dir: number; high: boolean; hp: number; max: number; atk: number; def: number; res: number; int: number; block: number; k: K; cd: number;
  by: number[]; g: Gauge[]; sk: Skill[]; buffs: Buff[]; u: Up; ail: Ails; ailT: Ails; stun: number; ward: number; order: number; born: number; n: K; cells: number[]; auto3: boolean; /** when it last attacked, and at whom (for the picture) */ at: number; ax: number; ay: number; aura: { atk: number; sp: number; dr: number };
}
export interface Foe {
  id: number; d: FoeDef; types: readonly string[]; x: number; y: number; route: number; seg: number; via: [number, number] | null; left: number; hp: number; max: number; atk: number; def: number; res: number; spd: number; cd: number; by: number; stun: number; slowK: number; slowT: number;
  ail: Ails; ailT: Ails; down: { atk: number; def: number; res: number; t: number }[]; n: K; fly: boolean; hid: boolean; leak: number; bonus: boolean; fx: number; fy: number; shove: { vx: number; vy: number; t: number } | null; aura: { atk: number; spd: number }; born: number; at: number;
}
export interface Bench { m: Member; mon: Mon; sub: Sub; state: 'ready' | 'out' | 'wait'; wait: number; times: number; uid: number; dealt: number; healed: number; taken: number; kills: number; /** foes it has stopped (저지) */ blocked: number }
export interface Zone { id: number; kind: 'trap' | 'late' | 'tell'; x: number; y: number; r: number; t: number; uses: number; raw: number; dk: 'phys' | 'spec' | 'true'; type: string; u: number; f: number; ail?: [Ail, number]; slow?: [number, number]; stun?: number; cd: number }
export type FEvent =
  | { k: 'place'; u: number; x: number; y: number } | { k: 'retreat'; u: number; i: number; x: number; y: number; down: boolean; form: string }
  | { k: 'atk'; u: number; move: string; slot: number; x: number; y: number; tx: number; ty: number; heal: boolean; to: number[] } | { k: 'skill'; u: number; slot: number; move: string; x: number; y: number; /** where it lands (the foremost foe it hits, else itself), whom it hits, how wide round that spot (cells; 0 = what it reaches), what it is, by hand */ tx?: number; ty?: number; to?: number[]; r?: number; what?: 'blast' | 'heal' | 'up' | 'strike' | 'trap'; hand?: boolean; /** units mended by a 기술 that strikes and mends */ got?: number[] }
  | { k: 'hit'; f: number; x: number; y: number; n: number; type: string; eff: number; crit: boolean } | { k: 'heal'; u: number; x: number; y: number; n: number } | { k: 'hurt'; u: number; x: number; y: number; n: number; type: string }
  | { k: 'fatk'; f: number; x: number; y: number; tx: number; ty: number; type: string; far: boolean } | { k: 'spawn'; f: number; sp: string; x: number; y: number } | { k: 'kill'; f: number; sp: string; x: number; y: number; tier: number; bonus: boolean; by: number }
  | { k: 'leak'; f: number; sp: string; x: number; y: number; n: number } | { k: 'fall'; f: number; x: number; y: number } | { k: 'ail'; who: 'f' | 'u'; id: number; x: number; y: number; ail: Ail } | { k: 'cost'; n: number; x: number; y: number }
  | { k: 'tell'; f: number; x: number; y: number; r: number; t: number; type: string } | { k: 'boom'; x: number; y: number; r: number; type: string } | { k: 'phase'; f: number; x: number; y: number } | { k: 'trap'; x: number; y: number; on: boolean }
  | { k: 'block'; u: number; f: number } | { k: 'dodge'; u: number; x: number; y: number } | { k: 'push'; f: number; x: number; y: number } | { k: 'mend'; x: number; y: number; r: number } | { k: 'pass'; f: number; x: number; y: number } | { k: 'over'; win: boolean };
export interface Battle {
  cfg: BattleCfg; map: FrontMap; w: number; h: number; t: number; seed: number; cost: number; lives: number; lives0: number; limit: number; bench: Bench[]; units: Unit[]; foes: Foe[]; zones: Zone[]; routes: [number, number][][]; lens: number[][];
  spawns: { t: number; sp: string; route: number; x?: Wave['x'] }[]; si: number; total: number; kills: number; leaked: number; over: 'win' | 'lose' | null; next: number; order: number; ev: FEvent[]; /** how many of `ev` the last step has given out already */ evN?: number; rules: K; prizes: number;
}

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), hyp = (x: number, y: number) => Math.sqrt(x * x + y * y);
const rnd = (b: Battle) => { let t = (b.seed = (b.seed + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const eff = new Map<string, number>();
/** Type match-ups count little here: x4 → 1.2, x2 → 1.1, x0.5 → 0.9, x0.25 → 0.8, no effect → 0.7. */
export function typeK(atk: string, def: readonly string[]): number {
  const key = atk + '>' + def.join('/'); let v = eff.get(key); if (v !== undefined) return v; let e = 0, zero = false;
  for (const d of def) { const t = (Dex.types.get(d).damageTaken as Record<string, number>)[atk]; if (t === 1) e++; else if (t === 2) e--; else if (t === 3) zero = true; }
  v = zero ? 0.7 : e >= 2 ? 1.2 : e === 1 ? 1.1 : e === 0 ? 1 : e === -1 ? 0.9 : 0.8; eff.set(key, v); return v;
}
const flagsOf = (move: string) => Dex.moves.get(move).flags as Record<string, number>;
const noAil = (): Ails => ({ par: 0, psn: 0, brn: 0, frz: 0 });
/** A row's numbers at a 승급 step: the 세부 포지션 sets them, the Pokemon's own base stats lean them 20% either way. */
export function unitStats(mon: Mon, e: number, k: K = {}) {
  const sub = SUBS[mon.sub]!, S = STEP_K[e]!, b = species(mon.id).baseStats, q = (v: number, lo: number, hi: number) => (mon.flat ? 1 : 0.8 + 0.4 * clamp((v - lo) / (hi - lo)));
  return { hp: Math.round(sub.hp * S * q(b.hp, 45, 115) * (1 + (k.hp ?? 0))), atk: Math.round(sub.atk * S * q(Math.max(b.atk, b.spa), 60, 135)), def: Math.round(sub.def * S * q(b.def, 50, 130)), res: Math.max(0, sub.res + (mon.flat ? 0 : Math.round((b.spd - 80) * 0.12))),
    int: Math.round(sub.int * (mon.flat ? 1 : 1.08 - 0.16 * clamp((b.spe - 40) / 80)) * 100) / 100, block: sub.block[e]! + (k.block ?? 0), cost: Math.max(1, sub.cost + e - (k.costCut ?? 0)) };
}
/** All the numbers a member fights with: its 세부 포지션's, its 특성's, and what the game added. */
export function knobs(mon: Mon, extra?: K): K { const k: K = { ...SUBS[mon.sub]!.k }; for (const src of [TALENTS[mon.ability]?.k, extra]) if (src) for (const [a, v] of Object.entries(src)) k[a] = (k[a] ?? 0) + v; return k; }
export const formOf = (m: Member) => m.form ?? MONS[m.mon]!.stages[m.e]!;
/** The cells a row would reach from a cell, facing a way (for the picture before it is put down). */
export function reachCells(map: FrontMap, sub: Sub, e: number, x: number, y: number, dir: number, more = 0): [number, number][] {
  const w = mapW(map), h = mapH(map), out: [number, number][] = []; for (const [dx, dy] of reach(sub, e, more)) { const [a, c] = turn(dx, dy, dir), X = x + a, Y = y + c; if (X >= 0 && Y >= 0 && X < w && Y < h) out.push([X, Y]); } return out;
}

export function newBattle(cfg: BattleCfg): Battle {
  const map = cfg.map, w = mapW(map), h = mapH(map), spawns: Battle['spawns'] = [];
  for (const wv of cfg.waves) if (!FOES[wv.sp]) throw new Error(`front: no foe ${wv.sp}`); for (const m of cfg.team) if (!MONS[m.mon]) throw new Error(`front: no Pokemon ${m.mon}`);
  for (const wv of cfg.waves) for (let i = 0; i < wv.n; i++) spawns.push({ t: wv.t + i * wv.gap, sp: wv.sp, route: wv.route % map.routes.length, x: wv.x }); spawns.sort((a, c) => a.t - c.t);
  const lens = map.routes.map(r => r.slice(1).map((p, i) => Math.abs(p[0] - r[i]![0]) + Math.abs(p[1] - r[i]![1])));
  const b: Battle = { cfg, map, w, h, t: 0, seed: cfg.seed >>> 0, cost: cfg.cost0 ?? 10, lives: cfg.lives ?? 3, lives0: cfg.lives ?? 3, limit: cfg.limit ?? 6, units: [], foes: [], zones: [], routes: map.routes, lens, spawns, si: 0, total: spawns.length, kills: 0, leaked: 0, over: null, next: 1, order: 0, ev: [], rules: cfg.rules ?? {}, prizes: 0,
    bench: cfg.team.map(m => ({ m, mon: MONS[m.mon]!, sub: SUBS[MONS[m.mon]!.sub]!, state: 'ready', wait: 0, times: 0, uid: 0, dealt: 0, healed: 0, taken: 0, kills: 0, blocked: 0 })) };
  for (const p of cfg.units ?? []) put(b, p.i, p.x, p.y, p.dir, true);
  b.ev = []; return b;
}
/** What it costs to put a member down now (more each time it comes back: x1.5, then x2). */
export function priceOf(b: Battle, i: number): number { const c = b.bench[i]!, base = c.m.cost ?? unitStats(c.mon, c.m.e, c.m.k).cost; return Math.ceil(base * (c.times === 0 ? 1 : c.times === 1 ? 1.5 : 2)); }
/** Why a member cannot be put on a cell (null = it can): wait = not back yet, out = already standing, cost, limit, cell = not its kind of place, busy = somebody stands there. */
export function placeProblem(b: Battle, i: number, x: number, y: number, free = false): string | null {
  const c = b.bench[i]; if (!c || b.over) return 'cell'; if (c.state === 'out') return 'out'; if (c.state === 'wait') return 'wait'; if (!free && b.cost < priceOf(b, i)) return 'cost'; if (b.units.length >= b.limit) return 'limit';
  const cell = cellAt(b.map, x, y), wh = c.sub.where; if (!cell.put || (wh !== 'both' && cell.put !== wh)) return 'cell'; if (cell.water && !species(formOf(c.m)).types.includes('Water')) return 'cell'; if (b.units.some(u => u.x === x && u.y === y)) return 'busy'; return null;
}
export function place(b: Battle, i: number, x: number, y: number, dir: number): boolean { return put(b, i, x, y, dir, false); }
function put(b: Battle, i: number, x: number, y: number, dir: number, free: boolean): boolean {
  if (placeProblem(b, i, x, y, free)) return false; const c = b.bench[i]!, mon = c.mon, sub = c.sub, e = c.m.e, k = knobs(mon, c.m.k), st = unitStats(mon, e, k), form = formOf(c.m);
  if (!free) b.cost -= priceOf(b, i); dir = ((dir % 4) + 4) % 4; const sk = mon.moves.map((mv, j) => skillOf(mv, (j + 1) as 1 | 2 | 3 | 4, sub));
  const u: Unit = { id: b.next++, i, mon, sub, e, form, types: [...species(form).types], x, y, dir, high: cellAt(b.map, x, y).put === 'high', hp: st.hp, max: st.hp, atk: st.atk, def: st.def, res: st.res, int: st.int, block: st.block, k, cd: 0.4, by: [],
    g: [1, 2, 3].map(j => ({ sp: sk[j]!.sp * sk[j]!.init, on: 0, armed: false })), sk, buffs: [], u: {}, ail: noAil(), ailT: noAil(), stun: 0, ward: 0, order: b.order++, born: b.t, n: {}, cells: [], auto3: c.m.auto3 ?? true, at: -9, ax: x + DIRS[dir]![0], ay: y + DIRS[dir]![1], aura: { atk: 0, sp: 0, dr: 0 } };
  if (k.ammo) u.n.ammo = k.ammo + 2 * e; cells(b, u); b.units.push(u); c.state = 'out'; c.uid = u.id; c.times++; b.ev.push({ k: 'place', u: u.id, x, y }); return true;
}
function cells(b: Battle, u: Unit) { u.cells = reachCells(b.map, u.sub, b.rules.rangeCut ? 0 : u.e, u.x, u.y, u.dir, u.u.range ?? 0).map(([x, y]) => y * b.w + x); }
/** Takes a unit off the field: half of what its first placing cost comes back. */
export function retreat(b: Battle, uid: number): boolean {
  const u = b.units.find(q => q.id === uid); if (!u || b.over) return false; const c = b.bench[u.i]!, base = c.m.cost ?? unitStats(c.mon, c.m.e, c.m.k).cost, rf = u.k.refund ? (c.times <= 1 ? 1 : c.times === 2 ? 2 / 3 : 0.5) : 0.5;
  const n = Math.floor(base * rf * (b.rules.refund ?? 1)); b.cost = Math.min(99, b.cost + n); if (n) b.ev.push({ k: 'cost', n, x: u.x, y: u.y }); leave(b, u, false); return true;
}
function leave(b: Battle, u: Unit, down: boolean) {
  for (const f of b.foes) if (f.by === u.id) f.by = 0; b.units = b.units.filter(q => q !== u); const c = b.bench[u.i]!; c.state = 'wait'; c.wait = u.sub.redeploy * (b.rules.redeploy ?? 1); c.uid = 0; b.ev.push({ k: 'retreat', u: u.id, i: u.i, x: u.x, y: u.y, down, form: u.form });
}
/** Whether 기술3 fires by itself. */
export function setAuto(b: Battle, uid: number, on: boolean) { const u = b.units.find(q => q.id === uid); if (u) { u.auto3 = on; b.bench[u.i]!.m.auto3 = on; } }
/** Uses a charged 기술 (3 or 4) by hand. */
export function useSkill(b: Battle, uid: number, slot: 3 | 4): boolean { const u = b.units.find(q => q.id === uid); if (!u || b.over || !ready(u, slot)) return false; return cast(b, u, slot - 2, true); }
/** Whether a 기술 is open at the unit's 승급 step and full. */
export function ready(u: Unit, slot: 2 | 3 | 4): boolean { const g = u.g[slot - 2]!, s = u.sk[slot - 1]!; return open(u, slot) && g.on <= 0 && !g.armed && g.sp >= s.sp; }
export const open = (u: { e: number }, slot: number) => slot <= 2 || (slot === 3 ? u.e >= 1 : u.e >= 2);

const atkOf = (b: Battle, u: Unit) => u.atk * Math.max(0.2, 1 + (u.u.atk ?? 0) / 100 + (u.k.atk ?? 0) + u.aura.atk + (u.k.lowAtk && u.hp < u.max / 2 ? u.k.lowAtk : 0) + (u.k.guts && ailed(u) ? u.k.guts : 0) + (u.n.moxie ?? 0) + (u.k.openK && b.t - u.born < (u.k.openT ?? 0) ? u.k.openK - 1 : 0)) * (u.ailT.brn > 0 ? 0.75 : 1);
const defOf = (u: Unit) => u.def * Math.max(0, 1 + (u.u.def ?? 0) / 100 + (u.k.def ?? 0) + u.aura.atk + (u.n.stamina ?? 0) + (u.k.marvel && ailed(u) ? u.k.marvel : 0)) * (u.ailT.psn > 0 ? 0.7 : 1) * (u.k.phalanx && !u.u.on ? 3 : 1);
const ailed = (u: Unit) => u.ail.par + u.ail.psn + u.ail.brn + u.ail.frz > 0 || u.ailT.par + u.ailT.psn + u.ailT.brn + u.ailT.frz > 0;
const blockOf = (u: Unit) => (u.high || u.u.noBlock ? 0 : Math.max(0, u.block + (u.u.block ?? 0)));
const inReach = (b: Battle, u: Unit, x: number, y: number) => u.cells.includes(Math.round(y) * b.w + Math.round(x));
const canSee = (u: Unit, f: Foe) => f.hp > 0 && (!f.hid || !!u.k.seer) && (!f.fly || u.sub.air || !!u.k.air);

function hurtFoe(b: Battle, f: Foe, raw: number, dk: 'phys' | 'spec' | 'true', type: string, u: Unit | null, crit = false, quiet = false): number {
  if (f.hp <= 0) return 0; let dd = 0, dr = 0; for (const d of f.down) { dd += d.def; dr += d.res; }
  const def = f.def * Math.max(0, 1 - dd / 100) * (f.ailT.psn > 0 ? 0.7 : 1) * (1 - (u?.k.pierce ?? 0)), res = Math.max(0, f.res - dr - (f.ailT.frz > 0 ? 20 : 0));
  let e = dk === 'true' ? 1 : typeK(type, f.types); if (e < 1 && u?.k.lens) e = 1; let n = dk === 'phys' ? Math.max(raw - def, raw * 0.05) : dk === 'spec' ? raw * Math.max(0.05, 1 - res / 100) : raw;
  n *= e * (crit ? 1.5 : 1) * (u?.k.burstK && f.ailT.par + f.ailT.psn + f.ailT.brn + f.ailT.frz > 0 ? u.k.burstK : 1); n = Math.max(1, Math.round(n)); f.hp -= n; if (u) b.bench[u.i]!.dealt += n;
  if (!quiet) b.ev.push({ k: 'hit', f: f.id, x: f.x, y: f.y, n, type, eff: e, crit });
  if (f.hp <= 0) { b.kills++; if (f.bonus) b.prizes++; b.ev.push({ k: 'kill', f: f.id, sp: f.d.sp, x: f.x, y: f.y, tier: f.d.tier, bonus: f.bonus, by: u?.id ?? 0 }); if (f.by) { const h = b.units.find(q => q.id === f.by); if (h) h.by = h.by.filter(q => q !== f.id); f.by = 0; }
    if (u) { b.bench[u.i]!.kills++; if (u.k.killCost) gain(b, u.k.killCost, u.x, u.y); if (u.k.moxie) u.n.moxie = Math.min(0.3, (u.n.moxie ?? 0) + u.k.moxie); } }
  return n;
}
function gain(b: Battle, n: number, x: number, y: number) { const was = Math.floor(b.cost); b.cost = Math.min(99, b.cost + n); const got = Math.floor(b.cost) - was; if (got > 0) b.ev.push({ k: 'cost', n: got, x, y }); }
function addAil(b: Battle, f: Foe, a: Ail, n: number, u: Unit | null) {
  if (f.hp <= 0 || f.ailT[a] > 0 || n <= 0) return; f.ail[a] += n * (1 + (u?.k.grace ?? 0)); f.n.ailAt = b.t; const cap = f.d.tier === 3 ? 2000 : f.d.tier === 2 ? 1400 : 1000; if (f.ail[a] < cap) return;
  f.ail[a] = 0; f.ailT[a] = a === 'par' ? 3 : 8; if (a === 'par') f.stun = Math.max(f.stun, f.d.tier === 3 ? 0.8 : f.d.tier === 2 ? 1.5 : 2.2); if (a === 'frz') { f.slowK = Math.max(f.slowK, 0.35); f.slowT = Math.max(f.slowT, 6); }
  b.ev.push({ k: 'ail', who: 'f', id: f.id, x: f.x, y: f.y, ail: a }); hurtFoe(b, f, 300 + f.max * (f.d.tier === 3 ? 0.02 : 0.06), 'true', 'Normal', u);
}
function riders(b: Battle, u: Unit, f: Foe, s: Skill, k = 1) {
  if (f.hp <= 0) return; if (s.ail) addAil(b, f, s.ail[0], s.ail[1] * k, u); if (s.stun) f.stun = Math.max(f.stun, s.stun * (f.d.tier === 3 ? 0.4 : 1) * (1 + (u.k.grace ?? 0)));
  if (s.slow) { f.slowK = Math.max(f.slowK, s.slow[0]); f.slowT = Math.max(f.slowT, s.slow[1]); } if (s.down) f.down.push({ atk: s.down.atk ?? 0, def: s.down.def ?? 0, res: s.down.res ?? 0, t: s.down.t });
  if (s.push || s.pull) f.n.moved = u.i + 1;
  if (s.push) shove(b, f, s.push, DIRS[u.dir]![0], DIRS[u.dir]![1]); else if (s.pull) { const d = hyp(u.x - f.x, u.y - f.y) || 1; shove(b, f, s.pull, (u.x - f.x) / d, (u.y - f.y) / d, d - 0.6); }
}
/** Moves a foe by force against its weight; into a 구덩이 = gone. */
function shove(b: Battle, f: Foe, force: number, dx: number, dy: number, most = 9) {
  const d = force - f.d.w, cells = Math.min(most, d <= -3 ? 0 : d === -2 ? 0.3 : d === -1 ? 0.6 : d === 0 ? 1 : d === 1 ? 1.6 : 2.4); if (cells <= 0.05 || f.hp <= 0) return;
  if (f.by) { const h = b.units.find(q => q.id === f.by); if (h) h.by = h.by.filter(q => q !== f.id); f.by = 0; } f.shove = { vx: (dx * cells) / 0.25, vy: (dy * cells) / 0.25, t: 0.25 }; b.ev.push({ k: 'push', f: f.id, x: f.x, y: f.y });
}
function healUnit(b: Battle, t: Unit, n: number, src: Unit | null, force = false): number { if ((t.k.noHeal && !force && src !== t) || t.hp >= t.max || n <= 0) return 0; const got = Math.min(t.max - t.hp, Math.round(n)); t.hp += got; if (src) b.bench[src.i]!.healed += got; if (got >= 1) b.ev.push({ k: 'heal', u: t.id, x: t.x, y: t.y, n: got }); return got; }
function hurtUnit(b: Battle, u: Unit, raw: number, dk: 'phys' | 'spec' | 'true', type: string, f: Foe | null, melee: boolean): number {
  if (u.hp <= 0) return 0; const dodge = (u.k.dodge ?? 0) + (u.u.dodge ?? 0); if (dk !== 'true' && dodge > 0 && rnd(b) < dodge) { b.ev.push({ k: 'dodge', u: u.id, x: u.x, y: u.y }); return 0; }
  if (dk !== 'true' && u.k['ab_' + type]) { healUnit(b, u, u.max * 0.08, u); return 0; }
  let n = dk === 'phys' ? Math.max(raw - defOf(u), raw * 0.05) : dk === 'spec' ? raw * Math.max(0.05, 1 - (u.res + (u.u.res ?? 0) - (u.ailT.frz > 0 ? 20 : 0)) / 100) : raw;
  if (dk !== 'true') n *= typeK(type, u.types) * Math.max(0.1, 1 - (u.k.dr ?? 0) - (u.u.dr ?? 0) - u.aura.dr - (u.k.fullDr && u.hp >= u.max ? u.k.fullDr : 0) - (u.k.fat && (type === 'Fire' || type === 'Ice') ? u.k.fat : 0)) * (u.k.float && type === 'Ground' ? 0.7 : 1);
  n = Math.max(1, Math.round(n)); if (n >= u.hp && u.k.sturdy && !u.n.held) { u.n.held = 1; n = u.hp - 1; } u.hp -= n; b.bench[u.i]!.taken += n; b.ev.push({ k: 'hurt', u: u.id, x: u.x, y: u.y, n, type });
  for (const g of u.g) { const i = u.g.indexOf(g), s = u.sk[i + 1]!; if (s.charge === 'hit' && open(u, i + 2) && g.on <= 0 && !g.armed) g.sp = Math.min(s.sp, g.sp + 1); } if (u.k.stamina) u.n.stamina = Math.min(0.4, (u.n.stamina ?? 0) + 0.04);
  if (f && melee && f.hp > 0) { const th = (u.k.thorns ?? 0) + (u.u.thorns ?? 0); if (th) hurtFoe(b, f, u.atk * th, 'phys', u.types[0]!, u); if (u.k.backPar) addAil(b, f, 'par', u.k.backPar, u); if (u.k.backBrn) addAil(b, f, 'brn', u.k.backBrn, u); if (u.k.backPsn) addAil(b, f, 'psn', u.k.backPsn, u);
    if (u.k.charm && rnd(b) < u.k.charm) f.stun = Math.max(f.stun, 1); if (u.k.curse && rnd(b) < u.k.curse) f.down.push({ atk: 20, def: 0, res: 0, t: 5 }); }
  if (f?.d.ail && u.hp > 0) ailUnit(b, u, f.d.ail[0], f.d.ail[1], f);
  if (u.hp <= 0) leave(b, u, true); return n;
}
function ailUnit(b: Battle, u: Unit, a: Ail, n: number, f: Foe | null) {
  if (u.ailT[a] > 0 || u.hp <= 0) return; u.ail[a] += n * (u.ward > 0 ? 0.5 : 1); u.n.ailAt = b.t; if (f && u.k.sync) addAil(b, f, a, n * 0.6, u); if (u.ail[a] < 1000) return;
  u.ail[a] = 0; u.ailT[a] = 6; if (a === 'par' && !u.k.firm) u.stun = Math.max(u.stun, 2); b.ev.push({ k: 'ail', who: 'u', id: u.id, x: u.x, y: u.y, ail: a }); if (!u.k.magic) hurtUnit(b, u, u.max * 0.1, 'true', 'Normal', null, false);
}

/** Foes a unit may hit now, the first the one it would choose. */
function seen(b: Battle, u: Unit, ground = false): Foe[] {
  const k = u.k, l = b.foes.filter(f => canSee(u, f) && (!ground || !f.fly) && (f.by === u.id || inReach(b, u, f.x, f.y)));
  const key = (f: Foe) => (f.by === u.id ? -1e6 : 0) + (k.airFirst && f.fly ? -1e5 : 0) + (k.lowDef ? f.def * 10 : k.heavyFirst ? -f.d.w * 1e4 : 0) + f.left;
  return l.sort((a, c) => key(a) - key(c) || a.id - c.id);
}
function allies(b: Battle, u: Unit, self = true): Unit[] { return b.units.filter(a => (self || a !== u) && a.hp > 0 && (a === u || inReach(b, u, a.x, a.y))); }
function buffAll(b: Battle, u: Unit) { const s: Up = {}; for (const f of u.buffs) for (const [k, v] of Object.entries(f.up) as [keyof Up, number][]) s[k] = k === 'dr' || k === 'dodge' ? Math.min(0.9, (s[k] ?? 0) + v) : (s[k] ?? 0) + v; const r = s.range ?? 0, was = u.u.range ?? 0; u.u = s; if (r !== was) cells(b, u); if (s.noBlock && u.by.length) { for (const f of b.foes) if (f.by === u.id) f.by = 0; u.by = []; } }

/** Fires a 기술. `force` = by hand (it goes off even where it does little). */
function cast(b: Battle, u: Unit, gi: number, force: boolean): boolean {
  const s = u.sk[gi + 1]!, g = u.g[gi]!, a = atkOf(b, u), boost = 1 + (u.k.skillK ?? 0) + (gi === 0 ? u.k.tech ?? 0 : 0), dk = u.sub.dmg === 'phys' && !u.u.spec ? 'phys' : 'spec';
  let targets: Foe[] = []; if (s.blast) { const bl = s.blast; if (bl.at === 'foe') { const f0 = seen(b, u)[0]; targets = f0 ? [f0, ...b.foes.filter(f => f !== f0 && f.hp > 0 && canSee(u, f) && hyp(f.x - f0.x, f.y - f0.y) <= bl.r)] : []; } else if (bl.n) targets = seen(b, u).slice(0, bl.n); else targets = b.foes.filter(f => canSee(u, f) && (bl.r ? hyp(f.x - u.x, f.y - u.y) <= bl.r : f.by === u.id || inReach(b, u, f.x, f.y))); }
  const near = b.foes.some(f => f.hp > 0 && (f.by === u.id || inReach(b, u, f.x, f.y)));
  let spot: [number, number] | null = null;
  if (s.trap) { for (const r of b.routes) { for (const [x, y] of routeCells(r)) if (u.cells.includes(y * b.w + x) && cellAt(b.map, x, y).put && !b.zones.some(z => z.kind === 'trap' && z.x === x && z.y === y) && !b.units.some(q => q.x === x && q.y === y)) { spot = [x, y]; break; } if (spot) break; } if (!spot || b.cost < s.trap.cost) return false; }
  if (!force) {
    if (s.blast && !targets.length) return false; if (gi < 2 && s.blast && u.sub.dmg === 'heal' && !hurt(b, u).length) return false; /* a healer keeps a blow that mends until somebody needs it */ if (s.heal && !s.blast && !s.strike) { if (s.heal.who === 'self' ? u.hp > u.max * 0.75 : !allies(b, u).some(q => q.hp < q.max * 0.85 && !q.k.noHeal)) { if (!s.up || !b.foes.length) return false; } }
    if (!s.blast && !s.heal && !s.strike && !s.trap && s.up && !s.gain && !u.k.bearer && !(near || (s.ally && b.foes.length > 0 && u.sub.dmg !== 'phys'))) return false;
  }
  g.sp = 0; const t0 = targets[0], got: number[] = [], sev: Extract<FEvent, { k: 'skill' }> = { k: 'skill', u: u.id, slot: gi + 2, move: s.move, x: u.x, y: u.y, tx: t0 ? t0.x : u.x, ty: t0 ? t0.y : u.y, to: targets.map(f => f.id), r: s.blast ? (s.blast.at === 'foe' ? s.blast.r : s.blast.n ? 0 : s.blast.r) : 0, what: s.blast ? 'blast' : s.strike ? 'strike' : s.trap ? 'trap' : s.heal ? 'heal' : 'up', hand: force }; b.ev.push(sev);
  if (s.strike) g.armed = true;
  if (s.blast) { let dealt = 0; for (const f of targets) { if (s.blast.k > 0) dealt += hurtFoe(b, f, a * s.blast.k * boost, dk, s.type, u, critOf(b, u)); riders(b, u, f, s); } if (s.drain && dealt) healUnit(b, u, dealt * s.drain * SELF_DRAIN, u, true); if (s.give) got.push(...give(b, u, s.give, dealt)); }
  if (s.heal) { if (s.heal.who === 'self') healUnit(b, u, u.max * s.heal.pct, u, true); else for (const t of allies(b, u).filter(q => !q.k.noHeal).sort((p, q) => p.hp / p.max - q.hp / q.max || p.id - q.id).slice(0, s.heal.n)) if (healUnit(b, t, a * s.heal.k, u)) got.push(t.id); }
  if (s.blast && got.length) sev.got = got;
  if (s.cleanse) for (const t of s.heal?.who === 'self' ? [u] : allies(b, u)) for (const q of ['par', 'psn', 'brn', 'frz'] as Ail[]) t.ail[q] = Math.max(0, t.ail[q] - s.cleanse);
  if (s.gain) gain(b, s.gain, u.x, u.y);
  if (s.trap && spot) { b.cost -= s.trap.cost; b.zones.push({ id: b.next++, kind: 'trap', x: spot[0], y: spot[1], r: 0.45, t: 999, uses: s.trap.uses, raw: a * s.trap.k, dk: 'phys', type: s.type, u: u.id, f: 0, ail: s.ail, slow: s.slow, stun: s.stun, cd: 0 }); b.ev.push({ k: 'trap', x: spot[0], y: spot[1], on: true }); }
  if (s.up && s.dur > 0) { const mine: Up = { ...s.up }; if (u.k.contrary) for (const q of ['atk', 'def', 'aspd'] as const) if ((mine[q] ?? 0) < 0) mine[q] = -mine[q]!; u.buffs.push({ up: mine, t: s.dur, d0: s.dur }); g.on = s.dur;
    if (s.ally) { const { noBlock: _n, gain: _g, on: _o, healMode: _h, spec: _s, taunt: _t, targets: _x, range: _r, ...rest } = mine; if (Object.keys(rest).length) for (const t of allies(b, u, false)) { t.buffs.push({ up: rest, t: s.dur, d0: s.dur }); buffAll(b, t); } } buffAll(b, u); }
  if (s.recoil && !s.strike && !s.blast && !u.k.noRecoil) { u.hp = Math.max(1, u.hp - Math.round(u.max * s.recoil)); }
  return true;
}
/** What a healer takes from a foe goes to the worst hurt in its reach. Returns who got something. */
function give(b: Battle, u: Unit, g: { k: number; n: number }, dealt: number): number[] { return dealt > 0 ? hurt(b, u).slice(0, g.n).filter(t => healUnit(b, t, dealt * g.k, u) > 0).map(t => t.id) : []; }
/** Those in reach who can be mended, the worst hurt first. */
const hurt = (b: Battle, u: Unit) => allies(b, u).filter(q => !q.k.noHeal && q.hp < q.max).sort((p, q) => p.hp / p.max - q.hp / q.max || p.id - q.id);
const critOf = (b: Battle, u: Unit) => { const c = (u.k.crit ?? 0) + (u.u.crit ?? 0) / 100; return c > 0 && rnd(b) < c; };

function attack(b: Battle, u: Unit) {
  const sub = u.sub, k = u.k, s1 = u.sk[0]!; u.cd = u.int;
  if (sub.dmg === 'heal' || u.u.healMode) { // a mending
    const a = atkOf(b, u) * (u.u.healMode ? 0.8 : 1), want = allies(b, u).filter(q => !q.k.noHeal && (q.hp < q.max || (k.cleanse && q.ail.par + q.ail.psn + q.ail.brn + q.ail.frz > 0))).sort((p, q) => p.hp / p.max - q.hp / q.max || p.id - q.id);
    if (!want.length) { u.cd = 0.15; return; } const n = Math.max(1, k.targets ?? 1) + (u.u.targets ?? 0), list = want.slice(0, n + (k.chain ?? 0)); let amt = a;
    list.forEach((t, i) => { const far = k.farK && hyp(t.x - u.x, t.y - u.y) > 2.1 ? k.farK : 1; healUnit(b, t, amt * far, u); if (i >= n - 1 && k.chain) amt *= k.chainK ?? 1; if (k.ward) t.ward = 3; if (k.cleanse) for (const q of ['par', 'psn', 'brn', 'frz'] as Ail[]) t.ail[q] = Math.max(0, t.ail[q] - k.cleanse); });
    u.at = b.t; u.ax = list[0]!.x; u.ay = list[0]!.y; b.ev.push({ k: 'atk', u: u.id, move: s1.move, slot: 1, x: u.x, y: u.y, tx: list[0]!.x, ty: list[0]!.y, heal: true, to: list.map(q => q.id) }); charge(u); return;
  }
  if (sub.dmg === 'none' || (k.phalanx && !u.u.on)) { u.cd = 0.25; return; }
  if (k.ammo && !(u.n.ammo! > 0)) { u.cd = 0.2; return; }
  const melee = !!k.fortress && u.by.length > 0, l = melee ? seen(b, u).filter(f => f.by === u.id) : seen(b, u, sub.id === 'flinger');
  if (!l.length) { if (k.store) { u.n.wait = (u.n.wait ?? 0) + 0.15; if (u.n.wait >= u.int) { u.n.wait = 0; u.n.store = Math.min(k.store, (u.n.store ?? 0) + 1); } } u.cd = 0.15; return; }
  const gi = u.g[0]!.armed ? 0 : u.g[1]!.armed ? 1 : -1, sk = gi >= 0 ? u.sk[gi + 1]! : null, st = sk?.strike, held = l.filter(f => f.by === u.id), a = atkOf(b, u), type = sk?.type ?? s1.type, fl = flagsOf(sk?.move ?? s1.move);
  const targets = k.sweep || st?.all || u.u.on ? l : k.hitBlocked && held.length ? held : l.slice(0, 1 + (u.u.targets ?? 0) + (st?.n ?? 0)), dk = sub.dmg === 'spec' || u.u.spec ? 'spec' : 'phys';
  let mult = st ? st.k * (1 + (k.skillK ?? 0) + (gi === 0 ? k.tech ?? 0 : 0)) : 1; for (const [fk, name] of [['f_punch', 'punch'], ['f_bite', 'bite'], ['f_pulse', 'pulse'], ['f_contact', 'contact'], ['f_slicing', 'slicing'], ['f_sound', 'sound']] as const) if (k[fk] && fl[name]) mult *= 1 + k[fk]!;
  if (k.stab && u.types.includes(type)) mult *= 1 + k.stab; if (k.ammo) { mult *= k.ammoK ?? 1; u.n.ammo!--; u.n.load = 0; } if (k.lateK) mult *= 1 + k.lateK;
  const shots = (k.twice ? 2 : 1) * ((st?.hits ?? 1) + (st && st.hits > 1 && k.link ? 1 : 0)) + (k.store ? u.n.store ?? 0 : 0); if (k.store) u.n.store = 0; let dealt = 0, hitN = 0;
  if (k.miss && rnd(b) < k.miss) { u.at = b.t; charge(u); return; }
  for (const f of targets) {
    let m = mult; const dx = (f.x - u.x) * DIRS[u.dir]![0] + (f.y - u.y) * DIRS[u.dir]![1]; if (k.farK && f.by !== u.id && hyp(f.x - u.x, f.y - u.y) > 1.3) m *= k.farK; if (k.freeK && f.by !== u.id) m *= k.freeK; if (k.frontK && dx < 1.5) m *= k.frontK;
    if (k.ramp) { if (u.n.rampId === f.id) u.n.ramp = Math.min(k.rampMax ?? 1, (u.n.ramp ?? 0) + k.ramp); else { u.n.rampId = f.id; u.n.ramp = 0; } m *= 1 + u.n.ramp!; }
    for (let i = 0; i < shots && f.hp > 0; i++) dealt += hurtFoe(b, f, a * m, dk, type, u, critOf(b, u)); hitN++;
    if (k.splash || melee === false && k.fortress) { const sp = k.fortress ? 1 : k.splash!; for (const o of b.foes) if (o !== f && canSee(u, o) && hyp(o.x - f.x, o.y - f.y) <= (k.splashR ?? 1)) dealt += hurtFoe(b, o, a * m * sp, dk, type, u); }
    if (k.after) b.zones.push({ id: b.next++, kind: 'late', x: f.x, y: f.y, r: k.splashR ?? 0.8, t: 0.3, uses: 1, raw: a * m * k.after, dk, type, u: u.id, f: 0, cd: 0 });
    if (k.chain) { let last = f, kk = m; const done = new Set([f.id]); for (let i = 0; i < k.chain; i++) { const nx = b.foes.filter(o => !done.has(o.id) && canSee(u, o) && hyp(o.x - last.x, o.y - last.y) <= 2.2).sort((p, q) => hyp(p.x - last.x, p.y - last.y) - hyp(q.x - last.x, q.y - last.y) || p.id - q.id)[0]; if (!nx) break; kk *= k.chainK ?? 1; dealt += hurtFoe(b, nx, a * kk, dk, type, u); if (k.zap) nx.stun = Math.max(nx.stun, k.zap * (nx.d.tier === 3 ? 0.3 : 1)); done.add(nx.id); last = nx; } if (k.zap) f.stun = Math.max(f.stun, k.zap * (f.d.tier === 3 ? 0.3 : 1)); }
    if (k.ailHit) addAil(b, f, typeAil(s1.type), k.ailHit, u); if (k.slow) { f.slowK = Math.max(f.slowK, k.slow); f.slowT = Math.max(f.slowT, k.slowT ?? 1); } if (k.weaken) f.down.push({ atk: k.weaken * 100, def: k.weaken * 100, res: 0, t: k.weakenT ?? 3 }); if (k.flinch && rnd(b) < k.flinch) f.stun = Math.max(f.stun, 0.6);
    if (sk) riders(b, u, f, sk, 1);
  }
  if (sk && gi >= 0) { u.g[gi]!.armed = false; if (sk.drain) healUnit(b, u, dealt * sk.drain * SELF_DRAIN, u, true); if (sk.give) give(b, u, sk.give, dealt); if (sk.recoil && !k.noRecoil) u.hp = Math.max(1, u.hp - Math.round(u.max * sk.recoil)); if (sk.up && !sk.dur) { /* nothing lasting */ } }
  if (k.hitCost) gain(b, k.hitCost, u.x, u.y); if (k.hitHeal) healUnit(b, u, u.max * k.hitHeal * hitN, u, true);
  if (k.leech && dealt) { const t = allies(b, u).filter(q => !q.k.noHeal && q.hp < q.max).sort((p, q) => p.hp / p.max - q.hp / q.max || p.id - q.id)[0]; if (t) healUnit(b, t, dealt * k.leech, u); }
  if (melee) u.cd = u.int / 2; const f0 = targets[0]!; u.at = b.t; u.ax = f0.x; u.ay = f0.y; b.ev.push({ k: 'atk', u: u.id, move: sk?.move ?? s1.move, slot: gi >= 0 ? gi + 2 : 1, x: u.x, y: u.y, tx: f0.x, ty: f0.y, heal: false, to: targets.map(q => q.id) }); if (gi < 0) charge(u);
}
function charge(u: Unit) { u.g.forEach((g, i) => { const s = u.sk[i + 1]!; if (s.charge === 'atk' && open(u, i + 2) && g.on <= 0 && !g.armed) g.sp = Math.min(s.sp, g.sp + 1); }); }

function foeHit(b: Battle, f: Foe, u: Unit, melee: boolean, k = 1) {
  f.at = b.t; b.ev.push({ k: 'fatk', f: f.id, x: f.x, y: f.y, tx: u.x, ty: u.y, type: f.d.type, far: !melee });
  let dn = 0; for (const d of f.down) dn += d.atk; hurtUnit(b, u, f.atk * k * f.aura.atk * Math.max(0.3, 1 - dn / 100) * (f.ailT.brn > 0 ? 0.75 : 1) * (f.n.rage ? 1.5 : 1), f.d.dmg, f.d.type, f, melee);
}
function spawn(b: Battle, sp: string, route: number, x?: Wave['x'], at?: Foe) {
  const d = FOES[sp]; if (!d) return; const K = b.cfg.foe ?? {}, r = b.routes[route]!, hp = Math.round(d.hp * (K.hp ?? 1) * (x?.hp ?? 1));
  const f: Foe = { id: b.next++, d, types: species(sp).types, x: at?.x ?? r[0]![0], y: at?.y ?? r[0]![1], route, seg: at?.seg ?? 1, via: null, left: 0, hp, max: hp, atk: d.atk * (K.atk ?? 1) * (x?.atk ?? 1), def: d.def * (K.def ?? 1), res: d.res, spd: d.spd * (K.spd ?? 1) * (x?.spd ?? 1), cd: d.int * 0.6, by: 0, stun: 0, slowK: 0, slowT: 0,
    ail: noAil(), ailT: noAil(), down: [], n: {}, fly: d.fly, hid: false, leak: x?.leak ?? d.leak, bonus: !!x?.bonus, fx: 1, fy: 0, shove: null, aura: { atk: 1, spd: 1 }, born: b.t, at: -9 };
  b.foes.push(f); b.ev.push({ k: 'spawn', f: f.id, sp, x: f.x, y: f.y });
}
/** The route point nearest to a foe that was moved off it: where it walks back to, and the stretch it goes on with. */
function rejoin(b: Battle, f: Foe) {
  const r = b.routes[f.route]!; let best = 1e9, seg = f.seg, px = f.x, py = f.y;
  for (let i = Math.max(1, f.seg - 2); i < r.length; i++) { const [ax, ay] = r[i - 1]!, [cx, cy] = r[i]!, lx = cx - ax, ly = cy - ay, L = lx * lx + ly * ly || 1, t = clamp(((f.x - ax) * lx + (f.y - ay) * ly) / L), qx = ax + lx * t, qy = ay + ly * t, d = hyp(f.x - qx, f.y - qy); if (d < best - 0.01) { best = d; seg = i; px = qx; py = qy; } if (i > f.seg + 1) break; }
  f.seg = seg; f.via = best > 0.05 ? [px, py] : null;
}

/** One step of 1/30 s. Returns what happened in it and what the hands did since the step before (a Pokemon placed or taken back, a 기술 used by hand: those happen between two steps, and were lost to the picture when a step began by forgetting everything). */
export function step(b: Battle): FEvent[] {
  b.ev = b.ev.slice(b.evN ?? 0); if (b.over) { b.evN = b.ev.length; return b.ev; } b.t += DT; const map = b.map;
  b.cost = Math.min(99, b.cost + (b.cfg.costRate ?? 1) * DT);
  while (b.si < b.spawns.length && b.spawns[b.si]!.t <= b.t) { const s = b.spawns[b.si++]!; spawn(b, s.sp, s.route, s.x); }
  for (const c of b.bench) if (c.state === 'wait' && (c.wait -= DT) <= 0) c.state = 'ready';
  // what units and foes cast on each other by standing there
  for (const f of b.foes) { f.aura.atk = 1; f.aura.spd = 1; } for (const u of b.units) { u.aura.atk = 0; u.aura.sp = 0; u.aura.dr = 0; }
  for (const f of b.foes) if (f.d.k.rally && f.hp > 0) for (const o of b.foes) if (o !== f && hyp(o.x - f.x, o.y - f.y) <= 2) { o.aura.atk = Math.max(o.aura.atk, 1.2); o.aura.spd = Math.max(o.aura.spd, 1.15); }
  for (const u of b.units) { const k = u.k; if (k.fear || k.snare) for (const f of b.foes) if (inReach(b, u, f.x, f.y)) { if (k.fear) f.aura.atk *= 1 - k.fear; if (k.snare) f.aura.spd *= 1 - k.snare; }
    if (k.inspire || k.cheer || k.cover || k.bard || k.mend) for (const a of allies(b, u)) { if (k.inspire) a.aura.atk = Math.max(a.aura.atk, k.inspire); if (k.cheer && a !== u) a.aura.sp = Math.max(a.aura.sp, k.cheer); if (k.cover && a !== u) a.aura.dr = Math.max(a.aura.dr, k.cover); if (k.bard && a.hp < a.max) { a.n.sip = (a.n.sip ?? 0) + atkOf(b, u) * k.bard * DT; if (a.n.sip >= 20) { healUnit(b, a, a.n.sip, u, true); a.n.sip = 0; } } if (k.mend) for (const q of ['par', 'psn', 'brn', 'frz'] as Ail[]) a.ail[q] = Math.max(0, a.ail[q] - k.mend * DT); } }
  // zones: traps, what lands a moment later, what a 우두머리 warns of
  for (const z of b.zones) {
    z.cd -= DT;
    if (z.kind === 'trap') { if (z.cd <= 0) { const f = b.foes.find(q => q.hp > 0 && !q.fly && !q.hid && hyp(q.x - z.x, q.y - z.y) <= z.r); if (f) { const u = b.units.find(q => q.id === z.u) ?? null; hurtFoe(b, f, z.raw, z.dk, z.type, u); if (z.ail) addAil(b, f, z.ail[0], z.ail[1], u); if (z.slow) { f.slowK = Math.max(f.slowK, z.slow[0]); f.slowT = Math.max(f.slowT, z.slow[1]); } if (z.stun) f.stun = Math.max(f.stun, z.stun); z.uses--; z.cd = 0.5; if (z.uses <= 0) { z.t = 0; b.ev.push({ k: 'trap', x: z.x, y: z.y, on: false }); } } } }
    else if ((z.t -= DT) <= 0) {
      if (z.kind === 'late') { const u = b.units.find(q => q.id === z.u) ?? null; for (const f of b.foes) if (f.hp > 0 && !f.fly && hyp(f.x - z.x, f.y - z.y) <= z.r) hurtFoe(b, f, z.raw, z.dk, z.type, u); b.ev.push({ k: 'boom', x: z.x, y: z.y, r: z.r, type: z.type }); }
      else { const f = b.foes.find(q => q.id === z.f); if (f && f.hp > 0) { b.ev.push({ k: 'boom', x: z.x, y: z.y, r: z.r, type: z.type }); for (const u of [...b.units]) if (hyp(u.x - z.x, u.y - z.y) <= z.r) { hurtUnit(b, u, z.raw, z.dk, z.type, f, false); if (z.stun && !u.k.firm && u.hp > 0) u.stun = Math.max(u.stun, z.stun); } } }
    }
  }
  if (b.zones.some(z => z.t <= 0)) b.zones = b.zones.filter(z => z.t > 0);
  // foes
  const gateOn = Math.floor(b.t / 3) % 2 === 0;
  for (const f of b.foes) {
    if (f.hp <= 0) continue; const k = f.d.k, r = b.routes[f.route]!;
    for (const q of ['par', 'psn', 'brn', 'frz'] as Ail[]) { if (f.ailT[q] > 0) f.ailT[q] -= DT; if (f.ail[q] > 0 && b.t - (f.n.ailAt ?? 0) > 3) f.ail[q] = Math.max(0, f.ail[q] - 60 * DT); } if (f.slowT > 0 && (f.slowT -= DT) <= 0) f.slowK = 0; if (f.down.length) { for (const d of f.down) d.t -= DT; if (f.down.some(d => d.t <= 0)) f.down = f.down.filter(d => d.t > 0); }
    if (k.mendSelf && f.hp < f.max) f.hp = Math.min(f.max, f.hp + f.max * 0.004 * DT);
    if (f.shove) { // moved by force: over a 구덩이 it falls, against a wall it stops
      const nx = f.x + f.shove.vx * DT, ny = f.y + f.shove.vy * DT, c = cellAt(map, Math.round(nx), Math.round(ny));
      if (c.pit && !f.fly) { f.x = nx; f.y = ny; f.hp = 0; b.kills++; const by = b.bench[(f.n.moved ?? 0) - 1]; if (by) by.kills++; if (f.bonus) b.prizes++; b.ev.push({ k: 'fall', f: f.id, x: f.x, y: f.y }); b.ev.push({ k: 'kill', f: f.id, sp: f.d.sp, x: f.x, y: f.y, tier: f.d.tier, bonus: f.bonus, by: 0 }); continue; }
      if (c.walk || f.fly) { f.x = nx; f.y = ny; f.shove.t -= DT; } else f.shove.t = 0;
      if (f.shove.t <= 0) { f.shove = null; rejoin(b, f); } continue; }
    if (f.stun > 0) { f.stun -= DT; continue; }
    if (k.enrage && !f.n.rage && f.hp < f.max / 2) { f.n.rage = 1; b.ev.push({ k: 'phase', f: f.id, x: f.x, y: f.y }); }
    if (k.roar && !f.n.roared && f.hp < f.max / 2) { f.n.roared = 1; f.spd *= 1.25; f.ail = noAil(); for (const u of b.units) if (hyp(u.x - f.x, u.y - f.y) <= 3.2 && !u.k.firm) u.stun = Math.max(u.stun, 1.5); b.ev.push({ k: 'phase', f: f.id, x: f.x, y: f.y }); }
    if (k.mend) { f.n.mend = (f.n.mend ?? 0) + DT; if (f.n.mend >= 3) { f.n.mend = 0; let any = false; for (const o of b.foes) if (o !== f && o.hp > 0 && o.hp < o.max && hyp(o.x - f.x, o.y - f.y) <= 1.7) { o.hp = Math.min(o.max, o.hp + o.max * 0.08); any = true; } if (any) b.ev.push({ k: 'mend', x: f.x, y: f.y, r: 1.7 }); } }
    if (k.quake) { const close = b.units.some(u => hyp(u.x - f.x, u.y - f.y) <= 2.2); f.n.q = Math.min(k.quake, (f.n.q ?? 0) + DT); if (f.n.q >= k.quake && close) { f.n.q = 0; b.zones.push({ id: b.next++, kind: 'tell', x: f.x, y: f.y, r: 1.8, t: 1.2, uses: 1, raw: f.atk * 1.5, dk: 'phys', type: f.d.type, u: 0, f: f.id, stun: 0.6, cd: 0 }); b.ev.push({ k: 'tell', f: f.id, x: f.x, y: f.y, r: 1.8, t: 1.2, type: f.d.type }); f.stun = 1.2; continue; } }
    if (k.beam) { f.n.bm = Math.min(k.beam, (f.n.bm ?? 0) + DT); if (f.n.bm >= k.beam) { const l = b.units.filter(u => hyp(u.x - f.x, u.y - f.y) <= f.d.range + 1.6 && !(u.k.hide && b.units.length > 1)); if (l.length) { const u = l[Math.floor(rnd(b) * l.length)]!; f.n.bm = 0; b.zones.push({ id: b.next++, kind: 'tell', x: u.x, y: u.y, r: 0.9, t: 1, uses: 1, raw: f.atk * 1.7, dk: f.d.dmg, type: f.d.type, u: 0, f: f.id, cd: 0 }); b.ev.push({ k: 'tell', f: f.id, x: u.x, y: u.y, r: 0.9, t: 1, type: f.d.type }); } } }
    if (k.call) { f.n.cl = (f.n.cl ?? 0) + DT; if (f.n.cl >= k.call) { f.n.cl = 0; for (let i = 0; i < 2; i++) spawn(b, b.cfg.minion ?? 'rattata', f.route, { leak: 1 }, f); b.total += 2; } }
    if (k.burrow && !f.by) { f.n.cyc = ((f.n.cyc ?? 0) + DT) % 4.5; f.hid = f.n.cyc < 2.5; } else if (k.burrow) f.hid = false;
    if (f.n.ghost) f.n.ghost = Math.max(0, f.n.ghost - DT);
    if (f.by) {
      const u = b.units.find(q => q.id === f.by); if (!u) f.by = 0; else {
        if (k.boom) { f.n.fuse = (f.n.fuse ?? 0) + DT; if (f.n.fuse >= 1.6) { b.ev.push({ k: 'boom', x: f.x, y: f.y, r: 1.3, type: f.d.type }); for (const q of [...b.units]) if (hyp(q.x - f.x, q.y - f.y) <= 1.3) hurtUnit(b, q, f.atk * 2.4, f.d.dmg, f.d.type, f, false); f.hp = 0; b.kills++; b.ev.push({ k: 'kill', f: f.id, sp: f.d.sp, x: f.x, y: f.y, tier: f.d.tier, bonus: false, by: 0 }); const h = b.units.find(q => q.id === f.by); if (h) h.by = h.by.filter(q => q !== f.id); continue; } }
        f.cd -= DT * (1 - (u.k.drag ?? 0)) * (f.ailT.frz > 0 ? 0.8 : 1); if (f.cd <= 0) { f.cd = f.d.int; f.fx = Math.sign(u.x - f.x) || f.fx; foeHit(b, f, u, true); } continue; }
    }
    if (f.d.range > 0 && !f.hid) { f.cd -= DT; if (f.cd <= 0) { const l = b.units.filter(u => hyp(u.x - f.x, u.y - f.y) <= f.d.range && !(cellAt(map, u.x, u.y).bush && !u.by.length)), vis = l.filter(u => !u.k.hide), pool = vis.length ? vis : l, t = pool.filter(u => u.u.taunt)[0] ?? pool.sort((p, q) => q.order - p.order)[0]; if (t) { f.cd = f.d.int; foeHit(b, f, t, false); } else f.cd = 0; } }
    // on its way
    const cx = Math.round(f.x), cy = Math.round(f.y), cell = cellAt(map, cx, cy); let v = f.spd * f.aura.spd * (1 - f.slowK) * (f.n.rage ? 1.3 : 1) * (f.hid ? 1.3 : 1);
    if (!f.fly && !f.hid) { if (cell.slow && !(cell.water && (f.types.includes('Water')))) v *= cell.slow; if (cell.ail && (!cell.gate || gateOn)) addAil(b, f, cell.ail[0] as Ail, cell.ail[1] * DT, null); }
    if (k.charge) { f.n.run = (f.n.run ?? 0) + DT; if (f.n.run > 2) v *= 1.8; }
    let go = v * DT; while (go > 0 && f.seg < r.length) { const [tx, ty] = f.via ?? r[f.seg]!, dx = tx - f.x, dy = ty - f.y, d = hyp(dx, dy); if (d > 1e-6) { f.fx = dx / d; f.fy = dy / d; } if (d <= go) { f.x = tx; f.y = ty; go -= d; if (f.via) f.via = null; else f.seg++; } else { f.x += (dx / d) * go; f.y += (dy / d) * go; go = 0; } }
    let left = f.seg < r.length ? hyp(r[f.seg]![0] - f.x, r[f.seg]![1] - f.y) : 0; for (let i = f.seg; i < r.length - 1; i++) left += b.lens[f.route]![i]!; f.left = left;
    if (f.seg >= r.length) { f.hp = 0; b.leaked++; if (!f.bonus) b.lives -= f.leak; b.ev.push({ k: 'leak', f: f.id, sp: f.d.sp, x: f.x, y: f.y, n: f.bonus ? 0 : f.leak }); continue; }
    if (!f.fly && !f.hid) for (const u of b.units) { if (u.high || hyp(u.x - f.x, u.y - f.y) > 0.46) continue; let used = 0; for (const id of u.by) used += b.foes.find(q => q.id === id)?.d.bw ?? 1; if (used + f.d.bw > blockOf(u)) continue;
      if (k.phase && !f.n.phased) { f.n.phased = 1; f.n.ghost = 1.4; b.ev.push({ k: 'pass', f: f.id, x: f.x, y: f.y }); break; } if (f.n.ghost) break;
      f.by = u.id; u.by.push(f.id); b.bench[u.i]!.blocked++; f.cd = Math.min(f.cd, 0.5); b.ev.push({ k: 'block', u: u.id, f: f.id }); if (k.charge && (f.n.run ?? 0) > 2) { foeHit(b, f, u, true, 2.5); if (u.hp > 0 && !u.k.firm) u.stun = Math.max(u.stun, 1); } f.n.run = 0; break; }
  }
  if (b.foes.some(f => f.hp <= 0)) b.foes = b.foes.filter(f => f.hp > 0);
  // units
  for (const u of [...b.units]) {
    if (u.hp <= 0) continue; const k = u.k; let dirty = false;
    for (const f of u.buffs) { f.t -= DT; if (f.up.gain) b.cost = Math.min(99, b.cost + (f.up.gain / f.d0) * DT); if (f.t <= 0) dirty = true; } if (dirty) { u.buffs = u.buffs.filter(f => f.t > 0); buffAll(b, u); }
    if (u.by.length) u.by = u.by.filter(id => b.foes.some(f => f.id === id && f.by === u.id));
    for (const q of ['par', 'psn', 'brn', 'frz'] as Ail[]) { if (u.ailT[q] > 0) u.ailT[q] -= DT; if (u.ail[q] > 0 && (k.shed || b.t - (u.n.ailAt ?? 0) > 3)) u.ail[q] = Math.max(0, u.ail[q] - (60 + (k.shed ?? 0)) * DT); } if (u.ward > 0) u.ward -= DT;
    const rg = (k.regen ?? 0) + (u.u.regen ?? 0) / 100; if (rg && u.hp < u.max) { u.n.rg = (u.n.rg ?? 0) + u.max * rg * DT; if (u.n.rg >= 1) { const n = Math.floor(u.n.rg); u.n.rg -= n; u.hp = Math.min(u.max, u.hp + n); } }
    if (k.trickle) b.cost = Math.min(99, b.cost + k.trickle * DT); if (k.haste) u.n.haste = Math.min(0.3, (b.t - u.born) * 0.01);
    if (k.ailBlock) for (const id of u.by) { const f = b.foes.find(q => q.id === id); if (f) addAil(b, f, typeAil(u.sk[0]!.type), k.ailBlock * DT, u); }
    const cell = cellAt(map, u.x, u.y); if (cell.ail && !cell.gate && !k.float && !u.types.includes('Fire')) ailUnit(b, u, cell.ail[0] as Ail, 90 * DT, null); if (u.hp <= 0) continue;
    if (k.ammo && u.n.ammo! < k.ammo + 2 * u.e) { u.n.load = (u.n.load ?? 0) + DT; if (u.n.load >= 2.4) { u.n.load = 0; u.n.ammo!++; } }
    if (u.stun > 0) { u.stun -= DT; continue; }
    for (let gi = 0; gi < 3; gi++) { const slot = gi + 2, s = u.sk[gi + 1]!, g = u.g[gi]!; if (!open(u, slot)) continue; if (g.on > 0) { g.on -= DT; continue; } if (g.armed) continue;
      if (s.charge === 'time' && g.sp < s.sp) g.sp = Math.min(s.sp, g.sp + (k.spBlock ? (u.by.length ? 2 : 0) : 1 + u.aura.sp + (slot === 3 ? k.sp3 ?? 0 : 0)) * DT);
      if (g.sp >= s.sp && (slot === 2 || b.cfg.auto || (slot === 3 && u.auto3))) cast(b, u, gi, false); }
    u.cd -= DT * Math.max(0.3, 1 + (u.u.aspd ?? 0) / 100 + (k.aspd ?? 0) + (u.n.haste ?? 0) - (u.ailT.frz > 0 ? 0.3 : 0)); if (u.cd <= 0) attack(b, u);
  }
  if (b.foes.some(f => f.hp <= 0)) b.foes = b.foes.filter(f => f.hp > 0);
  if (b.lives <= 0) { b.lives = 0; b.over = 'lose'; b.ev.push({ k: 'over', win: false }); }
  else if (b.si >= b.spawns.length && !b.foes.length) { b.over = 'win'; b.ev.push({ k: 'over', win: true }); }
  b.evN = b.ev.length; return b.ev;
}
export interface Result { win: boolean; over: boolean; t: number; lives: number; lost: number; kills: number; leaked: number; total: number; prizes: number; /** the team in its order: who did how much (tally.ts adds battles up) */ team: Tally[] }
export function result(b: Battle): Result { return { win: b.over === 'win', over: !!b.over, t: Math.round(b.t * 10) / 10, lives: b.lives, lost: b.lives0 - b.lives, kills: b.kills, leaked: b.leaked, total: b.total, prizes: b.prizes, team: b.bench.map(c => ({ mon: c.mon.id, form: formOf(c.m), dealt: c.dealt, healed: c.healed, taken: c.taken, kills: c.kills, blocked: c.blocked })) }; }
/** Plays a battle to its end with nobody at the controls (units given up front, 기술 by themselves): `each` may act before every step. */
export function run(cfg: BattleCfg, maxT = 600, each?: (b: Battle) => void): Result { const b = newBattle(cfg); while (!b.over && b.t < maxT) { each?.(b); step(b); } return result(b); }
