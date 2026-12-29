// The farm of before 2026-12-29 (tilled tiles, a bag and a hotbar, sprinklers, casks...), as its saves still hold it: only what is needed to pay it back once (game/farm/refund.ts).
import { AGEABLE, DAY, type CropId, type FertId, type GoodId, type HomeSave, type ProductId } from '../home';

/** What the old farm kept in `meta.home` beside the house. */
export interface OldHome extends HomeSave {
  xp?: number; land?: number; hoe?: number; can?: number; green?: 1; hives?: number; casks?: number; store?: number; barn?: number; mush?: number; mill?: 1; bagLv?: number;
  /** tiles tilled, with what grew there (the oldest saves: a list) */
  field?: Record<number, { c?: CropId }>;
  sprinklers?: number[]; sprSpare?: number;
  /** `tool:` / `seed:` / `good:` / `fert:` / `decor:` / `forge:` items and `spr`, by slot */
  bag?: ({ id: string; n: number } | null)[];
  seeds?: Partial<Record<CropId, number>>; goods?: Partial<Record<GoodId, number>>; stars?: Partial<Record<GoodId, [number, number]>>; fert?: Partial<Record<FertId, number>>;
  aging?: ({ g: GoodId; n: number; at: number } | null)[]; machines?: { p: ProductId; n?: number }[];
  barnOut?: Record<string, { g: GoodId; q: number[] }>; logs?: ({ c: CropId } | null)[];
  line?: { own?: Record<string, number>; fuel?: number };
  shipped?: Partial<Record<GoodId, number>>;
}
export const SPRINKLER_PRICE = 2500, MAX_SPRINKLERS = 8, MILL_PRICE = 12000, GREENHOUSE_PRICE = 150000, BAG_PRICE = 30000;
export const HIVES = { price: 8000, max: 3 }, CASKS = { price: 12000, max: 3 };
export const LANDS = [0, 15000, 40000, 90000].map(price => ({ price }));
export const STORES = [{ name: '바구니', price: 0 }, { name: '작은 창고', price: 12000 }, { name: '창고', price: 40000 }, { name: '큰 창고', price: 100000 }];
export const BARNS = [{ name: '', price: 0 }, { name: '축사', price: 20000 }, { name: '큰 축사', price: 50000 }];
export const MUSHROOM_HOUSES = [{ name: '', price: 0 }, { name: '버섯 재배장', price: 24000 }, { name: '큰 버섯 재배장', price: 48000 }];
/** 자동 설비 (forged): what each took. */
export const UNIT_NEEDS = {
  chest: { iron: 12, copper: 4, coal: 8 }, feeder: { copper: 14, iron: 6, coal: 10 }, mister: { copper: 12, silver: 2, coal: 8 }, harvester: { iron: 16, copper: 8, silver: 2, coal: 10 }, casker: { copper: 12, silver: 4, gold: 2, coal: 10 },
} as Record<string, Record<string, number>>;
/** Smithy recipes only the old farm had (the ores go when a piece is finished, so one left on the anvil just goes). */
export const OLD_PIECES = new Set(['copperspr', ...Object.keys(UNIT_NEEDS).map(k => `u_${k}`)]);
/** [silver, gold] among the ones of a good. */
export function starsOf(h: OldHome, g: GoodId): [number, number] {
  const n = h.goods?.[g] ?? 0, st = h.stars?.[g] ?? [0, 0], gd = Math.min(n, Math.max(0, st[1]));
  return [Math.min(n - gd, Math.max(0, st[0])), gd];
}
/** 숙성통: 0 = ordinary, 1 = silver, 2 = gold, by the days since it went in. */
export function agedStar(a: { g: GoodId; at: number }, now: number): 0 | 1 | 2 {
  const [s, g] = AGEABLE[a.g] ?? [99, 99], d = (now - a.at) / DAY;
  return d >= g ? 2 : d >= s ? 1 : 0;
}
/** The old 농사 levels: experience for each. */
const LEVELS = [0, 30, 90, 200, 380, 650, 1050, 1600, 2400, 3500, 4800, 6300, 8000, 10000, 12500, 15500, 19000, 23000, 27500, 32500];
export const oldLevel = (xp: number) => Math.max(1, LEVELS.filter(t => xp >= t).length);
