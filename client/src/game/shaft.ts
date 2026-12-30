// 깊은 갱도 (owner's sheet of 2026-12-30): forty floors under the 지하 발굴장, four strata of ten. Break rocks until the ladder turns up under one; every fifth floor has a lift to start from the next time; the 10th, 20th, 30th and 40th floor are held by an
// 우두머리 (beaten once). Everything broken burns lamp oil; when the lamp is out one goes back up with all that was found: nothing is ever lost, ordinary floors have no fights. Three box Pokemon come along: their TYPES say which work they do, their ABILITIES
// what is special about it. Pure rules: a floor is worked out from the trip's seed (the same for friends who go down together: shaftRoom.ts); the screen is ui/screens/Shaft.tsx, the maps tools/pixtown/places/shaft.mjs.
import SHAFT_MAPS from '../data/shaftmaps.json';
import type { Meta, Mon } from './types';
import { koSpecies, species as dexSpecies } from './dex';
import { forgeOf, ORES, type Ore } from './forge';
import { pickTier } from './mine';
import { gainXp } from './skills';
import { noteStat } from './stats';
import { storageOf } from './storage';
import { addTp, payTp } from './tp';

export const FLOORS = 40, PER = 10, LIFT_EVERY = 5, CREW = 3;
/** A full lamp; a bottle bought at the 도구 노점; what a jar of 호박기름 (가공기) fills. In drops. */
export const LAMP = 600, BOTTLE = 100, JAR = 5000, BOTTLE_TP = 30;
export type Stratum = 1 | 2 | 3 | 4;
export const STRATA: Record<Stratum, { name: string; boss: string; level: number; /** how hard its rock is */ hp: number; /** drops a rock burns */ oil: number }> = {
  1: { name: '흙 갱도', boss: 'steelix', level: 58, hp: 4, oil: 10 }, 2: { name: '얼어붙은 갱도', boss: 'avalugg', level: 62, hp: 6, oil: 11 },
  3: { name: '용암 갱도', boss: 'coalossal', level: 66, hp: 8.5, oil: 13 }, 4: { name: '수정 갱도', boss: 'glimmora', level: 70, hp: 11, oil: 15 },
};
export const stratumOf = (floor: number) => Math.min(4, Math.max(1, Math.ceil(floor / PER))) as Stratum;
export const isBossFloor = (floor: number) => floor % PER === 0;
export const hasLift = (floor: number) => floor === 1 || floor % LIFT_EVERY === 0;

/** Where the lift stands in the 지하 발굴장's hall. */
export const LIFT_AT: [number, number] = [19, 26];

// ---------------- the save
export type Find = Ore | `item:${string}`;
export interface ShaftRun { id: string; floor: number; from: number; seed: number; lamp: number; team: string[]; /** what is broken on this floor */ broken: number[]; got: Partial<Record<Find, number>>; rocks: number; floors: number; /** 옹골참 has helped */ stood?: boolean; /** with friends: the trip is shared */ shared?: boolean }
export interface ShaftSave { /** the deepest floor reached */ deep?: number; /** strata whose 우두머리 is beaten */ boss?: number[]; /** oil in store, in drops */ oil?: number; run?: ShaftRun | null; trips?: number; rocks?: number; team?: string[]; at?: number }
export const shaftOf = (meta: Meta): ShaftSave => (meta.shaft ??= {});
export const lifts = (s: ShaftSave) => { const l = [1]; for (let f = LIFT_EVERY; f <= Math.min(FLOORS, s.deep ?? 0); f += LIFT_EVERY) l.push(f); return l; };
/** The hole on an 우두머리's floor stays shut until it is beaten. */
export const bossDone = (s: ShaftSave, floor: number) => !isBossFloor(floor) || (s.boss ?? []).includes(stratumOf(floor));

