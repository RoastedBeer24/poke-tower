// 마이 하우스's house and everything the rest of the game asks 마이 하우스 for: what things are called and worth (crops, goods,
// berries), items by id (`good:leek+2`, `seed:leek`, `forge:nails:1`, `decor:<id>`), the calendar (seasons, rain days), the
// house (four levels bought with TP), its furniture, floors, wallpapers, music and pond. Rules only, no UI.
//
// The farm itself is a save of its own, `meta.farm` (game/farm/, docs/home-remake.md): zones, workers, stores, orders.
// `homeOf(meta)` pairs the two (farm/link.ts), so `giveItem` / `heldItem` / `takeGood` here act on the farm's stores.
// Nothing under game/farm/ may read this file's constants while it loads (the two import each other).
// Seasons follow the real local month (봄 3-5, 여름 6-8, 가을 9-11, 겨울 12-2); rain days are drawn from the local day number,
// so every device agrees (~20%, fewer in winter, which has snow days instead).
import { FARM_MAP } from './farm/map';
import { farmFor, pair } from './farm/link';
import { countGood, countKey, lotKey, take as takeLots } from './farm/goods';
import { comeIn } from './farm/sync';
import { buyFert as buyFertNew, buySeed as buySeedNew, farmOf, farmRanks, run as runFarm } from './farm/farm';
import { seedCost } from './farm/engine';
import type { Meta } from './types';
import { koItem } from './dex';
import { addTp, type TpSource } from './tp';
import { profLevel } from './skills';
import { FISH } from './games/fishing';
import homerooms from '../data/homerooms.json';
import homeSkins from '../data/homeskins.json';

/** Berry trees (pokeemerald's own trees and bag icons): planted from bought berries, picked again and again; the last
 *  six come only from a mutation (two neighbouring trees, XY's pairs: MUTATIONS). Picked berries are goods with the
 *  item's id, so they ship, or go into the item bag (`toBag`) as held items. */
export const BERRY_KINDS = ['cheri', 'chesto', 'pecha', 'rawst', 'aspear', 'leppa', 'oran', 'persim', 'razz', 'wepear', 'figy', 'mago',
  'aguav', 'iapapa', 'lum', 'sitrus', 'cornn', 'watmel', 'pomeg', 'kelpsy', 'qualot', 'hondew', 'grepa', 'tamato', 'nanab', 'pinap'] as const;
export type BerryKind = typeof BERRY_KINDS[number];
export type BerryId = `${BerryKind}berry`;
export type CropId = 'mushroom' | 'leek' | 'bamboo' | 'root' | 'bigmushroom' | 'tartapple' | 'sweetapple' | 'herb' | 'balm' | 'syrupyapple'
  | 'lettuce' | 'potato' | 'onion' | 'cucumber' | 'tomato' | 'basil' | 'pepper' | 'strawberry' | 'pumpkin' | 'wheat' | BerryId;
