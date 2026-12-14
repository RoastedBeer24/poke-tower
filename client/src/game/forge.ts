// 타워 대장간: the smith's trade, a TP side job. Ores from mining spots (곡괭이), digging or the smith's stock, a three-step
// forging minigame (heat, hammer, quench) whose score sets the grade, goods sold for TP or delivered to daily orders.
// Prices are a tenth of the old story-money ones. State: meta.works.forge.
// Every smith level gives one skill point for the skill tree (SKILLS: craft / ore / trade branches), reset for TP.
// The counter buys a limited number of goods a day (SELL_PER_DAY), so bought ore can't be turned into TP without end.
import type { Meta } from './types';
import { addTp, today, tpText } from './tp';
import { itemName } from './items';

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
  ] as [string, string, Recipe['needs'], number, [number, number], number][]).map(([held, desc, needs, level, heat, strikes]): Recipe =>
    ({ id: 'f_' + held, name: itemName(held), desc, needs, price: 0, level, heat, strikes, held })),
];
export const recipe = (id: string) => RECIPES.find(r => r.id === id)!;
/** How many held items one forging gives, by grade. */
export const HELD_COUNT = [1, 1, 2, 3];

/** Smith level from experience: what you may make, and one skill point per level. */
const LEVELS = [0, 3, 8, 15, 25, 38, 55, 75, 100, 130];
export const levelOf = (xp: number) => LEVELS.filter(t => xp >= t).length - 1;
export const nextLevelAt = (xp: number) => LEVELS.find(t => t > xp);
export const LEVEL_NAME = ['견습', '풋내기', '일꾼', '장인', '명장', '고참 명장', '대장 명장', '불의 명인', '쇠의 달인', '전설의 대장장이'];

// The skill tree. Each rank costs one point; `req` = skills that must have at least one rank first.
export type SkillId = 'bellows' | 'steady' | 'eye' | 'quench' | 'master' | 'vein' | 'goldvein' | 'thrifty' | 'smelt' | 'bulk' | 'haggle' | 'regulars' | 'word' | 'discount';
export interface Skill { id: SkillId; name: string; desc: string; max: number; req?: SkillId[] }
export const SKILL_BRANCHES: { name: string; skills: Skill[] }[] = [
  { name: '불과 망치', skills: [
    { id: 'bellows', name: '풀무 숙련', desc: '가열의 초록 구간이 단계마다 양쪽으로 3씩 넓어진다.', max: 2 },
    { id: 'steady', name: '안정된 손', desc: '단조 표시가 단계마다 12% 느리게 움직인다.', max: 2 },
    { id: 'eye', name: '매의 눈', desc: '「완벽한 타격」 판정 범위가 1.5배가 된다.', max: 1, req: ['steady'] },
    { id: 'quench', name: '담금질 감각', desc: '담금질 구간이 넓어지고 쇠가 천천히 식는다.', max: 1 },
    { id: 'master', name: '명품의 손', desc: '명품 기준이 85점에서 78점으로 내려간다.', max: 1, req: ['eye', 'quench'] },
  ] },
  { name: '광맥과 제련', skills: [
    { id: 'vein', name: '광맥 감각', desc: '광맥에서 캘 때마다 광석이 단계마다 1개 더 나온다.', max: 2 },
    { id: 'goldvein', name: '금맥 찾기', desc: '광맥에서 금광석이 나올 확률이 두 배가 된다.', max: 1, req: ['vein'] },
    { id: 'thrifty', name: '알뜰한 불', desc: '만들 때 단계마다 25% 확률로 석탄을 쓰지 않는다.', max: 2 },
    { id: 'smelt', name: '제련 비법', desc: '구슬을 한 번에 여러 개 녹이면 두 개마다 광석이 1개 더 나온다.', max: 1 },
    { id: 'bulk', name: '대량 단조', desc: '지닌 물건을 만들면 1개 더 나온다.', max: 1, req: ['thrifty'] },
  ] },
  { name: '장사', skills: [
    { id: 'haggle', name: '흥정', desc: '가게에 파는 값이 단계마다 10% 오른다.', max: 2 },
    { id: 'regulars', name: '단골손님', desc: '가게가 하루에 사 주는 물건이 단계마다 30개 늘어난다.', max: 2 },
    { id: 'word', name: '입소문', desc: '주문·수리 사례가 25% 늘어난다.', max: 1, req: ['haggle'] },
    { id: 'discount', name: '도매 거래', desc: '재료를 20% 싸게 산다.', max: 1 },
  ] },
];
export const SKILLS: Skill[] = SKILL_BRANCHES.flatMap(b => b.skills);
export const SKILL_RESET_TP = 1000;
export const rank = (f: ForgeState, id: SkillId) => f.skills?.[id] ?? 0;
export const spentPoints = (f: ForgeState) => Object.values(f.skills ?? {}).reduce((a, n) => a + (n ?? 0), 0);
export const skillPoints = (f: ForgeState) => levelOf(f.xp) - spentPoints(f);
export const canLearn = (f: ForgeState, s: Skill) => skillPoints(f) > 0 && rank(f, s.id) < s.max && (s.req ?? []).every(r => rank(f, r) > 0);
export function learn(meta: Meta, id: SkillId): boolean {
  const f = forgeOf(meta), s = SKILLS.find(k => k.id === id);
  if (!s || !canLearn(f, s)) return false;
  (f.skills ??= {})[id] = rank(f, id) + 1;
  return true;
}
export function resetSkills(meta: Meta): boolean {
  const f = forgeOf(meta);
  if (!spentPoints(f) || (meta.tp ?? 0) < SKILL_RESET_TP) return false;
  addTp(meta, -SKILL_RESET_TP, 'forge');
  f.skills = {};
  return true;
}
/** The minigame's knobs after skills. */
export function tuning(f: ForgeState) {
  return {
    heatPad: 3 * rank(f, 'bellows'), hammerSpeed: 1 - 0.12 * rank(f, 'steady'), perfect: rank(f, 'eye') ? 0.09 : 0.06,
    quenchPad: rank(f, 'quench') ? 4 : 0, quenchRate: rank(f, 'quench') ? 30 : 38, masterAt: rank(f, 'master') ? 78 : 85,
  };
}

