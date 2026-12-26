// 포켓몬 카페: one shift (영업) at the counter. Pokemon customers sit down (3 seats), each orders a dish (a recipe of 1-3
// ingredients from the bins), and waits as long as its patience lasts. The player puts ingredients on the tray and
// serves; a berry topping of the flavour its nature likes (the main games' nature → flavour table) earns a bigger tip,
// one it dislikes cuts the tip. Arrivals speed up, patience shrinks and recipes grow during the shift. A shift pays its
// total at the end (games/common.ts `payOut`, GAMES.cafe). Pure rules, seeded (Rng); the UI is ui/components/games/Cafe.tsx.
import type { CafeTune } from '../chef';
import { Rng } from '../rng';

/** One shift (ms). */
export const SHIFT_MS = 210_000;
export const SEATS = 3;
/** The tray holds a recipe (at most 3) plus one berry topping. */
export const TRAY_MAX = 4;

// ── ingredients ─────────────────────────────────────────────────────────────────────────────────────────────────────
export type Flavor = 'spicy' | 'dry' | 'sweet' | 'bitter' | 'sour';
export const FLAVORS: Flavor[] = ['spicy', 'dry', 'sweet', 'bitter', 'sour'];
export const FLAVOR_KO: Record<Flavor, string> = { spicy: '매운맛', dry: '떫은맛', sweet: '단맛', bitter: '쓴맛', sour: '신맛' };
/** The counter's bins (keys 1-8). Names: the official item names, `short` for the bin label. */
export const BASE_INGREDIENTS = ['milk', 'honey', 'bread', 'cream', 'sausage', 'egg', 'cheese', 'spice'] as const;
/** Berry toppings, one per flavour (keys Q W E R T). */
export const BERRIES = ['cheri', 'chesto', 'pecha', 'rawst', 'aspear'] as const;
export const BERRY_FLAVOR: Record<Berry, Flavor> = { cheri: 'spicy', chesto: 'dry', pecha: 'sweet', rawst: 'bitter', aspear: 'sour' };
export const FLAVOR_BERRY = Object.fromEntries(Object.entries(BERRY_FLAVOR).map(([b, f]) => [f, b])) as Record<Flavor, Berry>;
/** Home-grown crops (마이 하우스's field, game/home.ts CROPS ids) and the 가공기's goods (game/home.ts RECIPES): bring some
 *  to the shift and a few premium dishes open up. */
export const FARM_CROPS = ['mushroom', 'leek', 'bamboo', 'root', 'bigmushroom', 'tartapple', 'sweetapple', 'herb', 'balm', 'syrupyapple',
  'pickle', 'jam', 'juice', 'tea', 'driedmush', 'lettuce', 'potato', 'onion', 'cucumber', 'tomato', 'basil', 'pepper', 'strawberry', 'pumpkin', 'farmcheese', 'mayo', 'butter', 'wheat', 'flour'] as const;