export type ProductId = 'pickle' | 'jam' | 'juice' | 'tea' | 'driedmush' | 'farmcheese' | 'mayo' | 'butter' | 'flour' | 'bread' | 'pumpkinoil';
/** 요리 재료 (game/sandwich.ts curries / picnic dishes): fishing's fillet, the 원예 노점's rice and curry powder. */
export type KitchenGood = 'fillet' | 'rice' | 'currypowder';
export type GoodId = CropId | ProductId | AnimalGood | KitchenGood | 'shroomspore' | 'foongspore' | 'nugget' | 'pearl' | 'bigpearl' | 'bigroot';
/** 목장 생산물: what house Pokemon bring (petGift), made into dairy at the 가공기. */
export type AnimalGood = 'honey' | 'milk' | 'egg' | 'wool';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export const SEASON_KO: Record<Season, string> = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
export interface CropDef {
  id: CropId; name: string;
  /** pokeemerald berry tree whose growth stages it is drawn with (public/town/chars/berry_<tree>_*.png) */
  tree: string;
  seed: number; // seed price (TP)
  hours: number; // growing time when always watered
  regrow?: number; // hours until it is ripe again after picking (none: picked once)
  yield: [number, number];
  level: number; // farm level that unlocks it
  xp: number;
  seasons: Season[]; // in season: grows x SEASON_SPEED, SEASON_EXTRA chance of one more
  /** a berry tree (ripe = berry_<tree>.png, its own bag icon) */
  berry?: true;
  /** not sold: only a mutation brings it */
  mutant?: true;
  /** a berry's ship price (PRICE) */
  price?: number;
}
/** Balance (docs/tp-economy.md 마이 하우스): about 150-300 TP a plot a day for a player who checks in a few times. */
export const CROPS: Record<CropId, CropDef> = {
  mushroom: { id: 'mushroom', name: '작은버섯', tree: 'pecha', seed: 10, hours: 1, yield: [1, 1], level: 1, xp: 1, seasons: ['spring', 'autumn'] },
  leek: { id: 'leek', name: '대파', tree: 'wepear', seed: 25, hours: 3, yield: [1, 1], level: 1, xp: 3, seasons: ['autumn', 'winter'] },
  bamboo: { id: 'bamboo', name: '작은죽순', tree: 'lum', seed: 80, hours: 4, regrow: 3, yield: [1, 1], level: 2, xp: 3, seasons: ['spring', 'summer'] },
  root: { id: 'root', name: '힘의뿌리', tree: 'chesto', seed: 60, hours: 6, yield: [1, 2], level: 3, xp: 6, seasons: ['winter', 'spring'] },
  bigmushroom: { id: 'bigmushroom', name: '큰버섯', tree: 'razz', seed: 90, hours: 8, yield: [1, 1], level: 4, xp: 8, seasons: ['autumn', 'winter'] },
  tartapple: { id: 'tartapple', name: '새콤한사과', tree: 'cheri', seed: 300, hours: 12, regrow: 8, yield: [2, 2], level: 5, xp: 10, seasons: ['summer'] },
  sweetapple: { id: 'sweetapple', name: '달콤한사과', tree: 'persim', seed: 300, hours: 12, regrow: 8, yield: [2, 2], level: 5, xp: 10, seasons: ['autumn'] },
  herb: { id: 'herb', name: '부활초', tree: 'oran', seed: 160, hours: 16, yield: [1, 1], level: 6, xp: 16, seasons: ['spring', 'summer'] },
  balm: { id: 'balm', name: '향기버섯', tree: 'mago', seed: 260, hours: 24, yield: [1, 1], level: 8, xp: 24, seasons: ['winter'] },
  syrupyapple: { id: 'syrupyapple', name: '꿀맛사과', tree: 'sitrus', seed: 700, hours: 24, regrow: 16, yield: [2, 2], level: 10, xp: 24, seasons: ['summer', 'autumn'] },
  // 2026-12: ordinary vegetables (Scarlet / Violet's sandwich ingredients and Sword / Shield's potatoes as icons, tools/home.py API_CROPS)
  lettuce: { id: 'lettuce', name: '양상추', tree: 'aguav', seed: 30, hours: 2, yield: [1, 1], level: 1, xp: 2, seasons: ['spring', 'autumn'] },
  potato: { id: 'potato', name: '감자', tree: 'rawst', seed: 40, hours: 4, yield: [1, 2], level: 2, xp: 4, seasons: ['spring', 'autumn'] },
  onion: { id: 'onion', name: '양파', tree: 'aspear', seed: 50, hours: 5, yield: [1, 1], level: 2, xp: 5, seasons: ['spring', 'winter'] },
  cucumber: { id: 'cucumber', name: '오이', tree: 'lum', seed: 150, hours: 8, regrow: 5, yield: [2, 2], level: 4, xp: 6, seasons: ['summer'] },
  tomato: { id: 'tomato', name: '토마토', tree: 'figy', seed: 180, hours: 10, regrow: 6, yield: [2, 3], level: 4, xp: 7, seasons: ['summer'] },
  basil: { id: 'basil', name: '바질', tree: 'wepear', seed: 200, hours: 10, yield: [1, 1], level: 5, xp: 12, seasons: ['summer'] },
  pepper: { id: 'pepper', name: '파프리카', tree: 'razz', seed: 240, hours: 12, regrow: 8, yield: [2, 2], level: 7, xp: 9, seasons: ['summer', 'autumn'] },
  strawberry: { id: 'strawberry', name: '딸기', tree: 'pecha', seed: 360, hours: 14, regrow: 10, yield: [2, 3], level: 8, xp: 11, seasons: ['spring'] },
  // the pumpkin: a slow, valuable autumn crop (its icon made with PixelLab, tools/home_icons/pumpkin.png)
  pumpkin: { id: 'pumpkin', name: '호박', tree: 'watmel', seed: 600, hours: 30, yield: [1, 1], level: 9, xp: 30, seasons: ['autumn'] },
  // 밀 (owner's pick 5, 2026-12): spring to autumn; ground at the 풍차 into 밀가루, baked in the 가공기 into 빵 (a sandwich's bread)
  wheat: { id: 'wheat', name: '밀', tree: 'cornn', seed: 80, hours: 10, yield: [2, 3], level: 3, xp: 8, seasons: ['spring', 'summer', 'autumn'] },
  ...berryDefs(),
};
/** Berry tree numbers: [kind, seed price, hours, regrow hours, yield, farm level, ship price, season]; mutants have no seed price. */
function berryDefs(): Record<BerryId, CropDef> {
  const B: [BerryKind, number, number, number, [number, number], number, number, Season][] = [
    ['cheri', 150, 12, 10, [3, 4], 1, 22, 'summer'], ['chesto', 150, 12, 10, [3, 4], 1, 22, 'winter'], ['pecha', 150, 12, 10, [3, 4], 1, 22, 'spring'],
    ['rawst', 150, 12, 10, [3, 4], 1, 22, 'autumn'], ['aspear', 150, 12, 10, [3, 4], 1, 22, 'winter'], ['leppa', 220, 16, 12, [3, 4], 2, 30, 'autumn'],
    ['oran', 200, 14, 10, [3, 4], 2, 26, 'spring'], ['persim', 220, 16, 12, [3, 4], 2, 30, 'autumn'], ['razz', 260, 16, 12, [3, 4], 3, 34, 'summer'], ['nanab', 220, 14, 10, [3, 4], 2, 28, 'spring'], ['pinap', 300, 18, 12, [3, 4], 4, 38, 'winter'],
    ['wepear', 260, 16, 12, [3, 4], 3, 34, 'spring'], ['figy', 400, 20, 14, [3, 4], 5, 45, 'summer'], ['mago', 400, 20, 14, [3, 4], 5, 45, 'autumn'],
    ['aguav', 400, 20, 14, [3, 4], 5, 45, 'winter'], ['iapapa', 400, 20, 14, [3, 4], 5, 45, 'spring'], ['lum', 450, 24, 16, [2, 3], 6, 90, 'summer'],
    ['sitrus', 450, 24, 16, [2, 3], 6, 90, 'autumn'], ['cornn', 700, 30, 20, [3, 5], 9, 100, 'autumn'], ['watmel', 900, 36, 24, [2, 3], 9, 190, 'summer'],
    ['pomeg', 0, 24, 16, [2, 3], 1, 260, 'autumn'], ['kelpsy', 0, 24, 16, [2, 3], 1, 260, 'spring'], ['qualot', 0, 24, 16, [2, 3], 1, 260, 'summer'],
    ['hondew', 0, 24, 16, [2, 3], 1, 260, 'winter'], ['grepa', 0, 24, 16, [2, 3], 1, 260, 'autumn'], ['tamato', 0, 24, 16, [2, 3], 1, 260, 'summer'],
  ];
  return Object.fromEntries(B.map(([k, seed, hours, regrow, y, level, price, se]) => {
    const id = `${k}berry` as BerryId;
    return [id, { id, name: koItem(id), tree: k, seed, hours, regrow, yield: y, level, xp: Math.round(hours / 2), seasons: [se], berry: true, price, ...(seed ? {} : { mutant: true }) } as CropDef];
  })) as Record<BerryId, CropDef>;
}
export const isBerry = (g: string): g is BerryId => g.endsWith('berry') && (CROPS as Record<string, CropDef>)[g]?.berry === true;
/** XY's berry mutations: a tree picked next to (4 sides) the other parent may bear one of the child as well. */
export const MUTATIONS: [BerryId, BerryId, BerryId][] = [
  ['iapapaberry', 'magoberry', 'pomegberry'], ['chestoberry', 'persimberry', 'kelpsyberry'], ['oranberry', 'pechaberry', 'qualotberry'],
  ['aspearberry', 'leppaberry', 'hondewberry'], ['aguavberry', 'figyberry', 'grepaberry'], ['lumberry', 'sitrusberry', 'tamatoberry'],
];
export const CROP_IDS = Object.keys(CROPS) as CropId[];
/** What a good sells for at 펠리퍼 택배. */
export const PRICE: Record<GoodId, number> = {
  // 2026-12 economy pass: regrowing crops (picked again every few hours) about 40% cheaper, the dearest single crops a little
  mushroom: 24, leek: 60, bamboo: 50, root: 110, bigmushroom: 240, tartapple: 100, sweetapple: 100, herb: 380, balm: 600, syrupyapple: 250,
  lettuce: 50, potato: 70, onion: 110, cucumber: 55, tomato: 65, basil: 330, pepper: 100, strawberry: 120, pumpkin: 1100, wheat: 45,
  honey: 150, milk: 120, egg: 100, wool: 220, nugget: 500, pearl: 70, bigpearl: 280, bigroot: 200, fillet: 90, rice: 30, currypowder: 45, shroomspore: 260, foongspore: 260,
  pickle: 400, jam: 460, juice: 560, tea: 860, driedmush: 1080, farmcheese: 560, mayo: 460, butter: 840, flour: 290, bread: 1250, pumpkinoil: 2480,
  ...Object.fromEntries(BERRY_KINDS.map(k => [`${k}berry`, CROPS[`${k}berry`].price!])) as Record<BerryId, number>,
};
export const GOOD_NAME: Record<GoodId, string> = {
  ...Object.fromEntries(CROP_IDS.map(c => [c, CROPS[c].name])) as Record<CropId, string>,
  honey: '달콤한꿀', milk: '모모우유', egg: '럭키알', wool: '메리프 양털', nugget: '금구슬', pearl: '진주', bigpearl: '큰진주', bigroot: '큰뿌리',
  fillet: '훈제토막', rice: '라이스', currypowder: '카레파우더', shroomspore: '버섯꼬의포자', foongspore: '깜놀버슬의포자', // official Scarlet/Violet names (PKHeX text_Items_ko)
  pickle: '대파절임', jam: '사과잼', juice: '꿀사과주스', tea: '허브차', driedmush: '말린버섯', farmcheese: '목장치즈', mayo: '럭키마요', butter: '모모버터', flour: '밀가루', bread: '빵', pumpkinoil: '호박기름',
};
export const GOOD_IDS = Object.keys(PRICE) as GoodId[];
/** 작물 품질 (Stardew Valley's stars): 0 보통, 1 은별, 2 금별; shipped at x1 / x1.25 / x1.5. Kept as counts inside `goods`
 *  (`HomeSave.stars`): any use takes ordinary ones first. Each grade is an item of its own (owner's call, 2026-12, as in Stardew
 *  Valley: goodId), with its own bag stack, row in the shed and row in the shipping list. */
