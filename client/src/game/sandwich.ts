// 샌드위치 · 식사 파워 (owner's pick 9, Scarlet / Violet's picnic sandwiches): farm crops and dairy become a sandwich that
// gives one meal power for MEAL_MIN real minutes outdoors. One at a time (a new one replaces it). Read by game/catch.ts
// (포획 파워), ui/screens/useTownLife.ts (빛나기 / 출현 / 우두머리 파워) and game/skills.ts gainXp (탐험 파워).
import type { Meta } from './types';
import { homeOf, haveGood, takeGood, type GoodId } from './home';
import { noteStat } from './stats';

export type MealPower = 'catch' | 'sparkle' | 'encounter' | 'exp' | 'alpha' | 'bite' | 'ore' | 'dowse' | 'type';
export const MEAL_MIN = 30;
export const POWER: Record<MealPower, { name: string; icon: string; desc: string; mult: number }> = {
  catch: { name: '포획 파워', icon: '🎯', desc: '야생 포켓몬이 1.25배 잘 잡힌다.', mult: 1.25 },
  sparkle: { name: '빛나기 파워', icon: '✨', desc: '색이 다른 포켓몬이 2배 잘 나타난다.', mult: 2 },
  encounter: { name: '출현 파워', icon: '🌿', desc: '야외에 야생 포켓몬이 한 마리 더 나타난다.', mult: 1 },
  exp: { name: '탐험 파워', icon: '🧭', desc: '탐험가 경험치를 1.5배 얻는다.', mult: 1.5 },
  alpha: { name: '우두머리 파워', icon: '🔴', desc: '우두머리 포켓몬이 2배 잘 나타난다.', mult: 2 },
  // 요리 확장 (2026-12): curries and picnic dishes
  bite: { name: '낚시 파워', icon: '🎣', desc: '입질이 빨리 오고 보물이 잘 걸린다.', mult: 0.6 },
  ore: { name: '광맥 파워', icon: '⛏️', desc: '광맥에서 귀한 광석이 1.5배 잘 나온다.', mult: 1.5 },
  dowse: { name: '탐색 파워', icon: '🔍', desc: '동행 포켓몬이 숨은 물건을 2배 멀리서 알아챈다.', mult: 2 },
  type: { name: '타입 파워', icon: '🌈', desc: '고른 타입의 야생 포켓몬이 6배 잘 나타난다.', mult: 6 },
};
export type DishKind = 'sandwich' | 'curry' | 'picnic';
export const DISH_KIND: Record<DishKind, string> = { sandwich: '샌드위치', curry: '카레', picnic: '피크닉 요리' };
/** The 18 types a 타입 파워 can draw (dex type names). */
export const MEAL_TYPES = ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'] as const;
export interface SandwichDef { id: string; name: string; needs: Partial<Record<GoodId, number>>; power: MealPower; kind?: DishKind; /** minutes (default MEAL_MIN) */ min?: number }
export const SANDWICHES: SandwichDef[] = [
  { id: 'blt', name: '양상추토마토 샌드위치', needs: { lettuce: 1, tomato: 1, mayo: 1 }, power: 'catch' },
  { id: 'veggie', name: '야채 샌드위치', needs: { lettuce: 1, cucumber: 1, onion: 1 }, power: 'encounter' },
  { id: 'potato', name: '포테이토샐러드 샌드위치', needs: { potato: 2, mayo: 1 }, power: 'exp' },
  { id: 'caprese', name: '카프레제 샌드위치', needs: { tomato: 1, farmcheese: 1, basil: 1 }, power: 'sparkle' },
  { id: 'jumbo', name: '점보 샌드위치', needs: { pepper: 1, onion: 1, tomato: 1, butter: 1 }, power: 'alpha' },
  { id: 'fruit', name: '과일 샌드위치', needs: { strawberry: 2, butter: 1, honey: 1 }, power: 'sparkle' },
  // 카레 (라이스 + 카레파우더 from the 원예 노점; 훈제토막 from fishing)
  { id: 'fishcurry', kind: 'curry', name: '훈제토막 카레', needs: { fillet: 2, rice: 1, currypowder: 1 }, power: 'bite' },
  { id: 'mushcurry', kind: 'curry', name: '버섯 카레', needs: { bigmushroom: 1, mushroom: 2, rice: 1, currypowder: 1 }, power: 'ore' },
  { id: 'potatocurry', kind: 'curry', name: '감자 카레', needs: { potato: 2, onion: 1, rice: 1, currypowder: 1 }, power: 'dowse' },
  { id: 'berrycurry', kind: 'curry', name: '열매 카레', needs: { oranberry: 2, rice: 1, currypowder: 1 }, power: 'type' },
  { id: 'pumpkincurry', kind: 'curry', name: '호박 카레', needs: { pumpkin: 1, milk: 1, rice: 1, currypowder: 1 }, power: 'alpha', min: 45 },
  // 피크닉 요리: last longer (45 min)
  { id: 'bento', kind: 'picnic', name: '피크닉 도시락', needs: { rice: 1, egg: 1, fillet: 1, cucumber: 1 }, power: 'encounter', min: 45 },
  { id: 'skewer', kind: 'picnic', name: '훈제토막 꼬치', needs: { fillet: 2, pepper: 1, onion: 1 }, power: 'catch', min: 45 },
  { id: 'punch', kind: 'picnic', name: '과일 펀치', needs: { juice: 1, strawberry: 1, honey: 1 }, power: 'sparkle', min: 45 },
  { id: 'tea', kind: 'picnic', name: '허브티 세트', needs: { tea: 1, jam: 1, butter: 1 }, power: 'exp', min: 45 },
];
export const dishKind = (d: SandwichDef): DishKind => d.kind ?? 'sandwich';
export interface MealSave { p: MealPower; until: number; id?: string; /** 타입 파워: the type chosen */ t?: string }
/** The meal power on now (null = none or worn off). */
export const mealNow = (meta: Meta, now = Date.now()): MealSave | null => (meta.meal && meta.meal.until > now ? meta.meal : null);
/** The multiplier of a power (1 when it isn't the one on). */
export const mealMult = (meta: Meta, p: MealPower, now = Date.now()) => (mealNow(meta, now)?.p === p ? POWER[p].mult : 1);
export const canMake = (meta: Meta, d: SandwichDef) => Object.entries(d.needs).every(([g, n]) => haveGood(homeOf(meta), g as GoodId) >= (n ?? 0));
/** 풍차 · 빵 (owner's pick 5): a sandwich made while home-baked bread is in the bag or the shed uses one loaf, the best first
 *  (금별 ★★ +20 min, 은별 ★ +15, plain +10). */
