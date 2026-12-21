// 타워 대장간: the smith's trade, a TP side job. Ores from the mine's veins (곡괭이, game/mine.ts), digging or the smith's stock, a three-step
// forging minigame (heat, hammer, quench) whose score sets the grade, goods sold for TP or delivered to daily orders.
// Prices are a tenth of the old story-money ones. State: meta.works.forge.
// Every smith level gives one skill point for the skill tree (SKILLS: craft / ore / trade branches), reset for TP.
// The counter buys a limited number of goods a day (SELL_PER_DAY), so bought ore can't be turned into TP without end.
import type { Meta } from './types';
import { addTp, today, tpText } from './tp';
import { noteStat } from './stats';
import { levelOf } from './forgeLevel';
import { gainXp, ranksOf, PROF_TITLES, type Ranks } from './skills';
import { itemName } from './items';
import { DECOR, homeOf } from './home';

export type Ore = 'iron' | 'copper' | 'coal' | 'gold' | 'silver' | 'gem';
/** Silver and gems come only from digging in the 지하 발굴장 (game/dig.ts). */
export const ORES: Record<Ore, { name: string; price?: number }> = {
  iron: { name: '철광석', price: 25 }, copper: { name: '구리광석', price: 30 }, coal: { name: '석탄', price: 10 }, gold: { name: '금광석' },
  silver: { name: '은광석' }, gem: { name: '보석 원석' },
};