export const STAR_PAY = [1, 1.25, 1.5, 3];
export const STAR_NAME = ['', '은별', '금별', '프리즘별'];
/** 비료: bought from the gardener or made at the 퇴비통 (COMPOST crops of any kind -> one 기본 비료); put into the soil when
 *  planting (`HomeSave.fertOn`), they raise that planting's chance of silver / gold stars. */
export type FertId = 'basic' | 'deluxe';
export const FERTS: Record<FertId, { name: string; price: number; silver: number; gold: number }> = {
  basic: { name: '기본 비료', price: 120, silver: 0.25, gold: 0.05 },
  deluxe: { name: '고급 비료', price: 450, silver: 0.3, gold: 0.2 },
};
export const goodIcon = (g: GoodId) => `${import.meta.env.BASE_URL}home/items/${g}.png`;

export const FARM: string = FARM_MAP;
/** 온실 inside (tools/region/maps/home.py: the flower shop room with its own field). */
export const GREEN = 'asdal/home_green';
export const HOUSE_LEVELS = [
  { name: '오두막', price: 0, note: '침대 하나만 놓인 작은 집. 가구는 사서 놓는다.' },
  { name: '단층집', price: 25000, note: '부엌과 식탁이 있는 집. 부엌에서 포켓몬 카페를 열 수 있다.' },
  { name: '2층집', price: 60000, note: '계단을 놓아 위층 방이 생긴다.' },
];
/** The house's rooms by level (tools/region/maps/home.py). */
export const HOUSE_MAP = ['asdal/home_cabin', 'asdal/home_1f', 'asdal/home_1f2'];
/** The farm buildings one can walk into besides the greenhouse: 축사, 버섯 재배장, 풍차. No furniture, no floors / wallpapers there. */
export const BARN_ROOM = 'asdal/home_barn', MUSH_ROOM = 'asdal/home_mush', MILL_ROOM = 'asdal/home_mill';
export const FARM_ROOMS = new Set([BARN_ROOM, MUSH_ROOM, MILL_ROOM]);
export const HOME_MAPS = new Set([FARM, 'asdal/home_cabin', 'asdal/home_1f', 'asdal/home_1f2', 'asdal/home_2f', 'asdal/home_green', ...FARM_ROOMS]);
/** Every player's home uses the same map keys, so a position on them also says whose home it is (`home` = the owner's id).
 *  Is another player (on `map`, in `home`) in the same place as me (in `mine`)? Off the home maps the map alone decides. */
export const onHomeMap = (map: string) => map.startsWith('asdal/home');
export const sameHome = (map: string, home: string | undefined, mine: string | undefined) =>
  !onHomeMap(map) || (!!home && !!mine && home.toLowerCase() === mine.toLowerCase());
/** The farm level of a save, old farm or new. */
export const farmLv = (meta: Meta) => (profLevel('farm', meta.farm?.xp ?? 0));

// --- seasons and weather (the real local calendar; game/tp.ts today() counts the same local days) ---
export const DAY = 86400_000;
/** The local day number of a moment (game/tp.ts today()). */
export const dayOf = (t: number) => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / DAY);
export function seasonOfDay(d: number): Season {
  const m = new Date(d * DAY).getUTCMonth() + 1;
  return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter';
}
export const seasonAt = (t = Date.now()) => seasonOfDay(dayOf(t));
/** In season: x1.25 growth and a 40% chance of one more (2026-12 economy pass: a flat +1 tripled the dear single crops). */
export const SEASON_SPEED = 1.25, SEASON_EXTRA = 0.4;
export const inSeason = (c: CropId, s: Season) => CROPS[c].seasons.includes(s);
/** Chance of a rain day by season (winter: snow days instead, which only look white). */
export const RAIN_RATE: Record<Season, number> = { spring: 0.22, summer: 0.2, autumn: 0.2, winter: 0.06 };
export const SNOW_RATE = 0.15;
export type FarmWeather = 'rain' | 'snow' | null;
/** A number in [0, 1) from a day number, the same on every device. */
function dayHash(d: number): number {
  let x = Math.imul(d ^ 0x5bd1e995, 0x9e3779b1) >>> 0;
  x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b) >>> 0;
  x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35) >>> 0;
  x ^= x >>> 16;
  return (x >>> 0) / 2 ** 32;
}
export function weatherOfDay(d: number): FarmWeather {
  const u = dayHash(d), s = seasonOfDay(d);
  if (u < RAIN_RATE[s]) return 'rain';
  return s === 'winter' && u < RAIN_RATE.winter + SNOW_RATE ? 'snow' : null;
}
export const weatherAt = (t = Date.now()) => weatherOfDay(dayOf(t));
/** 폭풍우: some rain days (about two in five) are storms at the beach: the day 가이오가 can be met (game/games/fishing.ts).
 *  A pure function of the day, like the rain, so every device agrees. */
export const stormOfDay = (d: number) => weatherOfDay(d) === 'rain' && dayHash(d * 31 + 7) < 0.4;

// --- the 가공기 (processing machine): crops -> goods, in real time ---
export interface Recipe { id: ProductId; name: string; from: GoodId[]; n: number; hours: number; /** needs the 풍차 built (HomeSave.mill) */ mill?: true }
/** Each pays about x2.25 what its inputs ship for (PRICE). */
export const RECIPES: Record<ProductId, Recipe> = {
  pickle: { id: 'pickle', name: '대파절임', from: ['leek'], n: 3, hours: 1 },
  jam: { id: 'jam', name: '사과잼', from: ['tartapple', 'sweetapple'], n: 2, hours: 2 },
  juice: { id: 'juice', name: '꿀사과주스', from: ['syrupyapple'], n: 1, hours: 2 },
  tea: { id: 'tea', name: '허브차', from: ['herb'], n: 1, hours: 3 },
  driedmush: { id: 'driedmush', name: '말린버섯', from: ['bigmushroom'], n: 2, hours: 3 },
  // 목장 생산물 (house Pokemon's gifts)
  farmcheese: { id: 'farmcheese', name: '목장치즈', from: ['milk'], n: 2, hours: 3 },
  mayo: { id: 'mayo', name: '럭키마요', from: ['egg'], n: 2, hours: 2 },
  butter: { id: 'butter', name: '모모버터', from: ['milk'], n: 3, hours: 4 },
  // 풍차 · 빵 (owner's pick 5): wheat ground at the windmill, flour baked into bread (makeSandwich: bread adds minutes by its stars)
  flour: { id: 'flour', name: '밀가루', from: ['wheat'], n: 3, hours: 1, mill: true },
  bread: { id: 'bread', name: '빵', from: ['flour'], n: 2, hours: 2 },
  // lamp oil for 깊은 갱도 (game/shaft.ts JAR)
  pumpkinoil: { id: 'pumpkinoil', name: '호박기름', from: ['pumpkin'], n: 1, hours: 2 },
};
/** Prices as they were on the old farm: what its leftovers are paid back at (farm/refund.ts). */
export const OLD_PRICE: Record<GoodId, number> = { ...PRICE }, OLD_SEED = Object.fromEntries(CROP_IDS.map(c => [c, CROPS[c].seed])) as Record<CropId, number>;
// The new farm works by itself round the clock, so what is dear is less so there (seeds and goods alike; what costs little stays): a farm with everything brings about 20,000 TP a day (tests/newFarm.test.ts FARMBAL).
export const mildPrice = (p: number) => (p <= 100 ? p : Math.round((100 + (p - 100) * 0.5) / 5) * 5);
for (const p of Object.keys(RECIPES) as ProductId[]) { const a = Math.max(...RECIPES[p].from.map(g => OLD_PRICE[g])), b = p === 'bread' ? PRICE.flour : Math.max(...RECIPES[p].from.map(g => mildPrice(OLD_PRICE[g]))); PRICE[p] = Math.round((OLD_PRICE[p] * b) / a / 5) * 5; }
  for (const g of Object.keys(PRICE) as GoodId[]) if (!(g in RECIPES)) PRICE[g] = mildPrice(PRICE[g]);
  for (const c of CROP_IDS) CROPS[c].seed = mildPrice(CROPS[c].seed);
