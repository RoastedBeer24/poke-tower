// PokeRogue-style passive abilities: every species line has one, unlocked permanently with TP.
// An unlocked passive works together with the Pokemon's normal ability.
import data from '../data/gen/passives.json';
import type { Meta, Mon } from './types';
import { baseForm, species, toID, REGION_DEX } from './dex';
import { regionProgress } from './dexRewards';
import { REGION_FORMS } from './battle/regionForms';
import { REGION_IDS } from './regions';
import { logTp } from './tp';

const PASSIVES = data as Record<string, string>;

/** The passive ability of a species (falls back to its base form's). */
export function passiveOf(id: string): string | undefined {
  const s = species(id);
  return PASSIVES[s.id] ?? PASSIVES[toID(s.baseSpecies)] ?? PASSIVES[baseForm(id)];
}
/**
 * TP to unlock (fixed by rarity): 2,000 for restricted legendaries and Arceus; 1,000 for mythicals,
 * sub-legendaries, Ultra Beasts, Paradox Pokemon, pseudo-legendary lines (600 total) and rare forms
 * such as Bloodmoon Ursaluna; 500 for everything else.
 */
/** The rare classes (restricted, mythical, sub-legendary, pseudo-legendary line...): facility limits use them too. */
export const isRare = (id: string) => passivePrice(id) >= 1000;
export function passivePrice(id: string): number {
  const s = species(id);
  const tags = (s.tags ?? []) as string[];
  if (tags.includes('Restricted Legendary') || toID(s.baseSpecies) === 'arceus') return 2000;
  if (tags.some(t => ['Mythical', 'Sub-Legendary', 'Ultra Beast', 'Paradox'].includes(t))) return 1000;
  if (/bloodmoon/.test(s.id) || REGION_FORMS[s.id]?.rare) return 1000;
  // Pseudo-legendary: any final form of the line has exactly 600 base stats.
  const line = [baseForm(id)];
  for (let i = 0; i < line.length && i < 12; i++) for (const e of species(line[i]).evos ?? []) line.push(toID(e));
  if (line.some(x => species(x).bst === 600 && !(species(x).evos ?? []).length)) return 1000;
  return 500;
}
/** Dex reward: a region's dex at 50% takes 10% off its Pokemon's passives, at 100% 25% (best region counts). */
export function passiveDiscount(meta: Meta | undefined, id: string): number {
  if (!meta?.caught) return 0;
  const num = species(id).num;
  let best = 0;
  for (const region of REGION_IDS) {
    if (!(REGION_DEX[region] ?? []).includes(num)) continue;
    const { have, total } = regionProgress(meta, region);
    const pct = total ? have / total : 0;
    best = Math.max(best, pct >= 1 ? 0.25 : pct >= 0.5 ? 0.1 : 0);
  }
  return best;
}
/** What unlocking costs this player, after the dex discount. */
export const passiveCost = (meta: Meta | undefined, id: string) => Math.round(passivePrice(id) * (1 - passiveDiscount(meta, baseForm(id))));
export const passiveUnlocked = (meta: Meta | undefined, id: string) => !!meta?.passives?.includes(baseForm(id));
export function unlockPassive(meta: Meta, id: string): boolean {
  const base = baseForm(id);
  const price = passiveCost(meta, base);
  if (!passiveOf(base) || meta.tp < price || meta.passives?.includes(base)) return false;
  meta.tp -= price; logTp(meta, 'passive', -price);
  meta.passives = [...(meta.passives ?? []), base];
  return true;
}
/** Give (or remove) the passive on the player's Pokemon according to what is unlocked. */
export function applyPassives(meta: Meta | undefined, mons: Mon[]) {
  for (const m of mons) m.passive = passiveUnlocked(meta, m.species) ? passiveOf(m.species) : undefined;
}
