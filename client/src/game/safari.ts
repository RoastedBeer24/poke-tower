// 사파리존 rules (Gen 1/3 style): no battles. You pay at the gate for 사파리볼 and steps; a wild Pokemon is met with a
// ball, bait (it calms down: harder to catch, slower to flee) or mud (it gets angry: easier to catch, quicker to flee).
// Bait and mud last a few turns and undo each other. Faster Pokemon flee sooner.
import { species, specMeta } from './dex';

export const SAFARI_FEE = 3000;   // 원
export const SAFARI_BALLS = 30;
export const SAFARI_STEPS = 500;
/** The zone's maps (the rest house counts as inside). */
export const isSafari = (map: string) => /^asdal\/sf_(south|sw|north|nw|rest)$/.test(map);

export interface SafariFoe { species: string; level: number; shiny: boolean; bait: number; mud: number }
export type SafariAct = 'ball' | 'bait' | 'mud';
export type SafariResult = 'caught' | 'broke' | 'fled' | 'stay';

export const newFoe = (sp: string, level: number, shiny: boolean): SafariFoe => ({ species: sp, level, shiny, bait: 0, mud: 0 });

/** Chance a 사파리볼 holds it now: Gen 3's catch formula at full HP with the ball's x1.5, rate halved by bait, doubled by mud. */
export function catchChance(f: SafariFoe): number {
  const rate = Math.min(255, specMeta(f.species).catchRate * (f.bait ? 0.5 : 1) * (f.mud ? 2 : 1));
  const a = (rate * 1.5) / 3;
  return Math.min(1, (a / 255) ** 0.75);
}
/** Chance it runs off at the end of a turn: by its Speed, halved while eating, doubled while angry. */
export function fleeChance(f: SafariFoe): number {
  const spe = species(f.species).baseStats.spe;
  const base = Math.max(0.04, Math.min(0.35, spe / 280));
  return Math.min(0.8, base * (f.bait ? 0.5 : 1) * (f.mud ? 2 : 1));
}

/** One turn: the player's throw, then (if it is still there) whether it flees. Mutates the foe's bait/mud counters. */
export function safariTurn(f: SafariFoe, act: SafariAct, rnd: () => number = Math.random): { result: SafariResult; shakes: number } {
  let shakes = 0;
  if (act === 'ball') {
    if (rnd() < catchChance(f)) return { result: 'caught', shakes: 3 };
    shakes = Math.floor(rnd() * 3);
  } else if (act === 'bait') { f.bait = 1 + Math.floor(rnd() * 5); f.mud = 0; }
  else { f.mud = 1 + Math.floor(rnd() * 5); f.bait = 0; }
  const fled = rnd() < fleeChance(f);
  f.bait = Math.max(0, f.bait - 1); f.mud = Math.max(0, f.mud - 1);
  return { result: fled ? 'fled' : act === 'ball' ? 'broke' : 'stay', shakes };
}
