// 마이 하우스 (owner's design, Stardew Valley-like): the player's own farm and house, reached by the Corviknight taxi from
// 타워 광장. Rules only, no UI (ui/screens/TownLobby.tsx draws it, ui/components/HomeMenu.tsx manages it).
//
// The field (2026-12 remake, owner's call): no plots at first. The farm's farmland (tools/region/maps/home.py 'F' and the
// three expansion areas behind the woods, bought with TP: LANDS) is grass until the hoe tills it (괭이: 1 / 3 / 5 tiles in
// a line, upgraded at the smithy, forge.ts TOOLS 'hoe'). A tilled plot takes seeds. Crops grow in
// real time, but only while watered: each of a crop's three stages needs water once (the soil dries when a stage ends);
// an unwatered crop waits and never dies. Ripe ones are picked (regrowing crops grow back). Water comes from the watering
// can (its tier waters / plants / picks 1, 3 or 5 plots in a line), 연꽃몬 스프링클러 (the eight plots round it stay wet)
// and Water-type house Pokemon. Goods go to 펠리퍼 택배 (shipping) for TP: a 10,000 TP daily cap, what it cuts off is paid
// the next day (game/tp.ts carryTp, owner's rule for every cap).
// The house: four levels bought with TP (오두막 -> 단층집 -> 2층집 -> + 비밀기지), furniture (Emerald's secret base dolls and
// cushions) placed where you stand facing, up to six box Pokemon living there (they help on the farm and give goods).
// Friends can visit (server/src/index.ts /home): they only look, unless you allow watering or watering + picking.
// Seasons follow the real local month (봄 3-5, 여름 6-8, 가을 9-11, 겨울 12-2): a crop in season grows x1.25 and yields one
// more. Rain days (drawn from the local day number, so every device agrees; ~20%, fewer in winter, which has snow days
// instead) keep every planted plot wet all day. The 가공기 turns crops into goods worth about x2.25 their inputs (real
// time, finishes offline), shipped like anything else and taken by the café as premium ingredients.
import { noteStat } from './stats';
import type { Meta, Mon } from './types';
import { species, koItem } from './dex';
import { noteDiary } from './diary';
import { addTp, carryTp, today, type TpSource } from './tp';
import { addGift } from './inbox';
import { iga } from './battle/josa';
import { profLevel, profNextAt, ranksOf, type Ranks } from './skills';

/** Berry trees (pokeemerald's own trees and bag icons): planted from bought berries, picked again and again; the last
 *  six come only from a mutation (two neighbouring trees, XY's pairs: MUTATIONS). Picked berries are goods with the
 *  item's id, so they ship, or go into the item bag (`toBag`) as held items. */
export const BERRY_KINDS = ['cheri', 'chesto', 'pecha', 'rawst', 'aspear', 'leppa', 'oran', 'persim', 'razz', 'wepear', 'figy', 'mago',
  'aguav', 'iapapa', 'lum', 'sitrus', 'cornn', 'watmel', 'pomeg', 'kelpsy', 'qualot', 'hondew', 'grepa', 'tamato'] as const;
export type BerryKind = typeof BERRY_KINDS[number];
export type BerryId = `${BerryKind}berry`;
export type CropId = 'mushroom' | 'leek' | 'bamboo' | 'root' | 'bigmushroom' | 'tartapple' | 'sweetapple' | 'herb' | 'balm' | 'syrupyapple'
  | 'lettuce' | 'potato' | 'onion' | 'cucumber' | 'tomato' | 'basil' | 'pepper' | 'strawberry' | 'pumpkin' | BerryId;
