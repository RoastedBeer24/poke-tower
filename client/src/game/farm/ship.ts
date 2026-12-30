// 출하와 시세: today's price of a good (the same on every device), how much selling a lot of it lowers it, the shipping rules, and Pelipper's three trips a day (아침 7시, 점심 12시, 저녁 18시).
import { CROPS, GOOD_IDS, PRICE, type GoodId } from '../home';
import type { Ranks } from '../skills';
import { basePrice, countGood, countKey, freshOf, freshPay, GRADES, lotGood, lotGrade, lotKey } from './goods';
import type { FarmSave, Grade, LotKey, ShipRule, Trip } from './types';

export const TRIPS = [7, 12, 18];
export const TRIP_NAME = ['아침', '점심', '저녁'];
function hash(a: number, b: number) { let x = Math.imul(a ^ 0x5bd1e995, 0x9e3779b1) ^ Math.imul(b + 0x7f4a7c15, 0x85ebca6b); x ^= x >>> 15; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 13; return (x >>> 0) / 2 ** 32; }
/** 시세 of a good on a day, 0.75-1.3 of its usual price: it drifts from one day to the next, never jumps. */
export function marketOf(g: GoodId, day: number): number {
  const i = GOOD_IDS.indexOf(g) + 1; let v = 0;
  for (const [len, amp] of [[3, 0.12], [7, 0.13]] as const) { const p = (day + i * 1.7) / len, k = Math.floor(p), t = p - k, s = t * t * (3 - 2 * t); v += (hash(k + len * 977, i) * (1 - s) + hash(k + 1 + len * 977, i) * s - 0.5) * 2 * amp; }
  return Math.round((1.02 + v) * 100) / 100;
}
/** A good's price share now: the day's 시세 and what much selling took off it. */
export const factorOf = (f: FarmSave, g: GoodId, day: number) => Math.round(marketOf(g, day) * (1 - (f.press[g] ?? 0)) * 100) / 100;
/** How many TP worth of one good a day the market takes before its price falls by a tenth: plenty of everyday crops (levels 1-3), little of what is dear. */
export const DEPTH = 1100, DEPTH_PLAIN = 2200;
export const depthOf = (g: GoodId) => ((CROPS as Partial<Record<string, { level: number }>>)[g]?.level ?? 9) <= 3 ? DEPTH_PLAIN : DEPTH;
export const PRESS_MAX = 0.75;
export const pressBack = (sk: Ranks) => 0.35 + 0.08 * (sk.market ?? 0);

export const DEFAULT_RULE = (): ShipRule => ({ keep: 20, m: 'over', min: 1, s: [true, true, true, false] });
export const ruleOf = (f: FarmSave, g: GoodId): ShipRule => f.cfg.ship[g] ?? f.cfg.shipAll;
/** How many of each grade of `g` in the farm store should go to the shipping store now. `keep` counts every grade; what is kept is what the rule does not sell first, then the best. */
export function surplusOf(f: FarmSave, g: GoodId, day: number, rule = ruleOf(f, g)): [Grade, number][] {
  if (rule.m === 'never' || (rule.m === 'price' && factorOf(f, g, day) < rule.min)) return [];
  let left = countGood(f.farm, g) - rule.keep; const out: [Grade, number][] = [];
  if (left <= 0) return out;
  for (const s of GRADES) { if (!rule.s[s] || left <= 0) continue; const n = Math.min(left, countKey(f.farm, lotKey(g, s))); if (n > 0) { out.push([s, n]); left -= n; } }
  return out;
}
/** Skills that raise what a trip pays. */
export const payRate = (k: LotKey, sk: Ranks) => (1 + 0.04 * (sk.haggle ?? 0)) * (lotGrade(k) ? 1 + 0.06 * (sk.starpay ?? 0) : 1);
/** What `n` of a lot would bring now (freshness counted lot by lot). */
export function worthOf(f: FarmSave, k: LotKey, day: number, sk: Ranks, from: 'farm' | 'ship' = 'ship', n = Infinity): number {
  const g = lotGood(k), st = f[from]; let left = n, tp = 0;
  for (const [born, q] of st.lots[k] ?? []) { const m = Math.min(left, q); if (m <= 0) break; left -= m; tp += m * basePrice(k) * freshPay(freshOf(st, g, born)); }
  return tp * factorOf(f, g, day) * payRate(k, sk);
}
/** Pelipper takes everything in the shipping store. The trip (not yet noted or paid), or null when there is nothing. */
export function sail(f: FarmSave, t: number, day: number, id: string, sk: Ranks): Trip | null {
  const keys = Object.keys(f.ship.lots); if (!keys.length) return null;
  const rows: Trip['rows'] = [], sold: Partial<Record<GoodId, number>> = {}; let tp = 0;
  for (const k of keys) { const n = countKey(f.ship, k), w = Math.round(worthOf(f, k, day, sk)); rows.push([k, n, w]); tp += w; sold[lotGood(k)] = (sold[lotGood(k)] ?? 0) + n * PRICE[lotGood(k)]; }
  const made = new Set(rows.map(r => lotGood(r[0])).filter(g => MADE.has(g))).size;
  if (sk.brand && made >= 4) tp = Math.round(tp * 1.05);
  for (const g in sold) { const q = sold[g as GoodId]!; f.press[g as GoodId] = Math.min(PRESS_MAX, (f.press[g as GoodId] ?? 0) + (0.1 * q / depthOf(g as GoodId)) * (sk.tycoon ? 0.5 : 1)); }
  for (const [k, n] of rows) f.shipped[lotGood(k)] = (f.shipped[lotGood(k)] ?? 0) + n;
  f.ship.lots = {}; rows.sort((a, b) => b[2] - a[2]);
  return { id, t, tp, rows };
}
export const MADE = new Set<GoodId>(['pickle', 'jam', 'juice', 'tea', 'driedmush', 'farmcheese', 'mayo', 'butter', 'flour', 'bread', 'pumpkinoil']);
