import { it, expect } from 'vitest';
import { makeTrainer, makeWild } from '../src/game/trainers';
import { DEFAULT_OPTIONS } from '../src/game/run';
import { isLegendary, species } from '../src/game/dex';
import { Rng } from '../src/game/rng';
import { REGION_IDS } from '../src/game/regions';

it('ordinary trainers never use legendaries and early wilds are not legendary', () => {
  const rng = new Rng(5);
  for (const region of REGION_IDS) for (let stage = 1; stage <= 8; stage++) for (let i = 0; i < 20; i++) {
    const t = makeTrainer(rng, 'plains', stage, 10, DEFAULT_OPTIONS, region, rng.chance(0.3));
    for (const m of t.team) expect(isLegendary(m.species) || species(m.species).tags.includes('Ultra Beast'), `${t.title} ${m.species}`).toBe(false);
    const w = makeWild(rng, 'sea', stage, 5, DEFAULT_OPTIONS, region).species;
    if (isLegendary(w)) expect(species(w).tags.includes('Sub-Legendary'), w).toBe(true);
  }
});

it('trainer classes mostly use their own types', () => {
  const rng = new Rng(9);
  let bug = 0, total = 0;
  for (let i = 0; i < 400; i++) {
    const t = makeTrainer(rng, 'plains', 3, 10, DEFAULT_OPTIONS, 'kanto', false);
    if (t.title !== '곤충채집 소년') continue;
    for (const m of t.team) { total++; if (species(m.species).types.includes('Bug')) bug++; }
  }
  expect(bug / total).toBeGreaterThan(0.6);
});

it('sub-legendaries appear in the wild about 1% of the time, at any stage', () => {
  const rng = new Rng(17);
  let n = 0;
  for (let i = 0; i < 6000; i++) if (species(makeWild(rng, 'plains', 1, 3, DEFAULT_OPTIONS, 'kanto').species).tags.includes('Sub-Legendary')) n++;
  expect(n / 6000).toBeGreaterThan(0.005);
  expect(n / 6000).toBeLessThan(0.02);
});
