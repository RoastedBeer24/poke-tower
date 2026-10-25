// Tera Raid groundwork: a boss appears every RAID_HOURS hours, picked deterministically from the
// time window (everyone sees the same boss). Event bosses listed in EVENT_RAIDS replace the random
// one during their dates; later these can come from the server.
import type { Meta, Mon } from './types';
import { Rng } from './rng';
import { ALL_SPECIES, species, isLegendary, evolveForLevel, TYPES } from './dex';
import { createMon } from './mon';

export const RAID_HOURS = 4;
const PERIOD = RAID_HOURS * 3600_000;

export interface RaidBoss {
  id: string; // unique per appearance
  species: string;
  level: number;
  stars: 1 | 2 | 3 | 4 | 5 | 6;
  teraType: string;
  startsAt: number;
  endsAt: number;
  source: 'random' | 'event';
  title?: string; // event name
}

/** Event raids (fixed dates). Add entries here, or serve them from the server later. */
export interface EventRaid {
  species: string;
  teraType: string;
  stars: RaidBoss['stars'];
  from: string; // ISO date-time
  to: string;
  title: string;
}
export const EVENT_RAIDS: EventRaid[] = [];

export const STAR_LEVEL: Record<RaidBoss['stars'], number> = { 1: 12, 2: 20, 3: 35, 4: 50, 5: 75, 6: 90 };
export const STAR_BP: Record<RaidBoss['stars'], number> = { 1: 10, 2: 20, 3: 30, 4: 50, 5: 80, 6: 120 };

/** The raid boss active at `now`. */
export function currentRaid(now = Date.now()): RaidBoss {
  const ev = EVENT_RAIDS.find(e => Date.parse(e.from) <= now && now < Date.parse(e.to));
  if (ev) {
    return { id: `event:${ev.species}:${ev.from}`, species: ev.species, level: STAR_LEVEL[ev.stars], stars: ev.stars, teraType: ev.teraType, startsAt: Date.parse(ev.from), endsAt: Date.parse(ev.to), source: 'event', title: ev.title };
  }
  const window = Math.floor(now / PERIOD);
  const rng = new Rng(window * 7919 + 13);
  const stars = rng.weighted<RaidBoss['stars']>([[1, 15], [2, 20], [3, 30], [4, 22], [5, 13]]);
  const level = STAR_LEVEL[stars];
  // 1-4 stars: regular Pokemon (evolved for the level); 5 stars may be a strong final form.
  const pool = ALL_SPECIES.filter(id => {
    const s = species(id);
    return !s.prevo && !s.forme && !s.isNonstandard && !isLegendary(id) && (stars < 5 || s.bst >= 420);
  });
  const sp = evolveForLevel(rng.pick(pool), level, a => rng.pick(a));
  const teraType = rng.chance(0.6) ? rng.pick(species(sp).types) : rng.pick(TYPES);
  return { id: `raid:${window}`, species: sp, level, stars, teraType, startsAt: window * PERIOD, endsAt: (window + 1) * PERIOD, source: 'random' };
}

/** The boss as a battle opponent. */
export function raidMon(boss: RaidBoss): Mon {
  const rng = new Rng(boss.startsAt % 1_000_003);
  const m = createMon(boss.species, { level: boss.level, rng });
  m.teraType = boss.teraType;
  return m;
}

export const raidCleared = (meta: Meta, boss: RaidBoss) => (meta.raids ?? []).includes(boss.id);

/** Record a win: BP and (when caught) a copy of the boss for the external box. */
export function clearRaid(meta: Meta, boss: RaidBoss): number {
  meta.raids = [boss.id, ...(meta.raids ?? [])].slice(0, 50);
  const bp = STAR_BP[boss.stars];
  meta.bp += bp;
  return bp;
}
