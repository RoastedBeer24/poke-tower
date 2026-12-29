// 마이 하우스 (owner's design, Stardew Valley-like): the player's own farm and house, reached by the Corviknight taxi from
// 타워 광장. Rules only, no UI (ui/screens/TownLobby.tsx draws it, ui/components/HomeMenu.tsx manages it).
//
// The field (2026-12 remake, owner's call): no plots at first. The farm's farmland (tools/region/maps/home.py 'F' and the
// three expansion areas behind the woods, bought with TP: LANDS) is grass until the hoe tills it (괭이: 1 / 3 / 5 tiles in
// a line, upgraded at the smithy, forge.ts TOOLS 'hoe'). A tilled plot takes seeds. Crops grow in
// real time, but only while watered: each of a crop's three stages needs water once (the soil dries when a stage ends);
// an unwatered crop waits and never dies. Ripe ones are picked (regrowing crops grow back). Water comes from the watering
// can (its tier waters / plants / picks 1, 3 or 5 plots in a line), 연꽃몬 스프링클러 (the eight plots round it stay wet)
// and Water-type house Pokemon. Goods go to 펠리퍼 택배 (shipping) for TP (no daily cap).
// The house: four levels bought with TP (오두막 -> 단층집 -> 2층집 -> + 비밀기지), furniture (Emerald's secret base dolls and
// cushions) placed where you stand facing, up to six box Pokemon living there (they help on the farm and give goods).
// Friends can visit (server/src/index.ts /home): they only look, unless you allow watering or watering + picking.
// Seasons follow the real local month (봄 3-5, 여름 6-8, 가을 9-11, 겨울 12-2): a crop in season grows x1.25 and yields one
// more. Rain days (drawn from the local day number, so every device agrees; ~20%, fewer in winter, which has snow days
// instead) keep every planted plot wet all day. The 가공기 turns crops into goods worth about x2.25 their inputs (real
// time, finishes offline), shipped like anything else and taken by the café as premium ingredients.
import { FARM_MAP, NEW_FARM } from './farm/flag';
import { farmFor, pair } from './farm/link';
import { countAll, countGood, countKey, lotKey, take as takeLots } from './farm/goods';
import { capOf } from './farm/build';
import { comeIn } from './farm/sync';
import { buyFert as buyFertNew, buySeed as buySeedNew, farmOf, farmRanks, run as runFarm } from './farm/farm';
import { seedCost } from './farm/engine';
import { noteStat, noteUse } from './stats';
import type { Meta, Mon } from './types';
import { species, koItem } from './dex';
import { noteDiary } from './diary';
import { addTp, today, type TpSource } from './tp';
import { addGift, addInbox } from './inbox';
import { eun, iga } from './battle/josa';
import { profLevel, profNextAt, ranksOf, type Ranks } from './skills';
import { FISH } from './games/fishing';
import { Rng } from './rng';
import { farmTeamOf, petName as petNameOf, jobN, hasAb, JOB, DRIZZLE_DAYS, type FarmTeam } from './farmPets';
import { addLog, PRANKS, type FarmLog, type ThiefNote } from './farmLog';
import { lifeDaily, nextKeep, comfortOf, teamExtra, KEEP, type AsksSave, type Keepsake } from './farmLife';
import { BUILDINGS } from './homeLots';
import { BARNS, barnDaily, barnLevel, barnMons, feedLevel, leaveBarn, type BarnOut } from './barn';
import { MUSHROOM_HOUSES, humidity, keepersOf, leaveMush, logPic, logsIn, mushLevel, settleMush, type ShroomLog, type SporeId } from './mushroom';
import { chestRoom, lineHour, lineRuns, type LineSave } from './autoFarm';
import farmground from '../data/farmground.json';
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
export type ProductId = 'pickle' | 'jam' | 'juice' | 'tea' | 'driedmush' | 'farmcheese' | 'mayo' | 'butter' | 'flour' | 'bread';
/** 요리 재료 (game/sandwich.ts curries / picnic dishes): fishing's fillet, the 원예 노점's rice and curry powder. */
export type KitchenGood = 'fillet' | 'rice' | 'currypowder';
export type GoodId = CropId | ProductId | AnimalGood | KitchenGood | SporeId | 'nugget' | 'pearl' | 'bigpearl' | 'bigroot';
/** 목장 생산물: what house Pokemon bring (petGift), made into dairy at the 가공기. */
export type AnimalGood = 'honey' | 'milk' | 'egg' | 'wool';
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
export const MUTATE_CHANCE = 0.15;
export const CROP_IDS = Object.keys(CROPS) as CropId[];
/** What a good sells for at 펠리퍼 택배. */
export const PRICE: Record<GoodId, number> = {
  // 2026-12 economy pass: regrowing crops (picked again every few hours) about 40% cheaper, the dearest single crops a little
  mushroom: 24, leek: 60, bamboo: 50, root: 110, bigmushroom: 240, tartapple: 100, sweetapple: 100, herb: 380, balm: 600, syrupyapple: 250,
  lettuce: 50, potato: 70, onion: 110, cucumber: 55, tomato: 65, basil: 330, pepper: 100, strawberry: 120, pumpkin: 1100, wheat: 45,
  honey: 150, milk: 120, egg: 100, wool: 220, nugget: 500, pearl: 70, bigpearl: 280, bigroot: 200, fillet: 90, rice: 30, currypowder: 45, shroomspore: 260, foongspore: 260,
  pickle: 400, jam: 460, juice: 560, tea: 860, driedmush: 1080, farmcheese: 560, mayo: 460, butter: 840, flour: 290, bread: 1250,
  ...Object.fromEntries(BERRY_KINDS.map(k => [`${k}berry`, CROPS[`${k}berry`].price!])) as Record<BerryId, number>,
};
export const GOOD_NAME: Record<GoodId, string> = {
  ...Object.fromEntries(CROP_IDS.map(c => [c, CROPS[c].name])) as Record<CropId, string>,
  honey: '달콤한꿀', milk: '모모우유', egg: '럭키알', wool: '메리프 양털', nugget: '금구슬', pearl: '진주', bigpearl: '큰진주', bigroot: '큰뿌리',
  fillet: '훈제토막', rice: '라이스', currypowder: '카레파우더', shroomspore: '버섯꼬의포자', foongspore: '깜놀버슬의포자', // official Scarlet/Violet names (PKHeX text_Items_ko)
  pickle: '대파절임', jam: '사과잼', juice: '꿀사과주스', tea: '허브차', driedmush: '말린버섯', farmcheese: '목장치즈', mayo: '럭키마요', butter: '모모버터', flour: '밀가루', bread: '빵',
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
export const COMPOST = 5;
/** [silver, gold] among `n` of a good (stars beyond what is left were used up, ordinary ones first). */
export function starsOf(h: HomeSave, g: GoodId): [number, number] {
  const n = h.goods[g] ?? 0, st = h.stars?.[g] ?? [0, 0], gd = Math.min(n, Math.max(0, st[1]));
  return [Math.min(n - gd, Math.max(0, st[0])), gd];
}
export const goodIcon = (g: GoodId) => `${import.meta.env.BASE_URL}home/items/${g}.png`;

export const FARM: string = FARM_MAP;
/** 온실 inside (tools/region/maps/home.py: the flower shop room with its own field). */
export const GREEN = 'asdal/home_green';
/** Where the hoe works (Stardew Valley style, owner's call 2026-12: any open grass of the farm, in the areas bought):
 *  tools/region/maps/home.py writes `till` into client/src/data/farmground.json: per tile the land it belongs to ('0' the
 *  front yard, '1'-'3' the areas of LANDS) or '-' (paths, flowers, water, woods). Plots are tiles: id = y * FARM_W + x on the
 *  farm, GREEN_BASE + y * GREEN_W + x in the greenhouse (whose field is the planters' floor, GREEN_FIELD). The field is
 *  sparse: only tiles ever tilled have an entry (untilled entries are kept a while as merge history, see normalizeHome). */
const TILL = (farmground as { till: string[] }).till;
export const FARM_W = (farmground as { w: number }).w, FARM_H = (farmground as { h: number }).h;
export const GREEN_BASE = 4000, GREEN_W = 16;
export const GREEN_FIELD = { x: 3, y: 4, w: 8, h: 4 };
export const plotXY = (i: number) => (i >= GREEN_BASE
  ? { x: (i - GREEN_BASE) % GREEN_W, y: Math.floor((i - GREEN_BASE) / GREEN_W), map: GREEN }
  : { x: i % FARM_W, y: Math.floor(i / FARM_W), map: FARM });
/** The plot id of tile (x, y) of `map`, or -1 (off the map, not a field map). */
export const plotAt = (x: number, y: number, map = FARM): number => {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return -1;
  if (map === FARM) return x >= 0 && y >= 0 && x < FARM_W && y < FARM_H ? y * FARM_W + x : -1;
  if (map === GREEN) return x >= 0 && y >= 0 && x < GREEN_W && y < 16 ? GREEN_BASE + y * GREEN_W + x : -1;
  return -1;
};
const validId = (i: number) => Number.isInteger(i) && i >= 0 && ((i < FARM_W * FARM_H) || (i >= GREEN_BASE && i < GREEN_BASE + GREEN_W * 16));
/** The expansion a plot belongs to (-1 = never tillable). */
export const plotLand = (i: number) => {
  if (!validId(i)) return -1;
  const { x, y, map } = plotXY(i);
  if (map === GREEN) return x >= GREEN_FIELD.x && x < GREEN_FIELD.x + GREEN_FIELD.w && y >= GREEN_FIELD.y && y < GREEN_FIELD.y + GREEN_FIELD.h ? 0 : -1;
  const c = TILL[y]?.[x] ?? '-';
  return c >= '0' && c <= '9' ? +c : -1;
};
/** A plot of the greenhouse field. */
export const greenPlot = (i: number) => i >= GREEN_BASE;
/** A tile the player may till: its ground is farmland grass, its area bought (and the greenhouse built for its field).
 *  Buildings, furniture and the people standing about are the caller's to keep off (till's `blocked`). */
export const plotOpen = (h: HomeSave, i: number) => { const l = plotLand(i) >= 0 ? plotLand(i) : h.mown?.includes(i) ? bloomLand(i) : -1; return l >= 0 && l <= (h.land ?? 0) && (!greenPlot(i) || !!h.green); };

// --- 낫 (owner's call, 2026-12): flower beds and weeds ---
/** The farm's flower cells (farmground.json `bloom`, the land each belongs to): cut with the sickle (`HomeSave.mown`),
 *  they till like any grass. */
const BLOOM = (farmground as { bloom?: string[] }).bloom ?? [];
export const bloomLand = (i: number) => {
  if (!validId(i) || greenPlot(i)) return -1;
  const { x, y } = plotXY(i), c = BLOOM[y]?.[x] ?? '-';
  return c >= '0' && c <= '9' ? +c : -1;
};
/** A flower cell still standing (in an area bought). */
export const bloomAt = (h: HomeSave, i: number) => { const l = bloomLand(i); return l >= 0 && l <= (h.land ?? 0) && !h.mown?.includes(i); };
/** Weeds come up on untilled farm grass every WEED_DAYS days (a fresh set each time, the same on every device: tile +
 *  cycle seeded); a weed cut stays cut for its cycle (`HomeSave.weeds[tile]` = the cycle it was cut in). The hoe can't
 *  till a weed's tile. */
export const WEED_DAYS = 3, WEED_RATE = 0.03;
export const weedCycle = (day = today()) => Math.floor(day / WEED_DAYS);
const weedRoll = (i: number, c: number) => { let s = (Math.imul(i + 1, 2654435761) ^ Math.imul(c + 7, 40503)) >>> 0; s = Math.imul(s ^ (s >>> 15), 2246822519) >>> 0; return ((s ^ (s >>> 13)) >>> 0) / 2 ** 32; };
export function weedAt(h: HomeSave, i: number, day = today()): boolean {
  if (greenPlot(i)) return false;
  const l = plotLand(i);
  if (l < 0 || l > (h.land ?? 0)) return false;
  const p = h.field[i];
  if (p?.t || p?.c || h.sprinklers.includes(i)) return false;
  const c = weedCycle(day);
  return (h.weeds?.[i] ?? -1) < c && weedRoll(i, c) < WEED_RATE;
}
/** Every weed standing today. */
export function weedsOn(h: HomeSave, day = today()): number[] {
  const out: number[] = [];
  for (let i = 0; i < FARM_W * FARM_H; i++) if (weedAt(h, i, day)) out.push(i);
  return out;
}
/** The sickle on tile i: a weed or a flower cell goes (1 farm experience each). '' = nothing to cut there. */
export function cutAt(h: HomeSave, i: number, day = today(), helper = false): 'weed' | 'bloom' | '' {
  if (weedAt(h, i, day)) {
    const c = weedCycle(day), w = (h.weeds ??= {});
    for (const k of Object.keys(w)) if (w[k]! < c) delete w[k];
    w[i] = c;
    if (!helper) h.xp += 1;   // cleared by a farm Pokemon: no experience
    return 'weed';
  }
  if (bloomAt(h, i)) { h.mown = [...(h.mown ?? []), i]; h.xp += 1; return 'bloom'; }
  return '';
}
/** Every plot the field has an entry for. */
export const plotIds = (h: HomeSave): number[] => Object.keys(h.field).map(Number).filter(validId);
/** Before the 2026-12 Stardew remake the field was fixed rectangles in plot order; old indices (saves, friends' views,
 *  friends' help) map to tiles through them. */
const OLD_FIELDS: readonly { x: number; y: number; w: number; h: number; map: string }[] = [
  { x: 17, y: 9, w: 6, h: 6, map: FARM }, { x: 17, y: 15, w: 6, h: 2, map: FARM },
  { x: 39, y: 15, w: 6, h: 8, map: FARM }, { x: 32, y: 30, w: 8, h: 6, map: FARM }, { x: 30, y: 4, w: 10, h: 6, map: FARM },
  { x: 3, y: 4, w: 8, h: 4, map: GREEN },
];
export const OLD_PLOTS = OLD_FIELDS.reduce((a, f) => a + f.w * f.h, 0);
/** An old plot index -> today's plot id (-1 = none). */
export function oldPlotId(i: number): number {
  if (!Number.isInteger(i) || i < 0) return -1;
  for (const f of OLD_FIELDS) {
    if (i < f.w * f.h) return plotAt(f.x + (i % f.w), f.y + Math.floor(i / f.w), f.map);
    i -= f.w * f.h;
  }
  return -1;
}
/** 땅 넓히기: the farm's areas behind the woods (each opened by TP, from a farm level); `gate` = the path tiles where a
 *  cut tree / boulder stands until then (ui/home/useHome.tsx draws them). */
export const LANDS = [
  { name: '농장 앞마당', price: 0, level: 1, gate: [] as [number, number][], gfx: '' },
  { name: '동쪽 숲 밭', price: 15000, level: 3, gate: [[25, 18], [25, 19]] as [number, number][], gfx: 'fallen_log' },
  { name: '남쪽 바위 밭', price: 40000, level: 6, gate: [[36, 25], [37, 25]] as [number, number][], gfx: 'smash_rock' },
  { name: '북쪽 숲 밭', price: 90000, level: 10, gate: [[36, 14], [37, 14]] as [number, number][], gfx: 'fallen_log' },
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
];
/** The house's rooms by level (tools/region/maps/home.py). */
export const HOUSE_MAP = ['asdal/home_cabin', 'asdal/home_1f', 'asdal/home_1f2'];
/** The farm buildings one can walk into besides the greenhouse (game/farmRooms.ts): 축사, 버섯 재배장, 풍차. No furniture, no floors / wallpapers there. */
export const BARN_ROOM = 'asdal/home_barn', MUSH_ROOM = 'asdal/home_mush', MILL_ROOM = 'asdal/home_mill';
export const FARM_ROOMS = new Set([BARN_ROOM, MUSH_ROOM, MILL_ROOM]);
export const HOME_MAPS = new Set([FARM, 'asdal/home_cabin', 'asdal/home_1f', 'asdal/home_1f2', 'asdal/home_2f', 'asdal/home_green', ...FARM_ROOMS]);
/** Every player's home uses the same map keys, so a position on them also says whose home it is (`home` = the owner's id).
 *  Is another player (on `map`, in `home`) in the same place as me (in `mine`)? Off the home maps the map alone decides. */
export const onHomeMap = (map: string) => map.startsWith('asdal/home');
export const sameHome = (map: string, home: string | undefined, mine: string | undefined) =>
  !onHomeMap(map) || (!!home && !!mine && home.toLowerCase() === mine.toLowerCase());
export const CANS = [
  { name: '물뿌리개', price: 0, reach: 1, cap: 40 },
  // price = the smithy's fee for the upgrade (forge.ts TOOLS.can; a merge that made it twice gives one back)
  { name: '코덕물뿌리개', price: 2000, reach: 3, cap: 70 },
  { name: '골덕물뿌리개', price: 6000, reach: 5, cap: 100 },
];
export const SPRINKLER_PRICE = 2500, MAX_SPRINKLERS = 8;
export const MAX_PETS = 6;
/** Farm level from xp (1-20, game/skills.ts profession 'farmer'). */
export const farmLevel = (xp: number) => profLevel('farmer', xp);
/** The farm level of a save, old farm or new. */
export const farmLv = (meta: Meta) => (NEW_FARM ? profLevel('farm', meta.farm?.xp ?? 0) : farmLevel(meta.home?.xp ?? 0));
export const nextLevelXp = (xp: number) => profNextAt('farmer', xp) ?? null;
/** The farmer's ranks (game/skills.ts). */
/** The farmer's ranks, plus the hoe's 각인 (forge.ts ENGRAVES) as hidden keys `_rich` / `_star` read by harvest. */
export const farmSkills = (meta: Meta): Ranks => {
  const r0 = ranksOf(meta, 'farmer'), e = meta.works?.forge?.engrave?.hoe;
  const r = e === 'h_rich' ? { ...r0, _rich: 1 } : e === 'h_star' ? { ...r0, _star: 1 } : r0;
  return { ...r, ...petRanks(farmTeam(meta)) };
};
/** The farm Pokemon's team today (game/farmPets.ts: who counts for which job; ui and rules read the same). */
export function farmTeam(meta: Meta, now = Date.now()): FarmTeam {
  const h = meta.home, uids = new Set(h?.pets ?? []);
  const pets = uids.size ? (meta.storage?.mons ?? []).filter(m => uids.has(m.uid)) : [];
  return farmTeamOf(pets, dayOf(now), m => teamExtra(h!, m, pets, now));
}
/** What the team adds to harvests, the 가공기, the compost bin...: hidden rank keys (`_...`) read beside the farmer's skills. */
function petRanks(t: FarmTeam): Ranks {
  const out: Record<string, number> = {
    _fire: jobN(t, 'Fire'), _fairy: jobN(t, 'Fairy'), _dragon: jobN(t, 'Dragon'), _bug: jobN(t, 'Bug'), _poison: jobN(t, 'Poison'),
    _snow: hasAb(t, 'snowwarning') ? 1 : 0, _harv: hasAb(t, 'harvest') ? 1 : 0, _ripen: hasAb(t, 'ripen') ? 1 : 0,
  };
  for (const k of Object.keys(out)) if (!out[k]) delete out[k];
  return out as Ranks;
}
/** 물뿌리개 각인 (forge.ts ENGRAVES c_big / c_rain). */
export const canEngrave = (meta: Meta | undefined) => meta?.works?.forge?.engrave?.can;

// --- seasons and weather (the real local calendar; game/tp.ts today() counts the same local days) ---
export const DAY = 86400_000;
/** The local day number of a moment (game/tp.ts today()). */
export const dayOf = (t: number) => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / DAY);
/** When the local day of `t` ends (ms). */
const dayEnd = (t: number) => (dayOf(t) + 1) * DAY + new Date(t).getTimezoneOffset() * 60000;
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
export const rainyAt = (t: number) => weatherAt(t) === 'rain';
/** 잔비: a farm Pokemon with Drizzle calls rain over this farm every DRIZZLE_DAYS days (`h.rainPet`, kept by tick / setPets). */
const petRain = (h: Pick<HomeSave, 'rainPet'>, t: number) => !!h.rainPet && dayOf(t) % DRIZZLE_DAYS === 0;
/** Is it raining on THIS farm (the town's rain, or a Drizzle Pokemon's)? */
export const farmRain = (h: Pick<HomeSave, 'rainPet'>, t: number) => rainyAt(t) || petRain(h, t);
export const farmWeather = (h: Pick<HomeSave, 'rainPet'> | undefined, t = Date.now()): FarmWeather => weatherAt(t) ?? (h && petRain(h, t) ? 'rain' : null);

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
};
/** Prices as they were on the old farm: what its leftovers are paid back at (farm/refund.ts). */
export const OLD_PRICE: Record<GoodId, number> = { ...PRICE }, OLD_SEED = Object.fromEntries(CROP_IDS.map(c => [c, CROPS[c].seed])) as Record<CropId, number>;
// The new farm works by itself round the clock, so what is dear is less so there (seeds and goods alike; what costs little stays): a farm with everything brings about 20,000 TP a day (tests/newFarm.test.ts FARMBAL).
export const mildPrice = (p: number) => (p <= 100 ? p : Math.round((100 + (p - 100) * 0.5) / 5) * 5);
if (NEW_FARM) {
  for (const p of Object.keys(RECIPES) as ProductId[]) { const a = Math.max(...RECIPES[p].from.map(g => OLD_PRICE[g])), b = p === 'bread' ? PRICE.flour : Math.max(...RECIPES[p].from.map(g => mildPrice(OLD_PRICE[g]))); PRICE[p] = Math.round((OLD_PRICE[p] * b) / a / 5) * 5; }
  for (const g of Object.keys(PRICE) as GoodId[]) if (!(g in RECIPES)) PRICE[g] = mildPrice(PRICE[g]);
  for (const c of CROP_IDS) CROPS[c].seed = mildPrice(CROPS[c].seed);
}
/** A 가공기 recipe shown in the menus: the windmill's and the bread's wait for their pictures (ART_PENDING). */
export const productShown = (p: ProductId) => !((RECIPES[p].mill || p === 'bread') && (ART_PENDING.has('mill') || ART_PENDING.has('wheat')));
/** 풍차 (owner's pick 5): a farm building (homeLots.ts 'mill'), bought once; it grinds wheat into flour in the 가공기 list. */
export const MILL_PRICE = 12000;
export const MILL_LEVEL = 4;
export const PRODUCT_IDS = Object.keys(RECIPES) as ProductId[];
/** Machines by house level (오두막 2, 단층집 3, 2층집 4). */
export const machineSlots = (level: number, sk: Ranks = {}) => ([2, 3, 4][level] ?? 4) + (sk.craftfarm ? 1 : 0);   // 가공 장인 +1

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
  /** given by a farm Pokemon (farmLife.ts keeps), never sold */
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
// What they do for the farm Pokemon: game/farmLife.ts TOYS / BOWL / KEEP.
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
export type MusicPlace = 'day' | 'night' | 'green' | 'room';
export const MUSIC_PLACES: [MusicPlace, string, string][] = [['day', '농장 · 낮', 'grass'], ['night', '농장 · 밤', 'meadow'], ['green', '온실', 'grass'], ['room', '집 안', 'menu']];
export const hasGramophone = (h: HomeSave) => (h.decor[GRAMOPHONE] ?? 0) > 0 || bagCount(h, `decor:${GRAMOPHONE}`) > 0;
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
  /** 땅 타입의 흙 고르기: this watering also lasts through the next stage */
  ww?: 1;
  n?: number; // times picked (regrowing crops)
  /** The plot's last event (planted / watered / picked / pulled out; ms, only ever grows). Growth bookkeeping (g, u)
   * is not an event: cloud saves keep, plot by plot, the copy with the later event (game/homeSync.ts). */
  e?: number;
  s?: number; // when this crop was planted (its event time): with `n` it names one ripe crop
  k?: PickRec; // the last pick on this plot (kept through replanting), so a crop picked on two devices counts once
}
/** One pick: which crop (planted at `s`, picked `n` times before) and what it gave. */
export interface PickRec { s: number; n: number; g: CropId; q: number; x: number; /** its grade (none = ordinary) */ st?: 1 | 2 }
/** `f`: turned left-right (「좌우 반전」). */
/** `k`: whose memorial frame (farmLife.ts keeps). */
export interface Placed { id: string; map: string; x: number; y: number; f?: boolean; k?: string }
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
  /** 온실 built (the first field is always in season) */
  green?: 1;
  /** 양봉통 bought (HIVES) and the last local day their honey was taken */
  hives?: number;
  hiveDay?: number;
  /** 마우스 꾸미기: arrangements kept, by `<map>:<slot>` (LAYOUTS a place) */
  layouts?: Record<string, Layout>;
  /** 숙성통 (2026-12): casks bought (CASKS) and what each holds (by index; null = empty) */
  casks?: number;
  aging?: (Aging | null)[];
  /** where each farm building stands (game/homeLots.ts; missing = its first place) */
  lots?: Partial<Record<string, [number, number]>>;
  /** 창고 level (STORES, 0 = the basket alone): how many goods the basket holds */
  store?: number;
  /** 출하 도감: how many of each good were ever shipped */
  shipped?: Partial<Record<GoodId, number>>;
  /** plot id (plotAt) -> its plot; only tiles ever tilled (HOME_V 4; before: an array of the old fixed plots) */
  field: Record<number, Plot>;
  can: number; // watering can tier
  sprinklers: number[]; // plot ids holding a 연꽃몬 스프링클러
  /** 가방 (Stardew Valley style): BAG_SIZES[bagLv] slots, the first HOTBAR are the hotbar; tools, seeds, fertilizer,
   *  sprinklers, furniture and picked goods. What is not in the bag is in the shed (seeds / goods / fert / decor / sprSpare). */
  bag?: (BagSlot | null)[];
  bagLv?: number;
  /** the hotbar slot in hand */
  sel?: number;
  /** water left in the can (CANS cap; refilled at the farm pond) */
  water?: number;
  /** 넓게 쓰기: the hoe / can work their tier's whole line (off = one tile) */
  wide?: boolean;
  /** when the field became tiles (HOME_V 4): friends' help sent before it names old plot indices */
  tileAt?: number;
  seeds: Partial<Record<CropId, number>>;
  goods: Partial<Record<GoodId, number>>;
  /** 대장간 제작품 in the shed (owner's call, 2026-12: made pieces are items): 'forge:<recipe>:<grade>' key -> count */
  forged?: Record<string, number>;
  decor: Partial<Record<string, number>>; // bought (placed ones included)
  placed: Placed[];
  /** 바닥 · 벽지 (개선안 19): the ones bought ('floor:<id>' / 'wall:<id>') and the chosen ones (data/homeskins.json). */
  skins?: string[];
  skin?: { floor?: string; wall?: string };
  /** 축음기 (owner's pick 12): the track of each place ('' / missing = the usual one, '*fav' = one of the favourites) */
  music?: Partial<Record<MusicPlace, string>>;
  /** 수족관 연못: fish kinds from the 낚시 도감 let into the farm pond (POND_MAX; drawn swimming there) */
  pond?: string[];
  /** 밭 서리꾼 (game/thief.ts): this morning's check and what came */
  thief?: import('./thief').ThiefSave;
  /** 농장 일지 / 서리꾼 수첩 (game/farmLog.ts) and when the log was last read */
  log?: FarmLog[];
  logSeen?: number;
  thiefDex?: Record<string, ThiefNote>;
  /** 에스퍼 자동 수확: off, kinds left alone, replant the same seed from the shed */
  auto?: { off?: 1; skip?: CropId[]; replant?: 1 };
  /** a Drizzle Pokemon lives here (petRain) */
  rainPet?: 1;
  /** the day the farm Pokemon's daily doings were settled (petDaily) */
  petDone?: number;
  /** 농장 포켓몬의 생활 (game/farmLife.ts): today's bowl, bonds by pair, the day's wishes, wishes granted per Pokemon, memorial frames earned */
  bowl?: { d: number; g: CropId };
  bonds?: Record<string, number>;
  asks?: AsksSave;
  askDone?: Record<string, number>;
  keeps?: Keepsake[];
  /** when the casks were last cooled by Ice Pokemon */
  coolAt?: number;
  /** 풍차 (owner's pick 5): built */
  mill?: 1;
  /** 축사 (game/barn.ts): its level, who lives there, fodder left, settled up to which day, produce waiting, portions eaten a day,
   *  the last gathering of each (the merge) */
  barn?: number; barnMons?: string[]; fodder?: number; barnDay?: number; barnOut?: Record<string, BarnOut>; fed?: Record<number, number>; barnTook?: Record<string, { d: number; g: AnimalGood; n: number }>;
  /** 버섯 재배장 (game/mushroom.ts): its level, the room's humidity settled up to `at`, the logs, who looks after them, logs used up */
  mush?: number; hum?: { w: number; at: number }; logs?: (ShroomLog | null)[]; mushMons?: string[]; logDone?: { id: string; g: GoodId; n: number }[];
  /** 자동 설비 (game/autoFarm.ts) */
  line?: LineSave;
  pets: string[]; // box Pokemon uids living here (max 6)
  petDay: Record<string, number>; // a pet's last day talked to (its gift and friendship once a day)
  petGot?: Record<string, GoodId>; // the gift each pet gave on its petDay (a cloud merge gives back one of a gift taken on both devices)
  petTick?: number; // the last time Water-type pets watered
  xp: number;
  ship: { day: number; tp: number }; // TP paid by shipping today (the cap)
  visit: VisitRule;
  seed?: CropId; // the seed in hand (before the bag)
  helpSeen?: number; // the newest friend help applied (server id)
  machines?: Batch[]; // the 가공기 batches running or done (not yet taken)
  redo?: Redo[]; // what the batches taken last were (oldest first): 「다시 돌리기」 starts them again
  made?: string[]; // keys of batches already taken (the newest MADE_KEPT): a batch is taken once on any device
  sprSpare?: number; // sprinklers owned but not on the field (a merge moved one off a planted plot); placed again for free
  /** 낫: flower cells cut (bloomLand) and weeds cut (tile -> the weed cycle it was cut in) */
  mown?: number[];
  weeds?: Record<string, number>;
}
/** One cask's contents: `n` of good `g` put in at `at` (ms); its id goes into `made` when taken (taken once on any device). */
export interface Aging { g: GoodId; n: number; at: number; id: string }
/** One batch in the 가공기: its product, when it is done and its id (older saves: none, see batchKey). */
/** n: how many it makes (넉넉한 가공 rolls 2 when the batch starts). */
/** g / f: what went in and whether coal was burnt (한 번에 다시 돌리기: game/rerun.ts). */
export interface Batch { p: ProductId; end: number; id?: string; n?: number; g?: GoodId; f?: 1 }
/** A finished batch's setup, waiting to be started again (game/rerun.ts). */
export interface Redo { p: ProductId; g: GoodId; f?: 1 }
export const REDO_KEPT = 6;
export const batchKey = (b: Batch) => b.id ?? `${b.p}:${b.end}`;
export const MADE_KEPT = 40;
export function newHome(): HomeSave {
  return { v: HOME_V, level: 0, land: 0, hoe: 0, field: {}, can: 0, sprinklers: [], seeds: {}, goods: {}, decor: {}, placed: [], pets: [], petDay: {}, xp: 0, ship: { day: 0, tp: 0 }, visit: 'look',
    bag: [{ id: 'seed:leek', n: 6 }, { id: 'seed:mushroom', n: 6 }], water: CANS[0]!.cap };
}

