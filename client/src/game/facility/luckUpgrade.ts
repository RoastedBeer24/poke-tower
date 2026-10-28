// 완전 운빨 대전 「랜덤 강화」: once a tournament, a Pokemon that has a stronger form (Mega, Primal, Gigantamax, Rotom's
// appliances, Origin, Therian, Unbound, Sky, Crowned, Bloodmoon, Ogerpon's masks, Calyrex's riders...) may become one of
// them at random. Forms that need an item take it (the held item is replaced); the ability never changes. 25% is a miss.
import type { Mon } from '../types';
import { Rng } from '../rng';
import { Dex, species, koSpecies, koItem } from '../dex';
import { maxHp } from '../mon';

export const UPGRADE_MISS = 0.25;
/** One possible result: the new species (unchanged for battle-only forms), the item it needs, or Gigantamax. */
export interface Upgrade { species: string; form: string; item?: string; gmax?: boolean; label: string } // form: what it fights as (Mega X...)

/** Formes that are a step up from the base (others, like Pikachu's caps or Vivillon patterns, are only looks). */
const UPGRADE_FORMES = new Set(['Origin', 'Therian', 'Unbound', 'Sky', 'Crowned', 'Bloodmoon', 'Heat', 'Wash', 'Frost', 'Fan', 'Mow',
  'Wellspring', 'Hearthflame', 'Cornerstone', 'Ice', 'Shadow', 'Black', 'White', 'Dusk-Mane', 'Dawn-Wings']);

/** What this Pokemon could turn into. */
export function upgradeOptions(m: Mon): Upgrade[] {
  const cur = species(m.species);
  const base = species(cur.baseSpecies);
  const out: Upgrade[] = [];
  for (const name of base.otherFormes ?? []) {
    const f = Dex.species.get(name);
    if (!f.exists || f.id === cur.id) continue;
    if (f.isNonstandard && f.isNonstandard !== 'Past') continue;
    if (f.requiredAbility || f.requiredMove) continue; // Zygarde-Complete, Mega Rayquaza: not by item
    if (!(f.isMega || f.isPrimal || UPGRADE_FORMES.has(f.forme))) continue;
    const item = f.requiredItem ? Dex.items.get(f.requiredItem).id : undefined;
    if (f.battleOnly) {
      // Mega / Primal / Crowned: the base form holds the item and changes in battle.
      if (!item || item === m.item) continue;
      out.push({ species: cur.id, form: f.id, item, label: `${koSpecies(f.id)} · ${koItem(item)} 지님` });
    } else out.push({ species: f.id, form: f.id, item, label: item ? `${koSpecies(f.id)} · ${koItem(item)} 지님` : koSpecies(f.id) });
  }
  if (cur.canGigantamax && !m.gmax) out.push({ species: cur.id, form: cur.id, gmax: true, label: `거다이맥스 ${koSpecies(cur.id)}` });
  return out;
}

/** The roll: a result, or null for a miss. Seeded, so reloading shows the same outcome. */
export function rollUpgrade(m: Mon, seed: number): Upgrade | null {
  const opts = upgradeOptions(m);
  const rng = new Rng(seed * 13 + 7);
  if (!opts.length || rng.chance(UPGRADE_MISS)) return null;
  return rng.pick(opts);
}

/** The Pokemon after the upgrade (full HP in its new form). */
export function applyUpgrade(m: Mon, u: Upgrade): Mon {
  const out: Mon = { ...m, species: u.species, upgraded: true };
  if (u.item) out.item = u.item;
  if (u.gmax) out.gmax = true;
  out.hp = maxHp(out);
  return out;
}