export type ProductId = 'pickle' | 'jam' | 'juice' | 'tea' | 'driedmush';
export type GoodId = CropId | ProductId | 'honey' | 'milk' | 'nugget' | 'pearl' | 'bigroot';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];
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
  seasons: Season[]; // in season: grows x SEASON_SPEED, +SEASON_YIELD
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
  bamboo: { id: 'bamboo', name: '작은죽순', tree: 'lum', seed: 120, hours: 4, regrow: 3, yield: [1, 1], level: 2, xp: 3, seasons: ['spring', 'summer'] },
  root: { id: 'root', name: '힘의뿌리', tree: 'chesto', seed: 60, hours: 6, yield: [1, 2], level: 3, xp: 6, seasons: ['winter', 'spring'] },
  bigmushroom: { id: 'bigmushroom', name: '큰버섯', tree: 'razz', seed: 90, hours: 8, yield: [1, 1], level: 4, xp: 8, seasons: ['autumn', 'winter'] },
  tartapple: { id: 'tartapple', name: '새콤한사과', tree: 'cheri', seed: 500, hours: 12, regrow: 8, yield: [2, 2], level: 5, xp: 10, seasons: ['summer'] },
  sweetapple: { id: 'sweetapple', name: '달콤한사과', tree: 'persim', seed: 500, hours: 12, regrow: 8, yield: [2, 2], level: 5, xp: 10, seasons: ['autumn'] },
  herb: { id: 'herb', name: '부활초', tree: 'oran', seed: 160, hours: 16, yield: [1, 1], level: 6, xp: 16, seasons: ['spring', 'summer'] },
  balm: { id: 'balm', name: '향기버섯', tree: 'mago', seed: 260, hours: 24, yield: [1, 1], level: 8, xp: 24, seasons: ['winter'] },
  syrupyapple: { id: 'syrupyapple', name: '꿀맛사과', tree: 'sitrus', seed: 1200, hours: 24, regrow: 16, yield: [2, 2], level: 10, xp: 24, seasons: ['summer', 'autumn'] },
  // 2026-12: ordinary vegetables (Scarlet / Violet's sandwich ingredients and Sword / Shield's potatoes as icons, tools/home.py API_CROPS)
  lettuce: { id: 'lettuce', name: '양상추', tree: 'aguav', seed: 30, hours: 2, yield: [1, 1], level: 1, xp: 2, seasons: ['spring', 'autumn'] },
  potato: { id: 'potato', name: '감자', tree: 'rawst', seed: 40, hours: 4, yield: [1, 2], level: 2, xp: 4, seasons: ['spring', 'autumn'] },
  onion: { id: 'onion', name: '양파', tree: 'aspear', seed: 50, hours: 5, yield: [1, 1], level: 2, xp: 5, seasons: ['spring', 'winter'] },
  cucumber: { id: 'cucumber', name: '오이', tree: 'lum', seed: 250, hours: 8, regrow: 5, yield: [2, 2], level: 4, xp: 6, seasons: ['summer'] },
  tomato: { id: 'tomato', name: '토마토', tree: 'figy', seed: 300, hours: 10, regrow: 6, yield: [2, 3], level: 4, xp: 7, seasons: ['summer'] },
  basil: { id: 'basil', name: '바질', tree: 'wepear', seed: 200, hours: 10, yield: [1, 1], level: 5, xp: 12, seasons: ['summer'] },
  pepper: { id: 'pepper', name: '파프리카', tree: 'razz', seed: 400, hours: 12, regrow: 8, yield: [2, 2], level: 7, xp: 9, seasons: ['summer', 'autumn'] },
  strawberry: { id: 'strawberry', name: '딸기', tree: 'pecha', seed: 600, hours: 14, regrow: 10, yield: [2, 3], level: 8, xp: 11, seasons: ['spring'] },
  // the pumpkin: a slow, valuable autumn crop (its icon made with PixelLab, tools/home_icons/pumpkin.png)
  pumpkin: { id: 'pumpkin', name: '호박', tree: 'watmel', seed: 700, hours: 30, yield: [1, 1], level: 9, xp: 30, seasons: ['autumn'] },
  ...berryDefs(),
};
/** Berry tree numbers: [kind, seed price, hours, regrow hours, yield, farm level, ship price, season]; mutants have no seed price. */
function berryDefs(): Record<BerryId, CropDef> {
  const B: [BerryKind, number, number, number, [number, number], number, number, Season][] = [
    ['cheri', 150, 12, 10, [3, 4], 1, 22, 'summer'], ['chesto', 150, 12, 10, [3, 4], 1, 22, 'winter'], ['pecha', 150, 12, 10, [3, 4], 1, 22, 'spring'],
    ['rawst', 150, 12, 10, [3, 4], 1, 22, 'autumn'], ['aspear', 150, 12, 10, [3, 4], 1, 22, 'winter'], ['leppa', 220, 16, 12, [3, 4], 2, 30, 'autumn'],
    ['oran', 200, 14, 10, [3, 4], 2, 26, 'spring'], ['persim', 220, 16, 12, [3, 4], 2, 30, 'autumn'], ['razz', 260, 16, 12, [3, 4], 3, 34, 'summer'],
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
export const MUTATE_CHANCE = 0.15;
export const CROP_IDS = Object.keys(CROPS) as CropId[];
/** What a good sells for at 펠리퍼 택배. */
export const PRICE: Record<GoodId, number> = {
  mushroom: 24, leek: 60, bamboo: 70, root: 110, bigmushroom: 240, tartapple: 170, sweetapple: 170, herb: 420, balm: 700, syrupyapple: 420,
  lettuce: 50, potato: 70, onion: 110, cucumber: 90, tomato: 110, basil: 330, pepper: 170, strawberry: 200, pumpkin: 1400,
  honey: 150, milk: 120, nugget: 500, pearl: 70, bigroot: 200,
  pickle: 400, jam: 760, juice: 950, tea: 950, driedmush: 1080,
  ...Object.fromEntries(BERRY_KINDS.map(k => [`${k}berry`, CROPS[`${k}berry`].price!])) as Record<BerryId, number>,
};
export const GOOD_NAME: Record<GoodId, string> = {
  ...Object.fromEntries(CROP_IDS.map(c => [c, CROPS[c].name])) as Record<CropId, string>,
  honey: '달콤한꿀', milk: '모모우유', nugget: '금구슬', pearl: '진주', bigroot: '큰뿌리',
  pickle: '대파절임', jam: '사과잼', juice: '꿀사과주스', tea: '허브차', driedmush: '말린버섯',
};
export const GOOD_IDS = Object.keys(PRICE) as GoodId[];
/** 작물 품질 (Stardew Valley's stars): 0 보통, 1 은별, 2 금별; shipped at x1 / x1.25 / x1.5. Kept as counts inside `goods`
 *  (`HomeSave.stars`): shipping sends the best first; any other use takes ordinary ones first. */
export const STAR_PAY = [1, 1.25, 1.5];
export const STAR_NAME = ['', '은별', '금별'];
/** 비료: bought from the gardener or made at the 퇴비통 (COMPOST crops of any kind -> one 기본 비료); put into the soil when
 *  planting (`HomeSave.fertOn`), they raise that planting's chance of silver / gold stars. */
export type FertId = 'basic' | 'deluxe';
export const FERTS: Record<FertId, { name: string; price: number; silver: number; gold: number }> = {
  basic: { name: '기본 비료', price: 120, silver: 0.25, gold: 0.05 },
  deluxe: { name: '고급 비료', price: 450, silver: 0.3, gold: 0.2 },
};
export const COMPOST = 5;
/** [silver, gold] among `n` of a good (stars beyond what is left were used up, ordinary ones first). */
export function starsOf(h: HomeSave, g: GoodId): [number, number] {
  const n = h.goods[g] ?? 0, st = h.stars?.[g] ?? [0, 0], gd = Math.min(n, Math.max(0, st[1]));
  return [Math.min(n - gd, Math.max(0, st[0])), gd];
}
export const goodIcon = (g: GoodId) => `${import.meta.env.BASE_URL}home/items/${g}.png`;

export const FARM = 'asdal/home';
/** 온실 inside (tools/region/maps/home.py: the flower shop room with its own field). */
export const GREEN = 'asdal/home_green';
/** The farmland (tools/region/maps/home.py PLAN 'F' / 'G' / 'J' / 'K' on the farm; the greenhouse's floor), as rectangles
 *  in plot order. The first is the old 6 x 6 field (plot indices 0-35 keep their meaning for older saves); new fields
 *  only ever go at the end. `land` = the expansion that opens it (0 = from the start); `green` = the greenhouse field
 *  (opened by building it, always in season, under glass: rain does not water it). */
export const FIELDS: readonly { x: number; y: number; w: number; h: number; land: number; map: string; green?: true }[] = [
  { x: 17, y: 9, w: 6, h: 6, land: 0, map: FARM }, { x: 17, y: 15, w: 6, h: 2, land: 0, map: FARM },
  { x: 39, y: 15, w: 6, h: 8, land: 1, map: FARM }, { x: 32, y: 30, w: 8, h: 6, land: 2, map: FARM }, { x: 30, y: 4, w: 10, h: 6, land: 3, map: FARM },
  { x: 3, y: 4, w: 8, h: 4, land: 0, map: GREEN, green: true },
];
const FIELD_START = FIELDS.reduce<number[]>((a, _f, k) => [...a, k ? a[k - 1]! + FIELDS[k - 1]!.w * FIELDS[k - 1]!.h : 0], []);
export const MAX_PLOTS = FIELDS.reduce((a, f) => a + f.w * f.h, 0);
const fieldOf = (i: number) => { let k = FIELDS.length - 1; while (k > 0 && FIELD_START[k]! > i) k--; return k; };
export const plotXY = (i: number) => { const k = fieldOf(i), f = FIELDS[k]!, j = i - FIELD_START[k]!; return { x: f.x + (j % f.w), y: f.y + Math.floor(j / f.w), map: f.map }; };
/** The plot at tile (x, y) of `map`, or -1. */
export const plotAt = (x: number, y: number, map = FARM): number => {
  for (let k = 0; k < FIELDS.length; k++) {
    const f = FIELDS[k]!, dx = x - f.x, dy = y - f.y;
    if (f.map !== map) continue;
    if (dx >= 0 && dx < f.w && dy >= 0 && dy < f.h) return FIELD_START[k]! + dy * f.w + dx;
  }
  return -1;
};
/** The expansion a plot belongs to. */
export const plotLand = (i: number) => FIELDS[fieldOf(i)]!.land;
/** A plot of the greenhouse field. */
export const greenPlot = (i: number) => !!FIELDS[fieldOf(i)]!.green;
/** A plot the player can use: its area bought (and the greenhouse built for its field). */
const plotOpen = (h: HomeSave, i: number) => i >= 0 && i < MAX_PLOTS && plotLand(i) <= (h.land ?? 0) && (!greenPlot(i) || !!h.green);
/** 땅 넓히기: the farm's areas behind the woods (each opened by TP, from a farm level); `gate` = the path tiles where a
 *  cut tree / boulder stands until then (ui/home/useHome.tsx draws them). */
export const LANDS = [
  { name: '농장 앞마당', price: 0, level: 1, gate: [] as [number, number][], gfx: '' },
  { name: '동쪽 숲 밭', price: 15000, level: 3, gate: [[25, 18], [25, 19]] as [number, number][], gfx: 'cut_tree' },
  { name: '남쪽 바위 밭', price: 40000, level: 6, gate: [[36, 25], [37, 25]] as [number, number][], gfx: 'smash_rock' },
  { name: '북쪽 숲 밭', price: 90000, level: 10, gate: [[36, 14], [37, 14]] as [number, number][], gfx: 'cut_tree' },
];
/** 괭이 (hoe) tiers: tiles tilled in a line. Upgraded at the smithy (forge.ts TOOLS 'hoe'). */
export const HOES = [
  { name: '괭이', reach: 1 },
  { name: '구리괭이', reach: 3 },
  { name: '황금괭이', reach: 5 },
];
/** Old saves' 밭 넓히기 (rows of six bought with TP, before the remake): paid back once (migrateHome). */
const OLD_START_PLOTS = 12, OLD_PLOT_PRICES = [5000, 7500, 10000, 15000];
export const HOUSE_LEVELS = [
  { name: '오두막', price: 0, note: '침대 하나만 놓인 작은 집. 가구는 사서 놓는다.' },
  { name: '단층집', price: 25000, note: '부엌과 식탁이 있는 집. 부엌에서 포켓몬 카페를 열 수 있다.' },
  { name: '2층집', price: 60000, note: '계단을 놓아 위층 방이 생긴다.' },
  { name: '비밀기지', price: 100000, note: '농장의 오래된 나무 속에 비밀기지를 만든다.' },
];
/** The house's rooms by level (tools/region/maps/home.py). */
export const HOUSE_MAP = ['asdal/home_cabin', 'asdal/home_1f', 'asdal/home_1f2', 'asdal/home_1f2'];
export const HOME_MAPS = new Set(['asdal/home', 'asdal/home_cabin', 'asdal/home_1f', 'asdal/home_1f2', 'asdal/home_2f', 'asdal/home_base', 'asdal/home_hut', 'asdal/home_green']);
/** 포켓몬 오두막: where the farm Pokemon sleep at night (no Pokemon in the house, owner's call). */
export const HUT = 'asdal/home_hut';
export const CANS = [
  { name: '물뿌리개', price: 0, reach: 1 },
  { name: '코덕물뿌리개', price: 6000, reach: 3 },
  { name: '골덕물뿌리개', price: 18000, reach: 5 },
];
export const SPRINKLER_PRICE = 8000, MAX_SPRINKLERS = 4;
export const MAX_PETS = 6;
export const SHIP_CAP = 10000;
/** Farm level from xp (1-20, game/skills.ts profession 'farmer'). */
export const farmLevel = (xp: number) => profLevel('farmer', xp);
export const nextLevelXp = (xp: number) => profNextAt('farmer', xp) ?? null;
/** The farmer's ranks (game/skills.ts). */
export const farmSkills = (meta: Meta): Ranks => ranksOf(meta, 'farmer');
/** Today's shipping cap (농장 경영 adds 2,000). */
export const shipCap = (meta: Meta) => SHIP_CAP + 2000 * (farmSkills(meta).manage ?? 0);

// --- seasons and weather (the real local calendar; game/tp.ts today() counts the same local days) ---
const DAY = 86400_000;
/** The local day number of a moment (game/tp.ts today()). */
export const dayOf = (t: number) => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / DAY);
/** When the local day of `t` ends (ms). */
const dayEnd = (t: number) => (dayOf(t) + 1) * DAY + new Date(t).getTimezoneOffset() * 60000;
export function seasonOfDay(d: number): Season {
  const m = new Date(d * DAY).getUTCMonth() + 1;
  return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter';
}
export const seasonAt = (t = Date.now()) => seasonOfDay(dayOf(t));
export const SEASON_SPEED = 1.25, SEASON_YIELD = 1;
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
export const rainyAt = (t: number) => weatherAt(t) === 'rain';

// --- the 가공기 (processing machine): crops -> goods, in real time ---
export interface Recipe { id: ProductId; name: string; from: CropId[]; n: number; hours: number }
/** Each pays about x2.25 what its inputs ship for (PRICE). */
export const RECIPES: Record<ProductId, Recipe> = {
  pickle: { id: 'pickle', name: '대파절임', from: ['leek'], n: 3, hours: 1 },
  jam: { id: 'jam', name: '사과잼', from: ['tartapple', 'sweetapple'], n: 2, hours: 2 },
  juice: { id: 'juice', name: '꿀사과주스', from: ['syrupyapple'], n: 1, hours: 2 },
  tea: { id: 'tea', name: '허브차', from: ['herb'], n: 1, hours: 3 },
  driedmush: { id: 'driedmush', name: '말린버섯', from: ['bigmushroom'], n: 2, hours: 3 },
};
export const PRODUCT_IDS = Object.keys(RECIPES) as ProductId[];
/** Machines by house level (오두막 2 ... 비밀기지 4). */
export const machineSlots = (level: number, sk: Ranks = {}) => ([2, 2, 3, 4][level] ?? 4) + (sk.craftfarm ? 1 : 0);   // 가공 장인 +1

// --- furniture: Emerald's secret base decorations (public/town/chars: dolls and cushions are object events, the rest
// the decorations' own metatiles, tools/town/decor.py) ---
export type DecorCat = 'doll' | 'cushion' | 'desk' | 'plant' | 'ornament' | 'mat' | 'poster';
export const DECOR_CATS: [DecorCat, string][] = [['doll', '인형'], ['cushion', '쿠션'], ['desk', '책상 · 의자'], ['plant', '화분'], ['ornament', '장식'], ['mat', '매트'], ['poster', '포스터']];
export interface DecorDef {
  id: string; name: string; price: number; cat: DecorCat;
  /** sprite size (px) and frames in its sheet (chars/<id>.png) */
  w: number; h: number; frames: number;
  big?: boolean;
  /** lies on the floor (mats): walked over, drawn under everyone */
  flat?: boolean;
  /** hangs on a wall (posters): put on the wall tile you face, indoors */
  wall?: boolean;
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
export const DECOR_IDS = Object.keys(DECOR);

// --- state ---
export interface Plot {
  /** tilled (the hoe): only tilled plots take seeds */
  t?: 1;
  /** the fertilizer put in with this planting */
  f?: FertId;
  c?: CropId;
  g?: number; // ms grown
  u?: number; // when g was last brought up to date
  w?: number; // watered until (ms; the end of the stage it was watered in)
  n?: number; // times picked (regrowing crops)
  /** The plot's last event (planted / watered / picked / pulled out; ms, only ever grows). Growth bookkeeping (g, u)
   * is not an event: cloud saves keep, plot by plot, the copy with the later event (game/homeSync.ts). */
  e?: number;
  s?: number; // when this crop was planted (its event time): with `n` it names one ripe crop
  k?: PickRec; // the last pick on this plot (kept through replanting), so a crop picked on two devices counts once
}
/** One pick: which crop (planted at `s`, picked `n` times before) and what it gave. */
export interface PickRec { s: number; n: number; g: CropId; q: number; x: number }
export interface Placed { id: string; map: string; x: number; y: number }
export type VisitRule = 'look' | 'water' | 'harvest';
export interface HomeSave {
  level: number; // house level 0-3
  /** before the remake: unlocked plots (12-36); kept only so migrateHome can pay the rows back once */
  plots?: number;
  /** farm expansions bought (LANDS, 0-3) */
  land?: number;
  /** the hoe's tier (HOES; upgraded at the smithy) */
  hoe?: number;
  /** save shape: 2 = tilled plots (migrateHome) */
  v?: number;
  /** silver / gold stars among `goods` (STAR_PAY) */
  stars?: Partial<Record<GoodId, [number, number]>>;
  /** fertilizer owned, and the kind put in when planting ('' = none) */
  fert?: Partial<Record<FertId, number>>;
  fertOn?: FertId | '';
  /** 포켓몬 오두막 upgrades (HUTS, 0-2): the farm Pokemon help more */
  hut?: number;
  /** 온실 built (the first field is always in season) */
  green?: 1;
  /** 양봉통 bought (HIVES) and the last local day their honey was taken */
  hives?: number;
  hiveDay?: number;
  /** where each farm building stands (game/homeLots.ts; missing = its first place) */
  lots?: Partial<Record<string, [number, number]>>;
  /** 창고 level (STORES, 0 = the basket alone): how many goods the basket holds */
  store?: number;
  /** 출하 도감: how many of each good were ever shipped */
  shipped?: Partial<Record<GoodId, number>>;
  field: Plot[]; // MAX_PLOTS long
  can: number; // watering can tier
  sprinklers: number[]; // plot indices holding a 연꽃몬 스프링클러
  seeds: Partial<Record<CropId, number>>;
  goods: Partial<Record<GoodId, number>>;
  decor: Partial<Record<string, number>>; // bought (placed ones included)
  placed: Placed[];
  pets: string[]; // box Pokemon uids living here (max 6)
  petDay: Record<string, number>; // a pet's last day talked to (its gift and friendship once a day)
  petGot?: Record<string, GoodId>; // the gift each pet gave on its petDay (a cloud merge gives back one of a gift taken on both devices)
  petTick?: number; // the last time Water-type pets watered
  xp: number;
  ship: { day: number; tp: number }; // TP paid by shipping today (the cap)
  visit: VisitRule;
  seed?: CropId; // the seed in hand
  helpSeen?: number; // the newest friend help applied (server id)
  machines?: Batch[]; // the 가공기 batches running or done (not yet taken)
  made?: string[]; // keys of batches already taken (the newest MADE_KEPT): a batch is taken once on any device
  sprSpare?: number; // sprinklers owned but not on the field (a merge moved one off a planted plot); placed again for free
}
/** One batch in the 가공기: its product, when it is done and its id (older saves: none, see batchKey). */
/** n: how many it makes (넉넉한 가공 rolls 2 when the batch starts). */
export interface Batch { p: ProductId; end: number; id?: string; n?: number }
export const batchKey = (b: Batch) => b.id ?? `${b.p}:${b.end}`;
export const MADE_KEPT = 40;
export function newHome(): HomeSave {
  return { v: 2, level: 0, land: 0, hoe: 0, field: Array.from({ length: MAX_PLOTS }, () => ({})), can: 0, sprinklers: [], seeds: { leek: 6, mushroom: 6 }, goods: {}, decor: {}, placed: [], pets: [], petDay: {}, xp: 0, ship: { day: 0, tp: 0 }, visit: 'look' };
}
export const homeOf = (meta: Meta): HomeSave => {
  const h = (meta.home ??= newHome());
  normalizeHome(h);
  return h;
};
/** The maps the house of `level` reaches (the farm, the room of that level, upstairs, the secret base). */
export function homeMapsAt(level: number): Set<string> {
  return new Set([FARM, HUT, GREEN, HOUSE_MAP[level] ?? HOUSE_MAP[0]!, ...(level >= 2 ? ['asdal/home_2f'] : []), ...(level >= 3 ? ['asdal/home_base'] : [])]);
}
/** Keeps a home consistent (idempotent, cheap; also after a cloud merge): 36 plots, sprinklers only on free plots of
 * the field (others become spare ones), furniture only on maps the house reaches (others go back unplaced: an
 * upgrade changes the room). Returns how many placed pieces went back. */
export function normalizeHome(h: HomeSave): number {
  while (h.field.length < MAX_PLOTS) h.field.push({});
  const ok = (s: number, k: number) => Number.isInteger(s) && plotOpen(h, s) && !h.field[s]?.c && h.sprinklers.indexOf(s) === k;
  if (h.sprinklers.some((s, k) => !ok(s, k))) {
    const keep = h.sprinklers.filter(ok);
    h.sprSpare = (h.sprSpare ?? 0) + h.sprinklers.length - keep.length;
    h.sprinklers = keep;
  }
  if (h.stars) for (const g of Object.keys(h.stars) as GoodId[]) {
    const st = h.stars[g]!, have = h.goods[g] ?? 0;
    let [sv, gd] = [Math.max(0, st[0] | 0), Math.max(0, st[1] | 0)];
    if (gd > have) gd = have;
    if (sv + gd > have) sv = have - gd;
    if (!sv && !gd) delete h.stars[g]; else if (sv !== st[0] || gd !== st[1]) h.stars[g] = [sv, gd];
  }
  const maps = homeMapsAt(h.level);
  if (h.placed.some(p => !maps.has(p.map))) {
    const n = h.placed.length;
    h.placed = h.placed.filter(p => maps.has(p.map));
    return n - h.placed.length;
  }
  return 0;
}

// --- growth ---
const HOUR = 3600_000;
export const totalMs = (c: CropId) => CROPS[c].hours * HOUR;
/** Water-type house Pokemon count / Grass-type speed-up, from the box; the farmer's skills: `grow` (비옥한 손 ranks),
 *  `perPet` (plots each Water pet waters an hour, 포켓몬 친구). */
export interface Helpers { water: number; grass: number; grow?: number; perPet?: number; hut?: number }
export function helpersOf(meta: Meta): Helpers {
  const h = homeOf(meta), sk = farmSkills(meta);
  const mons = (meta.storage?.mons ?? []).filter(m => h.pets.includes(m.uid));
  const types = mons.map(m => species(m.species).types ?? []);
  return { water: types.filter(t => t.includes('Water')).length, grass: types.filter(t => t.includes('Grass')).length, grow: sk.grow ?? 0, perPet: 3 + (sk.pets ?? 0) + (h.hut ?? 0), hut: h.hut ?? 0 };
}
/** Growth speed: Grass-type pets +10% each (up to 30%), 비옥한 손 +5% a rank, in season x SEASON_SPEED (by the season at `t`). */
const speedOf = (hp: Helpers | undefined, c: CropId, t: number, green = false) =>
  (1 + Math.min(0.3 + 0.075 * (hp?.hut ?? 0), (0.1 + 0.025 * (hp?.hut ?? 0)) * (hp?.grass ?? 0)) + 0.05 * (hp?.grow ?? 0)) * (green || inSeason(c, seasonAt(t)) ? SEASON_SPEED : 1);
/** 온실: its own field (inside the greenhouse) is always in season. */
export const inGreen = (h: HomeSave, i: number) => !!h.green && i >= 0 && i < MAX_PLOTS && greenPlot(i);
/** Stage ends (ms grown) of a crop: three equal parts. */
const stageEnd = (c: CropId, g: number) => Math.min(totalMs(c), (Math.floor(g / (totalMs(c) / 3)) + 1) * (totalMs(c) / 3));
export const sprinkled = (h: HomeSave, i: number) => { const a = plotXY(i); return h.sprinklers.some(s => { const b = plotXY(s); return s !== i && a.map === b.map && Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1; }); };
/** Bring a plot up to `now`, a local day at a time: it grows while watered (a sprinkler or a rain day keeps it wet). */
export function settle(h: HomeSave, i: number, now: number, hp?: Helpers) {
  const p = h.field[i]!;
  if (!p.c) return;
  const total = totalMs(p.c), spr = sprinkled(h, i);
  let u = p.u ?? now, g = p.g ?? 0;
  for (let k = 0; u < now && g < total && k < 5000; k++) {
    const end = Math.min(now, Math.max(u + 1, dayEnd(u))), sp = speedOf(hp, p.c, u, inGreen(h, i));
    if (spr || (rainyAt(u) && !greenPlot(i))) { g = Math.min(total, g + (end - u) * sp); p.w = undefined; u = end; continue; }
    // Watered: grows until the end of the stage it was watered in.
    while (p.w && p.w > u && g < total && u < end) {
      const se = stageEnd(p.c, g);
      const until = Math.min(end, p.w, u + (se - g) / sp);
      g = Math.min(total, g + (until - u) * sp);
      u = until;
      if (g >= se - 1) { g = se; p.w = undefined; } // the soil dried at the end of the stage
    }
    u = end;
  }
  if (spr) p.w = undefined;
  p.g = g; p.u = Math.max(p.u ?? now, now); // never back (a clock set back must not count the same time twice)
}
/** Note an event on a plot (see Plot.e). */
const mark = (p: Plot, now: number) => { p.e = Math.max(now, (p.e ?? 0) + 1); return p.e; };
export type PlotState = 'locked' | 'untilled' | 'empty' | 'thirsty' | 'growing' | 'ripe' | 'sprinkler';
export function plotState(h: HomeSave, i: number, now: number): PlotState {
  if (!plotOpen(h, i)) return 'locked';
  if (h.sprinklers.includes(i)) return 'sprinkler';
  const p = h.field[i]!;
  if (!p.c) return p.t ? 'empty' : 'untilled';
  if ((p.g ?? 0) >= totalMs(p.c)) return 'ripe';
  if (sprinkled(h, i) || (p.w && p.w > now) || (rainyAt(now) && !greenPlot(i))) return 'growing';
  return 'thirsty';
}
/** The sprite for a plot (public/town/chars). */
export function plotGfx(h: HomeSave, i: number, now: number): string {
  const st = plotState(h, i, now), p = h.field[i]!;
  if (st === 'locked' || st === 'untilled') return 'none';
  if (st === 'sprinkler') return 'lotad_doll';
  if (!p.c) return 'berry_dirt';
  if (st === 'ripe') return CROPS[p.c].berry ? `berry_${CROPS[p.c].tree}` : `crop_${p.c}`;
  const f = (p.g ?? 0) / totalMs(p.c);
  const tree = CROPS[p.c].tree;
  return f < 1 / 3 ? 'berry_sprout' : f < 2 / 3 ? `berry_${tree}_bare` : `berry_${tree}_bloom`;
}
/** Time left until ripe if it stays watered (ms). */
export const timeLeft = (p: Plot, hp?: Helpers, now = Date.now(), green = false) => (p.c ? Math.max(0, (totalMs(p.c) - (p.g ?? 0)) / speedOf(hp, p.c, now, green)) : 0);
export function timeText(ms: number): string {
  const m = Math.ceil(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}` : `${m}분`;
}

/** Water a plot (the rest of its current stage). */
export function water(h: HomeSave, i: number, now: number, hp?: Helpers): boolean {
  settle(h, i, now, hp);
  if (plotState(h, i, now) !== 'thirsty') return false;
  const p = h.field[i]!;
  p.w = now + (stageEnd(p.c!, p.g ?? 0) - (p.g ?? 0)) / speedOf(hp, p.c!, now, inGreen(h, i)) + 1;
  mark(p, now);
  return true;
}
/** Plant a seed (씨앗 아끼기: 15% a rank to keep it). */
export function plant(h: HomeSave, i: number, c: CropId, now: number, sk: Ranks = {}, r: () => number = Math.random): boolean {
  if (plotState(h, i, now) !== 'empty' || (h.seeds[c] ?? 0) <= 0) return false;
  if (!(r() < 0.15 * (sk.seedsave ?? 0))) h.seeds[c] = (h.seeds[c] ?? 0) - 1;
  const f = h.fertOn && (h.fert?.[h.fertOn] ?? 0) > 0 ? h.fertOn : undefined;
  if (f) h.fert![f] = h.fert![f]! - 1;
  const was = h.field[i]!, p: Plot = { t: 1, c, g: 0, u: now, ...(f ? { f } : {}), ...(was.e !== undefined ? { e: was.e } : {}), ...(was.k ? { k: was.k } : {}) };
  p.s = mark(p, now);
  h.field[i] = p;
  return true;
}
/** Pick a ripe crop: goods into the basket, xp; regrowing crops start again from their last stage. */
/** The chance of a silver / gold star for a pick (farm level, 좋은 흙, the plot's fertilizer). */
export function starOdds(lv: number, sk: Ranks = {}, f?: FertId): [number, number] {
  const fe = f ? FERTS[f] : null;
  return [Math.min(0.7, 0.08 + 0.01 * (lv - 1) + 0.08 * (sk.quality ?? 0) + (fe?.silver ?? 0)), Math.min(0.5, 0.01 + 0.005 * (lv - 1) + 0.04 * (sk.quality ?? 0) + (fe?.gold ?? 0))];
}
/** The mutation a berry tree at plot i may bear (a neighbour on one of its 4 sides is the other parent), if any. */
export function mutationAt(h: HomeSave, i: number): BerryId | null {
  const c = h.field[i]?.c;
  if (!c || !CROPS[c].berry) return null;
  const at = plotXY(i);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const j = plotAt(at.x + dx, at.y + dy, at.map), o = j === null || j === undefined || j < 0 ? undefined : h.field[j]?.c;
    if (!o) continue;
    const m = MUTATIONS.find(([a, b]) => (a === c && b === o) || (a === o && b === c));
    if (m) return m[2];
  }
  return null;
}
export function harvest(h: HomeSave, i: number, now: number, r: () => number = Math.random, sk: Ranks = {}): { good: CropId; n: number; levelUp: boolean; season: boolean; star: number; mutant?: BerryId } | null {
  if (plotState(h, i, now) !== 'ripe' || basketFull(h)) return null;
  const p = h.field[i]!, d = CROPS[p.c!];
  const lv = farmLevel(h.xp);
  let n = d.yield[0] + Math.floor(r() * (d.yield[1] - d.yield[0] + 1));
  if (r() < 0.02 * (Math.min(lv, 10) - 1) + 0.1 * (sk.bounty ?? 0)) n++; // a skilled farmer's extra one (풍작)
  const season = inGreen(h, i) || inSeason(d.id, seasonAt(now));
  if (season) n += SEASON_YIELD + (sk.season ?? 0);
  if (sk.bigfarm) n++;   // 대농
  h.goods[d.id] = (h.goods[d.id] ?? 0) + n;
  const mut = mutationAt(h, i), mutant = mut && r() < MUTATE_CHANCE ? mut : undefined;
  if (mutant) h.goods[mutant] = (h.goods[mutant] ?? 0) + 1;
  const [ps, pg] = starOdds(lv, sk, p.f), q = r(), star = q < pg ? 2 : q < pg + ps ? 1 : 0;
  if (star) { const st = ((h.stars ??= {})[d.id] ??= [0, 0]); st[star - 1] += n; }
  const xp = Math.round(d.xp * (1 + 0.2 * (sk.farmxp ?? 0)));   // 흙의 수련
  h.xp += xp;
  const k: PickRec = { s: p.s ?? 0, n: p.n ?? 0, g: d.id, q: n, x: xp };
  if (d.regrow) { p.g = totalMs(d.id) - d.regrow * HOUR; p.u = Math.max(p.u ?? now, now); p.w = undefined; p.n = (p.n ?? 0) + 1; p.k = k; mark(p, now); }
  else { const q: Plot = { t: 1, k, ...(p.e !== undefined ? { e: p.e } : {}) }; mark(q, now); h.field[i] = q; }
  return { good: d.id, n, levelUp: farmLevel(h.xp) > lv, season, star, ...(mutant ? { mutant } : {}) };
}
/** Till grass into a plot (the hoe). */
export function till(h: HomeSave, i: number, now: number): boolean {
  if (plotState(h, i, now) !== 'untilled') return false;
  const p = h.field[i]!;
  p.t = 1;
  mark(p, now);
  return true;
}
/** Pull a crop out (nothing back; the soil stays tilled). */
export function clearPlot(h: HomeSave, i: number, now = Date.now()) {
  const p = h.field[i] ?? {}, q: Plot = { t: 1, ...(p.e !== undefined ? { e: p.e } : {}), ...(p.k ? { k: p.k } : {}) };
  mark(q, now);
  h.field[i] = q;
}
/** Pull a crop out from the 밭 · 도구 tab: growth is settled first (the plots round it keep what they grew). */
export function uproot(meta: Meta, i: number, now = Date.now()): boolean {
  const h = homeOf(meta);
  if (!h.field[i]?.c) return false;
  tick(meta, now);
  clearPlot(h, i, now);
  return true;
}

// --- the 가공기 ---
export const batchesOf = (h: HomeSave) => (h.machines ??= []);
/** Start a batch from `from` (one of the recipe's crops). Returns why not, or ''. */
export function startBatch(h: HomeSave, id: ProductId, from: CropId, now: number, sk: Ranks = {}, rnd: () => number = Math.random): string {
  const r = RECIPES[id], ms = batchesOf(h);
  if (!r.from.includes(from)) return '그 작물로는 만들 수 없어요.';
  if (ms.length >= machineSlots(h.level, sk)) return '가공기가 모두 돌아가고 있어요.';
  if ((h.goods[from] ?? 0) < r.n) return `${iga(`${GOOD_NAME[from]}${r.n > 1 ? ` ${r.n}개` : ''}`)} 필요해요.`;
  h.goods[from] = (h.goods[from] ?? 0) - r.n;
  if (!h.goods[from]) delete h.goods[from];
  let key = now.toString(36) + Math.floor(Math.random() * 46656).toString(36);
  while (ms.some(b => b.id === key) || (h.made ?? []).includes(key)) key += 'x';
  const two = !!sk.double && rnd() < 0.2;
  ms.push({ p: id, end: now + Math.round(r.hours * HOUR * (1 - 0.15 * (sk.quick ?? 0))), id: key, ...(two ? { n: 2 } : {}) });
  return '';
}
/** Take every finished batch into the basket (its key into `made`, so no other copy of the save takes it again). */
export function collectBatches(h: HomeSave, now: number): Partial<Record<ProductId, number>> {
  const out: Partial<Record<ProductId, number>> = {};
  const made = (h.made ??= []);
  h.machines = batchesOf(h).filter(b => {
    if (b.end > now) return true;
    const key = batchKey(b);
    if (made.includes(key)) return false; // taken already (a merged copy)
    made.push(key);
    const n = b.n ?? 1;
    out[b.p] = (out[b.p] ?? 0) + n;
    h.goods[b.p] = (h.goods[b.p] ?? 0) + n;
    return false;
  });
  if (made.length > MADE_KEPT) h.made = made.slice(-MADE_KEPT);
  if (!h.made.length) delete h.made;
  return out;
}

/** How far back pets' watering is replayed (older time passes without it). */
const PET_REPLAY = 7 * 86400_000;
/**
 * Water-type pets water up to 3 thirsty plots each per real hour, also while you are away: the time since they last
 * did is replayed hour by hour (plots settled to that hour, then watered then), so a crop away from home grows as it
 * would have. Returns how many plots they watered.
 */
export function petsWater(h: HomeSave, now: number, hp: Helpers): number {
  if (!hp.water) { h.petTick = Math.max(h.petTick ?? now, now); return 0; }
  let last = h.petTick ?? now, done = 0;
  if (last > now) return 0;
  if (now - last > PET_REPLAY) last = now - PET_REPLAY;
  for (let t = last + HOUR; t <= now; t += HOUR) {
    let budget = (hp.perPet ?? 3) * hp.water;
    for (let i = 0; i < MAX_PLOTS && budget > 0; i++) {
      if (!h.field[i]?.c) continue;
      settle(h, i, t, hp);
      const p = h.field[i]!;
      // Only plots whose state at `t` is known: nothing happened to them after it.
      if ((p.e ?? 0) > t || (p.u ?? 0) > t) continue;
      if (plotState(h, i, t) === 'thirsty' && water(h, i, t, hp)) { budget--; done++; }
    }
    h.petTick = t;
  }
  h.petTick ??= now;
  return done;
}
/** Everything up to now: pets' watering (replayed), every plot, finished 가공기 batches into the basket (returned). */
export function tick(meta: Meta, now = Date.now()): Partial<Record<ProductId, number>> {
  const h = homeOf(meta), hp = helpersOf(meta);
  petsWater(h, now, hp);
  for (let i = 0; i < MAX_PLOTS; i++) if (h.field[i]?.c) settle(h, i, now, hp);
  hiveHoney(h, now, farmSkills(meta).hive ?? 0);
  return collectBatches(h, now);
}

// --- money ---
/** A seed's price (씨앗 도매: 10% off a rank). */
export const seedPrice = (meta: Meta, c: CropId) => Math.round(CROPS[c].seed * (1 - 0.1 * (farmSkills(meta).seeds ?? 0)));
/** What one good ships for (펠리퍼 단골 on crops, 명품 가공 on processed goods). */
export function shipPrice(meta: Meta, g: GoodId): number {
  const sk = farmSkills(meta);
  return Math.round(PRICE[g] * (1 + ((g in RECIPES) ? 0.1 * (sk.fine ?? 0) : 0.06 * (sk.ship ?? 0))));
}
export function buySeeds(meta: Meta, c: CropId, n: number): string {
  const h = homeOf(meta), cost = seedPrice(meta, c) * n;
  if (farmLevel(h.xp) < CROPS[c].level) return `농사 레벨 ${CROPS[c].level}부터 살 수 있어요.`;
  if ((meta.tp ?? 0) < cost) return 'TP가 모자라요.';
  addTp(meta, -cost, 'home');
  h.seeds[c] = (h.seeds[c] ?? 0) + n;
  return '';
}
/** Ship goods: TP now up to today's cap, the rest the next day. Returns [paid now, held for tomorrow]. */
export function ship(meta: Meta, goods: Partial<Record<GoodId, number>>): [number, number] {
  const h = homeOf(meta);
  let total = 0;
  for (const [g, n] of Object.entries(goods) as [GoodId, number][]) {
    const k = Math.min(n ?? 0, h.goods[g] ?? 0);
    if (k <= 0) continue;
    const st = starsOf(h, g), gd = Math.min(k, st[1]), sv = Math.min(k - gd, st[0]);
    h.goods[g] = (h.goods[g] ?? 0) - k;
    if (!h.goods[g]) delete h.goods[g];
    if (h.stars?.[g]) { if (st[0] - sv || st[1] - gd) h.stars[g] = [st[0] - sv, st[1] - gd]; else delete h.stars[g]; }
    (h.shipped ??= {})[g] = (h.shipped[g] ?? 0) + k;
    total += Math.round(shipPrice(meta, g) * (k - gd - sv + sv * STAR_PAY[1]! + gd * STAR_PAY[2]!));
  }
  if (total) noteStat(meta, 'shipTp', total);
  shipDexGifts(meta);
  const d = today();
  if (h.ship.day !== d) h.ship = { day: d, tp: 0 };
  const now = Math.min(total, Math.max(0, shipCap(meta) - h.ship.tp));
  h.ship.tp += now;
  if (now) addTp(meta, now, 'home');
  if (total > now) carryTp(meta, 'home', total - now);
  return [now, total - now];
}
/** What k of a good ship for now (the best stars go first, as `ship` sends them). */
export function shipValue(meta: Meta, g: GoodId, k: number): number {
  const h = homeOf(meta), st = starsOf(h, g);
  k = Math.min(k, h.goods[g] ?? 0);
  const gd = Math.min(k, st[1]), sv = Math.min(k - gd, st[0]);
  return Math.round(shipPrice(meta, g) * (k - gd - sv + sv * STAR_PAY[1]! + gd * STAR_PAY[2]!));
}
/** What all of a good in the basket ships for now (stars counted). */
export const goodWorth = (meta: Meta, g: GoodId) => shipValue(meta, g, homeOf(meta).goods[g] ?? 0);
/** Buy fertilizer from the gardener. */
export function buyFert(meta: Meta, f: FertId, n: number): string {
  const cost = FERTS[f].price * n;
  if ((meta.tp ?? 0) < cost) return 'TP가 모자라요.';
  addTp(meta, -cost, 'home');
  const h = homeOf(meta);
  (h.fert ??= {})[f] = (h.fert[f] ?? 0) + n;
  return '';
}
/** Crops the 퇴비통 takes for one 기본 비료 (퇴비 장인: 3). */
export const compostNeed = (meta: Meta) => (farmSkills(meta).compostpro ? 3 : COMPOST);
/** 퇴비통: compostNeed crops (ordinary ones first) -> one 기본 비료. */
export function compost(meta: Meta, g: CropId): string {
  const h = homeOf(meta), need = compostNeed(meta);
  if ((h.goods[g] ?? 0) < need) return `${iga(GOOD_NAME[g])} ${need}개 있어야 해요.`;
  h.goods[g] = (h.goods[g] ?? 0) - need;
  if (!h.goods[g]) delete h.goods[g];
  normalizeHome(h);
  (h.fert ??= {}).basic = (h.fert.basic ?? 0) + 1;
  return '';
}
export const shipLeft = (meta: Meta) => { const h = homeOf(meta), cap = shipCap(meta); return h.ship.day === today() ? Math.max(0, cap - h.ship.tp) : cap; };

// --- 포켓몬 오두막 · 온실 · 양봉통 · 출하 도감 · 열매 ---
/** 포켓몬 오두막 upgrades: each lets a Water pet water one more plot an hour and Grass pets grow crops a little more. */
export const HUTS = [
  { name: '포켓몬 오두막', price: 0, level: 0 },
  { name: '넓은 오두막', price: 20000, level: 5 },
  { name: '아늑한 오두막', price: 60000, level: 10 },
];
export const GREENHOUSE = { price: 150000, level: 12 };
export const HIVES = { price: 8000, level: 4, max: 3 };
/** 창고 (owner's call): the basket holds `cap` goods; a full basket stops harvesting until goods are shipped or used.
 *  Nothing is ever lost: pets' gifts, honey, 가공기 batches and mutant berries still come in past the cap. Built on the
 *  farm (the shed, ui/home/useHome.tsx) and enlarged in the house tab. */
export const STORES = [
  { name: '바구니', price: 0, level: 0, cap: 300 },
  { name: '작은 창고', price: 12000, level: 3, cap: 800 },
  { name: '창고', price: 40000, level: 7, cap: 2000 },
  { name: '큰 창고', price: 100000, level: 12, cap: 5000 },
];
export const basketCount = (h: HomeSave) => Object.values(h.goods).reduce<number>((a, b) => a + (b ?? 0), 0);
export const basketCap = (h: HomeSave) => STORES[Math.min(Math.max(0, h.store ?? 0), STORES.length - 1)]!.cap;
export const basketFull = (h: HomeSave) => basketCount(h) >= basketCap(h);
export function buyStore(meta: Meta): Buy {
  const h = homeOf(meta), next = STORES[(h.store ?? 0) + 1];
  if (!next) return { ok: false, why: '더 늘릴 수 없어요.' };
  if (farmLevel(h.xp) < next.level) return { ok: false, why: `농사 레벨 ${next.level}부터 지을 수 있어요.` };
  const r = pay(meta, next.price);
  if (r.ok) h.store = (h.store ?? 0) + 1;
  return r;
}
/** 출하 도감 rewards: kinds ever shipped -> TP (the inbox, once each). */
export const SHIPDEX_GIFTS: [number, number][] = [[5, 3000], [10, 5000], [20, 10000], [30, 15000], [40, 20000], [50, 30000]];
export const shippedKinds = (h: HomeSave) => GOOD_IDS.filter(g => (h.shipped?.[g] ?? 0) > 0).length;
function shipDexGifts(meta: Meta) {
  const n = shippedKinds(homeOf(meta));
  for (const [k, tp] of SHIPDEX_GIFTS) if (n >= k) addGift(meta, `shipdex:${k}`, `출하 도감 ${k}종 달성 보상`, tp);
}
/** Honey from the 양봉통: one a hive a local day (at most a week of days away). */
export function hiveHoney(h: HomeSave, now: number, hive = 0): number {
  if (!h.hives) return 0;
  const d = dayOf(now), last = h.hiveDay ?? d;
  h.hiveDay = Math.max(last, d);
  const days = Math.min(7, Math.max(0, d - last)), n = Math.floor(days * h.hives * (1 + 0.5 * hive));   // 양봉가: +50% a rank
  if (n) h.goods.honey = (h.goods.honey ?? 0) + n;
  return n;
}
export function buyHut(meta: Meta): Buy {
  const h = homeOf(meta), next = HUTS[(h.hut ?? 0) + 1];
  if (!next) return { ok: false, why: '더 고칠 수 없어요.' };
  if (farmLevel(h.xp) < next.level) return { ok: false, why: `농사 레벨 ${next.level}부터 고칠 수 있어요.` };
  tick(meta);
  const r = pay(meta, next.price);
  if (r.ok) h.hut = (h.hut ?? 0) + 1;
  return r;
}
export function buyGreenhouse(meta: Meta): Buy {
  const h = homeOf(meta);
  if (h.green) return { ok: false, why: '이미 지었어요.' };
  if (farmLevel(h.xp) < GREENHOUSE.level) return { ok: false, why: `농사 레벨 ${GREENHOUSE.level}부터 지을 수 있어요.` };
  tick(meta);
  const r = pay(meta, GREENHOUSE.price);
  if (r.ok) h.green = 1;
  return r;
}
export function buyHive(meta: Meta): Buy {
  const h = homeOf(meta);
  if ((h.hives ?? 0) >= HIVES.max) return { ok: false, why: `양봉통은 ${HIVES.max}개까지예요.` };
  if (farmLevel(h.xp) < HIVES.level) return { ok: false, why: `농사 레벨 ${HIVES.level}부터 놓을 수 있어요.` };
  tick(meta);
  const r = pay(meta, HIVES.price);
  if (r.ok) { h.hives = (h.hives ?? 0) + 1; h.hiveDay ??= dayOf(Date.now()); }
  return r;
}
/** Picked berries into the item bag (held items for the box), ordinary ones first. */
export function toBag(meta: Meta, g: BerryId, n: number): number {
  const h = homeOf(meta), k = Math.min(n, h.goods[g] ?? 0);
  if (k <= 0) return 0;
  h.goods[g] = (h.goods[g] ?? 0) - k;
  if (!h.goods[g]) delete h.goods[g];
  normalizeHome(h);
  const bag = (meta.itemBag ??= {});
  bag[g] = (bag[g] ?? 0) + k;
  return k;
}
/** Plant a picked berry: one berry from the basket becomes one to plant (as in the games). */
export function berryToSeed(h: HomeSave, g: BerryId, n = 1): number {
  const k = Math.min(n, h.goods[g] ?? 0);
  if (k <= 0) return 0;
  h.goods[g] = (h.goods[g] ?? 0) - k;
  if (!h.goods[g]) delete h.goods[g];
  normalizeHome(h);
  h.seeds[g] = (h.seeds[g] ?? 0) + k;
  return k;
}

type Buy = { ok: true; back?: number } | { ok: false; why: string };
const pay = (meta: Meta, n: number, src: TpSource = 'home'): Buy => {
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
/** 땅 넓히기: the next area behind the woods (LANDS). */
export function buyLand(meta: Meta): Buy {
  const h = homeOf(meta), next = LANDS[(h.land ?? 0) + 1];
  if (!next) return { ok: false, why: '더 넓힐 땅이 없어요.' };
  if (farmLevel(h.xp) < next.level) return { ok: false, why: `농사 레벨 ${next.level}부터 넓힐 수 있어요.` };
  const r = pay(meta, next.price);
  if (r.ok) h.land = (h.land ?? 0) + 1;
  return r;
}
// The watering can is upgraded at the smithy (forge.ts TOOLS.can).
/** Sprinklers owned: on the field and spare ones (MAX_SPRINKLERS at most are bought). */
export const sprinklersOwned = (h: HomeSave) => h.sprinklers.length + (h.sprSpare ?? 0);
/** Put a sprinkler on an empty plot: a spare one for free, else a new one bought. Growth so far is settled first
 * (with the old layout). */
export function placeSprinkler(meta: Meta, i: number, now = Date.now()): Buy {
  const h = homeOf(meta), spare = (h.sprSpare ?? 0) > 0;
  if (!spare && sprinklersOwned(h) >= MAX_SPRINKLERS) return { ok: false, why: `스프링클러는 ${MAX_SPRINKLERS}개까지 놓을 수 있어요.` };
  if (!['empty', 'untilled'].includes(plotState(h, i, now))) return { ok: false, why: '빈 땅에만 놓을 수 있어요.' };
  if (!spare && (meta.tp ?? 0) < SPRINKLER_PRICE) return { ok: false, why: 'TP가 모자라요.' };
  tick(meta, now);
  if (spare) h.sprSpare = (h.sprSpare ?? 0) - 1;
  else pay(meta, SPRINKLER_PRICE);
  if (!h.sprSpare) delete h.sprSpare;
  h.sprinklers.push(i);
  return { ok: true };
}
/** Move a sprinkler to another empty plot (free; growth so far settled first). */
export function moveSprinkler(meta: Meta, from: number, to: number, now = Date.now()): boolean {
  const h = homeOf(meta), k = h.sprinklers.indexOf(from);
  if (k < 0 || !['empty', 'untilled'].includes(plotState(h, to, now))) return false;
  tick(meta, now);
  h.sprinklers[k] = to;
  return true;
}
export function buyDecor(meta: Meta, id: string, n = 1): Buy {
  const d = DECOR[id];
  if (!d) return { ok: false, why: '없는 가구예요.' };
  const r = pay(meta, d.price * n);
  if (r.ok) { const h = homeOf(meta); h.decor[id] = (h.decor[id] ?? 0) + n; }
  return r;
}
export const decorFree = (h: HomeSave, id: string) => (h.decor[id] ?? 0) - h.placed.filter(p => p.id === id).length;
export function placeDecor(h: HomeSave, id: string, map: string, x: number, y: number): boolean {
  if (decorFree(h, id) <= 0 || h.placed.some(p => p.map === map && p.x === x && p.y === y)) return false;
  h.placed.push({ id, map, x, y });
  return true;
}
/** Move a placed piece to another tile on the same map (the caller checks the tile is free). */
export function moveDecor(h: HomeSave, map: string, x: number, y: number, nx: number, ny: number): boolean {
  const p = h.placed.find(q => q.map === map && q.x === x && q.y === y);
  if (!p || h.placed.some(q => q.map === map && q.x === nx && q.y === ny)) return false;
  p.x = nx; p.y = ny;
  return true;
}
export function takeDecor(h: HomeSave, map: string, x: number, y: number): boolean {
  const k = h.placed.findIndex(p => p.map === map && p.x === x && p.y === y);
  if (k < 0) return false;
  h.placed.splice(k, 1);
  return true;
}

// --- house Pokemon ---
export function setPets(meta: Meta, uids: string[], now = Date.now()): string[] {
  const have = new Set((meta.storage?.mons ?? []).filter(m => !m.trialDay).map(m => m.uid));
  const h = homeOf(meta);
  tick(meta, now); // growth so far with the pets that were here (Grass speeds it up, Water waters)
  const was = new Set(h.pets);
  h.pets = [...new Set(uids)].filter(u => have.has(u)).slice(0, MAX_PETS);
  for (const m of meta.storage?.mons ?? []) if (h.pets.includes(m.uid) && !was.has(m.uid)) noteDiary(m, 'home');
  return h.pets;
}
export const petsOf = (meta: Meta): Mon[] => { const h = homeOf(meta); return (meta.storage?.mons ?? []).filter(m => h.pets.includes(m.uid)); };
/** Loading a save (ui/save.ts migrate): furniture stranded in a room the house no longer has goes back unplaced,
 * sprinklers sit only on free plots, and Pokemon no longer in the box (sent to the ranch) leave the house. */
export function migrateHome(meta: Meta): void {
  const h = meta.home;
  if (!h) return;
  if ((h.v ?? 1) < 2) {
    // The remake: the old field's open plots stay tilled where they were (indices 0-35 = the first field), and the
    // rows bought for them are paid back once, by the inbox (ids make it once on every device).
    const old = Math.min(36, Math.max(OLD_START_PLOTS, h.plots ?? OLD_START_PLOTS));
    for (let i = 0; i < old; i++) { const p = (h.field[i] ??= {}); if (!h.sprinklers.includes(i)) p.t = 1; }
    let back = 0;
    for (let k = 0; k < (old - OLD_START_PLOTS) / 6; k++) back += OLD_PLOT_PRICES[k] ?? 0;
    if (back) addGift(meta, 'farmland', `마이 하우스 농사가 새로 바뀌었어요. 예전에 넓힌 밭 값 ${back.toLocaleString()} TP를 돌려드려요. 이제 밭은 괭이로 직접 갈고, 「땅 넓히기」는 숲 너머의 농장 구역을 열어요.`, back);
    delete h.plots;
    h.land ??= 0; h.hoe ??= 0; h.v = 2;
  }
  normalizeHome(h);
  if (!meta.storage) return;
  const box = new Set(meta.storage.mons.map(m => m.uid));
  if (h.pets.some(u => !box.has(u))) h.pets = h.pets.filter(u => box.has(u));
}
/** House Pokemon still in the box (one sent to the ranch, or gone, no longer lives here). */
export const petUids = (meta: Meta): string[] => petsOf(meta).map(m => m.uid);
/** What a house Pokemon brings once a day (by species / ability), or null. */
export function petGift(m: Mon, r: () => number = Math.random): GoodId | null {
  const id = species(m.species).baseSpecies?.toLowerCase().replace(/[^a-z]/g, '') ?? m.species;
  if (['combee', 'vespiquen'].includes(id) || m.ability === 'honeygather') return 'honey';
  if (id === 'miltank') return 'milk';
  if (m.ability === 'pickup') return r() < 0.12 ? 'nugget' : r() < 0.5 ? 'bigroot' : 'pearl';
  return null;
}
/** Talking to a house Pokemon: once a day +friendship and its gift. */
export function petTalk(meta: Meta, uid: string, r: () => number = Math.random): { first: boolean; gift: GoodId | null } {
  const h = homeOf(meta), d = today();
  const m = (meta.storage?.mons ?? []).find(x => x.uid === uid);
  if (!m || h.petDay[uid] === d) return { first: false, gift: null };
  h.petDay[uid] = d;
  m.friendship = Math.min(255, (m.friendship ?? 70) + 3);
  const gift = petGift(m, r);
  if (gift) h.goods[gift] = (h.goods[gift] ?? 0) + 1;
  const got = Object.fromEntries(Object.entries(h.petGot ?? {}).filter(([u]) => u !== uid && h.pets.includes(u)));
  if (gift) got[uid] = gift;
  if (Object.keys(got).length) h.petGot = got; else delete h.petGot;
  return { first: true, gift };
}

// --- friends' visits (server/src/index.ts /home) ---
/** What a visitor sees (uploaded when it changes). */
export interface HomeView {
  level: number; plots: number; land?: number;
  field: { c?: CropId; s: PlotState; gfx: string }[];
  placed: Placed[];
  pets: { species: string; shiny: boolean; name: string }[];
  visit: VisitRule;
  /** the farm's buildings (drawn for visitors): the greenhouse, the shed's level */
  green?: boolean;
  store?: number;
  /** the private smithy's level (game/forge.ts SMITHIES; 0 = none) */
  smithy?: number;
  /** 양봉통 count and where every building stands (game/homeLots.ts lotsOf) */
  hives?: number;
  lots?: Partial<Record<string, [number, number]>>;
}
export function homeView(meta: Meta, now = Date.now()): HomeView {
  // Growth brought up to now on a copy (the save itself is not written).
  const m = JSON.parse(JSON.stringify({ home: meta.home ?? newHome(), storage: meta.storage ?? null })) as Meta;
  if (!m.storage) delete m.storage;
  tick(m, now);
  const h = homeOf(m);
  return {
    level: h.level, plots: MAX_PLOTS, land: h.land ?? 0, visit: h.visit, placed: h.placed, green: !!h.green, store: h.store ?? 0, smithy: Math.min(3, Math.max(0, (meta.works?.forge?.home ?? 0) | 0)),
    hives: Math.min(3, h.hives ?? 0), lots: h.lots ?? {},
    field: h.field.slice(0, MAX_PLOTS).map((p, i) => ({ ...(p.c ? { c: p.c } : {}), s: plotState(h, i, now), gfx: plotGfx(h, i, now) })),
    pets: petsOf(m).map(x => ({ species: x.species, shiny: !!x.shiny, name: x.nickname ?? '' })),
  };
}
/** Limits of an uploaded view (server/src/home.ts checks the same). */
export const VIEW_PLACED_MAX = 300, VIEW_NAME_MAX = 20;
const GFX = /^[a-z0-9_]{1,40}$/, STATES: PlotState[] = ['locked', 'untilled', 'empty', 'thirsty', 'growing', 'ripe', 'sprinkler'];
const LOT_IDS = ['hut', 'green', 'shed', 'smithy', 'hive0', 'hive1', 'hive2'];
function cleanLots(v: unknown): Partial<Record<string, [number, number]>> {
  const out: Partial<Record<string, [number, number]>> = {};
  if (!v || typeof v !== 'object') return out;
  for (const id of LOT_IDS) {
    const p = (v as Record<string, unknown>)[id];
    if (Array.isArray(p) && p.length === 2 && p.every(n => Number.isInteger(n) && n >= 0 && n < 100)) out[id] = [p[0] as number, p[1] as number];
  }
  return out;
}
/** A friend's view as it came from the server, made safe to draw (anything odd is dropped or clamped), or null. */
export function cleanView(v: unknown): HomeView | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const int = (x: unknown, lo: number, hi: number, d: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.floor(x))) : d);
  const level = int(o.level, 0, HOUSE_LEVELS.length - 1, 0);
  const field = (Array.isArray(o.field) ? o.field : []).slice(0, MAX_PLOTS).map(f => {
    const x = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>;
    const c = typeof x.c === 'string' && x.c in CROPS ? (x.c as CropId) : undefined;
    return { ...(c ? { c } : {}), s: STATES.includes(x.s as PlotState) ? (x.s as PlotState) : 'empty', gfx: typeof x.gfx === 'string' && GFX.test(x.gfx) ? x.gfx : 'berry_dirt' };
  });
  const maps = homeMapsAt(level);
  const placed = (Array.isArray(o.placed) ? o.placed : []).slice(0, VIEW_PLACED_MAX).flatMap(p => {
    const x = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
    if (typeof x.id !== 'string' || !DECOR[x.id] || typeof x.map !== 'string' || !maps.has(x.map)) return [];
    return [{ id: x.id, map: x.map, x: int(x.x, 0, 99, 0), y: int(x.y, 0, 99, 0) }];
  });
  const pets = (Array.isArray(o.pets) ? o.pets : []).slice(0, MAX_PETS).flatMap(p => {
    const x = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
    if (typeof x.species !== 'string' || !/^[a-z0-9]{1,40}$/.test(x.species)) return [];
    return [{ species: x.species, shiny: x.shiny === true, name: typeof x.name === 'string' ? x.name.slice(0, VIEW_NAME_MAX) : '' }];
  });
  const visit: VisitRule = o.visit === 'water' || o.visit === 'harvest' ? o.visit : 'look';
  return { level, plots: Math.min(int(o.plots, 0, MAX_PLOTS, 0), field.length), land: int(o.land, 0, LANDS.length - 1, 0), field, placed, pets, visit, green: o.green === true, store: int(o.store, 0, STORES.length - 1, 0), smithy: int(o.smithy, 0, 3, 0),
    hives: int(o.hives, 0, 3, 0), lots: cleanLots(o.lots) };
}
/** A friend's help, applied when it comes back from the server: water (thirsty plots) / pick (ripe ones). */
export interface Help { id: number; from: string; kind: 'water' | 'harvest'; plots: number[]; at: number }
export function applyHelp(meta: Meta, helps: Help[], now = Date.now()): { watered: number; picked: Partial<Record<GoodId, number>>; from: string[] } {
  const h = homeOf(meta), hp = helpersOf(meta);
  const out = { watered: 0, picked: {} as Partial<Record<GoodId, number>>, from: [] as string[] };
  for (const x of helps.sort((a, b) => a.id - b.id)) {
    if (x.id <= (h.helpSeen ?? 0)) continue;
    h.helpSeen = x.id;
    if (x.kind === 'harvest' && h.visit !== 'harvest') continue;
    if (h.visit === 'look') continue;
    let did = false;
    for (const i of x.plots.slice(0, MAX_PLOTS)) {
      if (!Number.isInteger(i) || i < 0 || i >= MAX_PLOTS) continue;
      settle(h, i, now, hp);
      if (x.kind === 'water' && water(h, i, now, hp)) { out.watered++; did = true; }
      if (x.kind === 'harvest') { const r = harvest(h, i, now); if (r) { out.picked[r.good] = (out.picked[r.good] ?? 0) + r.n; did = true; } }
    }
    if (did && !out.from.includes(x.from)) out.from.push(x.from);
  }
  return out;
}
