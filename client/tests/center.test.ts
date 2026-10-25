import { it, expect } from 'vitest';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { centerLevelUp, centerTeachEgg, centerEggMoves, CENTER_LEVELS } from '../src/game/center';

it('center bonus: +2 levels or one egg move', () => {
  const rng = new Rng(1);
  const m = createMon('charmander', { level: 10, rng });
  const g = centerLevelUp(m);
  expect(m.level).toBe(10 + CENTER_LEVELS);
  expect(g.some(e => e.kind === 'level')).toBe(true);
  const egg = centerEggMoves(m);
  expect(egg.length).toBeGreaterThan(0);
  while (m.moves.length < 4) m.moves.push({ id: ['tackle', 'growl', 'leer', 'scratch'].find(x => !m.moves.some(y => y.id === x))!, pp: 10 });
  expect(centerTeachEgg(m, egg[0])).toBe(false); // needs a slot to forget
  expect(centerTeachEgg(m, egg[0], 0)).toBe(true);
  expect(m.moves[0].id).toBe(egg[0]);
  expect(centerTeachEgg(m, 'hyperbeam', 1)).toBe(false); // not an egg move
});