export interface Recipe {
  id: string; name: string; desc: string; needs: Partial<Record<Ore, number>>;
  price: number; level: number;
  heat: [number, number];   // the temperature band to hold (0-100)
  strikes: number;           // hammer blows
  key?: boolean;             // a tool for you, made once (not sold)
  held?: string;             // a held item for your box Pokémon (goes to the item bag; better work, more of them)
  decor?: string;            // a piece of furniture for 마이 하우스 (game/home.ts DECOR; goes to the house's furniture)
  tool?: ToolId; tier?: number; // a tool upgrade (TOOLS), made only from the 도구 tab
  icon?: string;             // the picture in public/forge/goods (default: the recipe id)
}
export const RECIPES: Recipe[] = [
  { id: 'nails', name: '쇠못 묶음', desc: '집 짓는 데 쓰는 못. 대장일의 첫걸음.', needs: { iron: 1, coal: 1 }, price: 60, level: 0, heat: [55, 75], strikes: 5 },
  { id: 'bell', name: '청동 방울', desc: '광장 축제 때 흔드는 방울. 맑은 소리가 나야 제값을 받는다.', needs: { copper: 2, coal: 1 }, price: 150, level: 0, heat: [45, 65], strikes: 6 },
  { id: 'sickle', name: '쇠 낫', desc: '농사꾼의 낫. 날이 고르게 서야 한다.', needs: { iron: 2, coal: 1 }, price: 220, level: 1, heat: [60, 80], strikes: 7 },
  { id: 'mirror', name: '청동 거울', desc: '타워 로비에 걸린 오래된 거울을 본뜬다. 뒷면 무늬까지 새겨야 한다.', needs: { copper: 3, coal: 2 }, price: 450, level: 2, heat: [50, 68], strikes: 9 },
  { id: 'silverbell', name: '은방울', desc: '발굴장에서 캔 은으로 만든 방울. 소리가 오래 남는다.', needs: { silver: 2, coal: 1 }, price: 320, level: 1, heat: [48, 66], strikes: 7 },
  { id: 'hairpin', name: '보석 비녀', desc: '은 비녀에 보석을 박는다. 손이 떨리면 보석이 깨진다.', needs: { silver: 1, gem: 1, coal: 1 }, price: 650, level: 2, heat: [44, 60], strikes: 9 },
  { id: 'jewel', name: '금 장신구', desc: '금과 구리를 엮은 장신구. 가장 섬세한 일이다.', needs: { gold: 1, copper: 1, coal: 1 }, price: 800, level: 3, heat: [40, 58], strikes: 10 },
  { id: 'crown', name: '금관', desc: '배틀 시설 우승 기념 금관. 금과 보석, 그리고 명장의 손이 있어야 한다.', needs: { gold: 2, gem: 2, silver: 1, coal: 2 }, price: 1800, level: 4, heat: [42, 56], strikes: 12 },
  // Held items (지닌 물건 단조): into the item bag, HELD_COUNT[grade] of them.
  { id: 'f_hardstone', name: '딱딱한돌', desc: '쇠를 품은 단단한 돌. 바위 기술의 위력이 오른다.', needs: { iron: 2, coal: 1 }, price: 0, level: 1, heat: [58, 76], strikes: 7, held: 'hardstone' },
  { id: 'f_magnet', name: '자석', desc: '쇠와 구리를 감아 만든 자석. 전기 기술의 위력이 오른다.', needs: { iron: 2, copper: 2, coal: 1 }, price: 0, level: 1, heat: [52, 70], strikes: 8, held: 'magnet' },
  { id: 'f_sharpbeak', name: '예리한부리', desc: '보석으로 끝을 세운 부리. 비행 기술의 위력이 오른다.', needs: { iron: 1, gem: 1, coal: 1 }, price: 0, level: 2, heat: [50, 66], strikes: 9, held: 'sharpbeak' },
  { id: 'f_metalcoat', name: '금속코트', desc: '은으로 두른 얇은 막. 강철 기술의 위력이 오른다.', needs: { iron: 3, silver: 1, coal: 1 }, price: 0, level: 2, heat: [54, 70], strikes: 9, held: 'metalcoat' },
  { id: 'f_dragonfang', name: '용의이빨', desc: '금과 보석으로 깎은 송곳니. 드래곤 기술의 위력이 오른다.', needs: { gem: 2, gold: 1, coal: 1 }, price: 0, level: 3, heat: [44, 58], strikes: 11, held: 'dragonfang' },
  ...([
    ['charcoal', '석탄을 오래 구워 굳힌 숯. 불꽃 기술의 위력이 오른다.', { coal: 4 }, 1, [60, 80], 6],
    ['ironball', '쇠를 통째로 두드려 만든 무거운 공. 지니면 느려지고 땅에 붙는다.', { iron: 4, coal: 1 }, 2, [62, 80], 8],
    ['silverpowder', '은을 곱게 갈아 낸 가루. 벌레 기술의 위력이 오른다.', { silver: 2, coal: 1 }, 2, [46, 62], 8],
    ['rockyhelmet', '쇠와 구리로 가시를 세운 투구. 접촉한 상대가 다친다.', { iron: 3, copper: 2, coal: 1 }, 3, [56, 72], 10],
    ['mysticwater', '은 그릇에 보석을 담아 굳힌 물방울. 물 기술의 위력이 오른다.', { gem: 1, silver: 1, coal: 1 }, 3, [44, 60], 10],
    ['widelens', '구리 테에 보석을 갈아 끼운 렌즈. 기술의 명중률이 오른다.', { gem: 1, copper: 2, coal: 1 }, 4, [46, 60], 11],
    ['scopelens', '보석 두 알을 겹친 렌즈. 급소에 맞히기 쉬워진다.', { gem: 2, copper: 1, coal: 1 }, 4, [44, 58], 11],
    ['kingsrock', '금에 보석을 박은 왕관 모양 돌. 상대를 풀죽게 할 때가 있다.', { gold: 1, gem: 1, coal: 1 }, 5, [42, 56], 12],
    ['choicespecs', '은테에 보석 알을 끼운 안경. 특수공격이 오르지만 한 기술만 쓸 수 있다.', { gem: 2, gold: 1, silver: 1, coal: 2 }, 6, [40, 54], 13],
    ['lifeorb', '금으로 감싼 보석 구슬. 기술의 위력이 오르지만 쓸 때마다 HP가 준다.', { gem: 3, gold: 2, coal: 2 }, 8, [38, 52], 14],
    ['heavydutyboots', '쇠 징을 박은 두꺼운 장화. 깔아 둔 함정의 피해를 받지 않는다.', { iron: 3, copper: 1, coal: 2 }, 5, [56, 72], 11],
    ['safetygoggles', '구리 테에 얇은 보석을 끼운 고글. 날씨와 가루 기술을 막는다.', { copper: 2, gem: 1, coal: 1 }, 4, [48, 62], 10],
    ['protectivepads', '쇠 비늘을 엮은 보호대. 접촉해도 상대 특성·도구의 효과를 받지 않는다.', { iron: 2, silver: 1, coal: 1 }, 4, [52, 68], 10],
    ['bindingband', '구리로 감은 조임 띠. 조이기 기술의 피해가 커진다.', { copper: 3, coal: 1 }, 3, [50, 66], 9],
    ['metalpowder', '은과 쇠를 곱게 간 가루. 메타몽의 방어가 오른다.', { iron: 1, silver: 1, coal: 1 }, 2, [50, 66], 8],
  ] as [string, string, Recipe['needs'], number, [number, number], number][]).map(([held, desc, needs, level, heat, strikes]): Recipe =>
    ({ id: 'f_' + held, name: itemName(held), desc, needs, price: 0, level, heat, strikes, held })),
  // Furniture for 마이 하우스 (the secret base decorations that look forged): into the house's furniture.
  ...([
    ['hard_chair', '쇠를 구부려 만든 딱딱한 의자.', { iron: 3, coal: 1 }, 2, [56, 74], 8],
    ['heavy_chair', '쇠판을 두드려 짠 묵직한 의자. 누가 앉아도 끄떡없다.', { iron: 4, coal: 2 }, 3, [58, 76], 9],
    ['camp_chair', '구리 다리를 접는 캠프 의자.', { copper: 3, iron: 1, coal: 1 }, 3, [50, 66], 9],
    ['small_desk', '쇠 테두리를 두른 작은 책상.', { iron: 3, copper: 1, coal: 2 }, 4, [54, 70], 10],
    ['solid_board', '쇠띠로 묶은 튼튼한 판자.', { iron: 2, coal: 1 }, 1, [58, 76], 7],
    ['brick_chair', '불에 구운 벽돌을 쇠로 엮은 의자.', { iron: 2, copper: 2, coal: 2 }, 5, [60, 78], 10],
  ] as [string, string, Recipe['needs'], number, [number, number], number][]).map(([k, desc, needs, level, heat, strikes]): Recipe =>
    ({ id: 'd_' + k, name: DECOR['decor_' + k]?.name ?? k, desc, needs, price: 0, level, heat, strikes, decor: 'decor_' + k })),
];

