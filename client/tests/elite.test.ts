import { it, expect } from 'vitest';
import { makeTrainer, worstWeakness, TRAIT_KO } from '../src/game/trainers';
import { Rng } from '../src/game/rng';
import { species } from '../src/game/dex';

const opts = { gimmicks: { mega: false, z: false, dmax: false, tera: true }, ascension: 0 } as never;

it('elite trainers: many themes, mixed teams without one shared weakness', () => {
  const traits = new Set<string>();
  let bad = 0, total = 0;
  for (let i = 0; i < 300; i++) {
    const t = makeTrainer(new Rng(i), 'grass', 3 + (i % 8), 10, opts, 'kanto', true);
    traits.add(t.trait!);
    expect(t.title).toContain(TRAIT_KO[t.trait!]);
    if (t.team.length < 3) continue;
    total++;
    const [, n] = worstWeakness(t.team);
    if (n > Math.ceil(t.team.length / 2)) bad++;
    const bases = t.team.map(m => species(m.species).baseSpecies);
    expect(new Set(bases).size).toBe(bases.length);
  }
  expect(traits.size).toBeGreaterThanOrEqual(15);
  expect(bad / total).toBeLessThan(0.05);
  console.log('themes', traits.size, 'over-weak teams', bad, '/', total);
});
