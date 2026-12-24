import { describe, expect, it } from 'vitest';
import {
  castPower, drawFish, drawTreasure, fishPool, newReel, reelStep, rollSize, noteCatch, fishPay, FISH, ZONE, BOSSES, BASE_TUNE, bossChances,
  tackleOf, buyBait, buyRod, buyGear, toggleGear, takeBait, gearTune, rodBlock, type Motion, type Trait, type Reel,
} from '../src/game/games/fishing';
import { stormOfDay, weatherOfDay } from '../src/game/home';
import type { Meta } from '../src/game/types';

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
  it('each water has its own Pokemon; night, the rod and a far cast change what bites', () => {
    expect(fishPool({ pool: 'pond' }).some(f => f.id === 'chinchou')).toBe(false);
    expect(fishPool({ pool: 'pond', night: true }).some(f => f.id === 'chinchou')).toBe(true);
    expect(fishPool({ pool: 'lake' }).some(f => f.id === 'tentacool')).toBe(false);
    expect(fishPool({ pool: 'sea' }).some(f => f.id === 'tentacool')).toBe(true);
    expect(fishPool({ pool: 'river' }).some(f => f.id === 'dratini')).toBe(true);
    expect(fishPool({ pool: 'river', rod: 2 }).some(f => f.id === 'dratini')).toBe(false); // 대단한 낚싯대 only
    expect(fishPool({ pool: 'lake', rod: 1 }).every(f => f.rod === 1)).toBe(true);
    expect(fishPool({ pool: 'river', night: true }).some(f => f.id === 'buizel')).toBe(false); // a day one
    const normal = FISH.filter(f => !f.boss);
    expect(normal.length).toBeGreaterThanOrEqual(45);
    for (const p of ['lake', 'river', 'sea'] as const) expect(fishPool({ pool: p }).length).toBeGreaterThanOrEqual(12);
    const seen = new Set(Array.from({ length: 4000 }, () => drawFish({ pool: 'pond' }).id));
    expect(seen.has('magikarp') && seen.has('gyarados')).toBe(true);
    expect([...seen].some(id => id.startsWith('boss_'))).toBe(false); // the pond has no master
    const rare = (p: number, bait?: 'lure') => Array.from({ length: 6000 }, () => drawFish({ pool: 'lake', power: p, bait, lv: 1 })).filter(f => f.tp >= 60).length;
    expect(rare(1)).toBeGreaterThan(rare(0) * 1.4);
    expect(rare(0, 'lure')).toBeGreaterThan(rare(0) * 1.3);
    expect(castPower(0)).toBe(0);
    expect(castPower(800)).toBeCloseTo(1);
    expect(castPower(1200)).toBeCloseTo(0.5);
  });
  it('bosses: a good angler meets them now and then, once a day each; 가이오가 only in a storm with 심해 미끼', () => {
    const ids = (c: Parameters<typeof bossChances>[0]) => bossChances(c).map(b => b.fish.id);
    expect(ids({ pool: 'sea', rod: 1, lv: 20 })).toEqual([]);                       // the old rod: no masters
    expect(ids({ pool: 'sea', rod: 3, lv: 1 })).toEqual([]);                        // a beginner: none
    expect(ids({ pool: 'sea', rod: 2, lv: 20 })).toEqual(['boss_wishiwashi', 'boss_relicanth']);
    expect(ids({ pool: 'sea', rod: 2, lv: 20, night: true })).toContain('boss_lanturn');
    expect(ids({ pool: 'sea', rod: 3, lv: 20, done: ['boss_wishiwashi'] })).not.toContain('boss_wishiwashi');
    expect(ids({ pool: 'sea', rod: 3, lv: 20, storm: true })).not.toContain('boss_kyogre');                 // no bait
    expect(ids({ pool: 'sea', rod: 3, lv: 20, bait: 'superlure', storm: true })).not.toContain('boss_kyogre');
    expect(ids({ pool: 'sea', rod: 3, lv: 20, bait: 'abyss' })).not.toContain('boss_kyogre');              // no storm
    expect(ids({ pool: 'sea', rod: 3, lv: 14, bait: 'abyss', storm: true })).not.toContain('boss_kyogre');  // level 15+
    expect(ids({ pool: 'sea', rod: 2, lv: 20, bait: 'abyss', storm: true })).not.toContain('boss_kyogre');  // 대단한 낚싯대
    expect(ids({ pool: 'sea', rod: 3, lv: 15, bait: 'abyss', storm: true })).toContain('boss_kyogre');
    const k = { pool: 'sea' as const, rod: 3, lv: 20, power: 1 };
    const rate = (bait?: 'superlure') => Array.from({ length: 20000 }, () => drawFish({ ...k, bait })).filter(f => f.boss).length / 20000;
    expect(rate()).toBeGreaterThan(0.05);
    expect(rate()).toBeLessThan(0.2);
    expect(rate('superlure')).toBeGreaterThan(rate() * 1.5);
    for (const b of BOSSES) { expect(b.boss!.title).toBeTruthy(); expect(b.tp).toBeGreaterThanOrEqual(1500); }
  });
  it('boss traits change the fight', () => {
    const run = (trait: Trait | undefined, hold: (s: Reel) => boolean, frames = 60 * 40) => {
      const s = newReel(() => 0.5, BASE_TUNE, trait); const evs = new Set<string>(); let r = null;
      for (let k = 0; k < frames && !r; k++) { r = reelStep(s, hold(s), 5, Math.random, 'mixed', trait); if (s.ev) evs.add(s.ev); }
      return { s, evs, r };
    };
    const good = (s: Reel) => s.zone + s.size / 2 + s.zv * 6 < s.fish;
    const sch = run('school', good); expect(sch.evs.has('school')).toBe(true);
    expect(run('quake', good).evs.has('quake')).toBe(true);
    const g = run('intimidate', good, 300); expect(g.s.size).toBeLessThan(BASE_TUNE.zone * 0.6);
    let hid = 0; const fl = newReel(() => 0.5, BASE_TUNE, 'flash');
    for (let k = 0; k < 600; k++) { reelStep(fl, good(fl), 5, Math.random, 'mixed', 'flash'); if (!fl.shown) hid++; }
    expect(hid).toBeGreaterThan(200);
    expect(newReel(() => 0.99, BASE_TUNE, 'heavy').chest).not.toBeNull();        // 원시어 always has treasure
    expect(newReel(() => 0.99, BASE_TUNE).chest).toBeNull();
    const ky = run('kyogre', good, 60 * 120);
    expect(ky.evs.has('phase2') || ky.r === 'lost').toBe(true);
    // the rain drags the bar down harder than a plain fight
    const a = newReel(() => 0.5, BASE_TUNE), b = newReel(() => 0.5, BASE_TUNE, 'kyogre');
    for (let k = 0; k < 30; k++) { reelStep(a, true, 5, () => 0.99, 'mixed'); reelStep(b, true, 5, () => 0.99, 'mixed', 'kyogre'); }
    expect(b.zone).toBeLessThan(a.zone);
  });
  it('gear: rods, bait and tackle are bought with TP; the reel and tackle widen the bar', () => {
    const meta = { tp: 100000, angler: { xp: 0 } } as unknown as Meta;
    expect(tackleOf(meta).rod).toBe(0);
    expect(buyBait(meta, 'honey', 1)).toBe(false);       // no rod yet
    expect(rodBlock(meta, 1)).toBe('');
    expect(buyRod(meta, 1)).toBe(true);
    expect(buyBait(meta, 'honey', 1)).toBe(true);
    expect(meta.tp).toBe(100000 - 15 - 1000);
    expect(buyRod(meta, 1)).toBe(false);                 // 좋은 낚싯대 needs level 4
    expect(buyGear(meta, 'float')).toBe(false);          // tackle from the good rod
    expect(buyBait(meta, 'abyss', 1)).toBe(false);       // 심해 미끼 for the super rod
    expect(rodBlock(meta, 4)).toBe('광석이 모자란다.');    // TP + ore from the smithy (2026-12)
    (meta as unknown as { works: unknown }).works = { forge: { ore: { iron: 25, copper: 20, coal: 20 }, xp: 0, goods: [] } };
    expect(buyRod(meta, 4)).toBe(true);
    expect((meta as unknown as { works: { forge: { ore: Record<string, number> } } }).works.forge.ore.iron).toBe(0);
    expect(buyGear(meta, 'float')).toBe(true);
    expect(buyGear(meta, 'grip')).toBe(true);
    expect(tackleOf(meta).use).toEqual(['float']);        // one slot
    expect(toggleGear(meta, 'grip')).toBe(false);
    expect(toggleGear(meta, 'float')).toBe(true);
    expect(toggleGear(meta, 'grip')).toBe(true);
    const t = tackleOf(meta);
    t.baitOn = 'honey';
    expect(takeBait(meta)).toBe('honey');
    expect(takeBait(meta)).toBe(null);                     // none left
    const plain = gearTune(BASE_TUNE, 1, 0, []), full = gearTune(BASE_TUNE, 3, 3, ['float', 'grip', 'dowsing'], 'honey');
    expect(full.zone).toBe(plain.zone + 2 + 4.5 + 3); // super rod, the master's reel, a light float
    expect(full.drain).toBeLessThan(plain.drain);
    expect(full.treasure).toBeGreaterThan(plain.treasure);
    expect(full.delay).toBeLessThan(plain.delay);
    // old anglers keep fishing: a record means the old rod
    expect(tackleOf({ fishDex: { magikarp: { n: 1, best: 80 } } } as unknown as Meta).rod).toBe(1);
  });
  it('storm days are some of the rain days, the same everywhere', () => {
    let rain = 0, storm = 0;
    for (let d = 20000; d < 21000; d++) { if (weatherOfDay(d) === 'rain') rain++; if (stormOfDay(d)) { storm++; expect(weatherOfDay(d)).toBe('rain'); } }
    expect(storm).toBeGreaterThan(rain * 0.25);
    expect(storm).toBeLessThan(rain * 0.6);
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
  it('levels give points, skills need prerequisites, the knobs follow the ranks', async () => {
    const f = await import('../src/game/games/fishing');
    const sk = await import('../src/game/skills');
    const meta = { tp: 5000 } as unknown as import('../src/game/types').Meta;
    expect(sk.pointsIn(meta, 'angler')).toBe(0);
    expect(sk.learnSkill(meta, 'angler', 'reel')).toBe(false);
    expect(f.gainFishXp(meta, 50)).toBe(true); // Lv.3 = 2 points
    expect(sk.pointsIn(meta, 'angler')).toBe(2);
    expect(sk.learnSkill(meta, 'angler', 'line')).toBe(false); // needs 릴 숙련
    expect(sk.learnSkill(meta, 'angler', 'reel')).toBe(true);
    expect(sk.learnSkill(meta, 'angler', 'line')).toBe(true);
    expect(sk.learnSkill(meta, 'angler', 'drag')).toBe(false); // out of points
    const t = f.fishTune(sk.ranksOf(meta, 'angler'));
    expect(t.zone).toBe(f.ZONE + 3);
    expect(t.startLine).toBeGreaterThan(f.BASE_TUNE.startLine);
    expect(f.newReel(Math.random, t).size).toBe(t.zone);
    expect(f.fishTune(undefined)).toEqual(f.BASE_TUNE);
    // a looser drag keeps a wild one on the line longer
    const hold = (drain: number) => { const s = f.newReel(() => 0.5, { ...f.BASE_TUNE, drain }); s.fish = 95; let k = 0; while (!f.reelStep(s, false, 5, () => 0.99, 'smooth')) k++; return k; };
    expect(hold(0.7)).toBeGreaterThan(hold(1));
    expect(f.castWith(0.5, f.fishTune({ cast: 2 }))).toBeGreaterThan(0.5);
  });
});

describe('얼음낚시', () => {
  it('the ice hole has its own cold-water Pokemon and 라프라스', async () => {
    const { FISH, fishPool, newReel, reelStep, BOSSES } = await import('../src/game/games/fishing');
    const ice = fishPool({ pool: 'ice', rod: 3, night: false } as never).map(x => x.id);
    for (const id of ['seel', 'spheal', 'shellder', 'walrein']) expect(ice).toContain(id);
    expect(ice).not.toContain('goldeen');
    expect(BOSSES.some(b => b.id === 'boss_lapras' && b.pools.includes('ice'))).toBe(true);
    expect(new Set(FISH.map(x => x.id)).size).toBe(FISH.length);
    // 라프라스: the bar shrinks over time and the song holds it still
    const s = newReel(() => 0.5, undefined, 'freeze');
    let sang = false;
    for (let i = 0; i < 600 && !sang; i++) { reelStep(s, true, 5, () => 0.5, 'smooth', 'freeze'); if (s.ev === 'sing') sang = true; }
    expect(sang).toBe(true);
    const z = s.zone; reelStep(s, true, 5, () => 0.5, 'smooth', 'freeze');
    expect(s.zone).toBe(z);
    expect(s.size).toBeLessThan(s.base);
  });
});