export type BaseIngredient = typeof BASE_INGREDIENTS[number];
export type Berry = typeof BERRIES[number];
export type FarmCrop = typeof FARM_CROPS[number];
export type Ingredient = BaseIngredient | Berry | FarmCrop;
/** Every ingredient id the café knows (its icon: public/cafe/<id>.png where `ICONED` has it, tools/cafe.py). */
export const CAFE_INGREDIENTS: Ingredient[] = [...BASE_INGREDIENTS, ...BERRIES, ...FARM_CROPS];
export const ICONED = new Set<Ingredient>([...BASE_INGREDIENTS, ...BERRIES, ...FARM_CROPS]);
export const INGREDIENT_KO: Record<Ingredient, { name: string; short: string }> = {
  milk: { name: '튼튼밀크', short: '밀크' }, honey: { name: '달콤한꿀', short: '꿀' }, bread: { name: '식빵', short: '식빵' },
  cream: { name: '신선한크림', short: '크림' }, sausage: { name: '탱글탱글부어스트', short: '부어스트' }, egg: { name: '삶은알', short: '삶은알' },
  cheese: { name: '튼튼치즈', short: '치즈' }, spice: { name: '스파이스세트', short: '스파이스' },
  cheri: { name: '버치열매', short: '버치' }, chesto: { name: '유루열매', short: '유루' }, pecha: { name: '복슝열매', short: '복슝' },
  rawst: { name: '복분열매', short: '복분' }, aspear: { name: '배리열매', short: '배리' },
  mushroom: { name: '작은버섯', short: '작은버섯' }, leek: { name: '대파', short: '대파' }, bamboo: { name: '작은죽순', short: '죽순' },
  root: { name: '힘의뿌리', short: '뿌리' }, bigmushroom: { name: '큰버섯', short: '큰버섯' }, tartapple: { name: '새콤한사과', short: '새콤사과' },
  sweetapple: { name: '달콤한사과', short: '달콤사과' }, herb: { name: '부활초', short: '부활초' }, balm: { name: '향기버섯', short: '향기버섯' },
  syrupyapple: { name: '꿀맛사과', short: '꿀맛사과' },
  pickle: { name: '대파절임', short: '대파절임' }, jam: { name: '사과잼', short: '사과잼' }, juice: { name: '꿀사과주스', short: '주스' },
  tea: { name: '허브차', short: '허브차' }, driedmush: { name: '말린버섯', short: '말린버섯' },
  lettuce: { name: '양상추', short: '양상추' }, potato: { name: '감자', short: '감자' }, onion: { name: '양파', short: '양파' },
  cucumber: { name: '오이', short: '오이' }, tomato: { name: '토마토', short: '토마토' }, basil: { name: '바질', short: '바질' },
  pepper: { name: '파프리카', short: '파프리카' }, strawberry: { name: '딸기', short: '딸기' },
  pumpkin: { name: '호박', short: '호박' },
  farmcheese: { name: '목장치즈', short: '목장치즈' }, mayo: { name: '럭키마요', short: '마요' }, butter: { name: '모모버터', short: '버터' },
  wheat: { name: '밀', short: '밀' }, flour: { name: '밀가루', short: '밀가루' },
};
export const isBerry = (i: string): i is Berry => (BERRIES as readonly string[]).includes(i);
export const isCrop = (i: string): i is FarmCrop => (FARM_CROPS as readonly string[]).includes(i);

// ── natures → flavours (the main games: the raised stat's flavour is liked, the lowered one's disliked) ─────────────
const STAT_FLAVOR = { atk: 'spicy', def: 'sour', spa: 'dry', spd: 'bitter', spe: 'sweet' } as const;
type St = keyof typeof STAT_FLAVOR;
const NATURE_STATS: Record<string, [St, St] | null> = {
  hardy: null, docile: null, serious: null, bashful: null, quirky: null,
  lonely: ['atk', 'def'], brave: ['atk', 'spe'], adamant: ['atk', 'spa'], naughty: ['atk', 'spd'],
  bold: ['def', 'atk'], relaxed: ['def', 'spe'], impish: ['def', 'spa'], lax: ['def', 'spd'],
  timid: ['spe', 'atk'], hasty: ['spe', 'def'], jolly: ['spe', 'spa'], naive: ['spe', 'spd'],
  modest: ['spa', 'atk'], mild: ['spa', 'def'], quiet: ['spa', 'spe'], rash: ['spa', 'spd'],
  calm: ['spd', 'atk'], gentle: ['spd', 'def'], sassy: ['spd', 'spe'], careful: ['spd', 'spa'],
};
export const CAFE_NATURES = Object.keys(NATURE_STATS);
/** A nature's liked and disliked flavours (null for the five neutral natures, which mind nothing). */
export function natureTaste(nature: string): { likes: Flavor; dislikes: Flavor } | null {
  const s = NATURE_STATS[nature];
  return s ? { likes: STAT_FLAVOR[s[0]], dislikes: STAT_FLAVOR[s[1]] } : null;
}

