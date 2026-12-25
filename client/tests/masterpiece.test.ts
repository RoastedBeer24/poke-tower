import { describe, it, expect } from 'vitest';
import type { Meta, SaveSlot } from '../src/game/types';
import { forgeOf, ORES } from '../src/game/forge';
import { homeOf, DECOR } from '../src/game/home';
import {
  MASTERS, MASTER_IDS, FINISHES, masterBlock, startMaster, handIn, stillNeeded, abandonMaster, beginForging, forged, settleRest, restLeft,
  finishBlock, finishMaster, masterCur, masterOf, madeOf, bestOf, decorOfMaster, masterRecipe,
} from '../src/game/masterpiece';
import {
  rollGeode, tierOdds, weights, cracksFor, strikeScore, startCrack, finishCrack, settleCrack, quickCrack, veinGeodes, wallGeodes, addGeodes, geodes,
  TIERS, EVO_STONES, RELICS, type Tier,
} from '../src/game/appraise';
import { shapeOf } from '../src/game/forgeGame';
import { mergeSaves } from '../src/game/saveSync';
import { ACHIEVEMENTS } from '../src/game/achievements';
import { boardAt } from '../src/game/forgeBoard';

/** A smith at level `lv` (1-based) with the private smithy at step `home`. */
const smith = (home = 2, xp = 100, tp = 100_000): Meta => {
  const m = { tp, works: { forge: { ore: {}, xp, goods: [], home } } } as unknown as Meta;
  homeOf(m);
  return m;
};
const fill = (m: Meta, c: Partial<Record<string, number>>) => { const f = forgeOf(m); for (const [o, n] of Object.entries(c)) (f.ore as Record<string, number>)[o] = ((f.ore as Record<string, number>)[o] ?? 0) + (n ?? 0); };

