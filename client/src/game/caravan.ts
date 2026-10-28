// 사막 대상단 (N5): a caravan of Hippowdon and Camerupt that goes round the towns of 아스달, one town a day (the
// same for everyone). It sells the goods of the town it stands in cheaply; each town's Pokemon Mart buys goods at
// its own price, dear where they are wanted. Carrying goods on the roads draws 사막 도적 (bandits): lose to one
// and half your load is gone.
import type { Meta } from './types';

export interface Good { id: string; name: string; base: number; note: string }
export const GOODS: Good[] = [
  { id: 'dates', name: '대추야자', base: 400, note: '사막 오아시스에서 딴 달콤한 열매.' },
  { id: 'papyrus', name: '파피루스', base: 700, note: '강가 갈대로 만든 종이. 서기들이 찾는다.' },
  { id: 'spice', name: '향신료', base: 900, note: '먼 남쪽에서 온 붉은 가루.' },
  { id: 'glass', name: '유리구슬', base: 1100, note: '잿빛마을 불가마에서 구운 푸른 구슬.' },
  { id: 'silk', name: '비단', base: 1600, note: '해송의 배가 실어 온 고운 천.' },
  { id: 'lapis', name: '청금석', base: 2600, note: '밤하늘처럼 푸른 돌. 신전과 왕들이 탐낸다.' },
];
export const good = (id: string) => GOODS.find(g => g.id === id)!;

/** The caravan's round, and what each town makes (cheap at the caravan there) and wants (dear at its mart). */
export const TOWNS: { key: string; name: string; makes: string[]; wants: string[] }[] = [
  { key: 'asdal/cheongdong', name: '청동시티', makes: ['lapis'], wants: ['dates', 'spice'] },
  { key: 'asdal/gomnaru', name: '물보라시티', makes: ['papyrus', 'dates'], wants: ['glass'] },
  { key: 'asdal/haesong', name: '해송시티', makes: ['silk'], wants: ['papyrus', 'lapis'] },
  { key: 'asdal/gamagol', name: '잿빛마을', makes: ['glass'], wants: ['silk', 'dates'] },
  { key: 'asdal/michuhol', name: '등대시티', makes: ['spice'], wants: ['glass', 'silk'] },
  { key: 'asdal/eridu', name: '에리두시', makes: ['dates', 'spice'], wants: ['lapis', 'papyrus'] },
];
/** Where the caravan stands, and the tile it stands on (the hippo behind its merchant). */
export const CAMP: Record<string, [number, number]> = {
  'asdal/cheongdong': [20, 27], 'asdal/gomnaru': [7, 10], 'asdal/haesong': [40, 18], 'asdal/gamagol': [10, 10],
  'asdal/michuhol': [19, 30], 'asdal/eridu': [41, 23],
};
/** Pokemon Marts, by the town they are in (nineveh has no caravan stop but buys all the same). */
export const MARTS: Record<string, string> = {
  'asdal/cd_mart': 'asdal/cheongdong', 'asdal/hs_mart': 'asdal/haesong', 'asdal/gm_mart': 'asdal/gamagol',
  'asdal/mc_mart': 'asdal/michuhol', 'asdal/er_mart': 'asdal/eridu', 'asdal/nv_mart': 'asdal/nineveh',
};
export const CAPACITY = 10;

const DAY = 86_400_000;
export const today = (now = new Date()) => Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / DAY);
const hash = (n: number) => { let x = (n * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d) >>> 0; return (x ^ (x >>> 12)) >>> 0; };

export const caravanTown = (now = new Date()) => TOWNS[today(now) % TOWNS.length]!;
/** Today's swing on a price: 0.85 .. 1.15, per town and good. */
const swing = (town: string, id: string, day: number) => 0.85 + (hash(day * 131 + [...town + id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % 31) / 100;

/** What the caravan asks for a good where it stands today. */
export function buyPrice(id: string, now = new Date()) {
  const t = caravanTown(now);
  const mult = t.makes.includes(id) ? 0.7 : t.wants.includes(id) ? 2.4 : 1.2;   // never below what this town pays (no buying and selling back on the spot)
  return Math.round(good(id).base * mult * swing(t.key, id, today(now)) / 10) * 10;
}
/** What a town (its mart, or the caravan when it stands there) pays for a good. */
export function sellPrice(town: string, id: string, now = new Date()) {
  const t = TOWNS.find(x => x.key === town);
  const mult = !t ? 1.1 : t.wants.includes(id) ? 1.7 : t.makes.includes(id) ? 0.5 : 0.85;
  return Math.round(good(id).base * mult * swing(town, id, today(now) + 1) / 10) * 10;
}

export const cargo = (meta: Meta): Record<string, number> => meta.asdal?.cargo ?? {};
export const load = (meta: Meta) => Object.values(cargo(meta)).reduce((a, b) => a + b, 0);

/** Lost to a bandit: half of every good (rounded up) is taken. Returns how many were taken. */
export function robbed(meta: Meta) {
  const c = (meta.asdal ??= {}).cargo ??= {};
  let n = 0;
  for (const id of Object.keys(c)) { const k = Math.ceil(c[id]! / 2); c[id]! -= k; n += k; if (!c[id]) delete c[id]; }
  return n;
}

/** Roads where bandits lie in wait for anyone carrying goods, and where they stand. */
export const AMBUSH: Record<string, [number, number, 'up' | 'down' | 'left' | 'right']> = {
  'asdal/route6': [15, 33, 'right'], 'asdal/river': [33, 44, 'left'], 'asdal/route2': [17, 11, 'down'], 'asdal/route5': [10, 30, 'down'],
};
export const BANDITS: [string, number][][] = [
  [['krookodile', 46], ['scrafty', 45], ['drapion', 46]],
  [['cacturne', 45], ['sandslash', 45], ['hippowdon', 47]],
  [['liepard', 45], ['honchkrow', 46], ['mandibuzz', 46]],
];
/** Whether a bandit waits on this road today (about one road in two, if you carry goods). */
export const banditHere = (key: string, meta: Meta, now = new Date()) => !!AMBUSH[key] && load(meta) > 0 && hash(today(now) * 977 + key.length * 13 + key.charCodeAt(7)) % 2 === 0;