// ── the menu ──────────────────────────────────────────────────────────────────────────────────────────────────────────
export interface Dish { id: string; name: string; recipe: Ingredient[]; crop?: FarmCrop }
export const MENU: Dish[] = [
  { id: 'milk', name: '튼튼밀크', recipe: ['milk'] },
  { id: 'toast', name: '토스트', recipe: ['bread'] },
  { id: 'honeymilk', name: '허니밀크', recipe: ['milk', 'honey'] },
  { id: 'honeytoast', name: '허니토스트', recipe: ['bread', 'honey'] },
  { id: 'hotdog', name: '핫도그', recipe: ['bread', 'sausage'] },
  { id: 'eggtoast', name: '에그토스트', recipe: ['bread', 'egg'] },
  { id: 'cheesetoast', name: '치즈토스트', recipe: ['bread', 'cheese'] },
  { id: 'creambun', name: '크림빵', recipe: ['bread', 'cream'] },
  { id: 'shake', name: '밀크셰이크', recipe: ['milk', 'cream'] },
  { id: 'curry', name: '부어스트카레', recipe: ['spice', 'sausage'] },
  { id: 'cake', name: '생크림케이크', recipe: ['bread', 'cream', 'honey'] },
  { id: 'eggsand', name: '에그치즈샌드', recipe: ['bread', 'egg', 'cheese'] },
  { id: 'cheesedog', name: '치즈핫도그', recipe: ['bread', 'sausage', 'cheese'] },
  { id: 'eggcurry', name: '삶은알카레', recipe: ['spice', 'egg', 'sausage'] },
  { id: 'pudding', name: '밀크푸딩', recipe: ['milk', 'egg', 'honey'] },
  { id: 'stew', name: '크림스튜', recipe: ['milk', 'cream', 'sausage'] },
  { id: 'cheesecurry', name: '치즈카레', recipe: ['spice', 'cheese', 'milk'] },
  // premium dishes: only with home-grown crops brought along (CAFE_FARM_BONUS)
  { id: 'mushroomstew', name: '버섯크림스튜', recipe: ['milk', 'cream', 'mushroom'], crop: 'mushroom' },
  { id: 'leekcurry', name: '대파카레', recipe: ['spice', 'leek', 'sausage'], crop: 'leek' },
  { id: 'bamboocurry', name: '죽순카레', recipe: ['spice', 'bamboo'], crop: 'bamboo' },
  { id: 'roottea', name: '뿌리차', recipe: ['root', 'honey'], crop: 'root' },
  { id: 'mushroomtoast', name: '버섯치즈토스트', recipe: ['bread', 'bigmushroom', 'cheese'], crop: 'bigmushroom' },
  { id: 'applepie', name: '애플파이', recipe: ['bread', 'tartapple', 'honey'], crop: 'tartapple' },
  { id: 'appleshake', name: '사과셰이크', recipe: ['milk', 'sweetapple'], crop: 'sweetapple' },
  { id: 'herbtea', name: '허브티', recipe: ['herb', 'honey'], crop: 'herb' },
  { id: 'balmsoup', name: '향기버섯수프', recipe: ['milk', 'balm'], crop: 'balm' },
  { id: 'applecake', name: '꿀사과케이크', recipe: ['bread', 'cream', 'syrupyapple'], crop: 'syrupyapple' },
  // the 가공기's goods
  { id: 'picklesand', name: '피클치즈샌드', recipe: ['bread', 'pickle', 'cheese'], crop: 'pickle' },
  { id: 'jamtoast', name: '잼토스트', recipe: ['bread', 'jam'], crop: 'jam' },
  { id: 'applefloat', name: '사과크림소다', recipe: ['juice', 'cream'], crop: 'juice' },
  { id: 'milktea', name: '허브밀크티', recipe: ['tea', 'milk', 'honey'], crop: 'tea' },
  { id: 'mushrisotto', name: '말린버섯리소토', recipe: ['driedmush', 'cheese', 'milk'], crop: 'driedmush' },
  // 2026-12 vegetables
  { id: 'lettucesand', name: '양상추치즈샌드', recipe: ['bread', 'lettuce', 'cheese'], crop: 'lettuce' },
  { id: 'potatosoup', name: '감자수프', recipe: ['milk', 'potato'], crop: 'potato' },
  { id: 'onioncurry', name: '양파카레', recipe: ['spice', 'onion', 'sausage'], crop: 'onion' },
  { id: 'cucumbersand', name: '오이샌드', recipe: ['bread', 'cucumber'], crop: 'cucumber' },
  { id: 'tomatostew', name: '토마토스튜', recipe: ['tomato', 'sausage', 'egg'], crop: 'tomato' },
  { id: 'basiltoast', name: '바질치즈토스트', recipe: ['bread', 'basil', 'cheese'], crop: 'basil' },
  { id: 'pepperfry', name: '파프리카볶음', recipe: ['pepper', 'sausage'], crop: 'pepper' },
  { id: 'strawcake', name: '딸기케이크', recipe: ['bread', 'cream', 'strawberry'], crop: 'strawberry' },
  { id: 'pumpkinsoup', name: '호박수프', recipe: ['milk', 'cream', 'pumpkin'], crop: 'pumpkin' },
  // 목장 생산물 made at the 가공기
  { id: 'cheesepizza', name: '목장치즈피자', recipe: ['bread', 'farmcheese', 'sausage'], crop: 'farmcheese' },
  { id: 'eggmayo', name: '에그마요샌드', recipe: ['bread', 'egg', 'mayo'], crop: 'mayo' },
  { id: 'honeybutter', name: '허니버터토스트', recipe: ['bread', 'butter', 'honey'], crop: 'butter' },
  // 풍차 · 빵 (2026-12): the windmill's goods (home-baked 빵 is the café's own base 'bread')
  { id: 'wheattea', name: '보리밀차', recipe: ['milk', 'wheat'], crop: 'wheat' },
  { id: 'pancake', name: '팬케이크', recipe: ['egg', 'milk', 'flour'], crop: 'flour' },
];
export const dishOf = (id: string) => MENU.find(d => d.id === id)!;
/** Home-grown crops: each opens one premium dish that pays `mult` times a dish of its size, and is used up when served.
 *  At most `bins` crops come to one shift (the most plentiful ones), and a premium order comes `chance` of the time
 *  while the pantry still has that crop. */
