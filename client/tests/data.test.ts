import { describe, it, expect } from 'vitest';
import { REGIONS } from '../src/game/regions';
import { species, koSpecies, ALL_SPECIES, levelMoves } from '../src/game/dex';
import { BIOME_POOLS } from '../src/game/biomes';
import { STARTERS } from '../src/game/starters';

describe('game data', () => {
  it('every region has 8 leaders, 4 elite four and valid species', () => {
    const bad: string[] = [];
    for (const r of Object.values(REGIONS)) {
      expect(r.leaders).toHaveLength(8);
      expect(r.elite4).toHaveLength(4);
      for (const b of [...r.leaders, ...r.elite4, r.champion, ...r.npcs]) {
        for (const id of b.team) if (!species(id).exists) bad.push(`${r.id}/${b.name}/${id}`);
      }
    }
    expect(bad).toEqual([]);
  });
  it('korean names exist for all species', () => {
    const missing = ALL_SPECIES.filter(id => /^[A-Za-z]/.test(koSpecies(id)));
    expect(missing).toEqual([]);
  });
  it('biome pools and starters are valid with level-up moves', () => {
    for (const pools of Object.values(BIOME_POOLS)) for (const ids of Object.values(pools)) for (const id of ids) expect(species(id).exists, id).toBe(true);
    for (const id of STARTERS) expect(levelMoves(id).length, id).toBeGreaterThan(3);
  });
});