// --- tools: the smith upgrades the player's own tools (owner's call, 2026-12). Each upgrade is a forging of its own
// (any grade does), paid in TP and ore. 곡괭이: the mine (veins and walls); 물뿌리개: 마이 하우스 (game/home.ts CANS). ---
export type ToolId = 'pickaxe' | 'can' | 'hoe' | 'reel';
export interface ToolTier { name: string; needs: Recipe['needs']; tp: number; level: number; heat: [number, number]; strikes: number; icon: string; what: string }
export const TOOLS: Record<ToolId, { name: string; base: string; tiers: ToolTier[] }> = {
  pickaxe: { name: '곡괭이', base: '낡은 곡괭이', tiers: [
    { name: '강철 곡괭이', needs: { iron: 5, coal: 3 }, tp: 3000, level: 3, heat: [58, 76], strikes: 9, icon: 't_pickaxe', what: '광맥의 맞는 구간이 넓어지고, 벽을 덜 무너뜨린다' },
    { name: '금 곡괭이', needs: { gold: 2, iron: 4, coal: 3 }, tp: 9000, level: 7, heat: [48, 64], strikes: 11, icon: 't_pickaxe', what: '광맥이 끝날 때 광석을 하나 더 캔다' },
    { name: '명장의 곡괭이', needs: { gem: 2, gold: 3, silver: 2, coal: 4 }, tp: 20000, level: 12, heat: [42, 56], strikes: 13, icon: 't_pickaxe', what: '광맥이 한 번 더 버티고, 벽을 훨씬 덜 무너뜨린다' },
  ] },
  can: { name: '물뿌리개', base: '물뿌리개', tiers: [
    { name: '코덕물뿌리개', needs: { copper: 4, coal: 2 }, tp: 6000, level: 2, heat: [50, 66], strikes: 8, icon: 't_can', what: '앞으로 3칸에 물 주기 · 심기 · 수확' },
    { name: '골덕물뿌리개', needs: { gold: 2, copper: 3, coal: 3 }, tp: 18000, level: 6, heat: [44, 60], strikes: 11, icon: 't_can2', what: '앞으로 5칸에 물 주기 · 심기 · 수확' },
  ] },
  // 괭이 (home.ts HOES): tills farmland in a line; its tier lives in the house (home.ts `hoe`). The icon borrows the pickaxe's.
  hoe: { name: '괭이', base: '괭이', tiers: [
    { name: '구리괭이', needs: { copper: 4, coal: 2 }, tp: 5000, level: 2, heat: [52, 68], strikes: 8, icon: 't_pickaxe', what: '앞으로 3칸을 한 번에 간다' },
    { name: '황금괭이', needs: { gold: 2, copper: 3, coal: 3 }, tp: 15000, level: 6, heat: [44, 60], strikes: 11, icon: 't_pickaxe', what: '앞으로 5칸을 한 번에 간다' },
  ] },
  // 낚싯대 릴 (games/fishing.ts gearTune): read by the fishing bar
  reel: { name: '낚싯대 릴', base: '기본 릴', tiers: [
    { name: '강철 릴', needs: { iron: 4, copper: 2, coal: 2 }, tp: 4000, level: 3, heat: [56, 72], strikes: 9, icon: 't_reel', what: '초록 막대가 조금 커지고, 놓쳤을 때 게이지가 덜 준다' },
    { name: '금 릴', needs: { gold: 2, iron: 3, coal: 3 }, tp: 12000, level: 7, heat: [48, 64], strikes: 11, icon: 't_reel', what: '초록 막대가 더 커지고, 게이지가 더 버틴다' },
    { name: '명장의 릴', needs: { gem: 1, gold: 2, silver: 2, coal: 3 }, tp: 24000, level: 11, heat: [42, 56], strikes: 13, icon: 't_reel', what: '초록 막대가 더욱 커지고, 더 멀리 던진다' },
  ] },
};
export const TOOL_IDS = Object.keys(TOOLS) as ToolId[];
/** The tier a tool is at (0 = the one you start with). The can's tier lives in the house (home.ts `can`). */
export function toolTier(meta: Meta, t: ToolId): number {
  if (t === 'can') return meta.home?.can ?? 0;
  if (t === 'hoe') return meta.home?.hoe ?? 0;
  return forgeOf(meta).tools?.[t] ?? 0;
}
/** The forging that makes tier `tier` (1-based) of a tool. */
export function toolRecipe(t: ToolId, tier: number): Recipe | null {
  const d = TOOLS[t].tiers[tier - 1];
  if (!d) return null;
  return { id: `t_${t}_${tier}`, name: d.name, desc: d.what, needs: d.needs, price: 0, level: d.level, heat: d.heat, strikes: d.strikes, tool: t, tier, icon: d.icon };
}
/** Why the next tier can't be made now, or null. */
export function toolBlock(meta: Meta, t: ToolId): string | null {
  const tier = toolTier(meta, t) + 1, r = toolRecipe(t, tier), f = forgeOf(meta);
  if (!r) return '가장 좋은 것이에요.';
  if (t === 'pickaxe' && !(meta.works?.flags ?? []).includes('pickaxe')) return '먼저 곡괭이를 받아야 해요.';
  if (t === 'reel' && !meta.tackle?.rod) return '먼저 낚시의 집에서 낚싯대를 사야 해요.';
  if (levelOf(f.xp) < r.level) return `대장장이 레벨 ${r.level + 1}부터 만들 수 있어요.`;
  if (!canMake(f, r)) return '광석이 모자라요.';
  if ((meta.tp ?? 0) < TOOLS[t].tiers[tier - 1]!.tp) return 'TP가 모자라요.';
  return null;
}
/** Start the upgrade: the fee is paid now (the forging then can't be dodged); the ores go when it is done. */
export function startTool(meta: Meta, t: ToolId): Recipe | null {
  if (toolBlock(meta, t)) return null;
  const tier = toolTier(meta, t) + 1, r = toolRecipe(t, tier)!;
  addTp(meta, -TOOLS[t].tiers[tier - 1]!.tp, 'forge');
  startCraft(meta, r);
  return r;
}
function applyTool(meta: Meta, r: Recipe) {
  if (!r.tool || !r.tier) return;
  if (r.tool === 'can') {
    const h = homeOf(meta);
    h.can = Math.max(h.can, r.tier);
  } else if (r.tool === 'hoe') {
    const h = homeOf(meta);
    h.hoe = Math.max(h.hoe ?? 0, r.tier);
  } else {
    const f = forgeOf(meta);
    f.tools = { ...(f.tools ?? {}), [r.tool]: Math.max(f.tools?.[r.tool] ?? 0, r.tier) };
  }
}
/** Any recipe by id, tool upgrades included. */
export function findRecipe(id: string): Recipe | undefined {
  const m = /^t_(\w+)_(\d+)$/.exec(id);
  if (m && m[1]! in TOOLS) return toolRecipe(m[1] as ToolId, +m[2]!) ?? undefined;
  return RECIPES.find(r => r.id === id);
}

