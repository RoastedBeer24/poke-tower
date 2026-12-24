import { describe, it, expect } from 'vitest';
import { catchChance, CATCH_TURNS, FLEE_RATE, type CatchClass, type BallId } from '../src/game/catch';
import { WILD, wildPool, wildWeight, type WildPlace } from '../src/game/townLife';
import { roamAt, ROAMERS, ROAM_SEG } from '../src/game/roam';

// 2026-12 check: rare ones stay rare, and each class is catchable at a sensible rate per encounter.
const MIX: Record<string, [string, number][]> = {
  casual: [['miss', .15], ['hit', .45], ['nice', .25], ['great', .12], ['excellent', .03]],
  good: [['miss', .05], ['hit', .25], ['nice', .3], ['great', .3], ['excellent', .1]],
};
function perEncounter(cls: CatchClass, ball: BallId, mix: [string, number][]) {
  let here = 1, caught = 0;
  for (let t = 0; t < CATCH_TURNS[cls]; t++) {
    let pc = 0, pf = 0;
    for (const [q, w] of mix) { if (q === 'miss') continue; const c = catchChance(cls, ball, q as never, false); pc += w * c; pf += w * (1 - c) * FLEE_RATE[cls]; }
    caught += here * pc; here *= 1 - pc - pf;
  }
  return caught;
}

describe('catch rates per encounter', () => {
  it('common is easy, rare is a coin flip, legend is hard but possible', () => {
    const c = perEncounter('common', 'poke', MIX.casual), r = perEncounter('rare', 'poke', MIX.casual), l = perEncounter('legend', 'poke', MIX.casual);
    expect(c).toBeGreaterThan(0.75); expect(c).toBeLessThan(0.95);
    expect(r).toBeGreaterThan(0.35); expect(r).toBeLessThan(0.65);
    expect(l).toBeGreaterThan(0.08); expect(l).toBeLessThan(0.2);
    const lu = perEncounter('legend', 'ultra', MIX.good);
    expect(lu).toBeGreaterThan(0.2); expect(lu).toBeLessThan(0.4);
    expect(perEncounter('rare', 'ultra', MIX.good)).toBeLessThan(0.9);
  });
});

describe('wild spawn shares', () => {
  const places = [...new Set(WILD.flatMap(w => w.where))] as WildPlace[];
  it('legends are well under 1% of visitors and rare ones at most ~40% (few commons at some hours)', () => {
    for (const p of places) for (const slot of ['late', 'dawn', 'morning', 'day', 'evening', 'night'] as const) for (const m of [1, 4, 7, 10]) for (const wx of ['clear', 'rain'] as const) {
      const pool = wildPool(p, slot, wx, m).filter(x => !x.fullMoon);
      if (!pool.length) continue;
      const tot = pool.reduce((a, d) => a + wildWeight(d), 0);
      const leg = pool.filter(d => d.legend).reduce((a, d) => a + wildWeight(d), 0);
      const rare = pool.filter(d => d.rare && !d.legend).reduce((a, d) => a + wildWeight(d), 0);
      expect(leg / tot, `${p} ${slot} ${m} ${wx}`).toBeLessThan(0.01);
      expect(rare / tot, `${p} ${slot} ${m} ${wx}`).toBeLessThan(0.4);
    }
  });
  it('a type sandwich never draws legends more often', () => {
    const d = WILD.find(w => w.legend && w.sp === 'entei')!;
    expect(wildWeight(d, 'Fire')).toBe(wildWeight(d));
  });
  it('a roamer shows itself at about a third of its stops', () => {
    let shown = 0, n = 0;
    for (const r of ROAMERS) for (let s = 0; s < 2000; s++) {
      n++;
      // any minute of the stop it shows in counts
      for (let k = 0; k < 15; k++) if (roamAt(r, s * ROAM_SEG + k * 60_000, 7).showing) { shown++; break; }
    }
    expect(shown / n).toBeGreaterThan(0.22); expect(shown / n).toBeLessThan(0.38);
  });
});
