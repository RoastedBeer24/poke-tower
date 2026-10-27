// 청동 대장간: the smith's trade. Ores from mining spots (곡괭이) or the smith's stock, a three-step forging minigame
// (heat, hammer, quench) whose score sets the grade, goods sold for 원 or delivered to daily orders.
// Never BP: this is story money. State: meta.asdal.forge.
import type { Meta } from './types';
import { addMoney, today } from './asdalBag';

export type Ore = 'iron' | 'copper' | 'coal' | 'gold' | 'silver' | 'gem';
/** Silver and gems come only from digging in 지하대동굴 (game/dig.ts). */
export const ORES: Record<Ore, { name: string; price?: number }> = {
  iron: { name: '철광석', price: 250 }, copper: { name: '구리광석', price: 300 }, coal: { name: '석탄', price: 100 }, gold: { name: '금광석' },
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
  { id: 'nails', name: '쇠못 묶음', desc: '집 짓는 데 쓰는 못. 대장일의 첫걸음.', needs: { iron: 1, coal: 1 }, price: 600, level: 0, heat: [55, 75], strikes: 5 },
  { id: 'bell', name: '청동 방울', desc: '제사 때 흔드는 방울. 맑은 소리가 나야 제값을 받는다.', needs: { copper: 2, coal: 1 }, price: 1500, level: 0, heat: [45, 65], strikes: 6 },
  { id: 'sickle', name: '쇠 낫', desc: '농사꾼의 낫. 날이 고르게 서야 한다.', needs: { iron: 2, coal: 1 }, price: 2200, level: 1, heat: [60, 80], strikes: 7 },
  { id: 'goodrod', name: '좋은낚싯대', desc: '쇠로 감은 튼튼한 낚싯대. 입질이 잦아지고, 더 큰 포켓몬이 걸린다.', needs: { iron: 3, coal: 2 }, price: 0, level: 1, heat: [60, 78], strikes: 8, key: true },
  { id: 'mirror', name: '청동 거울', desc: '하늘 거울을 본뜬 거울. 뒷면 무늬까지 새겨야 한다.', needs: { copper: 3, coal: 2 }, price: 4500, level: 2, heat: [50, 68], strikes: 9 },
  { id: 'silverbell', name: '은방울', desc: '지하에서 캔 은으로 만든 방울. 소리가 오래 남는다.', needs: { silver: 2, coal: 1 }, price: 3200, level: 1, heat: [48, 66], strikes: 7 },
  { id: 'hairpin', name: '보석 비녀', desc: '은 비녀에 보석을 박는다. 손이 떨리면 보석이 깨진다.', needs: { silver: 1, gem: 1, coal: 1 }, price: 6500, level: 2, heat: [44, 60], strikes: 9 },
  { id: 'jewel', name: '금 장신구', desc: '금과 구리를 엮은 장신구. 가장 섬세한 일이다.', needs: { gold: 1, copper: 1, coal: 1 }, price: 8000, level: 3, heat: [40, 58], strikes: 10 },
  { id: 'crown', name: '금관', desc: '옛 왕의 금관을 본뜬다. 금과 보석, 그리고 명장의 손이 있어야 한다.', needs: { gold: 2, gem: 2, silver: 1, coal: 2 }, price: 18000, level: 4, heat: [42, 56], strikes: 12 },
  // Held items (지닌 물건 단조): into the item bag, HELD_COUNT[grade] of them.
  { id: 'f_hardstone', name: '딱딱한돌', desc: '쇠를 품은 단단한 돌. 바위 기술의 위력이 오른다.', needs: { iron: 2, coal: 1 }, price: 0, level: 1, heat: [58, 76], strikes: 7, held: 'hardstone' },
  { id: 'f_magnet', name: '자석', desc: '쇠와 구리를 감아 만든 자석. 전기 기술의 위력이 오른다.', needs: { iron: 2, copper: 2, coal: 1 }, price: 0, level: 1, heat: [52, 70], strikes: 8, held: 'magnet' },
  { id: 'f_sharpbeak', name: '예리한부리', desc: '보석으로 끝을 세운 부리. 비행 기술의 위력이 오른다.', needs: { iron: 1, gem: 1, coal: 1 }, price: 0, level: 2, heat: [50, 66], strikes: 9, held: 'sharpbeak' },
  { id: 'f_metalcoat', name: '금속코트', desc: '은으로 두른 얇은 막. 강철 기술의 위력이 오른다.', needs: { iron: 3, silver: 1, coal: 1 }, price: 0, level: 2, heat: [54, 70], strikes: 9, held: 'metalcoat' },
  { id: 'f_dragonfang', name: '용의이빨', desc: '금과 보석으로 깎은 송곳니. 드래곤 기술의 위력이 오른다.', needs: { gem: 2, gold: 1, coal: 1 }, price: 0, level: 3, heat: [44, 58], strikes: 11, held: 'dragonfang' },
];
export const recipe = (id: string) => RECIPES.find(r => r.id === id)!;
/** How many held items one forging gives, by grade. */
export const HELD_COUNT = [1, 1, 2, 3];

/** Smith level from experience: what you may make. */
const LEVELS = [0, 3, 8, 15, 25];
export const levelOf = (xp: number) => LEVELS.filter(t => xp >= t).length - 1;
export const nextLevelAt = (xp: number) => LEVELS.find(t => t > xp);
export const LEVEL_NAME = ['견습', '풋내기', '일꾼', '장인', '명장'];

export const GRADES = ['보통', '좋음', '훌륭함', '명품'];
export const gradeOf = (q: number) => (q >= 85 ? 3 : q >= 65 ? 2 : q >= 40 ? 1 : 0);
const MULT = [0.7, 1, 1.4, 2];
export const salePrice = (r: Recipe, g: number) => Math.round((r.price * MULT[g]) / 10) * 10;