// --- the smithy itself: upgrades bought with TP (owner's call, 2026-12), each with a few steps ---
export type FacId = 'bellows' | 'anvil' | 'wheel' | 'trough' | 'shelf' | 'store';
export const FACILITIES: Record<FacId, { name: string; desc: string; prices: number[]; level: number[] }> = {
  bellows: { name: '가죽 풀무', desc: '바람이 세져 쇠가 빨리 달궈진다', prices: [3000, 8000, 20000], level: [0, 4, 8] },
  anvil: { name: '큰 모루', desc: '모루가 열을 품어 쇠가 천천히 식는다', prices: [4000, 10000, 24000], level: [2, 5, 9] },
  wheel: { name: '물 숫돌', desc: '숫돌에 물이 흘러 날이 덜 달궈진다', prices: [4000, 10000, 24000], level: [2, 5, 9] },
  trough: { name: '큰 물통', desc: '담금질 때 맞출 색이 넓어진다', prices: [3000, 9000], level: [0, 6] },
  shelf: { name: '진열대', desc: '판매대가 하루에 15개씩 더 사 준다', prices: [5000, 12000, 30000], level: [2, 6, 10] },
  store: { name: '석탄 창고', desc: '석탄이 눅눅해지지 않아 아낄 때가 있다 (단계마다 10%)', prices: [5000, 15000], level: [3, 8] },
};
export const FAC_IDS = Object.keys(FACILITIES) as FacId[];
export type Fac = Partial<Record<FacId, number>>;
export const facOf = (meta: Meta): Fac => forgeOf(meta).fac ?? {};
/** Why the next step of a facility can't be bought, or null. */
export function facBlock(meta: Meta, id: FacId): string | null {
  const lv = facOf(meta)[id] ?? 0, d = FACILITIES[id];
  if (lv >= d.prices.length) return '다 고쳤어요.';
  if (levelOf(forgeOf(meta).xp) < d.level[lv]!) return `대장장이 레벨 ${d.level[lv]! + 1}부터`;
  if ((meta.tp ?? 0) < d.prices[lv]!) return 'TP가 모자라요.';
  return null;
}
export function buyFac(meta: Meta, id: FacId): boolean {
  if (facBlock(meta, id)) return false;
  const f = forgeOf(meta), lv = f.fac?.[id] ?? 0;
  addTp(meta, -FACILITIES[id].prices[lv]!, 'forge');
  f.fac = { ...(f.fac ?? {}), [id]: lv + 1 };
  return true;
}
export const recipe = (id: string) => RECIPES.find(r => r.id === id)!;
/** How many held items one forging gives, by grade. */
export const HELD_COUNT = [1, 1, 2, 3];