export const PRODUCT_IDS = Object.keys(RECIPES) as ProductId[];   // 가공 장인 +1

// --- furniture: Emerald's secret base decorations (public/town/chars: dolls and cushions are object events, the rest
// the decorations' own metatiles, tools/town/decor.py) ---
export type DecorCat = 'doll' | 'cushion' | 'desk' | 'plant' | 'ornament' | 'mat' | 'poster' | 'garden' | 'play';
export const DECOR_CATS: [DecorCat, string][] = [['doll', '인형'], ['cushion', '쿠션'], ['desk', '책상 · 의자'], ['plant', '화분'], ['ornament', '장식'], ['mat', '매트'], ['poster', '포스터'], ['garden', '야외 가구'], ['play', '놀이 가구']];
export interface DecorDef {
  id: string; name: string; price: number; cat: DecorCat;
  /** sprite size (px) and frames in its sheet (chars/<id>.png) */
  w: number; h: number; frames: number;
  big?: boolean;
  /** lies on the floor (mats): walked over, drawn under everyone */
  flat?: boolean;
  /** hangs on a wall (posters): put on the wall tile you face, indoors */
  wall?: boolean;
  /** only made at the smithy (forge.ts d_<id>), never sold */
  forged?: boolean;
  /** only from the Game Corner's prize counter (games/gp.ts PRIZES), never sold */
  corner?: boolean;
  /** given by a farm Pokemon (KEEP), never sold */
  gift?: boolean;
  /** more tiles it stands on, from its own (blocked like its own unless `flat`) */
  foot?: [number, number][];
}
const DOLLS: [string, string][] = [
  ['pichu', '피츄'], ['pikachu', '피카츄'], ['marill', '마릴'], ['togepi', '토게피'], ['cyndaquil', '브케인'], ['chikorita', '치코리타'],
  ['totodile', '리아코'], ['jigglypuff', '푸린'], ['meowth', '나옹'], ['clefairy', '삐삐'], ['ditto', '메타몽'], ['smoochum', '뽀뽀라'],
  ['treecko', '나무지기'], ['torchic', '아차모'], ['mudkip', '물짱이'], ['duskull', '해골몽'], ['wynaut', '마자'], ['baltoy', '오뚝군'],
  ['kecleon', '켈리몬'], ['azurill', '루리리'], ['skitty', '에나비'], ['swablu', '파비코'], ['gulpin', '꼴깍몬'], ['lotad', '연꽃몬'], ['seedot', '도토링'],
];
const BIG: [string, string][] = [
  ['snorlax', '잠만보'], ['rhydon', '코뿌리'], ['lapras', '라프라스'], ['venusaur', '이상해꽃'], ['charizard', '리자몽'], ['blastoise', '거북왕'],
  ['wailmer', '고래왕자'], ['regirock', '레지락'], ['regice', '레지아이스'], ['registeel', '레지스틸'],
];
const CUSHIONS: [string, string][] = [
  ['pika', '피카 쿠션'], ['round', '동글 쿠션'], ['kiss', '키스 쿠션'], ['zigzag', '지그재그 쿠션'], ['spin', '빙글 쿠션'], ['diamond', '다이아 쿠션'],
  ['ball', '몬스터볼 쿠션'], ['grass', '풀 쿠션'], ['fire', '불꽃 쿠션'], ['water', '물 쿠션'],
];
/** Secret base decorations (tools/town/decor.py PICK): [pokeemerald id, name, price, category, blocks wide, high]. */
const BASE_DECOR: [string, string, number, DecorCat, number, number][] = [
  ['small_desk', '작은 책상', 1000, 'desk', 1, 1], ['pokemon_desk', '포켓몬 책상', 1000, 'desk', 1, 1],
  ['small_chair', '작은 의자', 700, 'desk', 1, 1], ['pokemon_chair', '포켓몬 의자', 700, 'desk', 1, 1], ['heavy_chair', '묵직한 의자', 700, 'desk', 1, 1],
  ['pretty_chair', '예쁜 의자', 700, 'desk', 1, 1], ['comfort_chair', '편안한 의자', 700, 'desk', 1, 1], ['ragged_chair', '낡은 의자', 700, 'desk', 1, 1],
  ['brick_chair', '벽돌 의자', 700, 'desk', 1, 1], ['camp_chair', '캠프 의자', 700, 'desk', 1, 1], ['hard_chair', '딱딱한 의자', 700, 'desk', 1, 1],
  ['red_plant', '빨간 화분', 1000, 'plant', 1, 2], ['tropical_plant', '열대 화분', 1000, 'plant', 1, 2], ['pretty_flowers', '예쁜 꽃 화분', 1000, 'plant', 1, 2],
  ['colorful_plant', '알록달록 화분', 1700, 'plant', 2, 2], ['big_plant', '큰 화분', 1700, 'plant', 2, 2], ['gorgeous_plant', '화려한 화분', 1700, 'plant', 2, 2],
  ['red_brick', '빨간 벽돌', 300, 'ornament', 1, 2], ['yellow_brick', '노란 벽돌', 300, 'ornament', 1, 2], ['blue_brick', '파란 벽돌', 300, 'ornament', 1, 2],
  ['red_balloon', '빨간 풍선', 300, 'ornament', 1, 1], ['blue_balloon', '파란 풍선', 300, 'ornament', 1, 1], ['yellow_balloon', '노란 풍선', 300, 'ornament', 1, 1],
  ['solid_board', '튼튼한 판자', 1000, 'ornament', 1, 2], ['tire', '타이어', 300, 'ornament', 2, 2], ['sand_ornament', '모래 장식', 1000, 'ornament', 1, 2],
  ['tv', 'TV', 1000, 'ornament', 1, 1], ['round_tv', '둥근 TV', 1300, 'ornament', 1, 1], ['cute_tv', '귀여운 TV', 1300, 'ornament', 1, 1],
  ['glitter_mat', '반짝이 매트', 700, 'mat', 1, 1], ['jump_mat', '점프 매트', 700, 'mat', 1, 1], ['spin_mat', '빙글 매트', 700, 'mat', 1, 1],
  ['ball_poster', '몬스터볼 포스터', 300, 'poster', 1, 1], ['green_poster', '초록 포스터', 300, 'poster', 1, 1], ['red_poster', '빨간 포스터', 300, 'poster', 1, 1],
  ['blue_poster', '파란 포스터', 300, 'poster', 1, 1], ['cute_poster', '귀여운 포스터', 300, 'poster', 1, 1], ['pika_poster', '피카 포스터', 500, 'poster', 2, 1],
  ['long_poster', '긴 포스터', 500, 'poster', 2, 1], ['sea_poster', '바다 포스터', 500, 'poster', 2, 1], ['sky_poster', '하늘 포스터', 500, 'poster', 2, 1],
  ['kiss_poster', '키스 포스터', 500, 'poster', 2, 1],
];
export const DECOR: Record<string, DecorDef> = Object.fromEntries([
  ...DOLLS.map(([k, n]) => [`${k}_doll`, { id: `${k}_doll`, name: `${n} 인형`, price: 1000, cat: 'doll', w: 16, h: 16, frames: 9 }]),
  ...BIG.map(([k, n]) => [`big_${k}_doll`, { id: `big_${k}_doll`, name: `큰 ${n} 인형`, price: 5000, cat: 'doll', w: 32, h: 32, frames: 9, big: true }]),
  ...CUSHIONS.map(([k, n]) => [`${k}_cushion`, { id: `${k}_cushion`, name: n, price: 500, cat: 'cushion', w: 16, h: 16, frames: 9 }]),
  ...BASE_DECOR.map(([k, n, price, cat, w, h]) => [`decor_${k}`, { id: `decor_${k}`, name: n, price, cat, w: w * 16, h: h * 16, frames: 1, ...(cat === 'mat' ? { flat: true } : {}), ...(cat === 'poster' ? { wall: true } : {}) }]),
] as [string, DecorDef][]);
// Copper pieces made only at the smithy (2026-12; pictures by tools/minecraft_pl.py, PixelLab).
for (const [k, name] of [['copper_lantern', '구리 등불'], ['weathervane', '구리 풍향계']] as const)
  DECOR[`decor_${k}`] = { id: `decor_${k}`, name, price: 0, cat: 'ornament', w: 16, h: 32, frames: 1, forged: true };
