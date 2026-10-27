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
