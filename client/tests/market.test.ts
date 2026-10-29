import { describe, it, expect, vi, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  COMPANIES, FUNDS, ASSETS, SECTORS, price, buyPrice, sellPrice, eventOf, newsEventOf, rumorOf, worldEvents, newsFeed, schedule,
  tickNow, kstDate, kstDay, dayStart, TICKS_PER_DAY, EVENT_TICKS, GIWON_WINDOW, giwonRaid, FIELD_WEATHER, OUTBREAK_MAPS,
  clearMarketCache, buy, sell, short, cover, placeOrder, cancelOrder, settle, invested, investCap, coverValue, portfolioValue,
  MAX_SHARES, MARKET_ACH, marketEffects, giwonName, type Company,
} from '../src/game/market';
import { caravanTown } from '../src/game/caravan';
import { flooded } from '../src/game/flood';
import type { Meta, SaveSlot } from '../src/game/types';

vi.mock('../src/net/api', () => ({ api: {}, getToken: () => null, setToken: () => undefined }));
vi.mock('../src/ui/store', () => ({ getState: () => ({}), setState: () => undefined }));

const T0 = tickNow(Date.parse('2026-10-05T03:00:00Z')); // a Monday, noon in Korea
const DAYS = 21;
const co = (id: string) => ASSETS.find(c => c.id === id)!;
const metaWith = (money: number, badges = 8): Meta => ({ seen: [], caught: [], starters: [], eggMoves: [], bp: 123, achievements: [], clears: 0, bestStage: 0, dexRewards: 0, asdal: { money, badges: Array.from({ length: badges }, (_, i) => `b${i}`), flags: [] } } as Meta);
const ORIG_TZ = process.env.TZ;
afterAll(() => { process.env.TZ = ORIG_TZ; clearMarketCache(); });

describe('포켓 증권 prices', () => {
  it('are the same for every player: deterministic and independent of the time zone', () => {
    const ticks = Array.from({ length: 40 }, (_, i) => T0 + i * 97);
    const board = () => { clearMarketCache(); return ticks.map(t => ASSETS.map(c => price(c, t)).join(',')).join('|'); };
    process.env.TZ = 'Asia/Seoul';
    const seoul = board();
    process.env.TZ = 'America/New_York';
    const ny = board();
    process.env.TZ = 'Europe/London';
    const london = board();
    process.env.TZ = ORIG_TZ;
    expect(ny).toBe(seoul);
    expect(london).toBe(seoul);
    expect(board()).toBe(seoul);
  });

  it('stay bounded around their base (no drift, no explosion) and never reach 0', () => {
    for (const c of ASSETS) {
      let lo = Infinity, hi = 0, sum = 0, n = 0;
      for (let t = T0; t < T0 + DAYS * TICKS_PER_DAY; t += 2) { const r = price(c, t) / c.base; lo = Math.min(lo, r); hi = Math.max(hi, r); sum += r; n++; }
      expect(lo).toBeGreaterThan(0.15);
      expect(hi).toBeLessThan(2.8);
      expect(sum / n).toBeGreaterThan(0.85);
      expect(sum / n).toBeLessThan(1.15);
    }
  });

  it('charge a fee both ways, so buying and selling at once always loses', () => {
    for (const c of ASSETS) for (let t = T0; t < T0 + 3000; t += 7) {
      expect(buyPrice(c, t)).toBeGreaterThan(price(c, t));
      expect(sellPrice(c, t)).toBeLessThanOrEqual(price(c, t));
      expect(buyPrice(c, t)).toBeGreaterThan(sellPrice(c, t));
    }
  });

  it('give random trading about nothing: the edge has to come from reading the news', () => {
    let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let sum = 0;
    const N = 6000;
    for (let i = 0; i < N; i++) {
      const c = COMPANIES[Math.floor(r() * COMPANIES.length)]!, t = T0 + Math.floor(r() * (DAYS - 2) * TICKS_PER_DAY);
      sum += sellPrice(c, t + 1 + Math.floor(r() * TICKS_PER_DAY)) / buyPrice(c, t) - 1;
    }
    expect(sum / N).toBeLessThan(0.01);
    expect(sum / N).toBeGreaterThan(-0.06);
    // Buying the moment good news is published pays on average; but a capped amount, not a fortune.
    let gain = 0, n = 0;
    for (const c of COMPANIES) for (let t = T0; t < T0 + DAYS * TICKS_PER_DAY; t++) {
      const e = newsEventOf(c, t);
      if (e?.up && t === e.start) { gain += sellPrice(c, t + 10) / buyPrice(c, t) - 1; n++; }
    }
    expect(n).toBeGreaterThan(20);
    expect(gain / n).toBeGreaterThan(0);
    expect(gain / n).toBeLessThan(0.2);
  });

  it('funds follow the average of their sector', () => {
    const f = FUNDS.find(x => x.id === 'fund:food')!, members = COMPANIES.filter(c => c.sector === 'food');
    const t = T0 + 500;
    expect(price(f, t)).toBe(Math.round(1000 * members.reduce((n, c) => n + price(c, t) / c.base, 0) / members.length));
    expect(SECTORS.every(s => COMPANIES.some(c => c.sector === s.id))).toBe(true);
    expect(new Set(ASSETS.map(a => a.id)).size).toBe(ASSETS.length);
  });

  it('keep the old companies and the market effects other screens use', () => {
    for (const id of ['silph', 'devon', 'macro', 'aether', 'friendly']) expect(COMPANIES.some(c => c.id === id)).toBe(true);
    expect(marketEffects(T0).map(e => e.id)).toEqual(['silph', 'friendly', 'devon', 'aether', 'macro']);
  });
});

