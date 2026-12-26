// 샌드위치 · 식사 파워 (owner's pick 9, Scarlet / Violet's picnic sandwiches): farm crops and dairy become a sandwich that
// gives one meal power for MEAL_MIN real minutes outdoors. One at a time (a new one replaces it). Read by game/catch.ts
// (포획 파워), ui/screens/useTownLife.ts (빛나기 / 출현 / 우두머리 파워) and game/skills.ts gainXp (탐험 파워).
import { exploreTune } from './skills';
import { shinyCharm } from './charm';
import type { Meta } from './types';
import { homeOf, haveGood, takeGood, goodId, heldItem, spendItem, type GoodId } from './home';
import { noteStat } from './stats';
import { CHEF_XP, chefTune, noteCooked, setCooks } from './chef';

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
  dowse: { name: '탐색 파워', icon: '🔍', desc: '숨은 물건을 2배 멀리서 알아챈다.', mult: 2 },
  type: { name: '타입 파워', icon: '🌈', desc: '고른 타입의 야생 포켓몬이 6배 잘 나타난다.', mult: 6 },
};
export type DishKind = 'sandwich' | 'curry' | 'picnic';
export const DISH_KIND: Record<DishKind, string> = { sandwich: '샌드위치', curry: '카레', picnic: '피크닉 요리' };
/** The 18 types a 타입 파워 can draw (dex type names). */
export const MEAL_TYPES = ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'] as const;
export interface SandwichDef { id: string; name: string; needs: Partial<Record<GoodId, number>>; power: MealPower; kind?: DishKind; /** minutes (default MEAL_MIN) */ min?: number; /** opens at this rank of 요리사's 새 요리법 */ rank?: number }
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
  // 새 요리법 (요리사 skill `newdish`, two a rank): an hour each
  { id: 'leekcurry', kind: 'curry', name: '대파 카레', needs: { leek: 3, pickle: 1, rice: 1, currypowder: 1 }, power: 'bite', min: 60, rank: 1 },
  { id: 'jamsand', name: '잼 샌드위치', needs: { jam: 1, butter: 1, strawberry: 1 }, power: 'encounter', min: 60, rank: 1 },
  { id: 'mushmix', kind: 'curry', name: '모둠버섯 카레', needs: { driedmush: 1, bigmushroom: 1, mushroom: 2, rice: 1, currypowder: 1 }, power: 'ore', min: 60, rank: 2 },
  { id: 'parfait', kind: 'picnic', name: '과일 파르페', needs: { strawberry: 2, sweetapple: 1, milk: 1, honey: 1 }, power: 'type', min: 60, rank: 2 },
];
setCooks(SANDWICHES.map(d => d.id));
/** The dish is known (새 요리법's need the skill). */
export const knowsDish = (meta: Meta, d: SandwichDef) => (d.rank ?? 0) <= chefTune(meta).recipes;
export const dishKind = (d: SandwichDef): DishKind => d.kind ?? 'sandwich';
export interface MealSave { p: MealPower; until: number; id?: string; /** 타입 파워: the type chosen */ t?: string; /** 미식의 대가: the other power on at the same time */ and?: MealSave }
/** The meal powers on now (two at most, the newest first; [] = none). */
export const mealsNow = (meta: Meta, now = Date.now()): MealSave[] => [meta.meal, meta.meal?.and].filter((m): m is MealSave => !!m && m.until > now);
/** The meal power on now (null = none or worn off). */
export const mealNow = (meta: Meta, now = Date.now()): MealSave | null => mealsNow(meta, now)[0] ?? null;
export const mealOn = (meta: Meta, p: MealPower, now = Date.now()) => mealsNow(meta, now).some(m => m.p === p);
/** The multiplier of a power (1 when it isn't the one on). */
/** Every wild visitor's shiny odds (outdoors and in the garden): the dex (charm.ts), 반짝임 감지, the 빛남 파워. */
export const wildShiny = (meta: Meta, now = Date.now()) => exploreTune(meta).shiny * mealMult(meta, 'sparkle', now) * shinyCharm(meta);
export const mealMult = (meta: Meta, p: MealPower, now = Date.now()) => (mealOn(meta, p, now) ? 1 + (POWER[p].mult - 1) * chefTune(meta).strong : 1);
export const canMake = (meta: Meta, d: SandwichDef) => Object.entries(d.needs).every(([g, n]) => haveGood(homeOf(meta), g as GoodId) >= (n ?? 0));
/** 풍차 · 빵 (owner's pick 5): a sandwich made while home-baked bread is in the bag or the shed uses one loaf, the best first
 *  (금별 ★★ +20 min, 은별 ★ +15, plain +10). */
