import { it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';

it('doubles: ally-target moves reach the partner', () => {
  const rng = new Rng(4);
  const s = new BattleSession({
    doubles: true,
    player: [createMon('togekiss', { level: 50, rng, moves: ['helpinghand', 'pollenpuff'] }), createMon('garchomp', { level: 50, rng, moves: ['dragonclaw'] })],
    enemy: [createMon('snorlax', { level: 50, rng, moves: ['splash'] }), createMon('snorlax', { level: 50, rng, moves: ['splash'] })],
    gimmicks: { mega: false, z: false, dmax: false, tera: false }, seed: 2, kind: 'trainer',
  });
  expect(s.submit('p1', [{ kind: 'move', slot: 0, target: -2 }, { kind: 'move', slot: 0, target: 1 }])).toBeNull();
  s.submit('p2', [{ kind: 'move', slot: 0 }, { kind: 'move', slot: 0 }]);
  expect(s.battle.log.some(l => l.includes('|move|p1a: m0|Helping Hand|p1b: m1'))).toBe(true);
});
