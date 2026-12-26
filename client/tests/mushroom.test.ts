// 버섯 재배장 (game/mushroom.ts) and 농장 자동 설비 (game/autoFarm.ts)
import { describe, expect, it, vi, afterEach } from 'vitest';
import type { Meta, Mon } from '../src/game/types';
import { AGEABLE, GOOD_NAME, basketCap, FARM, plotAt, totalMs, cleanView, homeOf, homeView, newHome, setPets, starsOf, tick, type HomeSave } from '../src/game/home';
import { CELL, FLUSHES, HUM_START, MUSHROOM_HOUSES, SHROOMS, SHROOM_IDS, buyMush, growthAt, humidity, keepersOf, logReady, logsIn, mist, mushReady, needMs, pickLog, plantLog, setKeepers, settleMush, sporeLog, keeperOf } from '../src/game/mushroom';
import { CHEST_ROOM, COAL_HOURS, PICKS, UNITS, UNIT_IDS, addCoal, addUnit, lineRuns, setLine, unitN } from '../src/game/autoFarm';
import { setBarn } from '../src/game/barn';
import { BUILDINGS, lotsOf } from '../src/game/homeLots';
import { logText, logsOf } from '../src/game/farmLog';
import { RECIPES, finishCraft, placeBlock } from '../src/game/forge';
import { mergeSaves } from '../src/game/saveSync';
import { toRanch } from '../src/game/storage';
import { checkHomeView } from '../../server/src/home';

const HOUR = 3600_000;
let uid = 0;
const mon = (sp: string, over: Partial<Mon> = {}): Mon => ({ uid: `s${uid++}`, species: sp, ability: 'x', nature: 'hardy', friendship: 70, level: 50, moves: [], ...over } as unknown as Mon);
const T0 = new Date(2031, 5, 3, 9).getTime();
const make = (over: Partial<HomeSave> = {}, mons: Mon[] = []): Meta => ({ tp: 200000, home: { ...newHome(), xp: 90000, petTick: T0, ...over }, storage: { mons } } as unknown as Meta);
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
afterEach(() => vi.useRealTimers());

