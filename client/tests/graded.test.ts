// 은별 / 금별 crops are items of their own (owner's call, 2026-12): bag stacks, shed rows, shipping, gifts, cloud merges.
import { describe, it, expect } from 'vitest';
import { emptyMeta } from '../src/ui/save';
import {
  homeOf, itemKind, itemName, goodId, giveItem, bagCount, bagTake, bagOf, toShed, fromShed, shedCount, shedGoods, haveGood, takeGood, heldItem, spendItem,
  ship, shipBag, shipWorth, shipPrice, starsOf, fillCask, HOTBAR, STAR_PAY, type HomeSave,
} from '../src/game/home';
import { fixHomeMerge } from '../src/game/homeSync';
import { mergeSaves } from '../src/game/saveSync';
import { breadBonus } from '../src/game/sandwich';
import { packGift, giftName, giftable, goodGiftKey } from '../src/game/gifts';
import { checkGift } from '../../server/src/gift';

const meta = () => { const m = emptyMeta(); m.tp = 0; homeOf(m); return m; };
describe('은별 · 금별 = separate items', () => {
  it('ids and names', () => {
    expect(itemKind('good:leek')).toEqual({ kind: 'good', key: 'leek', star: 0 });
    expect(itemKind('good:leek+2')).toEqual({ kind: 'good', key: 'leek', star: 2 });
    expect(itemKind('good:leek+3')).toBeNull(); expect(itemKind('good:nothing+1')).toBeNull();
    expect(itemName('good:tomato+2')).toBe('금별 토마토'); expect(itemName('good:tomato+1')).toBe('은별 토마토'); expect(itemName('good:tomato')).toBe('토마토');
  });
  it('each grade has its own bag stack and shed count, moved by any amount', () => {
    const h = homeOf(meta());
    for (const st of [0, 1, 2] as const) expect(giveItem(h, goodId('leek', st), 10 + st)).toBeTruthy;
    const slots = bagOf(h).filter(x => x?.id.startsWith('good:leek')); expect(slots.length).toBe(3);
    const at = bagOf(h).findIndex(x => x?.id === 'good:leek+2');
    expect(toShed(h, at, 5)).toBe(5); expect(bagCount(h, 'good:leek+2')).toBe(7);
    expect(shedCount(h, 'good:leek+2')).toBe(5); expect(shedCount(h, 'good:leek')).toBe(0); expect(starsOf(h, 'leek')).toEqual([0, 5]); expect(h.goods.leek).toBe(5);
    expect(fromShed(h, 'good:leek', 3)).toBe(0); expect(fromShed(h, 'good:leek+2', 2)).toBe(2); expect(shedGoods(h)).toEqual({ 'good:leek+2': 3 });
    expect(haveGood(h, 'leek')).toBe(10 + 11 + 12);
    // cooking and processing: ordinary, then silver, then gold
    expect(takeGood(h, 'leek', 15)).toBe(15); expect([0, 1, 2].map(st => heldItem(h, goodId('leek', st)))).toEqual([0, 6, 12]);
    expect(takeGood(h, 'leek', 99)).toBe(18); expect(h.stars?.leek).toBeUndefined(); expect(h.goods.leek).toBeUndefined();
  });
  it('ships the chosen number of each grade at its price', () => {
    const m = meta(), h = homeOf(m), p = shipPrice(m, 'tomato');
    giveItem(h, 'good:tomato', 4); giveItem(h, 'good:tomato+1', 4); giveItem(h, 'good:tomato+2', 4);
    const cart = { 'good:tomato': 1, 'good:tomato+1': 2, 'good:tomato+2': 0 };
    const worth = Math.round(p * (1 + 2 * STAR_PAY[1]!)); expect(shipWorth(m, cart)).toBe(worth);
    expect(ship(m, cart)[0]).toBe(worth); expect(m.tp).toBe(worth); expect(h.shipped!.tomato).toBe(3);
    expect([0, 1, 2].map(st => heldItem(h, goodId('tomato', st)))).toEqual([3, 2, 4]);
    expect(ship(m, { 'good:tomato+2': 99, 'good:leek': 5 } as never)[0]).toBe(Math.round(p * 4 * STAR_PAY[2]!));
    const b = bagOf(h); b.fill(null); b[HOTBAR] = { id: 'good:tomato+2', n: 2 }; b[HOTBAR + 1] = { id: 'good:tomato', n: 1 };
    expect(shipBag(m)).toBe(Math.round(p * (2 * STAR_PAY[2]! + 1)));
  });
  it('casks take ordinary ones only; gold bread is seen in the bag', () => {
    const m = meta(), h = homeOf(m); h.casks = 1;
    giveItem(h, 'good:jam+1', 5); expect(fillCask(h, 0, 'jam', 5, 1e12)).not.toBe('');
    giveItem(h, 'good:jam', 3); expect(fillCask(h, 0, 'jam', 5, 1e12)).toBe(''); expect(heldItem(h, 'good:jam+1')).toBe(5); expect(heldItem(h, 'good:jam')).toBe(0);
    giveItem(h, 'good:bread', 1); const plain = breadBonus(m); giveItem(h, 'good:bread+2', 1); expect(breadBonus(m)).toBeGreaterThan(plain);
  });
  it('gifts keep the grade and pass the server check', () => {
    const m = meta(), h = homeOf(m); giveItem(h, 'good:leek+2', 3); giveItem(h, 'good:leek', 3);
    const item = goodGiftKey('good:leek+2'); expect(giftable(m, 'good', item)).toBe(3); expect(giftName({ kind: 'good', item, n: 2 })).toBe('금별 대파 2개');
    expect('error' in checkGift({ id: 'abcdefgh1', to: 'friend', kind: 'good', item, n: 2, note: '' })).toBe(false);
    expect(typeof packGift).toBe('function'); expect(spendItem(h, 'good:leek+2', 2)).toBe(2); expect(heldItem(h, 'good:leek')).toBe(3);
  });
  it('a merge adds up what each device did to each grade', () => {
    const base = meta(); giveItem(homeOf(base), 'good:leek+2', 2); homeOf(base).goods.leek = 10; homeOf(base).stars = { leek: [3, 2] };
    const a = structuredClone(base), b = structuredClone(base);
    spendItem(homeOf(a), 'good:leek+2', 3);                       // the shed's two and one of the bag's
    homeOf(b).goods.leek = 14; homeOf(b).stars = { leek: [5, 4] }; // four more came in, two of each grade
    const wrap = (m: typeof base, t: number) => ({ meta: m, lastPlayed: t, savedAt: t } as never);
    const r = mergeSaves(wrap(base, 1), wrap(a, 2), wrap(b, 3)) as unknown as { slot?: { meta: typeof base }; meta?: typeof base };
    const h = homeOf((r.slot ?? r as { meta: typeof base }).meta!);
    expect(starsOf(h, 'leek')).toEqual([5, 2]); expect(h.goods.leek).toBe(12); expect(bagCount(h, 'good:leek+2')).toBe(1);
  });
  it('the same crop picked on both devices counts once, the better pick kept', () => {
    const base = meta(), a = structuredClone(base), b = structuredClone(base), id = 500;
    const pick = (m: typeof base, st: 0 | 2, n: number) => { const h = homeOf(m); h.field[id] = { t: 1, e: 9, k: { s: 5, n: 0, g: 'leek', q: n, x: 3, ...(st ? { st } : {}) } } as never; h.xp = 3; giveItem(h, goodId('leek', st), n); };
    pick(a, 0, 1); pick(b, 2, 2);
    const m = structuredClone(b); fixHomeMerge({ meta: base }, { meta: a }, { meta: b }, { meta: m }, false);
    const h = m.home as HomeSave; expect(bagCount(h, 'good:leek+2')).toBe(2); expect(bagCount(h, 'good:leek')).toBe(0); expect(bagTake(h, 'good:leek', 1)).toBe(0);
  });
});