export const GRADES = ['보통', '좋음', '훌륭함', '명품'];
export const gradeOf = (q: number, masterAt = 85) => (q >= masterAt ? 3 : q >= 65 ? 2 : q >= 40 ? 1 : 0);
const MULT = [0.7, 1, 1.4, 2];
/** A piece's worth before the counter's cut: orders and repairs pay from this. */
export const worth = (r: Recipe, g: number) => r.price * MULT[g]!;
/** The counter pays a third-ish of a piece's worth (owner's call, 2026-12: bought ore made it the best TP source by far). */
export const COUNTER_CUT = 0.35;
export const salePrice = (r: Recipe, g: number, f?: ForgeState) => Math.round(worth(r, g) * COUNTER_CUT * (1 + 0.1 * (f ? rank(f, 'haggle') : 0)));
/** Goods the counter buys a day (ten times the first numbers, owner's call). */
export const SELL_PER_DAY = 60;
export const SELL_PER_REGULARS = 30;
export const sellsLeft = (f: ForgeState) => SELL_PER_DAY + SELL_PER_REGULARS * rank(f, 'regulars') - (f.sold?.day === today() ? f.sold.n : 0);
export const heldCount = (f: ForgeState, g: number) => HELD_COUNT[g] + rank(f, 'bulk');
export const oreCost = (f: ForgeState, o: Ore) => Math.round((ORES[o].price ?? 0) * (rank(f, 'discount') ? 0.8 : 1));

export interface ForgeState {
  ore: Partial<Record<Ore, number>>; xp: number; goods: { id: string; g: number }[]; orders?: { day: number; done: number[] };
  skills?: Partial<Record<SkillId, number>>; sold?: { day: number; n: number };
  /** A piece on the anvil (set when the minigame starts): a reload before it is settled finishes it at the lowest quality,
   *  so reloading can never re-roll a grade (settleForge). */
  pending?: { recipe: string; repair?: number; day: number };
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
  const r = RECIPES.find(x => x.id === p.recipe);
  if (!r || !canMake(f, r) || (r.key && (meta.works?.flags ?? []).includes(r.id))) return null;
  finishCraft(meta, r, 0, () => 1);
  return `중단된 ${r.name} 작업을 마무리했다. (${GRADES[0]})`;
}

