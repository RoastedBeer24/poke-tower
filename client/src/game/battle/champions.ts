// Pokemon Champions' battle changes (Showdown's data/mods/champions, copied in ./champions/), applied to this game's data
// for every battle (owner's call: follow the latest Champions balance). What Champions drops ("Past") stays here; what it
// brings back or adds (moves, abilities, the new Mega Evolutions and their stones) is switched on. Imported by custom.ts
// before its own changes, so those win. To update: copy the four files again from Showdown and check the tests.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Dex } from '@pkmn/sim';
import { Moves } from './champions/moves';
import { Abilities } from './champions/abilities';
import { Items } from './champions/items';
import { Conditions } from './champions/conditions';

const D = Dex.data as any;

/** Showdown's `inherit: true` merge, keeping our availability: "Past" never removes anything, null switches it on. */
function merge(table: Record<string, any>, changes: Record<string, any>): string[] {
  const skipped: string[] = [];
  for (const [id, change] of Object.entries(changes)) {
    const base = table[id];
    if (!base) { skipped.push(id); continue; } // not in this simulator version
    const { inherit: _i, isNonstandard, condition, ...rest } = change;
    const next = { ...base, ...rest };
    if (isNonstandard === null) next.isNonstandard = null;
    if (condition) next.condition = condition.inherit ? (({ inherit: _c, ...c }) => ({ ...base.condition, ...c }))(condition) : condition;
    table[id] = next;
  }
  return skipped;
}
export const CHAMPIONS_SKIPPED = [
  ...merge(D.Moves, Moves), ...merge(D.Abilities, Abilities), ...merge(D.Items, Items), ...merge(D.Conditions, Conditions),
];

// Every new Mega Evolution (Legends Z-A, its DLC and Champions) with its stone, and the "Future" moves / abilities they use.
export const NEW_MEGAS: string[] = [];
for (const [id, sp] of Object.entries(D.Pokedex as Record<string, any>)) {
  if (!/Mega/.test(sp.forme ?? '') || D.FormatsData[id]?.isNonstandard !== 'Future') continue;
  D.FormatsData[id] = { ...D.FormatsData[id], isNonstandard: null, tier: 'OU' };
  NEW_MEGAS.push(id);
}
for (const [id, it] of Object.entries(D.Items as Record<string, any>)) if (it.megaStone && it.isNonstandard === 'Future') D.Items[id] = { ...it, isNonstandard: null };
for (const [id, a] of Object.entries(D.Abilities as Record<string, any>)) if (a.isNonstandard === 'Future') D.Abilities[id] = { ...a, isNonstandard: null };
for (const [id, m] of Object.entries(D.Moves as Record<string, any>)) if (m.isNonstandard === 'Future') D.Moves[id] = { ...m, isNonstandard: null };
