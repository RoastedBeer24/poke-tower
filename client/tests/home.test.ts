import { describe, expect, it } from 'vitest';
import {
  newHome as rawHome, type HomeSave, plant, water, settle, plotState, harvest, CROPS, totalMs, ship, homeOf, buyLand, till, LANDS, plotXY, plotAt, sprinkled, petsWater, applyHelp, plotGfx,
  farmLevel, PRICE, CROP_IDS, upgradeHouse, HOUSE_LEVELS, dayOf, seasonOfDay, seasonAt, weatherOfDay, weatherAt, inSeason, SEASONS, RECIPES,
  PRODUCT_IDS, startBatch, collectBatches, machineSlots, tick, timeLeft, SEASON_SPEED, DECOR, DECOR_IDS, moveDecor, placeDecor,
  placeSprinklerAt, untill, fertilize, giveItem, bagCount, bagTake, haveGood, oldPlotId, BAG_SIZES, bagOf, bagMove, toShed, fromShed, ensureTools, buyBag, decorFree, migrateHome, setPets, homeView, cleanView,
  starOdds, starsOf, GREEN, FARM, greenPlot, STORES, buyStore, basketCap, basketFull, buyFert, mutationAt, toBag, berryToSeed, MUTATIONS, MUTATE_CHANCE, buyGreenhouse, buyHive, hiveHoney, inGreen, shippedKinds, SHIPDEX_GIFTS, HIVES, GREENHOUSE, helpersOf, GOOD_IDS, goodIcon, compost, shipValue, goodWorth, COMPOST, FERTS, normalizeHome,
} from '../src/game/home';

/** Old plot index k (the first 6x6 field, then the rest) → its tile id on the coordinate farm. */
const P = (k: number) => oldPlotId(k);
/** Till the old first field (the hoe's work), for tests about growing. */
const tillOld = (h: HomeSave) => { for (let k = 0; k < 36; k++) h.field[P(k)] = { t: 1 }; return h; };
const newHome = () => tillOld(rawHome());
const seeds = (h: HomeSave, c: string, n = 1) => giveItem(h, `seed:${c}` as never, n);
import { toRanch } from '../src/game/storage';
import { checkHomeView } from '../../server/src/home';
import { CAFE_FARM_BONUS, FARM_CROPS, MENU, dishOf } from '../src/game/games/cafe';
import { carryTotal } from '../src/game/tp';
import type { Meta } from '../src/game/types';

const H = 3600_000, D = 86400_000;
const meta = (tp = 0) => ({ tp, home: newHome() } as unknown as Meta);
/** Noon of the first dry day (no rain) from a local date on, in a month where `out` crops are out of season. */
function dryNoon(y: number, m: number, d = 1): number {
  let t = new Date(y, m - 1, d, 12).getTime();
  while (weatherAt(t) === 'rain' || weatherAt(t + D) === 'rain') t += D;
  return t;
}

