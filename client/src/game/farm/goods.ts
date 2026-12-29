// 등급과 신선도: goods by grade (ordinary, 은별, 금별, 프리즘별), how long each keeps, and the two stores that hold them.
// Freshness (owner's call: nothing keeps for ever): a lot remembers the store's own clock when it came in; the clock runs slower while the store is cooled, so cooling never changes a price, only how long goods last.
import { CROPS, GOOD_NAME, PRICE, isBerry, type CropId, type GoodId } from '../home';
import { capOf } from './build';
import { HOUR } from './time';
import type { FarmSave, Grade, Lot, LotKey, Store } from './types';

export { HOUR };
export const GRADES: Grade[] = [0, 1, 2, 3];
export const GRADE_NAME = ['', '은별', '금별', '프리즘별'];
/** What a grade pays, x the ordinary price. */
export const GRADE_PAY = [1, 1.25, 1.5, 3];
export const lotKey = (g: GoodId, s: Grade | number = 0): LotKey => (s ? `${g}+${s}` : g);
export const lotGood = (k: LotKey) => k.split('+')[0] as GoodId;
export const lotGrade = (k: LotKey) => Number(k.split('+')[1] ?? 0) as Grade;
export const lotName = (k: LotKey) => { const s = lotGrade(k); return (s ? `${GRADE_NAME[s]} ` : '') + GOOD_NAME[lotGood(k)]; };

/** Hours a good keeps (none = for ever: pearls, honey, wool...). */
const LIFE: Partial<Record<GoodId, number>> = {
  lettuce: 72, basil: 72, strawberry: 60, mushroom: 72, leek: 120, bamboo: 96, bigmushroom: 96, balm: 96, tomato: 96, cucumber: 96, pepper: 120, herb: 120,
  tartapple: 240, sweetapple: 240, syrupyapple: 240, root: 336, potato: 480, onion: 480, pumpkin: 480, wheat: 720,
  milk: 96, egg: 168, fillet: 240, shroomspore: 720, foongspore: 720,
  pickle: 720, jam: 1080, juice: 480, tea: 1440, driedmush: 1440, farmcheese: 720, mayo: 360, butter: 480, flour: 1440, bread: 120,
};
export const lifeOf = (g: GoodId): number => LIFE[g] ?? (isBerry(g) ? 168 : Infinity);
/** Freshness 1-0 of a lot. */
export const freshOf = (st: Store, g: GoodId, born: number, fresh = 0) => { const life = lifeOf(g) * (1 + fresh); return life === Infinity ? 1 : Math.max(0, 1 - (st.clock - born) / (life * HOUR)); };
/** What freshness does to a price: whole down to half fresh, then less. */
export const freshPay = (f: number) => (f >= 0.5 ? 1 : f >= 0.2 ? 0.85 : 0.6);
export const FRESH_WORD = (f: number) => (f >= 0.8 ? '갓 거둠' : f >= 0.5 ? '싱싱함' : f >= 0.2 ? '시들어 감' : '곧 시듦');

export const newStore = (): Store => ({ clock: 0, cool: 0, lots: {} });
/** How fast a cooled store's clock runs. */
export const COOLED = 0.5;
/** Run a store's clock from `a` to `b`; `slow` = the 신선 보관 skill's share off. */
export function runClock(s: Store, a: number, b: number, slow = 0) {
  const cooled = Math.max(0, Math.min(b, s.cool) - a);
  s.clock += (cooled * COOLED + (b - a - cooled)) * (1 - slow);
}
export const countKey = (s: Store, k: LotKey) => (s.lots[k] ?? []).reduce((a, l) => a + l[1], 0);
export const countGood = (s: Store, g: GoodId) => GRADES.reduce((a: number, q) => a + countKey(s, lotKey(g, q)), 0);
export const countAll = (s: Store) => { let n = 0; for (const k in s.lots) for (const l of s.lots[k]!) n += l[1]; return n; };
/** Put `n` in, as fresh as `born` (the store's clock; now by default). Lots of the same three hours are one. */
export function put(s: Store, k: LotKey, n: number, born = s.clock) {
  if (n <= 0) return;
  const list = (s.lots[k] ??= []), b = Math.floor(born / (3 * HOUR)), same = list.find(l => Math.floor(l[0] / (3 * HOUR)) === b);
  if (same) same[1] += n; else { list.push([Math.round(born), n]); list.sort((x, y) => x[0] - y[0]); }
}
/** Take up to `n`, the oldest first; the lots taken. */
export function take(s: Store, k: LotKey, n: number): Lot[] {
  const list = s.lots[k], out: Lot[] = []; if (!list) return out;
  while (n > 0 && list.length) { const l = list[0]!, q = Math.min(n, l[1]); out.push([l[0], q]); n -= q; l[1] -= q; if (l[1] <= 0) list.shift(); }
  if (!list.length) delete s.lots[k];
  return out;
}
export const sum = (l: Lot[]) => l.reduce((a, x) => a + x[1], 0);
/** Take `n` of a good whatever its grade, ordinary first (or the best first). How many came. */
export function takeAny(s: Store, g: GoodId, n: number, best = false): number {
  let got = 0; for (const q of best ? [...GRADES].reverse() : GRADES) { if (got >= n) break; got += sum(take(s, lotKey(g, q), n - got)); } return got;
}
/** Move goods between the stores with their freshness. */
export function moveLots(a: Store, b: Store, k: LotKey, n: number): number { const l = take(a, k, n); for (const [born, q] of l) put(b, k, q, b.clock - (a.clock - born)); return sum(l); }
/** Throw out what has gone stale; how many of what. `keep(g, born)` = extra life of a good (0-1). */
export function spoil(s: Store, fresh = 0): [GoodId, number][] {
  const out: [GoodId, number][] = [];
  for (const k of Object.keys(s.lots)) {
    const g = lotGood(k), life = lifeOf(g); if (life === Infinity) continue;
    const list = s.lots[k]!; let n = 0;
    while (list.length && s.clock - list[0]![0] >= life * (1 + fresh) * HOUR) n += list.shift()![1];
    if (!list.length) delete s.lots[k];
    if (n) out.push([g, n]);
  }
  return out;
}
/** Freshness of the oldest and the newest of a good in a store (for lists). */
export function freshRange(s: Store, k: LotKey): [number, number] | null { const l = s.lots[k]; if (!l?.length) return null; const g = lotGood(k); return [freshOf(s, g, l[0]![0]), freshOf(s, g, l[l.length - 1]![0])]; }
export const dearCrop = (c: CropId) => CROPS[c].seed >= 170 || CROPS[c].hours >= 20;
export const basePrice = (k: LotKey) => PRICE[lotGood(k)] * GRADE_PAY[lotGrade(k)]!;
/** Room left in a store. */
export const capRoom = (f: FarmSave, s: 'farm' | 'ship') => Math.max(0, capOf(f, s) - countAll(f[s]));
export const allKeys = (f: FarmSave) => [...new Set([...Object.keys(f.farm.lots), ...Object.keys(f.ship.lots)])];
