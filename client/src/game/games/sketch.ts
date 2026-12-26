// 루브도의 그림 맞히기 (the 퍼즐 게임기, 2026-12): the game's own picture of a Pokemon comes out from under the brush, coarse first,
// finer with every layer; the earlier it is named, the more it is worth. Rules only; the window: ui/components/games/Sketch.tsx.
import { ORIGINAL_SPECIES, species } from '../dex';
import { cryChoices } from './cryQuiz';
import { scorePay } from './pay';

export type SketchMode = 'pick' | 'write';
export const SK_ROUNDS = 10;
/** Seconds until the picture is finished, and then to give up. */
export const SK_TIME = 24, SK_EXTRA = 6;
export const SK_MAX = 100, SK_MIN = 20;
/** Points a wrong answer costs, and what writing the name is worth. */
export const SK_WRONG = 15, SK_WRITE = 1.5;
/** Every base kind of the original games (the pictures go by dex number: no regional forms, Megas or 포모나). */
export const SKETCH_POOL = ORIGINAL_SPECIES.filter(id => { const s = species(id); return !s.forme && s.num > 0 && s.num <= 1025; });

/** What the picture is worth after `t` seconds (100 at once, 20 when it is finished) with `wrong` misses; nothing below 5 while it lasts. */
export function sketchPoints(t: number, wrong: number, mode: SketchMode): number {
  if (t >= SK_TIME + SK_EXTRA) return 0;
  const base = SK_MAX - (SK_MAX - SK_MIN) * Math.min(1, Math.max(0, t) / SK_TIME);
  return Math.round(Math.max(5, base - wrong * SK_WRONG) * (mode === 'write' ? SK_WRITE : 1));
}
/** 0.7 TP a point, all the way. */
export const SK_TOP = SK_ROUNDS * SK_MAX * SK_WRITE;
export const sketchPay = (points: number) => Math.round(scorePay([[0, 0], [SK_TOP, SK_TOP * 0.7]], points));
/** Ten different Pokemon, and six names for each (the later ones nearer to each other). */
export function sketchRun(rand = Math.random): { mon: string; choices: string[] }[] {
  const left = [...SKETCH_POOL], out: { mon: string; choices: string[] }[] = [];
  while (out.length < SK_ROUNDS) { const mon = left.splice(Math.floor(rand() * left.length), 1)[0]!; out.push({ mon, choices: cryChoices(mon, 10, SKETCH_POOL) }); }
  return out;
}
/** Is the written name right? Spaces, dots and signs don't count. */
export const sameName = (a: string, b: string) => { const f = (s: string) => s.normalize('NFC').replace(/[\s.:·'’-]/g, '').toLowerCase(); return f(a) !== '' && f(a) === f(b); };

/** One stroke of the brush: where (0-1 of the picture), how wide / long, which way, when (0-1 of SK_TIME) and how fine the picture shows there. */
export interface Stroke { x: number; y: number; w: number; l: number; a: number; at: number; fine: number }
const LAYERS = [{ n: 5, fine: 5, to: 0.34 }, { n: 8, fine: 11, to: 0.62 }, { n: 12, fine: 24, to: 0.84 }, { n: 16, fine: 96, to: 1 }];
export function sketchStrokes(rand = Math.random): Stroke[] {
  const out: Stroke[] = [];
  let from = 0;
  for (const L of LAYERS) {
    const cells: [number, number][] = [];
    for (let y = 0; y < L.n; y++) for (let x = 0; x < L.n; x++) cells.push([x, y]);
    for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [cells[i], cells[j]] = [cells[j]!, cells[i]!]; }
    cells.forEach(([x, y], i) => out.push({ x: (x + 0.5 + (rand() - 0.5) * 0.4) / L.n, y: (y + 0.5 + (rand() - 0.5) * 0.4) / L.n, w: 1.35 / L.n, l: 1.9 / L.n, a: (rand() - 0.5) * 1.6 + (rand() < 0.5 ? 0 : Math.PI / 2), at: from + ((L.to - from) * (i + 1)) / cells.length, fine: L.fine }));
    from = L.to;
  }
  return out;
}
