import { describe, expect, it } from 'vitest';
import { drawFish, fishPool, newReel, reelStep, rollSize, noteCatch, fishPay, FISH, ZONE } from '../src/game/games/fishing';

describe('낚시터', () => {
  it('night brings its own Pokemon', () => {
    expect(fishPool(false).some(f => f.id === 'chinchou')).toBe(false);
    expect(fishPool(true).some(f => f.id === 'chinchou')).toBe(true);
    const seen = new Set(Array.from({ length: 3000 }, () => drawFish(false).id));
    expect(seen.has('magikarp') && seen.has('gyarados')).toBe(true);
  });
  it('a steady hand lands calm fish nearly always and wild ones less often; letting go loses them', () => {
    const rate = (diff: number, skill: number) => {
      let won = 0;
      for (let t = 0; t < 300; t++) {
        const s = newReel();
        for (let k = 0; k < 60 * 60; k++) {
          const mid = s.zone + ZONE / 2 + s.zv * 4;
          const r = reelStep(s, Math.random() < skill ? mid < s.fish : Math.random() < 0.5, diff);
          if (r) { if (r === 'caught') won++; break; }
        }
      }
      return won / 300;
    };
    const easy = rate(1, 0.95), hard = rate(5, 0.95), sloppy = rate(3, 0.3);
    expect(easy).toBeGreaterThan(0.9);
    expect(hard).toBeGreaterThan(0.25);
    expect(hard).toBeLessThan(easy);
    expect(sloppy).toBeLessThan(0.5);
    const s = newReel();
    let r = null;
    for (let k = 0; k < 60 * 60 && !r; k++) r = reelStep(s, false, 3, () => 0.99); // the fish stays mid-way; the zone sinks
    expect(r).toBe('lost');
  });
  it('sizes, pay and the record book', () => {
    const { cm, ratio } = rollSize('gyarados');
    expect(cm).toBeGreaterThan(300);
    expect(ratio).toBeGreaterThan(0.6);
    expect(fishPay(FISH.find(f => f.id === 'gyarados')!, 1, true)).toBe(1014);
    const dex = {};
    expect(noteCatch(dex, 'magikarp', 80, false)).toBe(true);
    expect(noteCatch(dex, 'magikarp', 70, false)).toBe(false);
    expect(dex).toEqual({ magikarp: { n: 2, best: 80 } });
  });
});
