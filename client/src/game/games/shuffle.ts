// 포켓몬 셔플 (the Smart Rotom's game app), after Pokemon Shuffle: a 6x6 board of four support Pokemon. Move any
// piece onto any other place (they swap); a move must make a line of 3+ or it springs back. Every line hits the stage
// Pokemon for the support's power x the type match-up x the line's length x the chain; pieces fall and refill. The foe
// drops rocks every few moves; a rock breaks when a line clears next to it. Beat it before the moves run out.
import { Dex, species, ALL_SPECIES, isLegendary } from '../dex';

export const SH_N = 6;
export const ROCK = 9;
export type ShBoard = number[]; // support index 0-3, ROCK, -1 = empty (between falls)
export interface ShSupport { id: string; type: string; power: number }
export interface ShStage { foe: string; hp: number; moves: number; rockEvery: number; rocks: number; pay: number; perMove: number }
export type ShLevel = 'normal' | 'hard';
export const SH_LEVELS: Record<ShLevel, { label: string; hp: number; moves: number; rockEvery: number; rocks: number; pay: number; perMove: number }> = {
  normal: { label: '보통', hp: 4500, moves: 15, rockEvery: 4, rocks: 2, pay: 220, perMove: 18 },
  hard: { label: '어려움', hp: 8500, moves: 14, rockEvery: 3, rocks: 3, pay: 480, perMove: 34 },
};

/** A support's attack power: 50-100 from its best attacking stat. */
export function supportOf(id: string): ShSupport {
  const s = species(id);
  const best = Math.max(s.baseStats.atk, s.baseStats.spa);
  return { id: s.id, type: s.types[0]!, power: Math.round(Math.max(50, Math.min(100, 30 + best * 0.5))) };
}
export const typeMult = (type: string, foe: string) => {
  const t = species(foe).types;
  if (!Dex.getImmunity(type, t)) return 0.25; // Shuffle: "not very effective" instead of nothing
  const e = Dex.getEffectiveness(type, t);
  return e >= 2 ? 4 : e === 1 ? 2 : e === 0 ? 1 : e === -1 ? 0.5 : 0.25;
};
/** Stage foes: fully evolved, non-legendary. */
export const SH_FOES = ALL_SPECIES.filter(id => { const s = species(id); return !s.nfe && !isLegendary(id) && !s.forme && s.num <= 1025; });
export function makeStage(level: ShLevel, r: () => number = Math.random): ShStage {
  const L = SH_LEVELS[level];
  return { foe: SH_FOES[Math.floor(r() * SH_FOES.length)]!, hp: L.hp, moves: L.moves, rockEvery: L.rockEvery, rocks: L.rocks, pay: L.pay, perMove: L.perMove };
}
/** Supports for a foe: the four with the best match-up x power among `pool` (the box), filled from `fill`. */
export function autoSupports(foe: string, pool: string[], fill: string[] = ['pikachu', 'charizard', 'blastoise', 'venusaur']): string[] {
  const score = (id: string) => { const s = supportOf(id); return typeMult(s.type, foe) * s.power; };
  const uniq: string[] = [...new Set(pool.map(id => species(id).id as string))].sort((a, b) => score(b) - score(a));
  const out: string[] = uniq.slice(0, 4);
  for (const f of fill) if (out.length < 4 && !out.includes(f)) out.push(f);
  return out;
}

const at = (b: ShBoard, x: number, y: number) => (x < 0 || y < 0 || x >= SH_N || y >= SH_N ? -2 : b[y * SH_N + x]!);
/** Lines of 3+ of one support (rocks never match): the cells of each. */
export function findLines(b: ShBoard): { kind: number; cells: number[] }[] {
  const out: { kind: number; cells: number[] }[] = [];
  for (const horiz of [true, false]) {
    for (let a = 0; a < SH_N; a++) {
      let run: number[] = [];
      for (let k = 0; k <= SH_N; k++) {
        const x = horiz ? k : a, y = horiz ? a : k;
        const v = k < SH_N ? at(b, x, y) : -3;
        if (run.length && v === b[run[0]!] && v >= 0 && v < ROCK) { run.push(y * SH_N + x); continue; }
        if (run.length >= 3) out.push({ kind: b[run[0]!]!, cells: run });
        run = v >= 0 && v < ROCK ? [y * SH_N + x] : [];
      }
    }
  }
  return out;
}
/** A board with no line on it to start. */
export function makeBoard(r: () => number = Math.random): ShBoard {
  for (;;) {
    const b = Array.from({ length: SH_N * SH_N }, () => Math.floor(r() * 4));
    if (!findLines(b).length) return b;
  }
}
export function swap(b: ShBoard, i: number, j: number): ShBoard { const c = b.slice(); [c[i], c[j]] = [c[j]!, c[i]!]; return c; }
/** A move is allowed if it makes a line (rocks can't be moved). */
export const canMove = (b: ShBoard, i: number, j: number) => i !== j && b[i]! < ROCK && b[j]! < ROCK && b[i] !== b[j] && findLines(swap(b, i, j)).length > 0;

