// 마이 하우스 2026-12 묶음: 무게 기록, 정원 손님 (야외 가구), 밭 서리꾼, 밀 · 풍차 · 빵.
import { describe, expect, it } from 'vitest';
import { newHome, oldPlotId, plant, water, settle, plotState, FARM, startBatch, buyMill, MILL_PRICE, MILL_LEVEL, productShown, ART_PENDING, CROPS, RECIPES, DECOR, type HomeSave } from '../src/game/home';
import { weightTenths, kgText, noteSize } from '../src/game/catch';
import { LURES, lureOf, guestSlots, typeMult, guestPool, gardenGuests, guestGift, takeGuestGift, guestGiftTaken } from '../src/game/gardenGuests';
import { thiefOdds, thiefCheck, thiefHere, chaseThief, THIEF_BASE, THIEVES, GUARD_ABILITIES } from '../src/game/thief';
import { makeSandwich, breadBonus, MEAL_MIN } from '../src/game/sandwich';
import { wildTier, WILD } from '../src/game/townLife';
import { isRare } from '../src/game/passives';
import type { Meta } from '../src/game/types';

const H = 3600_000;
const meta = (extra: Partial<Meta> = {}) => ({ tp: 100000, home: newHome(), wildSalt: 7, ...extra } as unknown as Meta);
const P = (k: number) => oldPlotId(k);
const ripen = (h: HomeSave, i: number, t0: number) => {
  h.field[i] = { t: 1 };
  plant(h, i, 'leek', t0);
  let t = t0;
  for (let k = 0; k < 6 && plotState(h, i, t) !== 'ripe'; k++) { water(h, i, t); t += 12 * H; settle(h, i, t); }
  return t;
};

describe('무게 기록', () => {
  it('weight follows size and a per-individual build', () => {
    const small = weightTenths('snorlax', 0, 'a'), big = weightTenths('snorlax', 255, 'a');
    expect(big).toBeGreaterThan(small);
    expect(weightTenths('snorlax', 128, 'a')).toBe(weightTenths('snorlax', 128, 'a'));
    expect(weightTenths('snorlax', 128, 'a')).not.toBe(weightTenths('snorlax', 128, 'zz'));
    expect(kgText(123)).toBe('12.3kg');
  });
  it('keeps the heaviest and lightest per species', () => {
    const m = meta();
    m.sightings = { pikachu: { n: 1, d: 1, c: 2 } };
    noteSize(m, 'pikachu', 100, 50);
    const r = noteSize(m, 'pikachu', 120, 80);
    expect(r.heavy).toBe(true);
    noteSize(m, 'pikachu', 90, 30);
    expect(m.sightings!.pikachu!.heavy).toBe(80);
    expect(m.sightings!.pikachu!.light).toBe(30);
  });
});

describe('정원 손님', () => {
  it('no furniture, no guests; pieces raise slots and types', () => {
    const h = newHome();
    expect(guestSlots(lureOf(h).pieces)).toBe(0);
    expect(gardenGuests(h, Date.now(), [[10, 10]], 1)).toEqual([]);
    h.placed.push({ id: 'decor_g_fountain', map: FARM, x: 10, y: 12 }, { id: 'decor_g_campfire', map: FARM, x: 12, y: 12 });
    const l = lureOf(h);
    expect(guestSlots(l.pieces)).toBe(1);
    expect(l.types.water).toBeCloseTo(0.8);
    expect(l.types.fire).toBeCloseTo(0.5);   // +0.8 campfire, -0.3 fountain
    expect(l.places).toContain('asdal/beach');
    expect(l.places).toContain('asdal/volcano');
    expect(typeMult('squirtle', l.types)).toBeCloseTo(1.8);
    expect(typeMult('vulpix', l.types)).toBeCloseTo(1.5);   // fire +0.8 -0.3
    expect(typeMult('snorunt', l.types)).toBeCloseTo(0.6);
  });
  it('only common and rare kinds, never 600족 or legends', () => {
    const h = newHome();
    for (const id of Object.keys(LURES)) h.placed.push({ id, map: FARM, x: 0, y: 0 });
    for (let k = 0; k < 24; k++) {
      for (const { def } of guestPool(lureOf(h), Date.UTC(2031, 5, 1) + k * H)) {
        expect(['common', 'rare']).toContain(wildTier(def));
        expect(isRare(def.sp)).toBe(false);
      }
    }
    expect(WILD.length).toBeGreaterThan(0);
  });
  it('guests come and go by the clock; a gift once', () => {
    const h = newHome();
    for (let k = 0; k < 14; k++) h.placed.push({ id: 'decor_g_flower_red', map: FARM, x: k, y: 10 });
    const tiles: [number, number][] = [[5, 11], [6, 11], [7, 11]];
    let seen = 0;
    for (let k = 0; k < 40; k++) seen += gardenGuests(h, Date.UTC(2031, 5, 1, 10) + k * 7 * 60_000, tiles, 3).length;
    expect(seen).toBeGreaterThan(10);
    const t = Date.UTC(2031, 5, 1, 10);
    expect(gardenGuests(h, t, tiles, 3)).toEqual(gardenGuests(h, t, tiles, 3));
    expect(guestGift('guest:x:0:1')).toEqual(guestGift('guest:x:0:1'));
    const m = meta();
    expect(takeGuestGift(m, 'guest:x:0:1')).not.toBeNull();
    expect(guestGiftTaken(m, 'guest:x:0:1')).toBe(true);
    expect(takeGuestGift(m, 'guest:x:0:1')).toBeNull();
  });
});

