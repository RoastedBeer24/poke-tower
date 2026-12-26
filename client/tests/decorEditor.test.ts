import { describe, it, expect } from 'vitest';
import { newHome, layOut, layoutOf, keepLayout, decorHave, decorFree, placeDecor, takeDecor, flipDecor, decorPlaces, FARM, GREEN, LAYOUTS, giveItem, bagCount } from '../src/game/home';
import { KEEP } from '../src/game/farmLife';
import { emptyMeta } from '../src/ui/save';
import { mergeSaves } from '../src/game/saveSync';

const D = 'pikachu_doll', R = 'asdal/home_cabin';
describe('마우스 꾸미기', () => {
  it('kept arrangements come back with their turns; pieces no longer owned or blocked are skipped', () => {
    const h = newHome(); h.decor = { [D]: 2, big_rhydon_doll: 1 };
    placeDecor(h, D, R, 2, 3); placeDecor(h, D, R, 4, 3); placeDecor(h, 'big_rhydon_doll', R, 5, 5); flipDecor(h, R, 4, 3);
    const was = layoutOf(h, R);
    keepLayout(h, R, 0, 5); keepLayout(h, R, LAYOUTS, 5);
    expect(Object.keys(h.layouts!)).toEqual([`${R}:0`]);
    expect(layOut(h, R, [])).toBe(0); expect(h.placed).toHaveLength(0); expect(decorFree(h, D)).toBe(2);
    expect(layOut(h, R, h.layouts![`${R}:0`]!.p)).toBe(0); expect(layoutOf(h, R)).toEqual(was);
    layOut(h, R, []); h.decor[D] = 1; placeDecor(h, D, FARM, 1, 1);
    expect(layOut(h, R, was)).toBe(2);            // both dolls: the only one left is on the farm
    expect(layoutOf(h, R).filter(p => p.id === 'big_rhydon_doll')).toHaveLength(1);
    expect(layOut(h, R, was, (_i, x) => (x === 5 ? '막힘' : ''))).toBe(3);
    expect(h.placed.length).toBe(1);
  });
  it('the shed is used before the bag, and never more pieces than owned', () => {
    const h = newHome(); h.decor = { [D]: 1 }; giveItem(h, `decor:${D}` as never, 1);
    expect(decorHave(h, D)).toBe(2);
    placeDecor(h, D, R, 1, 3, true); expect(bagCount(h, `decor:${D}` as never)).toBe(1);
    placeDecor(h, D, R, 2, 3, true); expect(bagCount(h, `decor:${D}` as never)).toBe(0);
    expect(placeDecor(h, D, R, 3, 3, true)).toBe(false); expect(decorHave(h, D)).toBe(0);
    takeDecor(h, R, 1, 3); expect(decorHave(h, D)).toBe(1);
  });
  it('a memorial frame keeps whose it is', () => {
    const h = newHome(); h.decor = { [KEEP]: 2 }; h.keeps = [{ id: 'a', who: 'A' }, { id: 'b', who: 'B' }] as never;
    placeDecor(h, KEEP, R, 1, 3); placeDecor(h, KEEP, R, 2, 3);
    const l = layoutOf(h, R).reverse();
    layOut(h, R, l); expect(layoutOf(h, R)).toEqual(l);
  });
  it('places by house level and greenhouse; two devices keep both slots', () => {
    const h = newHome(); expect(decorPlaces(h).map(p => p[0])).toEqual([FARM, R]);
    h.level = 2; h.green = 1; expect(decorPlaces(h).map(p => p[0])).toEqual([FARM, 'asdal/home_1f2', 'asdal/home_2f', GREEN]);
    const s = { version: 5, at: 1, character: { name: 'a' }, meta: { ...emptyMeta(), home: newHome() } } as never as { meta: { home: ReturnType<typeof newHome> } };
    const a = structuredClone(s), b = structuredClone(s);
    keepLayout(a.meta.home, R, 0, 1); keepLayout(b.meta.home, R, 1, 2);
    expect(Object.keys((mergeSaves(s as never, a as never, b as never).slot.meta.home as { layouts: object }).layouts)).toHaveLength(2);
  });
});