export const CAFE_FARM_BONUS = {
  mult: 1.8,
  bins: 2,
  chance: 0.3,
  dish: Object.fromEntries(MENU.filter(d => d.crop).map(d => [d.crop!, d.id])) as Record<FarmCrop, string>,
};

// ── customers ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Who comes in: small, friendly Pokemon (all have battle sprites). */
export const CUSTOMERS = [
  'pikachu', 'eevee', 'jigglypuff', 'clefairy', 'togepi', 'munchlax', 'snorlax', 'swirlix', 'slurpuff', 'alcremie', 'pichu', 'teddiursa',
  'skitty', 'minccino', 'dedenne', 'yamper', 'wooloo', 'pachirisu', 'emolga', 'sylveon', 'piplup', 'bulbasaur', 'charmander', 'squirtle',
  'chikorita', 'cyndaquil', 'totodile', 'marill', 'azurill', 'rowlet', 'litten', 'popplio', 'fennekin', 'chespin', 'froakie', 'sprigatito',
  'fuecoco', 'quaxly', 'lechonk', 'pawmi', 'smoochum', 'happiny', 'audino', 'miltank', 'combee', 'cutiefly', 'applin', 'mimikyu', 'buneary',
  'spheal', 'snom', 'fidough', 'tandemaus', 'vulpix', 'growlithe', 'psyduck', 'slowpoke', 'mareep', 'hoppip', 'wooper', 'phanpy', 'cherubi',
] as const;

