import { describe, expect, it } from 'vitest';
import { ORIGINAL_SPECIES, species } from '../src/game/dex';
import { CHARM_FULL, dexCount, dexTotal, noteOwned, shinyCharm, syncDex } from '../src/game/charm';
import { REGION_FORM_IDS } from '../src/game/battle/custom';
import { createMon } from '../src/game/mon';
import { deposit } from '../src/game/storage';
import { emptyMeta } from '../src/ui/save';

describe('도감 비례 이로치 확률', () => {
  it('goes from x1 to x3 (the Shiny Charm) with the filled share, originals only', () => {
    const m = emptyMeta();
    expect(shinyCharm(m)).toBe(1);
    expect(dexTotal()).toBe(1025);
    m.caught = [...REGION_FORM_IDS];
    expect(dexCount(m)).toBe(0);
    const all = [...new Map(ORIGINAL_SPECIES.map(i => [species(i).num, i])).values()];
    m.caught = all.slice(0, 512);
    expect(shinyCharm(m)).toBeCloseTo(1 + 2 * 512 / 1025, 6);
    m.caught = [...ORIGINAL_SPECIES, ...REGION_FORM_IDS];
    expect(shinyCharm(m)).toBe(CHARM_FULL);
  });
  it('counts the box, the ranch and wild catches, never a trial, and unlocks no climb starter', () => {
    const m = emptyMeta(), starters = [...m.starters];
    deposit(m, [createMon('garchomp', { level: 50 })]);
    expect(m.caught).toContain('garchomp');
    m.sightings = { dragonite: { n: 1, d: 1, c: 1 }, absol: { n: 3, d: 1 } };
    (m.storage!.ranch ??= []).push(createMon('luxray', { level: 50 }));
    noteOwned(m, { species: 'snorlax', shiny: false, trialDay: 3 });
    syncDex(m); syncDex(m);
    expect([...m.caught].sort()).toEqual(['dragonite', 'garchomp', 'luxray']);
    expect(m.starters).toEqual(starters);
  });
});
