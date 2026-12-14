// 마이 하우스 (owner's design, Stardew Valley-like): the player's own farm and house, reached by the Corviknight taxi from
// 타워 광장. Rules only, no UI (ui/screens/TownLobby.tsx draws it, ui/components/HomeMenu.tsx manages it).
//
// The field: up to 36 plots (6 x 6; 12 at first, more bought with TP). A plot is tilled soil or a crop. Crops grow in
// real time, but only while watered: each of a crop's three stages needs water once (the soil dries when a stage ends);
// an unwatered crop waits and never dies. Ripe ones are picked (regrowing crops grow back). Water comes from the watering
// can (its tier waters / plants / picks 1, 3 or 5 plots in a line), 연꽃몬 스프링클러 (the eight plots round it stay wet)
// and Water-type house Pokemon. Goods go to 펠리퍼 택배 (shipping) for TP: a 10,000 TP daily cap, what it cuts off is paid
// the next day (game/tp.ts carryTp, owner's rule for every cap).
// The house: four levels bought with TP (오두막 -> 단층집 -> 2층집 -> + 비밀기지), furniture (Emerald's secret base dolls and
// cushions) placed where you stand facing, up to six box Pokemon living there (they help on the farm and give goods).
// Friends can visit (server/src/index.ts /home): they only look, unless you allow watering or watering + picking.
import { noteStat } from './stats';
import type { Meta, Mon } from './types';
import { species } from './dex';
import { noteDiary } from './diary';
import { addTp, carryTp, today, type TpSource } from './tp';

export type CropId = 'mushroom' | 'leek' | 'bamboo' | 'root' | 'bigmushroom' | 'tartapple' | 'sweetapple' | 'herb' | 'balm' | 'syrupyapple';
export type GoodId = CropId | 'honey' | 'milk' | 'nugget' | 'pearl' | 'bigroot';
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
}
/** Balance (docs/tp-economy.md 마이 하우스): about 150-300 TP a plot a day for a player who checks in a few times. */
export const CROPS: Record<CropId, CropDef> = {
  mushroom: { id: 'mushroom', name: '작은버섯', tree: 'pecha', seed: 10, hours: 1, yield: [1, 1], level: 1, xp: 1 },
  leek: { id: 'leek', name: '대파', tree: 'wepear', seed: 25, hours: 3, yield: [1, 1], level: 1, xp: 3 },
  bamboo: { id: 'bamboo', name: '작은죽순', tree: 'lum', seed: 120, hours: 4, regrow: 3, yield: [1, 1], level: 2, xp: 3 },
  root: { id: 'root', name: '힘의뿌리', tree: 'chesto', seed: 60, hours: 6, yield: [1, 2], level: 3, xp: 6 },
  bigmushroom: { id: 'bigmushroom', name: '큰버섯', tree: 'razz', seed: 90, hours: 8, yield: [1, 1], level: 4, xp: 8 },
  tartapple: { id: 'tartapple', name: '새콤한사과', tree: 'cheri', seed: 500, hours: 12, regrow: 8, yield: [2, 2], level: 5, xp: 10 },
  sweetapple: { id: 'sweetapple', name: '달콤한사과', tree: 'persim', seed: 500, hours: 12, regrow: 8, yield: [2, 2], level: 5, xp: 10 },
  herb: { id: 'herb', name: '부활초', tree: 'oran', seed: 160, hours: 16, yield: [1, 1], level: 6, xp: 16 },
  balm: { id: 'balm', name: '향기버섯', tree: 'mago', seed: 260, hours: 24, yield: [1, 1], level: 8, xp: 24 },
  syrupyapple: { id: 'syrupyapple', name: '꿀맛사과', tree: 'sitrus', seed: 1200, hours: 24, regrow: 16, yield: [2, 2], level: 10, xp: 24 },
};
export const CROP_IDS = Object.keys(CROPS) as CropId[];
/** What a good sells for at 펠리퍼 택배. */
export const PRICE: Record<GoodId, number> = {
  mushroom: 24, leek: 60, bamboo: 70, root: 110, bigmushroom: 240, tartapple: 170, sweetapple: 170, herb: 420, balm: 700, syrupyapple: 420,
  honey: 150, milk: 120, nugget: 500, pearl: 70, bigroot: 200,
};
export const GOOD_NAME: Record<GoodId, string> = {
  ...Object.fromEntries(CROP_IDS.map(c => [c, CROPS[c].name])) as Record<CropId, string>,
  honey: '달콤한꿀', milk: '모모우유', nugget: '금구슬', pearl: '진주', bigroot: '큰뿌리',
};
export const GOOD_IDS = Object.keys(PRICE) as GoodId[];
export const goodIcon = (g: GoodId) => `${import.meta.env.BASE_URL}home/items/${g}.png`;

