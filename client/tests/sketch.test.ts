import { describe, expect, it } from 'vitest';
import { koSpecies } from '../src/game/dex';
import { HOWTO } from '../src/game/games/howto';
import { sameName, sketchPay, sketchPoints, sketchRun, sketchStrokes, SK_EXTRA, SK_ROUNDS, SK_TIME, SK_TOP, SKETCH_POOL } from '../src/game/games/sketch';
describe('루브도의 그림 맞히기', () => {
  it('points fall evenly, a miss costs, nothing after the end; the text says the same', () => {
    expect(sketchPoints(0, 0, 'pick')).toBe(100); expect(sketchPoints(SK_TIME / 2, 0, 'pick')).toBe(60); expect(sketchPoints(SK_TIME, 0, 'pick')).toBe(20);
    expect(sketchPoints(0, 1, 'pick')).toBe(85); expect(sketchPoints(SK_TIME, 4, 'pick')).toBe(5); expect(sketchPoints(0, 0, 'write')).toBe(150); expect(sketchPoints(SK_TIME + SK_EXTRA, 0, 'pick')).toBe(0);
    expect(sketchPay(0)).toBe(0); expect(sketchPay(1000)).toBe(700); expect(sketchPay(SK_TOP)).toBe(1050);
    const t = JSON.stringify(HOWTO.sketch); for (const w of ['24초', '6초', '100점', '20점', '15점', '1.5배', '0.7 TP']) expect(t).toContain(w);
  });
  it('a run: ten different original Pokemon, the answer among six names', () => {
    const r = sketchRun(); expect(new Set(r.map(x => x.mon)).size).toBe(SK_ROUNDS);
    for (const x of r) { expect(new Set(x.choices).size).toBe(6); expect(x.choices).toContain(x.mon); }
    expect(SKETCH_POOL.length).toBeGreaterThan(1000); expect(SKETCH_POOL.some(s => /pomona|alola|mega/.test(s) && s !== 'meganium' && s !== 'yanmega')).toBe(false);
    expect(new Set(SKETCH_POOL.map(koSpecies)).size).toBe(SKETCH_POOL.length);
  });
  it('the strokes come in order and the last layer covers the whole sheet', () => {
    const s = sketchStrokes(); for (let i = 1; i < s.length; i++) expect(s[i]!.at).toBeGreaterThanOrEqual(s[i - 1]!.at); expect(s[s.length - 1]!.at).toBeCloseTo(1);
  });
  it('names', () => { expect(sameName(' 마임 맨 ', '마임맨')).toBe(true); expect(sameName('', '')).toBe(false); expect(sameName('피카츄', '라이츄')).toBe(false); });
});