describe('포켓 증권 news', () => {
  it('rumours come half an hour early and are right about two times in three', () => {
    let right = 0, all = 0;
    for (const c of COMPANIES) for (let w = 0; w < 400; w++) {
      const t = (Math.floor(T0 / EVENT_TICKS) + w) * EVENT_TICKS - 1;
      const r = rumorOf(c, t);
      if (!r) continue;
      all++;
      const e = eventOf(c, t + 1);
      if (e && !e.early && e.up === r.up) right++;
    }
    expect(all).toBeGreaterThan(100);
    expect(right / all).toBeGreaterThan(0.5);
    expect(right / all).toBeLessThan(0.85);
  });

  it('news moves the price: a published event is in the price, a quiet pre-move starts before it', () => {
    let seen = 0;
    for (const c of COMPANIES) for (let t = T0; t < T0 + 2000 && seen < 20; t++) {
      const e = eventOf(c, t);
      if (e && !e.early && t === e.start + 3) { expect(e.k).toBe(1); seen++; }
      if (e?.early) expect(e.k).toBeLessThan(0.5);
    }
    expect(seen).toBeGreaterThan(5);
  });

  it('reads the 아스달 world in Korean time: the caravan, the river, weather tables and the radio match the field', () => {
    process.env.TZ = 'Asia/Seoul';
    clearMarketCache();
    for (let d = 0; d < 14; d++) {
      const t = T0 + d * TICKS_PER_DAY, now = new Date(t * 600_000);
      const ev = worldEvents(t);
      expect(ev.find(e => e.id === 'caravan')!.text).toContain(caravanTown(now).name);
      expect(!!ev.find(e => e.id === 'flood')).toBe(flooded(now));
      expect(!!ev.find(e => e.id === 'dry')).toBe(!flooded(now));
    }
    process.env.TZ = ORIG_TZ;
    clearMarketCache();
    const index = JSON.parse(readFileSync(new URL('../public/region/asdal/index.json', import.meta.url), 'utf8')) as Record<string, { outdoor?: boolean; weather?: unknown; grass?: unknown[]; wild?: { time?: string; weather?: string; when?: string }[] }>;
    for (const [k, table] of Object.entries(FIELD_WEATHER)) expect(index[k]?.weather).toEqual(table);
    const eligible = Object.keys(index).filter(k => index[k]!.outdoor && index[k]!.wild?.some(w => !w.time && !w.weather && !w.when) && (index[k]!.grass?.length ?? 0) > 10).sort();
    expect(Object.keys(OUTBREAK_MAPS).sort()).toEqual(eligible);
  });

  it('kstDate reads Korean local time wherever the player is', () => {
    process.env.TZ = 'America/Los_Angeles';
    const d = kstDate(Date.parse('2026-10-05T15:30:00Z'));
    expect([d.getDate(), d.getHours(), d.getMinutes()]).toEqual([6, 0, 30]);
    process.env.TZ = ORIG_TZ;
    expect(dayStart(kstDay(T0)) <= T0 && T0 < dayStart(kstDay(T0) + 1)).toBe(true);
  });

  it('story flags change the words, never the prices; 나부 tips off the next raid', () => {
    let w = Math.floor(T0 / GIWON_WINDOW);
    while (!giwonRaid(w + 1)) w++;
    const t = w * GIWON_WINDOW + GIWON_WINDOW - 3;
    const before = ASSETS.map(c => price(c, t));
    expect(newsFeed(t, []).some(n => n.tag === '제보')).toBe(false);
    expect(newsFeed(t, ['ch1', 'nabu']).some(n => n.tag === '제보' && n.text.includes('기원단이'))).toBe(true);
    expect(ASSETS.map(c => price(c, t))).toEqual(before);
    const raid = worldEvents(t + 5, giwonName(['giwon'])).find(e => e.id === 'giwon')!;
    expect(raid.text.startsWith('기원단의 남은 자들이')).toBe(true);
    expect(worldEvents(t + 5, giwonName([])).find(e => e.id === 'giwon')!.text.startsWith('청동 목걸이의 무리가')).toBe(true);
    expect(Object.values(raid.moves).every(v => v < 0)).toBe(true);
  });

  it('never names a real country', () => {
    const text = JSON.stringify([COMPANIES, FUNDS, schedule(T0), ...Array.from({ length: 300 }, (_, i) => newsFeed(T0 + i * 11, ['nabu']))]);
    for (const bad of ['이집트', '바빌론', '나일', '메소포타미아', '한국', '일본', '중국', '미국']) expect(text).not.toContain(bad);
  });
});

