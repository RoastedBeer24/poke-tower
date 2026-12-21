import { describe, it, expect } from 'vitest';
import { RECIPES, tuning, repairRecipe, gradeOf } from '../src/game/forge';
import { knobs, newRun, step, act, scoreOf, COLD, SOAK, type Run, type Knobs } from '../src/game/forgeGame';

const DT = 1 / 60;

/** A careful smith: pulls at the middle of the band, strikes only over work, reheats in time, dips in the band, grinds in the band. */
function playWell(run: Run, k: Knobs, limit = 120) {
  const mid = (k.band[0] + k.band[1]) / 2;
  for (let i = 0; i < limit / DT && run.phase !== 'done'; i++) {
    if (run.phase === 'heat') {
      if (run.temp < mid) act(run, k, 'press'); else act(run, k, 'pull');
    } else if (run.phase === 'forge') {
      if (run.temp < k.band[0] - 0.05) act(run, k, 'reheat');
      else {
        const n = run.segs.length, x = run.marker * n, s = Math.min(n - 1, Math.floor(x)), frac = x - s;
        if (run.segs[s]! > 0 && frac > 0.3 && frac < 0.7) act(run, k, 'strike');
      }
    } else if (run.phase === 'quench') {
      const mq = (k.quenchBand[0] + k.quenchBand[1]) / 2;
      if (!run.dipped && run.temp <= mq) act(run, k, 'press');
      if (run.dipped && !run.press) act(run, k, 'press');
    } else if (run.phase === 'grind') {
      act(run, k, run.pressure < (k.grindBand[0] + k.grindBand[1]) / 2 ? 'press' : 'release');
    }
    step(run, k, DT);
  }
  return run;
}

describe('forge minigame rules', () => {
  it('careful play makes a fine piece for every recipe', () => {
    for (const r of RECIPES) {
      const k = knobs(r, tuning({}));
      const run = playWell(newRun(r, false, () => 0.5), k);
      expect(run.phase, r.id).toBe('done');
      const s = scoreOf(run);
      expect(s.q, r.id).toBeGreaterThanOrEqual(65);
      expect(run.cracks).toBe(0);
    }
  });
  it('striking cold metal cracks it', () => {
    const r = RECIPES[0]!, k = knobs(r, tuning({}));
    const run = newRun(r, false, () => 0);
    act(run, k, 'pull');                     // straight out of a cold fire
    expect(run.phase).toBe('forge');
    expect(run.temp).toBeLessThan(COLD);
    act(run, k, 'strike');
    expect(run.cracks).toBe(1);
    expect(scoreOf(run).heat).toBeLessThan(0.7);
  });
  it('white-hot metal burns', () => {
    const r = RECIPES[0]!, k = knobs(r, tuning({}));
    const run = newRun(r);
    act(run, k, 'press');
    for (let i = 0; i < 6 / DT; i++) step(run, k, DT);
    expect(run.burn).toBeGreaterThan(0);
    act(run, k, 'pull');
    expect(run.pulls[0]).toBeLessThan(1);
  });
  it('a quench left too long goes in cold and scores low', () => {
    const r = RECIPES[0]!, k = knobs(r, tuning({}));
    const run = newRun(r);
    run.phase = 'quench'; run.temp = 0.7;
    for (let i = 0; i < 20 / DT && !run.dipped; i++) step(run, k, DT);
    expect(run.dipped).toBe(true);
    expect(run.dipQ).toBeLessThan(0.7);
    act(run, k, 'press');
    for (let i = 0; i < (SOAK + 0.2) / DT && run.phase === 'quench'; i++) step(run, k, DT);
    expect(run.phase).toBe('grind');
  });
  it('a repair skips the quench', () => {
    const r = repairRecipe(RECIPES[RECIPES.length - 1]!);
    const k = knobs(r, tuning({}));
    const run = newRun(r, true, () => 0.5);
    expect(run.segs.length).toBe(4);
    let sawQuench = false;
    for (let i = 0; i < 120 / DT && run.phase !== 'done'; i++) { playWell(run, k, DT * 0.99); if (run.phase === 'quench') sawQuench = true; }
    expect(sawQuench).toBe(false);
    expect(run.phase).toBe('done');
    expect(gradeOf(scoreOf(run).q)).toBeGreaterThanOrEqual(2);
  });
  it('skills widen the bands', () => {
    const r = RECIPES[0]!;
    const plain = knobs(r, tuning({}));
    const skilled = knobs(r, tuning({ bellows: 2, steady: 2, eye: 1, quench: 1, whet: 1 }));
    expect(skilled.band[1] - skilled.band[0]).toBeGreaterThan(plain.band[1] - plain.band[0]);
    expect(skilled.markerSpeed).toBeLessThan(plain.markerSpeed);
    expect(skilled.hitTol).toBeGreaterThan(plain.hitTol);
    expect(skilled.airCool).toBeLessThan(plain.airCool);
    expect(skilled.grindBand[1] - skilled.grindBand[0]).toBeGreaterThan(plain.grindBand[1] - plain.grindBand[0]);
  });
});