/** Take the ores, add the result (a tool sets its flag instead), gain experience. */
export function finishCraft(meta: Meta, r: Recipe, q: number, rnd = Math.random): { g: number; levelUp: boolean; savedCoal: boolean; n: number } {
  const f = forgeOf(meta);
  delete f.pending;
  const savedCoal = !!r.needs.coal && rnd() < 0.25 * rank(f, 'thrifty');
  for (const [o, n] of Object.entries(r.needs)) if (!(o === 'coal' && savedCoal)) f.ore[o as Ore] = (f.ore[o as Ore] ?? 0) - (n ?? 0);
  const g = gradeOf(q, tuning(f).masterAt);
  const before = levelOf(f.xp);
  f.xp += 1 + g;
  if (r.key) {
    const a = (meta.works ??= {});
    a.flags = [...new Set([...(a.flags ?? []), r.id])];
  } else if (r.held) {
    const bag = (meta.itemBag ??= {});
    bag[r.held] = (bag[r.held] ?? 0) + heldCount(f, g);
  } else f.goods.push({ id: r.id, g });
  return { g, levelUp: levelOf(f.xp) > before, savedCoal, n: r.held ? heldCount(f, g) : 1 };
}

export function sell(meta: Meta, i: number): number {
  const f = forgeOf(meta);
  const it = f.goods[i];
  if (!it || sellsLeft(f) <= 0) return 0;
  const p = salePrice(recipe(it.id), it.g, f);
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
  const f = forgeOf(meta);
  const { list, done } = ordersToday(meta);
  const o = list[i];
  delete f.pending;
  if (!o?.repair || done.includes(i)) return { pay: 0, ok: false };
  const g = gradeOf(q, tuning(f).masterAt), ok = g >= o.min;
  const pay = ok ? orderPay(f, o, g) : Math.round(orderPay(f, o) * 0.4);
  f.orders!.done.push(i);
  f.xp += ok ? 1 : 0;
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
  const pay = orderPay(f, o, k.x.g);
  addTp(meta, pay, 'forge');
  return pay;
}
/** What order o pays for a piece of grade g (the grade asked by default): its reward scales with the quality like the
 *  counter's prices do (MULT), so a better piece always pays more. */
export const orderPay = (f: ForgeState, o: Order, g = o.min) => Math.round(o.reward * MULT[g] / MULT[o.min] * (rank(f, 'word') ? 1.25 : 1));
export const buyOre = (meta: Meta, o: Ore, n: number): boolean => {
  const f = forgeOf(meta), price = oreCost(f, o);
  if (!price || (meta.tp ?? 0) < price * n) return false;
  addTp(meta, -price * n, 'forge');
  f.ore[o] = (f.ore[o] ?? 0) + n;
  return true;
};
/** One mining spot, once a day: 1-3 ores from its table (gold rarely, where there is any). */
export function mine(meta: Meta, id: string, kinds: Ore[]): { ore: Ore; n: number }[] | null {
  const a = (meta.works ??= {});
  const day = today();
  if ((a.oreDay ??= {})[id] === day) return null;
  a.oreDay[id] = day;
  const f = forgeOf(meta);
  const got: { ore: Ore; n: number }[] = [];
  const rolls = 1 + Math.floor(Math.random() * 3) + rank(f, 'vein');
  for (let i = 0; i < rolls; i++) {
    const pool = kinds.filter(k => k !== 'gold');
    const ore: Ore = kinds.includes('gold') && Math.random() < (rank(f, 'goldvein') ? 0.24 : 0.12) ? 'gold' : pool[Math.floor(Math.random() * pool.length)];
    f.ore[ore] = (f.ore[ore] ?? 0) + 1;
    const g = got.find(x => x.ore === ore);
    if (g) g.n++; else got.push({ ore, n: 1 });
  }
  return got;
}
