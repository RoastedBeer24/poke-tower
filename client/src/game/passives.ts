// PokeRogue-style passive abilities: every species line has one, unlocked permanently with BP.
// An unlocked passive works together with the Pokemon's normal ability.
import data from '../data/gen/passives.json';
import type { Meta, Mon } from './types';
import { baseForm, species, toID } from './dex';
import { starterCost } from './meta';

const PASSIVES = data as Record<string, string>;

/** The passive ability of a species (falls back to its base form's). */
export function passiveOf(id: string): string | undefined {
  const s = species(id);
  return PASSIVES[s.id] ?? PASSIVES[toID(s.baseSpecies)] ?? PASSIVES[baseForm(id)];
}
/** BP to unlock, cheaper for expensive starters (PokeRogue's candy table ×2). */
export function passivePrice(id: string): number {
  const c = Math.max(1, Math.min(8, starterCost(baseForm(id))));
  return [0, 80, 80, 70, 60, 50, 40, 30, 20][c];
}
export const passiveUnlocked = (meta: Meta | undefined, id: string) => !!meta?.passives?.includes(baseForm(id));
export function unlockPassive(meta: Meta, id: string): boolean {
  const base = baseForm(id);
  const price = passivePrice(base);
  if (!passiveOf(base) || meta.bp < price || meta.passives?.includes(base)) return false;
  meta.bp -= price;
  meta.passives = [...(meta.passives ?? []), base];
  return true;
}
/** Give (or remove) the passive on the player's Pokemon according to what is unlocked. */
export function applyPassives(meta: Meta | undefined, mons: Mon[]) {
  for (const m of mons) m.passive = passiveUnlocked(meta, m.species) ? passiveOf(m.species) : undefined;
}
