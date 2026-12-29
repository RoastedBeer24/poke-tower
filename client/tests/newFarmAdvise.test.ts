// 새 농장: 지시 (orders.ts), 기본 상담 (advise.ts), 프리셋 · 되돌리기, 품종 (breed.ts).
import { describe, expect, test } from 'vitest';
import * as K from './newFarmKit';
import { AIMS, advise, diagnose, outcome, type Aim } from '../src/game/farm/advise';
import { applyCfg, cleanOrder, doOrder, orderText, remember, savePreset, undo, usePreset, type Order } from '../src/game/farm/orders';
import { envOf, farmOf, run } from '../src/game/farm/farm';
import { startPrism, traitText, TRAITS, PRISM_SEEDS } from '../src/game/farm/breed';
import { countKey, put } from '../src/game/farm/goods';
import { TREES, cantLearn } from '../src/game/skills';
import { skillsOf } from '../src/game/farm/work';

const TEAM = ['venusaur', 'blastoise', 'scizor', 'machamp', 'excadrill', 'pelipper'];
describe('지시', () => {
  test('what this farm lacks is refused, what is silly is trimmed', () => {
    const m = K.farm(TEAM), bad = (o: unknown) => 'why' in cleanOrder(m, o as Order);
    expect(bad({ k: 'line', z: 'z5', l: [0], set: { c: ['leek'] } })).toBe(true); expect(bad({ k: 'line', z: 'z0', l: [0], set: { c: ['nothing'] } })).toBe(true); expect(bad({ k: 'craft', n: 0, set: { p: 'jam' } })).toBe(true);
    expect(bad({ k: 'buy', c: 'liechiberry', n: 3 })).toBe(true); expect(bad({ k: 'what' })).toBe(true); expect(bad({ k: 'assign', u: ['x'] })).toBe(true); expect(bad({ k: 'rule', rule: { if: { k: 'stock', g: 'zzz' }, do: { k: 'rest' } } })).toBe(true);
    const r = cleanOrder(m, { k: 'line', z: 'z0', l: [3, 3, 9, 1], set: { c: ['leek', 'leek', 'bad' as never], pri: 7 as never, goal: { k: 'stock', n: -4 } } }); expect(r).toEqual({ ok: { k: 'line', z: 'z0', l: [1, 3], set: { c: ['leek'], pri: 2, goal: { k: 'stock', n: 1 } } } });
    expect(doOrder(m, { k: 'build', b: 'kitchen' }).ok).toBe(false);
  });
  test('every order reads as Korean', () => {
    const m = K.farm(TEAM), u = farmOf(m).crew[0]!.u;
    const list: Order[] = [{ k: 'line', z: 'z0', l: [0, 1], set: { c: ['leek', 'potato'], m: 'turn', goal: { k: 'stock', n: 50 }, f: 'dear' } }, { k: 'ship', g: 'leek', rule: { keep: 0, m: 'over', min: 1, s: [false, true, true, false] } }, { k: 'budget', tp: 3000 }, { k: 'stockup', c: 'leek', at: 5, to: 30 }, { k: 'crew', u, cfg: { order: ['sow', 'water'], z: ['z0'], shift: 'night' } }, { k: 'assign', u: [u] },
      { k: 'rule', rule: { id: 'a', on: true, if: { k: 'stock', g: 'leek', op: '<', n: 20 }, do: { k: 'line', z: 'z0', l: [0], c: 'leek' } } }, { k: 'rule', rule: { id: 'b', on: true, if: { k: 'season', s: 'summer' }, do: { k: 'boost', j: 'water' } } }, { k: 'plan', d: 99999, z: 'z0', l: [0, 1, 2, 3], set: { c: ['wheat'] } }, { k: 'food', g: ['leek'] }, { k: 'buy', c: 'leek', n: 5 }, { k: 'now', z: 'z0', l: 2, what: 'clear' }, { k: 'cellar', g: 'jam', s: 1, n: 3 }, { k: 'pelipper' }, { k: 'build', b: 'dorm' }, { k: 'zone' }];
    for (const o of list) { const t = orderText(m, o); expect(t, o.k).toMatch(/[가-힣]/); expect(t).not.toMatch(/undefined|NaN|null|[a-z]{3}/); if (process.env.SHOW) console.log(t); }
  });
  test('조건 규칙 bends a line while it holds, and lets go', () => {
    const m = K.farm(TEAM), f = farmOf(m); f.cfg.lines.z0 = f.cfg.lines.z0!.map(l => ({ ...l, c: ['potato'] })); doOrder(m, { k: 'rule', rule: { id: 'r', on: true, if: { k: 'stock', g: 'leek', op: '<', n: 8 }, do: { k: 'line', z: 'z0', l: [0, 1], c: 'leek' } } }); expect(f.on).toEqual(['r']);
    f.cfg.shipAll.m = 'never'; run(m, f.t + 60 * K.HOUR_MS); expect(countKey(f.farm, 'leek')).toBeGreaterThanOrEqual(7); expect(f.on).toEqual([]);
  });
  test('프리셋 and 되돌리기', () => {
    const m = K.farm(TEAM), f = farmOf(m), a = JSON.stringify(f.cfg); savePreset(f, '봄', 1); remember(f); doOrder(m, { k: 'budget', tp: 99 }); expect(f.cfg.budget).toBe(99); undo(f); expect(JSON.stringify(f.cfg)).toBe(a);
    doOrder(m, { k: 'budget', tp: 7 }); usePreset(m, f.presets[0]!.id); expect(f.cfg.budget).toBe(5000);
  });
});
describe('상담', () => {
  test('a new farm hears what is wrong with it', () => {
    const m = K.farm([]); expect(diagnose(m)[0]!.id).toBe('nobody'); const n = K.farm(TEAM); farmOf(n).cfg.lines = {}; farmOf(n).cfg.budget = 0; const t = diagnose(n); expect(t.some(x => x.id === 'bare' && x.bad === 2)).toBe(true);
    for (const x of [...diagnose(n), ...diagnose(K.farm(TEAM.slice(0, 2)))]) expect(x.text).not.toMatch(/undefined|NaN/);
  });
  test('each aim offers something it reached itself, and at least as good as now', async () => {
    const m = K.farm(TEAM); for (const aim of Object.keys(AIMS) as Aim[]) { const t0 = performance.now(), a = await advise(m, aim); expect(a.orders.length).toBeGreaterThan(0); for (const o of a.orders) expect('ok' in cleanOrder(m, o)).toBe(true); if (process.env.SHOW) console.log(aim, Math.round(performance.now() - t0), 'ms', JSON.stringify(a.now), JSON.stringify(a.then), a.why, a.orders.map(o => orderText(m, o))); if (aim === 'tp') expect(a.then.net).toBeGreaterThanOrEqual(a.now.net * 0.9); if (aim === 'xp') expect(a.then.xp).toBeGreaterThan(a.now.xp * 0.8); }
    const f = farmOf(m), before = JSON.stringify(f); await advise(m, 'tp'); expect(JSON.stringify(f)).toBe(before);
  }, 30_000);
  test.runIf(process.env.SHOW)('on a big farm', async () => { const m = K.big(); for (const aim of ['tp', 'xp'] as Aim[]) { const t0 = performance.now(), a = await advise(m, aim); console.log(aim, Math.round(performance.now() - t0), 'ms', JSON.stringify(a.now), JSON.stringify(a.then), a.why, a.orders.map(o => orderText(m, o))); } }, 60_000);
  test('settings tried on a copy leave the farm alone', () => { const m = K.farm(TEAM), f = farmOf(m), b = JSON.stringify(f), c = applyCfg(f.cfg, { k: 'budget', tp: 1 }); outcome(f, envOf(m), c); expect(JSON.stringify(f)).toBe(b); });
});
describe('품종 개량', () => {
  test('generation after generation the effects add up, by small steps', () => {
    const m = K.farm([...TEAM.slice(0, 4), 'gengar', 'weezing']), f = farmOf(m); f.build.compost = { lv: 2, x: 30, y: 20 }; f.cfg.shipAll.m = 'never'; let parent: string | undefined; f.cfg.budget = 0; f.cfg.lines = {};
    for (let g = 1; g <= 4; g++) { put(f.farm, 'leek+3', 1); if (parent) f.done[`pv:${parent}`] = 1; expect(startPrism(f, 'leek', parent)).toBe(''); run(m, f.t + 40 * K.HOUR_MS); expect(f.breed, `generation ${g}`).toBeNull(); const v = f.vars[f.vars.length - 1]!; expect(v.gen).toBe(g); expect(f.seeds[`v:${v.id}`]).toBeGreaterThanOrEqual(PRISM_SEEDS); for (const k in v.fx) expect(v.fx[k as 'speed']!).toBeLessThanOrEqual(TRAITS[k as 'speed'].hi * 1.2 * g + 0.1); parent = v.id; }
    expect(traitText(f.vars[3]!)).toMatch(/\+\d/); expect(Object.keys(f.vars[3]!.fx).length).toBeGreaterThan(0);
  });
  test('a variety is sown, comes back as its own seed and keeps its effects', () => {
    const m = K.farm(TEAM), f = farmOf(m); f.vars.push({ id: 'x1', c: 'leek', name: '대파 1세대', gen: 1, fx: { speed: 5 }, at: 0 }); f.seeds['v:x1'] = 6; f.cfg.budget = 0; f.cfg.lines.z0 = f.cfg.lines.z0!.map((l, i) => ({ ...l, c: i ? [] : ['v:x1'], no: 'rest' })); run(m, f.t + 50 * K.HOUR_MS); const grown = (f.cells.z0 ?? []).filter(c => c.v === 'x1').length; expect(grown + (f.seeds['v:x1'] ?? 0)).toBe(6); expect(f.days.some(d => (d.got.leek ?? 0) > 0)).toBe(true);
  });
});
test('농사 기술: 29 points against 62 ranks, two great skills at most', () => {
  const all = TREES.farm.flatMap(b => b.skills); expect(all.reduce((a, s) => a + s.max, 0)).toBeGreaterThan(55); expect(all.filter(s => s.top).length).toBe(4); expect(new Set(all.map(s => s.id)).size).toBe(all.length);
  const m = K.big(); m.skills = { v: 2, farm: { grandfarm: 1, chief: 1 } }; expect(cantLearn(m, 'farm', all.find(s => s.id === 'plant')!)).toContain('2개까지'); expect(skillsOf(K.mon('ditto')).carry).toBeGreaterThan(0);
});
