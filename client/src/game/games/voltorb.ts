// 볼토리 뒤집기 (HGSS's Voltorb Flip): a 5x5 board of 1 / 2 / 3 cards and Voltorbs; each row and column shows its sum and
// Voltorb count. Flipping multiplies your coins; a Voltorb ends the round with nothing. Boards and levels follow HGSS:
// clear a board to go up a level, lose on Voltorb and you drop to the number of cards you had flipped (at most your level).
import { shuffle } from './common';

/** HGSS's boards per level: [twos, threes, voltorbs]. */
export const VF_BOARDS: [number, number, number][][] = [
  [[3, 1, 6], [0, 3, 6], [5, 0, 6], [2, 2, 6], [4, 1, 6]],
  [[1, 3, 7], [6, 0, 7], [3, 2, 7], [0, 4, 7], [5, 1, 7]],
  [[2, 3, 8], [7, 0, 8], [4, 2, 8], [1, 4, 8], [6, 1, 8]],
  [[3, 3, 8], [0, 5, 8], [8, 0, 10], [5, 2, 10], [2, 4, 10]],
  [[7, 1, 10], [4, 3, 10], [1, 5, 10], [9, 0, 10], [6, 2, 10]],
  [[3, 4, 10], [0, 6, 10], [8, 1, 10], [5, 3, 10], [2, 5, 10]],
  [[7, 2, 10], [4, 4, 10], [1, 6, 13], [9, 1, 13], [6, 3, 10]],
  [[0, 7, 10], [8, 2, 10], [5, 4, 10], [2, 6, 10], [7, 3, 10]],
];
export const VF_MAX = VF_BOARDS.length;
/** A card: 0 = Voltorb. */
export type Card = 0 | 1 | 2 | 3;

export function vfBoard(level: number, r: () => number = Math.random): Card[] {
  const sets = VF_BOARDS[Math.min(VF_MAX, Math.max(1, level)) - 1]!;
  const [two, three, volt] = sets[Math.floor(r() * sets.length)]!;
  const cards: Card[] = [...Array(two).fill(2), ...Array(three).fill(3), ...Array(volt).fill(0)];
  while (cards.length < 25) cards.push(1);
  return shuffle(cards, r);
}
export interface Hint { sum: number; volt: number }
export function vfHints(b: Card[]): { rows: Hint[]; cols: Hint[] } {
  const line = (cells: Card[]): Hint => ({ sum: cells.reduce<number>((a, c) => a + c, 0), volt: cells.filter(c => c === 0).length });
  return {
    rows: [0, 1, 2, 3, 4].map(y => line(b.slice(y * 5, y * 5 + 5))),
    cols: [0, 1, 2, 3, 4].map(x => line([0, 1, 2, 3, 4].map(y => b[y * 5 + x]!))),
  };
}
/** Coins so far: the product of flipped cards (0 before the first). */
export const vfCoins = (b: Card[], open: boolean[]) => (open.some(Boolean) ? b.reduce<number>((a, c, i) => (open[i] ? a * c : a), 1) : 0);
/** Cleared when every 2 and 3 is face up. */
export const vfCleared = (b: Card[], open: boolean[]) => b.every((c, i) => c < 2 || open[i]);
/** The level after a round. */
export function vfNextLevel(level: number, won: boolean, flipped: number): number {
  if (won) return Math.min(VF_MAX, level + 1);
  return Math.max(1, Math.min(level, flipped));
}
/** TP for a round's coins (HGSS's coins x3, 2026-12 economy pass). */
export const vfTp = (coins: number) => coins * 3;
