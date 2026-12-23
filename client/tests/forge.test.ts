import { describe, it, expect } from 'vitest';
import type { Meta } from '../src/game/types';
import { forgeOf, sell, finishCraft, recipe, buyOre, tuning, smithSkills, RECIPES, salePrice, startCraft, settleForge, canMake, madeGoods, migrateForgeGoods, forgedId } from '../src/game/forge';
import { homeOf, giveItem, bagCount } from '../src/game/home';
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
  it('the shared board: the same orders for everyone, staggered, paid by the grade handed over', async () => {
    const { boardAt, orderById, deliverOrder, deliverBlock, finishJob, payOf, BOARD, KINDS } = await import('../src/game/forgeBoard');
    const t = Date.UTC(2026, 11, 21, 12, 0, 0);
    const b = boardAt(t);
    expect(b.length).toBe(KINDS.reduce((a, k) => a + BOARD[k].slots, 0));
    expect(b.length).toBeGreaterThanOrEqual(15);
    for (const o of b) {
      expect(orderById(o.id)).toEqual(o);                        // the id says it all (devices and the server agree)
      expect(o.ends).toBeGreaterThan(t);
      expect(o.ends - t).toBeLessThanOrEqual(BOARD[o.kind].every * 60_000);
      expect(o.pay).toBeGreaterThan(0);
    }
    expect(b.filter(o => o.kind === 'repair').every(o => o.ends - t <= 60_000)).toBe(true);
    expect(Math.max(...KINDS.map(k => BOARD[k].every))).toBeLessThanOrEqual(30);
    // A minute later only some orders changed.
    const later = boardAt(t + 60_000), same = later.filter(o => b.some(x => x.id === o.id)).length;
    expect(same).toBeGreaterThan(0);
    expect(same).toBeLessThan(b.length);
    expect(orderById('order:99:1')).toBeNull();
    expect(orderById('nope:0:1')).toBeNull();
    // Deliver an ordinary order with a 명품 piece: pays more than the grade asked.
    const m = meta(130, 0);
    const o = b.find(x => x.kind === 'order' && x.lines[0]!.min < 3)!;
    expect(deliverBlock(m, o, t)).toBe('물건 없음');
    giveItem(homeOf(m), forgedId(o.lines[0]!.recipe!, 3), 1);
    const pay = deliverOrder(m, o, t);
    expect(pay).toBeGreaterThan(payOf(m, o));
    expect(m.tp).toBe(pay);
    expect(deliverOrder(m, o, t)).toBe(0);                        // once
    expect(deliverBlock(m, o, t)).toBe('완료');
    expect(deliverBlock(m, o, o.ends)).toBe('내려갔어요');
    // A repair: a perfect one pays the 명품 rate, a poor one 40%.
    const r = b.find(x => x.kind === 'repair')!;
    const good = finishJob(m, r.id, 100);
    expect(good.ok).toBe(true);
    expect(finishJob(m, r.id, 100).pay).toBe(0);
    const r2 = b.filter(x => x.kind === 'repair')[1]!;
    expect(finishJob(m, r2.id, 0).pay).toBe(Math.round(payOf(m, r2) * 0.4));
    // No daily cap (owner's call, 2026-12).
    forgeOf(m).board = { day: forgeOf(m).board!.day, n: 999 };
    const o2 = b.find(x => x.kind === 'ore')!;
    forgeOf(m).ore[o2.lines[0]!.ore!] = 99;
    expect(deliverBlock(m, o2, t)).toBeNull();
  });
  it('held items and furniture orders take them from the bag / the house', async () => {
    const { orderById, deliverOrder } = await import('../src/game/forgeBoard');
    let held = null, decor = null;
    for (let e = 1; e < 400 && (!held || !decor); e++) {
      held ??= orderById(`held:0:${e}`)?.lines[0]!.recipe ? orderById(`held:0:${e}`) : null;
      decor ??= orderById(`decor:0:${e}`);
    }
    const m = meta(130, 0) as Meta;
    const hr = recipe(held!.lines[0]!.recipe!);
    m.itemBag = { [hr.held!]: held!.lines[0]!.n };
    expect(deliverOrder(m, held!, 0)).toBeGreaterThan(0);
    expect(m.itemBag[hr.held!]).toBe(0);
    const dr = recipe(decor!.lines[0]!.recipe!);
    const { newHome } = await import('../src/game/home');
    (m as { home: unknown }).home = { ...newHome(), decor: { [dr.decor!]: 1 }, placed: [{ id: dr.decor! }] } as never;
    expect(deliverOrder(m, decor!, 0)).toBe(0);                  // the placed one isn't handed over
    m.home!.decor[dr.decor!] = 2;
    expect(deliverOrder(m, decor!, 0)).toBeGreaterThan(0);
  });
  it('the counter buys any number of goods (no daily cap)', () => {
    const m = meta();
    const f = forgeOf(m);
    for (let i = 0; i < 200; i++) f.goods.push({ id: 'nails', g: 1 });
    migrateForgeGoods(m);                                         // old saves' pieces go to the shed
    expect(f.goods).toEqual([]);
    expect(madeGoods(m)).toEqual([{ id: 'nails', g: 1, n: 200 }]);
    giveItem(homeOf(m), forgedId('nails', 1), 5);                  // and some in the bag
    let n = 0;
    while (sell(m, 'nails', 1)) n++;
    expect(n).toBe(205);
    expect(bagCount(homeOf(m), forgedId('nails', 1))).toBe(0);
    expect(smithSkills(m)).toBeDefined();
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
    expect(madeGoods(meta)).toEqual([{ id: r.id, g: 0, n: 1 }]);
    expect(bagCount(homeOf(meta), forgedId(r.id, 0))).toBe(1);     // made pieces go into the bag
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
    expect(toolBlock(m, 'pickaxe')).toMatch(/사설 대장간/);
    forgeOf(m).home = 1;
    expect(toolBlock(m, 'pickaxe')).toMatch(/곡괭이/);
    m.works!.flags = ['tool:pickaxe'];
    expect(toolBlock(m, 'pickaxe')).toMatch(/광석/);
    forgeOf(m).ore = { iron: 20, coal: 12 };
    const r = startTool(m, 'pickaxe')!;
    expect(m.tp).toBe(9000);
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
    forgeOf(m).ore = { copper: 16, coal: 8 };
    forgeOf(m).home = 1;
    expect(startTool(m, 'can')).toBeNull(); // the can is bought at 노점 거리 first
    m.works!.flags = ['tool:can'];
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
    const { buyFac, facBlock, smithTuning } = await import('../src/game/forge');
    const m = meta(0, 50000);
    expect(facBlock(m, 'bellows')).toMatch(/사설 대장간/);
    forgeOf(m).home = 1;
    expect(facBlock(m, 'anvil')).toMatch(/레벨/);
    expect(facBlock(m, 'bellows')).toBe('광석이 모자라요.');             // TP + ore (2026-12)
    forgeOf(m).ore = { copper: 40, iron: 10, coal: 30 };
    expect(buyFac(m, 'bellows')).toBe(true);
    expect(m.tp).toBe(49000);
    expect(forgeOf(m).ore).toMatchObject({ copper: 10, coal: 0 });
    expect(smithTuning(m).heatUp).toBeGreaterThan(tuning({}).heatUp);
    expect(smithTuning(m, 'town').heatUp).toBe(tuning({}).heatUp);   // the upgrades work only at home
    expect(buyFac(m, 'bellows')).toBe(false);                         // step 2 needs the enlarged smithy
    forgeOf(m).xp = 100;
    expect(buyFac(m, 'shelf')).toBe(false);                          // ore again
    forgeOf(m).ore = { copper: 30, iron: 15 };
    expect(buyFac(m, 'shelf')).toBe(true);
    expect(salePrice(recipe('nails'), 1, {}, forgeOf(m).fac)).toBeGreaterThan(salePrice(recipe('nails'), 1));
  });
  it('the plaza makes the basics only; the private smithy is bought and enlarged; old upgrades bring it', async () => {
    const { placeBlock, buySmithy, smithyBlock, migrateForge, SMITHIES, TOWN_MAX_LEVEL } = await import('../src/game/forge');
    const m = meta(100, 500000);
    const basic = RECIPES.find(r => r.level <= TOWN_MAX_LEVEL)!, fine = RECIPES.find(r => r.level > TOWN_MAX_LEVEL && r.level <= SMITHIES[0]!.maxLevel)!;
    const top = RECIPES.find(r => r.level > SMITHIES[0]!.maxLevel)!;
    expect(placeBlock(m, basic, 'town')).toBeNull();
    expect(placeBlock(m, fine, 'town')).toMatch(/사설 대장간/);
    expect(placeBlock(m, fine, 'home')).toMatch(/사설 대장간/);
    expect(smithyBlock(m)).toBe('광석이 모자라요.');                  // the first one costs ore, not TP
    forgeOf(m).ore = { copper: 60, iron: 50, coal: 50 };
    expect(buySmithy(m)).toBe(true);
    expect(m.tp).toBe(500000);
    expect(forgeOf(m).ore).toMatchObject({ copper: 10, iron: 0, coal: 0 });
    expect(placeBlock(m, fine, 'home')).toBeNull();
    expect(placeBlock(m, top, 'home')).toMatch(/증축|명장/);
    expect(meta(0, 1e6).works && smithyBlock(meta(0, 1e6))).toMatch(/레벨/);
    const old = meta(30, 0);
    forgeOf(old).fac = { bellows: 2, anvil: 1 };
    migrateForge(old);
    expect(forgeOf(old).home).toBe(2);
    migrateForge(old);
    expect(forgeOf(old).home).toBe(2);
  });
  it('담금질액, the oil trough, 담금질의달인 and the board cut', async () => {
    const { buyLiquid, chooseLiquid, liquidCount, brewHerbal, smithTuning, finishCraft: fc } = await import('../src/game/forge');
    const { BOARD_CUT } = await import('../src/game/forgeBoard');
    expect(BOARD_CUT).toBeLessThan(1);
    const m = { tp: 10000, works: { forge: { ore: { iron: 99, coal: 99, copper: 99 }, xp: 0, goods: [], home: 3, fac: { trough: 3 } } } } as unknown as Meta;
    const base = smithTuning(m, 'home');
    expect(base.soak).toBeLessThan(0.5);                          // the oil trough: a short quench
    expect(base.masterAt).toBe(83);                               // and the 명품 line 2 lower
    expect(smithTuning(m, 'town').soak).toBe(1.2);                // the town smithy has no trough
    expect(buyLiquid(m, 'salt', 2)).toBe(true);
    expect(m.tp).toBe(10000 - 100);
    chooseLiquid(m, 'salt');
    expect(smithTuning(m, 'home', true).qBonus).toBe(base.qBonus + 3);
    const r = RECIPES.find(x => !x.key && !x.held && !x.decor && !x.tool && x.level <= 0)!;
    expect(fc(m, r, 50, () => 0.5, 'home').liquid).toBe('salt');
    expect(liquidCount(m, 'salt')).toBe(1);
    expect(brewHerbal(m)).toBe(false);                            // no basil yet
    giveItem(homeOf(m), 'good:basil', 3);
    expect(brewHerbal(m)).toBe(true);
    expect(liquidCount(m, 'herbal')).toBe(1);
    m.skills = { v: 2, smith: { quench: 2, quenchmaster: 1 } } as never;
    const res = fc(m, r, 100, () => 0, 'home');                   // a 명품 and the roll comes up
    expect(res.g).toBe(3);
    expect(res.twice).toBe(true);
    expect(madeGoods(m).find(x => x.id === r.id && x.g === 3)?.n).toBe(2);
  });
  it('주괴: high-grade recipes ask for bars, the anvil beats them, the furnace smelts them', async () => {
    const { INGOT_LEVEL, isBar, findRecipe, smeltBlock, startSmelt, collectSmelt, smeltMs, toolRecipe } = await import('../src/game/forge');
    const { newRun, scoreOf } = await import('../src/game/forgeGame');
    for (const r of RECIPES) {
      const metals = Object.keys(r.needs).filter(o => ['iron', 'copper', 'silver', 'gold'].includes(o));
      if (r.level >= INGOT_LEVEL) expect(metals, r.id).toEqual([]);           // no raw metal in a high-grade piece
    }
    expect(recipe('sword').needs).toEqual({ bar_iron: 2, coal: 2 });
    expect(toolRecipe('pickaxe', 2)!.needs.bar_gold).toBe(2);
    expect(toolRecipe('pickaxe', 1)!.needs.iron).toBe(20);                 // a low tier keeps raw ore
    const bar = findRecipe('bar_iron')!;
    expect(bar.bar && isBar(bar.bar)).toBe(true);
    const m = { tp: 0, works: { forge: { ore: { iron: 10, coal: 10 }, xp: 0, goods: [] } } } as unknown as Meta;
    expect(finishCraft(m, bar, 100, () => 0.5, 'town').n).toBe(2);         // a 명품 bar = two
    expect(forgeOf(m).ore).toMatchObject({ iron: 8, coal: 9, bar_iron: 2 });
    expect(finishCraft(m, bar, 30, () => 0.5, 'town').n).toBe(1);
    expect(newRun(bar).bar).toBe(true);
    expect(scoreOf(newRun(bar)).q).toBeGreaterThanOrEqual(0);
    // the furnace
    expect(smeltBlock(m, 'iron', 2)).toContain('제련로');
    forgeOf(m).home = 1; forgeOf(m).fac = { furnace: 1 };
    expect(smeltBlock(m, 'iron', 4)).toContain('모자라');                  // 8 iron needed, 6 left
    expect(startSmelt(m, 'iron', 3, 1000)).toBe(true);
    expect(forgeOf(m).ore).toMatchObject({ iron: 0, coal: 5 });
    expect(smeltBlock(m, 'iron', 1)).not.toBeNull();                       // one slot at step 1
    expect(collectSmelt(m, 1000 + smeltMs(m, 'iron', 3) - 1)).toEqual([]);
    expect(collectSmelt(m, 1000 + smeltMs(m, 'iron', 3))).toEqual([['bar_iron', 3]]);
    expect(forgeOf(m).ore.bar_iron).toBe(6);
    expect(forgeOf(m).smelt).toBeUndefined();
  });
});

describe('육성 비교', () => {
  it('speed benchmarks at Lv.50', async () => {
    const { speedAt, speedMarks } = await import('../src/game/storage');
    expect(speedAt(100)).toBe(167);           // 최속 100족
    expect(speedAt(100, 50, true, false)).toBe(152);
    expect(speedAt(130)).toBe(200);
    const m = speedMarks(168);
    expect(m.fast.beat).toBe(100);
    expect(m.fast.lose).toBe(102);
  });
});