/** Smith level from experience: what you may make, and one skill point per level. */
export { levelOf, nextLevelAt } from './forgeLevel'; // (own file: achievements.ts reads it without loading the recipes)
export const LEVEL_NAME = PROF_TITLES.smith;

// The smithy's skills live in game/skills.ts (tree 'smith'); `Ranks` = what was learnt there.
const rank = (sk: Ranks, id: string) => sk[id] ?? 0;
/** The smith's ranks (game/skills.ts). */
export const smithSkills = (meta: Meta): Ranks => ranksOf(meta, 'smith');
/** The minigame's knobs after skills. */
export function tuning(sk: Ranks, fac: Fac = {}) {
  return {
    heatPad: 3 * rank(sk, 'bellows'), heatUp: (rank(sk, 'blaze') ? 1.25 : 1) * (1 + 0.12 * (fac.bellows ?? 0)),
    anvilCool: (1 - 0.15 * rank(sk, 'keepheat')) * (1 - 0.1 * (fac.anvil ?? 0)),
    hammerSpeed: 1 - 0.15 * rank(sk, 'steady'), hitTol: 0.18 + 0.06 * rank(sk, 'eye'),
    quenchPad: 3 * rank(sk, 'quench') + 2 * (fac.trough ?? 0), airCool: 1 - 0.1 * rank(sk, 'quench'), grindPad: 0.03 * rank(sk, 'whet'),
    edgeHeat: 1 - 0.15 * (fac.wheel ?? 0),
    masterAt: 85 - 4 * rank(sk, 'master'),
  };
}
/** The minigame's knobs for this save: skills and the smithy's upgrades. */
export const smithTuning = (meta: Meta) => tuning(smithSkills(meta), facOf(meta));
export type Tuning = ReturnType<typeof tuning>;