// 걸작 (game/masterpiece.ts): made over days at the private smithy; pictures = the smithy goods icons (tools/masterpiece_decor.py).
for (const [k, name] of [['blade', '명검'], ['shield', '강철 대방패'], ['statue', '청동 수호상'], ['crown', '황금 왕관']] as const)
  DECOR[`decor_m_${k}`] = { id: `decor_m_${k}`, name, price: 0, cat: 'ornament', w: 32, h: 32, frames: 1, forged: true };
// The Game Corner's prizes (games/gp.ts CORNER_DECOR): Emerald's Game Corner dolls and Battle Frontier's big Regi dolls.
for (const id of ['treecko_doll', 'torchic_doll', 'mudkip_doll', 'big_regirock_doll', 'big_regice_doll', 'big_registeel_doll']) DECOR[id]!.corner = true;
// 농장 꾸미기 (owner's pick 11): garden pieces from Emerald's own metatiles (tools/town/farmdecor.py), for the farm too.
// Flower beds and the path lie flat (walked over); the rest stand like any furniture.
export const GARDEN: [string, string, number, boolean, boolean?][] = [
  ['flower_red', '빨간 꽃밭', 200, true], ['flower_pink', '분홍 꽃밭', 200, true], ['flower_yellow', '노란 꽃밭', 200, true], ['flower_blue', '하늘색 꽃밭', 200, true],
  ['path', '돌길', 100, true], ['fence', '통나무 울타리', 150, false], ['fence_post', '울타리 기둥', 150, false],
  ['flowerbox', '꽃 상자', 600, false], ['flowerbox_red', '빨간 꽃 상자', 600, false], ['sign', '나무 표지판', 400, false],
  ['bush_round', '둥근 덤불', 500, false], ['bush', '작은 덤불', 500, false],
  // 야외 가구 (owner's pick 1, 2026-12): pieces that call (or keep off) the garden guests' types (game/gardenGuests.ts LURES);
  // the rock is Emerald's grey boulder (farmdecor.py), the rest PixelLab (tools/farm_pl.py, owner's call: no game has them)
  ['rocks', '바위 정원', 800, false], ['fountain', '작은 분수', 2500, false, true], ['campfire', '장작불', 1200, false], ['feeder', '새 모이통', 1000, false, true],
];
for (const [k, name, price, flat, tall] of GARDEN) DECOR[`decor_g_${k}`] = { id: `decor_g_${k}`, name, price, cat: 'garden', w: 16, h: tall ? 32 : 16, frames: 1, ...(flat ? { flat: true } : {}) };
// 허수아비: made only at the smithy (forge.ts d_g_scarecrow); keeps flying guests off and 밭 서리꾼 away (game/thief.ts)
DECOR.decor_g_scarecrow = { id: 'decor_g_scarecrow', name: '허수아비', price: 0, cat: 'garden', w: 16, h: 32, frames: 1, forged: true };
// 놀이 가구 (owner's pick H10, 2026-12), the food bowl and the memorial frame: Emerald's own pictures (tools/town/playdecor.py).
// What they do for the farm Pokemon: game/farm/ (먹이통, 놀이).
const around3: [number, number][] = [[-1, 0], [1, 0], [-1, -1], [0, -1], [1, -1]];
const PLAY_DECOR: [string, string, number, number, number, Partial<DecorDef>?][] = [
  ['bowl', '먹이통', 800, 16, 16], ['ball', '공', 300, 16, 16], ['log', '통나무 놀이대', 600, 16, 16],
  ['slide', '미끄럼틀', 3000, 48, 64, { foot: [[1, 0], [0, -1], [1, -1], [0, -2], [1, -2]] }],
  ['pool', '물놀이장', 2500, 48, 48, { flat: true, foot: [...around3, [-1, -2], [0, -2], [1, -2]] }],
  ['sand', '모래밭', 1500, 48, 48, { flat: true, foot: [...around3, [-1, -2], [0, -2], [1, -2]] }],
  ['tent_red', '빨간 텐트', 3000, 48, 48, { foot: around3 }], ['tent_blue', '파란 텐트', 3000, 48, 48, { foot: around3 }],
  ['glass', '유리 장식', 2000, 16, 32], ['keep', '추억 액자', 0, 16, 32, { gift: true }],
];
for (const [k, name, price, w, h, more] of PLAY_DECOR) DECOR[`decor_g_${k}`] = { id: `decor_g_${k}`, name, price, cat: 'play', w, h, frames: 1, ...more };
/** Every tile a placed piece stands on. */
export const decorTiles = (p: Pick<Placed, 'id' | 'x' | 'y'>): [number, number][] => [[p.x, p.y], ...(DECOR[p.id]?.foot ?? []).map(([dx, dy]) => [p.x + dx, p.y + dy] as [number, number])];
/** Pieces / buildings / crops whose pictures are still to be drawn (PixelLab's monthly allowance ran out, 2026-12): kept out of
 *  the shops, the smithy and the menus until tools/farm_pl.py makes them; their rules are already in place. */