export const FIELD_W = 6, FIELD_H = 6, MAX_PLOTS = FIELD_W * FIELD_H;
/** The field's top-left plot on the farm map (tools/region/maps/home.py FIELD + 1). */
export const PLOT_AT = { x: 14, y: 5 };
export const plotXY = (i: number) => ({ x: PLOT_AT.x + (i % FIELD_W), y: PLOT_AT.y + Math.floor(i / FIELD_W) });
export const plotAt = (x: number, y: number): number => {
  const dx = x - PLOT_AT.x, dy = y - PLOT_AT.y;
  return dx >= 0 && dx < FIELD_W && dy >= 0 && dy < FIELD_H ? dy * FIELD_W + dx : -1;
};
export const START_PLOTS = 12;
/** Each purchase opens the next row of six plots. */
export const PLOT_PRICES = [5000, 7500, 10000, 15000];
export const HOUSE_LEVELS = [
  { name: '오두막', price: 0, note: '침대 하나가 놓인 작은 집.' },
  { name: '단층집', price: 25000, note: '부엌과 식탁이 있는 집. 부엌에서 포켓몬 카페를 열 수 있다.' },
  { name: '2층집', price: 60000, note: '계단을 놓아 위층 방이 생긴다.' },
  { name: '비밀기지', price: 100000, note: '농장의 오래된 나무 속에 비밀기지를 만든다.' },
];
/** The house's rooms by level (tools/region/maps/home.py). */
export const HOUSE_MAP = ['asdal/home_cabin', 'asdal/home_1f', 'asdal/home_1f2', 'asdal/home_1f2'];
export const HOME_MAPS = new Set(['asdal/home', 'asdal/home_cabin', 'asdal/home_1f', 'asdal/home_1f2', 'asdal/home_2f', 'asdal/home_base']);
export const FARM = 'asdal/home';
export const CANS = [
  { name: '물뿌리개', price: 0, reach: 1 },
  { name: '코덕물뿌리개', price: 6000, reach: 3 },
  { name: '골덕물뿌리개', price: 18000, reach: 5 },
];
export const SPRINKLER_PRICE = 8000, MAX_SPRINKLERS = 4;
export const MAX_PETS = 6;
export const SHIP_CAP = 10000;
/** Farm level from xp (1-10). */
const LEVEL_XP = [0, 30, 90, 200, 380, 650, 1050, 1600, 2400, 3500];
export const farmLevel = (xp: number) => LEVEL_XP.filter(t => xp >= t).length;
export const nextLevelXp = (xp: number) => LEVEL_XP.find(t => t > xp) ?? null;

// --- furniture: Emerald's secret base dolls and cushions (public/town/chars, their own sprites) ---
export interface DecorDef { id: string; name: string; price: number; big?: boolean }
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
export const DECOR: Record<string, DecorDef> = Object.fromEntries([
  ...DOLLS.map(([k, n]) => [`${k}_doll`, { id: `${k}_doll`, name: `${n} 인형`, price: 1000 }]),
  ...BIG.map(([k, n]) => [`big_${k}_doll`, { id: `big_${k}_doll`, name: `큰 ${n} 인형`, price: 5000, big: true }]),
  ...CUSHIONS.map(([k, n]) => [`${k}_cushion`, { id: `${k}_cushion`, name: n, price: 500 }]),
] as [string, DecorDef][]);
export const DECOR_IDS = Object.keys(DECOR);

