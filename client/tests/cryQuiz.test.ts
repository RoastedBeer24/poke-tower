import { expect, it } from 'vitest';
import { cryChoices, cryLevel } from '../src/game/games/cryQuiz';
import { ORIGINAL_SPECIES, species } from '../src/game/dex';

it('울음소리 퀴즈: closer choices the longer the streak, never its own family', () => {
  expect([0, 4, 5, 9, 10, 50].map(s => cryLevel(s).n)).toEqual([4, 4, 4, 4, 6, 6]);
  for (let i = 0; i < 150; i++) {
    const mon = ORIGINAL_SPECIES[(i * 37) % ORIGINAL_SPECIES.length]!;
    for (const st of [0, 7, 12]) {
      const c = cryChoices(mon, st);
      expect(new Set(c).size).toBe(cryLevel(st).n); expect(c).toContain(mon);
      expect(c.filter(x => x !== mon && species(x).prevo && species(species(x).prevo!).id === mon)).toEqual([]);
    }
  }
  const p = cryChoices('pikachu', 8).filter(x => x !== 'pikachu');
  for (const x of p) expect(species(x).types).toContain('Electric');
});