export const GRADES = ['보통', '좋음', '훌륭함', '명품'];
export const gradeOf = (q: number, masterAt = 85) => (q >= masterAt ? 3 : q >= 65 ? 2 : q >= 40 ? 1 : 0);
const MULT = [0.7, 1, 1.4, 2];
/** A piece's worth before the counter's cut: orders and repairs pay from this. */
export const worth = (r: Recipe, g: number) => r.price * MULT[g]!;
/** The counter pays a third-ish of a piece's worth (owner's call, 2026-12: bought ore made it the best TP source by far). */
export const COUNTER_CUT = 0.35;
export const salePrice = (r: Recipe, g: number, sk: Ranks = {}) => Math.round(worth(r, g) * COUNTER_CUT * (1 + 0.08 * rank(sk, 'haggle')));
/** Goods the counter buys a day (ten times the first numbers, owner's call). */
export const SELL_PER_DAY = 60;
export const SELL_PER_REGULARS = 30;
export const sellsPerDay = (sk: Ranks, fac: Fac = {}) => SELL_PER_DAY + SELL_PER_REGULARS * rank(sk, 'regulars') + 15 * (fac.shelf ?? 0);
export const sellsLeft = (f: ForgeState, sk: Ranks) => sellsPerDay(sk, f.fac) - (f.sold?.day === today() ? f.sold.n : 0);
export const heldCount = (sk: Ranks, g: number) => HELD_COUNT[g] + rank(sk, 'bulk');
export const oreCost = (sk: Ranks, o: Ore) => Math.round((ORES[o].price ?? 0) * (1 - 0.1 * rank(sk, 'discount')));

export interface ForgeState {
  ore: Partial<Record<Ore, number>>; xp: number; goods: { id: string; g: number }[]; orders?: { day: number; done: number[] };
  sold?: { day: number; n: number };
  /** A piece on the anvil (set when the minigame starts): a reload before it is settled finishes it at the lowest quality,
   *  so reloading can never re-roll a grade (settleForge). */
  pending?: { recipe: string; repair?: number; day: number };
  /** Tool tiers made here (the can's is the house's), the smithy's upgrades, the big commission (CommissionState). */
  tools?: Partial<Record<ToolId, number>>; fac?: Fac; big?: BigState;
}
export function forgeOf(meta: Meta): ForgeState {
  const a = (meta.works ??= {});
  return (a.forge ??= { ore: {}, xp: 0, goods: [] });
}
export const canMake = (f: ForgeState, r: Recipe) => Object.entries(r.needs).every(([o, n]) => (f.ore[o as Ore] ?? 0) >= (n ?? 0));

/** The minigame starts: note the piece (settled at the lowest quality if the page goes away before it ends). */
export function startCraft(meta: Meta, r: Recipe, repair?: number) {
  forgeOf(meta).pending = { recipe: r.id, ...(repair !== undefined ? { repair } : {}), day: today() };
}
/** A piece left on the anvil by a reload or a crash: finished at the lowest quality (a repair: that day only). */
export function settleForge(meta: Meta): string | null {
  const f = forgeOf(meta), p = f.pending;
  if (!p) return null;
  delete f.pending;
  if (p.repair !== undefined) {
    if (p.day !== today()) return null;
    const { pay } = finishRepair(meta, p.repair, 0);
    return pay ? `중단된 수리를 마무리했다. 사례로 ${tpText(pay)}를 받았다.` : null;
  }
  const r = findRecipe(p.recipe);
  if (!r || !canMake(f, r) || (r.key && (meta.works?.flags ?? []).includes(r.id))) return null;
  finishCraft(meta, r, 0, () => 1);
  return `중단된 ${r.name} 작업을 마무리했다. (${GRADES[0]})`;
}

/** Take the ores, add the result (a tool sets its flag instead), gain experience. */
export function finishCraft(meta: Meta, r: Recipe, q: number, rnd = Math.random): { g: number; levelUp: boolean; savedCoal: boolean; n: number } {
  const f = forgeOf(meta), sk = smithSkills(meta);
  delete f.pending;
  const savedCoal = !!r.needs.coal && rnd() < 0.25 * rank(sk, 'thrifty') + 0.1 * (f.fac?.store ?? 0);
  for (const [o, n] of Object.entries(r.needs)) if (!(o === 'coal' && savedCoal)) f.ore[o as Ore] = (f.ore[o as Ore] ?? 0) - (n ?? 0);
  const g = gradeOf(q, tuning(sk).masterAt);
  const levelUp = gainXp(meta, 'smith', 1 + g) > 0;
  noteStat(meta, 'forge');
  if (g === GRADES.length - 1) noteStat(meta, 'forgeTop');
  if (r.tool) applyTool(meta, r);
  else if (r.decor) {
    const h = homeOf(meta);
    h.decor[r.decor] = (h.decor[r.decor] ?? 0) + 1;
  } else if (r.key) {
    const a = (meta.works ??= {});
    a.flags = [...new Set([...(a.flags ?? []), r.id])];
  } else if (r.held) {
    const bag = (meta.itemBag ??= {});
    bag[r.held] = (bag[r.held] ?? 0) + heldCount(sk, g);
  } else f.goods.push({ id: r.id, g });
  return { g, levelUp, savedCoal, n: r.held ? heldCount(sk, g) : 1 };
}

