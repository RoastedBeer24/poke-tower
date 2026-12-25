// 축사 (game/barn.ts)
import { describe, expect, it, vi, afterEach } from 'vitest';
import type { Meta, Mon } from '../src/game/types';
import { DAY, GOOD_NAME, cleanView, homeOf, homeView, newHome, setPets, shipValue, starsOf, tick } from '../src/game/home';
import { BARNS, BARN_DAYS, FODDER_PER_WHEAT, barnMons, barnReady, brushBarn, buyBarn, gatherBarn, makeFodder, produceOf, setBarn } from '../src/game/barn';
import { BUILDINGS, lotsOf } from '../src/game/homeLots';
import { logsOf, logText } from '../src/game/farmLog';
import { toRanch } from '../src/game/storage';
import { mergeSaves } from '../src/game/saveSync';
import { checkHomeView } from '../../server/src/home';

let uid = 0;
const mon = (sp: string, over: Partial<Mon> = {}): Mon => ({ uid: `b${uid++}`, species: sp, ability: 'x', nature: 'hardy', friendship: 70, level: 50, moves: [], ...over } as unknown as Mon);
const T0 = new Date(2031, 5, 3, 9).getTime();
const make = (mons: Mon[], barn = 1): Meta => ({ tp: 100000, home: { ...newHome(), xp: 9000, barn, barnDay: undefined }, storage: { mons } } as unknown as Meta);
afterEach(() => vi.useRealTimers());

describe('축사', () => {
  it('only produce Pokemon move in, apart from the six on the farm', () => {
    const mk = mon('miltank'), ch = mon('charizard'), pk = mon('zigzagoon', { ability: 'pickup' }), hg = mon('teddiursa', { ability: 'honeygather' });
    expect([mk, ch, pk, hg].map(produceOf)).toEqual(['milk', null, null, 'honey']);
    const m = make([mk, ch, pk, hg]);
    setPets(m, [mk.uid, ch.uid], T0);
    expect(setBarn(m, [mk.uid, ch.uid, hg.uid], T0)).toBe('');
    expect(barnMons(m).map(x => x.uid)).toEqual([mk.uid, hg.uid]);
    expect(homeOf(m).pets).toEqual([ch.uid]);
    setPets(m, [ch.uid, mk.uid], T0);
    expect(homeOf(m).barnMons).toEqual([hg.uid]);
    expect(setBarn(m, Array.from({ length: 1 }, () => mk.uid), T0)).toBe('');
    const five = Array.from({ length: 5 }, () => mon('mareep')); m.storage!.mons.push(...five);
    expect(setBarn(m, five.map(x => x.uid), T0)).toMatch(/4마리/);
  });
  it('costs TP and farm level, twice', () => {
    const m = make([], 0);
    homeOf(m).xp = 0; expect(buyBarn(m).ok).toBe(false);
    homeOf(m).xp = 9000; expect(buyBarn(m).ok).toBe(true); expect(buyBarn(m).ok).toBe(true); expect(buyBarn(m).ok).toBe(false);
    expect(m.tp).toBe(100000 - BARNS[1]!.price - BARNS[2]!.price);
  });
  it('one a day each, ordinary without fodder, stars with it; a week at most, nothing lost on the way out', () => {
    const ms = [mon('miltank'), mon('chansey'), mon('mareep'), mon('combee')], m = make(ms), h = homeOf(m);
    tick(m, T0); setBarn(m, ms.map(x => x.uid), T0);
    expect(barnReady(h)).toBe(0);
    tick(m, T0 + DAY); tick(m, T0 + DAY + 3600e3);
    expect(barnReady(h)).toBe(4);
    expect(gatherBarn(m)).toEqual(expect.arrayContaining([['milk', 1, 0, 0], ['egg', 1, 0, 0], ['wool', 1, 0, 0], ['honey', 1, 0, 0]]));
    expect(gatherBarn(m)).toEqual([]);
    h.goods.wheat = 30; expect(makeFodder(m, 20)).toBe(''); expect(h.fodder).toBe(20 * FODDER_PER_WHEAT); expect(makeFodder(m, 99)).not.toBe('');
    tick(m, T0 + 40 * DAY);
    expect(barnReady(h)).toBe(4 * BARN_DAYS);
    expect(h.fodder).toBe(60 - 4 * BARN_DAYS);
    const before = h.goods.milk ?? 0;
    toRanch(m, ms[0]!.uid);
    expect(homeOf(m).goods.milk).toBe(before + BARN_DAYS);
    gatherBarn(m);
    const st = (['milk', 'egg', 'wool', 'honey'] as const).flatMap(g => starsOf(h, g)).reduce((a, b) => a + b, 0);
    expect(st).toBeGreaterThan(4);
    expect(shipValue(m, 'wool', h.goods.wool!)).toBeGreaterThan(0);
    expect(logText(logsOf(h).find(e => e.k === 'barn')!, g => GOOD_NAME[g as 'milk'])).toMatch(/생산물 \d+개를 내놓았다/);
  });
  it('쓰다듬기 once a day', () => {
    const a = mon('miltank'), m = make([a]); setBarn(m, [a.uid]);
    expect(brushBarn(m)).toBe(1); expect(brushBarn(m)).toBe(0); expect(a.friendship).toBe(73);
  });
  it('stands on the farm; friends see it, with the casks and the windmill, and the server takes the view', () => {
    const m = make([mon('miltank')], 2), h = homeOf(m);
    h.mill = 1; h.casks = 2; h.lots = lotsOf(h, 0);
    expect(h.lots.barn).toBeTruthy();
    const v = homeView(m, T0), r = checkHomeView(JSON.parse(JSON.stringify(v)));
    expect('view' in r).toBe(true);
    const c = cleanView(JSON.parse((r as { view: string }).view))!;
    expect(c.barn).toBe(2); expect(c.mill).toBe(1); expect(c.casks).toBe(2);
    expect(c.lots).toEqual(h.lots);
    expect(Object.keys(lotsOf(c as never, 0)).sort()).toEqual(Object.keys(h.lots).sort());
    expect(BUILDINGS.barn.door).toEqual([1, 3]);
  });
  it('two devices: a day settled, fed and gathered on both counts once', () => {
    const a = mon('miltank'), base = make([a]), h0 = homeOf(base);
    h0.fodder = 10; h0.barnMons = [a.uid]; tick(base, T0); setBarn(base, [a.uid], T0);
    tick(base, T0 + DAY); base.home!.v = 4;
    const save = (m: Meta, at: number) => ({ meta: m, updatedAt: at, character: { name: 'x' } }) as never;
    const x = structuredClone(base), y = structuredClone(base);
    tick(x, T0 + 2 * DAY); tick(y, T0 + 2 * DAY);
    gatherBarn(x); gatherBarn(y);
    const r = mergeSaves(save(base, 1), save(x, 2), save(y, 3)) as unknown as { slot: { meta: Meta } };
    const h = r.slot.meta.home!;
    expect(h.goods.milk).toBe(x.home!.goods.milk);
    expect(h.fodder).toBe(x.home!.fodder);
    // gathered on the older copy only: the newer one's pile is not paid again
    const p = structuredClone(base), q = structuredClone(base);
    gatherBarn(p);
    const r2 = mergeSaves(save(base, 1), save(p, 2), save(q, 3)) as unknown as { slot: { meta: Meta } }, hh = r2.slot.meta.home!;
    expect(hh.goods.milk).toBe(1); expect(barnReady(hh)).toBe(0);
  });
});
