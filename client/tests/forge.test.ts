import { describe, it, expect } from 'vitest';
import type { Meta } from '../src/game/types';
import { forgeOf, learn, skillPoints, resetSkills, sell, sellsLeft, finishCraft, recipe, buyOre, tuning, RECIPES, SELL_PER_DAY, ordersToday, deliver, orderPay, finishRepair, startCraft, settleForge, canMake } from '../src/game/forge';

const meta = (xp = 0, tp = 5000): Meta => ({ tp, works: { forge: { ore: {}, xp, goods: [] } } } as unknown as Meta);

describe('forge skill tree', () => {
  it('gives one point per level and checks prerequisites', () => {
    const m = meta(8); // level 2
    expect(skillPoints(forgeOf(m))).toBe(2);
    expect(learn(m, 'eye')).toBe(false);          // needs 안정된 손
    expect(learn(m, 'steady')).toBe(true);
    expect(learn(m, 'eye')).toBe(true);
    expect(learn(m, 'bellows')).toBe(false);      // no points left
    expect(tuning(forgeOf(m)).perfect).toBeGreaterThan(0.06);
    expect(resetSkills(m)).toBe(true);
    expect(skillPoints(forgeOf(m))).toBe(2);
    expect(m.tp).toBe(4000);
  });
  it('orders and repairs pay by the quality handed over', () => {
    const m = meta(130);
    const f = forgeOf(m);
    const { list } = ordersToday(m);
    const i = list.findIndex(o => !o.repair && o.min < 3);
    const o = list[i];
    for (const g of [0, 1, 2, 3]) f.goods.push({ id: o.recipe, g });
    for (let g = o.min; g < 3; g++) expect(orderPay(f, o, g + 1)).toBeGreaterThan(orderPay(f, o, g));
    const tp = m.tp ?? 0;
    expect(deliver(m, i, 3)).toBe(orderPay(f, o, 3));          // the 명품 one, chosen
    expect(m.tp).toBe(tp + orderPay(f, o, 3));
    expect(f.goods.some(x => x.id === o.recipe && x.g === 3)).toBe(false);
    expect(deliver(m, i)).toBe(0);                               // done
    const r = list.findIndex(x => x.repair);
    const low = finishRepair(m, r, 100).pay;                     // a perfect repair pays the 명품 rate
    expect(low).toBe(orderPay(f, list[r], 3));
  });
  it('the counter buys a limited number of goods a day', () => {
    const m = meta();
    const f = forgeOf(m);
    for (let i = 0; i < SELL_PER_DAY + 2; i++) f.goods.push({ id: 'nails', g: 1 });
    let n = 0;
    while (sell(m, 0)) n++;
    expect(n).toBe(SELL_PER_DAY);
    expect(sellsLeft(f)).toBe(0);
  });
  it('bulk adds held items, discount cheapens ore, thrifty may keep coal', () => {
    const m = meta(130);
    const f = forgeOf(m);
    f.skills = { thrifty: 2, bulk: 1, discount: 1 };
    f.ore = { coal: 4 };
    const r = finishCraft(m, recipe('f_charcoal'), 90, () => 0);
    expect(r.savedCoal).toBe(true);
    expect(f.ore.coal).toBe(4);
    expect(m.itemBag?.charcoal).toBe(4);
    buyOre(m, 'iron', 5);
    expect(m.tp).toBe(5000 - 100);
  });
  it('held recipes are named from the item table', () => {
    for (const r of RECIPES.filter(r => r.held)) expect(r.name).not.toMatch(/^[a-z]/);
  });

  it('a piece left on the anvil by a reload is finished at the lowest quality (no re-rolling)', () => {
    const meta = { works: { forge: { ore: { iron: 9, coal: 9, copper: 9 }, xp: 0, goods: [] } } } as unknown as Meta;
    const r = RECIPES.find(x => !x.key && !x.held && x.level <= 0 && canMake(meta.works!.forge!, x))!;
    startCraft(meta, r);
    expect(settleForge(meta)).toMatch(/마무리/);
    expect(meta.works!.forge!.goods).toEqual([{ id: r.id, g: 0 }]);
    expect(meta.works!.forge!.pending).toBeUndefined();
    expect(settleForge(meta)).toBeNull();
    startCraft(meta, r);
    finishCraft(meta, r, 100);
    expect(settleForge(meta)).toBeNull(); // finished normally: nothing left
  });
});
