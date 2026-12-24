// 야생 방문자 (owner's call, 2026-12): each player's own visitors (salt), several per place in staggered slots that come and
// go one by one; tries kept by visitor id (pruned after a day); an unevolved shiny can be caught and comes evolved.
import { describe, it, expect } from 'vitest';
import { wildNow, wildSlots, WILD_SEG } from '../src/game/townLife';
import { canCatch, catchForms, evolvesOnCatch, throwBall, pickCatchForm, pendingForms, wildDone, beatAlpha, TRIED_KEEP, addBalls } from '../src/game/catch';
import { storageOf } from '../src/game/storage';
import type { Meta } from '../src/game/types';

const fresh = (): Meta => ({ tp: 10_000, works: { forge: { ore: {}, xp: 0, goods: [] }, flags: [] } } as unknown as Meta);
const tiles: [number, number][] = Array.from({ length: 400 }, (_, i) => [i % 20, Math.floor(i / 20)]);
const T = Date.UTC(2026, 5, 10, 3);   // midday in Korea

describe('야생 방문자 (개인별)', () => {
  it('different players see different visitors; the same player always the same', () => {
    const a = wildNow('asdal/forest', T, 'clear', tiles, 1, 0, null, 1), b = wildNow('asdal/forest', T, 'clear', tiles, 1, 0, null, 2);
    expect(wildNow('asdal/forest', T, 'clear', tiles, 1, 0, null, 1)).toEqual(a);
    expect(a.map(x => x.sp).join()).not.toBe(b.map(x => x.sp).join());
  });
  it('a place holds several at once, and they change one by one', () => {
    let total = 0, n = 0;
    for (let i = 0; i < 200; i++) { total += wildNow('asdal/forest', T + i * 97_000, 'clear', tiles, 1, 0, null, 7).length; n++; }
    expect(total / n).toBeGreaterThan(4);
    expect(wildSlots(400)).toBe(8);
    // a minute later most of them are still there (staggered slots), but over a whole segment all have changed
    const now = wildNow('asdal/forest', T, 'clear', tiles, 1, 0, null, 7).map(x => x.id);
    const soon = new Set(wildNow('asdal/forest', T + 60_000, 'clear', tiles, 1, 0, null, 7).map(x => x.id));
    const later = new Set(wildNow('asdal/forest', T + WILD_SEG * 2, 'clear', tiles, 1, 0, null, 7).map(x => x.id));
    expect(now.filter(id => soon.has(id)).length).toBeGreaterThanOrEqual(now.length - 2);
    expect(now.filter(id => later.has(id))).toHaveLength(0);
    expect(new Set(now).size).toBe(now.length);
  });
  it('an unevolved shiny can be caught and comes as a final form; branches ask which', () => {
    expect(canCatch('charmander')).toBe(false);
    expect(canCatch('charmander', true)).toBe(true);
    expect(evolvesOnCatch('charmander')).toBe(true);
    expect(catchForms('charmander')).toEqual(['charizard']);
    expect(catchForms('eevee').length).toBeGreaterThanOrEqual(8);
    expect(catchForms('oddish').sort()).toEqual(['bellossom', 'vileplume']);
    expect(catchForms('munna')).toEqual(['musharna']);   // no 포모나 forms
    const m = fresh();
    addBalls(m, 'ultra', 5);
    const base = { sp: 'oddish', shiny: true, place: 'asdal/forest' as const, w: 100, ball: 'ultra' as const, t: 'excellent' as const, curve: false };
    const r = throwBall(m, { id: 'wild:oddish:asdal/forest:0:1', ...base }, 0, 1)!;
    expect(r.kind).toBe('caught');
    const mon = storageOf(m).mons[0]!;
    expect(mon.shiny).toBe(true);
    expect(mon.evoPick?.sort()).toEqual(['bellossom', 'vileplume']);
    expect(pendingForms(m)).toHaveLength(1);
    expect(pickCatchForm(m, mon.uid, 'pikachu')).toBe(false);
    expect(pickCatchForm(m, mon.uid, 'bellossom')).toBe(true);
    const got = storageOf(m).mons[0]!;
    expect(got.species).toBe('bellossom');
    expect(got.shiny).toBe(true);
    expect(got.evoPick).toBeUndefined();
    expect(pendingForms(m)).toHaveLength(0);
  });
  it('tries are kept by visitor and dropped after a day', () => {
    const m = fresh();
    addBalls(m, 'poke', 3);
    throwBall(m, { id: 'v1', sp: 'gyarados', shiny: false, place: 'asdal/beach', w: 1000, ball: 'poke', t: 'excellent', curve: false }, 0, 1);
    expect(wildDone(m, 'v1')).toBe(true);
    beatAlpha(m, 'v2', 1000 + TRIED_KEEP - 1);
    expect(wildDone(m, 'v1')).toBe(true);
    beatAlpha(m, 'v3', 1000 + TRIED_KEEP + 5);
    expect(wildDone(m, 'v1')).toBe(false);
  });
});