export const ART_PENDING = new Set<string>([]);   // waiting for the owner's Gemini pictures (tools/gemini_import.py)
// 축음기: works from the 꾸미기 tab as soon as it is owned; the piece itself can be put down once its picture is there.
export const GRAMOPHONE = 'decor_gramophone', GRAMOPHONE_PRICE = 3000;
DECOR[GRAMOPHONE] = { id: GRAMOPHONE, name: '축음기', price: GRAMOPHONE_PRICE, cat: 'ornament', w: 16, h: 32, frames: 1 };
export type MusicPlace = 'day' | 'night' | 'room';
export const MUSIC_PLACES: [MusicPlace, string, string][] = [['day', '농장 · 낮', 'grass'], ['night', '농장 · 밤', 'meadow'], ['room', '집 안', 'menu']];
export const hasGramophone = (h: HomeSave) => (h.decor[GRAMOPHONE] ?? 0) > 0;
/** The track the player chose for a place of their home, or undefined for the usual one. `favs` / `roll` = the '*fav' draw. */
export function homeMusic(h: HomeSave | undefined, place: MusicPlace, favs: string[], roll: number): string | undefined {
  if (!h || !hasGramophone(h)) return undefined;
  const t = h.music?.[place];
  if (t === '*fav') return favs.length ? favs[Math.floor(roll * favs.length) % favs.length] : undefined;
  return t || undefined;
}
export function setHomeMusic(h: HomeSave, place: MusicPlace, track: string) {
  const m = { ...h.music };
  if (track) m[place] = track; else delete m[place];
  if (Object.keys(m).length) h.music = m; else delete h.music;
}
export const DECOR_IDS = Object.keys(DECOR);
/** `f`: turned left-right (「좌우 반전」). */
/** `k`: whose memorial frame (KEEP). */
export interface Placed { id: string; map: string; x: number; y: number; f?: boolean; k?: string }
export type VisitRule = 'look' | 'water' | 'harvest';
/** The house and what stands about it. The farm itself (fields, workers, stores, buildings) is `meta.farm` (game/farm/); what the farm of before 2026-12-29 kept here is `OldHome` (game/farm/old.ts), read once to pay it back. */
export interface HomeSave {
  /** save shape (HOME_V) */
  v?: number;
  level: number; // house level 0-2 (HOUSE_LEVELS)
  decor: Partial<Record<string, number>>; // furniture owned (placed ones included)
  placed: Placed[];
  /** 마우스 꾸미기: arrangements kept, by `<map>:<slot>` (LAYOUTS a place) */
  layouts?: Record<string, Layout>;
  /** 바닥 · 벽지 (개선안 19): the ones bought ('floor:<id>' / 'wall:<id>') and the chosen ones (data/homeskins.json). */
  skins?: string[];
  skin?: { floor?: string; wall?: string };
  /** 축음기 (owner's pick 12): the track of each place ('' / missing = the usual one, '*fav' = one of the favourites) */
  music?: Partial<Record<MusicPlace, string>>;
  /** 수족관 연못: fish kinds from the 낚시 도감 let into the farm pond (POND_MAX; drawn swimming there) */
  pond?: string[];
  /** 대장간 제작품 (owner's call, 2026-12: made pieces are items): '<recipe>:<grade>' -> count */
  forged?: Record<string, number>;
  /** 추억 액자 earned before the remake: whose they are */
  keeps?: Keepsake[];
  visit: VisitRule;
  helpSeen?: number; // the newest friend help applied (server id)
}
export interface Keepsake { id: string; who: string; sp: string; d: number }
export const KEEP = 'decor_g_keep';
/** The keepsake a placed frame shows (frames are given to the earned ones in the order they were put down). */
export const keepOf = (h: HomeSave, p: Placed): Keepsake | undefined => (h.keeps ?? []).find(k => k.id === p.k);
const nextKeep = (h: HomeSave) => (h.keeps ?? []).find(k => !h.placed.some(p => p.id === KEEP && p.k === k.id))?.id;
/** 5 = the 2026-12-29 remake (game/farm/refund.ts resetForFarm makes it). */
export const HOME_V: number = 5;
export const newHome = (): HomeSave => ({ v: HOME_V, level: 0, decor: {}, placed: [], visit: 'look' });

// --- items: what the rest of the game asks the house for, by id ---
/** `good:<good>` (`good:<good>+1` / `+2` / `+3` = its 은별 / 금별 / 프리즘별 ones), `seed:<crop>`, `fert:<kind>` (these three live in the farm's stores: game/farm/link.ts), `decor:<furniture>` or
 *  `forge:<recipe>:<grade>` (대장간 제작품; names / icons from game/forge.ts through FORGED, so this file never imports the recipes). */
export type ItemId = string;
/** Filled in by game/forge.ts: a made piece's name and picture ('<recipe>:<grade>' key). */
export const FORGED: { name: (key: string) => string; icon: (key: string) => string } = { name: () => '제작품', icon: () => '' };
export type Star = 0 | 1 | 2 | 3;
export const goodId = (g: GoodId, star: Star | number = 0): ItemId => `good:${g}${star ? `+${star}` : ''}`;
export const STARS: Star[] = [0, 1, 2, 3];
/** A good's name with its grade: 「금별 토마토」. */
export const gradedName = (g: GoodId, star: number) => (star ? `${STAR_NAME[star]} ` : '') + GOOD_NAME[g];
export type ItemKind = 'seed' | 'good' | 'fert' | 'decor' | 'forge';
export function itemKind(id: ItemId): { kind: ItemKind; key: string; star?: Star } | null {
  const k = id.indexOf(':'), kind = id.slice(0, k) as ItemKind, key = id.slice(k + 1);
  if (kind === 'seed') return key in CROPS ? { kind, key } : null;
  if (kind === 'good') { const m = /^(\w+?)(?:\+([123]))?$/.exec(key); return m && m[1]! in GOOD_NAME ? { kind, key: m[1]!, star: Number(m[2] ?? 0) as Star } : null; }
  if (kind === 'fert') return key in FERTS ? { kind, key } : null;
  if (kind === 'decor') return key in DECOR ? { kind, key } : null;
  if (kind === 'forge') return /^[a-z0-9_]+:[0-3]$/.test(key) ? { kind, key } : null;
  return null;
}
export function itemName(id: ItemId): string {
  const it = itemKind(id);
  if (!it) return '?';
  switch (it.kind) {
    case 'seed': return `${CROPS[it.key as CropId].name} ${CROPS[it.key as CropId].berry ? '열매(심기)' : '씨앗'}`;
    case 'good': return gradedName(it.key as GoodId, it.star ?? 0);
    case 'fert': return FERTS[it.key as FertId].name;
    case 'decor': return DECOR[it.key]!.name;
    case 'forge': return FORGED.name(it.key);
  }
}
/** How many of an item there are (furniture: the ones not standing anywhere). */
export function heldItem(h: HomeSave, id: ItemId): number {
  const it = itemKind(id), f = farmFor(h);
  switch (it?.kind) {
    case 'good': return f ? countKey(f.farm, lotKey(it.key as GoodId, it.star ?? 0)) : 0;
    case 'seed': return f?.seeds[it.key as CropId] ?? 0;
    case 'fert': return f?.fert[it.key as FertId] ?? 0;
    case 'decor': return decorFree(h, it.key);
    case 'forge': return h.forged?.[it.key] ?? 0;
    default: return 0;
  }
}
const change = (o: Record<string, number | undefined>, k: string, n: number) => { const v = (o[k] ?? 0) + n; if (v > 0) o[k] = v; else delete o[k]; };
/** Take up to n of an item; returns how many came out. */
export function spendItem(h: HomeSave, id: ItemId, n: number): number {
  const it = itemKind(id), f = farmFor(h), k = Math.min(Math.max(0, Math.floor(n)), heldItem(h, id));
  if (!it || k <= 0) return 0;
  if (it.kind === 'good') takeLots(f!.farm, lotKey(it.key as GoodId, it.star ?? 0), k);
  else change((it.kind === 'seed' ? f!.seeds : it.kind === 'fert' ? f!.fert : it.kind === 'decor' ? h.decor : (h.forged ??= {})) as Record<string, number>, it.key, -k);
  return k;
}
/** Things bought, found or given. */
export function giveItem(h: HomeSave, id: ItemId, n: number): void {
  const it = itemKind(id), f = farmFor(h); n = Math.floor(n);
  if (!it || n <= 0) return;
  if (it.kind === 'decor' || it.kind === 'forge') change((it.kind === 'decor' ? h.decor : (h.forged ??= {})) as Record<string, number>, it.key, n);
  else if (f) comeIn(f, id, n);
}
/** Take n of a good: ordinary ones first, then the better grades. Returns how many came out. */
export function takeGood(h: HomeSave, g: GoodId, n: number): number {
  let got = 0;
  for (const st of STARS) if (got < n) got += spendItem(h, goodId(g, st), n - got);
  return got;
}
/** A good, every grade together. */
export const haveGood = (h: HomeSave, g: GoodId): number => { const f = farmFor(h); return f ? countGood(f.farm, g) : 0; };
/** Every good in the farm's store. */
export const allGoods = (h: HomeSave): Partial<Record<GoodId, number>> => Object.fromEntries(GOOD_IDS.map(g => [g, haveGood(h, g)] as const).filter(([, n]) => n > 0));

