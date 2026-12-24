// 포켓몬 피크로스 (the Smart Rotom's game app): colour nonograms of Pokemon. Puzzles come from `tools/picross.py`: each
// Gen 7 menu icon used pixel for pixel (cropped, not scaled), its colours merged down to five, kept only when a colour
// line solver finishes it (one solution, no guessing). A clue is a run of one colour; runs of the same colour have a gap
// between them, runs of different colours may touch.
// Picross DS's assist rule: a wrong fill costs time (an empty cell turns into an X; a cell of another colour stays
// empty); the board is done when every coloured cell is filled.
import data from '../../data/picross.json'; // not in data/gen: kept out of the gamedata chunk, loaded with the game

export interface Puzzle { n: number; w: number; h: number; p: string[]; g: string }
export const PUZZLES = data as Puzzle[];
export type PicrossSize = 's' | 'm' | 'l';
/** Board classes by the longer side; time in seconds, pay = TP for a board solved at once (down to 60% at the buzzer). */
export const PIC_SIZES: Record<PicrossSize, { label: string; max: number; time: number; pay: number; penalty: number }> = {
  s: { label: '작은 판', max: 19, time: 15 * 60, pay: 800, penalty: 20 },
  m: { label: '중간 판', max: 24, time: 25 * 60, pay: 1400, penalty: 30 },
  l: { label: '큰 판', max: 30, time: 40 * 60, pay: 2200, penalty: 40 },
};
export const sizeOf = (p: Puzzle): PicrossSize => { const m = Math.max(p.w, p.h); return m <= PIC_SIZES.s.max ? 's' : m <= PIC_SIZES.m.max ? 'm' : 'l'; };

/** The solution, cell by cell: 0 empty, 1.. a colour (`p.p[c - 1]`). */
export const solutionOf = (p: Puzzle): number[] => p.g.split('.').flatMap(r => [...r].map(Number));
/** A clue: a run of `n` cells of colour `c`. */
export interface Run { n: number; c: number }
export function lineClue(line: number[]): Run[] {
  const out: Run[] = [];
  let run = 0, col = 0;
  for (const v of line) {
    if (v && v === col) run++;
    else { if (run) out.push({ n: run, c: col }); run = v ? 1 : 0; col = v; }
  }
  if (run) out.push({ n: run, c: col });
  return out;
}
export function clues(sol: number[], w: number, h: number) {
  const rows = Array.from({ length: h }, (_, y) => lineClue(sol.slice(y * w, y * w + w)));
  const cols = Array.from({ length: w }, (_, x) => lineClue(Array.from({ length: h }, (_, y) => sol[y * w + x]!)));
  return { rows, cols };
}
/** A puzzle of that class, avoiding the recently played ones where possible. */
export function pickPuzzle(size: PicrossSize, recent: number[] = [], r: () => number = Math.random): Puzzle {
  const all = PUZZLES.filter(p => sizeOf(p) === size);
  const fresh = all.filter(p => !recent.includes(p.n));
  const pool = fresh.length ? fresh : all;
  return pool[Math.floor(r() * pool.length)]!;
}
/** A cell on the board: 0 empty, 1.. filled with that colour, X_MARK (the player's X), X_WRONG (a wrong fill turned over). */
export type Cell = number;
export const X_MARK = -1, X_WRONG = -2;
export const isDone = (sol: number[], cells: Cell[]) => sol.every((v, i) => !v || cells[i] === v);
/** TP for a solved board: the full pay with time left, down to 60% at the buzzer. */
export const picrossPay = (size: PicrossSize, left: number) => Math.round(PIC_SIZES[size].pay * (0.6 + 0.4 * Math.max(0, Math.min(1, left / PIC_SIZES[size].time))));
/** A line whose coloured cells are all filled (its clue is shown dimmed). */
export function lineDone(sol: number[], cells: Cell[], idx: number[]) {
  return idx.every(i => !sol[i] || cells[i] === sol[i]);
}
/** Readable text on a colour: dark on light colours, white on dark ones. */
export function inkOn(hex: string) {
  const v = parseInt(hex, 16), r = v >> 16, g = (v >> 8) & 255, b = v & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#1b1b1b' : '#fff';
}
