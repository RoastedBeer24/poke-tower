// Trainer card backgrounds: bought with TP in the TP shop; the special ones need facility symbols or clears.
import { PARTY_OPEN } from './games/common';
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

// 테두리 (card frames): CSS gradients around the card. The first ones are free; the rest come with achievements.
export interface CardFrame { id: string; name: string; bg: string; glow?: string; need?: string; ok?: (m: Meta) => boolean }
const achN = (m: Meta) => (m.achievements ?? []).length;
const hasAch = (id: string) => (m: Meta) => (m.achievements ?? []).includes(id);
const achNeed = (id: string) => `업적 「${ACHIEVEMENTS.find(a => a.id === id)?.name ?? id}」`;
export const CARD_FRAMES: CardFrame[] = [
  { id: 'none', name: '없음', bg: 'transparent' },
  { id: 'steel', name: '강철', bg: 'linear-gradient(135deg, #e4e8f0, #7d879c 50%, #c9d0dc)' },
  { id: 'ink', name: '먹색', bg: 'linear-gradient(135deg, #3a4258, #0b0f18)' },
  { id: 'bronze', name: '동메달', bg: 'linear-gradient(135deg, #f3b98a, #8a4a1a 45%, #e09a5a 70%, #6a3410)', need: '업적 10개', ok: m => achN(m) >= 10 },
  { id: 'silver', name: '은메달', bg: 'linear-gradient(135deg, #ffffff, #8e9bb0 45%, #eef2f8 70%, #7a869a)', need: '업적 25개', ok: m => achN(m) >= 25 },
  { id: 'gold', name: '금메달', bg: 'linear-gradient(135deg, #fff4b0, #c8901c 45%, #ffe066 70%, #9a6a10)', glow: '0 0 14px rgba(255, 210, 80, .55)', need: '업적 50개', ok: m => achN(m) >= 50 },
  { id: 'prism', name: '프리즘', bg: 'conic-gradient(from 30deg, #ff6a6a, #ffd86a, #7aff8a, #6ad7ff, #a07aff, #ff6ad5, #ff6a6a)', glow: '0 0 16px rgba(160, 200, 255, .55)', need: '업적 80개', ok: m => achN(m) >= 80 },
  { id: 'crown', name: '챔피언', bg: 'linear-gradient(135deg, #7a0f18, #ffd84a 30%, #b8202c 55%, #ffd84a 80%, #7a0f18)', need: achNeed('champion'), ok: hasAch('champion') },
  { id: 'frontier', name: '프론티어', bg: 'repeating-linear-gradient(45deg, #ffd84a 0 8px, #2a3350 8px 16px)', need: achNeed('streak-50'), ok: hasAch('streak-50') },
  { id: 'star', name: '별빛', bg: 'radial-gradient(#fff 1px, transparent 2px) 0 0 / 9px 9px, linear-gradient(135deg, #2a3a9a, #8a5ad8)', need: achNeed('shiny-10'), ok: hasAch('shiny-10') },
  { id: 'wave', name: '물결', bg: 'repeating-radial-gradient(circle at 0 100%, #3a8ee0 0 6px, #9fd4ff 6px 10px)', need: achNeed('fish-50'), ok: hasAch('fish-50') },
  ...(PARTY_OPEN ? [
  { id: 'party', name: '파티', bg: 'repeating-linear-gradient(135deg, #ef5350 0 8px, #ffd23c 8px 16px, #4fb3f0 16px 24px, #6fcf6a 24px 32px)', need: achNeed('party-win'), ok: hasAch('party-win') },
  { id: 'ribbon', name: '리본', bg: 'linear-gradient(135deg, #ff8fb3, #fff0f5 30%, #e0457b 50%, #fff0f5 70%, #ff8fb3)', glow: '0 0 12px rgba(255, 120, 170, .5)', need: achNeed('party-ribbon'), ok: hasAch('party-ribbon') },
  ] : []),
  { id: 'ember', name: '불씨', bg: 'linear-gradient(0deg, #ff4a1a, #ffb84a 60%, #ffe8a0)', glow: '0 0 12px rgba(255, 120, 40, .5)', need: achNeed('smith-6'), ok: hasAch('smith-6') },
  { id: 'cave', name: '광맥', bg: 'radial-gradient(circle at 30% 40%, #8fe0f0 0 3px, transparent 4px) 0 0 / 18px 18px, linear-gradient(135deg, #5a4a3a, #2a221a)', need: achNeed('vein-50'), ok: hasAch('vein-50') },
  { id: 'neon', name: '네온', bg: 'linear-gradient(90deg, #ff3ad8, #3ad8ff)', glow: '0 0 14px rgba(255, 60, 220, .55)', need: achNeed('corner-500'), ok: hasAch('corner-500') },
  { id: 'leaf', name: '새싹', bg: 'linear-gradient(135deg, #a8e070, #2f7a4a)', need: achNeed('scout-10'), ok: hasAch('scout-10') },
  { id: 'duel', name: '라이벌', bg: 'linear-gradient(135deg, #d8453b 50%, #3b78d8 50%)', need: achNeed('pvp-10'), ok: hasAch('pvp-10') },
  // 게임코너 경품 교환소 (games/gp.ts PRIZES 'f:<id>', kept in meta.prizes)
  { id: 'coin', name: '코인', bg: 'radial-gradient(circle at 30% 30%, #fff6c0 0 3px, transparent 4px) 0 0 / 14px 14px, linear-gradient(135deg, #f0c040, #a8740c)', need: '경품 교환소', ok: m => !!m.prizes?.includes('f:coin') },
  { id: 'jackpot', name: '잭팟', bg: 'repeating-linear-gradient(90deg, #d8202c 0 10px, #ffd84a 10px 20px, #1a6ad8 20px 30px)', glow: '0 0 14px rgba(255, 216, 74, .6)', need: '경품 교환소', ok: m => !!m.prizes?.includes('f:jackpot') },
  { id: 'capsule', name: '캡슐', bg: 'radial-gradient(circle at 50% 0, #ff7aa8 0 40%, transparent 41%), radial-gradient(circle at 50% 100%, #7ad0ff 0 40%, transparent 41%), #f4f4f8', need: '경품 교환소', ok: m => !!m.prizes?.includes('f:capsule') },
];
export const cardFrame = (id?: string) => CARD_FRAMES.find(f => f.id === id) ?? CARD_FRAMES[0]!;
export const frameOpen = (m: Meta, f: CardFrame) => !f.ok || f.ok(m);
