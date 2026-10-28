// 샌드위치 파워 (B4): bread, fillings from the 등대시티 장터 and berries make a sandwich whose power lasts 30 minutes.
// What it does depends on what went in (find the combinations): more Pokemon of one type in the grass, an easier
// catch, more experience, or (a rare one) shinies.
import type { Meta } from './types';
import { FLAVOR } from './contest';

export interface Filling { id: string; name: string; type: string; price: number }
export const BREAD = { id: 'bread', name: '빵', price: 200 };
export const FILLINGS: Filling[] = [
  { id: 'tomato', name: '토마토', type: 'Fire', price: 150 },
  { id: 'lettuce', name: '양상추', type: 'Grass', price: 120 },
  { id: 'cheese', name: '치즈', type: 'Normal', price: 250 },
  { id: 'ham', name: '햄', type: 'Fighting', price: 300 },
  { id: 'pickle', name: '피클', type: 'Water', price: 150 },
  { id: 'onion', name: '양파', type: 'Poison', price: 120 },
  { id: 'egg', name: '삶은 달걀', type: 'Psychic', price: 200 },
  { id: 'chili', name: '고추', type: 'Dragon', price: 350 },
  { id: 'fig', name: '말린 무화과', type: 'Ground', price: 300 },
  { id: 'honey', name: '꿀', type: 'Bug', price: 400 },
];
export const TYPE_KO: Record<string, string> = { Fire: '불꽃', Grass: '풀', Normal: '노말', Fighting: '격투', Water: '물', Poison: '독', Psychic: '에스퍼', Dragon: '드래곤', Ground: '땅', Bug: '벌레' };
/** Berries that only come from crossing in the 공중정원 텃밭. */
export const RARE_BERRIES = ['razzberry', 'wepearberry', 'persimberry', 'figyberry', 'magoberry', 'aguavberry'];
export const MAX_FILLINGS = 4, MAX_BERRIES = 3;
export const MEAL_MS = 30 * 60_000;

export interface Meal { until: number; type?: string; catch?: boolean; exp?: boolean; shiny?: boolean }

/** What a sandwich of these fillings (ids, repeats allowed) and berries (bag ids) does. */
export function powers(fillings: string[], berries: string[]): Omit<Meal, 'until'> {
  const out: Omit<Meal, 'until'> = {};
  const count: Record<string, number> = {};
  for (const f of fillings) { const t = FILLINGS.find(x => x.id === f)?.type; if (t) count[t] = (count[t] ?? 0) + 1; }
  const top = Object.entries(count).sort((a, b) => b[1] - a[1]);
  if (top[0] && top[0][1] >= 2 && (top.length === 1 || top[0][1] > top[1]![1])) out.type = top[0][0];   // two of one kind, more than any other
  const sour = berries.reduce((n, b) => n + (FLAVOR[b]?.[4] ?? 0), 0);
  if (sour >= 20) out.catch = true;
  if (fillings.includes('ham') && fillings.includes('cheese')) out.exp = true;
  if (new Set(berries).size >= 3 && berries.some(b => RARE_BERRIES.includes(b)) && fillings.includes('honey')) out.shiny = true;
  return out;
}

export const meal = (meta: Meta | null | undefined, now = Date.now()): Meal | null => {
  const m = meta?.asdal?.meal;
  return m && m.until > now ? m : null;
};

/** Make one: takes the bread, fillings and berries from the bag. Returns the meal, or null if something is missing. */
export function make(meta: Meta, fillings: string[], berries: string[], now = Date.now()): Meal | null {
  const a = (meta.asdal ??= {}), bag = (a.bag ??= {});
  const need: Record<string, number> = { bread: 1 };
  for (const x of [...fillings, ...berries]) need[x] = (need[x] ?? 0) + 1;
  if (Object.entries(need).some(([id, n]) => (bag[id] ?? 0) < n)) return null;
  for (const [id, n] of Object.entries(need)) { bag[id]! -= n; if (!bag[id]) delete bag[id]; }
  a.meal = { until: now + MEAL_MS, ...powers(fillings, berries) };
  return a.meal;
}

export function describe(m: Omit<Meal, 'until'>): string[] {
  const out: string[] = [];
  if (m.type) out.push(`${TYPE_KO[m.type] ?? m.type} 타입 포켓몬이 자주 나온다`);
  if (m.catch) out.push('포켓몬을 잡기 쉬워진다');
  if (m.exp) out.push('받는 경험치가 늘어난다');
  if (m.shiny) out.push('색이 다른 포켓몬을 만나기 쉬워진다');
  return out;
}
