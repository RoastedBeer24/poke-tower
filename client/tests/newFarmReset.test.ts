// 새 마이 하우스: the reset and its refund (farm/refund.ts), the rest of the game reaching the new farm through home.ts, and two devices (farm/sync.ts, saveSync.ts).
import { describe, expect, test, vi } from 'vitest';
import * as K from './newFarmKit';
import { emptyMeta, migrate } from '../src/ui/save';
import { DECOR_IDS, HOUSE_LEVELS, giveItem, goodId, haveGood, heldItem, homeOf, spendItem, takeGood, type HomeSave } from '../src/game/home';
import { GREENHOUSE_PRICE, LANDS, STORES } from '../src/game/farm/old';
import { refundOf, refundTotal, resetForFarm } from '../src/game/farm/refund';
import { FACILITIES, SMITHIES } from '../src/game/forge';
import { claimGift } from '../src/game/inbox';
import { mergeSaves } from '../src/game/saveSync';
import { envOf, farmOf, run } from '../src/game/farm/farm';
import { doOrder } from '../src/game/farm/orders';
import { countKey } from '../src/game/farm/goods';
import type { Meta, SaveSlot } from '../src/game/types';
vi.hoisted(() => { process.env.NEWFARM = '1'; });

const MASTER = DECOR_IDS.find(d => d.startsWith('decor_m_'))!;
const old = (): Meta => {
  const m = emptyMeta(); m.tp = 1000;
  m.home = { v: 4, level: 2, land: 3, hoe: 1, field: { 5: { t: 1, c: 'potato' } }, can: 2, sprinklers: [3, 4], seeds: { leek: 10 }, goods: { jam: 5, leek: 7 }, stars: { leek: [2, 1] }, decor: { decor_g_fence: 4, treecko_doll: 1, [MASTER]: 1, decor_g_scarecrow: 1 }, placed: [], pets: ['a'], petDay: {}, xp: 5000, ship: { day: 0, tp: 0 }, visit: 'water', bag: [{ id: 'good:leek+2', n: 2 }, { id: 'forge:bell:2', n: 3 }, { id: 'spr', n: 1 }], store: 2, green: 1, barn: 1, hives: 2, casks: 1, forged: { 'bell:2': 1 }, line: { own: { chest: 1 }, fuel: 6 }, pond: ['x'], machines: [{ p: 'jam', end: 1 }] } as unknown as HomeSave;
  m.works = { flags: ['tools3', 'tool:hoe', 'tool:can', 'tool:pickaxe'], forge: { ore: { iron: 5 }, xp: 300, goods: [], home: 2, fac: { bellows: 2 }, tools: { pickaxe: 2 }, engrave: { hoe: 'h_star', pickaxe: 'p_luck' } } } as unknown as Meta['works']; m.skills = { v: 2, farmer: { soil: 1 }, smith: { bellows: 1 } } as never; return m;
};
const slotOf = (m: Meta): SaveSlot => ({ slot: 0, version: 5, updatedAt: 1, character: { name: 'A', avatar: 'hero_m' }, meta: m }) as unknown as SaveSlot;