describe('마이 하우스 farm', () => {
  it('grows only while watered, one stage per watering', () => {
    const h = newHome(); const t0 = dryNoon(2031, 6) - 8 * H; // June: leek is out of season
    expect(plant(h, P(0), 'leek', t0)).toBe(true);
    expect(plotState(h, P(0), t0)).toBe('thirsty');
    settle(h, P(0), t0 + 5 * H); expect(h.field[P(0)]!.g).toBe(0); // never watered: waits
    water(h, P(0), t0 + 5 * H);
    settle(h, P(0), t0 + 10 * H);
    expect(h.field[P(0)]!.g).toBeCloseTo(totalMs('leek') / 3, -3); // one stage, then dry
    expect(plotState(h, P(0), t0 + 10 * H)).toBe('thirsty');
    water(h, P(0), t0 + 10 * H); settle(h, P(0), t0 + 12 * H);
    water(h, P(0), t0 + 12 * H); settle(h, P(0), t0 + 14 * H);
    expect(plotState(h, P(0), t0 + 14 * H)).toBe('ripe');
    expect(plotGfx(h, P(0), t0 + 14 * H)).toBe('crop_leek');
    const r = harvest(h, P(0), t0 + 14 * H, () => 0.99)!;
    expect(r.good).toBe('leek'); expect(haveGood(h, 'leek')).toBe(1);
    expect(plotState(h, P(0), t0 + 14 * H)).toBe('empty');
  });
  it('regrowing crops come back from their regrow time', () => {
    const h = newHome(); seeds(h, 'tartapple', 1); const t0 = 1e12;
    plant(h, P(3), 'tartapple', t0);
    h.field[P(3)]!.g = totalMs('tartapple');
    harvest(h, P(3), t0);
    expect(totalMs('tartapple') - h.field[P(3)]!.g!).toBe(CROPS.tartapple.regrow! * H);
  });
  it('a sprinkler keeps the eight plots round it wet', () => {
    const h = newHome(); h.sprinklers = [P(7)]; const t0 = dryNoon(2031, 6);
    for (const i of [0, 1, 2, 6, 8, 12, 13, 14]) expect(sprinkled(h, P(i))).toBe(true);
    expect(sprinkled(h, P(3))).toBe(false);
    plant(h, P(0), 'mushroom', t0); settle(h, P(0), t0 + 2 * H);
    expect(plotState(h, P(0), t0 + 2 * H)).toBe('ripe');
  });
  it('Water-type pets water thirsty plots over time', () => {
    const h = newHome(); const t0 = dryNoon(2031, 6);
    plant(h, P(0), 'leek', t0); plant(h, P(1), 'leek', t0);
    h.petTick = t0;
    expect(petsWater(h, t0 + H, { water: 1, grass: 0 })).toBe(2);
  });
  it('shipping pays everything at once (no daily cap)', () => {
    const m = meta();
    homeOf(m).goods.balm = 20; // 14,000
    const [now, later] = ship(m, { balm: 20 });
    expect(now).toBe(20 * PRICE.balm); expect(later).toBe(0);
    expect(carryTotal(m)).toBe(0);
  });
  it('land and house purchases', () => {
    const m = meta(1e6);
    expect(buyLand(m).ok).toBe(false); // farm level 1
    homeOf(m).xp = 1e6;
    for (let i = 1; i < LANDS.length; i++) expect(buyLand(m).ok).toBe(true);
    expect(buyLand(m).ok).toBe(false); expect(homeOf(m).land).toBe(LANDS.length - 1);
    expect(m.tp).toBe(1e6 - LANDS.reduce((a, l) => a + l.price, 0));
    for (let i = 1; i < HOUSE_LEVELS.length; i++) expect(upgradeHouse(m).ok).toBe(true);
    expect(upgradeHouse(m).ok).toBe(false);
  });
  it('friend help follows the visit rule and is applied once', () => {
    const m = meta(); const h = homeOf(m); const t = dryNoon(2031, 6);
    plant(h, P(0), 'leek', t);
    const help = [{ id: 5, from: 'a', kind: 'water' as const, plots: [P(0)], at: t }];
    expect(applyHelp(m, help, t).watered).toBe(0); // look only
    h.visit = 'water'; h.helpSeen = 0;
    expect(applyHelp(m, help, t).watered).toBe(1);
    expect(applyHelp(m, help, t).watered).toBe(0);
  });
  it('every crop sells for more than its seed and unlocks by level', () => {
    for (const c of CROP_IDS) {
      const d = CROPS[c];
      expect(PRICE[c] * d.yield[0] * (d.regrow ? (d.berry ? 3 : 2) : 1)).toBeGreaterThan(d.seed);
      expect(d.level).toBeLessThanOrEqual(10);
    }
    expect(farmLevel(0)).toBe(1); expect(farmLevel(1e9)).toBe(20);
  });
});

describe('마이 하우스 seasons and rain', () => {
  it('seasons follow the local month', () => {
    const at = (m: number) => seasonAt(new Date(2031, m - 1, 15, 12).getTime());
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(at)).toEqual(['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter']);
    expect(seasonOfDay(dayOf(new Date(2031, 2, 1, 0, 30).getTime()))).toBe('spring');
    expect(seasonOfDay(dayOf(new Date(2031, 1, 28, 23, 30).getTime()))).toBe('winter');
    for (const se of SEASONS) expect(CROP_IDS.filter(c => inSeason(c, se)).length).toBeGreaterThanOrEqual(3);
  });
  it('rain days come from the day number alone: the same everywhere, about 20% (fewer in winter, snow instead)', () => {
    const d0 = dayOf(new Date(2031, 0, 1, 12).getTime());
    const days = Array.from({ length: 3650 }, (_, i) => d0 + i);
    expect(days.map(weatherOfDay)).toEqual(days.map(weatherOfDay));
    const rate = (f: (d: number) => boolean, w: string) => { const ds = days.filter(f); return ds.filter(d => weatherOfDay(d) === w).length / ds.length; };
    const warm = (d: number) => seasonOfDay(d) !== 'winter', cold = (d: number) => seasonOfDay(d) === 'winter';
    expect(rate(warm, 'rain')).toBeGreaterThan(0.16); expect(rate(warm, 'rain')).toBeLessThan(0.25);
    expect(rate(cold, 'rain')).toBeLessThan(0.1);
    expect(rate(cold, 'snow')).toBeGreaterThan(0.1);
    expect(rate(warm, 'snow')).toBe(0);
  });
  it('a rain day keeps every planted plot wet, and once it ends the soil dries', () => {
    const d0 = dayOf(new Date(2031, 3, 1, 12).getTime());
    let d = d0;
    while (weatherOfDay(d) !== 'rain' || weatherOfDay(d + 1) === 'rain' || weatherOfDay(d - 1) === 'rain') d++;
    const rainNoon = new Date(new Date(d * D).getUTCFullYear(), new Date(d * D).getUTCMonth(), new Date(d * D).getUTCDate(), 12).getTime();
    expect(weatherAt(rainNoon)).toBe('rain');
    const h = newHome(); seeds(h, 'balm', 1); // balm: winter crop, so no season speed in April
    plant(h, P(0), 'balm', rainNoon - 14 * H); // planted the day before at 22:00, never watered
    expect(plotState(h, P(0), rainNoon)).toBe('growing');
    expect(water(h, P(0), rainNoon)).toBe(false); // nothing to water
    settle(h, P(0), rainNoon);
    expect(h.field[P(0)]!.g).toBeCloseTo(12 * H, -3); // wet since midnight
    // idempotent: settling again (or from another device's copy) gives the same
    const g = h.field[P(0)]!.g!; settle(h, P(0), rainNoon); expect(h.field[P(0)]!.g).toBe(g);
    // planted at 18:00 on the rain day: wet until midnight only, dry (thirsty) the next day
    seeds(h, 'balm', 1); plant(h, P(1), 'balm', rainNoon + 6 * H);
    settle(h, P(1), rainNoon + D);
    expect(h.field[P(1)]!.g).toBeCloseTo(6 * H, -3);
    expect(plotState(h, P(1), rainNoon + D)).toBe('thirsty');
  });
  it('in season a crop grows faster and may yield one more', () => {
    const june = dryNoon(2031, 6), oct = dryNoon(2031, 10);
    const h = newHome(); seeds(h, 'herb', 2); // herb: spring and summer
    plant(h, P(0), 'herb', june); water(h, P(0), june);
    settle(h, P(0), june + 2 * H);
    expect(h.field[P(0)]!.g).toBeCloseTo(2 * H * SEASON_SPEED, -3);
    plant(h, P(1), 'herb', oct); water(h, P(1), oct);
    settle(h, P(1), oct + 2 * H);
    expect(h.field[P(1)]!.g).toBeCloseTo(2 * H, -3);
    expect(timeLeft(h.field[P(1)]!, undefined, oct)).toBeCloseTo(totalMs('herb') - 2 * H, -3);
    h.field[P(0)]!.g = totalMs('herb'); h.field[P(1)]!.g = totalMs('herb');
    expect(harvest(h, P(0), june, () => 0.3)).toMatchObject({ n: 2, season: true }); // under SEASON_EXTRA: one more
    expect(harvest(h, P(1), oct, () => 0.3)).toMatchObject({ n: 1, season: false });
  });
});