describe('버섯 재배장', () => {
  it('costs TP and farm level, twice; stands on the farm', () => {
    const m = make({ xp: 0 });
    expect(buyMush(m).ok).toBe(false);
    homeOf(m).xp = 90000;
    expect(buyMush(m).ok).toBe(true);
    expect(logsIn(homeOf(m))).toHaveLength(4);
    expect(buyMush(m).ok).toBe(true); expect(buyMush(m).ok).toBe(false);
    expect(m.tp).toBe(200000 - MUSHROOM_HOUSES[1]!.price - MUSHROOM_HOUSES[2]!.price);
    expect(lotsOf(homeOf(m), 0).mush).toBeTruthy();
    expect(BUILDINGS.mush.gfx).toBe('home_mush');
  });
  it('each kind has its own humidity', () => {
    for (const c of SHROOM_IDS) { const [a, b] = SHROOMS[c].band; expect(growthAt(c, (a + b) / 2)).toBe(1); expect(growthAt(c, a - 5)).toBe(0.5); expect(growthAt(c, a - 30)).toBe(0); }
    expect(growthAt('mushroom', 90)).toBe(0);
  });
  it('dries out, grows by the humidity, and settles the same however often', () => {
    const start = Math.floor(T0 / CELL) * CELL;
    const mk = () => ({ ...newHome(), mush: 1, hum: { w: 60, at: start }, logs: [{ id: 'a', c: 'mushroom' as const, g: 0, n: 0 }, { id: 'b', c: 'balm' as const, g: 0, n: 0 }] });
    const a = mk(), b = mk();
    settleMush(a, T0 + 9 * HOUR);
    for (let i = 1; i <= 540; i += 7) settleMush(b, T0 + i * 60000);
    settleMush(b, T0 + 9 * HOUR);
    expect(b.hum!.at).toBe(a.hum!.at);
    expect(b.hum!.w).toBeCloseTo(a.hum!.w, 1);
    expect(b.logs).toEqual(a.logs);
    expect(a.hum!.w).toBeLessThan(60);
    expect(logReady(a.logs[0]!)).toBe(true);
    expect(a.logs[1]!.g).toBe(0);   // far too dry
  });
  it('seed → four pickings → used up; a spore makes a gold one', () => {
    const m = make({ mush: 1, hum: { w: 50, at: T0 }, seeds: { mushroom: 1 } }), h = homeOf(m);
    expect(plantLog(m, 0, 'bigmushroom', T0)).toMatch(/씨앗이 없어요/);
    expect(plantLog(m, 0, 'mushroom', T0)).toBe('');
    expect(h.seeds.mushroom).toBeUndefined();
    expect(plantLog(m, 0, 'mushroom', T0)).not.toBe('');
    h.goods.shroomspore = 1;
    expect(sporeLog(m, 0, 'shroomspore')).toBe('');
    expect(h.goods.shroomspore).toBeUndefined();
    for (let i = 0; i < FLUSHES; i++) {
      expect(pickLog(m, 0, () => 0.99)).toBeNull();
      h.logs![0]!.g = needMs('mushroom');
      const p = pickLog(m, 0, () => 0.99)!;
      expect(p.star).toBe(i ? 0 : 2); expect(p.n).toBe(i ? 3 : 4); expect(p.over).toBe(i === FLUSHES - 1);
    }
    expect(logsIn(h)[0]).toBeNull();
    expect(h.goods.mushroom).toBe(13); expect(starsOf(h, 'mushroom')).toEqual([0, 4]);
  });
  it('분무 and 환기', () => {
    const m = make({ mush: 1, hum: { w: 95, at: Math.floor(T0 / CELL) * CELL } });
    expect(mist(m, true, T0)).toBe(100); expect(mist(m, false, T0)).toBe(90);
    expect(humidity(newHome())).toBe(HUM_START);
  });
  it('버섯지기: only spore Pokemon, one home each, spores', () => {
    const a = mon('breloom'), b = mon('parasect'), c = mon('charizard'), d = mon('amoonguss'), m = make({ mush: 1 }, [a, b, c, d]);
    expect([a, b, c, d].map(keeperOf)).toEqual(['shroomspore', 'any', null, 'foongspore']);
    setPets(m, [a.uid, c.uid], T0);
    expect(setKeepers(m, [a.uid, b.uid, c.uid], T0)).toBe('');
    expect(keepersOf(m)).toHaveLength(2); expect(homeOf(m).pets).toEqual([c.uid]);
    expect(setKeepers(m, [a.uid, b.uid, d.uid], T0)).toMatch(/2마리/);
    setPets(m, [b.uid], T0); expect(homeOf(m).mushMons).toEqual([a.uid]);
    toRanch(m, a.uid); expect(homeOf(m).mushMons).toEqual([]);
    setKeepers(m, [d.uid], T0); setBarn(m, [], T0);
    const h = homeOf(m); h.logs = [{ id: 'z', c: 'mushroom', g: needMs('mushroom'), n: 0 }];
    expect(mushReady(h)).toBe(1);
    expect(pickLog(m, 0, () => 0)!.spore).toBe('foongspore');
    expect(GOOD_NAME.foongspore).toBe('깜놀버슬의포자');
  });
  it('two devices: the same picking counts once, different ones stay', () => {
    const base = make({ mush: 1, hum: { w: 50, at: T0 }, logs: [{ id: 'a', c: 'mushroom', g: needMs('mushroom'), n: 0 }, { id: 'b', c: 'mushroom', g: needMs('mushroom'), n: 3 }] });
    const save = (m: Meta, at: number) => ({ meta: m, updatedAt: at, character: { name: 'x' } }) as never;
    const a = clone(base), b = clone(base);
    for (const x of [a, b]) { pickLog(x, 0, () => 0.99); pickLog(x, 1, () => 0.99); }
    const r = mergeSaves(save(base, 1), save(a, 2), save(b, 3)) as unknown as { slot: { meta: Meta } };
    const h = homeOf(r.slot.meta);
    expect(h.goods.mushroom).toBe(6);
    expect(h.logs![0]!.n).toBe(1); expect(h.logs![1]).toBeNull();
  });
  it('friends see the building', () => {
    const m = make({ mush: 1 }), v = homeView(m, T0);
    expect(v.mush).toBe(1);
    expect(checkHomeView(clone(v))).not.toBeNull();
    expect(cleanView(clone(v))!.mush).toBe(1);
  });
});

