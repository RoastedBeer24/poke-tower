// 상성 스피드 퀴즈 (game/games/typespeed.ts): rounds (four types, the best among them, one trap where there is one, the 16
// abilities), runs (20 different Pokemon, spread answers, daily determinism), scoring, accuracy, grades, pay, reloads.
import { describe, expect, it } from 'vitest';
import {
  answer, dailySeed, isRight, makeRound, makeRun, multText, newRun, pickMult, resumeRun, round2, scoreText, speedMult, trapsOf, TS_ABILITIES,
  TS_ROUNDS, tsAccuracy, tsGrade, tsPay, tsScore, TYPESPEED_HOWTO, type TsState,
} from '../src/game/games/typespeed';
import { origAbilities, PEDIA_POOL } from '../src/game/games/pokepedia';
import { Rng } from '../src/game/rng';
import { species, TYPES } from '../src/game/dex';

describe('typespeed rules', () => {
  it('16 abilities', () => {
    expect(TS_ABILITIES.length).toBe(16);
    expect(TS_ABILITIES).not.toContain('wonderguard');
  });
  it('multipliers with abilities, rounded to two decimals', () => {
    expect(speedMult('Grass', 'quagsire')).toBe(4);
    expect(speedMult('Ground', 'gengar')).toBe(2);
    expect(speedMult('Ground', 'bronzong', 'levitate')).toBe(0);
    expect(speedMult('Fire', 'toxicroak', 'dryskin')).toBe(1.25);
    expect(speedMult('Fire', 'parasect', 'dryskin')).toBe(5);
    expect(speedMult('Fire', 'scizor')).toBe(4);
    expect(round2(0.125)).toBe(0.13);
    expect(multText(0.125)).toBe('×0.13');
  });
  it('traps: a weakness the ability or the other type takes away', () => {
    expect(trapsOf('quagsire')).toContain('Electric');
    expect(trapsOf('bronzong', 'levitate')).toContain('Ground');
    expect(trapsOf('quagsire')).not.toContain('Grass');
  });
  it('a round: four different types, the best of all 18 among them, at most one trap', () => {
    const r = new Rng(7);
    for (let i = 0; i < 600; i++) {
      const mon = r.pick(PEDIA_POOL);
      const round = makeRound(r, mon, {}, 99)!;
      expect(new Set(round.options).size).toBe(4);
      const all = Math.max(...TYPES.map(t => speedMult(t, mon, round.ability)));
      expect(round.best).toBe(all);
      expect(Math.max(...round.mults)).toBe(all);
      round.options.forEach((t, k) => expect(round.mults[k]).toBe(speedMult(t, mon, round.ability)));
      const traps = trapsOf(mon, round.ability);
      const inOpts = round.options.filter(t => traps.includes(t)).length;
      if (round.best >= 2) expect(inOpts).toBe(traps.length ? 1 : 0);
      const abil = origAbilities(mon).filter(a => TS_ABILITIES.includes(a));
      if (abil.length) expect(abil).toContain(round.ability); else expect(round.ability).toBeUndefined();
    }
  });
  it('a run: 20 different Pokemon, answers spread, daily = the same run', () => {
    const run = makeRun(dailySeed(20000));
    expect(run.length).toBe(TS_ROUNDS);
    expect(new Set(run.map(r => r.mon)).size).toBe(TS_ROUNDS);
    expect(JSON.stringify(makeRun(dailySeed(20000)))).toBe(JSON.stringify(run));
    expect(JSON.stringify(makeRun(dailySeed(20001)))).not.toBe(JSON.stringify(run));
    for (let s = 1; s < 30; s++) {
      const counts: Record<string, number> = {};
      for (const r of makeRun(s)) { const t = r.options.find((_, i) => r.mults[i] === r.best)!; counts[t] = (counts[t] ?? 0) + 1; }
      expect(Math.max(...Object.values(counts))).toBeLessThanOrEqual(3);
    }
  });
  it('making a run is fast', () => {
    const t = performance.now();
    for (let s = 0; s < 20; s++) makeRun(s);
    expect((performance.now() - t) / 20).toBeLessThan(200);
  });
});

