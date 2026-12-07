// TP prices and Champions-style stat points bought with TP (box).
import { describe, it, expect } from 'vitest';
import { itemBpPrice, moveBpPrice, canBuyMove, buyMove, abilityOptions, expandPrice, buyCandies, deposit, storageOf, buySp, setSp, spBudget, spUsed, SP_TOTAL } from '../src/game/storage';
import { createMon, evTotal } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import type { Meta } from '../src/game/types';

const meta = (tp = 100000) => ({ tp, caught: [], starters: [], eggMoves: [] } as unknown as Meta);

describe('TP prices', () => {
  it('fixed prices', () => {
    expect(itemBpPrice('charizarditex')).toBe(10000);
    expect(itemBpPrice('firiumz')).toBe(7500);
    expect(itemBpPrice('leftovers')).toBe(1000);
    expect(expandPrice()).toBe(2500);
    expect(moveBpPrice('x', 'egg')).toBe(2500);
    expect(moveBpPrice('x', 'level')).toBe(0);
    expect(canBuyMove('tm')).toBe(true);
    expect(moveBpPrice('x', 'tm')).toBe(2500);
    const m = createMon('garchomp', { level: 50, rng: new Rng(1) });
    const ab = abilityOptions(m);
    expect(ab.find(a => a.hidden)!.price).toBe(7500);
    expect(ab.find(a => !a.hidden)!.price).toBe(1000);
    const mt = meta();
    expect(buyMove(mt, m, 'stealthrock', 'tm')).toBe(true);
    expect(mt.tp).toBe(97500);
    mt.tp = 100000;
    expect(buyCandies(mt, m, 5)).toBe(0);
    expect(mt.tp).toBe(100000);
  });
  it('new box Pokemon start with 0 stat points, buy them for 50 TP each, 66 in all, 32 per stat', () => {
    const mt = meta(10000);
    const caught = createMon('garchomp', { level: 50, rng: new Rng(2) });
    expect(evTotal(caught.evs)).toBeGreaterThan(0);
    deposit(mt, [caught]);
    const m = storageOf(mt).mons[0]!;
    expect(evTotal(m.evs)).toBe(0);
    expect(spBudget(m)).toBe(0);
    setSp(m, 'atk', 32);
    expect(m.evs.atk).toBe(0); // nothing bought yet
    expect(buySp(mt, m, 10)).toBe(10);
    expect(mt.tp).toBe(9500);
    setSp(m, 'atk', 40);
    expect(m.sp?.atk).toBe(10);
    expect(m.evs.atk).toBe(76);
    expect(buySp(mt, m, 9999)).toBe(SP_TOTAL - 10);
    expect(mt.tp).toBe(10000 - SP_TOTAL * 50);
    setSp(m, 'atk', 99); setSp(m, 'spe', 32); setSp(m, 'hp', 32);
    expect(m.sp?.atk).toBe(32);
    expect(m.evs.atk).toBe(252);
    expect(m.sp?.hp).toBe(2);
    expect(spUsed(m)).toBe(SP_TOTAL);
    setSp(m, 'atk', 0); setSp(m, 'def', 32);
    expect(m.evs.def).toBe(252);
  });
});
