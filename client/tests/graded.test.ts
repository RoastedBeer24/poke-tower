// 은별 / 금별 crops are items of their own (owner's call, 2026-12): bag stacks, shed rows, shipping, gifts, cloud merges.
import { describe, it, expect } from 'vitest';
import { emptyMeta } from '../src/ui/save';
import {
  homeOf, itemKind, itemName, giveItem, heldItem, spendItem
} from '../src/game/home';
import { packGift, giftName, giftable, goodGiftKey } from '../src/game/gifts';
import { checkGift } from '../../server/src/gift';

const meta = () => { const m = emptyMeta(); m.tp = 0; homeOf(m); return m; };
describe('은별 · 금별 = separate items', () => {
  it('ids and names', () => {
    expect(itemKind('good:leek')).toEqual({ kind: 'good', key: 'leek', star: 0 });
    expect(itemKind('good:leek+2')).toEqual({ kind: 'good', key: 'leek', star: 2 });
    expect(itemKind('good:leek+3')).toEqual({ kind: 'good', key: 'leek', star: 3 }); expect(itemKind('good:leek+4')).toBeNull(); expect(itemKind('good:nothing+1')).toBeNull();
    expect(itemName('good:tomato+3')).toBe('프리즘별 토마토'); expect(itemName('good:tomato+2')).toBe('금별 토마토'); expect(itemName('good:tomato+1')).toBe('은별 토마토'); expect(itemName('good:tomato')).toBe('토마토');
  });
  it('gifts keep the grade and pass the server check', () => {
    const m = meta(), h = homeOf(m); giveItem(h, 'good:leek+2', 3); giveItem(h, 'good:leek', 3);
    const item = goodGiftKey('good:leek+2'); expect(giftable(m, 'good', item)).toBe(3); expect(giftName({ kind: 'good', item, n: 2 })).toBe('금별 대파 2개');
    expect('error' in checkGift({ id: 'abcdefgh1', to: 'friend', kind: 'good', item, n: 2, note: '' })).toBe(false);
    expect(typeof packGift).toBe('function'); expect(spendItem(h, 'good:leek+2', 2)).toBe(2); expect(heldItem(h, 'good:leek')).toBe(3);
  });
});
