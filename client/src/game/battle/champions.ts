// Pokemon Champions' battle changes (Showdown's data/mods/champions, copied in ./champions/), applied to this game's data
// for every battle (owner's call: follow the latest Champions balance). What Champions drops ("Past") stays here; what it
// brings back or adds (moves, abilities, the new Mega Evolutions and their stones) is switched on. Imported by custom.ts
// before its own changes, so those win. To update: copy the four files again from Showdown and check the tests.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Dex, Pokemon } from '@pkmn/sim';
import { Moves } from './champions/moves';
import { Abilities } from './champions/abilities';
import { Items } from './champions/items';
import { Conditions } from './champions/conditions';

const D = Dex.data as any;

/** Showdown's `inherit: true` merge, keeping our availability: "Past" never removes anything, null switches it on. */
/** What Champions changed in a move's numbers, before → after (the 고유 요소 도감's 「바뀐 원작 요소」). */
export const CHAMPIONS_MOVE_DIFF: Record<string, Record<string, [unknown, unknown]>> = {};
const DIFF_FIELDS = ['type', 'category', 'basePower', 'accuracy', 'pp', 'priority'];
function merge(table: Record<string, any>, changes: Record<string, any>): string[] {
  const skipped: string[] = [];
  for (const [id, change] of Object.entries(changes)) {
    const base = table[id];
    if (!base) { skipped.push(id); continue; } // not in this simulator version
    if (table === D.Moves) for (const f of DIFF_FIELDS) if (f in change && change[f] !== base[f]) (CHAMPIONS_MOVE_DIFF[id] ??= {})[f] = [base[f], change[f]];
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
  // A Mega only exists in battle: the data forgets this for the Mega-Z forms, which the facility / scout pools would draw.
  if (!sp.battleOnly) D.Pokedex[id] = { ...sp, battleOnly: sp.changesFrom ?? sp.baseSpecies };
  NEW_MEGAS.push(id);
}
for (const [id, it] of Object.entries(D.Items as Record<string, any>)) if (it.megaStone && it.isNonstandard === 'Future') D.Items[id] = { ...it, isNonstandard: null };
/** Abilities and moves switched on here (Legends Z-A / Champions), for the 고유 요소 도감. */
export const CHAMPIONS_NEW = { abilities: [] as string[], moves: [] as string[] };
for (const [id, a] of Object.entries(D.Abilities as Record<string, any>)) if (a.isNonstandard === 'Future') { D.Abilities[id] = { ...a, isNonstandard: null }; CHAMPIONS_NEW.abilities.push(id); }
for (const [id, m] of Object.entries(D.Moves as Record<string, any>)) if (m.isNonstandard === 'Future') { D.Moves[id] = { ...m, isNonstandard: null }; CHAMPIONS_NEW.moves.push(id); }

// Abilities this simulator version lacks (Showdown's data/abilities.ts).
if (!D.Abilities.auraguard) CHAMPIONS_NEW.abilities.push('auraguard');
if (!D.Abilities.specialorder) CHAMPIONS_NEW.abilities.push('specialorder');
D.Abilities.auraguard ??= {
  // 파동의방호 (Lucario-Mega-Z): contact moves do half damage.
  onSourceModifyDamage(this: any, _d: number, _s: any, _t: any, move: any) { if (move.flags['contact']) return this.chainModify(0.5); },
  flags: { breakable: 1 }, name: 'Aura Guard', rating: 3.5, num: 319,
};
D.Abilities.specialorder ??= {
  // 특상 (Tatsugiri-Mega): +1 Sp. Atk on entry.
  onStart(this: any, pokemon: any) { this.boost({ spa: 1 }, pokemon); },
  flags: {}, name: 'Special Order', rating: 4, num: 320,
};
// New Megas whose abilities this simulator version still had as placeholders (Showdown's data/pokedex.ts).
const MEGA_ABILITIES: Record<string, Record<string, string>> = {
  absolmegaz: { 0: 'Sharpness' }, garchompmegaz: { 0: 'Levitate' }, lucariomegaz: { 0: 'Aura Guard' },
  heatranmega: { 0: 'Water Compaction' }, golisopodmega: { 0: 'Tough Claws' }, baxcaliburmega: { 0: 'Thermal Exchange' },
  tatsugiricurlymega: { 0: 'Special Order' }, tatsugiridroopymega: { 0: 'Special Order' }, tatsugiristretchymega: { 0: 'Special Order' },
};
for (const [id, abilities] of Object.entries(MEGA_ABILITIES)) if (D.Pokedex[id]) D.Pokedex[id] = { ...D.Pokedex[id], abilities };

// Every Mega form is a Mega (Showdown now reads the forme name; this version knew only Mega / Mega-X / Mega-Y, so the
// Mega-Z forms could still Dynamax). The constructor assigns isMega, so an accessor on the class keeps the fix.
const SpeciesProto = Object.getPrototypeOf(Dex.species.get('pikachu'));
Object.defineProperty(SpeciesProto, 'isMega', {
  configurable: true,
  get(this: any) { return this._isMega || (this.forme?.includes('Mega') ? true : undefined); },
  set(this: any, v: boolean | undefined) { Object.defineProperty(this, '_isMega', { value: v, writable: true, configurable: true, enumerable: false }); },
});
for (const sp of [...(Dex.species as any).speciesCache?.values?.() ?? []]) if (sp.forme?.includes('Mega')) sp._isMega = true;

const P = Pokemon.prototype as any;
// Rage Fist: the count of hits taken starts again whenever the Pokemon leaves the field (Champions' clearVolatile).
const clearVolatile = P.clearVolatile;
P.clearVolatile = function (this: any, ...args: unknown[]) {
  clearVolatile.apply(this, args);
  this.timesAttacked = 0;
};
// Legends Z-A: Zygarde's Core Enforcer becomes Nihil Light when it Mega Evolves (PP kept), like Zacian's Iron Head.
const formeChange = P.formeChange;
P.formeChange = function (this: any, ...args: unknown[]) {
  const r = formeChange.apply(this, args);
  if (this.species.id === 'zygardemega') {
    const nl = this.battle.dex.moves.get('nihillight');
    // The two lists share slot objects (PP): change each slot once, in place.
    for (const slot of new Set([...this.moveSlots, ...this.baseMoveSlots])) {
      if ((slot as any).id === 'coreenforcer') Object.assign(slot as any, { id: nl.id, move: nl.name });
    }
  }
  return r;
};