describe('마이 하우스 가공기', () => {
  it('takes the inputs, finishes after its hours and pays about x2-2.5 the inputs', () => {
    const h = newHome(); const t0 = dryNoon(2031, 6);
    h.goods.tartapple = 3; h.goods.leek = 2;
    expect(startBatch(h, 'pickle', 'leek', t0)).toMatch(/대파 3개가 필요해요/);
    expect(startBatch(h, 'jam', 'leek', t0)).not.toBe('');
    expect(startBatch(h, 'jam', 'tartapple', t0)).toBe('');
    expect(haveGood(h, 'tartapple')).toBe(1);
    expect(collectBatches(h, t0 + RECIPES.jam.hours * H - 1)).toEqual({});
    expect(collectBatches(h, t0 + RECIPES.jam.hours * H)).toEqual({ jam: 1 });
    expect(haveGood(h, 'jam')).toBe(1);
    expect(h.machines).toEqual([]);
    for (const id of PRODUCT_IDS) {
      const r = RECIPES[id];
      for (const c of r.from) {
        const k = PRICE[id] / (PRICE[c] * r.n);
        expect(k).toBeGreaterThanOrEqual(2); expect(k).toBeLessThanOrEqual(2.5);
      }
    }
  });
  it('has a few slots by house level, finishes offline and ships under the daily cap', () => {
    const m = meta(); const h = homeOf(m); const t0 = Date.now();
    h.goods.herb = 10;
    for (let i = 0; i < machineSlots(0); i++) expect(startBatch(h, 'tea', 'herb', t0)).toBe('');
    expect(startBatch(h, 'tea', 'herb', t0)).toMatch(/모두/);
    h.level = 3; expect(machineSlots(h.level)).toBeGreaterThan(machineSlots(0));
    expect(tick(m, t0 + 3 * H)).toEqual({ tea: 2 });
    const [now] = ship(m, { tea: 2 });
    expect(now).toBe(2 * PRICE.tea);
  });
  it('every processed good is a café premium ingredient with its own dish', () => {
    for (const id of PRODUCT_IDS.filter(p => p !== 'bread')) {   // home bread = the café's own base 'bread'
      expect((FARM_CROPS as readonly string[]).includes(id)).toBe(true);
      expect(dishOf(CAFE_FARM_BONUS.dish[id as typeof FARM_CROPS[number]]).crop).toBe(id);
    }
  });
});

