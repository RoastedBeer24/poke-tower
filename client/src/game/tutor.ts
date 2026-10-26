// Move tutor (Pokemon Center): teaches any move for money, even ones the Pokemon could never learn.
// Price follows the Pokemon's base stat total and starter cost, a little the move's power, and
// doubles for moves outside its learnset.
import type { Mon, Run } from './types';
import { Dex, levelMoves, tmMoves, eggMoves, bst } from './dex';
import { starterCost } from './meta';
import { learnMove } from './mon';

/** Every move a tutor can teach: real, current moves (no Z / Max / signature-only oddities). */
export const TUTOR_MOVES = Dex.moves.all()
  .filter(m => !m.isNonstandard && !m.isZ && !m.isMax && m.id !== 'struggle' && !m.realMove && m.id !== 'hiddenpower' && !m.id.startsWith('hiddenpower'))
  .map(m => m.id);

export const learnableBy = (species: string) => new Set([...levelMoves(species).map(([, m]) => m), ...tmMoves(species), ...eggMoves(species)]);

export function tutorPrice(mon: Mon, moveId: string, learnable = learnableBy(mon.species).has(moveId)): number {
  const mv = Dex.moves.get(moveId);
  const base = bst(mon.species) * 5 + starterCost(mon.species) * 400;
  const power = 0.6 + Math.min(150, mv.basePower || 60) / 250;
  return Math.round((base * power * (learnable ? 1 : 2)) / 100) * 100;
}

/** Pay and teach; `replace` is the slot to forget when the Pokemon already knows four moves. */
export function tutorTeach(run: Run, mon: Mon, moveId: string, replace?: number): boolean {
  const price = tutorPrice(mon, moveId);
  if (run.money < price || mon.moves.some(m => m.id === moveId)) return false;
  if (mon.moves.length >= 4 && replace === undefined) return false;
  run.money -= price;
  learnMove(mon, moveId, replace);
  return true;
}