export interface ShClear { lines: { kind: number; cells: number[] }[]; rocks: number[]; damage: number; chain: number }
/** Damage of one clear: each line = power x match-up x (1 / 1.5 / 2 for 3 / 4 / 5+) x the chain bonus. */
export function lineDamage(sup: ShSupport, foe: string, len: number, chain: number) {
  return Math.round(sup.power * typeMult(sup.type, foe) * (len >= 5 ? 2 : len === 4 ? 1.5 : 1) * (1 + 0.15 * (chain - 1)));
}
/** One step of resolving: clear the lines (and rocks next to them), let pieces fall, refill. null when nothing clears. */
export function resolveStep(b: ShBoard, sups: ShSupport[], foe: string, chain: number, r: () => number = Math.random): { clear: ShClear; after: ShBoard; cleared: ShBoard } | null {
  const lines = findLines(b);
  if (!lines.length) return null;
  const gone = new Set(lines.flatMap(l => l.cells));
  const rocks = new Set<number>();
  for (const i of gone) {
    const x = i % SH_N, y = Math.floor(i / SH_N);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (at(b, x + dx, y + dy) === ROCK) rocks.add((y + dy) * SH_N + x + dx);
  }
  const damage = lines.reduce((s, l) => s + lineDamage(sups[l.kind]!, foe, l.cells.length, chain), 0);
  const cleared = b.map((v, i) => (gone.has(i) || rocks.has(i) ? -1 : v));
  const after = cleared.slice();
  for (let x = 0; x < SH_N; x++) {
    const col = [] as number[];
    for (let y = SH_N - 1; y >= 0; y--) if (after[y * SH_N + x]! >= 0) col.push(after[y * SH_N + x]!);
    for (let y = SH_N - 1, k = 0; y >= 0; y--, k++) after[y * SH_N + x] = k < col.length ? col[k]! : Math.floor(r() * sups.length);
  }
  return { clear: { lines, rocks: [...rocks], damage, chain }, after, cleared };
}
/** The foe's disruption: rocks on random pieces (never making the board unplayable is not guaranteed; the board reshuffles if no move is left). */
export function dropRocks(b: ShBoard, n: number, r: () => number = Math.random): ShBoard {
  const c = b.slice();
  const free = c.map((v, i) => (v < ROCK ? i : -1)).filter(i => i >= 0);
  for (let k = 0; k < n && free.length; k++) c[free.splice(Math.floor(r() * free.length), 1)[0]!] = ROCK;
  return c;
}
export const hasMove = (b: ShBoard) => { for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (canMove(b, i, j)) return true; return false; };
/** Shuffle the non-rock pieces until a move exists and no line stands. */
export function reshuffle(b: ShBoard, r: () => number = Math.random): ShBoard {
  for (let t = 0; t < 200; t++) {
    const pieces = b.filter(v => v < ROCK);
    for (let i = pieces.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pieces[i], pieces[j]] = [pieces[j]!, pieces[i]!]; }
    let k = 0;
    const c = b.map(v => (v < ROCK ? pieces[k++]! : v));
    if (!findLines(c).length && hasMove(c)) return c;
  }
  return makeBoard(r); // too many rocks: a fresh board
}
export const shufflePay = (st: ShStage, movesLeft: number) => st.pay + st.perMove * movesLeft;
/** Out of moves: up to 40% of the clear pay by the damage done. */
export const shuffleLoss = (st: ShStage, hpLeft: number) => Math.round(st.pay * 0.4 * Math.max(0, 1 - hpLeft / st.hp));
