// BP prices and effort values bought with BP (external box).
import { describe, it, expect } from 'vitest';
import { itemBpPrice, moveBpPrice, canBuyMove, buyMove, abilityOptions, expandPrice, buyCandies, deposit, storageOf, buyEvs, setBoxEv, evBudget, EV_MAX_BUY } from '../src/game/storage';
import { createMon, evTotal } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import type { Meta } from '../src/game/types';

const meta = (bp = 100000) => ({ bp, caught: [], starters: [], eggMoves: [] } as unknown as Meta);

describe('BP prices', () => {
  it('fixed prices', () => {
    expect(itemBpPrice('charizarditex')).toBe(1000);
    expect(itemBpPrice('firiumz')).toBe(750);
    expect(itemBpPrice('leftovers')).toBe(100);
    expect(expandPrice()).toBe(250);
    expect(moveBpPrice('x', 'egg')).toBe(250);
    expect(moveBpPrice('x', 'level')).toBe(0);
    expect(canBuyMove('tm')).toBe(false);
    const m = createMon('garchomp', { level: 50, rng: new Rng(1) });
    const ab = abilityOptions(m);
    expect(ab.find(a => a.hidden)!.price).toBe(750);
    expect(ab.find(a => !a.hidden)!.price).toBe(100);
    const mt = meta();
    expect(buyMove(mt, m, 'earthquake', 'tm')).toBe(false);
    expect(buyCandies(mt, m, 5)).toBe(0);
    expect(mt.bp).toBe(100000);
  });
  it('new box Pokemon start with 0 EVs, buy 4 for 2 BP, spread freely within what was bought', () => {
    const mt = meta(1000);
    const caught = createMon('garchomp', { level: 50, rng: new Rng(2) });
    expect(evTotal(caught.evs)).toBeGreaterThan(0);
    deposit(mt, [caught]);
    const m = storageOf(mt).mons[0]!;
    expect(evTotal(m.evs)).toBe(0);
    expect(evBudget(m)).toBe(0);
    setBoxEv(m, 'atk', 252);
    expect(m.evs.atk).toBe(0); // nothing bought yet
    expect(buyEvs(mt, m, 10)).toBe(8); // rounded down to steps of 4
    expect(mt.bp).toBe(996);
    setBoxEv(m, 'atk', 252);
    expect(m.evs.atk).toBe(8);
    expect(buyEvs(mt, m, 9999)).toBe(EV_MAX_BUY - 8);
    expect(mt.bp).toBe(1000 - EV_MAX_BUY / 2);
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

describe('알기술 해금 removed (save v4)', () => {
  it('refunds the BP spent and drops egg moves from saved starter sets', async () => {
    const { migrate } = await import('../src/ui/save');
    const { eggMovePrice } = await import('../src/game/meta');
    const slot = { version: 3, character: {}, meta: { bp: 10, caught: [], eggMoves: ['bulbasaur'], starterPrefs: { bulbasaur: { moves: ['tackle', 'petaldance', 'growl'] } } } } as never;
    const out = migrate(slot) as unknown as { meta: { bp: number; eggMoves: string[]; starterPrefs: Record<string, { moves: string[] }> } };
    expect(out.meta.bp).toBe(10 + eggMovePrice('bulbasaur'));
    expect(out.meta.eggMoves).toEqual([]);
    expect(out.meta.starterPrefs.bulbasaur.moves).toEqual(['tackle', 'growl']);
  });
});
