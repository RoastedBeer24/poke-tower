// Tera Raid board (Scarlet/Violet style). Always 14 raids, picked deterministically from the time
// window and a slot's "generation", so a raid id alone rebuilds the same boss on every client:
//  - 10 normal raids (★1-5), new board every RAID_HOURS; a beaten one is replaced by a new random
//    normal raid within a minute (NORMAL_RESPAWN_MS);
//  - 3 hard raids (★6-7, legendaries possible) and 1 event raid (admin event if one is running),
//    new board every EVENT_HOURS; a beaten one comes back after HARD_RESPAWN_MS until the board resets.
// Respawns are per player: they follow the clears saved in meta.raidGen.
import type { Meta, Mon } from './types';
import { Rng } from './rng';
import { ALL_SPECIES, species, isLegendary, evolveForLevel, TYPES, Dex, levelMoves, tmMoves, eggMoves } from './dex';
import { createMon } from './mon';
import { HELD } from './items';

export const RAID_HOURS = 2;
export const EVENT_HOURS = 12;
export const NORMAL_COUNT = 10;
export const HARD_COUNT = 3;
export const NORMAL_RESPAWN_MS = 45_000;
export const HARD_RESPAWN_MS = 600_000;
const PERIOD = RAID_HOURS * 3600_000;
const EVENT_PERIOD = EVENT_HOURS * 3600_000;

export type Stars = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export interface RaidBoss {
  id: string; // unique per appearance
  species: string;
  level: number;
  stars: Stars;
  teraType: string;
  startsAt: number;
  endsAt: number;
  source: 'random' | 'hard' | 'event';
  title?: string; // event name
  respawnAt?: number; // beaten: back (or replaced) at this time
}
type Kind = 'n' | 'h' | 'e';

/** Fixed-date event raids. */
export interface EventRaid {
  species: string;
  teraType: string;
  stars: Stars;
  from: string; // ISO date-time
  to: string;
  title: string;
}
export const FIXED_EVENTS: EventRaid[] = [];
/** Event raids registered on the admin page (loaded from the server at start-up). */
let serverEvents: EventRaid[] = [];
export const setServerRaids = (list: EventRaid[]) => void (serverEvents = list);

// Levels as in Scarlet/Violet.
export const STAR_LEVEL: Record<Stars, number> = { 1: 12, 2: 20, 3: 35, 4: 45, 5: 75, 6: 90, 7: 100 };
export const STAR_BP: Record<Stars, number> = { 1: 10, 2: 20, 3: 30, 4: 50, 5: 80, 6: 120, 7: 250 };

const formCache = new Map<string, string[]>();
const cached = (k: string, f: () => string[]) => formCache.get(k) ?? (formCache.set(k, f()), formCache.get(k)!);
const finalForms = (legendary: boolean) => cached('final' + legendary, () =>
  ALL_SPECIES.filter(id => {
    const s = species(id);
    if (s.forme || s.isNonstandard || s.evos?.some(e => species(e).exists && !species(e).isNonstandard)) return false;
    return legendary ? isLegendary(id) : !isLegendary(id);
  }));
const basicForms = () => cached('basic', () => ALL_SPECIES.filter(id => !species(id).prevo && !species(id).forme && !species(id).isNonstandard && !isLegendary(id)));

function pickTera(rng: Rng, sp: string, stars: Stars): string {
  // Higher stars more often have an off-type Tera, like the hard raids in the games.
  return rng.chance(stars >= 6 ? 0.4 : 0.65) ? rng.pick(species(sp).types) : rng.pick(TYPES);
}

function normalBoss(window: number, slot: number, gen: number): RaidBoss {
  const rng = new Rng(window * 7919 + slot * 104_729 + gen * 15_485_863 + 13);
  const stars = rng.weighted<Stars>([[1, 14], [2, 18], [3, 26], [4, 24], [5, 18]]);
  const level = STAR_LEVEL[stars];
  // Low stars: early forms evolved to the level; ★5: fully evolved Pokemon.
  const sp = stars >= 5 ? rng.pick(finalForms(false)) : evolveForLevel(rng.pick(basicForms()), level, a => rng.pick(a));
  return { id: `n:${window}:${slot}:${gen}`, species: sp, level, stars, teraType: pickTera(rng, sp, stars), startsAt: window * PERIOD, endsAt: (window + 1) * PERIOD, source: 'random' };
}

/** Hard raids and the event raid keep the same boss for the whole board; `gen` only counts respawns. */
function hardBoss(window: number, slot: number, gen: number): RaidBoss {
  const rng = new Rng(window * 104_729 + slot * 7_919 + 7);
  const stars: Stars = slot === HARD_COUNT - 1 || rng.chance(0.3) ? 7 : 6;
  // Different species in each slot of the same board.
  const taken = new Set<string>();
  for (let k = 0; k < slot; k++) taken.add(hardBoss(window, k, 0).species);
  const legendary = stars === 7 || rng.chance(0.35);
  let sp = rng.pick(finalForms(legendary));
  for (let k = 0; k < 20 && taken.has(sp); k++) sp = rng.pick(finalForms(legendary));
  return {
    id: `h:${window}:${slot}:${gen}`, species: sp, level: STAR_LEVEL[stars], stars, teraType: pickTera(rng, sp, stars),
    startsAt: window * EVENT_PERIOD, endsAt: (window + 1) * EVENT_PERIOD, source: 'hard', title: stars === 7 ? '최강의 증표 레이드' : '고난이도 테라 레이드',
  };
}

