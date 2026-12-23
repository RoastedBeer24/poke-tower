// 포케도쿠 (the Game Corner's 퍼즐 게임기; rules from pokequiz.app's guide, owner's call): a type sudoku. Each cell takes one
// dual-type Pokemon, and both its types count in the cell's row, column and (6x6 / 9x9) box: no type twice in a unit.
// A unit has half as many cells as the board has types, so a full board without conflicts has every type exactly once
// in every unit. 3x3 uses 6 of the 18 types, 6x6 uses 12 (boxes of 2 rows x 3 columns), 9x9 all 18 (3x3 boxes).
// Boards are made so the starting clues fix the type pair of every cell (one layout; a solver checks it); a type pair is
// used at most once on a 3x3 board and at most twice on the bigger ones, and never more often than it has Pokemon.
// The same Pokemon may be used once per board. A board is done when every cell holds a Pokemon of two board types and
// nothing conflicts (it is not compared to the answer: any Pokemon of the right pair counts).
import { Dex, TYPES, koSpecies, koType } from '../dex';
import { FAN_MEGAS, REGION_FORM_IDS } from '../battle/custom';
import { Rng } from '../rng';
import { HOWTO, type HowToSection } from './howto';

export type DokuSize = 3 | 6 | 9;
export const DOKU_SIZES: DokuSize[] = [3, 6, 9];
const NT = 18;
/** A type pair as one number (a < b, type indices into TYPES). */
export const pairCode = (a: number, b: number) => (a < b ? a * NT + b : b * NT + a);
export const pairTypes = (c: number): [number, number] => [Math.floor(c / NT), c % NT];
const pairMask = (c: number) => (1 << Math.floor(c / NT)) | (1 << (c % NT));

