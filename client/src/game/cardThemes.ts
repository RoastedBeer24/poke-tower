// Trainer card backgrounds: bought with TP in the TP shop; the special ones need facility symbols or clears.
import type { Meta } from './types';
import { recordKey, type FacilityId } from './facility/facility';
import { ACHIEVEMENTS } from './meta';

export interface CardTheme { id: string; name: string; price: number; bg: string; need?: string; ok?: (m: Meta) => boolean; ach?: string }

const symbols = (m: Meta) => (['tower', 'house', 'factory', 'roulette'] as FacilityId[]).reduce((n, id) => n + [50, 100].reduce((k, l) => {
  const r = m.facilities?.[recordKey(id, l as 50 | 100)];
  return k + (r?.silver ? 1 : 0) + (r?.gold ? 1 : 0);
}, 0), 0);
const gold = (m: Meta, id: FacilityId) => [50, 100].some(l => m.facilities?.[recordKey(id, l as 50 | 100)]?.gold);

export const CARD_THEMES: CardTheme[] = [
  { id: 'default', name: '기본', price: 0, bg: 'linear-gradient(135deg, #1f2a44, #121a2c)' },
  { id: 'sky', name: '하늘', price: 500, bg: 'linear-gradient(135deg, #3a8ee0, #9fd4ff)' },
  { id: 'sunset', name: '노을', price: 500, bg: 'linear-gradient(135deg, #ff7a4a, #8a3a9a)' },
  { id: 'forest', name: '숲', price: 500, bg: 'linear-gradient(135deg, #2f7a4a, #a8d870)' },
  { id: 'night', name: '별밤', price: 1000, bg: 'radial-gradient(circle at 70% 20%, #4a5ab8, #0b0f2a 70%)' },
  { id: 'tower', name: '타워 타이쿤', price: 1500, bg: 'linear-gradient(135deg, #8a6a1a, #ffd84a 50%, #8a6a1a)', need: '배틀타워 금 상징', ok: m => gold(m, 'tower') },
  { id: 'factory', name: '팩토리 헤드', price: 1500, bg: 'repeating-linear-gradient(45deg, #2a3a48 0 12px, #3a5068 12px 24px)', need: '배틀팩토리 금 상징', ok: m => gold(m, 'factory') },
  { id: 'roulette', name: '룰렛 퀸', price: 1500, bg: 'conic-gradient(from 0deg, #d8453b, #c8901c, #3b78d8, #8a4fd0, #d8453b)', need: '배틀룰렛 금 상징', ok: m => gold(m, 'roulette') },
  { id: 'house', name: '샤틀레느', price: 1500, bg: 'linear-gradient(135deg, #f5d0e0, #b86a9a)', need: '배틀하우스 금 상징', ok: m => gold(m, 'house') },
  { id: 'frontier', name: '프론티어 정복자', price: 3000, bg: 'linear-gradient(135deg, #ffd84a, #ff6ad5, #5ad7ff, #6fdc5a)', need: '상징 8개 이상', ok: m => symbols(m) >= 8 },
  { id: 'champion', name: '챔피언', price: 2000, bg: 'linear-gradient(135deg, #b8202c, #1a1a2a)', need: '탑 정복', ok: m => m.clears >= 1 },
];
// One free background per achievement, unlocked when it is earned: colours and pattern from its id.
const hh = (s: string) => [...s].reduce((x, c) => (x * 31 + c.charCodeAt(0)) >>> 0, 11);
const PATTERN = [
  (a: string, b: string) => `linear-gradient(135deg, ${a}, ${b})`,
  (a: string, b: string) => `radial-gradient(circle at 30% 30%, ${b}, ${a} 70%)`,
  (a: string, b: string) => `repeating-linear-gradient(45deg, ${a} 0 10px, ${b} 10px 20px)`,
  (a: string, b: string) => `conic-gradient(from 45deg, ${a}, ${b}, ${a})`,
  (a: string, b: string) => `radial-gradient(${b} 2px, transparent 3px) 0 0 / 14px 14px, linear-gradient(160deg, ${a}, ${b})`,
];
CARD_THEMES.push(...ACHIEVEMENTS.map(a => {
  const x = hh(a.id), hue = x % 360;
  const bg = PATTERN[(x >>> 9) % PATTERN.length](`hsl(${hue} 55% 28%)`, `hsl(${(hue + 40) % 360} 70% 55%)`);
  return { id: `ach-${a.id}`, name: a.name, price: 0, bg, need: `업적 「${a.name}」`, ok: (m: Meta) => (m.achievements ?? []).includes(a.id), ach: a.id };
}));
export const cardTheme = (id?: string) => CARD_THEMES.find(t => t.id === id) ?? CARD_THEMES[0];
export const symbolCount = symbols;
