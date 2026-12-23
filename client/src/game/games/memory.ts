// 짝 맞추기: ten pairs of Pokemon cards face down; flip two at a time. The prize falls with every miss.
import { ORIGINAL_SPECIES as ALL_SPECIES, species } from '../dex';
import { shuffle } from './common';

export const MEM_PAIRS = 10;
export const MEM_STAKE = 50;
/** Prize for a cleared board after `misses` wrong pairs. */
export const memPrize = (misses: number) => Math.max(0, 400 - 25 * misses);
export function memDeck(r: () => number = Math.random): string[] {
  const pool = ALL_SPECIES.filter(id => !species(id).forme);
  const mons = shuffle(pool, r).slice(0, MEM_PAIRS);
  return shuffle([...mons, ...mons], r);
}
