import { it, expect } from 'vitest';
import { tmCost, useOn } from '../src/game/bag';
import { createMon } from '../src/game/mon';
import { newRun, DEFAULT_OPTIONS } from '../src/game/run';

it('TMs outside the learnset cost money; special Pokemon cannot learn them', () => {
  const c = createMon('charmander', { level: 20 });
  expect(tmCost(c, 'flamethrower')).toBe(0);
  const surf = tmCost(c, 'surf')!;
  expect(surf).toBeGreaterThan(0);
  expect(tmCost(createMon('charizard', { level: 50 }), 'surf')).toBe(surf); // unevolved: priced by the final form
  expect(tmCost(createMon('dragonite', { level: 50 }), 'spore')).toBeNull(); // 600-BST line
  expect(tmCost(createMon('dratini', { level: 10 }), 'spore')).toBeNull();
  expect(tmCost(createMon('articuno', { level: 50 }), 'flamethrower')).toBeNull(); // sub-legendary
  const run = newRun({ ...DEFAULT_OPTIONS }, [c]);
  run.bag = { 'tm:surf': 1 };
  run.money = surf - 1;
  expect(useOn(run, 'tm:surf', c).ok).toBe(false);
  run.money = surf + 50;
  expect(useOn(run, 'tm:surf', c).ok).toBe(true);
  expect(run.money).toBe(50);
  expect(run.bag['tm:surf'] ?? 0).toBe(0);
});