describe('마이 하우스 furniture', () => {
  it('secret base decorations are sold and can be moved', () => {
    expect(DECOR_IDS.filter(id => id.startsWith('decor_')).length).toBeGreaterThanOrEqual(30);
    expect(DECOR.decor_glitter_mat!.flat).toBe(true);
    expect(DECOR.decor_pika_poster!.wall).toBe(true);
    const h = newHome(); h.decor.decor_tv = 1; h.decor.pikachu_doll = 1;
    expect(placeDecor(h, 'decor_tv', 'asdal/home_cabin', 3, 4)).toBe(true);
    expect(placeDecor(h, 'pikachu_doll', 'asdal/home_cabin', 4, 4)).toBe(true);
    expect(moveDecor(h, 'asdal/home_cabin', 3, 4, 4, 4)).toBe(false); // taken
    expect(moveDecor(h, 'asdal/home_cabin', 3, 4, 3, 5)).toBe(true);
    expect(h.placed.find(p => p.id === 'decor_tv')).toMatchObject({ x: 3, y: 5 });
  });
});

describe('마이 하우스 audit fixes', () => {
  it('a sprinkler or a house Pokemon change settles growth first (no growth credited back in time)', () => {
    const t = dryNoon(2031, 6); const m = meta(1e6); const h = homeOf(m);
    seeds(h, 'balm', 1); plant(h, P(0), 'balm', t); // never watered (a winter crop: no season speed in June)
    giveItem(h, 'spr', 1);
    expect(placeSprinklerAt(m, P(1), t + 5 * H)).toBe('');
    tick(m, t + 6 * H);
    expect(h.field[P(0)]!.g).toBeCloseTo(H, -3); // wet from the sprinkler's placing only
    const g = h.field[P(0)]!.g!;
    tick(m, t + 7 * H); expect(untill(h, P(1), t + 7 * H)).toBe('spr'); // taken up: wet until then only
    expect(placeSprinklerAt(m, P(11), t + 7 * H)).toBe('');
    tick(m, t + 9 * H);
    expect(h.field[P(0)]!.g).toBeCloseTo(g + H, -3);
  });
  it('a clock set back never counts the same time twice', () => {
    const h = newHome(); const t = dryNoon(2031, 6); h.sprinklers = [P(1)]; seeds(h, 'balm', 1);
    plant(h, P(0), 'balm', t);
    settle(h, P(0), t + 2 * H); const g = h.field[P(0)]!.g!;
    settle(h, P(0), t + H); settle(h, P(0), t + 2 * H);
    expect(h.field[P(0)]!.g).toBe(g);
    expect(h.field[P(0)]!.u).toBe(t + 2 * H);
  });
  it('Water-type pets also water while you are away (replayed hour by hour)', () => {
    const t = dryNoon(2031, 6); const h = newHome(); seeds(h, 'leek', 1);
    plant(h, P(0), 'leek', t); h.petTick = t; // leek: 3 hours, out of season in June
    petsWater(h, t + 10 * H, { water: 1, grass: 0 });
    settle(h, P(0), t + 10 * H);
    expect(plotState(h, P(0), t + 10 * H)).toBe('ripe');
  });
  it('furniture left in the old room goes back unplaced on an upgrade (and on loading an old save)', () => {
    const m = meta(1e6); const h = homeOf(m); h.decor.pikachu_doll = 2;
    placeDecor(h, 'pikachu_doll', 'asdal/home_cabin', 3, 4);
    placeDecor(h, 'pikachu_doll', 'asdal/home', 5, 12);
    const r = upgradeHouse(m);
    expect(r).toMatchObject({ ok: true, back: 1 });
    expect(h.placed.map(p => p.map)).toEqual(['asdal/home']);
    expect(decorFree(h, 'pikachu_doll')).toBe(1);
    const old = meta(); old.home!.level = 2; old.home!.placed = [{ id: 'pikachu_doll', map: 'asdal/home_1f', x: 2, y: 5 }];
    normalizeHome(old.home!);
    expect(old.home!.placed).toEqual([]);
  });
  it('a Pokemon sent to the ranch leaves the house', () => {
    const m = meta(); m.storage = { mons: [{ uid: 'u1', species: 'lotad' }, { uid: 'u2', species: 'pikachu' }] } as unknown as Meta['storage'];
    setPets(m, ['u1', 'u2']);
    expect(toRanch(m, 'u1')).toBe(true);
    expect(homeOf(m).pets).toEqual(['u2']);
    homeOf(m).pets.push('gone');
    migrateHome(m);
    expect(homeOf(m).pets).toEqual(['u2']);
  });
  it('a visitor only draws a sane view; the server stores only one', () => {
    const view = homeView(meta());
    expect(checkHomeView(view)).toHaveProperty('view');
    expect(cleanView(view)).toEqual(JSON.parse((checkHomeView(view) as { view: string }).view));
    expect(checkHomeView({ ...view, plots: 1e9 })).toHaveProperty('error');
    expect(checkHomeView({ ...view, field: Array(1201).fill({ s: 'empty', gfx: 'x' }) })).toHaveProperty('error');
    expect(checkHomeView({ ...view, field: [{ i: 99999, s: 'empty', gfx: 'x' }] })).toHaveProperty('error');
    expect(checkHomeView({ ...view, placed: [{ id: 'pikachu_doll', map: 'mauville', x: 1, y: 1 }] })).toHaveProperty('error');
    expect(checkHomeView({ ...view, field: [{ s: 'empty', gfx: '../x' }] })).toHaveProperty('error');
    const bad = cleanView({ level: 99, plots: 1e9, visit: 'all', field: Array(100).fill({ s: 'ripe', gfx: '<b>' }), placed: [{ id: 'nope', map: 'asdal/home', x: 1, y: 1 }], pets: Array(9).fill({ species: 'pikachu', shiny: 1, name: 'x'.repeat(99) }) })!;
    expect(bad.level).toBe(2); expect(bad.plots).toBe(0); expect(bad.visit).toBe('look'); expect(bad.field.length).toBe(100); // an old view: its plots in the old order
    expect(bad.field[0]!.i).toBe(P(0)); expect(bad.field[0]!.gfx).toBe('berry_dirt'); expect(bad.placed).toEqual([]); expect(bad.pets.length).toBe(6); expect(bad.pets[0]!.name.length).toBe(20);
  });
  it('the view is brought up to now without writing the save', () => {
    const t = dryNoon(2031, 6); const m = meta(); const h = homeOf(m); h.sprinklers = [P(1)];
    plant(h, P(0), 'mushroom', t);
    const v = homeView(m, t + 2 * H);
    expect(v.field.find(f => f.i === P(0))!.s).toBe('ripe');
    expect(h.field[P(0)]!.g).toBe(0);
  });
  it('the hoe tills grass into plots; only tilled ones take seeds; plots and the map agree', () => {
    const h = rawHome(), t = 1e12;
    expect(plotState(h, P(0), t)).toBe('untilled');
    expect(plant(h, P(0), 'leek', t)).toBe(false);
    expect(till(h, P(0), t)).toBe(true); expect(till(h, P(0), t)).toBe(false);
    expect(plant(h, P(0), 'leek', t)).toBe(true);
    // an expansion area stays locked until bought
    const far = plotAt(39, 9);
    expect(plotState(h, far, t)).toBe('locked'); expect(till(h, far, t)).toBe(false);
    h.land = 3; expect(plotState(h, far, t)).toBe('untilled');
    // the greenhouse field (its own map) stays locked until the greenhouse is built
    const gh = plotAt(3, 4, GREEN);
    expect(greenPlot(gh)).toBe(true); expect(plotState(h, gh, t)).toBe('locked');
    h.green = 1; expect(plotState(h, gh, t)).toBe('untilled');
    expect(plotAt(3, 4)).not.toBe(gh); // the same tile on the farm is another plot
    for (const [x, y, map] of [[0, 0, FARM], [47, 39, FARM], [20, 30, FARM], [3, 4, GREEN], [10, 7, GREEN]] as const) { const i = plotAt(x, y, map); expect(i).toBeGreaterThanOrEqual(0); expect(plotXY(i)).toEqual({ x, y, map }); }
    // old saves' plot indices land on the tiles they stood on
    expect(plotXY(P(7))).toEqual({ x: plotXY(P(0)).x + 1, y: plotXY(P(0)).y + 1, map: FARM });
  });
  it('a home from before the 2026-12 reset starts over, its upgrades paid back once', () => {
    const m = { tp: 0, home: rawHome() } as unknown as Meta, h = m.home as HomeSave & { hut?: number; plots?: number };
    h.v = 2; h.level = 3; h.land = 1; h.hut = 1; h.can = 1; h.decor = { pikachu_doll: 2 }; h.xp = 500; h.plots = 24;
    h.field[P(0)] = { t: 1, c: 'leek', g: 1 };
    migrateHome(m);
    expect(m.home!.v).toBe(4); expect(m.home!.level).toBe(0); expect(m.home!.xp).toBe(0); expect(m.home!.field[P(0)]).toBeUndefined();
    const gift = m.inbox?.find(i => i.id === 'gift:homereset');
    expect(gift?.gift).toBe(25000 + 60000 + 100000 + LANDS[1]!.price + 20000 + 6000 /* the can's old price */ + 2000 + 5000 + 7500);
    migrateHome(m);
    expect(m.inbox?.filter(i => i.id === 'gift:homereset').length).toBe(1);
    const fresh = { tp: 0, home: rawHome() } as unknown as Meta;
    migrateHome(fresh); expect(fresh.inbox ?? []).toEqual([]);
  });
  it('quality stars: rolled at harvest, raised by fertilizer, shipped best first, used ordinary first', () => {
    const m = meta(10000), h = homeOf(m), t = dryNoon(2031, 6);
    expect(starOdds(1, {}, 'deluxe')[1]).toBeGreaterThan(starOdds(1)[1]);
    expect(buyFert(m, 'deluxe', 2)).toBe(''); expect(m.tp).toBe(10000 - FERTS.deluxe.price * 2);
    seeds(h, 'lettuce', 2);
    expect(fertilize(h, P(0), 'deluxe', t)).toBe(true); expect(fertilize(h, P(0), 'deluxe', t)).toBe(false);
    expect(plant(h, P(0), 'lettuce', t)).toBe(true);
    expect(h.field[P(0)]!.f).toBe('deluxe'); expect(bagCount(h, 'fert:deluxe')).toBe(1);
    h.field[P(0)]!.g = totalMs('lettuce');
    const r = harvest(h, P(0), t, () => 0)!; // the lowest roll = gold
    expect(r.star).toBe(2); expect(bagCount(h, 'good:lettuce+2')).toBe(r.n); expect(starsOf(h, 'lettuce')).toEqual([0, 0]); // an item of its own, in the bag
    bagTake(h, 'good:lettuce+2', r.n);
    h.goods.lettuce = 3; h.stars = { lettuce: [1, 1] };
    const p = PRICE.lettuce;
    expect(shipValue(m, 'lettuce', 1)).toBe(Math.round(p * 1.5));
    expect(goodWorth(m, 'lettuce')).toBe(Math.round(p * (1 + 1.25 + 1.5)));
    // the café / processing take ordinary ones first: the stars stay while ordinary ones last
    h.goods.lettuce = 2; expect(starsOf(h, 'lettuce')).toEqual([1, 1]);
    h.goods.lettuce = 1; expect(starsOf(h, 'lettuce')).toEqual([0, 1]);
    normalizeHome(h); expect(h.stars!.lettuce).toEqual([0, 1]);
    h.goods.lettuce = 3; h.stars = { lettuce: [1, 1] };
    ship(m, { lettuce: 2 });
    expect(haveGood(h, 'lettuce')).toBe(1); expect(h.stars?.lettuce).toBeUndefined();
  });
  it('the compost bin turns crops into basic fertilizer', () => {
    const m = meta(), h = homeOf(m);
    h.goods.potato = COMPOST - 1;
    expect(compost(m, 'potato')).not.toBe('');
    h.goods.potato = COMPOST + 1;
    expect(compost(m, 'potato')).toBe('');
    expect(haveGood(h, 'potato')).toBe(1); expect(bagCount(h, 'fert:basic')).toBe(1);
  });
  it('every crop (not the berry trees) is a café premium ingredient', () => {
    for (const c of CROP_IDS.filter(c => !CROPS[c].berry)) {
      expect((FARM_CROPS as readonly string[]).includes(c)).toBe(true);
      expect(dishOf(CAFE_FARM_BONUS.dish[c as typeof FARM_CROPS[number]]).crop).toBe(c);
    }
  });
  it('berry trees: regrow, mutate next to the right partner, go to the bag or back into the ground', () => {
    const m = meta(), h = homeOf(m), t = dryNoon(2031, 6);
    const [a, b, child] = MUTATIONS[0]!;
    seeds(h, a, 1); seeds(h, b, 1);
    expect(plant(h, P(0), a, t)).toBe(true); expect(plant(h, P(1), b, t)).toBe(true); // side by side
    expect(mutationAt(h, P(0))).toBe(child);
    expect(mutationAt(h, P(1))).toBe(child);
    h.field[P(0)]!.g = totalMs(a);
    expect(plotGfx(h, P(0), t)).toBe(`berry_${CROPS[a].tree}`);
    const r = harvest(h, P(0), t, () => MUTATE_CHANCE / 2)!;
    expect(r.mutant).toBe(child); expect(haveGood(h, child)).toBe(1);
    expect(h.field[P(0)]!.c).toBe(a); // the tree stays
    expect(CROPS[child].mutant).toBe(true);
    expect(berryToSeed(h, child)).toBe(1); expect(bagCount(h, `seed:${child}`)).toBe(1); expect(haveGood(h, child)).toBe(0);
    expect(toBag(m, a, 2)).toBe(2); expect(m.itemBag?.[a]).toBe(2);
    // not side by side: no mutation
    const h2 = newHome(); seeds(h2, a, 1); seeds(h2, b, 1);
    plant(h2, P(0), a, t); plant(h2, P(7), b, t); // diagonal
    expect(mutationAt(h2, P(0))).toBeNull();
  });
  it('greenhouse and hives', () => {
    const m = meta(1e6), h = homeOf(m);
    expect(buyGreenhouse(m).ok).toBe(false); // farm level
    h.xp = 1e6;
    expect(helpersOf(m).perPet).toBe(3);
    const gh = plotAt(5, 5, GREEN);
    expect(inGreen(h, gh)).toBe(false);
    expect(buyGreenhouse(m).ok).toBe(true); expect(inGreen(h, gh)).toBe(true); expect(inGreen(h, P(0))).toBe(false);
    // under glass: a rain day does not water it (the farm's plots it does)
    let rain = 0; while (weatherOfDay(rain) !== 'rain') rain++;
    const rt = rain * D + 12 * H + new Date(rain * D).getTimezoneOffset() * 60000;
    h.field[gh] = { t: 1, c: 'leek', g: 0, u: rt }; h.field[P(0)] = { t: 1, c: 'leek', g: 0, u: rt };
    expect(plotState(h, gh, rt)).toBe('thirsty'); expect(plotState(h, P(0), rt)).toBe('growing');
    expect(buyGreenhouse(m).ok).toBe(false);
    for (let i = 0; i < HIVES.max; i++) expect(buyHive(m).ok).toBe(true);
    expect(buyHive(m).ok).toBe(false);
    const d0 = h.hiveDay!, now = (d0 + 2) * D + 12 * H + new Date().getTimezoneOffset() * 60000;
    h.goods.honey = 0;
    expect(hiveHoney(h, now)).toBe(HIVES.max * 2); expect(hiveHoney(h, now)).toBe(0);
    expect(GREENHOUSE.price).toBeGreaterThan(0);
  });
  it('a full bag leaves the crop on the plant; the 창고 grows with its upgrades', () => {
    const m = meta(1e6), h = homeOf(m), t = 1e12;
    expect(basketCap(h)).toBe(STORES[0]!.cap);
    h.goods.leek = STORES[0]!.cap;
    expect(basketFull(h)).toBe(true);
    h.bag = Array.from({ length: BAG_SIZES[0]! }, (_, k) => ({ id: `decor:${DECOR_IDS[k]}` as never, n: 1 }));
    h.field[P(0)] = { t: 1, c: 'mushroom', g: totalMs('mushroom'), u: t };
    expect(plotState(h, P(0), t)).toBe('ripe');
    expect(harvest(h, P(0), t)).toBeNull(); expect(plotState(h, P(0), t)).toBe('ripe');
    expect(buyStore(m).ok).toBe(false); // farm level
    h.xp = 1e6;
    expect(buyStore(m).ok).toBe(true); expect(basketCap(h)).toBe(STORES[1]!.cap); expect(m.tp).toBe(1e6 - STORES[1]!.price);
    h.bag[0] = null;
    expect(harvest(h, P(0), t)).not.toBeNull(); expect(h.goods.leek).toBe(STORES[0]!.cap); expect(['', '+1', '+2'].reduce((n, g) => n + bagCount(h, `good:mushroom${g}` as never), h.goods.mushroom ?? 0)).toBeGreaterThan(0);   // a starred one is its own stack
    while ((h.store ?? 0) < STORES.length - 1) expect(buyStore(m).ok).toBe(true);
    expect(buyStore(m).ok).toBe(false);
  });
  it('the pumpkin grows in autumn, sells for more than its seed, and the café takes it', () => {
    expect(CROPS.pumpkin.seasons).toEqual(['autumn']);
    expect(PRICE.pumpkin).toBeGreaterThan(CROPS.pumpkin.seed);
    expect(MENU.some(d => d.crop === 'pumpkin')).toBe(true);
  });
  it('the 출하 도감 counts kinds ever shipped and pays its rewards once', () => {
    const m = meta(), h = homeOf(m);
    for (const g of GOOD_IDS.slice(0, 6)) h.goods[g] = 1;
    ship(m, Object.fromEntries(GOOD_IDS.slice(0, 6).map(g => [g, 1])));
    expect(shippedKinds(h)).toBe(6);
    expect(m.inbox?.find(i => i.id === 'gift:shipdex:5')?.gift).toBe(SHIPDEX_GIFTS[0]![1]);
    h.goods[GOOD_IDS[0]!] = 1; ship(m, { [GOOD_IDS[0]!]: 1 });
    expect(m.inbox?.filter(i => i.id === 'gift:shipdex:5').length).toBe(1);
    for (const g of GOOD_IDS) expect(goodIcon(g)).toContain(g);
  });
});

