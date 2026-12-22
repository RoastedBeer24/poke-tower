import { describe, it, expect } from 'vitest';
import { RECIPES, tuning, repairRecipe, gradeOf } from '../src/game/forge';
import { knobs, newRun, step, act, scoreOf, moveTo, segsOf, beatOff, shapeOf, COLD, SOAK, BEAT_T, CHARGE_RATE, type Run, type Knobs } from '../src/game/forgeGame';

const CHARGE = [0, 0.2, 0.56, 0.9];   // a charge for each power

const DT = 1 / 60;

/** A careful smith: pulls at the middle of the band, aims at the middle of a segment that still bulges, reheats in
 *  time, dips in the band and grinds in the band. */
function playWell(run: Run, k: Knobs, limit = 120) {
  const mid = (k.band[0] + k.band[1]) / 2;
  let wait = 0;
  for (let i = 0; i < limit / DT && run.phase !== 'done'; i++) {
    if (run.phase === 'heat') {
      if (run.temp < mid) act(run, k, 'press'); else act(run, k, 'pull');
    } else if (run.phase === 'forge') {
      if (run.temp < k.band[0] - 0.05) act(run, k, 'reheat');
      else if (--wait <= 0 && beatOff(run) * BEAT_T < 0.02) {
        // on the beat, as hard as the spot still needs
        const segs = segsOf(run), s = segs.findIndex(x => x > 0);
        if (s >= 0) { moveTo(run, (s + 0.5) / segs.length); run.charge = CHARGE[Math.min(3, segs[s]!)]!; act(run, k, 'strike'); wait = 10; }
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
    run.charge = CHARGE[2]!; act(run, k, 'strike');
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
  it('the raised power decides the blow, and too hard a blow thins the spot', () => {
    const r = RECIPES[0]!, k = knobs(r, tuning({}));
    const run = newRun(r, false, () => 0.5);
    run.phase = 'forge'; run.temp = 0.8;
    run.faces = [[3, 1, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0]];
    moveTo(run, 0.5 / 7);
    act(run, k, 'press');
    for (let i = 0; i < 0.6 / CHARGE_RATE / DT; i++) step(run, k, DT);   // raised to about 0.6 = 중
    act(run, k, 'release');
    expect(run.faces[0]![0]).toBe(1);
    moveTo(run, 1.5 / 7); run.charge = CHARGE[3]!; act(run, k, 'strike');  // 강 on a spot that needed 1
    expect(run.faces[0]![1]).toBe(-1);
    expect(run.over).toBe(2);
    run.temp = k.band[0] - 0.15;           // warm metal: one less
    moveTo(run, 0.5 / 7); run.charge = CHARGE[2]!; act(run, k, 'strike');
    expect(run.faces[0]![0]).toBe(0);
  });
  it('blows on the beat build a combo and keep the heat', () => {
    const r = RECIPES[0]!, k = knobs(r, tuning({}));
    const run = newRun(r, false, () => 0.5);
    run.phase = 'forge'; run.temp = 0.8;
    run.faces = [[5, 5, 5, 5, 5, 5, 5], [1, 0, 0, 0, 0, 0, 0]];
    for (let b = 0; b < 3; b++) { run.beat = b * BEAT_T; moveTo(run, 0.5 / 7); act(run, k, 'strike'); }
    expect(run.combo).toBe(3);
    const t = run.temp;
    run.beat = 3 * BEAT_T; act(run, k, 'strike');
    expect(run.temp).toBe(t);               // in rhythm: no cooling from the blow
    run.beat = 3.5 * BEAT_T; act(run, k, 'strike');
    expect(run.combo).toBe(0);
    expect(run.temp).toBeLessThan(t);
    expect(scoreOf(run).rhythm).toBeCloseTo(4 / 5);
  });
  it('the work is laid out by what is made', () => {
    const sword = RECIPES.find(r => r.id === 'sword')!, coin = RECIPES.find(r => r.id === 'goldcoin')!, nails = RECIPES[0]!;
    expect(shapeOf(sword)).toBe('blade'); expect(shapeOf(coin)).toBe('disc'); expect(shapeOf(nails)).toBe('fine');
    let tip = 0, hilt = 0, mid = 0, rim = 0;
    for (let i = 0; i < 40; i++) {
      const a = newRun(sword), b = newRun(coin), c = newRun(nails);
      tip += a.need[0]![5]! + a.need[1]![5]!; hilt += a.need[0]![0]! + a.need[1]![0]!;
      mid += b.need[0]![2]! + b.need[0]![3]!; rim += b.need[0]![0]! + b.need[0]![5]!;
      expect(Math.max(...c.need.flat())).toBeLessThanOrEqual(2);
    }
    expect(tip).toBeGreaterThan(hilt * 1.5);
    expect(mid).toBeGreaterThan(rim * 1.4);
  });
  it('pressing the wheel too hard burns the edge', () => {
    const r = RECIPES[2]!, k = knobs(r, tuning({}));
    const run = newRun(r);
    run.phase = 'grind';
    act(run, k, 'press');
    for (let i = 0; i < 2 / DT && run.phase === 'grind'; i++) step(run, k, DT);
    expect(run.scorch).toBeGreaterThan(0);
  });

});