export interface DokuMon {
  id: string;
  /** Korean name with its form ('라이츄 (알로라)'); en = the English name, for search. */
  name: string; en: string;
  /** both type indices in the Pokemon's own order (the first is shown first) */
  types: [number, number];
  pair: number;
  /** 초성 of the Korean name (no spaces), for 초성 search */
  cho: string;
}

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
/** '피카츄' -> 'ㅍㅋㅊ'; other characters stay as they are. */
export function choOf(s: string): string {
  let out = '';
  for (const ch of s) {
    const c = ch.charCodeAt(0);
    out += c >= 0xac00 && c <= 0xd7a3 ? CHO[Math.floor((c - 0xac00) / 588)] : ch;
  }
  return out;
}
const isCho = (s: string) => s.length > 0 && [...s].every(ch => CHO.includes(ch) || 'ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ'.includes(ch));
const norm = (s: string) => s.toLowerCase().replace(/[\s()\-.:'’]/g, '');

let MONS: DokuMon[] | null = null;
let BY_PAIR: Map<number, DokuMon[]> | null = null;
/** Every dual-type Pokemon the game knows from the original games, Megas and regional forms included. Forms of one species
 * with the same two types are one entry (블랙큐레무 / 화이트큐레무 = 큐레무). No fan-made Megas or 포모나 forms. */
export function dokuMons(): DokuMon[] {
  if (MONS) return MONS;
  const fan = new Set(Object.keys(FAN_MEGAS));
  const seen = new Set<string>();
  const out: DokuMon[] = [];
  for (const s of Dex.species.all()) {
    if (s.num <= 0 || s.num > 1025 || s.types.length !== 2) continue;
    if (s.isNonstandard && /CAP|Custom|LGPE|Pokestar/.test(s.isNonstandard)) continue;
    if (REGION_FORM_IDS.includes(s.id) || fan.has(s.id) || /Gmax|Totem|Eternamax/.test(s.forme ?? '')) continue;
    const a = TYPES.indexOf(s.types[0]!), b = TYPES.indexOf(s.types[1]!);
    if (a < 0 || b < 0) continue;
    const key = `${s.baseSpecies}:${pairCode(a, b)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const name = koSpecies(s.id);
    out.push({ id: s.id, name, en: s.name, types: [a, b], pair: pairCode(a, b), cho: choOf(name.replace(/\s/g, '')) });
  }
  MONS = out;
  BY_PAIR = new Map();
  for (const m of out) (BY_PAIR.get(m.pair) ?? BY_PAIR.set(m.pair, []).get(m.pair)!).push(m);
  return out;
}
export const monsOfPair = (c: number): DokuMon[] => { dokuMons(); return BY_PAIR!.get(c) ?? []; };
export const dokuMon = (id: string): DokuMon | undefined => dokuMons().find(m => m.id === id);

/** Units (rows, columns, boxes) of a board, as cell lists; and each cell's units. */
export function unitsOf(n: DokuSize): { units: number[][]; of: number[][] } {
  const units: number[][] = [];
  for (let r = 0; r < n; r++) units.push(Array.from({ length: n }, (_, c) => r * n + c));
  for (let c = 0; c < n; c++) units.push(Array.from({ length: n }, (_, r) => r * n + c));
  if (n > 3) {
    const bh = n === 6 ? 2 : 3, bw = 3;
    for (let br = 0; br < n; br += bh) for (let bc = 0; bc < n; bc += bw) {
      const u: number[] = [];
      for (let r = br; r < br + bh; r++) for (let c = bc; c < bc + bw; c++) u.push(r * n + c);
      units.push(u);
    }
  }
  const of: number[][] = Array.from({ length: n * n }, () => []);
  units.forEach((u, k) => u.forEach(i => of[i]!.push(k)));
  return { units, of };
}
/** The most a type pair may be used on a board of this size (the generator's rule, told to the player). */
export const pairLimit = (n: DokuSize) => (n === 3 ? 1 : 2);
export const DOKU_CLUES: Record<DokuSize, number> = { 3: 4, 6: 17, 9: 40 };

export interface DokuBoard {
  n: DokuSize;
  /** the board's types (indices into TYPES), in TYPES order */
  types: number[];
  /** the type pair of every cell (the answer layout) */
  pairs: number[];
  /** the Pokemon that fills each cell in the answer; clue cells keep theirs */
  answer: string[];
  /** clue cells */
  clue: boolean[];
}

interface Ctx { n: DokuSize; units: number[][]; of: number[][]; full: number; combos: number[]; limit: Map<number, number> }
function ctxOf(n: DokuSize, types: number[]): Ctx {
  const { units, of } = unitsOf(n);
  let full = 0;
  for (const t of types) full |= 1 << t;
  const combos: number[] = [];
  const limit = new Map<number, number>();
  for (let i = 0; i < types.length; i++) for (let j = i + 1; j < types.length; j++) {
    const c = pairCode(types[i]!, types[j]!), k = Math.min(pairLimit(n), monsOfPair(c).length);
    if (k > 0) { combos.push(c); limit.set(c, k); }
  }
  return { n, units, of, full, combos, limit };
}

/** Search layouts from a partial one (-1 = empty). `onSolution` returns true to stop. Returns false if the node budget ran out. */
function search(ctx: Ctx, start: number[], rng: Rng | null, onSolution: (p: number[]) => boolean, budget = 200000): boolean {
  const { units, of, full, combos, limit } = ctx;
  const cells = start.slice();
  const miss = units.map(() => full);
  const used = new Map<number, number>();
  for (let i = 0; i < cells.length; i++) if (cells[i]! >= 0) {
    const m = pairMask(cells[i]!);
    for (const u of of[i]!) miss[u] &= ~m;
    used.set(cells[i]!, (used.get(cells[i]!) ?? 0) + 1);
  }
  let nodes = 0, out = false;
  const rec = (): boolean => {
    if (++nodes > budget) { out = true; return true; }
    // the empty cell with the fewest candidates (and every unit's missing types still reachable)
    let best = -1, bestCands: number[] | null = null;
    const reach = units.map(() => 0);
    for (let i = 0; i < cells.length; i++) {
      if (cells[i]! >= 0) continue;
      const u = of[i]!;
      let avail = full;
      for (const k of u) avail &= miss[k]!;
      const cands: number[] = [];
      for (const c of combos) {
        const m = pairMask(c);
        if ((avail & m) === m && (used.get(c) ?? 0) < limit.get(c)!) cands.push(c);
      }
      if (!cands.length) return false;
      let cover = 0;
      for (const c of cands) cover |= pairMask(c);
      for (const k of u) reach[k] |= cover;
      if (!bestCands || cands.length < bestCands.length) { best = i; bestCands = cands; }
    }
    if (best < 0) return onSolution(cells.slice());
    for (let k = 0; k < units.length; k++) if ((reach[k]! & miss[k]!) !== miss[k]) return false;
    const list = rng ? rng.shuffle(bestCands!.slice()) : bestCands!;
    for (const c of list) {
      const m = pairMask(c);
      cells[best] = c;
      for (const u of of[best]!) miss[u] &= ~m;
      used.set(c, (used.get(c) ?? 0) + 1);
      const stop = rec();
      used.set(c, used.get(c)! - 1);
      for (const u of of[best]!) miss[u] |= m;
      cells[best] = -1;
      if (stop) return true;
    }
    return false;
  };
  rec();
  return !out;
}
/** How many layouts fit these clues (counted up to `cap`); -1 when the search gave up. */
export function countLayouts(n: DokuSize, types: number[], partial: number[], cap = 2, budget = 200000): number {
  const ctx = ctxOf(n, types);
  let k = 0;
  const done = search(ctx, partial, null, () => ++k >= cap, budget);
  return done || k >= cap ? k : -1;
}

/** A board for a seed: the same seed gives the same board on every device. */
export function makeDoku(n: DokuSize, seed: number): DokuBoard {
  const rng = new Rng(seed);
  for (let tries = 0; ; tries++) {
    const types = n === 9 ? TYPES.map((_, i) => i) : rng.shuffle(TYPES.map((_, i) => i)).slice(0, n * 2).sort((a, b) => a - b);
    const ctx = ctxOf(n, types);
    let full: number[] | null = null;
    search(ctx, Array(n * n).fill(-1), rng, p => { full = p; return true; }, n === 9 ? 60000 : 20000);
    if (!full) continue;
    const pairs: number[] = full;
    // take clues away while the layout stays the only one
    const partial = pairs.slice();
    let left = n * n;
    const order = rng.shuffle(pairs.map((_, i) => i));
    for (const i of order) {
      if (left <= DOKU_CLUES[n]) break;
      const keep = partial[i]!;
      partial[i] = -1;
      if (countLayouts(n, types, partial, 2, n === 9 ? 40000 : 20000) === 1) left--;
      else partial[i] = keep;
    }
    if (left > DOKU_CLUES[n] + (n === 9 ? 6 : n === 6 ? 3 : 1) && tries < 6) continue; // too many clues stuck: try another board
    // the answer's Pokemon: distinct, clue cells first
    const answer: string[] = Array(n * n).fill('');
    const left2 = new Map<number, DokuMon[]>();
    for (const c of new Set(pairs)) left2.set(c, rng.shuffle(monsOfPair(c).slice()));
    const cellOrder = pairs.map((_, i) => i).sort((a, b) => Number(partial[b]! >= 0) - Number(partial[a]! >= 0));
    for (const i of cellOrder) answer[i] = left2.get(pairs[i]!)!.pop()!.id;
    return { n, types, pairs, answer, clue: partial.map(p => p >= 0) };
  }
}

/** Daily seeds: the same board for everyone on a local day (one per size). */
export const dokuDailySeed = (day: number, n: DokuSize) => ((day * 2654435761) ^ (n * 40503) ^ 0x5d0c0) >>> 0;

// ---------- play ----------
/** A cell's note marks: one value per board type (index into board.types): 0 none, 1 candidate, 2 confirmed. */
export type Marks = number[];
export const nextMark = (v: number) => (v + 1) % 3;

/** Conflicting cells: a type twice in a unit, or the same Pokemon twice on the board. */
export function conflicts(b: DokuBoard, cells: (string | null)[]): Set<number> {
  const { units } = unitsOf(b.n);
  const bad = new Set<number>();
  for (const u of units) {
    const at = new Map<number, number[]>();
    for (const i of u) {
      const m = cells[i] ? dokuMon(cells[i]!) : undefined;
      if (!m) continue;
      for (const t of m.types) (at.get(t) ?? at.set(t, []).get(t)!).push(i);
    }
    for (const l of at.values()) if (l.length > 1) l.forEach(i => bad.add(i));
  }
  const by = new Map<string, number[]>();
  cells.forEach((id, i) => { if (id) (by.get(id) ?? by.set(id, []).get(id)!).push(i); });
  for (const l of by.values()) if (l.length > 1) l.forEach(i => bad.add(i));
  return bad;
}
/** Every cell filled with a Pokemon of two board types and nothing conflicts. */
export function isSolved(b: DokuBoard, cells: (string | null)[]): boolean {
  if (cells.some(c => !c)) return false;
  for (const id of cells) {
    const m = dokuMon(id!);
    if (!m || !m.types.every(t => b.types.includes(t))) return false;
  }
  return conflicts(b, cells).size === 0;
}
/** A type is done when every unit holds it exactly once. */
export function typeDone(b: DokuBoard, cells: (string | null)[], t: number): boolean {
  const { units } = unitsOf(b.n);
  return units.every(u => u.filter(i => { const m = cells[i] ? dokuMon(cells[i]!) : undefined; return m?.types.includes(t); }).length === 1);
}
/** Clear the marks of a placed Pokemon's types in the empty cells of its units (and all of its own cell's marks).
 * Returns what was cleared: [cell, board-type index, old value]. */
export function clearMarksFor(b: DokuBoard, cells: (string | null)[], marks: Marks[], at: number, id: string): [number, number, number][] {
  const out: [number, number, number][] = [];
  const m = dokuMon(id);
  marks[at]!.forEach((v, k) => { if (v) { out.push([at, k, v]); marks[at]![k] = 0; } });
  if (!m) return out;
  const { units, of } = unitsOf(b.n);
  const ks = m.types.map(t => b.types.indexOf(t)).filter(k => k >= 0);
  const seen = new Set<number>();
  for (const u of of[at]!) for (const i of units[u]!) {
    if (i === at || cells[i] || seen.has(i)) continue;
    seen.add(i);
    for (const k of ks) if (marks[i]![k]) { out.push([i, k, marks[i]![k]!]); marks[i]![k] = 0; }
  }
  return out;
}

/** Name search: Korean / English names (any part), 초성; prefix matches first; only Pokemon of two board types. */
export function searchMons(b: DokuBoard, q: string, max = 12): DokuMon[] {
  const s = q.trim();
  if (!s) return [];
  const pool = dokuMons().filter(m => m.types.every(t => b.types.includes(t)));
  const cho = isCho(s.replace(/\s/g, ''));
  const k = cho ? s.replace(/\s/g, '') : norm(s);
  const hits: [number, DokuMon][] = [];
  for (const m of pool) {
    const fields = cho ? [m.cho] : [norm(m.name), norm(m.en)];
    let best = -1;
    for (const f of fields) { const at = f.indexOf(k); if (at >= 0 && (best < 0 || at < best)) best = at; }
    if (best >= 0) hits.push([best === 0 ? 0 : 1, m]);
  }
  hits.sort((x, y) => x[0] - y[0] || x[1].name.length - y[1].name.length || x[1].name.localeCompare(y[1].name, 'ko'));
  return hits.slice(0, max).map(h => h[1]);
}

/** The hint panel: board pairs with no Pokemon, with one, and (6x6 / 9x9) with two. */
export function pairHints(b: DokuBoard): { none: number[]; one: [number, DokuMon[]][]; two: [number, DokuMon[]][] } {
  const none: number[] = [], one: [number, DokuMon[]][] = [], two: [number, DokuMon[]][] = [];
  for (let i = 0; i < b.types.length; i++) for (let j = i + 1; j < b.types.length; j++) {
    const c = pairCode(b.types[i]!, b.types[j]!), ms = monsOfPair(c);
    if (!ms.length) none.push(c); else if (ms.length === 1) one.push([c, ms]); else if (ms.length === 2 && b.n > 3) two.push([c, ms]);
  }
  return { none, one, two };
}
export const pairName = (c: number) => pairTypes(c).map(t => koType(TYPES[t]!)).join('·');

// ---------- pay ----------
/** Pay: full up to par time, then down to half at four times par; dailies x1.25. Gave up = nothing. */
export const DOKU_PAY: Record<DokuSize, { pay: number; par: number }> = {
  3: { pay: 300, par: 120 },
  6: { pay: 1200, par: 12 * 60 },
  9: { pay: 2400, par: 30 * 60 },
};
export function dokuPay(n: DokuSize, secs: number, daily: boolean): number {
  const { pay, par } = DOKU_PAY[n];
  const f = secs <= par ? 1 : Math.max(0.5, 1 - (0.5 * (secs - par)) / (3 * par));
  return Math.round((pay * f * (daily ? 1.25 : 1)) / 10) * 10;
}

export const POKEDOKU_HOWTO: HowToSection[] = HOWTO.pokedoku;