describe('걸작 제작', () => {
  it('every masterpiece is forged furniture with a picture, never sold', () => {
    for (const id of MASTER_IDS) {
      const d = DECOR[decorOfMaster(id)];
      expect(d, id).toBeTruthy();
      expect(d!.forged).toBe(true);
      expect(d!.price).toBe(0);
      expect(MASTERS[id].hours).toBeGreaterThanOrEqual(12);
      for (const o of Object.keys(MASTERS[id].needs)) expect(o in ORES, o).toBe(true);
    }
    expect(shapeOf(masterRecipe('blade'))).toBe('blade');
    expect(masterRecipe('crown').master).toBe('crown');
  });
  it('needs the enlarged smithy (the crown the master smithy) and the smith level', () => {
    expect(masterBlock(smith(1), 'blade')).toBeTruthy();
    expect(masterBlock(smith(2, 0), 'blade')).toBeTruthy();           // smith Lv.1
    expect(masterBlock(smith(2), 'blade')).toBeNull();
    expect(masterBlock(smith(2), 'crown')).toBeTruthy();
    expect(masterBlock(smith(3, 200), 'crown')).toBeNull();
  });
  it('runs through its stages: materials, forging, rest, finishing', () => {
    const m = smith(2), t = 1_000_000;
    expect(startMaster(m, 'blade', t)).toBe(true);
    expect(startMaster(m, 'shield', t)).toBe(false);                   // one at a time
    // materials go in a kind at a time, as they are gathered
    fill(m, { bar_iron: 5, coal: 100 });
    expect(handIn(m, 'bar_iron')).toBe(5);
    expect(forgeOf(m).ore.bar_iron).toBe(0);
    expect(forgeOf(m).ore.coal).toBe(100);                             // only the asked kind
    expect(handIn(m)).toBe(30);                                        // coal: what is still needed, no more
    expect(forgeOf(m).ore.coal).toBe(70);
    expect(masterCur(m)!.stage).toBe(0);
    expect(beginForging(m, t)).toBeNull();                            // not yet
    fill(m, { bar_iron: 20, bar_silver: 4, magma: 4 });
    handIn(m);
    expect(stillNeeded(masterCur(m)!)).toEqual({});
    expect(masterCur(m)!.stage).toBe(1);
    expect(forgeOf(m).ore.bar_iron).toBe(13);                          // 25 in, 12 needed
    // the forging is noted at quality 0 before the minigame (a reload can't re-roll it)
    const r = beginForging(m, t)!;
    expect(r.master).toBe('blade');
    expect(masterCur(m)!.stage).toBe(2);
    expect(masterCur(m)!.q).toBe(0);
    expect(forged(m, 80)).toBe(80);                                    // no skills: no bonus
    expect(restLeft(masterCur(m)!, t)).toBe(12 * 3600_000);
    expect(settleRest(m, t + 3600_000)).toBe(false);
    expect(finishBlock(m, 'plain')).toBeTruthy();
    expect(settleRest(m, t + 12 * 3600_000)).toBe(true);
    // finishing: inlay needs gems and TP
    expect(finishBlock(m, 'inlay')).toBe('재료가 모자라요.');
    fill(m, { gem: 3, moon: 1 });
    const tp = m.tp;
    expect(finishMaster(m, 'inlay')).toBe(3);                          // 80 + 10 = 90: 명품
    expect(m.tp).toBe(tp - FINISHES.inlay.tp);
    expect(forgeOf(m).ore.gem).toBe(0);
    expect(masterCur(m)).toBeNull();
    expect(homeOf(m).decor[decorOfMaster('blade')]).toBe(1);
    expect(madeOf(m, 'blade')).toBe(1);
    expect(bestOf(m, 'blade')).toBe(3);
    // achievements read it
    const ach = (id: string) => ACHIEVEMENTS.find(a => a.id === id)!.check(m);
    expect(ach('master-1')).toBe(true);
    expect(ach('master-top')).toBe(true);
    expect(ach('master-all')).toBe(false);
    // and it can be made again
    expect(startMaster(m, 'blade', t + 1)).toBe(true);
  });
  it('giving up before the forging returns the materials, after it nothing', () => {
    const m = smith(2);
    startMaster(m, 'shield');
    fill(m, { bar_iron: 10 });
    handIn(m);
    expect(abandonMaster(m)).toBe(true);
    expect(forgeOf(m).ore.bar_iron).toBe(10);
    startMaster(m, 'shield');
    fill(m, { bar_iron: 6, bar_copper: 8, moon: 2, coal: 30 });
    handIn(m);
    beginForging(m);
    abandonMaster(m);
    expect(forgeOf(m).ore.bar_iron).toBe(0);
    expect(masterCur(m)).toBeNull();
  });
  it('two devices: the further stage wins, a finished project stays finished, counts add up', () => {
    const save = (meta: Meta, at: number): SaveSlot => ({ slot: 0, character: { name: '레드', avatar: 'hero_m' }, meta, updatedAt: at, version: 5 } as SaveSlot);
    const m = smith(2);
    startMaster(m, 'blade', 5);
    fill(m, { bar_iron: 12, bar_silver: 4, magma: 4, coal: 30 });
    handIn(m);
    const base = save(structuredClone(m), 1000);
    // A forged it, B is still at stage 1
    const a = structuredClone(base); a.updatedAt = 2000; beginForging(a.meta, 0); forged(a.meta, 50);
    const b = structuredClone(base); b.updatedAt = 3000; b.meta.tp = (b.meta.tp ?? 0) - 10;
    let r = mergeSaves(base, a, b);
    expect(r.clean).toBe(true);
    expect(r.slot.meta.works!.forge!.master!.cur!.stage).toBe(2);
    expect(r.slot.meta.works!.forge!.master!.cur!.q).toBe(50);
    // A finished it; B (stale, stage 2) merges in: the project is over on both
    const base2 = r.slot;
    const a2 = structuredClone(base2); a2.updatedAt = 4000; settleRest(a2.meta, 1e15); finishMaster(a2.meta, 'plain');
    const b2 = structuredClone(base2); b2.updatedAt = 5000; b2.meta.tp = (b2.meta.tp ?? 0) - 10;
    r = mergeSaves(base2, a2, b2);
    expect(r.clean).toBe(true);
    expect(masterCur(r.slot.meta)).toBeNull();
    expect(madeOf(r.slot.meta, 'blade')).toBe(1);
    masterOf(r.slot.meta);
    expect(r.slot.meta.works!.forge!.master!.cur).toBeUndefined();     // cleaned up on the next touch
  });
});