describe('초기화와 환불', () => {
  test('all of it comes back, what the owner wants kept stays', () => {
    const m = old(), r = refundOf(m), by = Object.fromEntries(r.map(x => [x.key, x])); if (process.env.SHOW) console.log(r);
    expect(by.house!.tp).toBe(HOUSE_LEVELS[1]!.price + HOUSE_LEVELS[2]!.price + LANDS.reduce((a, l) => a + l.price, 0)); expect(by.builds!.tp).toBeGreaterThanOrEqual(GREENHOUSE_PRICE + STORES[1]!.price + STORES[2]!.price);
    expect(by.smithy!.tp).toBe(SMITHIES[1]!.price + FACILITIES.bellows.prices[0]! + FACILITIES.bellows.prices[1]!); expect(by.smithy!.ore.iron).toBeGreaterThan(100); expect(by.tools!.ore.bar_gold).toBe(4); expect(by.units!.ore.iron).toBe(12); expect(by.level!.tp).toBeGreaterThan(5000 * 5);
    resetForFarm(m, K.START); const h = m.home!; expect(h.level).toBe(0); expect(h.decor).toEqual({ treecko_doll: 1, [MASTER]: 1 }); expect(h.forged).toEqual({ 'bell:2': 4 }); expect(h.pond).toEqual(['x']); expect(h.visit).toBe('water');
    const f = m.works!.forge!; expect(f.home).toBe(0); expect(f.fac).toBeUndefined(); expect(f.engrave).toEqual({ pickaxe: 'p_luck' }); expect(f.xp).toBe(300); expect(m.works!.flags).toEqual(['tools3', 'tool:pickaxe']); expect(m.skills).toEqual({ v: 2, smith: { bellows: 1 } });
    let got = 0; for (const i of [...m.inbox!]) got += claimGift(m, i.id); expect(got).toBe(refundTotal(r).tp); expect(f.ore.iron).toBe(5 + (refundTotal(r).ore.iron ?? 0));
    const n = m.inbox!.length; migrate(slotOf(m)); expect(m.inbox!.filter(i => !i.packs).length).toBe(n); expect(farmOf(m).xp).toBe(0);
  });
  test('a save passes through migrate once, and a brand-new one gets no notices', () => {
    const s = migrate(slotOf(old())), n = s.meta.inbox!.length; expect(s.meta.farm).toBeTruthy(); migrate(s); expect(s.meta.inbox!.length).toBe(n); const e = migrate(slotOf(emptyMeta())); expect((e.meta.inbox ?? []).filter(i => !i.packs)).toEqual([]); // but for the gift to everybody (inbox.ts MAIL)
  });
});
describe('다른 콘텐츠', () => {
  test('goods, seeds and fertilizer of the rest of the game live in the farm store', () => {
    const m = K.farm(['venusaur']), h = homeOf(m), f = farmOf(m); giveItem(h, goodId('potato', 3), 2); giveItem(h, 'good:potato', 5); giveItem(h, 'seed:leek', 3); giveItem(h, 'fert:basic', 2);
    expect(countKey(f.farm, 'potato+3')).toBe(2); expect(haveGood(h, 'potato')).toBe(7); expect(heldItem(h, 'seed:leek')).toBe(15); expect(takeGood(h, 'potato', 6)).toBe(6); expect(countKey(f.farm, 'potato+3')).toBe(1); expect(spendItem(h, goodId('potato', 3), 3)).toBe(1); expect(haveGood(h, 'potato')).toBe(0);
  });
});
describe('두 기기', () => {
  test('one farm is kept whole, the other one’s TP is undone and its gifts handed on', () => {
    const base = slotOf(K.farm(['venusaur', 'blastoise', 'scizor', 'machamp', 'excadrill', 'pelipper'])), a = structuredClone(base), b = structuredClone(base); homeOf(base.meta);
    run(a.meta, K.START + 40 * K.HOUR_MS); run(b.meta, K.START + 30 * K.HOUR_MS); expect(a.meta.tp).not.toBe(base.meta.tp); giveItem(homeOf(a.meta), 'good:honey', 4); doOrder(b.meta, { k: 'budget', tp: 123 }); a.updatedAt = 5; b.updatedAt = 4;
    const r = mergeSaves(base, a, b); expect(r.slot.meta.farm!.cfg.budget).toBe(123); expect(r.slot.meta.tp).toBe(b.meta.tp); expect(countKey(r.slot.meta.farm!.farm, 'honey')).toBe(4); expect(r.conflicts.filter(c => c.includes('farm'))).toEqual([]);
    const q = mergeSaves(base, b, a); expect(q.slot.meta.tp).toBe(r.slot.meta.tp); expect(q.slot.meta.farm).toEqual(r.slot.meta.farm); envOf(r.slot.meta);
  });
  test('both devices reset: one refund', () => {
    const base = slotOf(old()), a = migrate(structuredClone(base)), b = migrate(structuredClone(base)); const want = refundTotal(refundOf(base.meta)); for (const s of [a, b]) for (const i of [...s.meta.inbox!]) s.meta.tp += claimGift(s.meta, i.id); const o = migrate(structuredClone(base)), r = mergeSaves(o, a, b);
    expect(r.slot.meta.tp).toBe(1000 + want.tp); expect(r.slot.meta.works!.forge!.ore.iron).toBe(5 + want.ore.iron!);
  });
});