describe('마이 하우스 bag, tools and tiles (2026-12)', () => {
  it('the bag stacks, swaps, merges and lends to the shed; tools stay in the bag', () => {
    const h = rawHome();
    expect(bagCount(h, 'seed:leek')).toBe(6);
    giveItem(h, 'seed:leek', 4); expect(bagCount(h, 'seed:leek')).toBe(10);
    ensureTools(h, ['hoe', 'can']);
    expect(bagCount(h, 'tool:hoe')).toBe(1); ensureTools(h, ['hoe', 'can']); expect(bagCount(h, 'tool:hoe')).toBe(1);
    const k = h.bag!.findIndex(s => s?.id === 'seed:leek'), j = h.bag!.findIndex(s => s?.id === 'tool:hoe');
    bagMove(h, k, j); expect(h.bag![j]!.id).toBe('seed:leek'); expect(h.bag![k]!.id).toBe('tool:hoe');
    expect(toShed(h, k)).toBe(0); // a tool
    expect(toShed(h, j)).toBe(10); expect(bagCount(h, 'seed:leek')).toBe(0);
    expect(fromShed(h, 'seed:leek', 3)).toBe(3); expect(bagCount(h, 'seed:leek')).toBe(3);
  });
  it('the bag grows once for TP', () => {
    const m = meta(1e6), h = homeOf(m);
    expect(buyBag(m).ok).toBe(true); expect(bagOf(h).length).toBe(BAG_SIZES[1]); expect(buyBag(m).ok).toBe(false);
  });
  it('any open farm grass can be tilled, paths and woods never; pickaxe turns soil back', () => {
    const h = rawHome(), t = 1e12;
    const grass = plotAt(20, 7), path = plotAt(6, 9), wood = plotAt(0, 0);
    expect(till(h, grass, t)).toBe(true); expect(plotState(h, grass, t)).toBe('empty');
    expect(till(h, path, t)).toBe(false); expect(till(h, wood, t)).toBe(false);
    expect(untill(h, grass, t)).toBe('grass'); expect(plotState(h, grass, t)).toBe('untilled');
    expect(till(h, grass, t, new Set([grass]))).toBe(false); // a building / door front stands there
  });
  it('an old save keeps its plots where they stood, and its seeds come into the bag', () => {
    const m = meta(), h = homeOf(m) as HomeSave & Record<string, unknown>;
    const old = Array.from({ length: 36 }, () => ({}) as Record<string, unknown>);
    old[0] = { t: 1, c: 'leek', g: 5, u: 1 }; old[7] = { t: 1 };
    Object.assign(h, { v: 3, field: old, bag: undefined, seeds: { mushroom: 3 }, fert: { basic: 2 }, sprinklers: [7] });
    migrateHome(m);
    const n = homeOf(m);
    expect(n.v).toBe(4);
    expect(n.field[P(0)]).toMatchObject({ t: 1, c: 'leek', g: 5 });
    expect(n.sprinklers).toEqual([P(7)]);
    expect(bagCount(n, 'seed:mushroom')).toBe(3); expect(bagCount(n, 'fert:basic')).toBe(2);
    const again = structuredClone(n); migrateHome({ home: again } as unknown as Meta); expect(again.field[P(0)]).toEqual(n.field[P(0)]);
  });
});

