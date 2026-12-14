import { describe, expect, it } from 'vitest';
import {
  newHome, plant, water, settle, plotState, harvest, CROPS, totalMs, ship, SHIP_CAP, homeOf, buyPlots, sprinkled, petsWater, applyHelp, plotGfx,
  farmLevel, PRICE, CROP_IDS, upgradeHouse, HOUSE_LEVELS, dayOf, seasonOfDay, seasonAt, weatherOfDay, weatherAt, inSeason, SEASONS, RECIPES,
  PRODUCT_IDS, startBatch, collectBatches, machineSlots, tick, timeLeft, SEASON_SPEED, DECOR, DECOR_IDS, moveDecor, placeDecor,
} from '../src/game/home';
import { CAFE_FARM_BONUS, FARM_CROPS, dishOf } from '../src/game/games/cafe';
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
    expect(plant(h, 0, 'leek', t0)).toBe(true);
    expect(plotState(h, 0, t0)).toBe('thirsty');
    settle(h, 0, t0 + 5 * H); expect(h.field[0]!.g).toBe(0); // never watered: waits
    water(h, 0, t0 + 5 * H);
    settle(h, 0, t0 + 10 * H);
    expect(h.field[0]!.g).toBeCloseTo(totalMs('leek') / 3, -3); // one stage, then dry
    expect(plotState(h, 0, t0 + 10 * H)).toBe('thirsty');
    water(h, 0, t0 + 10 * H); settle(h, 0, t0 + 12 * H);
    water(h, 0, t0 + 12 * H); settle(h, 0, t0 + 14 * H);
    expect(plotState(h, 0, t0 + 14 * H)).toBe('ripe');
    expect(plotGfx(h, 0, t0 + 14 * H)).toBe('crop_leek');
    const r = harvest(h, 0, t0 + 14 * H, () => 0.99)!;
    expect(r.good).toBe('leek'); expect(h.goods.leek).toBe(1);
    expect(plotState(h, 0, t0 + 14 * H)).toBe('empty');
  });
  it('regrowing crops come back from their regrow time', () => {
    const h = newHome(); h.seeds.tartapple = 1; const t0 = 1e12;
    plant(h, 3, 'tartapple', t0);
    h.field[3]!.g = totalMs('tartapple');
    harvest(h, 3, t0);
    expect(totalMs('tartapple') - h.field[3]!.g!).toBe(CROPS.tartapple.regrow! * H);
  });
  it('a sprinkler keeps the eight plots round it wet', () => {
    const h = newHome(); h.sprinklers = [7]; const t0 = dryNoon(2031, 6);
    for (const i of [0, 1, 2, 6, 8, 12, 13, 14]) expect(sprinkled(h, i)).toBe(true);
    expect(sprinkled(h, 3)).toBe(false);
    plant(h, 0, 'mushroom', t0); settle(h, 0, t0 + 2 * H);
    expect(plotState(h, 0, t0 + 2 * H)).toBe('ripe');
  });
  it('Water-type pets water thirsty plots over time', () => {
    const h = newHome(); const t0 = dryNoon(2031, 6);
    plant(h, 0, 'leek', t0); plant(h, 1, 'leek', t0);
    h.petTick = t0;
    expect(petsWater(h, t0 + H, { water: 1, grass: 0 })).toBe(2);
  });
  it('shipping pays up to 10,000 TP a day and the rest the next day', () => {
    const m = meta();
    homeOf(m).goods.balm = 20; // 14,000
    const [now, later] = ship(m, { balm: 20 });
    expect(now).toBe(SHIP_CAP); expect(later).toBe(20 * PRICE.balm - SHIP_CAP);
    expect(carryTotal(m)).toBe(later);
  });
  it('plot and house purchases', () => {
    const m = meta(1e6);
    expect(buyPlots(m).ok).toBe(true); expect(homeOf(m).plots).toBe(18);
    for (let i = 1; i < HOUSE_LEVELS.length; i++) expect(upgradeHouse(m).ok).toBe(true);
    expect(upgradeHouse(m).ok).toBe(false);
  });
  it('friend help follows the visit rule and is applied once', () => {
    const m = meta(); const h = homeOf(m); const t = dryNoon(2031, 6);
    plant(h, 0, 'leek', t);
    const help = [{ id: 5, from: 'a', kind: 'water' as const, plots: [0], at: t }];
    expect(applyHelp(m, help, t).watered).toBe(0); // look only
    h.visit = 'water'; h.helpSeen = 0;
    expect(applyHelp(m, help, t).watered).toBe(1);
    expect(applyHelp(m, help, t).watered).toBe(0);
  });
  it('every crop sells for more than its seed and unlocks by level', () => {
    for (const c of CROP_IDS) {
      const d = CROPS[c];
      expect(PRICE[c] * d.yield[0] * (d.regrow ? 2 : 1)).toBeGreaterThan(d.seed);
      expect(d.level).toBeLessThanOrEqual(10);
    }
    expect(farmLevel(0)).toBe(1); expect(farmLevel(1e9)).toBe(10);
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
    const h = newHome(); h.seeds.balm = 1; // balm: winter crop, so no season speed in April
    plant(h, 0, 'balm', rainNoon - 14 * H); // planted the day before at 22:00, never watered
    expect(plotState(h, 0, rainNoon)).toBe('growing');
    expect(water(h, 0, rainNoon)).toBe(false); // nothing to water
    settle(h, 0, rainNoon);
    expect(h.field[0]!.g).toBeCloseTo(12 * H, -3); // wet since midnight
    // idempotent: settling again (or from another device's copy) gives the same
    const g = h.field[0]!.g!; settle(h, 0, rainNoon); expect(h.field[0]!.g).toBe(g);
    // planted at 18:00 on the rain day: wet until midnight only, dry (thirsty) the next day
    h.seeds.balm = 1; plant(h, 1, 'balm', rainNoon + 6 * H);
    settle(h, 1, rainNoon + D);
    expect(h.field[1]!.g).toBeCloseTo(6 * H, -3);
    expect(plotState(h, 1, rainNoon + D)).toBe('thirsty');
  });
  it('in season a crop grows faster and yields one more', () => {
    const june = dryNoon(2031, 6), oct = dryNoon(2031, 10);
    const h = newHome(); h.seeds.herb = 2; // herb: spring and summer
    plant(h, 0, 'herb', june); water(h, 0, june);
    settle(h, 0, june + 2 * H);
    expect(h.field[0]!.g).toBeCloseTo(2 * H * SEASON_SPEED, -3);
    plant(h, 1, 'herb', oct); water(h, 1, oct);
    settle(h, 1, oct + 2 * H);
    expect(h.field[1]!.g).toBeCloseTo(2 * H, -3);
    expect(timeLeft(h.field[1]!, undefined, oct)).toBeCloseTo(totalMs('herb') - 2 * H, -3);
    h.field[0]!.g = totalMs('herb'); h.field[1]!.g = totalMs('herb');
    expect(harvest(h, 0, june, () => 0.99)).toMatchObject({ n: 2, season: true });
    expect(harvest(h, 1, oct, () => 0.99)).toMatchObject({ n: 1, season: false });
  });
});

describe('마이 하우스 가공기', () => {
  it('takes the inputs, finishes after its hours and pays about x2-2.5 the inputs', () => {
    const h = newHome(); const t0 = dryNoon(2031, 6);
    h.goods.tartapple = 3; h.goods.leek = 2;
    expect(startBatch(h, 'pickle', 'leek', t0)).toMatch(/대파 3개가 필요해요/);
    expect(startBatch(h, 'jam', 'leek', t0)).not.toBe('');
    expect(startBatch(h, 'jam', 'tartapple', t0)).toBe('');
    expect(h.goods.tartapple).toBe(1);
    expect(collectBatches(h, t0 + RECIPES.jam.hours * H - 1)).toEqual({});
    expect(collectBatches(h, t0 + RECIPES.jam.hours * H)).toEqual({ jam: 1 });
    expect(h.goods.jam).toBe(1);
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
    expect(SHIP_CAP).toBe(10000);
  });
  it('every processed good is a café premium ingredient with its own dish', () => {
    for (const id of PRODUCT_IDS) {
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