describe('자동 설비', () => {
  const field = (n: number, c = 'leek') => Object.fromEntries(Array.from({ length: n }, (_, i) => [plotAt(16 + (i % 8), 26 + Math.floor(i / 8), FARM), { t: 1, c, u: T0 - HOUR, g: totalMs(c as 'leek'), s: T0 - 9 * HOUR, e: T0 - HOUR }]));
  it('is forged at the private smithy and fitted at once, up to its number', () => {
    const rs = RECIPES.filter(r => r.unit);
    expect(rs.map(r => r.unit).sort()).toEqual([...UNIT_IDS].sort());
    const m = make(); m.works = { forge: { home: 3, xp: 1e6, ore: {} } } as never;
    const r = rs.find(x => x.unit === 'feeder')!;
    expect(placeBlock(m, r, 'town')).not.toBeNull(); expect(placeBlock(m, r, 'home')).toBeNull();
    finishCraft(m, r, 0.5); expect(unitN(homeOf(m), 'feeder')).toBe(1);
    expect(placeBlock(m, r, 'home')).toBe('더 달 수 없음');
    const cap = basketCap(homeOf(m)); addUnit(homeOf(m), 'chest'); expect(basketCap(homeOf(m))).toBe(cap + CHEST_ROOM);
    for (let i = 0; i < 9; i++) addUnit(homeOf(m), 'chest'); expect(unitN(homeOf(m), 'chest')).toBe(UNITS.chest.max);
  });
  it('수확 → 가공 → 창고 while away, on coal, idle hours free', () => {
    const rnd = vi.spyOn(Math, 'random').mockReturnValue(0.5);   // no lucky stars: starred crops are never used by the machines
    const m = make({ level: 1 }), h = homeOf(m);
    const ore = { coal: 10 }; m.works = { forge: { ore } } as never;
    addUnit(h, 'harvester'); addUnit(h, 'feeder');
    expect(lineRuns(h)).toBe(false);
    expect(addCoal(m, 99, T0)).toBe(false); expect(addCoal(m, 4, T0)).toBe(true);
    expect(h.line!.fuel).toBe(4 * COAL_HOURS); expect(ore.coal).toBe(6);
    setLine(m, l => { l.cook = [{ p: 'pickle', g: 'leek' }]; }, T0);
    Object.assign(h.field, field(PICKS + 2));
    h.petTick = T0;
    tick(m, T0 + HOUR);
    const left = Object.values(h.field).filter(p => p.c).length;
    expect(left).toBe(2);
    expect(h.machines!.length).toBeGreaterThan(0);
    tick(m, T0 + 40 * HOUR);
    expect(Object.values(h.field).filter(p => p.c).length).toBe(0);
    expect(h.goods.pickle).toBeGreaterThan(0);
    expect(h.line!.fuel).toBeGreaterThan(0);   // idle hours use no coal
    const texts = logsOf(h).filter(e => e.k === 'line').map(e => logText(e, g => GOOD_NAME[g as 'leek'] ?? g));
    expect(texts.some(t => /자동 수확기가 대파/.test(t))).toBe(true);
    expect(texts.some(t => /대파절임/.test(t))).toBe(true);
    for (const t of texts) expect(t).not.toMatch(/undefined|\(/);
    rnd.mockRestore();
  });
  it('off, no coal, crops to leave, ordinary ones kept', () => {
    const run = (f: (h: HomeSave) => void) => { const m = make(), h = homeOf(m); addUnit(h, 'harvester'); addUnit(h, 'feeder'); h.line!.fuel = 9; h.field = field(3) as never; f(h); h.petTick = T0; tick(m, T0 + HOUR); return h; };
    expect(Object.values(run(() => undefined).field).filter(p => p.c).length).toBe(0);
    expect(Object.values(run(h => { h.line!.off = 1; }).field).filter(p => p.c).length).toBe(3);
    expect(Object.values(run(h => { h.line!.fuel = 0; }).field).filter(p => p.c).length).toBe(3);
    expect(Object.values(run(h => { h.line!.skip = ['leek']; }).field).filter(p => p.c).length).toBe(3);
    const k = run(h => { h.field = {}; h.goods.leek = 20; h.stars = { leek: [5, 0] }; h.line!.keep = 14; h.line!.cook = [{ p: 'pickle', g: 'leek' }]; });
    expect(k.goods.leek).toBe(20);
  });
  it('숙성 연결관 fills and empties the casks, 분무기 keeps the humidity', () => {
    const m = make({ casks: 1, mush: 1, hum: { w: 60, at: Math.floor(T0 / CELL) * CELL } }), h = homeOf(m), g = Object.keys(AGEABLE)[0] as 'jam';
    addUnit(h, 'casker'); addUnit(h, 'mister'); h.line!.fuel = 500; h.line!.age = [g]; h.line!.star = 1; h.line!.hum = 70; h.goods[g] = 50; h.petTick = T0;
    for (let d = 1; d <= 6; d++) tick(m, T0 + d * 24 * HOUR);
    expect(starsOf(h, g)[0]).toBeGreaterThan(0);
    expect(humidity(h)).toBeGreaterThan(60);
    expect(humidity(h)).toBeLessThanOrEqual(70);
  });
});