export function sell(meta: Meta, i: number): number {
  const f = forgeOf(meta), sk = smithSkills(meta);
  const it = f.goods[i];
  if (!it || sellsLeft(f, sk) <= 0) return 0;
  const p = salePrice(recipe(it.id), it.g, sk);
  f.goods.splice(i, 1);
  const day = today();
  f.sold = { day, n: (f.sold?.day === day ? f.sold.n : 0) + 1 };
  addTp(meta, p, 'forge');
  return p;
}

/** Today's three orders and two repair jobs from the townsfolk (the same for everyone on a day; better pay than the counter). */
const CLIENTS = ['석공 재혁', '타워 관리인', '광장 상인', '배틀 시설 접수원', '게임코너 사장', '연구소 조수', '마트 점원'];
/** repair: bring-your-own-blade jobs (수리 의뢰) done at the grindstone, no goods needed. */
export interface Order { recipe: string; min: number; reward: number; client: string; repair?: boolean }
const REPAIRABLE = ['nails', 'sickle', 'bell', 'mirror', 'silverbell'];
export function ordersFor(day: number, level: number): Order[] {
  const pool = RECIPES.filter(r => !r.key && !r.held && r.level <= Math.max(1, level));
  let s = day * 2654435761 >>> 0;
  const rnd = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
  return [0, 1, 2].map(() => {
    const r = pool[Math.floor(rnd() * pool.length)];
    const min = Math.floor(rnd() * 3);
    return { recipe: r.id, min, reward: Math.round((Math.round(worth(r, min)) * 1.8 + 30)), client: CLIENTS[Math.floor(rnd() * CLIENTS.length)] };
  }).concat([0, 1].map(() => {
    const ids = REPAIRABLE.filter(id => recipe(id).level <= Math.max(1, level));
    const r = recipe(ids[Math.floor(rnd() * ids.length)]);
    const min = 1 + Math.floor(rnd() * 2);
    return { recipe: r.id, min, reward: Math.round(r.price * 0.6 + 40), client: CLIENTS[Math.floor(rnd() * CLIENTS.length)], repair: true };
  }));
}
/** A repair job: grind the edge, a few hammer blows. Short of the grade asked, the client pays less. */
export const repairRecipe = (r: Recipe): Recipe => ({ ...r, strikes: Math.max(3, Math.ceil(r.strikes / 2)) });
export function finishRepair(meta: Meta, i: number, q: number): { pay: number; ok: boolean } {
  const f = forgeOf(meta), sk = smithSkills(meta);
  const p = f.pending;
  // A repair started before midnight is the job taken then (its day's list), not the new day's job at that place.
  if (p && p.day !== today() && p.repair === i) {
    delete f.pending;
    const old = ordersFor(p.day, levelOf(f.xp))[i];
    if (!old?.repair) return { pay: 0, ok: false };
    const g = gradeOf(q, tuning(sk).masterAt), ok = g >= old.min;
    const pay = ok ? orderPay(sk, old, g) : Math.round(orderPay(sk, old) * 0.4);
    if (ok) gainXp(meta, 'smith', 1);
    if (ok) noteStat(meta, 'orders');
    addTp(meta, pay, 'forge');
    return { pay, ok };
  }
  const { list, done } = ordersToday(meta);
  const o = list[i];
  delete f.pending;
  if (!o?.repair || done.includes(i)) return { pay: 0, ok: false };
  const g = gradeOf(q, tuning(sk).masterAt), ok = g >= o.min;
  const pay = ok ? orderPay(sk, o, g) : Math.round(orderPay(sk, o) * 0.4);
  f.orders!.done.push(i);
  if (ok) gainXp(meta, 'smith', 1);
  if (ok) noteStat(meta, 'orders');
  addTp(meta, pay, 'forge');
  return { pay, ok };
}
export function ordersToday(meta: Meta) {
  const f = forgeOf(meta), day = today();
  if (f.orders?.day !== day) f.orders = { day, done: [] };
  return { list: ordersFor(day, levelOf(f.xp)), done: f.orders.done };
}
/** Deliver a good for order i: of grade `g` if given (it must meet the order), else the lowest that does. */
export function deliver(meta: Meta, i: number, g?: number): number {
  const f = forgeOf(meta);
  const { list, done } = ordersToday(meta);
  const o = list[i];
  if (!o || o.repair || done.includes(i)) return 0;
  const k = f.goods.map((x, j) => ({ x, j })).filter(({ x }) => x.id === o.recipe && x.g >= o.min && (g === undefined || x.g === g))
    .sort((a, b) => a.x.g - b.x.g)[0];
  if (!k) return 0;
  f.goods.splice(k.j, 1);
  f.orders!.done.push(i);
  const pay = orderPay(smithSkills(meta), o, k.x.g);
  addTp(meta, pay, 'forge');
  noteStat(meta, 'orders');
  return pay;
}
/** What order o pays for a piece of grade g (the grade asked by default): its reward scales with the quality like the
 *  counter's prices do (MULT), so a better piece always pays more. */