describe('원석 감정', () => {
  it('better hits shift the odds to the better tiers', () => {
    const lo = tierOdds(0), hi = tierOdds(1);
    expect(lo.dud).toBeGreaterThan(hi.dud);
    for (const t of ['metal', 'gem', 'stone', 'relic'] as Tier[]) expect(hi[t]).toBeGreaterThan(lo[t]);
    expect(Object.values(lo).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(weights(5)).toEqual(weights(1));                            // clamped
    // measured over many seeds
    const count = (t: number) => { const c: Record<string, number> = {}; for (let s = 1; s <= 4000; s++) { const o = rollGeode(s * 7919, t); c[o.tier] = (c[o.tier] ?? 0) + 1; } return c; };
    const c0 = count(0), c1 = count(1);
    expect(c0.dud!).toBeGreaterThan(c1.dud! * 2.5);
    expect((c1.stone ?? 0) + (c1.relic ?? 0)).toBeGreaterThan(((c0.stone ?? 0) + (c0.relic ?? 0)) * 3);
    for (const t of TIERS) expect(c1[t] ?? 0, t).toBeGreaterThan(0);
  });
  it('a result is a pure function of the seed and the hit quality', () => {
    for (let s = 0; s < 50; s++) expect(rollGeode(s, 0.6)).toEqual(rollGeode(s, 0.6));
    for (let s = 0; s < 500; s++) {
      const o = rollGeode(s, 1);
      if (o.item) expect(EVO_STONES).toContain(o.item);
      if (o.treasure) expect(RELICS).toContain(o.treasure);
      for (const [k, n] of o.ore ?? []) { expect(k in ORES).toBe(true); expect(n).toBeGreaterThan(0); }
    }
  });
  it('cracks: three, one seam; the seam at the right power scores best', () => {
    const cs = cracksFor(123, 0);
    expect(cs.length).toBe(3);
    expect(cs.filter(c => c.seam).length).toBe(1);
    expect(cracksFor(123, 0)).toEqual(cs);
    expect(cracksFor(123, 1)).not.toEqual(cs);
    const seam = cs.find(c => c.seam)!, other = cs.find(c => !c.seam)!;
    expect(strikeScore(seam, seam.depth)).toBe(1);
    expect(strikeScore(other, other.depth)).toBeLessThan(1);
    expect(strikeScore(seam, (seam.depth === 3 ? 1 : 3) as 1 | 3)).toBeLessThan(0.5);
    expect(strikeScore(null, 2)).toBeLessThan(0.1);
  });
  it('the stone is taken and seeded when it starts: no re-roll, a reload settles it at quality 0', () => {
    const m = smith(0);
    expect(startCrack(m)).toBeNull();
    addGeodes(m, 3);
    const seed = startCrack(m, 0, 4242)!;
    expect(seed).toBe(4242);
    expect(geodes(m)).toBe(2);
    expect(startCrack(m, 0, 99)).toBe(4242);                           // the open one goes on, no second stone taken
    expect(geodes(m)).toBe(2);
    const expected = rollGeode(4242, 0);
    const o = settleCrack(m)!;
    expect(o).toEqual(expected);
    expect(forgeOf(m).crack).toBeUndefined();
    expect(m.works!.mine!.xp).toBeGreaterThan(0);                      // 채광 experience
    // finishing applies the result
    startCrack(m, 0, 7);
    const r = finishCrack(m, 1)!;
    expect(r.o).toEqual(rollGeode(7, 1));
    if (r.o.item) expect(m.itemBag![r.o.item]).toBeGreaterThan(0);
    if (r.o.treasure) expect(m.works!.dig!.treasure![r.o.treasure]).toBeGreaterThan(0);
    expect(finishCrack(m, 1)).toBeNull();
  });
  it('빠르게 감정 opens many at quality 0', () => {
    const m = smith(0);
    addGeodes(m, 10);
    let i = 0;
    const { list } = quickCrack(m, 6, () => ((i++ * 0.137) % 1));
    expect(list.length).toBe(6);
    expect(geodes(m)).toBe(4);
    expect(quickCrack(m, 50).list.length).toBe(4);
    expect(geodes(m)).toBe(0);
  });
  it('drops: deep rooms and rifts give more, a crumbled vein less', () => {
    const rate = (f: (rnd: () => number) => number) => { let x = 0, s = 1; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let k = 0; k < 20000; k++) x += f(rnd); return x / 20000; };
    const normal = rate(r => veinGeodes('out', false, false, 0, r)), deep = rate(r => veinGeodes('out', true, false, 0, r)), rift = rate(r => veinGeodes('out', true, true, 0, r));
    const crumbled = rate(r => veinGeodes('cracked', false, false, 0, r));
    expect(normal).toBeCloseTo(0.18, 1);
    expect(deep).toBeGreaterThan(normal);
    expect(rift).toBeGreaterThan(deep);
    expect(crumbled).toBeLessThan(normal);
    expect(rate(r => wallGeodes(3, true, false, r))).toBeGreaterThan(rate(r => wallGeodes(0, false, false, r)));
  });
  it('the commission board never asks for 원석 (and its ore pool is unchanged)', () => {
    const t = Date.UTC(2026, 11, 21, 12, 0, 0);
    for (let k = 0; k < 200; k++) for (const o of boardAt(t + k * 600_000)) for (const l of o.lines) expect(l.ore).not.toBe('geode');
  });
});