export const homeOf = (meta: Meta): HomeSave => {
  const h = (meta.home ??= newHome());
  pair(h, farmOf(meta));
  normalizeHome(h);
  return h;
};
/** The maps the house of `level` reaches (the farm, the room of that level, upstairs). */
export function homeMapsAt(level: number): Set<string> {
  return new Set([FARM, HOUSE_MAP[level] ?? HOUSE_MAP[0]!, ...(level >= 2 ? ['asdal/home_2f'] : [])]);
}
/** Keeps a home consistent (idempotent, cheap; also after a cloud merge): furniture only on maps the house reaches and on cells its room still lets it stand on (others go back unplaced: an upgrade changes the
 *  room, a redraw may shut a cell: `roomHolds`). Returns how many placed pieces went back. */
export function normalizeHome(h: HomeSave): number {
  const maps = homeMapsAt(h.level), stays = (p: Placed) => maps.has(p.map) && roomHolds(p), n = h.placed.length;
  if (h.placed.every(stays)) return 0;
  h.placed = h.placed.filter(stays);
  return n - h.placed.length;
}
/** The rooms' cells as the game walks them (tools/pixtown/rooms/homerooms.mjs writes them from the drawn rooms). */
const ROOM_WALK = homerooms as Record<string, string[]>;
/** Whether a placed piece still stands where the room lets it (the same ground rule as the 꾸미기 check, useHome
 *  `tileFits`): a floor piece on open floor with every cell it takes, a poster on a wall cell with no floor above it.
 *  A room drawn anew may shut a cell (the 2층 bed takes both its cells since the 2026-12 redraw): what stood there goes
 *  back unplaced, like furniture left in a room the house no longer has. The farm is not checked here. */
export function roomHolds(p: Placed): boolean {
  const rows = ROOM_WALK[p.map], d = DECOR[p.id];
  if (!rows || !d) return true;
  const open = (x: number, y: number) => rows[y]?.[x] === '1';
  if (!d.wall) {   // (homeOf asks this of every piece each time: no lists made here)
    if (!open(p.x, p.y)) return false;
    for (const [dx, dy] of d.foot ?? []) if (!open(p.x + dx, p.y + dy)) return false;
    return true;
  }
  if (rows[p.y]?.[p.x] !== '0') return false;
  for (let y = p.y - 1; y >= 0; y--) if (open(p.x, y)) return false;
  return true;
}
/** The farm run up to now (kept for the callers that only know the house). */
export function tick(meta: Meta, now = Date.now()): Partial<Record<ProductId, number>> {
  runFarm(meta, now);
  return {};
}

// --- money ---
/** A seed's price (씨앗 도매: 10% off a rank). */
export const seedPrice = (meta: Meta, c: CropId) => seedCost(c, farmRanks(meta));
export function buySeeds(meta: Meta, c: CropId, n: number): string {
  const r = buySeedNew(meta, c, n); return r.ok ? '' : r.why;
}
/** Buy fertilizer from the gardener. */
export function buyFert(meta: Meta, f: FertId, n: number): string {
  const r = buyFertNew(meta, f, n); return r.ok ? '' : r.why;
}
/** 출하 도감 rewards: kinds ever shipped -> TP (the inbox, once each). */
export const SHIPDEX_GIFTS: [number, number][] = [[5, 3000], [10, 5000], [20, 10000], [30, 15000], [40, 20000], [50, 30000]];
/** What a cask takes (things that age well) and the days to silver / gold. */
export const AGEABLE: Partial<Record<GoodId, [number, number]>> = {
  farmcheese: [2, 5], butter: [2, 5], jam: [2, 4], juice: [3, 6], pickle: [1, 3], tea: [2, 4], driedmush: [1, 3], honey: [3, 7],
};

export type Buy = { ok: true; back?: number } | { ok: false; why: string };
export const pay = (meta: Meta, n: number, src: TpSource = 'home'): Buy => {
  if ((meta.tp ?? 0) < n) return { ok: false, why: 'TP가 모자라요.' };
  addTp(meta, -n, src);
  return { ok: true };
};
export function upgradeHouse(meta: Meta): Buy {
  const h = homeOf(meta), next = HOUSE_LEVELS[h.level + 1];
  if (!next) return { ok: false, why: '더 늘릴 수 없어요.' };
  const r = pay(meta, next.price);
  if (!r.ok) return r;
  h.level++;
  // The house's room changes (HOUSE_MAP): furniture left in the old one goes back unplaced, to be put again.
  return { ok: true, back: normalizeHome(h) };
}
export function buyDecor(meta: Meta, id: string, n = 1): Buy {
  const d = DECOR[id];
  if (!d) return { ok: false, why: '없는 가구예요.' };
  if (d.forged) return { ok: false, why: '대장간에서 만드는 가구예요.' };
  if (d.corner) return { ok: false, why: '게임코너 경품 교환소에서 받는 가구예요.' };
  if (d.gift) return { ok: false, why: '농장 포켓몬의 부탁을 들어주면 받는 가구예요.' };
  const r = pay(meta, d.price * n);
  if (r.ok) giveItem(homeOf(meta), `decor:${id}`, n);
  return r;
}
export const decorFree = (h: HomeSave, id: string) => ART_PENDING.has(id) ? 0 : (h.decor[id] ?? 0) - h.placed.filter(p => p.id === id).length;
export function placeDecor(h: HomeSave, id: string, map: string, x: number, y: number): boolean {
  if (decorFree(h, id) <= 0 || h.placed.some(p => p.map === map && p.x === x && p.y === y)) return false;
  const k = id === KEEP ? nextKeep(h) : undefined;
  h.placed.push({ id, map, x, y, ...(k ? { k } : {}) });
  return true;
}
/** Move a placed piece to another tile on the same map (the caller checks the tile is free). */
export function moveDecor(h: HomeSave, map: string, x: number, y: number, nx: number, ny: number): boolean {
  const p = h.placed.find(q => q.map === map && q.x === x && q.y === y);
  if (!p || h.placed.some(q => q.map === map && q.x === nx && q.y === ny)) return false;
  p.x = nx; p.y = ny;
  return true;
}
/** Turn a placed piece the other way (left-right). */
export function flipDecor(h: HomeSave, map: string, x: number, y: number): boolean {
  const p = h.placed.find(q => q.map === map && q.x === x && q.y === y);
  if (!p) return false;
  if (p.f) delete p.f; else p.f = true;
  return true;
}

