// 포켓몬 피크로스 (the Smart Rotom's game app): nonograms of Pokemon silhouettes. Puzzles come from `tools/picross.py`
// (Gen 7 menu icons → 10x10 / 15x15 silhouettes that a line solver finishes, so each has one solution and needs no guess).
// Picross DS's assist rule: a wrong fill is turned into an X and costs time; the board is done when every filled
// cell is found.
import data from '../../data/picross.json'; // not in data/gen: kept out of the gamedata chunk, loaded with the game

export interface Puzzle { n: number; s: number; g: string }
export const PUZZLES = data as Puzzle[];
export type PicrossSize = 10 | 15;
export const PIC_SIZES: Record<PicrossSize, { label: string; time: number; pay: number; penalty: number }> = {
  10: { label: '10×10', time: 5 * 60, pay: 150, penalty: 20 },
  15: { label: '15×15', time: 12 * 60, pay: 350, penalty: 40 },
};

/** Rows are hex numbers, the leftmost cell in the top bit. */
export const solutionOf = (p: Puzzle): boolean[] => p.g.split('.').flatMap(r => { const v = parseInt(r, 16); return Array.from({ length: p.s }, (_, x) => ((v >> (p.s - 1 - x)) & 1) === 1); });
export function lineClue(line: boolean[]): number[] {
  const out: number[] = [];
  let run = 0;
  for (const v of line) { if (v) run++; else if (run) { out.push(run); run = 0; } }
  if (run) out.push(run);
  return out.length ? out : [0];
}
export function clues(sol: boolean[], n: number) {
  const rows = Array.from({ length: n }, (_, y) => lineClue(sol.slice(y * n, y * n + n)));
  const cols = Array.from({ length: n }, (_, x) => lineClue(Array.from({ length: n }, (_, y) => sol[y * n + x]!)));
  return { rows, cols };
}
/** A puzzle of that size, avoiding the recently played ones where possible. */
export function pickPuzzle(size: PicrossSize, recent: number[] = [], r: () => number = Math.random): Puzzle {
  const all = PUZZLES.filter(p => p.s === size);
  const fresh = all.filter(p => !recent.includes(p.n));
  const pool = fresh.length ? fresh : all;
  return pool[Math.floor(r() * pool.length)]!;
}
/** 0 empty, 1 filled, 2 X (by the player), 3 X (a wrong fill the game turned over). */
export type Cell = 0 | 1 | 2 | 3;
export const isDone = (sol: boolean[], cells: Cell[]) => sol.every((v, i) => !v || cells[i] === 1);
/** TP for a solved board: the full pay with time left, down to 60% at the buzzer. */
export const picrossPay = (size: PicrossSize, left: number) => Math.round(PIC_SIZES[size].pay * (0.6 + 0.4 * Math.max(0, Math.min(1, left / PIC_SIZES[size].time))));
/** A line whose filled cells already match its clue (shown dimmed). */
export function lineDone(sol: boolean[], cells: Cell[], idx: number[]) {
  return idx.every(i => !sol[i] || cells[i] === 1);
}
