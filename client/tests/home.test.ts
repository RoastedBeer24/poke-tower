import { describe, expect, it } from 'vitest';
import { newHome, plant, water, settle, plotState, harvest, CROPS, totalMs, ship, SHIP_CAP, homeOf, buyPlots, sprinkled, petsWater, applyHelp, plotGfx, farmLevel, PRICE, CROP_IDS, upgradeHouse, HOUSE_LEVELS } from '../src/game/home';
import { carryTotal } from '../src/game/tp';
import type { Meta } from '../src/game/types';

const H = 3600_000;
const meta = (tp = 0) => ({ tp, home: newHome() } as unknown as Meta);

describe('마이 하우스 farm', () => {
  it('grows only while watered, one stage per watering', () => {
    const h = newHome(); const t0 = 1e12;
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
    const h = newHome(); h.sprinklers = [7]; const t0 = 1e12;
    for (const i of [0, 1, 2, 6, 8, 12, 13, 14]) expect(sprinkled(h, i)).toBe(true);
    expect(sprinkled(h, 3)).toBe(false);
    plant(h, 0, 'mushroom', t0); settle(h, 0, t0 + 2 * H);
    expect(plotState(h, 0, t0 + 2 * H)).toBe('ripe');
  });
  it('Water-type pets water thirsty plots over time', () => {
    const h = newHome(); const t0 = 1e12;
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
    const m = meta(); const h = homeOf(m); const t = Date.now();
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
