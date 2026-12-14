// Game Corner: a slot machine paid in TP. 포켓 증권 (stocks in TP) is in game/market.ts and re-exported below.
import { effectOn } from './market';

// ---- Slots ----
export type Reel = 'seven' | 'bar' | 'pikachu' | 'marill' | 'oddish' | 'cherry';
export const REEL: Reel[] = ['seven', 'bar', 'pikachu', 'marill', 'oddish', 'cherry'];
const WEIGHT: Record<Reel, number> = { seven: 1, bar: 2, pikachu: 3, marill: 4, oddish: 5, cherry: 5 };
const TRIPLE: Record<Reel, number> = { seven: 100, bar: 30, pikachu: 15, marill: 8, oddish: 5, cherry: 4 };
/** Paid spins a day (ten times the first number, owner's call); after them the machine spins for practice. */
export const SPINS_PER_DAY = 300;
export const BETS = [10, 30, 50] as const;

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
/** Expected return per TP bet (for the tests: the house keeps a little). */
export function slotReturn(): number {
  let ev = 0;
  for (const a of REEL) for (const b of REEL) for (const c of REEL) ev += (WEIGHT[a] / 20) * (WEIGHT[b] / 20) * (WEIGHT[c] / 20) * payout([a, b, c]);
  return ev;
}
export const today = () => new Date().toDateString();
/** Spins a day; 에테르재단 crashing keeps the corner open longer. */
export const spinsToday = () => SPINS_PER_DAY + (effectOn('aether') ? 100 : 0);

// ---- Stocks: 포켓 증권 lives in game/market.ts (re-exported here for older imports) ----
export * from './market';