// --- 가방 · 핫바 (Stardew Valley style, owner's call 2026-12) ---
/** An item: `tool:hoe|can|pickaxe`, `seed:<crop>`, `good:<good>` (`good:<good>+1` / `+2` = its 은별 / 금별 ones), `fert:<kind>`,
 *  `spr` (연꽃몬 스프링클러), `decor:<furniture>` or `forge:<recipe>:<grade>` (대장간 제작품; names / icons from game/forge.ts
 *  through FORGED, so this file never imports the recipes). */
export type ItemId = string;
export interface BagSlot { id: ItemId; n: number }
export const HOTBAR = 12, BAG_SIZES = [24, 36], BAG_PRICE = 30000, STACK = 999;
export const BAG_TOOLS = ['hoe', 'can', 'pickaxe', 'sickle'] as const;
export type BagTool = typeof BAG_TOOLS[number];
export type ItemKind = 'tool' | 'seed' | 'good' | 'fert' | 'spr' | 'decor' | 'forge';
/** Filled in by game/forge.ts: a made piece's name and picture ('<recipe>:<grade>' key). */
export const FORGED: { name: (key: string) => string; icon: (key: string) => string } = { name: () => '제작품', icon: () => '' };
export const isForged = (id: ItemId) => id.startsWith('forge:');
export type Star = 0 | 1 | 2 | 3;
export const goodId = (g: GoodId, star: Star | number = 0): ItemId => `good:${g}${star ? `+${star}` : ''}`;
export const STARS: Star[] = NEW_FARM ? [0, 1, 2, 3] : [0, 1, 2];
/** A good's name with its grade: 「금별 토마토」. */
export const gradedName = (g: GoodId, star: number) => (star ? `${STAR_NAME[star]} ` : '') + GOOD_NAME[g];
export function itemKind(id: ItemId): { kind: ItemKind; key: string; star?: Star } | null {
  if (id === 'spr') return { kind: 'spr', key: '' };
  const k = id.indexOf(':'), kind = id.slice(0, k) as ItemKind, key = id.slice(k + 1);
  if (kind === 'tool') return (BAG_TOOLS as readonly string[]).includes(key) ? { kind, key } : null;
  if (kind === 'seed') return key in CROPS ? { kind, key } : null;
  if (kind === 'good') { const m = /^(\w+?)(?:\+([123]))?$/.exec(key); return m && m[1]! in GOOD_NAME && (NEW_FARM || m[2] !== '3') ? { kind, key: m[1]!, star: Number(m[2] ?? 0) as Star } : null; }
  if (kind === 'fert') return key in FERTS ? { kind, key } : null;
  if (kind === 'decor') return key in DECOR ? { kind, key } : null;
  if (kind === 'forge') return /^[a-z0-9_]+:[0-3]$/.test(key) ? { kind, key } : null;
  return null;
}
const TOOL_NAME: Record<BagTool, string> = { hoe: '괭이', can: '물뿌리개', pickaxe: '곡괭이', sickle: '낫' };
export function itemName(id: ItemId, h?: HomeSave): string {
  const it = itemKind(id);
  if (!it) return '?';
  switch (it.kind) {
    case 'tool': return it.key === 'hoe' && h ? HOES[h.hoe ?? 0]!.name : it.key === 'can' && h ? CANS[h.can]!.name : TOOL_NAME[it.key as BagTool];
    case 'seed': return `${CROPS[it.key as CropId].name} ${CROPS[it.key as CropId].berry ? '열매(심기)' : '씨앗'}`;
    case 'good': return gradedName(it.key as GoodId, it.star ?? 0);
    case 'fert': return FERTS[it.key as FertId].name;
    case 'spr': return '연꽃몬 스프링클러';
    case 'decor': return DECOR[it.key]!.name;
    case 'forge': return FORGED.name(it.key);
  }
}
/** The bag (its slots made BAG_SIZES[bagLv] long). */
export function bagOf(h: HomeSave): (BagSlot | null)[] {
  const n = BAG_SIZES[Math.min(BAG_SIZES.length - 1, Math.max(0, h.bagLv ?? 0))]!;
  const b = (h.bag ??= []);
  for (let k = 0; k < b.length; k++) { const x = b[k]; if (x && (!itemKind(x.id) || !(x.n > 0))) b[k] = null; else if (x) x.n = Math.min(STACK, Math.floor(x.n)); }
  while (b.length < n) b.push(null);
  return b;
}
export const bagCount = (h: HomeSave, id: ItemId) => farmFor(h) ? 0 : bagOf(h).reduce((a, x) => a + (x?.id === id ? x.n : 0), 0);
/** How many of `id` still fit in the bag. */
export function bagRoom(h: HomeSave, id: ItemId): number {
  const cap = id.startsWith('tool:') ? 1 : STACK;
  return bagOf(h).reduce((a, x) => a + (!x ? cap : x.id === id ? Math.max(0, cap - x.n) : 0), 0);
}
/** Put up to n of `id` in the bag (its stacks first, then the first empty slot); returns how many went in. */
export function bagAdd(h: HomeSave, id: ItemId, n: number): number {
  if (farmFor(h)) return 0;   // the new farm has no bag: everything goes to its stores
  const b = bagOf(h), cap = id.startsWith('tool:') ? 1 : STACK;
  let left = Math.max(0, Math.floor(n));
  for (const x of b) if (left && x?.id === id && x.n < cap) { const k = Math.min(left, cap - x.n); x.n += k; left -= k; }
  for (let i = 0; i < b.length && left; i++) if (!b[i]) { const k = Math.min(left, cap); b[i] = { id, n: k }; left -= k; }
  return n - left;
}
/** Take up to n of `id` out of the bag (the slot `prefer` first); returns how many came out. */
export function bagTake(h: HomeSave, id: ItemId, n: number, prefer = -1): number {
  if (farmFor(h)) return 0;
  const b = bagOf(h), order = [...(prefer >= 0 ? [prefer] : []), ...b.keys()];
  let left = n;
  for (const k of order) {
    const x = b[k];
    if (!left || x?.id !== id) continue;
    const t = Math.min(left, x.n);
    x.n -= t; left -= t;
    if (!x.n) b[k] = null;
  }
  return n - left;
}
/** Swap two bag slots (stacks of one item join instead). */
export function bagMove(h: HomeSave, from: number, to: number) {
  const b = bagOf(h);
  if (from === to || !b[from] || to < 0 || to >= b.length) return;
  const a = b[from]!, t = b[to];
  if (t && t.id === a.id && !a.id.startsWith('tool:')) { const k = Math.min(a.n, STACK - t.n); t.n += k; a.n -= k; if (!a.n) b[from] = null; return; }
  b[to] = a; b[from] = t ?? null;
}
const KIND_ORDER: ItemKind[] = ['tool', 'seed', 'fert', 'spr', 'good', 'decor', 'forge'];
/** 가방 정리: stacks of one item join, then the slots below the hotbar are sorted by kind and name (the hotbar stays as it is). */
export function bagSort(h: HomeSave) {
  const b = bagOf(h);
  const rest = b.slice(HOTBAR).filter((x): x is BagSlot => !!x);
  // join this item's stacks below the hotbar into the hotbar's own partial stacks first
  for (const x of rest) for (let k = 0; k < HOTBAR && x.n; k++) {
    const t = b[k];
    if (t && t.id === x.id && !x.id.startsWith('tool:') && t.n < STACK) { const m = Math.min(x.n, STACK - t.n); t.n += m; x.n -= m; }
  }
  const tally = new Map<ItemId, number>();
  for (const x of rest) if (x.n) tally.set(x.id, (tally.get(x.id) ?? 0) + x.n);
  const key = (id: ItemId) => { const it = itemKind(id); return [KIND_ORDER.indexOf(it?.kind ?? 'forge'), it?.kind === 'good' ? `${GOOD_NAME[it.key as GoodId]} ${it.star ?? 0}` : itemName(id, h)] as const; };
  const ids = [...tally.keys()].sort((a, c) => { const [ka, na] = key(a), [kc, nc] = key(c); return ka - kc || na.localeCompare(nc, 'ko'); });
  const out: BagSlot[] = [];
  for (const id of ids) { let n = tally.get(id)!; const cap = id.startsWith('tool:') ? 1 : STACK; while (n > 0) { const k = Math.min(n, cap); out.push({ id, n: k }); n -= k; } }
  for (let k = HOTBAR; k < b.length; k++) b[k] = out[k - HOTBAR] ?? null;
}
/** 창고로 모두 보내기: every slot below the hotbar except tools goes to the shed (goods while the basket has room). Returns how many moved. */
export function bagStoreAll(h: HomeSave): number {
  const b = bagOf(h);
  let n = 0;
  for (let k = HOTBAR; k < b.length; k++) n += toShed(h, k);
  return n;
}
/** The bag's goods below the hotbar, by item (each grade its own). */
export function bagGoods(h: HomeSave): Record<ItemId, number> {
  const out: Record<ItemId, number> = {};
  bagOf(h).forEach((x, k) => { if (x && k >= HOTBAR && x.id.startsWith('good:')) out[x.id] = (out[x.id] ?? 0) + x.n; });
  return out;
}
/** The shed's count of an item (what is not in the bag). */
export function shedCount(h: HomeSave, id: ItemId): number {
  const it = itemKind(id), f = farmFor(h);
  if (!it) return 0;
  if (f && it.kind === 'good') return countKey(f.farm, lotKey(it.key as GoodId, it.star ?? 0));
  if (f && it.kind === 'seed') return f.seeds[it.key as CropId] ?? 0;
  if (f && it.kind === 'fert') return f.fert[it.key as FertId] ?? 0;
  switch (it.kind) {
    case 'seed': return h.seeds[it.key as CropId] ?? 0;
    case 'good': { const st = starsOf(h, it.key as GoodId); return it.star ? st[it.star - 1]! : (h.goods[it.key as GoodId] ?? 0) - st[0] - st[1]; }
    case 'fert': return h.fert?.[it.key as FertId] ?? 0;
    case 'spr': return h.sprSpare ?? 0;
    case 'decor': return decorFree(h, it.key);
    case 'forge': return h.forged?.[it.key] ?? 0;
    default: return 0;
  }
}
function shedAdd(h: HomeSave, id: ItemId, n: number) {
  const it = itemKind(id)!, f = farmFor(h);
  if (f && (it.kind === 'good' || it.kind === 'seed' || it.kind === 'fert')) {
    if (n > 0) comeIn(f, id, n);
    else if (it.kind === 'good') takeLots(f.farm, lotKey(it.key as GoodId, it.star ?? 0), -n);
    else { const o = (it.kind === 'seed' ? f.seeds : f.fert) as Record<string, number>, v = (o[it.key] ?? 0) + n; if (v > 0) o[it.key] = v; else delete o[it.key]; }
    return;
  }
  const add = <K extends string>(o: Partial<Record<K, number>>, k: K) => { const v = (o[k] ?? 0) + n; if (v > 0) o[k] = v; else delete o[k]; };
  switch (it.kind) {
    case 'seed': add(h.seeds, it.key as CropId); break;
    case 'good': {
      const g = it.key as GoodId;
      if (it.star) {
        const st = [...starsOf(h, g)] as [number, number];
        st[it.star - 1] = Math.max(0, st[it.star - 1]! + n);
        if (st[0] || st[1]) (h.stars ??= {})[g] = st; else if (h.stars) delete h.stars[g];
      }
      add(h.goods, g); break;
    }
    case 'fert': add((h.fert ??= {}), it.key as FertId); break;
    case 'spr': h.sprSpare = (h.sprSpare ?? 0) + n; if (!h.sprSpare) delete h.sprSpare; break;
    case 'decor': add(h.decor, it.key); break;
    case 'forge': add((h.forged ??= {}), it.key); break;
  }
}
/** Everything of `id` held: the bag and the shed. */
export const heldItem = (h: HomeSave, id: ItemId) => bagCount(h, id) + shedCount(h, id);
/** Take n of `id` from the shed first, then the bag; returns how many came out. */
export function spendItem(h: HomeSave, id: ItemId, n: number): number {
  const s = Math.min(n, shedCount(h, id));
  if (s > 0) shedAdd(h, id, -s);
  return s + bagTake(h, id, n - s);
}
/** Bag slot -> the shed (tools stay in the bag; goods only while the shed has room). Returns how many moved. */
export function toShed(h: HomeSave, slot: number, n = Infinity): number {
  const b = bagOf(h), x = b[slot];
  if (!x || x.id.startsWith('tool:')) return 0;
  let k = Math.min(n, x.n);
  if (x.id.startsWith('good:')) k = Math.min(k, Math.max(0, basketCap(h) - basketCount(h)));
  if (k <= 0) return 0;
  x.n -= k;
  if (!x.n) b[slot] = null;
  shedAdd(h, x.id, k);
  return k;
}
/** The shed -> the bag (ordinary goods only). Returns how many moved. */
export function fromShed(h: HomeSave, id: ItemId, n = Infinity): number {
  const k = Math.min(n, shedCount(h, id), bagRoom(h, id));
  if (k <= 0) return 0;
  shedAdd(h, id, -k);
  bagAdd(h, id, k);
  return k;
}
/** Things bought / given: into the bag while it has room, the rest into the shed. Returns how many went in the bag. */
export function giveItem(h: HomeSave, id: ItemId, n: number): number {
  const k = bagAdd(h, id, n);
  if (n - k > 0) shedAdd(h, id, n - k);
  return k;
}
/** Every tool the player owns (bazaar flags) is in the bag; with no free slot, the last stack makes room (to the shed). */
export function ensureTools(h: HomeSave, owned: BagTool[]): string[] {
  const moved: string[] = [], b = bagOf(h);
  for (const t of BAG_TOOLS) {
    const id = `tool:${t}`;
    if (!owned.includes(t)) { for (let k = 0; k < b.length; k++) if (b[k]?.id === id) b[k] = null; continue; }
    const have = b.filter(x => x?.id === id).length;
    for (let k = b.length - 1, extra = have - 1; k >= 0 && extra > 0; k--) if (b[k]?.id === id) { b[k] = null; extra--; }
    if (have) continue;
    if (!b.includes(null)) {
      const k = b.map((x, i) => [x, i] as const).reverse().find(([x]) => x && !x.id.startsWith('tool:'))?.[1];
      if (k === undefined) continue;
      const x = b[k]!;
      shedAdd(h, x.id, x.n);
      moved.push(itemName(x.id));
      b[k] = null;
    }
    bagAdd(h, id, 1);
  }
  return moved;
}
export function buyBag(meta: Meta): Buy {
  const h = homeOf(meta);
  if ((h.bagLv ?? 0) >= BAG_SIZES.length - 1) return { ok: false, why: '더 늘릴 수 없어요.' };
  const r = pay(meta, BAG_PRICE);
  if (r.ok) { h.bagLv = (h.bagLv ?? 0) + 1; bagOf(h); }
  return r;
}
/** Water in the can (full when unknown). */
/** The can's size (넉넉함 각인 = x1.5) and the water in it. */
export const canCap = (h: HomeSave, meta?: Meta) => Math.round(CANS[h.can]!.cap * (canEngrave(meta) === 'c_big' ? 1.5 : 1));
export const waterOf = (h: HomeSave, meta?: Meta) => Math.min(canCap(h, meta), h.water ?? canCap(h, meta));
export const homeOf = (meta: Meta): HomeSave => {
  const h = (meta.home ??= newHome());
  if (NEW_FARM) pair(h, farmOf(meta));
  normalizeHome(h);
  return h;
};
/** The maps the house of `level` reaches (the farm, the greenhouse, the room of that level, upstairs). */
export function homeMapsAt(level: number): Set<string> {
  return new Set([FARM, GREEN, HOUSE_MAP[level] ?? HOUSE_MAP[0]!, ...(level >= 2 ? ['asdal/home_2f'] : [])]);
}
/** Untilled entries (pulled back to grass) are kept this long as merge history, then dropped. */
const GRASS_KEPT = 14 * 86400_000;
/** Keeps a home consistent (idempotent, cheap; also after a cloud merge): the field as tiles, sprinklers only on free
 * tiles (others become spare ones), furniture only on maps the house reaches and on cells its room still lets it stand
 * on (others go back unplaced: an upgrade changes the room, a redraw may shut a cell: `roomHolds`), the bag its size.
 * Returns how many placed pieces went back. */
