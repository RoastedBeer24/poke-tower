import { describe, it, expect } from 'vitest';
import type { Meta } from '../src/game/types';
import { forgeOf, sell, sellsLeft, finishCraft, recipe, buyOre, tuning, smithSkills, RECIPES, SELL_PER_DAY, ordersToday, deliver, orderPay, finishRepair, startCraft, settleForge, canMake } from '../src/game/forge';
import { learnSkill, pointsIn, clearTree } from '../src/game/skills';

const meta = (xp = 0, tp = 5000): Meta => ({ tp, works: { forge: { ore: {}, xp, goods: [] } } } as unknown as Meta);

describe('forge skill tree', () => {
  it('gives one point per level and checks prerequisites', () => {
    const m = meta(8); // Lv.3
    expect(pointsIn(m, 'smith')).toBe(2);
    expect(learnSkill(m, 'smith', 'eye')).toBe(false);          // needs 안정된 손
    expect(learnSkill(m, 'smith', 'steady')).toBe(true);
    expect(learnSkill(m, 'smith', 'eye')).toBe(true);
    expect(learnSkill(m, 'smith', 'bellows')).toBe(false);      // no points left
    expect(tuning(smithSkills(m)).hitTol).toBeGreaterThan(tuning({}).hitTol);
    expect(clearTree(m, 'smith')).toBe(true);
    expect(pointsIn(m, 'smith')).toBe(2);
  });
  it('orders and repairs pay by the quality handed over', () => {
    const m = meta(130);
    const f = forgeOf(m);
    const { list } = ordersToday(m);
    const i = list.findIndex(o => !o.repair && o.min < 3);
    const o = list[i];
    for (const g of [0, 1, 2, 3]) f.goods.push({ id: o.recipe, g });
    for (let g = o.min; g < 3; g++) expect(orderPay(smithSkills(m), o, g + 1)).toBeGreaterThan(orderPay(smithSkills(m), o, g));
    const tp = m.tp ?? 0;
    expect(deliver(m, i, 3)).toBe(orderPay(smithSkills(m), o, 3));          // the 명품 one, chosen
    expect(m.tp).toBe(tp + orderPay(smithSkills(m), o, 3));
    expect(f.goods.some(x => x.id === o.recipe && x.g === 3)).toBe(false);
    expect(deliver(m, i)).toBe(0);                               // done
    const r = list.findIndex(x => x.repair);
    const low = finishRepair(m, r, 100).pay;                     // a perfect repair pays the 명품 rate
    expect(low).toBe(orderPay(smithSkills(m), list[r], 3));
  });
  it('the counter buys a limited number of goods a day', () => {
    const m = meta();
    const f = forgeOf(m);
    for (let i = 0; i < SELL_PER_DAY + 2; i++) f.goods.push({ id: 'nails', g: 1 });
    let n = 0;
    while (sell(m, 0)) n++;
    expect(n).toBe(SELL_PER_DAY);
    expect(sellsLeft(f, smithSkills(m))).toBe(0);
  });
  it('bulk adds held items, discount cheapens ore, thrifty may keep coal', () => {
    const m = meta(130);
    const f = forgeOf(m);
    m.skills = { v: 2, smith: { thrifty: 2, bulk: 1, discount: 2 } };
    f.ore = { coal: 4 };
    const r = finishCraft(m, recipe('f_charcoal'), 90, () => 0);
    expect(r.savedCoal).toBe(true);
    expect(f.ore.coal).toBe(4);
    expect(m.itemBag?.charcoal).toBe(4);
    buyOre(m, 'iron', 5);
    expect(m.tp).toBe(5000 - 5 * Math.round(25 * 0.8));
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

describe('smithy 2026-12: tools, facilities, furniture, the commission board', () => {
  it('upgrades the pickaxe: fee now, ores and the tier when the forging ends; the vein feels it', async () => {
    const { startTool, toolTier, toolBlock, findRecipe } = await import('../src/game/forge');
    const { veinSkills } = await import('../src/game/mine');
    const m = meta(30, 10000);
    expect(toolBlock(m, 'pickaxe')).toMatch(/곡괭이/);
    m.works!.flags = ['pickaxe'];
    expect(toolBlock(m, 'pickaxe')).toMatch(/광석/);
    forgeOf(m).ore = { iron: 5, coal: 3 };
    const r = startTool(m, 'pickaxe')!;
    expect(m.tp).toBe(7000);
    expect(forgeOf(m).pending?.recipe).toBe('t_pickaxe_1');
    expect(findRecipe('t_pickaxe_1')?.tool).toBe('pickaxe');
    const before = veinSkills(m).aim!;
    finishCraft(m, r, 10);
    expect(toolTier(m, 'pickaxe')).toBe(1);
    expect(forgeOf(m).ore.iron).toBe(0);
    expect(veinSkills(m).aim).toBe(before + 1);
  });
  it('a reload mid-upgrade still finishes it', async () => {
    const { startTool, toolTier } = await import('../src/game/forge');
    const m = meta(30, 10000);
    forgeOf(m).ore = { copper: 4, coal: 2 };
    startTool(m, 'can');
    expect(settleForge(m)).toMatch(/코덕물뿌리개/);
    expect(toolTier(m, 'can')).toBe(1);
  });
  it('furniture goes to the house', () => {
    const m = meta(30);
    forgeOf(m).ore = { iron: 2, coal: 1 };
    finishCraft(m, recipe('d_solid_board'), 50);
    expect(m.home?.decor.decor_solid_board).toBe(1);
  });
  it('smithy upgrades cost TP, need the level and change the knobs', async () => {
    const { buyFac, facBlock, smithTuning, sellsPerDay } = await import('../src/game/forge');
    const m = meta(0, 50000);
    expect(facBlock(m, 'anvil')).toMatch(/레벨/);
    expect(buyFac(m, 'bellows')).toBe(true);
    expect(m.tp).toBe(47000);
    expect(smithTuning(m).heatUp).toBeGreaterThan(tuning({}).heatUp);
    forgeOf(m).xp = 100;
    expect(buyFac(m, 'shelf')).toBe(true);
    expect(sellsPerDay({}, forgeOf(m).fac)).toBe(SELL_PER_DAY + 15);
  });
  it('the commission board pays once every line is delivered, then posts the next', async () => {
    const { bigNow, bigDeliver } = await import('../src/game/forge');
    const m = meta(30, 0);
    const b = bigNow(m);
    expect(b.lines.length).toBeGreaterThanOrEqual(1);
    for (const l of b.lines) for (let k = 0; k < l.n; k++) forgeOf(m).goods.push({ id: l.recipe, g: 3 });
    let paid = 0;
    b.lines.forEach((l, i) => { for (let k = 0; k < l.n; k++) paid += bigDeliver(m, i).done; });
    expect(paid).toBe(b.pay);
    expect(m.tp).toBe(b.pay);
    expect(forgeOf(m).big?.seq).toBe(1);
    expect(forgeOf(m).goods.length).toBe(0);
  });
});
