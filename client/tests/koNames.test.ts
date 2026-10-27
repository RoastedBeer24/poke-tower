import { describe, expect, it } from 'vitest';
import { Dex } from '@pkmn/sim';
import { koSpecies, koMove, koItem, koAbility } from '../src/game/dex';

// Every name the player can see is Korean: species (with formes), moves (incl. Z / G-Max), items (incl. Z-Crystals),
// abilities. Official names keep some capitals (메가X, 폴리곤Z, DD래리어트, G의힘), so a lowercase letter marks a name
// that was left in English.
const latin = (s: string) => /[a-z]/.test(s);
const usable = (x: { isNonstandard?: string | null }) => !x.isNonstandard || x.isNonstandard === 'Past';

describe('Korean names', () => {
  it('species and formes', () => {
    expect(Dex.species.all().filter(usable).map(s => koSpecies(s.id)).filter(latin)).toEqual([]);
  });
  it('moves, items, abilities', () => {
    expect(Dex.moves.all().filter(m => usable(m) || m.isZ || m.isMax).map(m => koMove(m.id)).filter(latin)).toEqual([]);
    expect(Dex.items.all().filter(usable).map(i => koItem(i.id)).filter(latin)).toEqual([]);
    expect(Dex.abilities.all().filter(a => usable(a) && a.num > 0).map(a => koAbility(a.id)).filter(latin)).toEqual([]);
  });
});
