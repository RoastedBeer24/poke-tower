import { describe, expect, it } from 'vitest';
import { castPower, drawFish, drawTreasure, fishPool, newReel, reelStep, rollSize, noteCatch, fishPay, FISH, ZONE, type Motion } from '../src/game/games/fishing';

/** A player: holds when the bar (looking a little ahead) is below the Pokemon; `skill` = how often it does the right thing. */
const play = (diff: number, motion: Motion, skill: number) => {
  const s = newReel();
  for (let k = 0; k < 60 * 90; k++) {
    const mid = s.zone + ZONE / 2 + s.zv * 6;
    const r = reelStep(s, Math.random() < skill ? mid < s.fish : Math.random() < 0.5, diff, Math.random, motion);
    if (r) return { won: r === 'caught', s, frames: k };
  }
  return { won: false, s, frames: 0 };
};
const rate = (diff: number, motion: Motion, skill: number, n = 300) => {
  let won = 0;
  for (let t = 0; t < n; t++) if (play(diff, motion, skill).won) won++;
  return won / n;
};

describe('낚시터 (Stardew-style)', () => {
  it('night brings its own Pokemon; a far cast brings rarer ones', () => {
    expect(fishPool(false).some(f => f.id === 'chinchou')).toBe(false);
    expect(fishPool(true).some(f => f.id === 'chinchou')).toBe(true);
    const seen = new Set(Array.from({ length: 3000 }, () => drawFish(false).id));
    expect(seen.has('magikarp') && seen.has('gyarados')).toBe(true);
    const rare = (p: number) => Array.from({ length: 6000 }, () => drawFish(false, Math.random, p)).filter(f => f.tp >= 60).length;
    expect(rare(1)).toBeGreaterThan(rare(0) * 1.4);
    expect(castPower(0)).toBe(0);
    expect(castPower(800)).toBeCloseTo(1);
    expect(castPower(1200)).toBeCloseTo(0.5);
  });
  it('a steady hand lands calm Pokemon nearly always and wild ones less often; a sloppy one loses them', () => {
    const easy = rate(1, 'smooth', 0.95), hard = rate(5, 'dart', 0.95), sink = rate(5, 'sinker', 0.95), sloppy = rate(3, 'mixed', 0.12);
    expect(easy).toBeGreaterThan(0.9);
    expect(hard).toBeGreaterThan(0.6); // eased in 2026-12 (darters were all but uncatchable): wild ones take longer instead
    const secs = (d: number, m: Motion) => { const w = Array.from({ length: 80 }, () => play(d, m, 0.95)).filter(x => x.won); return w.reduce((a, x) => a + x.frames, 0) / w.length; };
    expect(secs(5, 'dart')).toBeGreaterThan(secs(1, 'smooth') * 1.1);
    expect(sink).toBeGreaterThan(0.25);
    expect(sloppy).toBeLessThan(0.5);
    // a catch takes a few seconds, not a minute
    const t = Array.from({ length: 60 }, () => play(2, 'mixed', 0.97)).filter(x => x.won).map(x => x.frames / 60);
    const avg = t.reduce((a, b) => a + b, 0) / t.length;
    expect(avg).toBeGreaterThan(3);
    expect(avg).toBeLessThan(20);
    const s = newReel(() => 0.5);
    let r = null;
    for (let k = 0; k < 60 * 60 && !r; k++) r = reelStep(s, false, 3, () => 0.99); // the Pokemon stays up; the bar sinks
    expect(r).toBe('lost');
  });
  it('treasure: shows up some of the time and is caught inside the bar', () => {
    const n = 2000, withChest = Array.from({ length: n }, () => newReel()).filter(s => s.chest).length;
    expect(withChest / n).toBeGreaterThan(0.12);
    expect(withChest / n).toBeLessThan(0.25);
    const s = newReel(() => 0.01); // chest at the bottom, early
    expect(s.chest).not.toBeNull();
    for (let k = 0; k < 60 * 8 && !s.chest!.done; k++) reelStep(s, false, 1, () => 0.99);
    expect(s.chest!.done).toBe(true);
    expect(drawTreasure(() => 0).id).toBe('pearl');
  });
  it('perfect catches, sizes, pay and the record book', () => {
    const { cm, ratio } = rollSize('gyarados');
    expect(cm).toBeGreaterThan(300);
    expect(ratio).toBeGreaterThan(0.6);
    const big = Array.from({ length: 400 }, () => rollSize('magikarp', Math.random, 1).ratio).reduce((a, b) => a + b) / 400;
    expect(big).toBeGreaterThan(1.05);
    const g = FISH.find(f => f.id === 'gyarados')!;
    expect(fishPay(g, 1, true)).toBe(1014);
    expect(Math.abs(fishPay(g, 1, false, true) - 338 * 1.25)).toBeLessThanOrEqual(1);
    const dex = {};
    expect(noteCatch(dex, 'magikarp', 80, false)).toBe(true);
    expect(noteCatch(dex, 'magikarp', 70, false)).toBe(false);
    expect(dex).toEqual({ magikarp: { n: 2, best: 80 } });
  });
});

describe('낚시꾼 등급 · 기술', () => {
  it('levels give points, skills need prerequisites, reset costs TP and gives the points back', async () => {
    const f = await import('../src/game/games/fishing');
    const meta = { tp: 5000 } as unknown as import('../src/game/types').Meta;
    expect(f.fishPoints(f.anglerOf(meta))).toBe(0);
    expect(f.learnFish(meta, 'reel')).toBe(false);
    expect(f.gainFishXp(meta, 50)).toBe(true); // Lv.3 = 2 points
    expect(f.fishPoints(meta.angler!)).toBe(2);
    expect(f.learnFish(meta, 'line')).toBe(false); // needs 릴 숙련
    expect(f.learnFish(meta, 'reel')).toBe(true);
    expect(f.learnFish(meta, 'line')).toBe(true);
    expect(f.learnFish(meta, 'drag')).toBe(false); // out of points
    const t = f.fishTune(meta.angler);
    expect(t.zone).toBe(f.ZONE + 3);
    expect(t.startLine).toBeGreaterThan(f.BASE_TUNE.startLine);
    expect(f.newReel(Math.random, t).size).toBe(t.zone);
    expect(f.resetFishSkills(meta)).toBe(true);
    expect(meta.tp).toBe(5000 - f.FISH_SKILL_RESET_TP);
    expect(f.fishPoints(meta.angler!)).toBe(2);
    expect(f.fishTune(undefined)).toEqual(f.BASE_TUNE);
    // a looser drag keeps a wild one on the line longer
    const hold = (drain: number) => { const s = f.newReel(() => 0.5, { ...f.BASE_TUNE, drain }); s.fish = 95; let k = 0; while (!f.reelStep(s, false, 5, () => 0.99, 'smooth')) k++; return k; };
    expect(hold(0.7)).toBeGreaterThan(hold(1));
    expect(f.castWith(0.5, f.fishTune({ xp: 999, skills: { cast: 2 } }))).toBeGreaterThan(0.5);
  });
});
