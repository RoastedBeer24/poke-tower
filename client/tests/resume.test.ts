import { it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { toSet } from '../src/game/augments/defs';

const G = { mega: false, z: false, dmax: false, tera: true };
function cfg() {
  const rng = new Rng(7);
  return {
    player: [createMon('garchomp', { level: 50, rng, moves: ['earthquake', 'dragonclaw'] }), createMon('rotomwash', { level: 50, rng, moves: ['hydropump'] })],
    enemy: [createMon('snorlax', { level: 50, rng, moves: ['bodyslam'] }), createMon('gengar', { level: 50, rng, moves: ['shadowball'] })],
    gimmicks: G, seed: 11, kind: 'trainer' as const,
    augments: { p1: [toSet(['s19:2']), toSet(['s19:2'])], p2: [toSet(['e10:3']), toSet(['e10:3'])] },
  };
}
it('a battle saved after a turn resumes and plays on identically', () => {
  const play = (s: BattleSession, turns: number) => {
    for (let t = 0; t < turns && !s.ended; t++) {
      if (s.request('p1')?.forceSwitch) s.submit('p1', [{ kind: 'switch', to: 1 }]); else s.submit('p1', [{ kind: 'move', slot: 0 }]);
      if (s.request('p2')?.forceSwitch) s.submit('p2', [{ kind: 'switch', to: 1 }]); else s.submit('p2', [{ kind: 'move', slot: 0 }]);
    }
  };
  const a = new BattleSession(cfg());
  play(a, 1);
  const saved = JSON.parse(JSON.stringify(a.snapshot()));
  const at = a.battle.log.length;
  const b = new BattleSession(cfg(), saved);
  expect(b.battle.turn).toBe(a.battle.turn);
  play(a, 6);
  play(b, 6);
  // "|t:|" lines are wall-clock timestamps: under load the two plays can fall in different seconds.
  const plain = (l: string[]) => l.filter(x => !x.startsWith('|t:|')).join('\n');
  expect(plain(b.battle.log)).toBe(plain(a.battle.log.slice(at)));
  expect(b.battle.p1.sideConditions.stealthrock).toBeTruthy();
});
it('snapshot stays small', () => {
  const s = new BattleSession(cfg());
  for (let t = 0; t < 3 && !s.ended; t++) { s.submit('p1', [{ kind: 'move', slot: 1 }]); s.submit('p2', [{ kind: 'move', slot: 0 }]); }
  expect(JSON.stringify(s.snapshot()).length).toBeLessThan(120_000);
  console.log('snapshot bytes', JSON.stringify(s.snapshot()).length);
});