export const BREAD_MIN = [10, 15, 20];
export function breadBonus(meta: Meta): number {
  const h = homeOf(meta);
  if (haveGood(h, 'bread') <= 0) return 0;
  return BREAD_MIN[heldItem(h, goodId('bread', 2)) ? 2 : heldItem(h, goodId('bread', 1)) ? 1 : 0]!;
}
function useBread(meta: Meta): number {
  const h = homeOf(meta), min = breadBonus(meta);
  if (!min) return 0;
  spendItem(h, goodId('bread', BREAD_MIN.indexOf(min)), 1);
  return min;
}
/** How long a dish lasts now, and the meals on after eating it (pure). */
export const MEAL_CAP = 120;
export function mealAfter(meta: Meta, d: SandwichDef, now: number, extra = 0, type?: string): MealSave {
  const k = chefTune(meta), mins = (d.min ?? MEAL_MIN) + extra + k.minutes, on = mealsNow(meta, now), t = d.power === 'type' ? type : undefined;
  const same = on.find(m => m.p === d.power && m.t === t), other = on.find(m => m !== same);
  const until = same && k.stack ? Math.max(same.until, Math.min(now + MEAL_CAP * 60_000, same.until + mins * 60_000)) : now + mins * 60_000;
  return { p: d.power, until, id: d.id, ...(t ? { t } : {}), ...(k.two && other ? { and: { p: other.p, until: other.until, ...(other.id ? { id: other.id } : {}), ...(other.t ? { t: other.t } : {}) } } : {}) };
}
/** The power that would be lost by eating `d` now (null = nothing is). */
export function mealLost(meta: Meta, d: SandwichDef, now = Date.now(), type?: string): MealSave | null {
  const next = mealAfter(meta, d, now, 0, type), stack = chefTune(meta).stack;
  return mealsNow(meta, now).find(m => (m.p === next.p && m.t === next.t ? !stack : !(next.and && next.and.p === m.p && next.and.t === m.t))) ?? null;
}
export interface Cooked { min: number; bread: number; saved: GoodId[]; lv: number; first: boolean }
/** Makes and eats it: the ingredients go (재료 아끼기 keeps some), the power starts. Null = something is missing. */
export function cookDish(meta: Meta, id: string, now = Date.now(), type?: string, rnd: () => number = Math.random): Cooked | null {
  const d = SANDWICHES.find(x => x.id === id);
  if (!d || !knowsDish(meta, d) || !canMake(meta, d)) return null;
  if (d.power === 'type' && !MEAL_TYPES.includes(type as never)) return null;
  const h = homeOf(meta), k = chefTune(meta), saved: GoodId[] = [];
  let needs = 0;
  for (const [g, n] of Object.entries(d.needs) as [GoodId, number][]) for (let i = 0; i < n; i++) { needs++; if (k.save && rnd() < k.save) saved.push(g); else takeGood(h, g, 1); }
  const bread = dishKind(d) === 'sandwich' ? useBread(meta) : 0;
  meta.meal = mealAfter(meta, d, now, bread, type);
  noteStat(meta, dishKind(d) === 'sandwich' ? 'sandwich' : 'cook');
  const r = noteCooked(meta, `cook:${id}`, CHEF_XP.dish + CHEF_XP.perNeed * needs);
  return { min: Math.round((meta.meal.until - now) / 60_000), bread, saved, ...r };
}
export const makeSandwich = (meta: Meta, id: string, now = Date.now(), type?: string): boolean => !!cookDish(meta, id, now, type);
/** 타입 파워's type now (null when that power isn't on). */
export const mealType = (meta: Meta, now = Date.now()) => mealsNow(meta, now).find(m => m.p === 'type')?.t ?? null;
export const mealLeftText = (m: MealSave, now = Date.now()) => `${Math.max(1, Math.ceil((m.until - now) / 60_000))}분 남음`;