// --- state ---
export interface Plot {
  c?: CropId;
  g?: number; // ms grown
  u?: number; // when g was last brought up to date
  w?: number; // watered until (ms; the end of the stage it was watered in)
  n?: number; // times picked (regrowing crops)
}
export interface Placed { id: string; map: string; x: number; y: number }
export type VisitRule = 'look' | 'water' | 'harvest';
export interface HomeSave {
  level: number; // house level 0-3
  plots: number; // unlocked plots (12-36)
  field: Plot[]; // MAX_PLOTS long
  can: number; // watering can tier
  sprinklers: number[]; // plot indices holding a 연꽃몬 스프링클러
  seeds: Partial<Record<CropId, number>>;
  goods: Partial<Record<GoodId, number>>;
  decor: Partial<Record<string, number>>; // bought (placed ones included)
  placed: Placed[];
  pets: string[]; // box Pokemon uids living here (max 6)
  petDay: Record<string, number>; // a pet's last day talked to (its gift and friendship once a day)
  petTick?: number; // the last time Water-type pets watered
  xp: number;
  ship: { day: number; tp: number }; // TP paid by shipping today (the cap)
  visit: VisitRule;
  seed?: CropId; // the seed in hand
  helpSeen?: number; // the newest friend help applied (server id)
}
export function newHome(): HomeSave {
  return { level: 0, plots: START_PLOTS, field: Array.from({ length: MAX_PLOTS }, () => ({})), can: 0, sprinklers: [], seeds: { leek: 6, mushroom: 6 }, goods: {}, decor: {}, placed: [], pets: [], petDay: {}, xp: 0, ship: { day: 0, tp: 0 }, visit: 'look' };
}
export const homeOf = (meta: Meta): HomeSave => {
  const h = (meta.home ??= newHome());
  while (h.field.length < MAX_PLOTS) h.field.push({});
  return h;
};