export interface ForgeState { ore: Partial<Record<Ore, number>>; xp: number; goods: { id: string; g: number }[]; orders?: { day: number; done: number[] } }
export function forgeOf(meta: Meta): ForgeState {
  const a = (meta.asdal ??= {});
  return (a.forge ??= { ore: {}, xp: 0, goods: [] });
}
export const canMake = (f: ForgeState, r: Recipe) => Object.entries(r.needs).every(([o, n]) => (f.ore[o as Ore] ?? 0) >= (n ?? 0));

/** Take the ores, add the result (a tool sets its flag instead), gain experience. */
export function finishCraft(meta: Meta, r: Recipe, q: number): { g: number; levelUp: boolean } {
  const f = forgeOf(meta);
  for (const [o, n] of Object.entries(r.needs)) f.ore[o as Ore] = (f.ore[o as Ore] ?? 0) - (n ?? 0);
  const g = gradeOf(q);
  const before = levelOf(f.xp);
  f.xp += 1 + g;
  if (r.key) {
    const a = meta.asdal!;
    a.flags = [...new Set([...(a.flags ?? []), r.id])];
  } else if (r.held) {
    const bag = (meta.itemBag ??= {});
    bag[r.held] = (bag[r.held] ?? 0) + HELD_COUNT[g];
  } else f.goods.push({ id: r.id, g });
  return { g, levelUp: levelOf(f.xp) > before };
}

export function sell(meta: Meta, i: number): number {
  const f = forgeOf(meta);
  const it = f.goods[i];
  if (!it) return 0;
  const p = salePrice(recipe(it.id), it.g);
  f.goods.splice(i, 1);
  addMoney(meta, p);
  return p;
}

/** Today's three orders and two repair jobs from the townsfolk (the same for everyone on a day; better pay than the counter). */
const CLIENTS = ['석공 강돌', '박물관 관장', '곰나루 뱃사람', '청동시 아주머니', '나루 회관 어르신', '송학시티 상인', '쑥마늘 숲 약초꾼'];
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
    return { recipe: r.id, min, reward: Math.round((salePrice(r, min) * 1.8 + 300) / 10) * 10, client: CLIENTS[Math.floor(rnd() * CLIENTS.length)] };
  }).concat([0, 1].map(() => {
    const ids = REPAIRABLE.filter(id => recipe(id).level <= Math.max(1, level));
    const r = recipe(ids[Math.floor(rnd() * ids.length)]);
    const min = 1 + Math.floor(rnd() * 2);
    return { recipe: r.id, min, reward: Math.round((r.price * 0.6 + 400) / 10) * 10, client: CLIENTS[Math.floor(rnd() * CLIENTS.length)], repair: true };
  }));
}
/** A repair job: grind the edge, a few hammer blows. Short of the grade asked, the client pays less. */
export const repairRecipe = (r: Recipe): Recipe => ({ ...r, strikes: Math.max(3, Math.ceil(r.strikes / 2)) });
export function finishRepair(meta: Meta, i: number, q: number): { pay: number; ok: boolean } {
  const f = forgeOf(meta);
  const { list, done } = ordersToday(meta);
  const o = list[i];
  if (!o?.repair || done.includes(i)) return { pay: 0, ok: false };
  const ok = gradeOf(q) >= o.min;
  const pay = ok ? o.reward : Math.round(o.reward * 0.4 / 10) * 10;
  f.orders!.done.push(i);
  f.xp += ok ? 1 : 0;
  addMoney(meta, pay);
  return { pay, ok };
}
export function ordersToday(meta: Meta) {
  const f = forgeOf(meta), day = today();
  if (f.orders?.day !== day) f.orders = { day, done: [] };
  return { list: ordersFor(day, levelOf(f.xp)), done: f.orders.done };
}
/** Deliver the lowest good that meets order i. */
export function deliver(meta: Meta, i: number): number {
  const f = forgeOf(meta);
  const { list, done } = ordersToday(meta);
  const o = list[i];
  if (!o || o.repair || done.includes(i)) return 0;
  const k = f.goods.map((g, j) => ({ g, j })).filter(x => x.g.id === o.recipe && x.g.g >= o.min).sort((a, b) => a.g.g - b.g.g)[0];
  if (!k) return 0;
  f.goods.splice(k.j, 1);
  f.orders!.done.push(i);
  addMoney(meta, o.reward);
  return o.reward;
}
export const buyOre = (meta: Meta, o: Ore, n: number): boolean => {
  const price = ORES[o].price;
  if (!price || (meta.asdal?.money ?? 0) < price * n) return false;
  addMoney(meta, -price * n);
  const f = forgeOf(meta);
  f.ore[o] = (f.ore[o] ?? 0) + n;
  return true;
};
/** One mining spot, once a day: 1-3 ores from its table (gold rarely, where there is any). */
export function mine(meta: Meta, id: string, kinds: Ore[]): { ore: Ore; n: number }[] | null {
  const a = (meta.asdal ??= {});
  const day = today();
  if ((a.oreDay ??= {})[id] === day) return null;
  a.oreDay[id] = day;
  const f = forgeOf(meta);
  const got: { ore: Ore; n: number }[] = [];
  const rolls = 1 + Math.floor(Math.random() * 3);
  for (let i = 0; i < rolls; i++) {
    const pool = kinds.filter(k => k !== 'gold');
    const ore: Ore = kinds.includes('gold') && Math.random() < 0.12 ? 'gold' : pool[Math.floor(Math.random() * pool.length)];
    f.ore[ore] = (f.ore[ore] ?? 0) + 1;
    const g = got.find(x => x.ore === ore);
    if (g) g.n++; else got.push({ ore, n: 1 });
  }
  return got;
}