export interface Customer {
  uid: number;
  species: string;
  nature: string;
  dish: string;
  /** ms it will wait in all, and has waited so far */
  patience: number;
  waited: number;
}
export interface CafeState {
  seed: number;
  rng: number;
  t: number;
  seats: (Customer | null)[];
  tray: Ingredient[];
  /** the crops on hand (decremented as premium dishes are served) and the ones used so far */
  pantry: Partial<Record<FarmCrop, number>>;
  crops: FarmCrop[];
  used: Partial<Record<FarmCrop, number>>;
  nextAt: number;
  uid: number;
  earned: number;
  served: number;
  lost: number;
  liked: number;
  combo: number;
  bestCombo: number;
  over: boolean;
  /** menus served, by id (요리 도감) */
  dishes: Record<string, number>;
  /** what the 요리사 tree changes (game/chef.ts chefTune), and wrong orders forgiven so far */
  k: CafeTune;
  forgiven: number;
}
export const PLAIN: CafeTune = { patience: 1, forgive: 0, tip: 1, combo: 10, premium: 1, bins: 0, income: 1 };

export function newShift(seed = Math.floor(Math.random() * 2 ** 31), pantry?: Record<string, number>, k: CafeTune = PLAIN): CafeState {
  const have = Object.entries(pantry ?? {}).filter(([k, n]) => isCrop(k) && n > 0).sort((a, b) => b[1] - a[1]).slice(0, CAFE_FARM_BONUS.bins + k.bins);
  return {
    seed, rng: seed >>> 0, t: 0, seats: Array(SEATS).fill(null), tray: [],
    pantry: Object.fromEntries(have.map(([k, n]) => [k, Math.floor(n)])), crops: have.map(([k]) => k as FarmCrop), used: {},
    nextAt: 1500, uid: 0, earned: 0, served: 0, lost: 0, liked: 0, combo: 0, bestCombo: 0, over: false, dishes: {}, k, forgiven: 0,
  };
}
const rngOf = (s: CafeState) => { const r = new Rng(); r.state = s.rng; return r; };

/** How far into the shift (0-1). */
export const progress = (s: CafeState) => Math.min(1, s.t / SHIFT_MS);
/** ms between arrivals at that point of the shift (before jitter): 6 s at the opening, 2.4 s at closing time. */
export const arrivalGap = (f: number) => 6000 - 3600 * f;
/** How long a customer waits for a dish of n ingredients: 18 s + 2 s per ingredient at first, 9 s less by closing. */
export const patienceFor = (f: number, n: number) => Math.round(18000 - 9000 * f + 2000 * n);
/** Chances of a 1-, 2- and 3-ingredient order: short ones early, long ones late. */
export function sizeWeights(f: number): [number, number, number] {
  return [Math.max(0, 0.4 - 0.55 * f), 0.5, 0.1 + 0.65 * f];
}

/** Base price of a dish (TP): grows with its ingredients; premium dishes pay CAFE_FARM_BONUS.mult times as much. */
export function priceOf(d: Dish): number {
  const base = [0, 4, 6, 9][d.recipe.length]!;
  return Math.round(base * (d.crop ? CAFE_FARM_BONUS.mult : 1));
}

/** Crops still free for a new premium order (on hand minus orders already waiting for them). */
function cropFree(s: CafeState, c: FarmCrop) {
  const waiting = s.seats.filter(x => x && dishOf(x.dish).crop === c).length;
  return (s.pantry[c] ?? 0) - waiting;
}

