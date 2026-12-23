// 샌드위치 · 식사 파워 (owner's pick 9, Scarlet / Violet's picnic sandwiches): farm crops and dairy become a sandwich that
// gives one meal power for MEAL_MIN real minutes outdoors. One at a time (a new one replaces it). Read by game/catch.ts
// (포획 파워), ui/screens/useTownLife.ts (빛나기 / 출현 / 우두머리 파워) and game/skills.ts gainXp (탐험 파워).
import type { Meta } from './types';
import { homeOf, haveGood, takeGood, type GoodId } from './home';
import { noteStat } from './stats';

export type MealPower = 'catch' | 'sparkle' | 'encounter' | 'exp' | 'alpha';
export const MEAL_MIN = 30;
export const POWER: Record<MealPower, { name: string; icon: string; desc: string; mult: number }> = {
  catch: { name: '포획 파워', icon: '🎯', desc: '야생 포켓몬이 1.25배 잘 잡힌다.', mult: 1.25 },
  sparkle: { name: '빛나기 파워', icon: '✨', desc: '색이 다른 포켓몬이 2배 잘 나타난다.', mult: 2 },
  encounter: { name: '출현 파워', icon: '🌿', desc: '야외에 야생 포켓몬이 한 마리 더 나타난다.', mult: 1 },
  exp: { name: '탐험 파워', icon: '🧭', desc: '탐험가 경험치를 1.5배 얻는다.', mult: 1.5 },
  alpha: { name: '우두머리 파워', icon: '🔴', desc: '우두머리 포켓몬이 2배 잘 나타난다.', mult: 2 },
};
export interface SandwichDef { id: string; name: string; needs: Partial<Record<GoodId, number>>; power: MealPower }
export const SANDWICHES: SandwichDef[] = [
  { id: 'blt', name: '양상추토마토 샌드위치', needs: { lettuce: 1, tomato: 1, mayo: 1 }, power: 'catch' },
  { id: 'veggie', name: '야채 샌드위치', needs: { lettuce: 1, cucumber: 1, onion: 1 }, power: 'encounter' },
  { id: 'potato', name: '포테이토샐러드 샌드위치', needs: { potato: 2, mayo: 1 }, power: 'exp' },
  { id: 'caprese', name: '카프레제 샌드위치', needs: { tomato: 1, farmcheese: 1, basil: 1 }, power: 'sparkle' },
  { id: 'jumbo', name: '점보 샌드위치', needs: { pepper: 1, onion: 1, tomato: 1, butter: 1 }, power: 'alpha' },
  { id: 'fruit', name: '과일 샌드위치', needs: { strawberry: 2, butter: 1, honey: 1 }, power: 'sparkle' },
];
export interface MealSave { p: MealPower; until: number; id?: string }
/** The meal power on now (null = none or worn off). */
export const mealNow = (meta: Meta, now = Date.now()): MealSave | null => (meta.meal && meta.meal.until > now ? meta.meal : null);
/** The multiplier of a power (1 when it isn't the one on). */
export const mealMult = (meta: Meta, p: MealPower, now = Date.now()) => (mealNow(meta, now)?.p === p ? POWER[p].mult : 1);
export const canMake = (meta: Meta, d: SandwichDef) => Object.entries(d.needs).every(([g, n]) => haveGood(homeOf(meta), g as GoodId) >= (n ?? 0));
/** Makes and eats it: the ingredients go, the power starts (replacing any other). False = something is missing. */
export function makeSandwich(meta: Meta, id: string, now = Date.now()): boolean {
  const d = SANDWICHES.find(x => x.id === id);
  if (!d || !canMake(meta, d)) return false;
  const h = homeOf(meta);
  for (const [g, n] of Object.entries(d.needs)) takeGood(h, g as GoodId, n ?? 0);
  meta.meal = { p: d.power, until: now + MEAL_MIN * 60_000, id };
  noteStat(meta, 'sandwich');
  return true;
}
export const mealLeftText = (m: MealSave, now = Date.now()) => `${Math.max(1, Math.ceil((m.until - now) / 60_000))}분 남음`;