// --- growth ---
const HOUR = 3600_000;
export const totalMs = (c: CropId) => CROPS[c].hours * HOUR;
/** Water-type house Pokemon count / Grass-type speed-up, from the box. */
export interface Helpers { water: number; grass: number }
export function helpersOf(meta: Meta): Helpers {
  const h = homeOf(meta);
  const mons = (meta.storage?.mons ?? []).filter(m => h.pets.includes(m.uid));
  const types = mons.map(m => species(m.species).types ?? []);
  return { water: types.filter(t => t.includes('Water')).length, grass: types.filter(t => t.includes('Grass')).length };
}
const speedOf = (hp?: Helpers) => 1 + Math.min(0.3, 0.1 * (hp?.grass ?? 0));
/** Stage ends (ms grown) of a crop: three equal parts. */
const stageEnd = (c: CropId, g: number) => Math.min(totalMs(c), (Math.floor(g / (totalMs(c) / 3)) + 1) * (totalMs(c) / 3));
export const sprinkled = (h: HomeSave, i: number) => h.sprinklers.some(s => s !== i && Math.abs((s % FIELD_W) - (i % FIELD_W)) <= 1 && Math.abs(Math.floor(s / FIELD_W) - Math.floor(i / FIELD_W)) <= 1);
/** Bring a plot up to `now`: it grows while watered (a sprinkler keeps it watered). */
export function settle(h: HomeSave, i: number, now: number, hp?: Helpers) {
  const p = h.field[i]!;
  if (!p.c) return;
  const total = totalMs(p.c), sp = speedOf(hp);
  let u = p.u ?? now, g = p.g ?? 0;
  if (sprinkled(h, i)) { g = Math.min(total, g + Math.max(0, now - u) * sp); p.w = undefined; }
  else {
    // Watered: grows until the end of the stage it was watered in.
    while (p.w && p.w > u && g < total) {
      const end = stageEnd(p.c, g);
      const need = (end - g) / sp, until = Math.min(now, p.w, u + need);
      g = Math.min(total, g + (until - u) * sp);
      u = until;
      if (g >= end - 1) { g = end; p.w = undefined; } // the soil dried at the end of the stage
      if (until >= now) break;
    }
  }
  p.g = g; p.u = now;
}
export type PlotState = 'locked' | 'empty' | 'thirsty' | 'growing' | 'ripe' | 'sprinkler';
export function plotState(h: HomeSave, i: number, now: number): PlotState {
  if (i >= h.plots) return 'locked';
  if (h.sprinklers.includes(i)) return 'sprinkler';
  const p = h.field[i]!;
  if (!p.c) return 'empty';
  if ((p.g ?? 0) >= totalMs(p.c)) return 'ripe';
  if (sprinkled(h, i) || (p.w && p.w > now)) return 'growing';
  return 'thirsty';
}
/** The sprite for a plot (public/town/chars). */
export function plotGfx(h: HomeSave, i: number, now: number): string {
  const st = plotState(h, i, now), p = h.field[i]!;
  if (st === 'locked') return 'none';
  if (st === 'sprinkler') return 'lotad_doll';
  if (!p.c) return 'berry_dirt';
  if (st === 'ripe') return `crop_${p.c}`;
  const f = (p.g ?? 0) / totalMs(p.c);
  const tree = CROPS[p.c].tree;
  return f < 1 / 3 ? 'berry_sprout' : f < 2 / 3 ? `berry_${tree}_bare` : `berry_${tree}_bloom`;
}
/** Time left until ripe if it stays watered (ms). */
export const timeLeft = (p: Plot, hp?: Helpers) => (p.c ? Math.max(0, (totalMs(p.c) - (p.g ?? 0)) / speedOf(hp)) : 0);
export function timeText(ms: number): string {
  const m = Math.ceil(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}` : `${m}분`;
}

/** Water a plot (the rest of its current stage). */
export function water(h: HomeSave, i: number, now: number, hp?: Helpers): boolean {
  settle(h, i, now, hp);
  if (plotState(h, i, now) !== 'thirsty') return false;
  const p = h.field[i]!;
  p.w = now + (stageEnd(p.c!, p.g ?? 0) - (p.g ?? 0)) / speedOf(hp) + 1;
  return true;
}
export function plant(h: HomeSave, i: number, c: CropId, now: number): boolean {
  if (plotState(h, i, now) !== 'empty' || (h.seeds[c] ?? 0) <= 0) return false;
  h.seeds[c] = (h.seeds[c] ?? 0) - 1;
  h.field[i] = { c, g: 0, u: now };
  return true;
}
/** Pick a ripe crop: goods into the basket, xp; regrowing crops start again from their last stage. */
export function harvest(h: HomeSave, i: number, now: number, r: () => number = Math.random): { good: CropId; n: number; levelUp: boolean } | null {
  if (plotState(h, i, now) !== 'ripe') return null;
  const p = h.field[i]!, d = CROPS[p.c!];
  const lv = farmLevel(h.xp);
  let n = d.yield[0] + Math.floor(r() * (d.yield[1] - d.yield[0] + 1));
  if (r() < 0.03 * (lv - 1)) n++; // a skilled farmer's extra one
  h.goods[d.id] = (h.goods[d.id] ?? 0) + n;
  h.xp += d.xp;
  if (d.regrow) { p.g = totalMs(d.id) - d.regrow * HOUR; p.u = now; p.w = undefined; p.n = (p.n ?? 0) + 1; }
  else h.field[i] = {};
  return { good: d.id, n, levelUp: farmLevel(h.xp) > lv };
}
/** Pull a crop out (nothing back). */
export function clearPlot(h: HomeSave, i: number) { h.field[i] = {}; }

/** Water-type pets water up to 3 thirsty plots each per real hour since they last did. */
export function petsWater(h: HomeSave, now: number, hp: Helpers): number {
  if (!hp.water) { h.petTick = now; return 0; }
  const last = h.petTick ?? now;
  let budget = Math.floor(((now - last) / HOUR) * 3 * hp.water);
  if (budget <= 0) { if (h.petTick === undefined) h.petTick = now; return 0; }
  h.petTick = now;
  let done = 0;
  for (let i = 0; i < h.plots && budget > 0; i++) {
    settle(h, i, now, hp);
    if (plotState(h, i, now) === 'thirsty' && water(h, i, now, hp)) { budget--; done++; }
  }
  return done;
}
/** Everything up to now: pets' watering, then every plot. */
export function tick(meta: Meta, now = Date.now()) {
  const h = homeOf(meta), hp = helpersOf(meta);
  for (let i = 0; i < h.plots; i++) settle(h, i, now, hp);
  petsWater(h, now, hp);
}

// --- money ---
export function buySeeds(meta: Meta, c: CropId, n: number): string {
  const h = homeOf(meta), cost = CROPS[c].seed * n;
  if (farmLevel(h.xp) < CROPS[c].level) return `재배 레벨 ${CROPS[c].level}부터 살 수 있어요.`;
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
    h.goods[g] = (h.goods[g] ?? 0) - k;
    if (!h.goods[g]) delete h.goods[g];
    total += k * PRICE[g];
  }
  if (total) noteStat(meta, 'shipTp', total);
  const d = today();
  if (h.ship.day !== d) h.ship = { day: d, tp: 0 };
  const now = Math.min(total, Math.max(0, SHIP_CAP - h.ship.tp));
  h.ship.tp += now;
  if (now) addTp(meta, now, 'home');
  if (total > now) carryTp(meta, 'home', total - now);
  return [now, total - now];
}
export const shipLeft = (meta: Meta) => { const h = homeOf(meta); return h.ship.day === today() ? Math.max(0, SHIP_CAP - h.ship.tp) : SHIP_CAP; };

type Buy = { ok: true } | { ok: false; why: string };
const pay = (meta: Meta, n: number, src: TpSource = 'home'): Buy => {
  if ((meta.tp ?? 0) < n) return { ok: false, why: 'TP가 모자라요.' };
  addTp(meta, -n, src);
  return { ok: true };
};
export function upgradeHouse(meta: Meta): Buy {
  const h = homeOf(meta), next = HOUSE_LEVELS[h.level + 1];
  if (!next) return { ok: false, why: '더 늘릴 수 없어요.' };
  const r = pay(meta, next.price);
  if (r.ok) h.level++;
  return r;
}
export function buyPlots(meta: Meta): Buy {
  const h = homeOf(meta), k = (h.plots - START_PLOTS) / FIELD_W, price = PLOT_PRICES[k];
  if (price === undefined) return { ok: false, why: '밭을 더 넓힐 수 없어요.' };
  const r = pay(meta, price);
  if (r.ok) h.plots += FIELD_W;
  return r;
}
export function upgradeCan(meta: Meta): Buy {
  const h = homeOf(meta), next = CANS[h.can + 1];
  if (!next) return { ok: false, why: '가장 좋은 물뿌리개예요.' };
  const r = pay(meta, next.price);
  if (r.ok) h.can++;
  return r;
}
/** Put a sprinkler on an empty plot (it stays there; it can be picked up again). */
export function placeSprinkler(meta: Meta, i: number): Buy {
  const h = homeOf(meta);
  if (h.sprinklers.length >= MAX_SPRINKLERS) return { ok: false, why: `스프링클러는 ${MAX_SPRINKLERS}개까지 놓을 수 있어요.` };
  if (i >= h.plots || h.field[i]?.c || h.sprinklers.includes(i)) return { ok: false, why: '빈 밭에만 놓을 수 있어요.' };
  const r = pay(meta, SPRINKLER_PRICE);
  if (r.ok) h.sprinklers.push(i);
  return r;
}
/** Move a sprinkler to another empty plot (free). */
export function moveSprinkler(meta: Meta, from: number, to: number): boolean {
  const h = homeOf(meta), k = h.sprinklers.indexOf(from);
  if (k < 0 || to >= h.plots || h.field[to]?.c || h.sprinklers.includes(to)) return false;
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
export function takeDecor(h: HomeSave, map: string, x: number, y: number): boolean {
  const k = h.placed.findIndex(p => p.map === map && p.x === x && p.y === y);
  if (k < 0) return false;
  h.placed.splice(k, 1);
  return true;
}

// --- house Pokemon ---
export function setPets(meta: Meta, uids: string[]): string[] {
  const have = new Set((meta.storage?.mons ?? []).filter(m => !m.trialDay).map(m => m.uid));
  const h = homeOf(meta);
  const was = new Set(h.pets);
  h.pets = [...new Set(uids)].filter(u => have.has(u)).slice(0, MAX_PETS);
  for (const m of meta.storage?.mons ?? []) if (h.pets.includes(m.uid) && !was.has(m.uid)) noteDiary(m, 'home');
  return h.pets;
}
export const petsOf = (meta: Meta): Mon[] => { const h = homeOf(meta); return (meta.storage?.mons ?? []).filter(m => h.pets.includes(m.uid)); };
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
  return { first: true, gift };
}

// --- friends' visits (server/src/index.ts /home) ---
/** What a visitor sees (uploaded when it changes). */
export interface HomeView {
  level: number; plots: number;
  field: { c?: CropId; s: PlotState; gfx: string }[];
  placed: Placed[];
  pets: { species: string; shiny: boolean; name: string }[];
  visit: VisitRule;
}
export function homeView(meta: Meta, now = Date.now()): HomeView {
  const h = homeOf(meta);
  return {
    level: h.level, plots: h.plots, visit: h.visit, placed: h.placed,
    field: h.field.map((p, i) => ({ ...(p.c ? { c: p.c } : {}), s: plotState(h, i, now), gfx: plotGfx(h, i, now) })),
    pets: petsOf(meta).map(m => ({ species: m.species, shiny: !!m.shiny, name: m.nickname ?? '' })),
  };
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
      if (!Number.isInteger(i) || i < 0 || i >= h.plots) continue;
      settle(h, i, now, hp);
      if (x.kind === 'water' && water(h, i, now, hp)) { out.watered++; did = true; }
      if (x.kind === 'harvest') { const r = harvest(h, i, now); if (r) { out.picked[r.good] = (out.picked[r.good] ?? 0) + r.n; did = true; } }
    }
    if (did && !out.from.includes(x.from)) out.from.push(x.from);
  }
  return out;
}