function newCustomer(s: CafeState, r: Rng): Customer {
  const f = progress(s);
  const premium = s.crops.filter(c => cropFree(s, c) > 0);
  let dish: Dish;
  if (premium.length && r.chance(CAFE_FARM_BONUS.chance)) dish = dishOf(CAFE_FARM_BONUS.dish[r.pick(premium)]);
  else {
    const w = sizeWeights(f);
    const n = r.weighted([[1, w[0]], [2, w[1]], [3, w[2]]] as const);
    dish = r.pick(MENU.filter(d => !d.crop && d.recipe.length === n));
  }
  const here = new Set(s.seats.filter(Boolean).map(c => c!.species));
  let species: string = r.pick(CUSTOMERS);
  for (let i = 0; i < 4 && here.has(species); i++) species = r.pick(CUSTOMERS);
  return { uid: ++s.uid, species, nature: r.pick(CAFE_NATURES), dish: dish.id, patience: Math.round(patienceFor(f, dish.recipe.length) * s.k.patience), waited: 0 };
}

export type CafeEvent =
  | { kind: 'arrive'; seat: number; c: Customer }
  | { kind: 'leave'; seat: number; c: Customer } // ran out of patience
  | { kind: 'close' };

/** Move the shift on by dt ms. Returns what happened (for sounds and animation). */
export function tick(s: CafeState, dt: number): CafeEvent[] {
  if (s.over) return [];
  const ev: CafeEvent[] = [];
  s.t = Math.min(SHIFT_MS, s.t + Math.max(0, dt));
  s.seats.forEach((c, i) => {
    if (!c) return;
    c.waited += dt;
    if (c.waited >= c.patience) { s.seats[i] = null; s.lost++; s.combo = 0; ev.push({ kind: 'leave', seat: i, c }); }
  });
  if (s.t >= SHIFT_MS) { s.over = true; s.seats = Array(SEATS).fill(null); ev.push({ kind: 'close' }); return ev; }
  if (s.t >= s.nextAt) {
    const r = rngOf(s);
    const free = s.seats.map((c, i) => (c ? -1 : i)).filter(i => i >= 0);
    if (!free.length) s.nextAt = s.t + 800; // everyone is seated: the next one waits at the door
    else {
      const seat = r.pick(free);
      const c = newCustomer(s, r);
      s.seats[seat] = c;
      ev.push({ kind: 'arrive', seat, c });
      s.nextAt = s.t + arrivalGap(progress(s)) * (0.8 + 0.4 * r.next());
    }
    s.rng = r.state;
  }
  return ev;
}

/** Put an ingredient on the tray. False if it can't go (tray full, a second berry, a crop not brought along). */
export function addToTray(s: CafeState, i: Ingredient): boolean {
  if (s.over || s.tray.length >= TRAY_MAX) return false;
  if (isBerry(i) && s.tray.some(isBerry)) return false;
  if (isCrop(i) && (!s.crops.includes(i) || (s.pantry[i] ?? 0) <= s.tray.filter(x => x === i).length)) return false;
  if (!isBerry(i) && s.tray.filter(x => !isBerry(x)).length >= 3) return false;
  s.tray.push(i);
  return true;
}
export const clearTray = (s: CafeState) => { s.tray = []; };
/** The tray's dish part (berries aside), sorted. */
const key = (a: readonly Ingredient[]) => a.filter(x => !isBerry(x)).slice().sort().join('+');
/** The tray makes this customer's dish (a berry on top or not). */
export const trayFits = (tray: readonly Ingredient[], c: Customer) => tray.filter(isBerry).length <= 1 && key(tray) === key(dishOf(c.dish).recipe);
/** The tray's ingredients so far all belong in this dish (for the bubbles' ticks). */
export function trayTowards(tray: readonly Ingredient[], c: Customer): boolean {
  const need = dishOf(c.dish).recipe.slice();
  for (const x of tray) { if (isBerry(x)) continue; const k = need.indexOf(x); if (k < 0) return false; need.splice(k, 1); }
  return true;
}

