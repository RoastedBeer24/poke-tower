// Tera Raid schedule (Scarlet/Violet style). Everyone sees the same bosses because they are picked
// deterministically from the time window:
//  - a regular raid every RAID_HOURS hours: ★1-6 (★6 is rare), any non-legendary Pokemon;
//  - EVENT_COUNT event raids every EVENT_HOURS hours: ★4-7, legendary and mythical Pokemon included
//    (★7 "Mightiest Mark" bosses can be caught only once per species).
// Fixed-date events in FIXED_EVENTS are added on top; later these can come from the server.
import type { Meta, Mon } from './types';
import { Rng } from './rng';
import { ALL_SPECIES, species, isLegendary, evolveForLevel, TYPES, Dex, levelMoves, tmMoves, eggMoves } from './dex';
import { createMon } from './mon';
import { HELD } from './items';

export const RAID_HOURS = 2;
export const EVENT_HOURS = 12;
export const EVENT_COUNT = 3;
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
  source: 'random' | 'event';
  title?: string; // event name
}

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

const finalForms = (legendary: boolean) =>
  ALL_SPECIES.filter(id => {
    const s = species(id);
    if (s.forme || s.isNonstandard || s.evos?.some(e => species(e).exists && !species(e).isNonstandard)) return false;
    return legendary ? isLegendary(id) : !isLegendary(id);
  });
const basicForms = () => ALL_SPECIES.filter(id => !species(id).prevo && !species(id).forme && !species(id).isNonstandard && !isLegendary(id));

function pickTera(rng: Rng, sp: string, stars: Stars): string {
  // Higher stars more often have an off-type Tera, like the hard raids in the games.
  return rng.chance(stars >= 6 ? 0.4 : 0.65) ? rng.pick(species(sp).types) : rng.pick(TYPES);
}

/** The regular raid at `now`. */
export function regularRaid(now = Date.now()): RaidBoss {
  const window = Math.floor(now / PERIOD);
  const rng = new Rng(window * 7919 + 13);
  const stars = rng.weighted<Stars>([[1, 14], [2, 18], [3, 26], [4, 22], [5, 14], [6, 6]]);
  const level = STAR_LEVEL[stars];
  // Low stars: early forms evolved to the level; ★5-6: fully evolved Pokemon.
  const sp = stars >= 5 ? rng.pick(finalForms(false)) : evolveForLevel(rng.pick(basicForms()), level, a => rng.pick(a));
  return { id: `raid:${window}`, species: sp, level, stars, teraType: pickTera(rng, sp, stars), startsAt: window * PERIOD, endsAt: (window + 1) * PERIOD, source: 'random' };
}

const EVENT_TITLES = ['이벤트 테라 레이드', '특별한 테라 레이드', '최강의 증표 레이드'];

/** Event raids for the current 12-hour window. */
export function eventRaids(now = Date.now()): RaidBoss[] {
  const window = Math.floor(now / EVENT_PERIOD);
  const rng = new Rng(window * 104729 + 7);
  const out: RaidBoss[] = [];
  const used = new Set<string>();
  for (let i = 0; i < EVENT_COUNT; i++) {
    const stars = i === EVENT_COUNT - 1 && rng.chance(0.6) ? 7 : rng.weighted<Stars>([[4, 20], [5, 40], [6, 30], [7, 10]]);
    const legendary = stars === 7 || rng.chance(stars === 6 ? 0.35 : 0.15);
    let sp = rng.pick(finalForms(legendary));
    for (let k = 0; k < 10 && used.has(sp); k++) sp = rng.pick(finalForms(legendary));
    used.add(sp);
    out.push({
      id: `event:${window}:${i}`, species: sp, level: STAR_LEVEL[stars], stars, teraType: pickTera(rng, sp, stars),
      startsAt: window * EVENT_PERIOD, endsAt: (window + 1) * EVENT_PERIOD, source: 'event', title: stars === 7 ? EVENT_TITLES[2] : EVENT_TITLES[i % 2],
    });
  }
  for (const e of [...FIXED_EVENTS, ...serverEvents]) {
    if (Date.parse(e.from) <= now && now < Date.parse(e.to)) {
      out.push({ id: `fixed:${e.species}:${e.from}`, species: e.species, level: STAR_LEVEL[e.stars], stars: e.stars, teraType: e.teraType, startsAt: Date.parse(e.from), endsAt: Date.parse(e.to), source: 'event', title: e.title });
    }
  }
  return out;
}

/** Every raid open right now (regular first). */
export const activeRaids = (now = Date.now()): RaidBoss[] => [regularRaid(now), ...eventRaids(now)];
export const raidById = (id: string, now = Date.now()) => activeRaids(now).find(r => r.id === id) ?? null;
/** Kept for older callers: the regular raid. */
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

/** Already cleared (rewards are given once per raid; a ★7 species only ever once). */
export const raidCleared = (meta: Meta, boss: RaidBoss) => (meta.raids ?? []).includes(boss.id) || (boss.stars === 7 && (meta.raids ?? []).includes(`7star:${boss.species}`));

/** Record a win and give the BP. */
export function clearRaid(meta: Meta, boss: RaidBoss): number {
  meta.raids = [boss.id, ...(boss.stars === 7 ? [`7star:${boss.species}`] : []), ...(meta.raids ?? [])].slice(0, 300);
  const bp = STAR_BP[boss.stars];
  meta.bp += bp;
  return bp;
}
