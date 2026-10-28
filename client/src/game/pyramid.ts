// 피라미드 탐사 (B8): Max Adventure in a pyramid. Pick a rental Pokemon, go down through four burial chambers
// (at each fork choose one of two), beat each Dynamax Pokemon with three helpers (game/raidEngine.ts, Dynamax
// rules) and you may swap your rental for it; the deepest chamber holds a legendary. A chamber lost ends the
// adventure. At the end you keep one Pokemon you beat (rental level, to the external box) and BP.
import type { Mon } from './types';
import type { RaidBoss } from './raid';
import { Rng } from './rng';
import { createMon } from './mon';
import { ALL_SPECIES, species, isLegendary, evolveForLevel, TYPES } from './dex';

export const LEVEL = 65;
export const CHAMBERS = 4;
export const CHAMBER_MS = 300_000;
export const LEGENDS = ['regigigas', 'heatran', 'cresselia', 'landorus', 'thundurus', 'tornadus', 'cobalion', 'terrakion', 'virizion', 'regieleki', 'regidrago', 'glastrier', 'spectrier', 'enamorus', 'registeel', 'regirock', 'regice', 'uxie', 'mesprit', 'azelf', 'entei', 'raikou', 'suicune'];
export const BP_PER_CHAMBER = 6, BP_LEGEND = 20;

export interface Room { species: string; type: string }
export interface Adventure {
  seed: number;
  rental: Mon;
  depth: number;                 // chambers cleared
  forks: Room[][];               // [depth] → the two rooms to choose from
  legend: string;
  beaten: Mon[];                 // what you could keep
  over?: 'won' | 'lost';
}

const pool = () => ALL_SPECIES.filter(id => { const s = species(id); return !s.prevo && !s.forme && !s.isNonstandard && !isLegendary(id) && s.bst >= 380; });
const mon = (sp: string, rng: Rng) => {
  const m = createMon(evolveForLevel(sp, LEVEL, a => rng.pick(a)), { level: LEVEL, rng });
  m.teraType = rng.pick(species(m.species).types.length ? species(m.species).types : TYPES);
  return m;
};

/** Three rentals to choose from. */
export function rentals(seed: number): Mon[] {
  const rng = new Rng(seed), p = pool();
  return [0, 1, 2].map(() => mon(rng.pick(p), rng));
}

export function newAdventure(seed: number, rental: Mon): Adventure {
  const rng = new Rng(seed * 31 + 7), p = pool();
  // The two doors of a fork always differ in type (a choice between two of the same means nothing), and no species repeats.
  const used = new Set<string>();
  const door = (avoidType?: string) => {
    for (let i = 0; ; i++) {
      const sp = evolveForLevel(rng.pick(p), LEVEL, a => rng.pick(a));
      const type = species(sp).types[0]!;
      if (i < 200 && (used.has(sp) || type === avoidType)) continue;
      used.add(sp);
      return { species: sp, type };
    }
  };
  const forks = Array.from({ length: CHAMBERS }, () => { const a = door(); return [a, door(a.type)]; });
  return { seed, rental, depth: 0, forks, legend: rng.pick(LEGENDS.filter(l => species(l).exists)), beaten: [] };
}

/** The Dynamax boss of a chamber (the last one: the legendary). Strength like a 5-star raid. */
export function chamberBoss(a: Adventure, roomSpecies: string): RaidBoss {
  const now = Date.now();
  return { id: `pyr:${a.seed}:${a.depth}`, species: roomSpecies, level: LEVEL, stars: 5, teraType: species(roomSpecies).types[0]!, startsAt: a.seed + a.depth, endsAt: now + CHAMBER_MS, source: 'hard' };
}
export const isLegendRoom = (a: Adventure) => a.depth >= CHAMBERS;

/** A chamber won: the beaten Pokemon joins the list you may keep; you may also take it as your rental. */
export function cleared(a: Adventure, roomSpecies: string): Mon {
  const rng = new Rng(a.seed + a.depth * 101);
  const m = createMon(roomSpecies, { level: LEVEL, rng });
  m.teraType = species(roomSpecies).types[0]!;
  a.beaten.push(m);
  a.depth++;
  if (a.depth > CHAMBERS) a.over = 'won';
  return m;
}

export const bpFor = (a: Adventure) => Math.min(a.depth, CHAMBERS) * BP_PER_CHAMBER + (a.over === 'won' ? BP_LEGEND : 0);

/** A helper's rental: a random strong Pokemon at the adventure level. */
export function helperMon(seed: number, i: number): Mon {
  const rng = new Rng(seed * 7 + i * 13 + 1);
  return mon(rng.pick(pool()), rng);
}
