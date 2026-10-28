import { it, expect } from 'vitest';
import { newRun, DEFAULT_OPTIONS, afterBattle, battlePay } from '../src/game/run';
import * as A from '../src/game/augments/run';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';

// The victory summary shows what the win pays before the climb pays it: the same exp and prize, the run untouched.
it('battlePay tells the exp and prize afterBattle then pays, without paying them', () => {
  const rng = new Rng(7);
  const run = newRun({ ...DEFAULT_OPTIONS, augments: true }, [createMon('pikachu', { level: 12, rng }), createMon('eevee', { level: 10, rng })], 'solo', 7);
  A.initAugments(run, [A.SOLO]);
  run.aug!.owned[A.SOLO] = ['p26:2']; // 도박사: a coin flip on the prize (a roll that must come out the same)
  const team = [createMon('rattata', { level: 9, rng }), createMon('pidgey', { level: 10, rng })];
  const content = { kind: 'trainer' as const, trainer: { name: 'a', title: 'b', sprite: 'c', team, money: 900, skill: 1 } };
  const outcome = { won: true, defeated: team.map(m => ({ species: m.species, level: m.level })), participants: [run.party[0].uid] };
  const before = structuredClone(run);
  const pay = battlePay(run, content, outcome);
  expect(run).toEqual(before);
  const exp0 = run.party[0].exp;
  const res = afterBattle(run, content, outcome);
  expect(pay.money).toBe(res.money);
  expect(pay.money).toBeGreaterThan(0);
  expect(pay.exp).toBe(run.party[0].exp - exp0);
  expect(pay.exp).toBeGreaterThan(0);
});

it('a Pokemon down at the end gets no exp in the co-op guest’s copy', () => {
  const rng = new Rng(8);
  const run = newRun({ ...DEFAULT_OPTIONS }, [createMon('pikachu', { level: 12, rng })], 'solo', 8);
  const team = [createMon('rattata', { level: 9, rng })];
  const content = { kind: 'trainer' as const, trainer: { name: 'a', title: 'b', sprite: 'c', team, money: 900, skill: 1 } };
  const outcome = { won: true, defeated: [{ species: 'rattata', level: 9 }], participants: [run.party[0].uid] };
  expect(battlePay(run, content, outcome).exp).toBeGreaterThan(0);
  expect(battlePay(run, content, outcome, [run.party[0].uid]).exp).toBe(0);
});
