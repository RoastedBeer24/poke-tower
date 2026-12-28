// 오토배틀: the ONE seam between the game (shop, 유대, rounds) and the fight. The fight is the shared battle (game/games/front): the
// team stands where the player put it before the first step, every 기술 goes off by itself, nobody is placed or pulled back by
// hand. The game hands over a `Setup` and gets a `Result` (who got through, who fell, what was done: what the 축적 rules count).
// Seeded: the same setup gives the same fight, step by step (the screen) or at once (`runFight`).
import { cellAt, DT, FOES, mapH, mapW, MONS, newBattle, place, reachCells, routeCells, step, SUBS, unitStats, type Battle, type BattleCfg, type FEvent, type Foe, type FrontMap, type K, type Member } from '../front';
import type { FightBonds } from './bonds';
import { memberK, type Ctx } from './effects';
import { fieldOfId, FIELD_IDS } from './fields';
import { held, type Held } from './items';
import { lineOf, marksOf, stepOfUp, typesOf } from './roster';
import type { RoundWave } from './waves';

export type Dir = 0 | 1 | 2 | 3; // right, down, left, up
export interface FieldUnit { key: number; id: string; up: boolean; x: number; y: number; d: Dir; items: Held[]; /** 협동: its own player's 작전 */ plan?: string }
export interface Setup { seed: number; map: string; wave: RoundWave; units: FieldUnit[]; bonds: FightBonds; plan: string; rules: string[] }
export interface Kill { by: number; tier: number; crit?: true; slowed?: true; ailed?: true; fly?: true }
export interface Result {
  /** Foes that got through and the HP they cost together (before the round's cap). */
  leaks: number; cost: number; secs: number; clean: boolean; kills: Kill[];
  /** By Pokemon (its key): 기술 used (all, and 기술3 · 4 only), foes held, times hit, damage done. */
  casts: Record<number, number>; big: Record<number, number>; blocks: Record<number, number>; hits: Record<number, number>; dealt: Record<number, number>;
  downs: number[]; healed: number; standing: number[];
}
export const ARENA_STEP = Math.round(1 / DT);
export const MAP_IDS = FIELD_IDS;
export const mapOf = (id: string): FrontMap => fieldOfId(id);
/** Where a Pokemon may stand: those who hold the road on ground, those who shoot or mend on a 언덕 (some on both). */
export function canStand(map: string, id: string, x: number, y: number): boolean {
  const c = cellAt(mapOf(map), x, y), wh = SUBS[MONS[id]!.sub]!.where; if (!c.put || (wh !== 'both' && c.put !== wh)) return false;
  return !c.water || typesOf(id).includes('Water');
}
/** May anybody stand here at all? */
export const isSpot = (map: string, x: number, y: number) => !!cellAt(mapOf(map), x, y).put;
const roads = new Map<string, Set<number>>();
export function isRoad(map: string, x: number, y: number): boolean {
  let s = roads.get(map); if (!s) { const m = mapOf(map), w = mapW(m); s = new Set(m.routes.flatMap(r => routeCells(r).map(([a, b]) => b * w + a))); roads.set(map, s); }
  return s.has(y * mapW(mapOf(map)) + x);
}
/** The cells a Pokemon standing here and facing this way reaches. */
export const reachOf = (map: string, id: string, up: boolean, x: number, y: number, d: Dir): [number, number][] => reachCells(mapOf(map), SUBS[MONS[id]!.sub]!, stepOfUp(up), x, y, d);
/** A Pokemon's numbers on the field, with what this game adds to it. */
export const statsOf = (id: string, up: boolean, k: K = {}) => { const s = unitStats(MONS[id]!, stepOfUp(up), k); return { ...s, atk: Math.round(s.atk * (1 + (k.atk ?? 0))), def: Math.round(s.def * (1 + (k.def ?? 0))) }; };