export const BREAD_MIN = [10, 15, 20];
export function breadBonus(meta: Meta): number {
  const h = homeOf(meta);
  if (haveGood(h, 'bread') <= 0) return 0;
  const st = h.stars?.bread, shed = h.goods.bread ?? 0;
  return BREAD_MIN[st && shed > 0 && st[1] > 0 ? 2 : st && shed > 0 && st[0] > 0 ? 1 : 0]!;
}
function useBread(meta: Meta): number {
  const h = homeOf(meta), min = breadBonus(meta);
  if (!min) return 0;
  const st = h.stars?.bread, tier = BREAD_MIN.indexOf(min);
  if (tier > 0 && st) { h.goods.bread = (h.goods.bread ?? 0) - 1; st[tier - 1]--; }
  else takeGood(h, 'bread', 1);
  return min;
}
/** Makes and eats it: the ingredients go, the power starts (replacing any other). False = something is missing. */
export function makeSandwich(meta: Meta, id: string, now = Date.now(), type?: string): boolean {
  const d = SANDWICHES.find(x => x.id === id);
  if (!d || !canMake(meta, d)) return false;
  if (d.power === 'type' && !MEAL_TYPES.includes(type as never)) return false;
  const h = homeOf(meta);
  for (const [g, n] of Object.entries(d.needs)) takeGood(h, g as GoodId, n ?? 0);
  const extra = dishKind(d) === 'sandwich' ? useBread(meta) : 0;
  meta.meal = { p: d.power, until: now + ((d.min ?? MEAL_MIN) + extra) * 60_000, id, ...(d.power === 'type' ? { t: type } : {}) };
  noteStat(meta, dishKind(d) === 'sandwich' ? 'sandwich' : 'cook');
  return true;
}
/** 타입 파워's type now (null when that power isn't on). */
export const mealType = (meta: Meta, now = Date.now()) => { const m = mealNow(meta, now); return m?.p === 'type' ? m.t ?? null : null; };
export const mealLeftText = (m: MealSave, now = Date.now()) => `${Math.max(1, Math.ceil((m.until - now) / 60_000))}분 남음`;