export function normalizeHome(h: HomeSave, now = Date.now()): number {
  if (Array.isArray(h.field)) upgradeField(h);
  for (const i of Object.keys(h.field)) {
    const id = Number(i), p = h.field[id]!;
    if (!validId(id) || !p || typeof p !== 'object') { delete h.field[id]; continue; }
    if (!p.t && !p.c && (p.e ?? 0) < now - GRASS_KEPT) delete h.field[id];
  }
  bagOf(h);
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
  const maps = homeMapsAt(h.level), stays = (p: Placed) => maps.has(p.map) && roomHolds(p);
  if (h.placed.some(p => !stays(p))) {
    const n = h.placed.length;
    h.placed = h.placed.filter(stays);
    return n - h.placed.length;
  }
  return 0;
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

// --- growth ---
const HOUR = 3600_000;
export const totalMs = (c: CropId) => CROPS[c].hours * HOUR;
/** What the farm Pokemon do to the field (farmTeam, game/farmPets.ts) and the farmer's skills: `grow` (비옥한 손 ranks),
 *  `perPet` (plots each Water pet waters an hour, 포켓몬 친구). */
export interface Helpers {
  water: number; grass: number; grow?: number; perPet?: number;
  /** close Water friends (JOB.waterFriend plots more an hour), 일찍기상 ones (EARLY_PLOTS at 5 o'clock) */
  friends?: number; early?: number;
  ground?: number; ghost?: number; weeds?: number; pick?: number;
  /** 가뭄 / 포자 */
  sun?: number; spore?: number;
  team?: FarmTeam; sk?: Ranks;
}
export const EARLY_PLOTS = 4;
export function helpersOf(meta: Meta, now = Date.now()): Helpers {
  homeOf(meta);
  const sk = farmSkills(meta), t = farmTeam(meta, now);
  return {
    water: jobN(t, 'Water'), grass: jobN(t, 'Grass'), grow: sk.grow ?? 0, perPet: JOB.water + (sk.pets ?? 0), friends: t.friends, early: t.ab.earlybird?.length ?? 0,
    ground: jobN(t, 'Ground'), ghost: jobN(t, 'Ghost'), weeds: jobN(t, 'Fighting'), pick: jobN(t, 'Psychic'), sun: hasAb(t, 'drought') ? 1 : 0, spore: hasAb(t, 'effectspore') ? 1 : 0, team: t, sk,
  };
}
const MUSHROOMS = new Set<CropId>(['mushroom', 'bigmushroom', 'balm']);
/** Ghost types' night: 20 o'clock to 5 in the morning. */
const nightAt = (t: number) => { const x = new Date(t).getHours(); return x >= 20 || x < 5; };
/** The next moment the night begins or ends (or the day ends). */
const nightEdge = (t: number) => { const d = new Date(t), x = d.getHours(); d.setHours(x < 5 ? 5 : x < 20 ? 20 : 24, 0, 0, 0); return d.getTime(); };
/** Growth speed: Grass-type pets +10% each, 비옥한 손 +5% a rank, Ghost types at night, 가뭄 / 포자, in season x SEASON_SPEED (by the season at `t`). */
const speedOf = (hp: Helpers | undefined, c: CropId, t: number, green = false) => {
  const season = green || inSeason(c, seasonAt(t));
  return (1 + JOB.grass * (hp?.grass ?? 0) + 0.05 * (hp?.grow ?? 0) + (hp?.ghost && nightAt(t) ? JOB.ghost * hp.ghost : 0) + (hp?.sun && !season ? 0.15 : 0) + (hp?.spore && MUSHROOMS.has(c) ? 0.15 : 0)) * (season ? SEASON_SPEED : 1);
};
/** 온실: its own field (inside the greenhouse) is always in season. */
export const inGreen = (h: HomeSave, i: number) => !!h.green && greenPlot(i);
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
    const end = Math.min(now, Math.max(u + 1, hp?.ghost ? nightEdge(u) : dayEnd(u))), sp = speedOf(hp, p.c, u, inGreen(h, i));
    if (spr || (farmRain(h, u) && !greenPlot(i))) { g = Math.min(total, g + (end - u) * sp); p.w = undefined; u = end; continue; }
    // Watered: grows until the end of the stage it was watered in.
    while (p.w && p.w > u && g < total && u < end) {
      const se = stageEnd(p.c, g);
      const until = Math.min(end, p.w, u + (se - g) / sp);
      g = Math.min(total, g + (until - u) * sp);
      u = until;
      if (g >= se - 1) {   // the soil dries at the end of the stage (unless Ground types worked it: one more stage)
        g = se; p.w = undefined;
        if (p.ww) { delete p.ww; if (g < total) p.w = u + (stageEnd(p.c, g) - g) + 1; }
      }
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
  const p = h.field[i];
  if (!p?.c) return p?.t ? 'empty' : 'untilled';
  if ((p.g ?? 0) >= totalMs(p.c)) return 'ripe';
  if (sprinkled(h, i) || (p.w && p.w > now) || (farmRain(h, now) && !greenPlot(i))) return 'growing';
  return 'thirsty';
}
/** The sprite for a plot (public/town/chars). */
export function plotGfx(h: HomeSave, i: number, now: number): string {
  const st = plotState(h, i, now), p = h.field[i] ?? {};
  if (st === 'locked' || st === 'untilled') return 'none';
  if (st === 'sprinkler') return 'lotad_doll';
  if (!p.c) return 'none';   // bare tilled soil: the soil layer alone (plotSoil)
  if (st === 'ripe') return CROPS[p.c].berry ? `berry_${CROPS[p.c].tree}` : `crop_${p.c}`;
  const f = (p.g ?? 0) / totalMs(p.c);
  const tree = CROPS[p.c].tree;
  // Berry trees grow like Emerald's; every other crop has its own young / grown plant (tools/crops_pl.py).
  if (CROPS[p.c].berry) return f < 1 / 3 ? 'berry_sprout' : f < 2 / 3 ? `berry_${tree}_bare` : `berry_${tree}_bloom`;
  return f < 1 / 3 ? `crop_${p.c}_young` : `crop_${p.c}_grown`;
}
/** The soil under a plot: wet while it is watered (rain, a sprinkler, the can, the greenhouse), else dry; none untilled. */
export function plotSoil(h: HomeSave, i: number, now: number): 'dry' | 'wet' | undefined {
  const st = plotState(h, i, now);
  if (st === 'locked' || st === 'untilled' || st === 'sprinkler') return st === 'sprinkler' ? 'wet' : undefined;
  if (st === 'growing') return 'wet';
  const p = h.field[i];
  return (p?.w && p.w > now) || (farmRain(h, now) && !greenPlot(i)) || sprinkled(h, i) ? 'wet' : 'dry';
}
/** The note shown when the mouse is over a plot (Town hoverTip): the crop, a rough stage (or, with 작물 감정 `exact`, the
 *  percentage and the time left), water and season. Null for a tile with nothing to say. */
export function plotTip(h: HomeSave, i: number, now: number, hp: Helpers | undefined, exact: boolean): string | null {
  const st = plotState(h, i, now);
  if (st === 'locked' || st === 'untilled') return null;
  if (st === 'sprinkler') return '연꽃몬 스프링클러\n주변 8칸에 물을 준다.';
  const p = h.field[i]!;
  const wet = plotSoil(h, i, now) === 'wet';
  if (!p.c) return `갈아 둔 밭 · ${wet ? '촉촉함' : '마름'}`;
  const d = CROPS[p.c], green = greenPlot(i), f = Math.min(1, (p.g ?? 0) / totalMs(p.c));
  const lines = [d.name];
  if (st === 'ripe') lines.push('수확할 수 있다!');
  else if (exact) lines.push(`${Math.floor(f * 100)}% 자람 · 수확까지 ${timeText(timeLeft(p, hp, now, green))}`);
  else lines.push(f < 1 / 3 ? '이제 막 싹이 텄다' : f < 2 / 3 ? '쑥쑥 자라는 중' : '거의 다 자랐다');
  if (st !== 'ripe') lines.push(st === 'thirsty' ? '💧 목말라요 (물을 주면 자라요)' : '촉촉해요');
  if (!green && inSeason(p.c, seasonAt(now))) lines.push('제철 · 빨리 자라요');
  return lines.join('\n');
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
  p.w = now + (stageEnd(p.c!, p.g ?? 0) - (p.g ?? 0)) + 1;   // at speed 1, the slowest: the stage's end dries it anyway (settle)
  const e = mark(p, now);
  if (hp?.ground && dayHash(Math.imul(i + 1, 7919) ^ Math.floor(e / 1000)) < JOB.soil * hp.ground) p.ww = 1; else delete p.ww;
  return true;
}
/** Plant a seed from the bag (씨앗 아끼기: 15% a rank to keep it); the soil's fertilizer (`fertilize`) goes with it. */
export function plant(h: HomeSave, i: number, c: CropId, now: number, sk: Ranks = {}, r: () => number = Math.random, slot = -1): boolean {
  if (plotState(h, i, now) !== 'empty' || bagCount(h, `seed:${c}`) <= 0) return false;
  if (!(r() < 0.15 * (sk.seedsave ?? 0))) bagTake(h, `seed:${c}`, 1, slot);
  const was = h.field[i]!, f = was.f, p: Plot = { t: 1, c, g: 0, u: now, ...(f ? { f } : {}), ...(was.e !== undefined ? { e: was.e } : {}), ...(was.k ? { k: was.k } : {}) };
  p.s = mark(p, now);
  h.field[i] = p;
  return true;
}
/** Pick a ripe crop: goods into the basket, xp; regrowing crops start again from their last stage. */
/** The chance of a silver / gold star for a pick (farm level, 좋은 흙, the plot's fertilizer). */
/** Crops the Dragon types' aura works on (농장 포켓몬 일손): dear or slow ones. */
export const rareCrop = (c: CropId) => CROPS[c].seed >= 240 || CROPS[c].hours >= 20;
export function starOdds(lv: number, sk: Ranks = {}, f?: FertId, c?: CropId): [number, number] {
  const fe = f ? FERTS[f] : null;
  const rich = sk._rich ? 1 : 0;   // 풍요 각인
  const fairy = sk._fairy ?? 0, dragon = c && rareCrop(c) ? sk._dragon ?? 0 : 0, snow = c && sk._snow && CROPS[c].seasons.includes('winter') ? 1 : 0;   // 농장 포켓몬
  return [Math.min(0.7, 0.08 + 0.01 * (lv - 1) + 0.08 * (sk.quality ?? 0) + (fe?.silver ?? 0) + 0.06 * rich + JOB.fairySilver * fairy + 0.05 * snow),
    Math.min(0.5, 0.01 + 0.005 * (lv - 1) + 0.04 * (sk.quality ?? 0) + (fe?.gold ?? 0) + 0.03 * rich + JOB.fairyGold * fairy + JOB.dragonGold * dragon + 0.03 * snow)];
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
/** 자동 수확 (Psychic farm Pokemon) teaches the farmer only this much of the experience. */
export const AUTO_XP = 0.5;
export function harvest(h: HomeSave, i: number, now: number, r: () => number = Math.random, sk: Ranks = {}, shed = false): { good: CropId; n: number; levelUp: boolean; season: boolean; star: number; mutant?: BerryId } | null {
  if (plotState(h, i, now) !== 'ripe') return null;
  const p = h.field[i]!, d = CROPS[p.c!];
  if (!shed && bagRoom(h, `good:${d.id}`) <= 0) return null;   // the bag is full: it stays on the plant (Stardew)
  const lv = farmLevel(h.xp);
  let n = d.yield[0] + Math.floor(r() * (d.yield[1] - d.yield[0] + 1));
  if (r() < 0.02 * (Math.min(lv, 10) - 1) + 0.1 * (sk.bounty ?? 0)) n++; // a skilled farmer's extra one (풍작)
  const season = inGreen(h, i) || inSeason(d.id, seasonAt(now));
  if (season && r() < SEASON_EXTRA) n++;
  if (season && sk.season && r() < 0.3) n++;   // 제철 농부
  if (sk.bigfarm && r() < 0.4) n++;   // 대농
  if (sk._star && r() < 0.1) n++;   // 다산 각인
  if (sk._harv && r() < 0.12) n++;   // 농장 포켓몬의 수확 특성
  if (sk._ripen && d.berry && r() < 0.35) n++;   // 숙성 특성
  const mut = mutationAt(h, i), mutant = mut && r() < MUTATE_CHANCE + JOB.bugMutate * (sk._bug ?? 0) ? mut : undefined;
  const [ps, pg] = starOdds(lv, sk, p.f, d.id), q = r(), star = q < pg ? 2 : q < pg + ps ? 1 : 0;
  // Into the bag, each grade its own stack (what the bag can't take goes to the shed).
  if (shed) shedAdd(h, goodId(d.id, star), n);
  else giveItem(h, goodId(d.id, star), n);
  if (mutant) { if (shed) h.goods[mutant] = (h.goods[mutant] ?? 0) + 1; else giveItem(h, `good:${mutant}`, 1); }
  const xp = Math.round(d.xp * (1 + 0.2 * (sk.farmxp ?? 0)) * (sk._auto ? AUTO_XP : 1));   // 흙의 수련 (자동 수확: half)
  h.xp += xp;
  const k: PickRec = { s: p.s ?? 0, n: p.n ?? 0, g: d.id, q: n, x: xp, ...(star ? { st: star as 1 | 2 } : {}) };
  if (d.regrow) { p.g = totalMs(d.id) - d.regrow * HOUR; p.u = Math.max(p.u ?? now, now); p.w = undefined; p.n = (p.n ?? 0) + 1; p.k = k; mark(p, now); }
  else { const q: Plot = { t: 1, k, ...(p.e !== undefined ? { e: p.e } : {}) }; mark(q, now); h.field[i] = q; }
  return { good: d.id, n, levelUp: farmLevel(h.xp) > lv, season, star, ...(mutant ? { mutant } : {}) };
}
/** 밭 서리꾼 (game/thief.ts): a ripe tile's crop taken in the night, the plot left as a harvest would (no goods, no
 *  experience): a regrowing crop starts regrowing, any other leaves the soil tilled. */
export function stealAt(h: HomeSave, i: number, now: number): boolean {
  if (plotState(h, i, now) !== 'ripe') return false;
  const p = h.field[i]!, d = CROPS[p.c!];
  if (d.regrow) { p.g = totalMs(d.id) - d.regrow * HOUR; p.u = Math.max(p.u ?? now, now); p.w = undefined; p.n = (p.n ?? 0) + 1; mark(p, now); }
  else { const q: Plot = { t: 1, ...(p.e !== undefined ? { e: p.e } : {}) }; mark(q, now); h.field[i] = q; }
  return true;
}
/** Till grass into a plot (the hoe); `blocked` = tiles under buildings, furniture, people (the caller's). */
export function till(h: HomeSave, i: number, now: number, blocked?: Set<number>): boolean {
  if (plotState(h, i, now) !== 'untilled' || blocked?.has(i)) return false;
  const p = (h.field[i] ??= {});
  p.t = 1;
  mark(p, now);
  return true;
}
/** The pickaxe: a tilled plot with nothing on it goes back to grass (its fertilizer lost); a sprinkler comes up into the bag. */
export function untill(h: HomeSave, i: number, now: number): 'grass' | 'spr' | '' {
  const k = h.sprinklers.indexOf(i);
  if (k >= 0) { h.sprinklers.splice(k, 1); giveItem(h, 'spr', 1); return 'spr'; }
  const p = h.field[i];
  if (!p?.t || p.c) return '';
  const q: Plot = { ...(p.e !== undefined ? { e: p.e } : {}), ...(p.k ? { k: p.k } : {}) };
  mark(q, now);
  h.field[i] = q;
  return 'grass';
}
/** Fertilizer from the bag into tilled soil before planting (Stardew style); it goes with the next crop planted there. */
export function fertilize(h: HomeSave, i: number, f: FertId, now: number, slot = -1): boolean {
  const p = h.field[i];
  if (plotState(h, i, now) !== 'empty' || !p || p.f || bagCount(h, `fert:${f}`) <= 0) return false;
  bagTake(h, `fert:${f}`, 1, slot);
  p.f = f;
  mark(p, now);
  return true;
}
/** A sprinkler from the bag onto tile i (open farmland with no crop; tilled or not). Growth so far is settled first. */
export function placeSprinklerAt(meta: Meta, i: number, now = Date.now(), slot = -1): string {
  const h = homeOf(meta);
  if (!['empty', 'untilled'].includes(plotState(h, i, now))) return '빈 땅에만 놓을 수 있어요.';
  if (bagCount(h, 'spr') <= 0) return '스프링클러가 없어요.';
  tick(meta, now);
  bagTake(h, 'spr', 1, slot);
  h.sprinklers.push(i);
  return '';
}
/** Pull a crop out (nothing back; the soil stays tilled). */
export function clearPlot(h: HomeSave, i: number, now = Date.now()) {
  const p = h.field[i] ?? {}, q: Plot = { t: 1, ...(p.f && !p.c ? { f: p.f } : {}), ...(p.e !== undefined ? { e: p.e } : {}), ...(p.k ? { k: p.k } : {}) };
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
/** 석탄 넣기: a batch started with one coal from the smithy's ore runs this much of its time. */
export const COAL_FUEL = 0.6;
export function startBatch(h: HomeSave, id: ProductId, from: GoodId, now: number, sk: Ranks = {}, rnd: () => number = Math.random, fuel = false): string {
  const r = RECIPES[id], ms = batchesOf(h);
  if (!r.from.includes(from)) return '그 작물로는 만들 수 없어요.';
  if (r.mill && !h.mill) return '밀은 풍차에서 빻아야 해요. 먼저 풍차를 지으세요.';
  if (ms.length >= machineSlots(h.level, sk)) return '가공기가 모두 돌아가고 있어요.';
  if (haveGood(h, from) < r.n) return `${iga(`${GOOD_NAME[from]}${r.n > 1 ? ` ${r.n}개` : ''}`)} 필요해요.`;
  takeGood(h, from, r.n);
  let key = now.toString(36) + Math.floor(Math.random() * 46656).toString(36);
  while (ms.some(b => b.id === key) || (h.made ?? []).includes(key)) key += 'x';
  const two = !!sk.double && rnd() < 0.2;
  ms.push({ p: id, end: now + Math.round(r.hours * HOUR * (1 - 0.15 * (sk.quick ?? 0)) * (1 - JOB.fire * (sk._fire ?? 0)) * (fuel ? COAL_FUEL : 1)), id: key, g: from, ...(fuel ? { f: 1 as const } : {}), ...(two ? { n: 2 } : {}) });
  const again = h.redo?.findIndex(x => x.p === id && x.g === from) ?? -1;
  if (again >= 0) h.redo!.splice(again, 1);
  if (h.redo && !h.redo.length) delete h.redo;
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
    if (b.g) h.redo = [...(h.redo ?? []), { p: b.p, g: b.g, ...(b.f ? { f: 1 as const } : {}) }].slice(-REDO_KEPT);
    return false;
  });
  if (made.length > MADE_KEPT) h.made = made.slice(-MADE_KEPT);
  if (!h.made.length) delete h.made;
  return out;
}

/** How far back pets' watering is replayed (older time passes without it). */
const PET_REPLAY = 7 * 86400_000;
/** What a ripe plot is worth to a helper choosing which one first. */
export const cropWorth = (c: CropId) => (PRICE[c] ?? 0) * (CROPS[c].yield[0] + CROPS[c].yield[1]) / 2;
/** Put the same seed back from the shed where a crop was just picked (자동 수확's 다시 심기). */
export function replant(h: HomeSave, i: number, c: CropId, now: number): boolean {
  if (CROPS[c].regrow || !(h.seeds[c]! > 0) || plotState(h, i, now) !== 'empty') return false;
  h.seeds[c] = h.seeds[c]! - 1;
  if (!h.seeds[c]) delete h.seeds[c];
  const was = h.field[i]!, p: Plot = { t: 1, c, g: 0, u: now, ...(was.e !== undefined ? { e: was.e } : {}), ...(was.k ? { k: was.k } : {}) };
  p.s = mark(p, now);
  h.field[i] = p;
  return true;
}
/**
 * The farm Pokemon's work, hour by hour, also while you are away: the time since they last worked is replayed (plots settled
 * to that hour, then worked on), so a crop away from home grows as it would have.
 *  Water: thirsty plots (nearly grown and dear ones first; close friends more; rain days and sprinklers leave nothing to do)
 *  일찍기상: EARLY_PLOTS more at 5 o'clock. Psychic: ripe crops into the shed (dear ones first; `h.auto`; a full shed stops it)
 *  Fighting: weeds (the ones nearest the field first; no experience)
 * Returns how many plots were watered. With `hp.team` what each one did goes into the 농장 일지.
 */
export function petsWater(h: HomeSave, now: number, hp: Helpers): number {
  const pick = hp.pick && !h.auto?.off ? Math.floor(JOB.pick * hp.pick) : 0, weedN = Math.floor(JOB.weeds * (hp.weeds ?? 0));
  const line = lineRuns(h);
  if (!hp.water && !hp.early && !pick && !weedN && !line) { h.petTick = Math.max(h.petTick ?? now, now); return 0; }
  let last = h.petTick ?? now, done = 0;
  if (last > now) return 0;
  if (now - last > PET_REPLAY) last = now - PET_REPLAY;
  const note = (k: FarmLog['k'], ty: 'Water' | 'Psychic' | 'Fighting', turn: number, t: number, n: number, g?: GoodId, early = false) => {
    const list = early ? hp.team?.ab.earlybird : hp.team?.who[ty];
    if (!list?.length || !n) return;
    const w = list[turn % list.length]!;
    addLog(h, { id: `${k}:${dayOf(t)}:${w.uid}${g ? `:${g}` : ''}`, t, k, who: w.name, n, ...(g ? { g } : {}) });
  };
  const skip = new Set(h.auto?.skip ?? []);
  let weeds: number[] = [], weedDay = -1;
  for (let t = last + HOUR; t <= now; t += HOUR) {
    const hour = new Date(t).getHours();
    const base = Math.floor((hp.perPet ?? JOB.water) * hp.water) + JOB.waterFriend * (hp.friends ?? 0), early = hour === 5 ? EARLY_PLOTS * (hp.early ?? 0) : 0;
    const dry: number[] = [], ripe: number[] = [];
    for (const i of plotIds(h)) {
      if (!h.field[i]?.c) continue;
      settle(h, i, t, hp);
      const p = h.field[i]!;
      // Only plots whose state at `t` is known: nothing happened to them after it.
      if ((p.e ?? 0) > t || (p.u ?? 0) > t) continue;
      const st = plotState(h, i, t);
      if (st === 'thirsty') dry.push(i); else if (st === 'ripe' && pick && !skip.has(p.c!)) ripe.push(i);
    }
    const grown = (i: number) => (h.field[i]!.g ?? 0) / totalMs(h.field[i]!.c!), worth = (i: number) => cropWorth(h.field[i]!.c!);
    if (base + early > 0 && dry.length) {
      dry.sort((a, b) => Math.round(grown(b) * 3) - Math.round(grown(a) * 3) || worth(b) - worth(a) || a - b);
      dry.slice(0, base + early).forEach((i, k) => { if (water(h, i, t, hp)) { done++; note('water', 'Water', k, t, 1, undefined, k >= base); } });
    }
    if (ripe.length) {
      ripe.sort((a, b) => worth(b) - worth(a) || a - b);
      for (const [k, i] of ripe.slice(0, pick).entries()) {
        if (basketFull(h)) break;
        const r = harvest(h, i, t, Math.random, { ...hp.sk, _auto: 1 } as Ranks, true);
        if (!r) continue;
        note('pick', 'Psychic', k, t, r.n, r.good);
        if (h.auto?.replant && replant(h, i, r.good, t)) note('plant', 'Psychic', k, t, 1, r.good);
      }
    }
    if (weedN) {
      const d = dayOf(t);
      if (d !== weedDay) { weedDay = d; weeds = nearField(h, weedsOn(h, d)); }
      let n = 0;
      while (n < weedN && weeds.length) if (cutAt(h, weeds.shift()!, d, true)) n++;
      if (n) note('weed', 'Fighting', Math.floor(t / HOUR), t, n);
    }
    if (line) lineHour(h, t, hp);
    h.petTick = t;
  }
  h.petTick ??= now;
  return done;
}
/** Weeds in the order a helper clears them: beside the field first. */
function nearField(h: HomeSave, weeds: number[]): number[] {
  const plots = plotIds(h).filter(i => !greenPlot(i) && h.field[i]?.t).map(plotXY);
  const near = (i: number) => { const a = plotXY(i); let m = 99; for (const b of plots) { const d = Math.abs(a.x - b.x) + Math.abs(a.y - b.y); if (d < m) m = d; } return m; };
  return weeds.map(i => [i, near(i)] as const).sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(x => x[0]);
}
/** Ice types keep the casks cool: what is in them ages JOB.ice faster each (its start moves back). */
function coolCasks(h: HomeSave, now: number, ice: number) {
  const from = h.coolAt ?? now;
  h.coolAt = Math.max(from, now);
  if (!ice || !h.casks || now <= from) return;
  for (const a of h.aging ?? []) if (a) a.at -= Math.round(Math.max(0, now - Math.max(from, a.at)) * JOB.ice * ice);
}
const hashStr = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };
/** What abilities do once a day (FARM_ABILITIES), seeded by the day so two devices agree; noted in the 농장 일지. */
function petDaily(meta: Meta, h: HomeSave, team: FarmTeam, now: number) {
  const d = dayOf(now);
  if (h.petDone === d) return;
  h.petDone = Math.max(h.petDone ?? 0, d);
  const mons = petsOf(meta);
  if (!mons.length) return;
  const rng = new Rng(hashStr(`farmday:${meta.wildSalt ?? 0}:${d}`)), wx = farmWeather(h, now), cold = wx === 'snow' || seasonOfDay(d) === 'winter';
  const love = (uid: string, n: number) => { const m = mons.find(x => x.uid === uid); if (m) m.friendship = Math.min(255, (m.friendship ?? 70) + n); };
  const log = (k: FarmLog['k'], w: { uid: string; name: string }, more: Partial<FarmLog> = {}) => addLog(h, { id: `${k}:${d}:${w.uid}`, t: now, k, who: w.name, ...more });
  for (const w of team.ab.gluttony ?? []) {
    const crops = (Object.keys(h.goods) as GoodId[]).filter(g => g in CROPS && (h.goods[g] ?? 0) > 0).sort();
    if (!crops.length || !rng.chance(0.5)) continue;
    const g = rng.pick(crops);
    takeGood(h, g, 1); love(w.uid, 5); log('eat', w, { g });
  }
  for (const w of team.ab.healer ?? []) if (mons.length > 1) { for (const m of mons) if (m.uid !== w.uid) love(m.uid, 1); log('heal', w); }
  for (const w of team.ab.prankster ?? []) if (rng.chance(0.4)) { const o = mons.filter(m => m.uid !== w.uid); log('prank', w, { v: rng.int(0, PRANKS.length - 1), ...(o.length ? { to: petNameOf(rng.pick(o)) } : {}) }); }
  if (cold && mons.length > 1) { const w = team.ab.flamebody?.[0]; if (w) { for (const m of mons) love(m.uid, 1); log('warm', w); } }
  if (wx === 'rain') for (const w of team.ab.waterabsorb ?? []) { love(w.uid, 2); log('splash', w); }
  lifeDaily(meta, h, mons, now);
}
/** Everything up to now: the farm Pokemon's work (replayed), every plot, honey, casks, finished 가공기 batches into the basket (returned). */
export function tick(meta: Meta, now = Date.now()): Partial<Record<ProductId, number>> {
  if (NEW_FARM) { runFarm(meta, now); return {}; }
  const h = homeOf(meta), hp = helpersOf(meta, now);
  rainPetOf(h, hp.team);
  petsWater(h, now, hp);
  for (const i of plotIds(h)) if (h.field[i]?.c) settle(h, i, now, hp);
  hiveHoney(h, now, farmSkills(meta).hive ?? 0, jobN(hp.team!, 'Bug'));
  coolCasks(h, now, jobN(hp.team!, 'Ice'));
  petDaily(meta, h, hp.team!, now);
  barnDaily(meta, h, now);
  settleMush(h, now, hp.spore);
  const was = (h.machines ?? []).length, got = collectBatches(h, now);
  noteUse(meta, 'batch', was - (h.machines ?? []).length);
  return got;
}
function rainPetOf(h: HomeSave, t: FarmTeam | undefined) { if (t && hasAb(t, 'drizzle')) h.rainPet = 1; else delete h.rainPet; }