describe('마이 하우스 news in the inbox', () => {
  it('ripe crops: one notice a day; a finished batch: one notice each, nothing twice', async () => {
    const { homeNews, homeOf, batchesOf, oldPlotId } = await import('../src/game/home');
    const m = { home: undefined } as unknown as Parameters<typeof homeOf>[0];
    const h = homeOf(m), t = Date.now();
    const i = oldPlotId(0);
    h.field[i] = { t: 1, c: 'mushroom', g: 1e12, u: t };
    batchesOf(h).push({ p: 'jam', end: t - 1000, id: 'b1' });
    expect(homeNews(m, t)).toBe(true);
    expect(m.inbox!.filter(x => x.kind === 'note').length).toBe(2);
    expect(homeNews(m, t + 60000)).toBe(false);
    expect(m.inbox!.some(x => x.text.includes('사과잼'))).toBe(true);
  });
});

describe('바닥 · 벽지 and turning furniture', () => {
  it('buys once, chooses, goes back to the plain room; flip toggles', async () => {
    const { buySkin, setSkin, roomSkinOf, homeOf, SKINS, flipDecor } = await import('../src/game/home');
    const { addTp } = await import('../src/game/tp');
    const m = { home: undefined } as unknown as Parameters<typeof homeOf>[0];
    const h = homeOf(m);
    expect(roomSkinOf(h)).toBeNull();
    const f = SKINS.floor[0]!;
    expect(buySkin(m, 'floor', f.id).ok).toBe(false);          // no TP
    addTp(m, 100000, 'gift');
    expect(buySkin(m, 'floor', f.id).ok).toBe(true);
    expect(buySkin(m, 'floor', f.id).ok).toBe(false);          // owned already
    expect(roomSkinOf(h)).toEqual({ floor: f.i });
    expect(setSkin(h, 'wall', SKINS.wall[0]!.id)).toBe(false); // not bought
    expect(setSkin(h, 'floor', null)).toBe(true);
    expect(roomSkinOf(h)).toBeNull();
    h.placed.push({ id: 'RED_PLANT', map: 'asdal/home_1f', x: 2, y: 3 });
    expect(flipDecor(h, 'asdal/home_1f', 2, 3)).toBe(true);
    expect(h.placed[0]!.f).toBe(true);
    flipDecor(h, 'asdal/home_1f', 2, 3);
    expect(h.placed[0]!.f).toBeUndefined();
  });
});

