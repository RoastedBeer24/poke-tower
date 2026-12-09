// 블랙잭: six decks, dealer stands on all 17s, blackjack pays 3:2, double on any first two cards, one split (split aces
// take one card each; 21 after a split is not a blackjack), no insurance.
import type { PCard } from './cards';

export const BJ_BETS = [10, 30, 50, 100] as const;
export function bjValue(cards: PCard[]): { total: number; soft: boolean } {
  let total = 0, aces = 0;
  for (const c of cards) { if (c.r === 14) { aces++; total += 11; } else total += Math.min(10, c.r); }
  while (total > 21 && aces) { total -= 10; aces--; }
  return { total, soft: aces > 0 };
}
export const isBlackjack = (cards: PCard[]) => cards.length === 2 && bjValue(cards).total === 21;
export const canSplit = (cards: PCard[]) => cards.length === 2 && Math.min(10, cards[0]!.r === 14 ? 11 : cards[0]!.r) === Math.min(10, cards[1]!.r === 14 ? 11 : cards[1]!.r);
/** The dealer draws to 17 (stands on soft 17). */
export function dealerPlay(hand: PCard[], draw: () => PCard): PCard[] {
  const h = hand.slice();
  while (bjValue(h).total < 17) h.push(draw());
  return h;
}
/** What a hand gets back (stake included) against the dealer's final hand. */
export function bjReturn(hand: PCard[], bet: number, dealer: PCard[], opts: { natural?: boolean } = {}): number {
  const p = bjValue(hand).total, d = bjValue(dealer).total;
  const dbj = isBlackjack(dealer);
  if (p > 21) return 0;
  if (opts.natural && isBlackjack(hand)) return dbj ? bet : Math.floor(bet * 2.5);
  if (dbj) return 0;
  if (d > 21 || p > d) return bet * 2;
  return p === d ? bet : 0;
}
