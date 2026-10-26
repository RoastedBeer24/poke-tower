// Game Corner: a slot machine paid in BP, and 포켓 증권 — a small stock market whose prices every client
// computes from the clock (no server), so everyone sees the same board.

// ---- Slots ----
export type Reel = 'seven' | 'bar' | 'pikachu' | 'marill' | 'oddish' | 'cherry';
export const REEL: Reel[] = ['seven', 'bar', 'pikachu', 'marill', 'oddish', 'cherry'];
const WEIGHT: Record<Reel, number> = { seven: 1, bar: 2, pikachu: 3, marill: 4, oddish: 5, cherry: 5 };
const TRIPLE: Record<Reel, number> = { seven: 100, bar: 30, pikachu: 15, marill: 8, oddish: 5, cherry: 4 };
export const SPINS_PER_DAY = 30;
export const BETS = [1, 3, 5] as const;

function weighted(r: () => number): Reel {
  let x = r() * 20;
  for (const s of REEL) { x -= WEIGHT[s]; if (x < 0) return s; }
  return 'cherry';
}
export const spin = (r: () => number = Math.random): [Reel, Reel, Reel] => [weighted(r), weighted(r), weighted(r)];

/** Payout as a multiple of the bet: three of a kind, else cherries from the left. */
export function payout(reels: Reel[]): number {
  if (reels[0] === reels[1] && reels[1] === reels[2]) return TRIPLE[reels[0]];
  if (reels[0] === 'cherry' && reels[1] === 'cherry') return 5;
  if (reels[0] === 'cherry') return 2;
  return 0;
}
/** Expected return per BP bet (for the tests: the house keeps a little). */
export function slotReturn(): number {
  let ev = 0;
  for (const a of REEL) for (const b of REEL) for (const c of REEL) ev += (WEIGHT[a] / 20) * (WEIGHT[b] / 20) * (WEIGHT[c] / 20) * payout([a, b, c]);
  return ev;
}
export const today = () => new Date().toDateString();

// ---- Stocks ----
export interface Company { id: string; name: string; desc: string; base: number; swing: number }
export const COMPANIES: Company[] = [
  { id: 'silph', name: '실프주식회사', desc: '몬스터볼과 기술머신의 명가', base: 60, swing: 0.25 },
  { id: 'devon', name: '데봉코퍼레이션', desc: '호연의 기술 기업. 포켓내비 제조', base: 45, swing: 0.3 },
  { id: 'macro', name: '매크로코스모스', desc: '가라르의 거대 복합 기업', base: 90, swing: 0.2 },
  { id: 'aether', name: '에테르재단', desc: '포켓몬 보호와 연구… 라고 한다', base: 30, swing: 0.45 },
  { id: 'friendly', name: '프렌들리숍', desc: '어느 마을에나 있는 그 가게', base: 20, swing: 0.15 },
];
export const TICK_MS = 10 * 60 * 1000; // prices move every 10 minutes
export const tickNow = (now = Date.now()) => Math.floor(now / TICK_MS);
export const MAX_SHARES = 99;
const h = (s: string) => { let x = 2166136261; for (const c of s) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return (x >>> 0) / 2 ** 32; };

/** A company's price at a tick: slow waves plus a little noise, around its base, never below 1. */
export function price(c: Company, tick: number): number {
  const p1 = 30 + h(c.id + 'p1') * 40, p2 = 6 + h(c.id + 'p2') * 8; // periods in ticks (5-12 h, 1-2 h)
  const w = Math.sin((2 * Math.PI * tick) / p1 + h(c.id) * 6.28) * c.swing
    + Math.sin((2 * Math.PI * tick) / p2 + h(c.id + 'b') * 6.28) * c.swing * 0.45
    + (h(`${c.id}:${tick}`) - 0.5) * c.swing * 0.5;
  return Math.max(1, Math.round(c.base * (1 + w)));
}
/** Buying costs 3% over the price (rounded up), so flipping inside one tick never pays. */
export const buyPrice = (c: Company, tick: number) => Math.ceil(price(c, tick) * 1.03);
export const sellPrice = price;

/** A headline for how a company moved since the last tick. */
export function news(c: Company, tick: number): string {
  const a = price(c, tick - 1), b = price(c, tick);
  const pct = ((b - a) / a) * 100;
  const pick = (l: string[]) => l[Math.floor(h(`${c.id}~${tick}`) * l.length)];
  if (pct >= 8) return pick([`${c.name}, 신제품 발표로 주가 급등!`, `${c.name} 실적 호조… 투자자들 환호`, `${c.name}, 챔피언과 후원 계약 체결 소문`]);
  if (pct >= 2) return pick([`${c.name} 소폭 상승세`, `${c.name}, 매장 앞에 줄이 길어졌다`]);
  if (pct <= -8) return pick([`${c.name}, 리콜 사태로 주가 급락!`, `${c.name} 본사에 수상한 조직 출몰…?`, `${c.name} 실적 부진 발표`]);
  if (pct <= -2) return pick([`${c.name} 약보합`, `${c.name}, 경쟁사 신제품에 주춤`]);
  return `${c.name} 보합세`;
}