describe('낫: weeds and flower beds', () => {
  it('weeds come up on open grass, block nothing once cut, and come back next cycle; flowers cut open the ground', async () => {
    const H = await import('../src/game/home');
    const h = H.newHome(), day = 30000;
    const ws = H.weedsOn(h, day);
    expect(ws.length).toBeGreaterThan(3);
    const w = ws[0]!;
    expect(H.cutAt(h, w, day)).toBe('weed');
    expect(H.weedAt(h, w, day)).toBe(false);
    expect(H.weedsOn(h, day).length).toBe(ws.length - 1);
    expect(H.weedsOn(h, day + H.WEED_DAYS).length).toBeGreaterThan(0);
    expect(h.xp).toBe(1);
    const b = Array.from({ length: H.FARM_W * H.FARM_H }, (_, i) => i).find(i => H.bloomAt(h, i))!;
    expect(b).toBeDefined();
    expect(H.plotOpen(h, b)).toBe(false);
    expect(H.cutAt(h, b, day)).toBe('bloom');
    expect(H.plotOpen(h, b)).toBe(true);
    expect(H.till(h, b, Date.now())).toBe(true);
    expect(H.weedAt(h, b, day)).toBe(false);
    expect(H.itemName('tool:sickle')).toBe('낫');
  });
});
