// 2026-12: more finds and ores (화산석 / 월장석, the Platinum plates), coal as fuel and a big coal order, copper for the
// farm (sprinklers), the pond (구리 미끼통) and the house (copper furniture).
import { describe, it, expect } from 'vitest';
import type { Meta } from '../src/game/types';
import { ORES, RECIPES, finishCraft, findRecipe } from '../src/game/forge';
import { FINDS } from '../src/game/dig';
import { pickOre, newVein, DEEP_ORE } from '../src/game/mine';
import { DECOR, buyDecor, homeOf, bagCount, startBatch, COAL_FUEL, newHome } from '../src/game/home';
import { decorOfDay } from '../src/game/bazaar';
import { GEARS, buyGear, gearTune, tackleOf, fishTune } from '../src/game/games/fishing';
import { orderById, BOARD } from '../src/game/forgeBoard';

const meta = (): Meta => ({ tp: 99999, works: { forge: { ore: { copper: 20, iron: 20, coal: 20, magma: 5, moon: 5, gem: 5, silver: 5 }, xp: 999, goods: [] } } } as unknown as Meta);

describe('minerals', () => {
  it('the deep rooms give 화산석 and 월장석 now and then; shallow veins never', () => {
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const deep = newVein(['silver', 'gem'], true, rnd), shallow = newVein(['iron', 'coal'], false, rnd);
    const n = 20000, got: Record<string, number> = {};
    for (let i = 0; i < n; i++) { const o = pickOre(deep, 0, rnd); got[o] = (got[o] ?? 0) + 1; }
    expect(got.magma! / n).toBeCloseTo(DEEP_ORE.magma, 1);
    expect(got.moon! / n).toBeCloseTo(DEEP_ORE.moon, 1);
    for (let i = 0; i < 2000; i++) expect(['iron', 'coal']).toContain(pickOre(shallow, 0, rnd));
    expect(ORES.magma.name).toBe('화산석');
    expect(RECIPES.filter(r => r.needs.magma || r.needs.moon).length).toBeGreaterThanOrEqual(4);
  });
  it('sixteen Platinum plates can be dug up', () => {
    expect(FINDS.filter(f => f.id.endsWith('_plate')).length).toBe(16);
  });
  it('copper: the sprinkler goes to the farm, the bait box to the tackle, the furniture only from the smithy', () => {
    const m = meta();
    finishCraft(m, findRecipe('copperspr')!, 1, () => 0.99);
    expect(bagCount(homeOf(m), 'spr')).toBe(1);
    expect(m.works!.forge!.ore.copper).toBe(16);
    expect(buyGear(m, 'baitbox')).toBe(false);                 // never sold
    finishCraft(m, findRecipe('baitbox')!, 1, () => 0.99);
    expect(tackleOf(m).gear).toContain('baitbox');
    expect(gearTune(fishTune({}), 1, 0, ['baitbox']).baitKeep).toBeCloseTo(0.25);
    expect(GEARS.baitbox.forged).toBe(true);
    expect(DECOR.decor_copper_lantern!.forged).toBe(true);
    expect(buyDecor(m, 'decor_weathervane').ok).toBe(false);
    for (let d = 0; d < 60; d++) expect(decorOfDay(d).some(id => DECOR[id]!.forged)).toBe(false);
    finishCraft(m, findRecipe('d_copper_lantern')!, 1, () => 0.99);
    expect(homeOf(m).decor.decor_copper_lantern).toBe(1);
  });
  it('coal: fuel for the 가공기 and a big coal order on the board', () => {
    const now = 1_000_000_000_000;
    const a = newHome(), b = newHome();
    for (const h of [a, b]) { h.level = 1; h.goods = { tartapple: 10 } as never; }
    expect(startBatch(a, 'jam' as never, 'tartapple' as never, now)).toBe('');
    expect(startBatch(b, 'jam' as never, 'tartapple' as never, now, {}, Math.random, true)).toBe('');
    expect((b.machines![0]!.end - now) / (a.machines![0]!.end - now)).toBeCloseTo(COAL_FUEL, 2);
    const o = orderById(`coal:0:${Math.floor(now / (BOARD.coal.every * 60_000))}`)!;
    expect(o.lines[0]!.ore).toBe('coal');
    expect(o.lines[0]!.n).toBeGreaterThanOrEqual(10);
  });
});