// ---------------- a floor
const mixN = (a: number, b: number) => { let h = Math.imul(a ^ (b + 0x9e3779b9), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
export const rngOf = (seed: number, salt = 0) => { let s = mixN(seed >>> 0, salt); return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export type VeinKind = 'copper' | 'coal' | 'iron' | 'silver' | 'ice' | 'gold' | 'magma' | 'heat' | 'gem' | 'moon' | 'geode';
/** i = its number on the floor (what a save and a friend call it by). */
export interface Thing { i: number; x: number; y: number; kind: 'rock' | 'vein' | 'chest'; look: string; vein?: VeinKind; /** the way down lies under it */ ladder?: boolean }
export interface Floor { n: number; stratum: Stratum; map: string; up: [number, number]; lift: [number, number]; start: { x: number; y: number }; things: Thing[]; /** an 우두머리's floor: where it stands (the hole is behind it) */ boss?: [number, number]; hole?: [number, number] }
interface Plan { up: number[]; lift: number[]; isle?: number[]; walk: string[] }
const MAPS = SHAFT_MAPS as unknown as Record<string, Plan>;
export const shaftMap = (t: Stratum, m: number) => `asdal/shaft_${t}${m}`;
export const openCells = (key: string): [number, number][] => { const p = MAPS[key.replace('asdal/', '')]!, l: [number, number][] = []; p.walk.forEach((r, y) => { for (let i = 0; i < r.length; i++) { const v = parseInt(r[i]!, 16); for (let b = 0; b < 4; b++) if (v & (8 >> b)) l.push([i * 4 + b, y]); } }); return l; };
/** What the veins of a stratum are, shallow end first: [kind, weight at its first floor, weight at its last]. */
export const VEINS: Record<Stratum, [VeinKind, number, number][]> = {
  1: [['copper', 5, 4], ['coal', 5, 3], ['iron', 2, 5]], 2: [['iron', 6, 4], ['silver', 2, 4], ['ice', 1.2, 1.8]], 3: [['iron', 4, 3], ['silver', 4, 3], ['gold', 2, 3], ['magma', 1.2, 2], ['heat', 0.8, 1.2]], 4: [['silver', 4, 3], ['geode', 2.5, 2.5], ['gem', 2, 2.6], ['gold', 1.5, 1.5], ['moon', 0.8, 1.6]],
};
const pickW = <T,>(l: [T, number][], u: number): T => { let s = l.reduce((a, [, w]) => a + w, 0) * u; for (const [k, w] of l) if ((s -= w) < 0) return k; return l[l.length - 1]![0]; };
export const LADDERS = 2, ROCKS = 24;
const floorsMemo = new Map<string, Floor>();
export function floorOf(seed: number, n: number): Floor {
  const key = `${seed}:${n}`, was = floorsMemo.get(key); if (was) return was;
  const t = stratumOf(n), boss = isBossFloor(n), order = [1, 2, 3, 4, 5, 6], ro = rngOf(seed, 900 + t); for (let i = 5; i > 0; i--) { const j = Math.floor(ro() * (i + 1)); [order[i], order[j]] = [order[j]!, order[i]!]; }
  const map = shaftMap(t, boss ? 0 : order[(n - 1) % PER % 6]!), plan = MAPS[map.replace('asdal/', '')]!, r = rngOf(seed, n), up = plan.up as [number, number], lift = plan.lift as [number, number], start = { x: up[0], y: up[1] + 1 };
  const hole: [number, number] | undefined = boss ? [19, 15] : undefined, den: [number, number] | undefined = boss ? [19, 17] : undefined;
  const cells = openCells(map).filter(([x, y]) => Math.abs(x - start.x) + Math.abs(y - start.y) > 2 && !(Math.abs(x - lift[0]) + Math.abs(y - lift[1]) < 2) && !(x === up[0] && y === up[1]) && (!boss || Math.hypot(x - 19, (y - 16) * 1.1) > 4.5));
  // rocks lie in heaps: near a few middles, a little anyhow
  const mids = Array.from({ length: boss ? 4 : 5 }, () => cells[Math.floor(r() * cells.length)]!), rated = cells.map(c => ({ c, v: Math.min(...mids.map(m => Math.hypot(m[0] - c[0], m[1] - c[1]))) + r() * 5.5 })).sort((a, b) => a.v - b.v);
  const rocks = boss ? 10 : ROCKS + Math.floor(r() * 5), veins = boss ? 3 : 2 + Math.floor(r() * 2), chosen = rated.slice(0, rocks + veins).map(q => q.c); for (let i = chosen.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [chosen[i], chosen[j]] = [chosen[j]!, chosen[i]!]; }
  const deep = ((n - 1) % PER) / (PER - 1), things: Thing[] = chosen.map(([x, y], i) => { if (i < veins) { const vein = pickW(VEINS[t].map(([k, a, b]) => [k, a + (b - a) * deep] as [VeinKind, number]), r()); return { i, x, y, kind: 'vein', look: `sh_ore_${vein}`, vein }; } return { i, x, y, kind: 'rock', look: `sh_rock_${t}${Math.floor(r() * 3)}` }; });
  if (!boss) { const far = things.filter(q => q.kind === 'rock' && Math.hypot(q.x - start.x, q.y - start.y) > 6), l = far.length >= LADDERS ? far : things.filter(q => q.kind === 'rock'); for (let k = 0; k < LADDERS; k++) l.splice(Math.floor(r() * l.length), 1)[0]!.ladder = true; }
  if (plan.isle && !boss && r() < 0.4) things.push({ i: things.length, x: plan.isle[0]!, y: plan.isle[1]!, kind: 'chest', look: 'sh_chest' });
  const f: Floor = { n, stratum: t, map, up, lift, start, things, ...(boss ? { boss: den, hole } : {}) }; if (floorsMemo.size > 80) floorsMemo.clear(); floorsMemo.set(key, f); return f;
}
/** The ladder's place once a rock over one of them is gone. */
export const ladderAt = (f: Floor, broken: readonly number[]): [number, number] | null => { if (f.hole) return f.hole; const q = f.things.find(x => x.ladder && broken.includes(x.i)); return q ? [q.x, q.y] : null; };

// ---------------- who comes along
export type Job = 'crush' | 'save' | 'haul' | 'fly' | 'sift';
export const JOBS: Record<Job, { name: string; text: string; types: string[] }> = {
  crush: { name: '바위 깨기', text: '바위와 광맥을 빨리 깬다', types: ['Ground', 'Rock', 'Fighting'] }, save: { name: '기름 아끼기', text: '등불 기름이 덜 든다', types: ['Electric', 'Fire'] },
  haul: { name: '광맥 캐기', text: '광맥에서 하나 더 캐기도 한다', types: ['Steel', 'Ice', 'Dragon'] }, fly: { name: '건너가기', text: '건너편의 상자를 가져온다', types: ['Flying'] },
  sift: { name: '골라내기', text: '바위에서도 광석을 자주 찾아낸다', types: ['Normal', 'Water', 'Grass', 'Bug', 'Poison', 'Ghost', 'Dark', 'Psychic', 'Fairy'] },
};
export type Trick = 'glow' | 'pickup' | 'stand' | 'mighty' | 'warm' | 'float' | 'luck' | 'eyes';
export const TRICKS: Record<Trick, { text: string; abilities: string[] }> = {
  glow: { text: '사다리가 있는 바위가 비쳐 보인다', abilities: ['illuminate', 'pixilate', 'electricsurge', 'hadronengine'] }, pickup: { text: '층을 떠날 때 하나를 주워 온다', abilities: ['pickup', 'honeygather', 'ballfetch', 'magician', 'pickpocket'] },
  stand: { text: '기름이 다 떨어져도 한 번 더 버틴다', abilities: ['sturdy', 'innerfocus', 'shellarmor', 'battlearmor', 'stamina'] }, mighty: { text: '힘이 세서 훨씬 빨리 깬다', abilities: ['hugepower', 'purepower', 'sheerforce', 'rockhead', 'ironfist', 'guts', 'moldbreaker'] },
  warm: { text: '등불을 지켜 기름이 덜 든다', abilities: ['flamebody', 'flashfire', 'magmaarmor', 'thermalexchange', 'steamengine', 'static', 'voltabsorb', 'lightningrod'] }, float: { text: '비행 타입이 아니어도 건너편의 상자를 가져온다', abilities: ['levitate', 'windrider'] },
  luck: { text: '귀한 것이 더 잘 나온다', abilities: ['superluck', 'serenegrace', 'goodasgold'] }, eyes: { text: '건너편에 상자가 있는 층을 미리 알려 준다', abilities: ['keeneye', 'frisk', 'compoundeyes', 'forewarn', 'anticipation'] },
};
export const jobsOf = (m: Pick<Mon, 'species'>): Job[] => { const ty = dexSpecies(m.species).types as string[], out = (Object.keys(JOBS) as Job[]).filter(j => ty.some(t => JOBS[j].types.includes(t))); return out; };
const idOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
export const trickOf = (m: Pick<Mon, 'ability'>): Trick | null => (Object.keys(TRICKS) as Trick[]).find(k => TRICKS[k].abilities.includes(idOf(m.ability ?? ''))) ?? null;
export interface Crew { jobs: Record<Job, number>; tricks: Partial<Record<Trick, string>> }
export function crewOf(team: readonly Mon[]): Crew { const c: Crew = { jobs: { crush: 0, save: 0, haul: 0, fly: 0, sift: 0 }, tricks: {} }; for (const m of team) { for (const j of jobsOf(m)) c.jobs[j]++; const k = trickOf(m); if (k) c.tricks[k] ??= m.nickname || koSpecies(m.species); } return c; }
export const teamOfRun = (meta: Meta, run: Pick<ShaftRun, 'team'>) => { const box = storageOf(meta).mons; return run.team.map(u => box.find(m => m.uid === u)).filter((m): m is Mon => !!m); };

// ---------------- breaking things
/** Seconds between two blows of the pickaxe; a second press as it lands = a critical blow, worth two. */
export const BLOW = 0.42, CRIT_WINDOW = 0.13, CRIT = 2;
const PICK_POWER = [1, 1.25, 1.55, 1.9], PICK_OIL = [1, 0.9, 0.8, 0.7];
export const powerOf = (meta: Meta, c: Crew) => PICK_POWER[Math.min(3, pickTier(meta))]! * (1 + 0.15 * c.jobs.crush + (c.tricks.mighty ? 0.25 : 0));
export const toughness = (f: Pick<Floor, 'stratum'>, q: Pick<Thing, 'kind'>) => STRATA[f.stratum].hp * (q.kind === 'vein' ? 2.4 : 1);
export const oilFor = (meta: Meta, c: Crew, f: Pick<Floor, 'stratum'>, q: Pick<Thing, 'kind'>) => (q.kind === 'chest' ? 0 : Math.max(1, Math.round(STRATA[f.stratum].oil * (q.kind === 'vein' ? 2 : 1) * PICK_OIL[Math.min(3, pickTier(meta))]! * (1 - 0.08 * c.jobs.save - (c.tricks.warm ? 0.08 : 0)))));
const ORE_OF: Record<VeinKind, [Find, number][]> = {
  copper: [['copper', 1]], coal: [['coal', 1]], iron: [['iron', 1]], silver: [['silver', 1]], gold: [['gold', 1]], magma: [['magma', 1]], gem: [['gem', 1]], moon: [['moon', 1]], geode: [['geode', 1]],
  ice: [['silver', 0.85], ['item:icyrock', 0.06]], heat: [['magma', 0.85], ['item:heatrock', 0.06]],
};
/** How many pieces a vein gives. */
export const YIELD: Record<VeinKind, [number, number]> = { copper: [1, 2], coal: [2, 4], iron: [1, 2], silver: [1, 1], ice: [1, 1], gold: [1, 1], magma: [1, 1], heat: [1, 1], gem: [1, 1], moon: [1, 1], geode: [1, 1] };
const DUST: Record<Stratum, [Find, number][]> = { 1: [['coal', 6], ['copper', 3], ['iron', 2]], 2: [['coal', 4], ['iron', 4], ['silver', 1.4]], 3: [['coal', 3], ['iron', 3], ['silver', 2], ['gold', 0.6]], 4: [['iron', 3], ['silver', 3], ['gold', 0.8], ['geode', 0.8]] };
const CHEST: Record<Stratum, [Find, number, number][]> = { 1: [['iron', 4, 3], ['copper', 4, 3], ['geode', 1, 2], ['item:hardstone', 1, 1]], 2: [['silver', 2, 3], ['geode', 1, 2], ['item:icyrock', 1, 1], ['item:nevermeltice', 1, 1]], 3: [['gold', 1, 3], ['magma', 1, 3], ['item:heatrock', 1, 1], ['item:charcoal', 1, 1]], 4: [['gem', 1, 3], ['moon', 1, 2], ['geode', 2, 2], ['item:starpiece', 1, 1]] };
export interface Got { find: Find; n: number }
/** What comes out of a thing: fixed by the trip, the floor and the thing, so that no reload rolls again. */
export function lootOf(seed: number, f: Floor, q: Thing, c: Crew): Got[] {
  const r = rngOf(seed, f.n * 1000 + q.i + 7), out: Got[] = [], add = (find: Find, n: number) => { const o = out.find(x => x.find === find); if (o) o.n += n; else if (n > 0) out.push({ find, n }); };
  if (q.kind === 'chest') { const [k, n] = pickW(CHEST[f.stratum].map(([a, m, w]) => [[a, m] as [Find, number], w] as [[Find, number], number]), r()); add(k, n); return out; }
  if (q.kind === 'vein') { const [a, b] = YIELD[q.vein!], n = a + Math.floor(r() * (b - a + 1)) + (r() < 0.15 * c.jobs.haul ? 1 : 0); for (let i = 0; i < n; i++) add(pickW(ORE_OF[q.vein!], r()), 1); if (c.tricks.luck && r() < 0.12) add('geode', 1); return out; }
  if (r() < 0.1 + 0.04 * c.jobs.sift + (c.tricks.luck ? 0.04 : 0)) add(pickW(DUST[f.stratum], r()), 1); return out;
}
/** Puts a find where it belongs. */
export function giveFind(meta: Meta, g: Got) { if (g.find.startsWith('item:')) { const id = g.find.slice(5), bag = (meta.itemBag ??= {}); bag[id] = (bag[id] ?? 0) + g.n; } else { const fo = forgeOf(meta); fo.ore[g.find as Ore] = (fo.ore[g.find as Ore] ?? 0) + g.n; } }
export const isOre = (f: Find): f is Ore => !f.startsWith('item:') && f in ORES;

// ---------------- a trip
export type Why = 'oil' | 'team' | 'floor' | 'run';
export function goDown(meta: Meta, o: { floor: number; team: string[]; oil: number; seed: number; id: string; shared?: boolean }): Why | null {
  const s = shaftOf(meta), oil = Math.min(LAMP, Math.floor(o.oil), s.oil ?? 0); if (s.run) return 'run'; if (oil < 50) return 'oil'; if (!lifts(s).includes(o.floor)) return 'floor';
  const box = storageOf(meta).mons, team = [...new Set(o.team)].filter(u => box.some(m => m.uid === u)).slice(0, CREW);
  s.oil = (s.oil ?? 0) - oil; s.team = team; s.trips = (s.trips ?? 0) + 1; s.run = { id: o.id, floor: o.floor, from: o.floor, seed: o.seed >>> 0, lamp: oil, team, broken: [], got: {}, rocks: 0, floors: 0, ...(o.shared ? { shared: true } : {}) }; s.at = Date.now(); noteDeep(s, o.floor); noteStat(meta, 'shaft'); return null;
}
const noteDeep = (s: ShaftSave, floor: number) => { s.deep = Math.max(s.deep ?? 0, floor); };
export interface Broke { got: Got[]; oil: number; lvUp: number; ladder: boolean; /** 옹골참: the lamp burns on once more */ stood?: string; /** the lamp is out */ out: boolean }
/** A thing on this floor breaks (null = it is gone already, or the lamp is out). `mine` = false: a friend was there first. */
export function breakThing(meta: Meta, i: number, mine = true): Broke | null {
  const s = shaftOf(meta), run = s.run; if (!run) return null; const f = floorOf(run.seed, run.floor), q = f.things.find(x => x.i === i); if (!q || run.broken.includes(i)) return null; run.broken.push(i); s.at = Date.now(); if (!mine) return { got: [], oil: 0, lvUp: 0, ladder: !!q.ladder, out: run.lamp <= 0 };
  const c = crewOf(teamOfRun(meta, run)), oil = oilFor(meta, c, f, q), got = lootOf(run.seed, f, q, c); run.lamp = Math.max(0, run.lamp - oil); if (q.kind !== 'chest') { run.rocks++; s.rocks = (s.rocks ?? 0) + 1; }
  for (const g of got) { giveFind(meta, g); run.got[g.find] = (run.got[g.find] ?? 0) + g.n; }
  const lvUp = gainXp(meta, 'miner', q.kind === 'vein' ? 3 + f.stratum : q.kind === 'rock' ? 1 : 5); let stood: string | undefined; if (run.lamp <= 0 && c.tricks.stand && !run.stood) { run.stood = true; run.lamp = 80; stood = c.tricks.stand; }
  return { got, oil, lvUp, ladder: !!q.ladder, out: run.lamp <= 0, ...(stood ? { stood } : {}) };
}
/** Down the ladder; what 픽업 brought along. */
export function descend(meta: Meta): { floor: number; found?: Got; by?: string } | null {
  const s = shaftOf(meta), run = s.run; if (!run || run.floor >= FLOORS || run.lamp <= 0) return null; const f = floorOf(run.seed, run.floor); if (!ladderAt(f, run.broken) || !bossDone(s, run.floor)) return null;
  const c = crewOf(teamOfRun(meta, run)); let found: Got | undefined; if (c.tricks.pickup) { const r = rngOf(run.seed, run.floor * 77 + 5); found = { find: pickW(DUST[f.stratum], r()), n: 1 }; giveFind(meta, found); run.got[found.find] = (run.got[found.find] ?? 0) + 1; }
  run.floor++; run.floors++; run.broken = []; noteDeep(s, run.floor); s.at = Date.now(); gainXp(meta, 'miner', 2 * f.stratum); return { floor: run.floor, ...(found ? { found, by: c.tricks.pickup } : {}) };
}
export const BOSS_TP: Record<Stratum, number> = { 1: 1000, 2: 1500, 3: 2000, 4: 3000 };
const BOSS_ORE: Record<Stratum, Got[]> = { 1: [{ find: 'copper', n: 15 }, { find: 'iron', n: 15 }, { find: 'coal', n: 20 }], 2: [{ find: 'silver', n: 12 }, { find: 'item:icyrock', n: 1 }], 3: [{ find: 'gold', n: 8 }, { find: 'magma', n: 5 }, { find: 'item:heatrock', n: 1 }], 4: [{ find: 'gem', n: 8 }, { find: 'moon', n: 5 }, { find: 'geode', n: 5 }] };
export const bossGifts = (t: Stratum) => BOSS_ORE[t];
export function beatShaftBoss(meta: Meta, t: Stratum): Got[] | null { const s = shaftOf(meta); if ((s.boss ?? []).includes(t)) return null; s.boss = [...(s.boss ?? []), t].sort(); s.at = Date.now(); for (const g of BOSS_ORE[t]) { giveFind(meta, g); if (s.run) s.run.got[g.find] = (s.run.got[g.find] ?? 0) + g.n; } addTp(meta, BOSS_TP[t], 'shaft'); return BOSS_ORE[t]; }
/** Up again: what is left in the lamp goes back into store. */
export function goUp(meta: Meta): ShaftRun | null { const s = shaftOf(meta), run = s.run; if (!run) return null; s.oil = (s.oil ?? 0) + Math.max(0, run.lamp); s.run = null; s.at = Date.now(); return run; }
export function buyOil(meta: Meta, bottles: number): boolean { const n = Math.floor(bottles); if (n < 1 || !payTp(meta, BOTTLE_TP * n, 'shaft')) return false; const s = shaftOf(meta); s.oil = (s.oil ?? 0) + BOTTLE * n; return true; }

