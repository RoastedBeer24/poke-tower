// TP prices and effort values bought with TP (box).
import { describe, it, expect } from 'vitest';
import { itemBpPrice, moveBpPrice, canBuyMove, buyMove, abilityOptions, expandPrice, buyCandies, deposit, storageOf, buyEvs, setBoxEv, evBudget, EV_MAX_BUY } from '../src/game/storage';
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
    expect(canBuyMove('tm')).toBe(false);
    const m = createMon('garchomp', { level: 50, rng: new Rng(1) });
    const ab = abilityOptions(m);
    expect(ab.find(a => a.hidden)!.price).toBe(7500);
    expect(ab.find(a => !a.hidden)!.price).toBe(1000);
    const mt = meta();
    expect(buyMove(mt, m, 'earthquake', 'tm')).toBe(false);
    expect(buyCandies(mt, m, 5)).toBe(0);
    expect(mt.tp).toBe(100000);
  });
  it('new box Pokemon start with 0 EVs, buy 4 for 20 TP, spread freely within what was bought', () => {
    const mt = meta(10000);
    const caught = createMon('garchomp', { level: 50, rng: new Rng(2) });
    expect(evTotal(caught.evs)).toBeGreaterThan(0);
    deposit(mt, [caught]);
    const m = storageOf(mt).mons[0]!;
    expect(evTotal(m.evs)).toBe(0);
    expect(evBudget(m)).toBe(0);
    setBoxEv(m, 'atk', 252);
    expect(m.evs.atk).toBe(0); // nothing bought yet
    expect(buyEvs(mt, m, 10)).toBe(8); // rounded down to steps of 4
    expect(mt.tp).toBe(9960);
    setBoxEv(m, 'atk', 252);
    expect(m.evs.atk).toBe(8);
    expect(buyEvs(mt, m, 9999)).toBe(EV_MAX_BUY - 8);
    expect(mt.tp).toBe(10000 - (EV_MAX_BUY / 4) * 20);
    setBoxEv(m, 'atk', 252); setBoxEv(m, 'spe', 252); setBoxEv(m, 'hp', 252);
    expect(evTotal(m.evs)).toBe(EV_MAX_BUY);
    expect(m.evs.hp).toBe(4);
    setBoxEv(m, 'atk', 0); setBoxEv(m, 'def', 252);
    expect(m.evs.def).toBe(252);
  });
  it('Pokemon already in the box keep their EVs as bought', () => {
    const mt = meta();
    const old = createMon('garchomp', { level: 50, rng: new Rng(3) });
    (mt as { storage?: unknown }).storage = { capacity: 10, mons: [old] };
    storageOf(mt);
    expect(evBudget(old)).toBe(evTotal(old.evs));
    expect(evTotal(old.evs)).toBeGreaterThan(0);
  });
});
