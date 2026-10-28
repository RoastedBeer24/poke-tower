import { it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';

const cfg = () => {
  const rng = new Rng(3);
  return {
    player: [createMon('tinkaton', { level: 50, rng, moves: ['gigatonhammer', 'playrough'] })],
    enemy: [createMon('blissey', { level: 100, rng, moves: ['softboiled'] })],
    gimmicks: { mega: false, z: false, dmax: true, tera: false }, seed: 5, kind: 'trainer' as const,
  };
};
const mon = (s: BattleSession) => s.battle.p1.active[0];

it('a Dynamaxed Pokemon may use a "not twice in a row" move every turn (as its Max Move)', () => {
  const s = new BattleSession(cfg());
  s.submit('p1', [{ kind: 'move', slot: 0 }]);
  s.submit('p2', [{ kind: 'move', slot: 0 }]);
  expect(mon(s).moveSlots[0].disabled).toBeTruthy();
  // The menu greys the base move but not its Max Move (BattleView reads maxMoves[i].disabled when Dynamaxing).
  const req = s.battle.p1.activeRequest as { active: { maxMoves?: { maxMoves: { disabled?: boolean }[] } }[] };
  expect(req.active[0].maxMoves?.maxMoves[0].disabled).toBeFalsy();
  s.submit('p1', [{ kind: 'move', slot: 0, gimmick: 'dynamax' }]);
  s.submit('p2', [{ kind: 'move', slot: 0 }]);
  expect(mon(s).volatiles['dynamax']).toBeTruthy();
  expect(s.battle.log.join('\n')).toContain('Max Steelspike');
  expect(mon(s).moveSlots[0].disabled).toBeFalsy();
  s.submit('p1', [{ kind: 'move', slot: 0 }]);
  s.submit('p2', [{ kind: 'move', slot: 0 }]);
  expect(s.battle.log.join('\n').split('Max Steelspike').length).toBe(3);
  expect(mon(s).moveSlots[0].disabled).toBeFalsy();
});

it('a battle saved mid-Dynamax resumes still Dynamaxed', () => {
  const a = new BattleSession(cfg());
  a.submit('p1', [{ kind: 'move', slot: 1, gimmick: 'dynamax' }]);
  a.submit('p2', [{ kind: 'move', slot: 0 }]);
  const b = new BattleSession(cfg(), JSON.parse(JSON.stringify(a.snapshot())));
  expect(mon(b).volatiles['dynamax']).toBeTruthy();
  const req = b.battle.p1.activeRequest as { active?: { maxMoves?: unknown; canDynamax?: boolean }[] } | null;
  expect(req?.active?.[0].maxMoves).toBeTruthy();
  expect(req?.active?.[0].canDynamax).toBeFalsy();
});
