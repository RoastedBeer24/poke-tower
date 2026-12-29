// 마이 하우스's house and what the rest of the game asks it for (game/home.ts); the farm itself = tests/newFarm*.test.ts.
import { describe, it, expect } from 'vitest';
import {
  CROPS, CROP_IDS, DAY, DECOR, DECOR_IDS, GOOD_IDS, HOUSE_LEVELS, PRICE, PRODUCT_IDS, SHIPDEX_GIFTS, SKINS, buyDecor, buySkin, decorFree, flipDecor, goodIcon, homeOf, moveDecor, newHome, placeDecor, roomSkinOf, seasonAt, setSkin,
  upgradeHouse, weatherOfDay, giveItem, heldItem, spendItem, dayOf,
} from '../src/game/home';
import { CAFE_FARM_BONUS, FARM_CROPS, dishOf } from '../src/game/games/cafe';
import { callPelipper, farmOf, moveGoods, run, setCrew } from '../src/game/farm/farm';
import { lotKey } from '../src/game/farm/goods';
import { fixHomeMerge } from '../src/game/homeSync';
import { emptyMeta } from '../src/ui/save';
import { createMon } from '../src/game/mon';
import { storageOf } from '../src/game/storage';

const meta = (tp = 0) => { const m = emptyMeta(); m.tp = tp; homeOf(m); return m; };