describe('밭 서리꾼', () => {
  it('odds: Dark / Fighting and strong pets lower it; guard abilities and the scarecrow block it', () => {
    const m = meta();
    expect(thiefOdds(m).p).toBe(THIEF_BASE);
    m.storage = { mons: [{ uid: 'a', species: 'umbreon', ability: 'synchronize' }] } as unknown as Meta['storage'];
    (m.home as HomeSave).pets = ['a'];
    expect(thiefOdds(m).p).toBeCloseTo(THIEF_BASE - 0.11);   // dark and BST 525
    m.storage!.mons[0]!.ability = 'pressure';
    expect(thiefOdds(m)).toMatchObject({ p: 0 });
    expect(thiefOdds(m).why).toContain(GUARD_ABILITIES.pressure);
    m.storage!.mons[0]!.ability = 'synchronize';
    (m.home as HomeSave).placed.push({ id: 'decor_g_scarecrow', map: FARM, x: 3, y: 3 });
    expect(thiefOdds(m).why).toBe('허수아비');
    expect(DECOR.decor_g_scarecrow?.forged).toBe(true);
  });
  it('takes at most one ripe tile once a day, never a growing one; chasing it drops one back', () => {
    // find a day where the roll lets it come (base odds)
    let done = false;
    for (let day = 0; day < 40 && !done; day++) {
      const m = meta({ wildSalt: day } as Partial<Meta>), h = m.home as HomeSave;
      const t0 = new Date(2031, 5, 1, 6).getTime() - 3 * 86400_000;
      const tr = ripen(h, P(0), t0);
      h.field[P(1)] = { t: 1 }; plant(h, P(1), 'leek', tr);   // growing: never taken
      const morning = new Date(new Date(tr).setHours(6, 0, 0, 0) + 86400_000).getTime();
      const r = thiefCheck(m, morning)!;
      expect(r).not.toBeNull();
      expect(thiefCheck(m, morning + H)).toBeNull();   // once a day
      if (r.i === undefined) continue;
      expect(r.i).toBe(P(0));
      expect(THIEVES).toContain(r.sp);
      expect(plotState(h, P(0), morning)).not.toBe('ripe');
      expect(h.field[P(1)]?.c).toBe('leek');
      expect(thiefHere(h, morning)).not.toBeNull();
      expect(thiefHere(h, new Date(morning).setHours(11))).toBeNull();
      expect(chaseThief(m)).toBe('leek');
      expect(thiefHere(h, morning)).toBeNull();
      done = true;
    }
    expect(done).toBe(true);
  });
});

describe('밀 · 풍차 · 빵', () => {
  it('flour needs the windmill; bread from flour', () => {
    expect(CROPS.wheat.seasons).toEqual(['spring', 'summer', 'autumn']);
    expect(RECIPES.flour.mill).toBe(true);
    const m = meta(), h = m.home as HomeSave;
    h.goods.wheat = 6;
    expect(startBatch(h, 'flour', 'wheat', Date.now())).toContain('풍차');
    expect(buyMill(m).ok).toBe(false);   // farm level
    h.xp = 1e6;
    expect(buyMill(m).ok).toBe(true);
    expect(m.tp).toBe(100000 - MILL_PRICE);
    expect(MILL_LEVEL).toBeGreaterThan(1);
    expect(startBatch(h, 'flour', 'wheat', Date.now())).toBe('');
    expect(productShown('flour')).toBe(!ART_PENDING.has('mill') && !ART_PENDING.has('wheat'));
    expect(productShown('jam')).toBe(true);
  });
  it('home-baked bread makes a sandwich last longer, the best loaf first', () => {
    const m = meta(), h = m.home as HomeSave;
    Object.assign(h.goods, { lettuce: 3, tomato: 3, mayo: 3, bread: 2 });
    h.stars = { bread: [0, 1] };
    expect(breadBonus(m)).toBe(20);
    const now = 1_000_000;
    expect(makeSandwich(m, 'blt', now)).toBe(true);
    expect(m.meal!.until).toBe(now + (MEAL_MIN + 20) * 60_000);
    expect(h.goods.bread).toBe(1);
    expect(breadBonus(m)).toBe(10);
    expect(makeSandwich(m, 'blt', now)).toBe(true);
    expect(m.meal!.until).toBe(now + (MEAL_MIN + 10) * 60_000);
    expect(breadBonus(m)).toBe(0);
    expect(makeSandwich(m, 'blt', now)).toBe(true);
    expect(m.meal!.until).toBe(now + MEAL_MIN * 60_000);
  });
});