/** 알림함 news from the farm (called now and then while you are anywhere in town): a notice once a day when crops are ripe
 *  (with how many), and one for each 가공기 batch that finished. Read off a settled copy: the save's own home is untouched
 *  apart from the notices. Ids are keyed (the day, the batch), so two devices make the same notice once. */
/** Which news the player wants in the 알림함 (game/news.ts NEWS; Settings.notes). */
export type NoteOn = (k: 'ripe' | 'machine' | 'pet') => boolean;
export function homeNews(meta: Meta, now = Date.now(), on: NoteOn = () => true): boolean {
  if (NEW_FARM) return false;   // game/farm/notes.ts farmNews
  if (!meta.home) return false;
  const had = new Set((meta.inbox ?? []).map(i => i.id));
  const copy = JSON.parse(JSON.stringify({ home: meta.home })) as Meta;
  const h = homeOf(copy), hp = helpersOf(meta);
  petsWater(h, now, hp);
  for (const i of plotIds(h)) if (h.field[i]?.c) settle(h, i, now, hp);
  const ripe = plotIds(h).filter(i => plotState(h, i, now) === 'ripe').length;
  if (ripe && on('ripe')) addInbox(meta, 'note', `🌾 마이 하우스 밭에 수확할 작물이 ${ripe}칸 있어요.`, undefined, now, `farm:ripe:${today()}`);
  for (const b of on('machine') && !(lineRuns(h) && h.line!.own?.feeder) ? batchesOf(h) : []) {   // 가공 연결관 takes them itself
    if (b.end > now || (h.made ?? []).includes(batchKey(b))) continue;
    const name = GOOD_NAME[b.p];
    addInbox(meta, 'note', `⚙️ 가공기에서 ${iga(name)} ${b.n ?? 1}개 완성됐어요. 마이 하우스에 가면 창고에 들어가요.`, undefined, b.end, `farm:made:${batchKey(b)}`);
  }
  // House Pokemon with a gift not yet taken today
  if (on('pet')) {
    const d = today(), ready = (meta.storage?.mons ?? []).filter(m => h.pets.includes(m.uid) && h.petDay[m.uid] !== d && petGift(m, () => 0.5)).length;
    if (ready) addInbox(meta, 'note', `🎁 농장 포켓몬 ${ready}마리가 오늘의 선물을 가지고 기다려요.`, undefined, now, `farm:pet:${d}`);
  }
  return (meta.inbox ?? []).some(i => !had.has(i.id));
}