function eventBoss(window: number, gen: number, now: number): RaidBoss {
  const fixed = [...FIXED_EVENTS, ...serverEvents].find(e => Date.parse(e.from) <= now && now < Date.parse(e.to));
  const base = { startsAt: window * EVENT_PERIOD, endsAt: (window + 1) * EVENT_PERIOD, source: 'event' as const };
  if (fixed) return { ...base, id: `e:${window}:0:${gen}`, species: fixed.species, level: STAR_LEVEL[fixed.stars], stars: fixed.stars, teraType: fixed.teraType, title: fixed.title, endsAt: Math.min(base.endsAt, Date.parse(fixed.to)) };
  const rng = new Rng(window * 31_337 + 99);
  const stars = rng.weighted<Stars>([[5, 30], [6, 50], [7, 20]]);
  const sp = rng.pick(finalForms(rng.chance(0.5)));
  return { ...base, id: `e:${window}:0:${gen}`, species: sp, level: STAR_LEVEL[stars], stars, teraType: pickTera(rng, sp, stars), title: '이벤트 테라 레이드' };
}

const windowOf = (k: Kind, now: number) => Math.floor(now / (k === 'n' ? PERIOD : EVENT_PERIOD));
const build = (k: Kind, window: number, slot: number, gen: number, now: number) =>
  k === 'n' ? normalBoss(window, slot, gen) : k === 'h' ? hardBoss(window, slot, gen) : eventBoss(window, gen, now);
const slotKey = (k: Kind, window: number, slot: number) => `${k}:${window}:${slot}`;

/** The whole board at `now` as this player sees it (beaten slots carry respawnAt). */
export function activeRaids(now = Date.now(), meta?: Meta): RaidBoss[] {
  const out: RaidBoss[] = [];
  const slots: [Kind, number][] = [
    ...Array.from({ length: NORMAL_COUNT }, (_, i) => ['n', i] as [Kind, number]),
    ...Array.from({ length: HARD_COUNT }, (_, i) => ['h', i] as [Kind, number]),
    ['e', 0],
  ];
  for (const [k, i] of slots) {
    const w = windowOf(k, now);
    const g = meta?.raidGen?.[slotKey(k, w, i)];
    const boss = build(k, w, i, g?.gen ?? 0, now);
    if (g && now < g.at) boss.respawnAt = g.at;
    out.push(boss);
  }
  return out;
}

/** Rebuilds a boss from its id (any client), if its board is still current. */
export function raidById(id: string, now = Date.now()): RaidBoss | null {
  const [k, w, i, g] = id.split(':');
  if (k !== 'n' && k !== 'h' && k !== 'e') return null;
  if (+w !== windowOf(k, now)) return null;
  return build(k, +w, +i, +g, now);
}

/** The first normal raid (used for flavour text and as a default). */
export const regularRaid = (now = Date.now(), meta?: Meta): RaidBoss => activeRaids(now, meta)[0];
/** Kept for older callers. */
export const currentRaid = regularRaid;

/** The boss as a battle opponent: max EVs; ★5+ hold an item, ★7 know their best moves. */
export function raidMon(boss: RaidBoss): Mon {
  const rng = new Rng(boss.startsAt % 1_000_003 + boss.species.length);
  const m = createMon(boss.species, { level: boss.level, rng });
  m.teraType = boss.teraType;
  if (boss.stars >= 5) m.item = rng.pick(HELD.filter(k => !['choiceband', 'choicespecs', 'choicescarf', 'focussash', 'ejectbutton', 'redcard'].includes(k)));
  if (boss.stars >= 6) {
    // Hard raids get the strongest STAB / Tera-type attacks they can learn.
    const pool = [...levelMoves(boss.species).map(([, id]) => id), ...tmMoves(boss.species), ...eggMoves(boss.species)];
    const scored = pool.map(id => Dex.moves.get(id)).filter(mv => mv.exists && !mv.isNonstandard && mv.category !== 'Status' && !mv.isZ && !mv.isMax && mv.basePower > 0 && !mv.flags.charge && !mv.selfdestruct)
      .map(mv => ({ id: mv.id, sc: mv.basePower * (species(boss.species).types.includes(mv.type) || mv.type === boss.teraType ? 1.5 : 1) * (mv.accuracy === true ? 1 : mv.accuracy / 100) }))
      .sort((a, b) => b.sc - a.sc);
    const picks = [...new Set(scored.map(x => x.id))].slice(0, 4);
    if (picks.length >= 2) m.moves = picks.map(id => ({ id, pp: Dex.moves.get(id).pp }));
  }
  return m;
}

/** Already beaten (a ★7 species can be caught only once ever). */
export const raidCleared = (meta: Meta, boss: RaidBoss) => (meta.raids ?? []).includes(boss.id);
export const sevenStarCaught = (meta: Meta, boss: RaidBoss) => boss.stars === 7 && (meta.raids ?? []).includes(`7star:${boss.species}`);

/** Record a win, give the BP and schedule the slot's next raid. */
export function clearRaid(meta: Meta, boss: RaidBoss, now = Date.now()): number {
  meta.raids = [boss.id, ...(boss.stars === 7 ? [`7star:${boss.species}`] : []), ...(meta.raids ?? [])].slice(0, 300);
  const [k, w, i, g] = boss.id.split(':');
  if (k === 'n' || k === 'h' || k === 'e') {
    const gens = Object.fromEntries(Object.entries(meta.raidGen ?? {}).filter(([key]) => +key.split(':')[1] >= windowOf(key[0] as Kind, now)));
    gens[`${k}:${w}:${i}`] = { gen: +g + 1, at: now + (k === 'n' ? NORMAL_RESPAWN_MS : HARD_RESPAWN_MS) };
    meta.raidGen = gens;
  }
  const bp = STAR_BP[boss.stars];
  meta.bp += bp;
  return bp;
}
