// 친구 선물: things leave at once, come back only when refused / cancelled here, a received gift pays once.
import { describe, it, expect } from 'vitest';
import type { Meta } from '../src/game/types';
import { homeOf, giveItem, haveGood } from '../src/game/home';
import { packGift, settleOut, receiveGift, giftProblem, waitingOut } from '../src/game/gifts';
import { checkGift } from '../../server/src/gift';

const fresh = (): Meta => ({ tp: 10_000, works: { forge: { ore: {}, xp: 0, goods: [] }, flags: [] } } as unknown as Meta);

describe('친구 선물', () => {
  it('takes TP at once and returns it only on a refusal or my own cancel', () => {
    const m = fresh();
    const g = packGift(m, 'friend', { kind: 'tp', item: 'tp', n: 3000 });
    if ('error' in g) throw new Error(g.error);
    expect(m.tp).toBe(7000);
    expect(waitingOut(m).length).toBe(1);
    settleOut(m, g.id, 'sent');
    expect(settleOut(m, g.id, 'cancelled')).toBe(false);   // cancelled on another device: no refund here
    expect(m.tp).toBe(7000);
    const h = packGift(m, 'friend', { kind: 'tp', item: 'tp', n: 1000 });
    if ('error' in h) throw new Error(h.error);
    expect(settleOut(m, h.id, 'cancelled', true)).toBe(true);
    expect(m.tp).toBe(7000);
    expect(settleOut(m, h.id, 'cancelled', true)).toBe(false);  // once
    expect(m.tp).toBe(7000);
  });
  it('goods and balls, with limits', () => {
    const m = fresh();
    giveItem(homeOf(m), 'good:honey', 3);
    m.catchBalls = { great: 2 };
    expect(giftProblem(m, { kind: 'good', item: 'honey', n: 4 })).toBeTruthy();
    expect(giftProblem(m, { kind: 'tp', item: 'tp', n: 50 })).toBeTruthy();
    const g = packGift(m, 'f', { kind: 'good', item: 'honey', n: 3 });
    if ('error' in g) throw new Error(g.error);
    expect(haveGood(homeOf(m), 'honey')).toBe(0);
    settleOut(m, g.id, 'refused');
    expect(haveGood(homeOf(m), 'honey')).toBe(3);
    const b = packGift(m, 'f', { kind: 'ball', item: 'great', n: 2 });
    expect('error' in b).toBe(false);
    expect(m.catchBalls.great).toBe(0);
  });
  it('a received gift pays once', () => {
    const m = fresh();
    const g = { id: 'abcdefgh12', from: 'x', note: '', at: 0, kind: 'ball' as const, item: 'ultra', n: 5 };
    expect(receiveGift(m, g)).toBe(true);
    expect(receiveGift(m, g)).toBe(false);
    expect(m.catchBalls?.ultra).toBe(5);
  });
  it('server shape check', () => {
    expect('error' in checkGift({ id: 'abcdefgh12', to: 'a', kind: 'tp', n: 500 })).toBe(false);
    expect('error' in checkGift({ id: 'abc', to: 'a', kind: 'tp', n: 500 })).toBe(true);
    expect('error' in checkGift({ id: 'abcdefgh12', to: 'a', kind: 'mon', item: 'x', n: 1 })).toBe(true);
    expect('error' in checkGift({ id: 'abcdefgh12', to: 'a', kind: 'ball', item: 'great', n: 1000 })).toBe(true);
  });
});
