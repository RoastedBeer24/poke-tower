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
    if (stage < 5) expect(isLegendary(makeWild(rng, 'sea', stage, 5, DEFAULT_OPTIONS, region).species)).toBe(false);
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
