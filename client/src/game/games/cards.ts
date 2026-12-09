// Playing cards for 블랙잭 and 텍사스 홀덤: a card is rank 2..14 (14 = A) and a suit.
import { shuffle } from './common';

export type Suit = 's' | 'h' | 'd' | 'c';
export interface PCard { r: number; s: Suit }
export const SUITS: Suit[] = ['s', 'h', 'd', 'c'];
export const SUIT_MARK: Record<Suit, string> = { s: '♠', h: '♥', d: '♦', c: '♣' };
export const rankText = (r: number) => (r === 14 ? 'A' : r === 13 ? 'K' : r === 12 ? 'Q' : r === 11 ? 'J' : String(r));
export const cardText = (c: PCard) => rankText(c.r) + SUIT_MARK[c.s];
export function deck(n = 1, r: () => number = Math.random): PCard[] {
  const one: PCard[] = SUITS.flatMap(s => Array.from({ length: 13 }, (_, i) => ({ r: i + 2, s })));
  return shuffle(Array.from({ length: n }, () => one).flat(), r);
}