/** A fight in progress: the shared battle and what this game keeps count of beside it. */
export interface Live {
  s: Setup; b: Battle; done: boolean; foes: Map<number, Foe>; crit: Set<number>; home: FieldUnit[];
  back: number[]; water: number; res: Result;
}
export function openFight(s: Setup): Live {
  const map = mapOf(s.map), ctx: Ctx = { bonds: s.bonds, plan: s.plan, rules: s.rules, units: s.units };
  const team: Member[] = s.units.map(u => ({ mon: u.id, e: stepOfUp(u.up), k: memberK(u.plan === undefined ? ctx : { ...ctx, plan: u.plan }, u) }));
  const cfg: BattleCfg = {
    map, seed: (s.seed ^ Math.imul(s.wave.round, 0x85ebca6b)) >>> 0, team, waves: s.wave.waves, units: s.units.map((u, i) => ({ i, x: u.x, y: u.y, dir: u.d })), auto: true,
    cost0: 99, costRate: 99, limit: Math.max(12, s.units.length), lives: 99999, foe: { hp: s.wave.hp, atk: s.wave.atk, spd: s.rules.includes('fog') ? 0.85 : 1 }, rules: { redeploy: 0.15 }, minion: s.wave.waves.find(w => FOES[w.sp]?.tier === 1)?.sp,
  };
  const b = newBattle(cfg);
  // who may come back after falling: a 기력의덩어리 (its number), 끈기 (once), and the first three Water Pokemon of an awake 물 유대
  const back = s.units.map(u => held(u.items, 'maxrevive') + (marksOf(u.id).includes('grit') && s.bonds.grit ? 1 : 0));
  return { s, b, done: false, foes: new Map(), crit: new Set(), home: s.units, back, water: (s.bonds.Water?.step ?? 0) >= 2 ? 3 : 0,
    res: { leaks: 0, cost: 0, secs: 0, clean: true, kills: [], casts: {}, big: {}, blocks: {}, hits: {}, dealt: {}, downs: [], healed: 0, standing: [] } };
}
/** The board as it stands between two fights, in the shared battle's own form: for the picture only (never stepped, nobody comes). */
export function still(map: string, units: { id: string; up: boolean; x: number; y: number; d: Dir }[]): Battle {
  return newBattle({ map: mapOf(map), seed: 1, team: units.map(u => ({ mon: u.id, e: stepOfUp(u.up), k: {} })), waves: [], units: units.map((u, i) => ({ i, x: u.x, y: u.y, dir: u.d })), auto: true, cost0: 99, costRate: 99, limit: Math.max(12, units.length), lives: 1 });
}
const bump = (o: Record<number, number>, k: number, n = 1) => { o[k] = (o[k] ?? 0) + n; };
/** One step of the fight; what happened in it (the shared battle's own events, for the picture and the sounds). */
export function stepFight(f: Live): FEvent[] {
  if (f.done) return [];
  const { b, s, res } = f;
  for (let i = 0; i < b.bench.length; i++) { // the fallen who may come back, as soon as their wait is over and their cell is free
    const c = b.bench[i]!, u = f.home[i]!; if (c.state !== 'ready' || c.times < 1) continue;
    const water = f.water > 0 && typesOf(u.id).includes('Water'); if (!(f.back[i]! > 0) && !water) continue;
    if (place(b, i, u.x, u.y, u.d)) { if (f.back[i]! > 0) f.back[i]!--; else f.water--; }
  }
  const ev = step(b), keyOf = (uid: number) => { const u = b.units.find(q => q.id === uid); return u ? f.home[u.i]!.key : -1; };
  for (const e of ev) {
    if (e.k === 'spawn') { const foe = b.foes.find(q => q.id === e.f); if (foe) f.foes.set(e.f, foe); }
    else if (e.k === 'hit') { if (e.crit) f.crit.add(e.f); else f.crit.delete(e.f); }
    else if (e.k === 'kill') { const foe = f.foes.get(e.f), a = foe?.ail, t = foe?.ailT; res.kills.push({ by: e.by ? keyOf(e.by) : -1, tier: e.tier, ...(f.crit.has(e.f) ? { crit: true as const } : {}), ...(foe && (foe.slowK > 0 || foe.slowT > 0) ? { slowed: true as const } : {}), ...(a && t && a.par + a.psn + a.brn + a.frz + t.par + t.psn + t.brn + t.frz > 0 ? { ailed: true as const } : {}), ...(foe?.d.fly ? { fly: true as const } : {}) }); f.foes.delete(e.f); }
    else if (e.k === 'leak') { res.leaks++; res.cost += e.n; f.foes.delete(e.f); }
    else if (e.k === 'skill') { const k = keyOf(e.u); bump(res.casts, k); if (e.slot >= 3) bump(res.big, k); }
    else if (e.k === 'block') bump(res.blocks, keyOf(e.u));
    else if (e.k === 'hurt') bump(res.hits, keyOf(e.u));
    else if (e.k === 'heal') { const u = b.units.find(q => q.id === e.u); if (u) res.healed += e.n / u.max; }
    else if (e.k === 'retreat' && e.down) res.downs.push(f.home[e.i]!.key);
  }
  if (b.over || b.t >= s.wave.limit) { // out of time: whoever is still on the road is through
    if (!b.over) for (const foe of b.foes) if (foe.hp > 0 && !foe.bonus) { res.leaks++; res.cost += foe.leak; }
    f.done = true; res.secs = Math.round(b.t); res.clean = res.leaks === 0; res.standing = b.bench.map((c, i) => (c.state === 'out' ? f.home[i]!.key : -1)).filter(k => k >= 0);
    b.bench.forEach((c, i) => { if (c.dealt) res.dealt[f.home[i]!.key] = Math.round(c.dealt); });
  }
  return ev;
}
export const fightDone = (f: Live) => f.done;
export const fightResult = (f: Live): Result => f.res;
/** A whole fight at once. */
export function runFight(s: Setup): Result { const f = openFight(s); while (!f.done) stepFight(f); return f.res; }
export { lineOf, mapH, mapW };