// --- 마우스 꾸미기 (owner's pick 13, 2026-12; ui/home/DecorEditor.tsx): a place seen from above, furniture dragged about ---
export interface Layout { at: number; p: Omit<Placed, 'map'>[] }
export const LAYOUTS = 3;
export const decorHave = (h: HomeSave, id: string) => Math.max(0, decorFree(h, id));
export type DecorFits = (id: string, x: number, y: number, others: Placed[]) => string;
/** Lay a place out as `list` (undo, a kept arrangement): everything there is taken up, then each piece put down if one is owned
 *  and it fits. Returns how many could not be. */
export function layOut(h: HomeSave, map: string, list: Omit<Placed, 'map'>[], fits?: DecorFits): number {
  h.placed = h.placed.filter(p => p.map !== map);
  let miss = 0;
  for (const p of list) {
    if (!DECOR[p.id] || fits?.(p.id, p.x, p.y, h.placed.filter(q => q.map === map)) || !placeDecor(h, p.id, map, p.x, p.y)) { miss++; continue; }
    const q = h.placed[h.placed.length - 1]!;
    if (p.f) q.f = true;
    if (p.k && (h.keeps ?? []).some(k => k.id === p.k) && !h.placed.some(o => o !== q && o.k === p.k)) q.k = p.k;   // whose frame it was
  }
  return miss;
}
const bare = (p: Placed) => ({ id: p.id, x: p.x, y: p.y, ...(p.f ? { f: true } : {}), ...(p.k ? { k: p.k } : {}) });
export const layoutOf = (h: HomeSave, map: string) => h.placed.filter(p => p.map === map).map(bare);
export function keepLayout(h: HomeSave, map: string, slot: number, now = Date.now()) {
  if (slot >= 0 && slot < LAYOUTS) (h.layouts ??= {})[`${map}:${slot}`] = { at: now, p: layoutOf(h, map) };
}
/** The places that can be decorated now: the farm, the house's rooms, the greenhouse. */
export const decorPlaces = (h: HomeSave): [string, string][] => [[FARM, '농장'], [HOUSE_MAP[Math.min(h.level, HOUSE_MAP.length - 1)]!, h.level >= 2 ? '집 1층' : '집 안'],
  ...(h.level >= 2 ? [['asdal/home_2f', '집 2층'] as [string, string]] : [])];

// --- 바닥 · 벽지: real Emerald floors / walls for the house rooms (tools/region/homeskins.py) ---
export type SkinKind = 'floor' | 'wall';
export interface SkinDef { id: string; name: string; price: number; i: number }
export const SKINS: Record<SkinKind, SkinDef[]> = { floor: homeSkins.floors, wall: homeSkins.walls };
export const skinDef = (kind: SkinKind, id: string | undefined) => (id ? SKINS[kind].find(d => d.id === id) : undefined);
export const ownsSkin = (h: HomeSave, kind: SkinKind, id: string) => (h.skins ?? []).includes(`${kind}:${id}`);
export function buySkin(meta: Meta, kind: SkinKind, id: string): Buy {
  const d = skinDef(kind, id), h = homeOf(meta);
  if (!d) return { ok: false, why: '없는 바닥재예요.' };
  if (ownsSkin(h, kind, id)) return { ok: false, why: '이미 가지고 있어요.' };
  const r = pay(meta, d.price);
  if (r.ok) { h.skins = [...(h.skins ?? []), `${kind}:${id}`]; (h.skin ??= {})[kind] = id; }
  return r;
}
/** Use one you own (null = the room's own floor / wall). */
export function setSkin(h: HomeSave, kind: SkinKind, id: string | null): boolean {
  if (id && !ownsSkin(h, kind, id)) return false;
  const sk = (h.skin ??= {});
  if (id) sk[kind] = id; else delete sk[kind];
  return true;
}
/** What Town draws for a house room (indexes into the texture sheet). */
export function roomSkinOf(h: Pick<HomeSave, 'skin'> | undefined): { floor?: number; wall?: number } | null {
  const f = skinDef('floor', h?.skin?.floor), w = skinDef('wall', h?.skin?.wall);
  return f || w ? { ...(f ? { floor: f.i } : {}), ...(w ? { wall: w.i } : {}) } : null;
}
export function takeDecor(h: HomeSave, map: string, x: number, y: number): boolean {
  const k = h.placed.findIndex(p => p.map === map && p.x === x && p.y === y);
  if (k < 0) return false;
  h.placed.splice(k, 1);
  return true;
}
export const PET_GOODS: { good: AnimalGood; species: string[]; ability?: string }[] = [
  { good: 'honey', species: ['combee', 'vespiquen'], ability: 'honeygather' },
  { good: 'milk', species: ['miltank'] },
  { good: 'egg', species: ['happiny', 'chansey', 'blissey'] },
  { good: 'wool', species: ['mareep', 'wooloo', 'dubwool', 'cottonee', 'whimsicott'] },
];

// --- 수족관 연못: fish from the 낚시 도감 shown swimming in the farm pond ---
export const POND_MAX = 6;
/** Kinds that can go in the pond: caught ones from the 낚시 도감, bosses excluded. */
export const pondCandidates = (meta: Meta): string[] =>
  FISH.filter(f => !f.boss && (meta.fishDex?.[f.id]?.n ?? 0) > 0).map(f => f.id);
/** The pond's fish as drawn (species, shiny if one was ever caught shiny). */
export function pondFish(meta: Meta): { species: string; shiny: boolean }[] {
  const ok = new Set(pondCandidates(meta));
  return (meta.home?.pond ?? []).filter(id => ok.has(id)).slice(0, POND_MAX)
    .map(id => ({ species: FISH.find(f => f.id === id)?.sp ?? id, shiny: !!meta.fishDex?.[id]?.shiny }));
}
/** Let a kind into the pond or take it out. Returns '' or why not. */
export function togglePond(meta: Meta, id: string): string {
  const h = homeOf(meta), cur = (h.pond ?? []).filter(x => pondCandidates(meta).includes(x));
  if (cur.includes(id)) { h.pond = cur.filter(x => x !== id); return ''; }
  if (!pondCandidates(meta).includes(id)) return '낚시 도감에 있는 포켓몬만 풀어 둘 수 있어요.';
  if (cur.length >= POND_MAX) return `연못에는 ${POND_MAX}마리까지 풀어 둘 수 있어요.`;
  h.pond = [...cur, id];
  return '';
}