describe('포켓 증권 accounts', () => {
  it('buys and sells in 원 with fees, caps, the 99-share limit; BP is never touched', () => {
    const m = metaWith(1_000_000);
    const silph = co('silph');
    const r = buy(m, 'silph', 5, T0);
    expect(r.ok).toBe(true);
    expect(m.asdal!.money).toBe(1_000_000 - buyPrice(silph, T0) * 5 + 3 * 0); // 첫 주문 pays items, not 원
    expect(m.asdal!.bag?.potion).toBe(3);
    expect(m.stocks!.silph).toMatchObject({ qty: 5, at: T0 });
    const s = sell(m, 'silph', 5, T0);
    expect(s.ok).toBe(true);
    expect(m.asdal!.money).toBeLessThan(1_000_000);
    expect(m.stocks!.silph).toBeUndefined();
    expect(m.corner!.profit).toBeLessThan(0);
    // 99 shares at most.
    buy(m, 'river', 200, T0);
    expect(m.stocks!.river!.qty).toBe(MAX_SHARES);
    expect(buy(m, 'river', 1, T0).ok).toBe(false);
    // The cap grows with badges.
    const poor = metaWith(1_000_000, 0);
    expect(investCap(poor)).toBe(50_000);
    expect(buy(poor, 'macro', 20, T0).ok).toBe(false);
    expect(invested(poor)).toBe(0);
    expect(m.bp).toBe(123);
  });

  it('short selling wins when the price falls and can lose at most its collateral', () => {
    const c = co('aether') as Company;
    let a = T0, best = 0, bt = 0;
    for (let t = T0; t < T0 + 2000; t++) { const d = price(c, t) / price(c, t + 30); if (d > best) { best = d; a = t; bt = t + 30; } }
    expect(best).toBeGreaterThan(1.1);
    const m = metaWith(500_000);
    expect(short(m, 'aether', 10, a).ok).toBe(true);
    expect(short(m, 'fund:tech', 1, a).ok).toBe(false);
    const before = m.asdal!.money!;
    expect(cover(m, 'aether', 10, bt).ok).toBe(true);
    expect(m.asdal!.money!).toBeGreaterThan(before);
    expect(m.market!.shorts!.aether).toBeUndefined();
    const pos = { qty: 10, entry: 30_000, paid: 30_600, borrow: 0, at: T0 };
    expect(coverValue(pos, 10_000, 10, T0)).toBe(0);
    expect(coverValue(pos, 1, 10, T0)).toBeLessThanOrEqual(60_000);
    expect(m.bp).toBe(123);
  });

  it('reserved orders fill at the first tick that meets them (even while away) and refund the rest', () => {
    const c = co('glass');
    // A buy order a little under today's buying price: find when it fills by hand.
    const m = metaWith(500_000);
    let low = Infinity;
    for (let t = T0 + 1; t <= T0 + 3 * TICKS_PER_DAY; t++) low = Math.min(low, buyPrice(c, t));
    expect(low).toBeLessThan(buyPrice(c, T0));
    const limit = Math.round((buyPrice(c, T0) + low) / 2); // between now and the coming low: fills later, not at once
    expect(placeOrder(m, 'glass', 'buy', limit, 10, T0).ok).toBe(true);
    expect(m.asdal!.money).toBe(500_000 - limit * 10);
    expect(placeOrder(m, 'glass', 'buy', limit, 1, T0).ok).toBe(false); // one per stock
    let fill = -1;
    for (let t = T0 + 1; t <= T0 + 3 * TICKS_PER_DAY; t++) if (buyPrice(c, t) <= limit) { fill = t; break; }
    expect(fill).toBeGreaterThan(T0);
    const msgs = settle(m, T0 + 3 * TICKS_PER_DAY);
    expect(msgs.some(x => x.startsWith('예약 체결'))).toBe(true);
    expect(m.stocks!.glass!.qty).toBe(10);
    expect(m.stocks!.glass!.cost).toBe(buyPrice(c, fill) * 10);
    expect(m.asdal!.money).toBe(500_000 - buyPrice(c, fill) * 10 + 0);
    expect(m.market!.ach).toContain('order');
    // Cancelling gives the money back.
    const m2 = metaWith(100_000);
    placeOrder(m2, 'port', 'buy', 1, 5, T0);
    expect(cancelOrder(m2, 'port').ok).toBe(true);
    expect(m2.asdal!.money).toBe(100_000);
    // Orders run out after three days.
    const m3 = metaWith(100_000);
    placeOrder(m3, 'port', 'buy', 1, 5, T0);
    const out = settle(m3, T0 + 4 * TICKS_PER_DAY);
    expect(out.some(x => x.includes('기한'))).toBe(true);
    expect(m3.asdal!.money).toBe(100_000);
    expect(m3.market!.orders).toHaveLength(0);
  });

  it('pays dividends once a midnight (KST), only for days held, and settling twice pays nothing more', () => {
    const m = metaWith(500_000);
    m.market = { settled: T0 - 5 * TICKS_PER_DAY }; // stale mark from long ago: must not back-pay
    buy(m, 'port', 20, T0);
    expect(m.market.div ?? 0).toBe(0);
    const next = dayStart(kstDay(T0) + 1), after = next + 2 * TICKS_PER_DAY + 1;
    const money0 = m.asdal!.money!;
    settle(m, after);
    const expected = [0, 1, 2].reduce((n, d) => n + Math.round(price(co('port'), next + d * TICKS_PER_DAY) * co('port').yield * 20), 0);
    expect(m.market.div).toBe(expected);
    expect(m.asdal!.money).toBe(money0 + expected);
    expect(settle(m, after)).toEqual([]);
    expect(m.market.div).toBe(expected);
    expect(m.bp).toBe(123);
  });

  it('증권 업적 pay 원 or items once, never BP', () => {
    for (const a of MARKET_ACH) expect(!!a.won !== !!a.item).toBe(true);
    const m = metaWith(2_000_000);
    for (const s of SECTORS) buy(m, COMPANIES.find(c => c.sector === s.id)!.id, 1, T0);
    expect(m.market!.ach).toEqual(expect.arrayContaining(['first', 'spread']));
    const money = m.asdal!.money!;
    buy(m, 'silph', 1, T0);
    expect(m.asdal!.money).toBe(money - buyPrice(co('silph'), T0));
    expect(m.bp).toBe(123);
    expect(portfolioValue(m, T0)).toBeGreaterThan(0);
  });
});

describe('포켓 증권 saves', () => {
  it('old holdings carry over through the save migration and still trade', async () => {
    const { migrate, SAVE_VERSION } = await import('../src/ui/save');
    const slot = { slot: 0, character: {}, updatedAt: 0, version: 2, meta: { ...metaWith(10_000), stocks: { silph: { qty: 3, cost: 18_000 }, friendly: { qty: 2, cost: 4000 } }, corner: { profit: 500 } } } as unknown as SaveSlot;
    const s = migrate(slot);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.meta.stocks).toEqual({ silph: { qty: 3, cost: 18_000 }, friendly: { qty: 2, cost: 4000 } });
    expect(portfolioValue(s.meta, T0)).toBe(sellPrice(co('silph'), T0) * 3 + sellPrice(co('friendly'), T0) * 2);
    expect(settle(s.meta, T0)).toEqual([]); // no back-paid dividends for the years before
    expect(sell(s.meta, 'silph', 3, T0).ok).toBe(true);
    expect(s.meta.corner!.profit).toBe(500 + sellPrice(co('silph'), T0) * 3 - 18_000);
  });
});