export const orderPay = (sk: Ranks, o: Order, g = o.min) => Math.round(o.reward * MULT[g] / MULT[o.min] * (1 + 0.12 * rank(sk, 'word')));
export const buyOre = (meta: Meta, o: Ore, n: number): boolean => {
  const f = forgeOf(meta), price = oreCost(smithSkills(meta), o);
  if (!price || (meta.tp ?? 0) < price * n) return false;
  addTp(meta, -price * n, 'forge');
  f.ore[o] = (f.ore[o] ?? 0) + n;
  return true;
};

// --- 의뢰 게시판: one big commission at a time (several pieces of a grade), no deadline; the next one comes when it is
// delivered. The same list for everyone (by its number), sized to the smith's level when it is posted. ---
export interface BigLine { recipe: string; min: number; n: number }
export interface BigState { seq: number; lv: number; got: number[] }
const BIG_CLIENTS = ['배틀타워 관리인', '광장 축제 위원회', '도감 연구소', '게임코너 사장', '스카우트 담당자', '광산 안내인'];
export function bigFor(seq: number, lv: number): { client: string; lines: BigLine[]; pay: number } {
  let s = (seq + 1) * 2246822519 >>> 0;
  const rnd = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
  const pool = RECIPES.filter(r => !r.key && !r.held && !r.decor && r.level <= Math.max(1, lv));
  const k = 2 + (lv >= 4 && rnd() < 0.5 ? 1 : 0);
  const lines: BigLine[] = [];
  for (let i = 0; i < k; i++) {
    const r = pool[Math.floor(rnd() * pool.length)]!;
    if (lines.some(l => l.recipe === r.id)) continue;
    lines.push({ recipe: r.id, min: Math.min(2, Math.floor(rnd() * 2) + (lv >= 6 ? 1 : 0)), n: 2 + Math.floor(rnd() * 3) });
  }
  const pay = Math.round(lines.reduce((a, l) => a + worth(recipe(l.recipe), l.min) * l.n, 0) * 2.2 + 500);
  return { client: BIG_CLIENTS[Math.floor(rnd() * BIG_CLIENTS.length)]!, lines, pay };
}
/** The commission on the board (posted the first time it is looked at). */
export function bigNow(meta: Meta) {
  const f = forgeOf(meta);
  f.big ??= { seq: 0, lv: levelOf(f.xp), got: [] };
  const b = bigFor(f.big.seq, f.big.lv);
  return { ...b, got: b.lines.map((_, i) => f.big!.got[i] ?? 0) };
}
/** Hand over one piece for line i (the lowest grade that meets it). Returns the TP paid if that finished the commission. */
export function bigDeliver(meta: Meta, i: number): { ok: boolean; done: number } {
  const f = forgeOf(meta), b = bigNow(meta), l = b.lines[i];
  if (!l || b.got[i]! >= l.n) return { ok: false, done: 0 };
  const k = f.goods.map((x, j) => ({ x, j })).filter(({ x }) => x.id === l.recipe && x.g >= l.min).sort((a, c) => a.x.g - c.x.g)[0];
  if (!k) return { ok: false, done: 0 };
  f.goods.splice(k.j, 1);
  const got = [...b.got]; got[i] = got[i]! + 1;
  f.big = { ...f.big!, got };
  if (b.lines.every((ln, j) => got[j]! >= ln.n)) {
    const pay = Math.round(b.pay * (1 + 0.12 * rank(smithSkills(meta), 'word')));
    addTp(meta, pay, 'forge');
    gainXp(meta, 'smith', 3);
    noteStat(meta, 'orders');
    f.big = { seq: f.big.seq + 1, lv: levelOf(f.xp), got: [] };
    return { ok: true, done: pay };
  }
  return { ok: true, done: 0 };
}
