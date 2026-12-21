import { describe, it, expect } from 'vitest';
import { RECIPES, tuning, repairRecipe, gradeOf } from '../src/game/forge';
import { knobs, newRun, step, act, scoreOf, moveTo, segsOf, sectionAt, angleOff, COLD, SOAK, type Run, type Knobs } from '../src/game/forgeGame';

const DT = 1 / 60;

/** A careful smith: pulls at the middle of the band, aims at the middle of a segment that still bulges, reheats in
 *  time, dips in the band, holds the angle on the wheel and moves on before a spot overheats. */
function playWell(run: Run, k: Knobs, limit = 120) {
  const mid = (k.band[0] + k.band[1]) / 2;
  let wait = 0;
  for (let i = 0; i < limit / DT && run.phase !== 'done'; i++) {
    if (run.phase === 'heat') {
      if (run.temp < mid) act(run, k, 'press'); else act(run, k, 'pull');
    } else if (run.phase === 'forge') {
      if (run.temp < k.band[0] - 0.05) act(run, k, 'reheat');
      else if (--wait <= 0) {
        const segs = segsOf(run), s = segs.findIndex(x => x > 0);
        if (s >= 0) { moveTo(run, (s + 0.5) / segs.length); act(run, k, 'strike'); wait = 15; }
      }
    } else if (run.phase === 'quench') {
      const mq = (k.quenchBand[0] + k.quenchBand[1]) / 2;
      if (!run.dipped && run.temp <= mq) act(run, k, 'press');
      if (run.dipped && !run.press) act(run, k, 'press');
    } else if (run.phase === 'grind') {
      const am = (k.grindBand[0] + k.grindBand[1]) / 2;
      run.tilt = Math.abs(am - run.angle) < 0.02 ? 0 : Math.sign(am - run.angle);
      const cur = sectionAt(run);
      if (!run.press || run.edge[cur]! >= 1 || run.edgeHeat[cur]! > 0.85) {
        act(run, k, 'release');
        let best = -1;
        run.edge.forEach((e, j) => { if (e < 1 && run.edgeHeat[j]! < 0.4 && (best < 0 || e < run.edge[best]!)) best = j; });
        if (best >= 0) { moveTo(run, (best + 0.5) / run.edge.length); act(run, k, 'press'); }
      }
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
    expect(segsOf(run).length).toBe(4);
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
    expect(skilled.scatter).toBeLessThan(plain.scatter);
    expect(skilled.seam).toBeLessThan(plain.seam);
    expect(skilled.airCool).toBeLessThan(plain.airCool);
    expect(skilled.grindBand[1] - skilled.grindBand[0]).toBeGreaterThan(plain.grindBand[1] - plain.grindBand[0]);
  });
  it('a blow on a seam splits, and a finished face turns over', () => {
    const r = RECIPES[0]!, k = knobs(r, tuning({}));
    const run = newRun(r, false, () => 0.5);
    run.phase = 'forge'; run.temp = 0.8;
    run.faces = [[2, 2, 0, 0, 0], [1, 0, 0, 0, 0]];
    moveTo(run, 0.2);                       // the seam between segments 0 and 1
    run.rnd = () => 0.5;                    // no scatter
    act(run, k, 'strike');
    expect(run.seams).toBe(1);
    expect(run.faces[0]).toEqual([1, 1, 0, 0, 0]);
    moveTo(run, 0.1); act(run, k, 'strike');
    moveTo(run, 0.3); act(run, k, 'strike');
    expect(run.face).toBe(1);               // turned over by itself
    moveTo(run, 0.5); act(run, k, 'strike'); // a finished spot: thinned
    expect(run.over).toBe(1);
    moveTo(run, 0.1); act(run, k, 'strike');
    expect(run.phase).toBe('quench');
  });
  it('grinding one spot too long burns it; a wrong angle rolls the edge', () => {
    const r = RECIPES[2]!, k = knobs(r, tuning({}));
    const run = newRun(r);
    run.phase = 'grind';
    run.angle = (k.grindBand[0] + k.grindBand[1]) / 2;
    act(run, k, 'press');
    for (let i = 0; i < 2 / DT; i++) { run.angle = (k.grindBand[0] + k.grindBand[1]) / 2; step(run, k, DT); }
    expect(run.scorch).toBeGreaterThan(0);
    run.angle = k.grindBand[1] + 0.3;
    expect(angleOff(run, k)).toBeGreaterThan(0.16);
    step(run, k, 0.5);
    expect(run.rolled).toBeGreaterThan(0);
  });
});