describe('typespeed scoring', () => {
  const fixed = (picks: (number | null)[]): TsState => {
    const s = newRun('free', 1, 99);
    return { ...s, picks, done: picks.length >= TS_ROUNDS };
  };
  const bestPick = (s: TsState, i: number) => s.rounds[i]!.mults.indexOf(s.rounds[i]!.best);
  it('all best = 100% 마스터볼, score = product of the bests', () => {
    const s0 = newRun('free', 1, 99);
    const s = fixed(s0.rounds.map((_, i) => bestPick(s0, i)));
    expect(tsAccuracy(s)).toBe(1);
    expect(tsGrade(tsAccuracy(s))).toBe('masterball');
    expect(tsScore(s)).toBeCloseTo(s.rounds.reduce((p, r) => p * r.best, 1));
    expect(tsPay(s)).toBe(800);
    expect(tsPay({ ...s, mode: 'daily' })).toBe(1200);
    s.rounds.forEach((r, i) => expect(isRight(r, s.picks[i]!)).toBe(true));
  });
  it('no input and x0 count x0.25 in the score and 0 in the accuracy', () => {
    const s0 = newRun('free', 1, 99);
    const picks: (number | null)[] = s0.rounds.map((_, i) => bestPick(s0, i));
    picks[0] = null;
    const s = fixed(picks);
    expect(pickMult(s.rounds[0]!, null)).toBe(0.25);
    expect(tsAccuracy(s)).toBeCloseTo(0.95);
    expect(tsGrade(tsAccuracy(s))).toBe('beastball');
    expect(tsScore(s)).toBeCloseTo(s.rounds.slice(1).reduce((p, r) => p * r.best, 0.25));
  });
  it('grade bounds belong to the better ball; an idle run pays nothing', () => {
    expect(tsGrade(0.9)).toBe('beastball');
    expect(tsGrade(0.8999)).toBe('ultraball');
    expect(tsGrade(0.8)).toBe('ultraball');
    expect(tsGrade(0.7)).toBe('greatball');
    expect(tsGrade(0.69)).toBe('pokeball');
    expect(tsPay(fixed(Array(TS_ROUNDS).fill(null)))).toBe(0);
  });
  it('the site\'s example: 18 x2 rounds, one no input on x4, one x1 on x2 → 65,536 and 92.5%', () => {
    // built by hand: rounds with known multipliers
    const r2 = { mon: 'pikachu', options: ['Ground', 'Water', 'Fire', 'Grass'], mults: [2, 1, 1, 0.5], best: 2 };
    const r4 = { mon: 'quagsire', options: ['Electric', 'Normal', 'Grass', 'Fire'], mults: [0, 1, 4, 0.5], best: 4 };
    const rounds = [...Array(18).fill(r2), r4, { ...r2, options: ['Water', 'Ground', 'Bug', 'Psychic'], mults: [1, 0, 0.25, 2] }];
    const s: TsState = { mode: 'free', seed: 0, rounds, picks: [...Array(18).fill(0), null, 0], shown: 19, done: true };
    expect(tsScore(s)).toBe(65536);
    expect(scoreText(tsScore(s))).toBe('65,536');
    expect(tsAccuracy(s)).toBeCloseTo(0.925);
    expect(tsGrade(tsAccuracy(s))).toBe('beastball');
  });
  it('score text: whole numbers with commas, small ones to 4 significant digits without an exponent', () => {
    expect(scoreText(2097152)).toBe('2,097,152');
    expect(scoreText(0.25)).toBe('0.25');
    expect(scoreText(0.0001234567)).toBe('0.0001235');
    expect(scoreText(0.25 ** 20)).not.toMatch(/e/);
  });
  it('answers advance; a reload after a Pokemon appeared makes that round no input', () => {
    let s = newRun('daily', 20000);
    expect(s.rounds).toEqual(makeRun(dailySeed(20000)));
    s = answer(s, 1);
    s = { ...s, shown: 1 };
    s = resumeRun(s);
    expect(s.picks).toEqual([1, null]);
    expect(resumeRun(s)).toBe(s);
    for (let i = 2; i < TS_ROUNDS; i++) s = answer(s, 0);
    expect(s.done).toBe(true);
    expect(answer(s, 2)).toBe(s);
  });
  it('the explanation has text', () => {
    expect(TYPESPEED_HOWTO.length).toBeGreaterThan(2);
    expect(species('quagsire').types).toEqual(['Water', 'Ground']);
  });
});