// --- money ---
/** A seed's price (씨앗 도매: 10% off a rank). */
export const seedPrice = (meta: Meta, c: CropId) => NEW_FARM ? seedCost(c, farmRanks(meta)) : Math.round(CROPS[c].seed * (1 - 0.1 * (farmSkills(meta).seeds ?? 0)));
/** What one good ships for (펠리퍼 단골 on crops, 명품 가공 on processed goods, 농장 경영 on all). */
export function shipPrice(meta: Meta, g: GoodId): number {
  const sk = farmSkills(meta);
  return Math.round(PRICE[g] * (1 + ((g in RECIPES) ? 0.1 * (sk.fine ?? 0) : 0.06 * (sk.ship ?? 0)) + 0.05 * (sk.manage ?? 0) + JOB.fly * jobN(farmTeam(meta), 'Flying')));
}
export function buySeeds(meta: Meta, c: CropId, n: number): string {
  if (NEW_FARM) { const r = buySeedNew(meta, c, n); return r.ok ? '' : r.why; }
  const h = homeOf(meta), cost = seedPrice(meta, c) * n;
  if (farmLevel(h.xp) < CROPS[c].level) return `농사 레벨 ${CROPS[c].level}부터 살 수 있어요.`;
  if ((meta.tp ?? 0) < cost) return 'TP가 모자라요.';
  addTp(meta, -cost, 'home');
  giveItem(h, `seed:${c}`, n);
  return '';
}
/** Ship goods for TP (no daily cap since 2026-12, owner's call). Returns [paid, 0]. */
export function ship(meta: Meta, goods: Shipment): [number, number] {
  const h = homeOf(meta);
  return [shipOut(meta, shipPicks(h, goods).map(([g, st, n]) => [g, st, spendItem(h, goodId(g, st), n)])), 0];
}
/** Pay for what was taken out. */
function shipOut(meta: Meta, sent: [GoodId, Star, number][]): number {
  const h = homeOf(meta), by: Partial<Record<GoodId, number>> = {};
  for (const [g, st, n] of sent) {
    if (n <= 0) continue;
    (h.shipped ??= {})[g] = (h.shipped[g] ?? 0) + n;
    by[g] = (by[g] ?? 0) + n * STAR_PAY[st]!;
  }
  const total = (Object.entries(by) as [GoodId, number][]).reduce((a, [g, n]) => a + Math.round(shipPrice(meta, g) * n), 0);
  if (total) noteStat(meta, 'shipTp', total);
  shipDexGifts(meta);
  const d = today();
  if (h.ship.day !== d) h.ship = { day: d, tp: 0 };
  h.ship.tp += total;
  if (total) addTp(meta, total, 'home');
  return total;
}
/** 한 번에 팔기: ship the bag's goods below the hotbar. Returns the TP paid. */
export function shipBag(meta: Meta): number {
  const b = bagOf(homeOf(meta)), sent: [GoodId, Star, number][] = [];
  for (let i = HOTBAR; i < b.length; i++) { const x = b[i], it = x ? itemKind(x.id) : null; if (x && it?.kind === 'good') { sent.push([it.key as GoodId, it.star ?? 0, x.n]); b[i] = null; } }
  return shipOut(meta, sent);
}
/** What a shipment asks for, item by item (each grade its own). A bare good id = that many of it, the best grades first. */
type Shipment = Partial<Record<GoodId | ItemId, number>>;
function shipPicks(h: HomeSave, goods: Shipment): [GoodId, Star, number][] {
  const out: [GoodId, Star, number][] = [];
  for (const [k, n0] of Object.entries(goods)) {
    let n = Math.max(0, Math.floor(n0 ?? 0));
    const it = k.startsWith('good:') ? itemKind(k) : null;
    if (!n || (k.startsWith('good:') && !it)) continue;
    for (const st of it ? [it.star ?? 0] : ([2, 1, 0] as Star[])) {
      const g = (it?.key ?? k) as GoodId, m = Math.min(n, heldItem(h, goodId(g, st)));
      if (m > 0) { out.push([g, st, m]); n -= m; }
    }
  }
  return out;
}
/** What a shipment pays now. */
export function shipWorth(meta: Meta, goods: Shipment): number {
  const by: Partial<Record<GoodId, number>> = {};
  for (const [g, st, n] of shipPicks(homeOf(meta), goods)) by[g] = (by[g] ?? 0) + n * STAR_PAY[st]!;
  return (Object.entries(by) as [GoodId, number][]).reduce((a, [g, n]) => a + Math.round(shipPrice(meta, g) * n), 0);
}
/** What k of a good ship for now (the best stars first). */
export const shipValue = (meta: Meta, g: GoodId, k: number): number => shipWorth(meta, { [g]: k });
/** Everything in the shed, item by item (펠리퍼's 「모두 보내기」). */
export const shedGoods = (h: HomeSave): Record<ItemId, number> => Object.fromEntries((Object.keys(h.goods) as GoodId[]).flatMap(g => STARS.map(st => [goodId(g, st), shedCount(h, goodId(g, st))] as const)).filter(([, n]) => n > 0));
/** What all of a good (the shed's and the bag's) ships for now (stars counted). */
export const goodWorth = (meta: Meta, g: GoodId) => shipValue(meta, g, haveGood(homeOf(meta), g));
/** Take n of a good: ordinary ones first (the shed's, then the bag's), then 은별, then 금별. Returns how many came out. */
export function takeGood(h: HomeSave, g: GoodId, n: number): number {
  let got = 0;
  for (const st of STARS) if (got < n) got += spendItem(h, goodId(g, st), n - got);
  return got;
}
/** A good in the shed and the bag together. */
export const haveGood = (h: HomeSave, g: GoodId): number => farmFor(h) ? countGood(farmFor(h)!.farm, g) : (h.goods[g] ?? 0) + STARS.reduce((a: number, st) => a + bagCount(h, goodId(g, st)), 0);
/** Every good the shed and the bag hold (shipping lists them). */
export function allGoods(h: HomeSave): Partial<Record<GoodId, number>> {
  const f = farmFor(h);
  if (f) return Object.fromEntries(GOOD_IDS.map(g => [g, countGood(f.farm, g)] as const).filter(([, n]) => n > 0));
  const out: Partial<Record<GoodId, number>> = { ...h.goods };
  for (const x of bagOf(h)) if (x?.id.startsWith('good:')) { const g = itemKind(x.id)!.key as GoodId; out[g] = (out[g] ?? 0) + x.n; }
  return out;
}
/** Buy fertilizer from the gardener. */
export function buyFert(meta: Meta, f: FertId, n: number): string {
  if (NEW_FARM) { const r = buyFertNew(meta, f, n); return r.ok ? '' : r.why; }
  const cost = FERTS[f].price * n;
  if ((meta.tp ?? 0) < cost) return 'TP가 모자라요.';
  addTp(meta, -cost, 'home');
  giveItem(homeOf(meta), `fert:${f}`, n);
  return '';
}
/** Crops the 퇴비통 takes for one 기본 비료 (퇴비 장인: 3). */
export const compostNeed = (meta: Meta) => (farmSkills(meta).compostpro ? 3 : COMPOST);
/** 퇴비통: compostNeed crops (ordinary ones first) -> one 기본 비료. */
export function compost(meta: Meta, g: CropId, out?: { extra?: boolean }): string {
  const h = homeOf(meta), need = compostNeed(meta);
  if (haveGood(h, g) < need) return `${iga(GOOD_NAME[g])} ${need}개 있어야 해요.`;
  takeGood(h, g, need);
  giveItem(h, 'fert:basic', 1);
  if (Math.random() < JOB.compost * (farmSkills(meta)._poison ?? 0)) { giveItem(h, 'fert:basic', 1); if (out) out.extra = true; }   // 독 타입의 발효
  return '';
}

