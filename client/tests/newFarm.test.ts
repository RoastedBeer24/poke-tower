// 새 농장 (game/farm): the engine runs the same in one go or in many steps, workers do the whole round from bare soil to the shipping store, and nothing gets stuck or lost.
import { describe, expect, test } from 'vitest';
import * as K from './newFarmKit';
import { advance } from '../src/game/farm/engine';
import { countAll, countGood, put, runClock, newStore, spoil, freshOf, lotKey } from '../src/game/farm/goods';
import { envOf, farmOf, run, foresee, changed } from '../src/game/farm/farm';
import { surplusOf } from '../src/game/farm/ship';
import { skillsOf, JOB_IDS } from '../src/game/farm/work';

describe('작업 적성', () => {
  test('every one of the 18 types is good at something, and abilities and moves count', () => {
    for (const sp of ['excadrill', 'venusaur', 'blastoise', 'scizor', 'machamp', 'pidgeot', 'snorlax', 'arcanine', 'ampharos', 'lapras', 'golem', 'aggron', 'alakazam', 'clefable', 'weezing', 'houndoom', 'gengar', 'dragonite']) { const s = skillsOf(K.mon(sp)); expect(JOB_IDS.some(j => s[j] > 0), sp).toBe(true); }
    const a = K.mon('snorlax'), b = { ...a, ability: 'drizzle' }; expect(skillsOf(a).water).toBe(0); expect(skillsOf(b).water).toBeGreaterThan(0);
    expect(skillsOf({ ...a, moves: [{ id: 'surf', pp: 1 }] as never }).water).toBe(1);
  });
});
describe('엔진', () => {
  test('one go = many small steps', () => {
    const a = K.farm(['venusaur', 'blastoise', 'scizor', 'machamp', 'excadrill', 'lapras']), b = structuredClone(a), fa = farmOf(a), fb = farmOf(b), to = fa.t + 30 * K.HOUR_MS;
    const ea = { ...envOf(a), purse: 1e9 }, x = advance(fa, to, ea); let tp = 0; for (let t = fb.t + 7 * 60_000 + 13; t < to; t += 7 * 60_000 + 13) tp += advance(fb, t, { ...envOf(b), purse: 1e9 }).tp; tp += advance(fb, to, { ...envOf(b), purse: 1e9 }).tp;
    const same = (f: typeof fa) => JSON.stringify({ c: f.cells, w: f.crew, s: Object.fromEntries(Object.entries(f.farm.lots).map(([k, l]) => [k, l!.reduce((p, q) => p + q[1], 0)])), l: f.log, xp: Math.round(f.xp) });
    expect(same(fb)).toBe(same(fa)); expect(tp).toBe(x.tp); expect(x.picked).toBeGreaterThan(20);
  });
  test('a day of farming: sown, watered, picked, carried in, sold', () => {
    const m = K.farm(['venusaur', 'blastoise', 'scizor', 'machamp', 'excadrill', 'pelipper']), f = farmOf(m), before = m.tp, r = run(m, f.t + 48 * K.HOUR_MS);
    expect(r.picked).toBeGreaterThan(40); expect(f.trips.length).toBeGreaterThan(1); expect(m.tp).toBeGreaterThan(before - 1); expect(f.xp).toBeGreaterThan(30); expect(countAll(f.farm)).toBeGreaterThan(0);
  });
  test('nobody works without a crew, and a line without a crop stays bare', () => {
    const m = K.farm([]), f = farmOf(m); run(m, f.t + 10 * K.HOUR_MS); expect(f.xp).toBe(0);
    const n = K.farm(['venusaur', 'excadrill']), g = farmOf(n); g.cfg.lines = {}; changed(g); run(n, g.t + 10 * K.HOUR_MS); expect(Object.values(g.cells).flat().every(c => !c || c.s === 0)).toBe(true);
  });
  test('a goal stops a line, and its next crop takes over', () => {
    const m = K.farm(['venusaur', 'blastoise', 'scizor', 'machamp', 'excadrill', 'pelipper']), f = farmOf(m); f.cfg.shipAll.m = 'never'; f.cfg.lines.z0 = f.cfg.lines.z0!.map(l => ({ ...l, c: ['leek', 'potato'], goal: { k: 'stock', n: 12 }, at: 'next' })); changed(f); run(m, f.t + 60 * K.HOUR_MS);
    expect(countGood(f.farm, 'leek')).toBeGreaterThanOrEqual(12); expect(countGood(f.farm, 'leek')).toBeLessThan(60); expect(countGood(f.farm, 'potato')).toBeGreaterThan(0);
  });
  test('the farm buys seeds only within its budget', () => {
    const m = K.farm(['venusaur', 'blastoise', 'scizor', 'machamp', 'excadrill', 'pelipper']), f = farmOf(m); f.seeds = {}; f.cfg.budget = 0; const r = foresee(f, envOf(m), 24 * K.HOUR_MS); expect(r.ran.spent).toBe(0); expect(r.ran.picked).toBe(0);
    const c = structuredClone(f.cfg); c.budget = 300; const q = foresee(f, envOf(m), 40 * K.HOUR_MS, c); expect(q.ran.spent).toBeGreaterThan(0); expect(q.ran.spent).toBeLessThanOrEqual(900);
  });
  test('away for a month = seven days of work, and it is quick', () => {
    const m = K.big(), f = farmOf(m), t0 = performance.now(); run(m, f.t + 30 * 24 * K.HOUR_MS); const ms = performance.now() - t0; expect(ms).toBeLessThan(8000); expect(f.crew.every(w => w.k.e > f.t - 60_000)).toBe(true); if (process.env.SHOW) console.log('7 days with 12 workers and every zone:', Math.round(ms), 'ms');
  }, 20_000);
});
describe('창고', () => {
  test('freshness runs out, slower while cooled', () => {
    const s = newStore(), H = K.HOUR_MS; put(s, 'lettuce', 5); runClock(s, 0, 36 * H); expect(freshOf(s, 'lettuce', 0)).toBeCloseTo(0.5, 2); s.cool = 72 * H; runClock(s, 36 * H, 72 * H); expect(freshOf(s, 'lettuce', 0)).toBeCloseTo(0.25, 2); expect(spoil(s)).toEqual([]); runClock(s, 72 * H, 100 * H); expect(spoil(s)).toEqual([['lettuce', 5]]);
  });
  test('출하 규칙: what is kept, and stars alone can be sold', () => {
    const m = K.farm([]), f = farmOf(m); put(f.farm, 'potato', 30); put(f.farm, lotKey('potato', 1), 10); put(f.farm, lotKey('potato', 2), 4);
    expect(surplusOf(f, 'potato', 1, { keep: 20, m: 'over', min: 1, s: [true, true, true, false] })).toEqual([[0, 24]]);
    expect(surplusOf(f, 'potato', 1, { keep: 0, m: 'over', min: 1, s: [false, true, true, true] })).toEqual([[1, 10], [2, 4]]);
    expect(surplusOf(f, 'potato', 1, { keep: 0, m: 'never', min: 1, s: [true, true, true, true] })).toEqual([]);
  });
});
test.runIf(process.env.FARMBAL)('balance', () => {
  for (const [name, m, days] of [['Lv1, 3 workers', K.farm(['venusaur', 'blastoise', 'machamp']), 7], ['Lv1, 6 workers', K.farm(['venusaur', 'blastoise', 'scizor', 'machamp', 'excadrill', 'pelipper']), 7], ['every zone, 12', K.big(), 7]] as const) {
    const f = farmOf(m); for (let d = 0; d < days; d++) { const r = run(m, f.t + 24 * K.HOUR_MS), s = f.days[f.days.length - 2] ?? f.days[0]!; if (d === days - 1 || d === 0) { const w = f.crew.map(c => `${m.storage!.mons.find(x => x.uid === c.u)!.species}:${Object.values(f.days).reduce((a, q) => a + (q.min[c.u] ?? 0), 0) / (d + 1) / 60 | 0}h`); console.log(name, 'day', d + 1, 'tp', r.tp, 'spent', r.spent, 'picked', r.picked, 'wilt', r.wilt, 'xp', Math.round(f.xp), 'store', countAll(f.farm), countAll(f.ship), 'bowl', f.bowl, 'wood', f.wood, f.stone, w.join(' '), JSON.stringify(s.got)); } }
  }
}, 60_000);
