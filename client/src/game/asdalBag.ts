// 아스달 money (원) and the adventure bag: story rewards and shop prices are in 원, never BP.
import type { Meta } from './types';

export interface ShopItem { id: string; name: string; price: number; desc: string; need?: string }
/** What the 아스달 shops sell. Balls are used in wild battles; `need` = a badge before it is stocked. */
export const SHOP: ShopItem[] = [
  { id: 'pokeball', name: '몬스터볼', price: 200, desc: '야생 포켓몬을 잡는 기본 볼.' },
  { id: 'greatball', name: '슈퍼볼', price: 600, desc: '몬스터볼보다 잘 잡힌다.', need: 'rock' },
  { id: 'potion', name: '상처약', price: 300, desc: '모험 파티 한 마리의 HP를 20 회복한다. (가방·전투에서 사용)' },
  { id: 'fullheal', name: '만병통치제', price: 400, desc: '모든 상태이상을 치료한다. (가방·전투에서 사용)' },
  { id: 'superpotion', name: '좋은상처약', price: 700, desc: 'HP를 60 회복한다. (가방·전투에서 사용)', need: 'rock' },
];
export const BALLS = ['pokeball', 'greatball'];
/** Berries from the trees in the fields (not sold): healed from the bag outside battle. */
export interface Berry { id: string; kind: string; name: string; desc: string; heal?: number; healPct?: number; cures?: string[] }
export const BERRIES: Berry[] = [
  { id: 'oranberry', kind: 'oran', name: '오랭열매', desc: 'HP를 10 회복한다.', heal: 10 },
  { id: 'sitrusberry', kind: 'sitrus', name: '자뭉열매', desc: '최대 HP의 4분의 1을 회복한다.', healPct: 25 },
  { id: 'cheriberry', kind: 'cheri', name: '버치열매', desc: '마비를 치료한다.', cures: ['par'] },
  { id: 'pechaberry', kind: 'pecha', name: '복슝열매', desc: '독을 치료한다.', cures: ['psn', 'tox'] },
  { id: 'rawstberry', kind: 'rawst', name: '복분열매', desc: '화상을 치료한다.', cures: ['brn'] },
  { id: 'chestoberry', kind: 'chesto', name: '유루열매', desc: '잠듦을 치료한다.', cures: ['slp'] },
  { id: 'lumberry', kind: 'lum', name: '리샘열매', desc: '모든 상태이상을 치료한다.', cures: ['par', 'psn', 'tox', 'brn', 'slp', 'frz'] },
  { id: 'aspearberry', kind: 'aspear', name: '배리열매', desc: '얼음 상태를 치료한다.', cures: ['frz'] },
  { id: 'figyberry', kind: 'figy', name: '무화열매', desc: '최대 HP의 3분의 1을 회복한다.', healPct: 33 },
  { id: 'magoberry', kind: 'mago', name: '마고열매', desc: '최대 HP의 3분의 1을 회복한다.', healPct: 33 },
  { id: 'aguavberry', kind: 'aguav', name: '아바열매', desc: '최대 HP의 3분의 1을 회복한다.', healPct: 33 },
  { id: 'persimberry', kind: 'persim', name: '시몬열매', desc: '포켓블럭의 재료. 맵고 떫고 달고 시다.' },
  { id: 'razzberry', kind: 'razz', name: '라즈열매', desc: '포켓블럭의 재료. 맵고 떫다.' },
  { id: 'wepearberry', kind: 'wepear', name: '서배열매', desc: '포켓블럭의 재료. 쓰고 시다.' },
];
/** Bread and fillings for sandwiches (game/sandwich.ts), bought at the 등대시티 장터. */
export const FOODS: Record<string, string> = { bread: '빵', tomato: '토마토', lettuce: '양상추', cheese: '치즈', ham: '햄', pickle: '피클', onion: '양파', egg: '삶은 달걀', chili: '고추', fig: '말린 무화과', honey: '꿀' };
export const itemName = (id: string) => SHOP.find(i => i.id === id)?.name ?? BERRIES.find(b => b.id === id)?.name ?? FOODS[id] ?? id;
/** Today's number (local time): berry trees bear again each new day. */
export const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
export const MEDS = ['potion', 'superpotion', 'fullheal'];

/** The bag, folding in the old ball counter. */
export function bagOf(meta: Meta): Record<string, number> {
  const a = (meta.asdal ??= {});
  if (!a.bag) a.bag = {};
  if (a.balls) { a.bag.pokeball = (a.bag.pokeball ?? 0) + a.balls; a.balls = 0; }
  return a.bag;
}
export const money = (meta: Meta) => meta.asdal?.money ?? 0;
export function addMoney(meta: Meta, n: number) { const a = (meta.asdal ??= {}); a.money = Math.max(0, (a.money ?? 0) + n); }
export function buy(meta: Meta, id: string, count: number): boolean {
  const it = SHOP.find(s => s.id === id);
  if (!it || money(meta) < it.price * count) return false;
  addMoney(meta, -it.price * count);
  const bag = bagOf(meta);
  bag[id] = (bag[id] ?? 0) + count;
  return true;
}
/** Prize money for beating a trainer: their strongest Pokemon's level times their class rate. */
export const prize = (levels: number[], boss?: boolean) => Math.max(...levels) * (boss ? 120 : 40);
export const won = (n: number) => `${n.toLocaleString()}원`;
