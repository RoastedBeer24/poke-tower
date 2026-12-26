// 도감 비례 이로치 확률 (owner's pick 11, 2026-12): the fuller the national dex, the likelier a shiny. `1 + 2 x filled share`:
// a full dex = x3, what the Shiny Charm does in the main games (three rolls instead of one). Only the originals count
// (this game's own 포모나 forms neither fill the dex nor raise its total). Read by everything that can bring a shiny:
// the outdoors, roamers, garden guests, the scout, fishing and a climb (its base rate, fixed when it starts).
import type { Meta, Mon } from './types';
import { ORIGINAL_SPECIES, species } from './dex';
import { REGION_FORM_IDS } from './battle/custom';

export const CHARM_FULL = 3;
let total = 0;
export const dexTotal = () => (total ||= new Set(ORIGINAL_SPECIES.map(id => species(id).num)).size);
/** Original kinds in the dex (by number: a regional form or a Mega is the same entry). */
export const dexCount = (meta: Pick<Meta, 'caught'>) => new Set((meta.caught ?? []).filter(id => !REGION_FORM_IDS.includes(id)).map(id => species(id).num).filter(n => n > 0)).size;
export const dexShare = (meta: Pick<Meta, 'caught'>) => Math.min(1, dexCount(meta) / dexTotal());
/** What a shiny's odds are multiplied by. */
export const shinyCharm = (meta: Pick<Meta, 'caught'>) => 1 + (CHARM_FULL - 1) * dexShare(meta);
export const charmText = (meta: Pick<Meta, 'caught'>) => `x${shinyCharm(meta).toFixed(2)}`;

/** A Pokemon of your own goes into the dex (box, ranch, catches), not only what a climb caught. Climb starters stay what a
 *  climb unlocks (run.ts registerDex). */
export function noteOwned(meta: Meta, m: Pick<Mon, 'species' | 'shiny' | 'trialDay'>): void {
  if (m.trialDay !== undefined) return;   // a scout trial is not yours
  meta.seen ??= []; meta.caught ??= [];
  if (!meta.seen.includes(m.species)) meta.seen.push(m.species);
  if (!meta.caught.includes(m.species)) meta.caught.push(m.species);
  if (m.shiny && !(meta.shinyDex ?? []).includes(m.species)) meta.shinyDex = [...(meta.shinyDex ?? []), m.species];
}
/** Everything the save shows you have owned: the box, the ranch, wild catches. Idempotent (each load). */
export function syncDex(meta: Meta): void {
  for (const m of [...(meta.storage?.mons ?? []), ...(meta.storage?.ranch ?? [])]) noteOwned(meta, m);
  for (const [sp, e] of Object.entries(meta.sightings ?? {})) if (e.c && species(sp).exists) noteOwned(meta, { species: sp, shiny: false, trialDay: undefined });
}
