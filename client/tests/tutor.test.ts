import { it, expect } from 'vitest';
import { tutorPrice, tutorTeach, learnableBy } from '../src/game/tutor';
import { createMon } from '../src/game/mon';
import { newRun, DEFAULT_OPTIONS } from '../src/game/run';
import { usefulTMs } from '../src/game/items';

it('move tutor: price by BST and cost, double for moves outside the learnset', () => {
  const small = createMon('charmander', { level: 20 }), big = createMon('dragonite', { level: 50 });
  expect(learnableBy('charmander').has('flamethrower')).toBe(true);
  expect(tutorPrice(small, 'flamethrower')).toBeLessThan(tutorPrice(big, 'flamethrower'));
  expect(tutorPrice(small, 'surf')).toBeGreaterThan(tutorPrice(small, 'flamethrower') * 1.5); // not learnable
  const run = newRun({ ...DEFAULT_OPTIONS }, [small]);
  run.money = 0;
  expect(tutorTeach(run, small, 'surf', 0)).toBe(false);
  run.money = 99999;
  const before = run.money;
  expect(tutorTeach(run, small, 'surf', 0)).toBe(true);
  expect(small.moves.some(m => m.id === 'surf')).toBe(true);
  expect(run.money).toBe(before - tutorPrice(small, 'surf'));
});

it('TMs offered are learnable by someone in the party', () => {
  const tms = usefulTMs(['charmander']);
  const can = learnableBy('charmander');
  expect(tms.every(m => can.has(m))).toBe(true);
});