// --- 온실 · 양봉통 · 출하 도감 · 열매 ---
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
export const basketCount = (h: HomeSave) => farmFor(h) ? countAll(farmFor(h)!.farm) : Object.values(h.goods).reduce<number>((a, b) => a + (b ?? 0), 0);
export const basketCap = (h: HomeSave) => farmFor(h) ? capOf(farmFor(h)!, 'farm') : STORES[Math.min(Math.max(0, h.store ?? 0), STORES.length - 1)]!.cap + chestRoom(h);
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
export function hiveHoney(h: HomeSave, now: number, hive = 0, bug = 0): number {
  if (!h.hives) return 0;
  const d = dayOf(now), last = h.hiveDay ?? d;
  h.hiveDay = Math.max(last, d);
  const days = Math.min(7, Math.max(0, d - last)), n = Math.floor(days * h.hives * (1 + 0.5 * hive)) + days * Math.min(h.hives, Math.floor(bug));   // 양봉가: +50% a rank; a Bug type at a hive: one more
  if (n) h.goods.honey = (h.goods.honey ?? 0) + n;
  return n;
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
export function buyMill(meta: Meta): Buy {
  const h = homeOf(meta);
  if (h.mill) return { ok: false, why: '이미 지었어요.' };
  if (farmLevel(h.xp) < MILL_LEVEL) return { ok: false, why: `농사 레벨 ${MILL_LEVEL}부터 지을 수 있어요.` };
  const r = pay(meta, MILL_PRICE);
  if (r.ok) h.mill = 1;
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
// --- 숙성통 (aging casks, 2026-12): processed goods put in a cask turn silver, then gold, as real days pass ---
export const CASKS = { price: 12000, level: 6, max: 3, hold: 6 };
/** What a cask takes (things that age well) and the days to silver / gold. */
export const AGEABLE: Partial<Record<GoodId, [number, number]>> = {
  farmcheese: [2, 5], butter: [2, 5], jam: [2, 4], juice: [3, 6], pickle: [1, 3], tea: [2, 4], driedmush: [1, 3], honey: [3, 7],
};
export const ageable = (g: GoodId) => !!AGEABLE[g];
/** Each cask's contents (a list as long as the casks bought; taken ones dropped). */
export function agingOf(h: HomeSave): (Aging | null)[] {
  const n = Math.min(CASKS.max, h.casks ?? 0), made = new Set(h.made ?? []);
  const out = (h.aging ?? []).slice(0, n).map(a => (a && !made.has(`cask:${a.id}`) ? a : null));
  while (out.length < n) out.push(null);
  return out;
}
/** 0 = ordinary, 1 = silver, 2 = gold, by the days since it went in. */
export function agedStar(a: Aging, now: number): 0 | 1 | 2 {
  const [s, g] = AGEABLE[a.g] ?? [99, 99], d = (now - a.at) / DAY;
  return d >= g ? 2 : d >= s ? 1 : 0;
}
/** Days left to the next star (0 = gold already). */
export function agedNext(a: Aging, now: number): number {
  const [s, g] = AGEABLE[a.g] ?? [99, 99], d = (now - a.at) / DAY;
  return d >= g ? 0 : Math.max(0, (d >= s ? g : s) - d);
}
export function buyCask(meta: Meta): Buy {
  const h = homeOf(meta);
  if ((h.casks ?? 0) >= CASKS.max) return { ok: false, why: `숙성통은 ${CASKS.max}개까지예요.` };
  if (farmLevel(h.xp) < CASKS.level) return { ok: false, why: `농사 레벨 ${CASKS.level}부터 놓을 수 있어요.` };
  const r = pay(meta, CASKS.price);
  if (r.ok) h.casks = (h.casks ?? 0) + 1;
  return r;
}
/** Put up to CASKS.hold ordinary ones of `g` into cask `i`. Returns why not, or ''. */
export function fillCask(h: HomeSave, i: number, g: GoodId, n: number, now: number): string {
  const list = agingOf(h);
  if (i < 0 || i >= list.length) return '숙성통이 없어요.';
  if (list[i]) return '이미 숙성 중이에요.';
  if (!ageable(g)) return `${eun(GOOD_NAME[g])} 숙성할 수 없어요.`;
  const k = Math.min(CASKS.hold, Math.max(0, Math.floor(n)), heldItem(h, goodId(g)));   // (already starred ones stay out)
  if (k <= 0) return `${iga(GOOD_NAME[g])} 없어요.`;
  takeGood(h, g, k);
  list[i] = { g, n: k, at: now, id: now.toString(36) + Math.floor(Math.random() * 46656).toString(36) };
  h.aging = list;
  return '';
}
/** Take cask `i`'s contents into the shed with their stars. Returns [good, count, star] or null. */
export function emptyCask(h: HomeSave, i: number, now: number): [GoodId, number, 0 | 1 | 2] | null {
  const list = agingOf(h), a = list[i];
  if (!a) return null;
  const star = agedStar(a, now);
  h.goods[a.g] = (h.goods[a.g] ?? 0) + a.n;
  if (star) { const st = ((h.stars ??= {})[a.g] ??= [0, 0]); st[star - 1] += a.n; }
  (h.made ??= []).push(`cask:${a.id}`);
  if (h.made.length > MADE_KEPT) h.made = h.made.slice(-MADE_KEPT);
  list[i] = null;
  h.aging = list;
  return [a.g, a.n, star];
}

/** Picked berries into the item bag (held items for the box), ordinary ones first. */
export function toBag(meta: Meta, g: BerryId, n: number, star?: Star): number {
  const k = star === undefined ? takeGood(homeOf(meta), g, n) : spendItem(homeOf(meta), goodId(g, star), n);
  if (k <= 0) return 0;
  const bag = (meta.itemBag ??= {});
  bag[g] = (bag[g] ?? 0) + k;
  return k;
}
/** Plant a picked berry: one berry from the basket becomes one to plant (as in the games). */
export function berryToSeed(h: HomeSave, g: BerryId, n = 1): number {
  const k = takeGood(h, g, n);
  if (k <= 0) return 0;
  giveItem(h, `seed:${g}`, k);
  return k;
}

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
export const sprinklersOwned = (h: HomeSave) => h.sprinklers.length + (h.sprSpare ?? 0) + bagCount(h, 'spr');
/** Buy a 연꽃몬 스프링클러 (into the bag; placed on the farm from the hotbar). */
export function buySprinkler(meta: Meta): Buy {
  const h = homeOf(meta);
  if (sprinklersOwned(h) >= MAX_SPRINKLERS) return { ok: false, why: `스프링클러는 ${MAX_SPRINKLERS}개까지 가질 수 있어요.` };
  const r = pay(meta, SPRINKLER_PRICE);
  if (r.ok) giveItem(h, 'spr', 1);
  return r;
}
export function buyDecor(meta: Meta, id: string, n = 1): Buy {
  const d = DECOR[id];
  if (!d) return { ok: false, why: '없는 가구예요.' };
  if (d.forged) return { ok: false, why: '대장간에서 만드는 가구예요.' };
  if (d.corner) return { ok: false, why: '게임코너 경품 교환소에서 받는 가구예요.' };
  if (d.gift) return { ok: false, why: '농장 포켓몬의 부탁을 들어주면 받는 가구예요.' };
  const r = pay(meta, d.price * n);
  // (one with no picture yet waits in the shed: it can't be carried or put down)
  if (r.ok) { const h = homeOf(meta); if (ART_PENDING.has(id)) h.decor[id] = (h.decor[id] ?? 0) + n; else giveItem(h, `decor:${id}`, n); }
  return r;
}
export const decorFree = (h: HomeSave, id: string) => ART_PENDING.has(id) ? 0 : (h.decor[id] ?? 0) - h.placed.filter(p => p.id === id).length;
export function placeDecor(h: HomeSave, id: string, map: string, x: number, y: number, shedFirst = false): boolean {
  if (h.placed.some(p => p.map === map && p.x === x && p.y === y)) return false;
  const k = id === KEEP ? nextKeep(h) : undefined;
  // From the bag first (the hotbar), else a free one in the shed.
  if (!(shedFirst && decorFree(h, id) > 0) && bagTake(h, `decor:${id}`, 1) === 1) h.decor[id] = (h.decor[id] ?? 0) + 1;
  else if (decorFree(h, id) <= 0) return false;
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
/** Pieces that can still be put down: the shed's free ones and the bag's. */
export const decorHave = (h: HomeSave, id: string) => Math.max(0, decorFree(h, id)) + (ART_PENDING.has(id) ? 0 : bagCount(h, `decor:${id}`));
export type DecorFits = (id: string, x: number, y: number, others: Placed[]) => string;
/** Lay a place out as `list` (undo, a kept arrangement): everything there is taken up, then each piece put down if one is owned
 *  and it fits. Returns how many could not be. */
export function layOut(h: HomeSave, map: string, list: Omit<Placed, 'map'>[], fits?: DecorFits): number {
  h.placed = h.placed.filter(p => p.map !== map);
  let miss = 0;
  for (const p of list) {
    if (!DECOR[p.id] || fits?.(p.id, p.x, p.y, h.placed.filter(q => q.map === map)) || !placeDecor(h, p.id, map, p.x, p.y, true)) { miss++; continue; }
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
  ...(h.level >= 2 ? [['asdal/home_2f', '집 2층'] as [string, string]] : []), ...(h.green ? [[GREEN, '온실'] as [string, string]] : [])];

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

// --- house Pokemon ---
export function setPets(meta: Meta, uids: string[], now = Date.now()): string[] {
  const have = new Set((meta.storage?.mons ?? []).filter(m => !m.trialDay).map(m => m.uid));
  const h = homeOf(meta);
  tick(meta, now); // growth so far with the pets that were here (Grass speeds it up, Water waters)
  const was = new Set(h.pets);
  h.pets = [...new Set(uids)].filter(u => have.has(u)).slice(0, MAX_PETS);
  for (const u of h.pets) { leaveBarn(h, u); leaveMush(h, u); }
  for (const m of meta.storage?.mons ?? []) if (h.pets.includes(m.uid) && !was.has(m.uid)) noteDiary(m, 'home');
  rainPetOf(h, farmTeam(meta, now));
  return h.pets;
}
export const petsOf = (meta: Meta): Mon[] => { const h = homeOf(meta); return (meta.storage?.mons ?? []).filter(m => h.pets.includes(m.uid)); };
/** Loading a save (ui/save.ts migrate): furniture stranded in a room the house no longer has goes back unplaced,
 * sprinklers sit only on free plots, and Pokemon no longer in the box (sent to the ranch) leave the house. */
/** Save shape of a home. 3 = the 2026-12 reset (owner's call: 마이 하우스 started over once for everyone, the hut and the
 *  secret base gone): an older home is replaced by a new one and what its upgrades cost comes back by the inbox. */
export const HOME_V: number = NEW_FARM ? 5 : 4;
/** The 2026-12 reset's save shape: older homes start over (4 = the same home, its field made tiles: upgradeField). */
export const RESET_V: number = NEW_FARM ? 5 : 3;
/** What a home's upgrades cost (the reset's refund): the house, land, the old hut, greenhouse, hives, store, sprinklers,
 *  the watering can, furniture, and the old 밭 넓히기 rows. */
export function homeWorth(h: HomeSave & { hut?: number; plots?: number }): number {
  const OLD_HOUSE = [0, 25000, 60000, 100000], OLD_HUT = [0, 20000, 60000], OLD_CANS = [0, 6000, 18000], OLD_SPR = 8000;
  let tp = 0;
  for (let l = 1; l <= Math.min(3, h.level ?? 0); l++) tp += OLD_HOUSE[l]!;
  for (let l = 1; l <= Math.min(LANDS.length - 1, h.land ?? 0); l++) tp += LANDS[l]!.price;
  for (let l = 1; l <= Math.min(2, h.hut ?? 0); l++) tp += OLD_HUT[l]!;
  if (h.green) tp += GREENHOUSE.price;
  tp += Math.min(HIVES.max, h.hives ?? 0) * HIVES.price;
  tp += Math.min(CASKS.max, h.casks ?? 0) * CASKS.price;
  for (let l = 1; l <= Math.min(STORES.length - 1, h.store ?? 0); l++) tp += STORES[l]!.price;
  tp += Math.min(MAX_SPRINKLERS, (h.sprinklers?.length ?? 0) + (h.sprSpare ?? 0)) * OLD_SPR;
  for (let l = 1; l <= Math.min(2, h.can ?? 0); l++) tp += OLD_CANS[l]!;
  for (const [id, n] of Object.entries(h.decor ?? {})) tp += (DECOR[id]?.price ?? 0) * Math.max(0, n ?? 0);
  const old = Math.min(36, Math.max(OLD_START_PLOTS, h.plots ?? OLD_START_PLOTS));
  for (let k = 0; k < (old - OLD_START_PLOTS) / 6; k++) tp += OLD_PLOT_PRICES[k] ?? 0;
  return tp;
}
/** HOME_V 4 (the Stardew remake, no reset): the old fixed plots become the tiles they stood on, sprinklers too; the seeds
 *  and fertilizer in the basket and spare sprinklers go into the new bag as far as it holds (the rest stays in the shed);
 *  the fertilizer chosen for planting is dropped (fertilizer now goes into the soil from the bag). Idempotent. */
export function upgradeField(h: HomeSave, now = Date.now()) {
  if (Array.isArray(h.field)) {
    const old = h.field as Plot[], field: Record<number, Plot> = {};
    old.forEach((p, k) => { const i = oldPlotId(k); if (i >= 0 && p && (p.t || p.c || p.k || p.e)) field[i] = p; });
    h.field = field;
    h.sprinklers = (h.sprinklers ?? []).map(oldPlotId).filter(i => i >= 0);
    h.tileAt = now;
  }
  if ((h.v ?? 1) < HOME_V) {
    h.v = HOME_V;
    h.tileAt ??= now;
    const order = (Object.keys(h.seeds) as CropId[]).sort((a, b) => (h.seed === a ? -1 : h.seed === b ? 1 : 0));
    for (const c of order) h.seeds[c] = (h.seeds[c] ?? 0) - bagAdd(h, `seed:${c}`, h.seeds[c] ?? 0);
    for (const c of Object.keys(h.seeds) as CropId[]) if (!h.seeds[c]) delete h.seeds[c];
    for (const f of Object.keys(h.fert ?? {}) as FertId[]) { h.fert![f] = (h.fert![f] ?? 0) - bagAdd(h, `fert:${f}`, h.fert![f] ?? 0); if (!h.fert![f]) delete h.fert![f]; }
    if (h.sprSpare) { h.sprSpare -= bagAdd(h, 'spr', h.sprSpare); if (!h.sprSpare) delete h.sprSpare; }
    delete h.seed; delete h.fertOn;
    h.water ??= CANS[h.can]?.cap ?? 40;
  }
}
export function migrateHome(meta: Meta): void {
  if (!meta.home) return;
  if ((meta.home.v ?? 1) < RESET_V) {
    const back = homeWorth(meta.home);
    meta.home = newHome();
    if (back > 0) addGift(meta, 'homereset', `마이 하우스를 새로 시작하게 되었어요. 포켓몬 오두막과 비밀기지는 없어지고, 농장의 포켓몬은 늘 밖에서 지내요. 그동안 집·땅·건물·가구에 쓴 ${back.toLocaleString()} TP를 돌려드려요.`, back);
  }
  const h = meta.home;
  if ((h.v ?? 1) < HOME_V) upgradeField(h);
  normalizeHome(h);
  ensureTools(h, BAG_TOOLS.filter(t => (meta.works?.flags ?? []).includes(`tool:${t}`)));
  if (!meta.storage) return;
  const box = new Set(meta.storage.mons.map(m => m.uid));
  if (h.pets.some(u => !box.has(u))) h.pets = h.pets.filter(u => box.has(u));
  for (const u of h.barnMons ?? []) if (!box.has(u) || h.pets.includes(u)) leaveBarn(h, u);
  for (const u of h.mushMons ?? []) if (!box.has(u) || h.pets.includes(u) || h.barnMons?.includes(u)) leaveMush(h, u);
}
/** House Pokemon still in the box (one sent to the ranch, or gone, no longer lives here). */
export const petUids = (meta: Meta): string[] => petsOf(meta).map(m => m.uid);
export const PET_GOODS: { good: AnimalGood; species: string[]; ability?: string }[] = [
  { good: 'honey', species: ['combee', 'vespiquen'], ability: 'honeygather' },
  { good: 'milk', species: ['miltank'] },
  { good: 'egg', species: ['happiny', 'chansey', 'blissey'] },
  { good: 'wool', species: ['mareep', 'wooloo', 'dubwool', 'cottonee', 'whimsicott'] },
];
/** What a house Pokemon brings once a day (by species / ability), or null. */
export function petGift(m: Mon, r: () => number = Math.random): GoodId | null {
  const id = species(m.species).baseSpecies?.toLowerCase().replace(/[^a-z]/g, '') ?? m.species;
  for (const g of PET_GOODS) if (g.species.includes(id) || (g.ability && m.ability === g.ability)) return g.good;
  if (m.ability === 'pickup') return r() < 0.12 ? 'nugget' : r() < 0.5 ? 'bigroot' : 'pearl';
  return null;
}
/** Seeds a Normal type may pick up: cheap crops you can already plant. */
const findSeeds = (lv: number) => CROP_IDS.filter(c => CROPS[c].level <= lv && CROPS[c].seed > 0 && CROPS[c].seed <= 200);
export interface PetTalk { first: boolean; gift: GoodId | null; n?: number; ore?: { k: string; n: number }; find?: { id: ItemId; n: number } }
/** Talking to a house Pokemon: once a day +friendship (a snack for a 볼주머니 one: twice) and its gift; a Rock / Steel type
 *  brings coal, copper / iron, a Normal type with nothing else picks up seeds or fertilizer (일손). */
export function petTalk(meta: Meta, uid: string, r: () => number = Math.random, kind?: 'pet' | 'ball' | 'treat'): PetTalk {
  const h = homeOf(meta), d = today();
  const m = (meta.storage?.mons ?? []).find(x => x.uid === uid);
  if (!m || h.petDay[uid] === d) return { first: false, gift: null };
  h.petDay[uid] = d;
  m.friendship = Math.min(255, (m.friendship ?? 70) + (kind === 'treat' && m.ability === 'cheekpouch' ? 6 : 3));
  const gift = petGift(m, r);
  // A close friend (친밀도 200+) brings two of its produce now and then.
  // ... and one that feels at home (편안함, farmLife.ts) more often.
  const cozy = comfortOf(h, m), two = ((m.friendship ?? 0) >= 200 ? 0.3 : 0) + 0.15 * cozy;
  const n = gift && gift !== 'nugget' && gift !== 'pearl' && gift !== 'bigpearl' && gift !== 'bigroot' && two > 0 && r() < two ? 2 : 1;
  if (gift) h.goods[gift] = (h.goods[gift] ?? 0) + n;
  const types = species(m.species).types ?? [], truant = m.ability === 'truant', days = truant ? (d % 2 ? 0 : 2) : 1;   // 게으름: every other day, twice as much
  const kinds = [...(types.includes('Rock') ? ['coal', 'copper'] : []), ...(types.includes('Steel') ? ['iron'] : [])];
  let ore: PetTalk['ore'], find: PetTalk['find'];
  if (kinds.length && days) {
    ore = { k: kinds[Math.floor(r() * kinds.length)]!, n: (3 + Math.floor(r() * 3)) * days };
    const w = (meta.works ??= {}), f = (w.forge ??= { ore: {}, xp: 0, goods: [] });
    const o = f.ore as Record<string, number>;
    o[ore.k] = (o[ore.k] ?? 0) + ore.n;
  } else if (types.includes('Normal') && !gift && days) {
    const seeds = findSeeds(farmLevel(h.xp));
    find = seeds.length && r() < 0.7 ? { id: `seed:${seeds[Math.floor(r() * seeds.length)]!}`, n: (1 + Math.floor(r() * 3)) * days } : { id: 'fert:basic', n: days };
    giveItem(h, find.id, find.n);
  }
  // One with nothing else to give may bring seeds when it feels at home.
  if (!gift && !ore && !find && cozy && r() < 0.2 * cozy) {
    const seeds = findSeeds(farmLevel(h.xp));
    if (seeds.length) { find = { id: `seed:${seeds[Math.floor(r() * seeds.length)]!}`, n: 2 }; giveItem(h, find.id, find.n); }
  }
  const got = Object.fromEntries(Object.entries(h.petGot ?? {}).filter(([u]) => u !== uid && h.pets.includes(u)));
  if (gift) got[uid] = gift;
  if (Object.keys(got).length) h.petGot = got; else delete h.petGot;
  return { first: true, gift, n, ...(ore ? { ore } : {}), ...(find ? { find } : {}) };
}

// --- friends' visits (server/src/index.ts /home) ---
/** What a visitor sees (uploaded when it changes). */
export interface HomeView {
  level: number; plots: number; land?: number;
  /** the pond's fish (수족관 연못) */
  pond?: { species: string; shiny: boolean }[];
  /** tilled plots (`i` = plot id; old views had none: the old fixed plots in order) */
  field: { i: number; c?: CropId; s: PlotState; gfx: string }[];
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
  /** 숙성통 count, the windmill, the barn's level */
  casks?: number; mill?: 1; barn?: number; mush?: number;
  lots?: Partial<Record<string, [number, number]>>;
  /** inside the farm's buildings (only drawn for visitors; a view sent before 2026-12-28 has none): who lives in the barn with the produce waiting, how full its
   *  trough is, the mushroom logs' pictures, the 버섯지기, the humidity (to ten), whether the mill grinds */
  barnIn?: RoomPal[]; feed?: 0 | 1 | 2; logs?: string[]; keep?: RoomPal[]; hum?: number; grind?: 1;
}
export interface RoomPal { species: string; shiny: boolean; name: string; g?: AnimalGood }
/** Whether the 가공기 is making flour just now: the mill's stones have grain on them. */
export const grinding = (h: HomeSave, now = Date.now()) => !!h.machines?.some(b => b.p === 'flour' && b.end > now);
export function homeView(meta: Meta, now = Date.now()): HomeView {
  // Growth brought up to now on a copy (the save itself is not written).
  const m = JSON.parse(JSON.stringify({ home: meta.home ?? newHome(), storage: meta.storage ?? null })) as Meta;
  if (!m.storage) delete m.storage;
  tick(m, now);
  const h = homeOf(m);
  return {
    level: h.level, plots: 0, land: h.land ?? 0, visit: h.visit, placed: h.placed, green: !!h.green, store: h.store ?? 0, smithy: Math.min(3, Math.max(0, (meta.works?.forge?.home ?? 0) | 0)),
    hives: Math.min(3, h.hives ?? 0), casks: Math.min(CASKS.max, h.casks ?? 0), ...(h.mill ? { mill: 1 as const } : {}), barn: barnLevel(h), mush: mushLevel(h), lots: h.lots ?? {}, pond: pondFish(meta),
    ...(barnLevel(h) ? { barnIn: barnMons(m).slice(0, 8).map(x => ({ species: x.species, shiny: !!x.shiny, name: x.nickname ?? '', ...(h.barnOut?.[x.uid] ? { g: h.barnOut[x.uid]!.g } : {}) })), feed: feedLevel(h) } : {}),
    ...(mushLevel(h) ? { logs: logsIn(h).map(logPic), keep: keepersOf(m).map(x => ({ species: x.species, shiny: !!x.shiny, name: x.nickname ?? '' })), hum: Math.round(humidity(h) / 10) * 10 } : {}),
    ...(h.mill && grinding(h, now) ? { grind: 1 as const } : {}),
    field: [...plotIds(h), ...h.sprinklers].filter((i, k, a) => a.indexOf(i) === k).flatMap(i => {
      const s = plotState(h, i, now), p = h.field[i];
      return s === 'locked' || s === 'untilled' ? [] : [{ i, ...(p?.c ? { c: p.c } : {}), s, gfx: plotGfx(h, i, now) }];
    }).slice(0, VIEW_PLOTS_MAX),
    pets: petsOf(m).map(x => ({ species: x.species, shiny: !!x.shiny, name: x.nickname ?? '' })),
  };
}
/** Limits of an uploaded view (server/src/home.ts checks the same). */
export const VIEW_PLACED_MAX = 300, VIEW_NAME_MAX = 20, VIEW_PLOTS_MAX = 1200;
const LOG_PIC = /^mush_(log|(mushroom|bigmushroom|balm)_[123]s?)$/;
const GFX = /^[a-z0-9_]{1,40}$/, STATES: PlotState[] = ['locked', 'untilled', 'empty', 'thirsty', 'growing', 'ripe', 'sprinkler'];
const LOT_IDS = Object.keys(BUILDINGS);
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
  const seen = new Set<number>();
  const field = (Array.isArray(o.field) ? o.field : []).slice(0, VIEW_PLOTS_MAX).flatMap((f, k) => {
    const x = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>;
    const i = x.i === undefined ? oldPlotId(k) : typeof x.i === 'number' && validId(x.i) ? x.i : -1;   // an old view: the old plots in order
    const s = STATES.includes(x.s as PlotState) ? (x.s as PlotState) : 'empty';
    if (i < 0 || seen.has(i) || s === 'locked' || s === 'untilled') return [];
    seen.add(i);
    const c = typeof x.c === 'string' && x.c in CROPS ? (x.c as CropId) : undefined;
    return [{ i, ...(c ? { c } : {}), s, gfx: typeof x.gfx === 'string' && GFX.test(x.gfx) ? x.gfx : 'berry_dirt' }];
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
  const pals = (l: unknown, max: number): RoomPal[] => (Array.isArray(l) ? l : []).slice(0, max).flatMap(p => {
    const x = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
    if (typeof x.species !== 'string' || !/^[a-z0-9]{1,40}$/.test(x.species)) return [];
    const g = PET_GOODS.find(q => q.good === x.g)?.good;
    return [{ species: x.species, shiny: x.shiny === true, name: typeof x.name === 'string' ? x.name.slice(0, VIEW_NAME_MAX) : '', ...(g ? { g } : {}) }];
  });
  return { level, plots: 0, land: int(o.land, 0, LANDS.length - 1, 0), field, placed, pets, visit, green: o.green === true, store: int(o.store, 0, STORES.length - 1, 0), smithy: int(o.smithy, 0, 3, 0),
    hives: int(o.hives, 0, 3, 0), casks: int(o.casks, 0, CASKS.max, 0), ...(o.mill === 1 ? { mill: 1 as const } : {}), barn: int(o.barn, 0, BARNS.length - 1, 0), mush: int(o.mush, 0, MUSHROOM_HOUSES.length - 1, 0), lots: cleanLots(o.lots),
    pond: (Array.isArray(o.pond) ? o.pond : []).slice(0, POND_MAX).flatMap(p => {
      const x = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
      return typeof x.species === 'string' && /^[a-z0-9]{1,40}$/.test(x.species) ? [{ species: x.species, shiny: x.shiny === true }] : [];
    }),
    ...(o.barnIn ? { barnIn: pals(o.barnIn, 8) } : {}), ...(o.feed !== undefined ? { feed: int(o.feed, 0, 2, 0) as 0 | 1 | 2 } : {}), ...(o.keep ? { keep: pals(o.keep, 2) } : {}), ...(o.hum !== undefined ? { hum: int(o.hum, 0, 100, 50) } : {}), ...(o.grind === 1 ? { grind: 1 as const } : {}),
    ...(Array.isArray(o.logs) ? { logs: o.logs.slice(0, 8).map(x => (typeof x === 'string' && LOG_PIC.test(x) ? x : 'mush_log')) } : {}) };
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
    for (const j of x.plots.slice(0, 64)) {
      // Help sent before this home's field became tiles names the old fixed plots.
      const i = x.at < (h.tileAt ?? 0) ? oldPlotId(j) : j;
      if (!validId(i) || !h.field[i]) continue;
      settle(h, i, now, hp);
      if (x.kind === 'water' && water(h, i, now, hp)) { out.watered++; did = true; }
      if (x.kind === 'harvest') { const r = harvest(h, i, now, Math.random, {}, true); if (r) { out.picked[r.good] = (out.picked[r.good] ?? 0) + r.n; did = true; } }
    }
    if (did && !out.from.includes(x.from)) out.from.push(x.from);
  }
  return out;
}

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