export interface Pay { price: number; speed: number; taste: number; combo: number; total: number; mood: 'liked' | 'disliked' | 'plain' }
/** What a correct serve pays: price + speed tip (up to 60% of the price, by patience left) + taste tip (a liked berry
 *  +50% of the price, any berry for a neutral nature +15%; a disliked berry keeps only 30% of the tips), all times
 *  the combo bonus (+4% for each correct serve in a row before this one, up to +40%). */
export function payFor(c: Customer, berry: Berry | null, combo: number, k: CafeTune = PLAIN): Pay {
  const d = dishOf(c.dish);
  const price = Math.round(priceOf(d) * (d.crop ? k.premium : 1));
  const left = Math.max(0, 1 - c.waited / c.patience);
  let speed = price * 0.6 * left * k.tip, taste = 0;
  const t = natureTaste(c.nature);
  let mood: Pay['mood'] = 'plain';
  if (berry) {
    const fl = BERRY_FLAVOR[berry];
    if (!t) { taste = price * 0.15; mood = 'liked'; }
    else if (fl === t.likes) { taste = price * 0.5; mood = 'liked'; }
    else if (fl === t.dislikes) { speed *= 0.3; mood = 'disliked'; }
  }
  const mult = 1 + Math.min(k.combo, combo) * 0.04;
  const total = Math.round((price + speed + taste) * mult * k.income);
  return { price, speed: Math.round(speed), taste: Math.round(taste), combo: mult, total, mood };
}

export type ServeResult = { ok: true; pay: Pay; c: Customer } | { ok: false; c: Customer | null; why: 'empty' | 'wrong' | 'forgiven' | 'nobody' };
/** Serve the tray to the customer on that seat. A wrong dish sends the customer away and breaks the combo. */
export function serve(s: CafeState, seat: number): ServeResult {
  const c = s.seats[seat] ?? null;
  if (s.over || !c) return { ok: false, c: null, why: 'nobody' };
  if (!s.tray.length) return { ok: false, c, why: 'empty' };
  // 다시 해 드릴게요: the first wrong dish of a shift only empties the tray
  if (!trayFits(s.tray, c) && s.forgiven < s.k.forgive) { s.forgiven++; s.tray = []; return { ok: false, c, why: 'forgiven' }; }
  s.seats[seat] = null;
  if (!trayFits(s.tray, c)) { s.tray = []; s.lost++; s.combo = 0; return { ok: false, c, why: 'wrong' }; }
  const berry = (s.tray.find(isBerry) as Berry | undefined) ?? null;
  const pay = payFor(c, berry, s.combo, s.k);
  s.dishes[c.dish] = (s.dishes[c.dish] ?? 0) + 1;
  const crop = dishOf(c.dish).crop;
  if (crop) { s.pantry[crop] = (s.pantry[crop] ?? 0) - 1; s.used[crop] = (s.used[crop] ?? 0) + 1; }
  s.tray = [];
  s.earned += pay.total; s.served++; s.combo++; s.bestCombo = Math.max(s.bestCombo, s.combo);
  if (pay.mood === 'liked' && natureTaste(c.nature)) s.liked++;
  return { ok: true, pay, c };
}
/** The seat the tray fits best: the chosen one if it fits, else the fitting customer with the least patience left. */
export function bestSeatFor(s: CafeState, prefer: number): number {
  const fits = s.seats.map((c, i) => (c && trayFits(s.tray, c) ? i : -1)).filter(i => i >= 0);
  if (fits.includes(prefer)) return prefer;
  fits.sort((a, b) => (s.seats[a]!.patience - s.seats[a]!.waited) - (s.seats[b]!.patience - s.seats[b]!.waited));
  return fits[0] ?? -1;
}
/** Close early (영업 마치기): the customers leave, what was earned stays. */
export function closeShift(s: CafeState) { s.over = true; s.seats = Array(SEATS).fill(null); s.tray = []; }
