// Pokemon Center bonus (Slay the Spire campfire style): besides the free full heal, each player
// takes ONE bonus per visit: +2 levels for one Pokemon, or teaching one egg move (unlocked or not).
import type { Mon } from './types';
import { setLevel, learnMove, type GrowthEvent } from './mon';
import { eggMoves } from './dex';

export type CenterBonus = 'level' | 'egg';
export const CENTER_LEVELS = 2;

/** Egg moves this Pokemon can be taught (not known already). */
export const centerEggMoves = (m: Mon) => eggMoves(m.species).filter(id => !m.moves.some(x => x.id === id));

export function centerLevelUp(m: Mon): GrowthEvent[] {
  if (m.level >= 100 || m.hp <= 0) return [];
  return setLevel(m, Math.min(100, m.level + CENTER_LEVELS));
}

/** Teach an egg move; with four moves known, `replace` is the slot to forget. */
export function centerTeachEgg(m: Mon, move: string, replace?: number): boolean {
  if (!centerEggMoves(m).includes(move)) return false;
  if (m.moves.length >= 4 && replace === undefined) return false;
  learnMove(m, move, replace);
  return m.moves.some(x => x.id === move);
}