describe('the calendar', () => {
  it('seasons follow the local month', () => {
    for (const [m, s] of [[0, 'winter'], [3, 'spring'], [6, 'summer'], [9, 'autumn'], [11, 'winter']] as const) expect(seasonAt(new Date(2027, m, 15, 12).getTime())).toBe(s);
  });
  it('rain days come from the day number alone, about 20%', () => {
    const from = dayOf(new Date(2027, 2, 1).getTime()), days = Array.from({ length: 270 }, (_, i) => weatherOfDay(from + i));
    const rain = days.filter(w => w === 'rain').length / days.length;
    expect(rain).toBeGreaterThan(0.1); expect(rain).toBeLessThan(0.32); expect(DAY).toBe(86400_000);
  });
});
describe('goods', () => {
  it('every crop sells for more than its seed; every crop (not the berry trees) and processed good has a café dish', () => {
    for (const c of CROP_IDS) if (!CROPS[c].mutant) expect(PRICE[c] * CROPS[c].yield[1] * (CROPS[c].regrow ? 3 : 1), c).toBeGreaterThan(CROPS[c].seed);
    for (const c of [...CROP_IDS.filter(c => !CROPS[c].berry), ...PRODUCT_IDS]) if ((FARM_CROPS as readonly string[]).includes(c)) expect(dishOf(CAFE_FARM_BONUS.dish[c as typeof FARM_CROPS[number]]).crop, c).toBe(c); else expect(c in CROPS, c).toBe(false);
    for (const g of GOOD_IDS) expect(goodIcon(g)).toContain(g);
  });
  it('items by id: into the farm, or the house for furniture and made pieces', () => {
    const m = meta(), h = homeOf(m), f = farmOf(m), seeds = f.seeds.leek ?? 0;
    giveItem(h, 'good:leek+3', 2); giveItem(h, 'seed:leek', 4); giveItem(h, 'forge:nails:1', 3); giveItem(h, 'decor:pikachu_doll', 1); giveItem(h, 'nothing:x', 5);
    expect(heldItem(h, 'good:leek+3')).toBe(2); expect(f.seeds.leek).toBe(seeds + 4); expect(h.forged).toEqual({ 'nails:1': 3 }); expect(h.decor.pikachu_doll).toBe(1);
    expect(spendItem(h, 'forge:nails:1', 9)).toBe(3); expect(heldItem(h, 'forge:nails:1')).toBe(0);
    placeDecor(h, 'pikachu_doll', 'asdal/home_cabin', 4, 4); expect(spendItem(h, 'decor:pikachu_doll', 1)).toBe(0);   // it stands in the room
  });
  it('출하 도감: a gift at each step, once', () => {
    const m = meta(), h = homeOf(m), gift = () => m.inbox?.filter(i => i.id === 'gift:shipdex:5') ?? [];
    const send = () => { for (const g of GOOD_IDS.slice(0, 6)) { giveItem(h, `good:${g}`, 1); moveGoods(farmOf(m), lotKey(g, 0), 1, 'ship'); } return callPelipper(m); };
    expect(send().ok).toBe(true); expect(gift()).toHaveLength(1); expect(gift()[0]!.gift).toBe(SHIPDEX_GIFTS[0]![1]); expect(m.stats?.shipTp).toBeGreaterThan(0);
    m.inbox = []; send(); expect(gift()).toHaveLength(0);   // claimed and long gone from the inbox: not sent again
  });
  it('a Pokemon put to work writes it in its diary once', () => {
    const m = meta(), p = createMon('machop', { level: 50 }); storageOf(m).mons.push(p); setCrew(m, [p.uid]); setCrew(m, []); setCrew(m, [p.uid]); run(m);
    expect(p.diary?.filter(e => e.k === 'home')).toHaveLength(1);
  });
});
describe('furniture and the house', () => {
  it('secret base decorations are sold, placed, moved and turned', () => {
    expect(DECOR_IDS.filter(id => id.startsWith('decor_')).length).toBeGreaterThanOrEqual(30);
    expect(DECOR.decor_glitter_mat!.flat).toBe(true); expect(DECOR.decor_pika_poster!.wall).toBe(true);
    const m = meta(5000), h = homeOf(m); expect(buyDecor(m, 'decor_tv').ok).toBe(true); expect(m.tp).toBe(5000 - DECOR.decor_tv!.price); h.decor.pikachu_doll = 1;
    expect(placeDecor(h, 'decor_tv', 'asdal/home_cabin', 3, 4)).toBe(true); expect(placeDecor(h, 'pikachu_doll', 'asdal/home_cabin', 4, 4)).toBe(true); expect(decorFree(h, 'decor_tv')).toBe(0);
    expect(moveDecor(h, 'asdal/home_cabin', 3, 4, 4, 4)).toBe(false); expect(moveDecor(h, 'asdal/home_cabin', 3, 4, 3, 5)).toBe(true);
    expect(flipDecor(h, 'asdal/home_cabin', 3, 5)).toBe(true); expect(h.placed.find(p => p.id === 'decor_tv')).toMatchObject({ x: 3, y: 5, f: true });
  });
  it('an enlargement costs TP; what stood in the old room goes back unplaced; bought on two devices = paid back once', () => {
    const m = meta(HOUSE_LEVELS[1]!.price), h = homeOf(m); h.decor.pikachu_doll = 1; placeDecor(h, 'pikachu_doll', 'asdal/home_cabin', 4, 4);
    const base = structuredClone(m), r = upgradeHouse(m); expect(r).toEqual({ ok: true, back: 1 }); expect(m.tp).toBe(0); expect(decorFree(h, 'pikachu_doll')).toBe(1); expect(upgradeHouse(m).ok).toBe(false);
    const out = { meta: structuredClone(m) }; fixHomeMerge({ meta: base }, { meta: m }, { meta: structuredClone(m) }, out, true); expect(out.meta.tp).toBe(HOUSE_LEVELS[1]!.price);
  });
  it('바닥 · 벽지: bought once, chosen, back to the plain room', () => {
    const m = meta(), h = homeOf(m), f = SKINS.floor[0]!; expect(roomSkinOf(h)).toBeNull(); expect(buySkin(m, 'floor', f.id).ok).toBe(false); m.tp = 100000;
    expect(buySkin(m, 'floor', f.id).ok).toBe(true); expect(buySkin(m, 'floor', f.id).ok).toBe(false); expect(roomSkinOf(h)).toEqual({ floor: f.i });
    expect(setSkin(h, 'wall', SKINS.wall[0]!.id)).toBe(false); expect(setSkin(h, 'floor', null)).toBe(true); expect(roomSkinOf(h)).toBeNull();
  });
  it('a home from before the remake never mixes with a new one', () => {
    const old = { v: 4, level: 2, decor: {}, placed: [], visit: 'look' as const }, now = { ...newHome(), level: 1 }, out = { meta: { home: structuredClone(old), tp: 0 } } as never as { meta: { home: { v: number; level: number } } };
    fixHomeMerge({ meta: { home: old } }, { meta: { home: now } }, { meta: { home: old } }, out as never, false); expect(out.meta.home).toMatchObject({ v: 5, level: 1 });
  });
});
