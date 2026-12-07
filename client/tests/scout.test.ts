import { describe, it, expect, vi, afterEach } from 'vitest';
import type { Meta } from '../src/game/types';
import { candidates, tryOut, sign, signTrial, SCOUT_TP, SCOUT_COUNT } from '../src/game/scout';
import { storageOf } from '../src/game/storage';
import { limited } from '../src/game/facility/rules';
import { today } from '../src/game/tp';

const meta = (tp = 10000) => ({ tp, scoutSalt: 7 } as unknown as Meta);
afterEach(() => vi.useRealTimers());

describe('scout', () => {
  it('six distinct candidates a day, the same on every device, at most one limited', () => {
    const a = candidates(meta(), 100), b = candidates(meta(), 100), c = candidates(meta(), 101);
    expect(a.length).toBe(SCOUT_COUNT);
    expect(a.map(m => m.species)).toEqual(b.map(m => m.species));
    expect(a.map(m => m.uid)).toEqual(b.map(m => m.uid));
    expect(a.map(m => m.species)).not.toEqual(c.map(m => m.species));
    expect(new Set(a.map(m => m.species)).size).toBe(SCOUT_COUNT);
    for (let d = 0; d < 30; d++) expect(candidates(meta(), d).filter(m => limited(m.species)).length).toBeLessThanOrEqual(1);
  });
  it('a free trial lasts the day; signing keeps it for 2,500 TP', () => {
    const mt = meta();
    const [m] = candidates(mt);
    expect(tryOut(mt, m).ok).toBe(true);
    expect(tryOut(mt, m).ok).toBe(false); // once a day
    const box = storageOf(mt).mons;
    expect(box.length).toBe(1);
    expect(box[0].trialDay).toBe(today());
    expect(box[0].spBought).toBe(0);
    expect(mt.tp).toBe(10000);
    expect(signTrial(mt, box[0].uid).ok).toBe(true);
    expect(mt.tp).toBe(10000 - SCOUT_TP);
    expect(storageOf(mt).mons[0].trialDay).toBeUndefined();
  });
  it('trials go back the next day, signed ones stay', () => {
    const mt = meta();
    const [a, b] = candidates(mt);
    tryOut(mt, a);
    expect(sign(mt, b).ok).toBe(true);
    expect(storageOf(mt).mons.length).toBe(2);
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 86400000 * 1.5);
    const left = storageOf(mt).mons;
    expect(left.map(m => m.species)).toEqual([b.species]);
  });
  it('signing needs TP', () => {
    const mt = meta(100);
    expect(sign(mt, candidates(mt)[0]).ok).toBe(false);
    expect(storageOf(mt).mons.length).toBe(0);
  });
});
