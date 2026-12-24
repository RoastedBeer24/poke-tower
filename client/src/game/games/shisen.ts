// 진화 사천성 (the 퍼즐 게임기; rules from pokequiz.app's guide, owner's call): one evolution line from its first stage to
// one final form, through the evolution-item / 통신교환 blocks its steps need, is joined in order by one drag and clears.
// The board is 10x10: the outer ring is always empty (a corridor paths may use), the inner 8x8 starts full.
// A segment (two neighbouring blocks of the order) is an orthogonal path over empty cells with at most 2 turns (touching
// blocks join directly); the segments of one line may not share a cell; every combination of paths is searched.
// Boards are built in reverse (the last line cleared is placed first, each one connectable over the blocks placed before
// it), so every board can be cleared, and since clearing only empties cells, in any order.
// Rules only, no UI: ui/components/games/Shisen.tsx.
import { Dex, species, toID, koSpecies, koItem } from '../dex';
import { REGION_FORM_IDS } from '../battle/custom';
import { Rng } from '../rng';
import { HOWTO, type HowToSection } from './howto';

// ---------- the lines ----------
/** A waypoint: '통신교환' (`TRADE`) or an evolution item's id. */
export type Way = string;
export const TRADE = 'trade';
export interface Line {
  /** 'a>b>c' */
  id: string;
  /** the evolution family (a connected part of the evolution graph): one line per family on a board */
  fam: number;
  mons: string[];
  /** ways[i] = the waypoint between mons[i] and mons[i + 1] (null = joined directly) */
  ways: (Way | null)[];
}
/** Regional forms are Pokemon of their own; other formes are folded into the base form (or left out). */
const REGIONAL = new Set(['Alola', 'Galar', 'Hisui', 'Paldea']);
/** Item evolutions the simulator's data keeps without the item. */
const ITEM_FIX: Record<string, string> = { kleavor: 'blackaugurite', urshifu: 'scrollofdarkness', ursaluna: 'peatblock' };

function isNode(id: string): boolean {
  const s = species(id);
  if (!s.exists || s.num < 1 || s.num > 1025) return false;
  if (s.isNonstandard === 'CAP' || s.isNonstandard === 'Custom' || s.isNonstandard === 'LGPE' || s.isNonstandard === 'Future') return false;
  if (REGION_FORM_IDS.includes(s.id)) return false; // this game's own 포모나 forms: never in guessing games
  return !s.forme || REGIONAL.has(s.forme);
}
/** A prevo as a board Pokemon: Basculin-White-Striped → Basculin; null when it can't be one. */
function asNode(id: string): string | null {
  const s = species(id);
  if (isNode(s.id)) return s.id;
  const b = species(s.baseSpecies);
  return isNode(b.id) ? b.id : null;
}
function wayOf(id: string): Way | null {
  const s = species(id);
  if (s.evoType === 'trade') return TRADE;
  if (s.evoType === 'useItem' || s.evoType === 'levelHold') return ITEM_FIX[s.id] ?? (s.evoItem ? toID(s.evoItem) : null);
  return ITEM_FIX[s.id] ?? null;
}

let cache: Line[] | null = null;
/** Every line that may appear (first stage to one final form, 2-3 Pokemon, under 5 blocks, no waypoint twice). */
export function allLines(): Line[] {
  if (cache) return cache;
  const next = new Map<string, { to: string; way: Way | null }[]>();
  const hasPrev = new Set<string>();
  const parent = new Map<string, string>();
  const find = (a: string): string => { let r = a; while (parent.get(r) !== r) r = parent.get(r)!; parent.set(a, r); return r; };
  const add = (a: string) => { if (!parent.has(a)) parent.set(a, a); };
  for (const s of Dex.species.all()) {
    if (!s.prevo || !isNode(s.id)) continue;
    const p = asNode(s.prevo);
    if (!p || p === s.id) continue;
    if (!next.has(p)) next.set(p, []);
    if (next.get(p)!.some(e => e.to === s.id)) continue;
    next.get(p)!.push({ to: s.id, way: wayOf(s.id) });
    hasPrev.add(s.id);
    add(p); add(s.id);
    parent.set(find(p), find(s.id));
  }
  const famIds = new Map<string, number>();
  const famOf = (id: string) => { const r = find(id); if (!famIds.has(r)) famIds.set(r, famIds.size); return famIds.get(r)!; };
  const out: Line[] = [];
  const walk = (mons: string[], ways: (Way | null)[]) => {
    const evos = next.get(mons[mons.length - 1]!) ?? [];
    if (!evos.length) {
      if (mons.length < 2 || mons.length > 3) return;
      const w = ways.filter((x): x is Way => !!x);
      if (mons.length + w.length >= 5 || new Set(w).size < w.length) return; // Porygon's two trades
      out.push({ id: mons.join('>'), fam: famOf(mons[0]!), mons, ways });
      return;
    }
    for (const e of evos) walk([...mons, e.to], [...ways, e.way]);
  };
  const roots = [...next.keys()].filter(id => !hasPrev.has(id)).sort();
  for (const r of roots) walk([r], []);
  cache = out;
  return out;
}

/** A block's key: 'p:<species>' or 'w:<way>'. */
export type BlockKey = string;
export const lineSeq = (l: Line): BlockKey[] => l.mons.flatMap((m, i) => (i === 0 ? ['p:' + m] : [...(l.ways[i - 1] ? ['w:' + l.ways[i - 1]] : []), 'p:' + m]));
export const lineWays = (l: Line): Way[] => l.ways.filter((w): w is Way => !!w);
/** A block's name for its tooltip / label. */
export function blockName(k: BlockKey): string {
  if (k.startsWith('p:')) return koSpecies(k.slice(2));
  const w = k.slice(2);
  return w === TRADE ? '통신교환' : koItem(w);
}
/** '피츄 → 피카츄 → 천둥의돌 → 라이츄' */
export const lineText = (l: Line) => lineSeq(l).map(blockName).join(' → ');

// ---------- the grid ----------
export const N = 10;
const IN = 8;
export const xy = (c: number) => [c % N, Math.floor(c / N)] as const;
export const at = (x: number, y: number) => y * N + x;
export const isRing = (c: number) => { const [x, y] = xy(c); return x === 0 || y === 0 || x === N - 1 || y === N - 1; };
const INNER: number[] = [];
for (let y = 1; y <= IN; y++) for (let x = 1; x <= IN; x++) INNER.push(at(x, y));
/** Cells: '' = empty, else the block key standing there. */
export type Cells = string[];

const adjacent = (a: number, b: number) => { const [ax, ay] = xy(a), [bx, by] = xy(b); return Math.abs(ax - bx) + Math.abs(ay - by) === 1; };

/** Every path from block a to cell b over empty cells with at most 2 turns: the cells between them (b itself not
 *  included). `b` may be an empty cell (the drag's preview) or a block. `blocked` = cells taken by other segments. */
export function segPaths(cells: Cells, a: number, b: number, blocked?: Set<number>): number[][] {
  if (adjacent(a, b)) return [[]];
  const [ax, ay] = xy(a), [bx, by] = xy(b);
  const out: number[][] = [];
  const seen = new Set<string>();
  const tryPath = (pts: [number, number][]) => {
    const walk: number[] = [];
    const visit = new Set<number>([a]);
    let [x, y] = [ax, ay];
    for (const [tx, ty] of [...pts, [bx, by] as [number, number]]) {
      while (x !== tx || y !== ty) {
        x += Math.sign(tx - x); y += Math.sign(ty - y);
        const c = at(x, y);
        if (visit.has(c)) return;
        visit.add(c); walk.push(c);
      }
    }
    // b only at the end; every cell before it empty and free
    const path = walk.slice(0, -1);
    if (walk[walk.length - 1] !== b || path.some(c => c === b || cells[c] || blocked?.has(c))) return;
    const k = path.join(',');
    if (seen.has(k)) return;
    seen.add(k); out.push(path);
  };
  for (let k = 0; k < N; k++) {
    tryPath([[k, ay], [k, by]]); // across to column k, along it, across to b
    tryPath([[ax, k], [bx, k]]); // up / down to row k, along it, to b
  }
  return out;
}

/** How a segment's drawn path is checked against the finger's trace (the site's rule, or the looser 경로 보정). */
export type TraceRule = 'strict' | 'loose' | 'none';
/** The finger followed the path: a path of 0-1 empty cells is never checked; else at most one cell missed or 60% passed.
 *  Loose (경로 보정): at least one cell passed and at most two missed or 30% passed: tapping the blocks alone still fails. */
export function traceOk(path: number[], trace: Set<number>, rule: TraceRule = 'strict'): boolean {
  if (rule === 'none' || path.length <= 1) return true;
  const hit = path.reduce((n, c) => n + (trace.has(c) ? 1 : 0), 0);
  const miss = path.length - hit;
  if (rule === 'loose') return hit >= 1 && (miss <= 2 || hit >= path.length * 0.3);
  return miss <= 1 || hit >= path.length * 0.6;
}

/** Paths for each segment of the blocks (in order) that share no cell, the closest to the traces (if given) — or null. */
export function joinPaths(cells: Cells, blocks: number[], traces?: number[][], rule: TraceRule = 'strict'): number[][] | null {
  if (blocks.length < 2 || new Set(blocks).size < blocks.length) return null;
  const sets = traces?.map(t => new Set(t));
  const opts: { path: number[]; hit: number }[][] = [];
  for (let i = 0; i + 1 < blocks.length; i++) {
    const ps = segPaths(cells, blocks[i]!, blocks[i + 1]!);
    const tr = sets?.[i];
    const ok = ps.filter(p => !tr || traceOk(p, tr, rule)).map(p => ({ path: p, hit: tr ? p.reduce((n, c) => n + (tr.has(c) ? 1 : 0), 0) - p.length * 0.01 : -p.length }));
    if (!ok.length) return null;
    ok.sort((x, y) => y.hit - x.hit);
    opts.push(ok);
  }
  let best: number[][] | null = null, bestScore = -Infinity;
  const used = new Set<number>();
  const pick: number[][] = [];
  let steps = 0;
  const dfs = (i: number, score: number) => {
    if (++steps > 4000) return;
    if (i === opts.length) { if (score > bestScore) { bestScore = score; best = pick.slice(); } return; }
    for (const o of opts[i]!) {
      if (o.path.some(c => used.has(c))) continue;
      o.path.forEach(c => used.add(c)); pick.push(o.path);
      dfs(i + 1, score + o.hit);
      pick.pop(); o.path.forEach(c => used.delete(c));
      if (!traces && best) return; // any combination will do
    }
  };
  dfs(0, 0);
  return best;
}

// ---------- a board ----------
export interface Board {
  seed: number;
  /** in the order the generator placed them (the reverse of one way to clear the board) */
  lines: Line[];
  cells: Cells;
}
/** Waypoints whose every user is gone disappear with the line. */
export function clearLine(cells: Cells, line: Line, remaining: Line[]): Cells {
  const out = cells.slice();
  const keep = new Set(remaining.filter(l => l.id !== line.id).flatMap(l => lineWays(l).map(w => 'w:' + w)));
  const gone = new Set(lineSeq(line).filter(k => k.startsWith('p:') || !keep.has(k)));
  for (let i = 0; i < out.length; i++) if (gone.has(out[i]!)) out[i] = '';
  return out;
}
export const cellOf = (cells: Cells, key: BlockKey) => cells.indexOf(key);
/** The line (still on the board) these blocks spell, in order. */
export function lineFor(cells: Cells, blocks: number[], remaining: Line[]): Line | null {
  const keys = blocks.map(b => cells[b]!);
  return remaining.find(l => { const s = lineSeq(l); return s.length === keys.length && s.every((k, i) => k === keys[i]); }) ?? null;
}
/** Lines that can be joined right now. */
export function joinable(cells: Cells, remaining: Line[]): Line[] {
  return remaining.filter(l => joinPaths(cells, lineSeq(l).map(k => cellOf(cells, k))) !== null);
}

/** Pick the board's lines: one 통신교환 used by 2-3 lines, two or more items several lines can use (one of them by 3-4),
 *  now and then a one-line item, the rest joined directly; 64 blocks in all, one line per family. */
function pickLines(r: Rng): Line[] | null {
  const all = allLines();
  const famsOf = new Map<Way, Set<number>>();
  for (const l of all) for (const w of lineWays(l)) { if (!famsOf.has(w)) famsOf.set(w, new Set()); famsOf.get(w)!.add(l.fam); }
  const multi = [...famsOf.keys()].filter(w => w !== TRADE && famsOf.get(w)!.size >= 3).sort();
  const single = [...famsOf.keys()].filter(w => w !== TRADE && famsOf.get(w)!.size < 3).sort();
  const used = new Set<number>(), out: Line[] = [];
  const usesOnly = (l: Line, ws: Way[]) => lineWays(l).every(w => ws.includes(w)) && lineWays(l).length > 0;
  const take = (pool: Line[], n: number) => {
    const cand = r.shuffle(pool.filter(l => !used.has(l.fam)));
    let k = 0;
    for (const l of cand) { if (k >= n) break; if (used.has(l.fam)) continue; used.add(l.fam); out.push(l); k++; }
    return k === n;
  };
  if (!take(all.filter(l => usesOnly(l, [TRADE])), r.int(2, 3))) return null;
  const [m1, m2] = r.shuffle(multi.slice());
  if (!take(all.filter(l => usesOnly(l, [m1!])), r.int(3, 4))) return null;
  if (!take(all.filter(l => usesOnly(l, [m2!])), r.int(1, 2))) return null;
  if (r.chance(0.5)) take(all.filter(l => lineWays(l).length === 1 && single.includes(lineWays(l)[0]!)), r.int(1, 2));
  const blocks = () => new Set(out.flatMap(lineSeq)).size;
  const plain = all.filter(l => !lineWays(l).length);
  let left = N * N - (N * 2 + (N - 2) * 2) - blocks();
  let guard = 0;
  while (left > 0 && guard++ < 200) {
    const lens = [2, 3].filter(n => n <= left && left - n !== 1);
    if (!lens.length) return null;
    const n = lens.length > 1 ? (r.chance(0.78) ? 2 : 3) : lens[0]!;
    if (!take(plain.filter(l => l.mons.length === n), 1)) return null;
    left -= n;
  }
  return left === 0 ? out : null;
}

const depth = (c: number) => { const [x, y] = xy(c); return Math.min(x - 1, IN - x, y - 1, IN - y); };

/** The order cells fill in: from the middle out, sweeping round from a random angle, so the board's last cells (the first
 *  lines cleared) lie together on the corridor, where they can always be joined. Higher = filled earlier. */
function fillPrio(r: Rng): number[] {
  // the sweep ends in the middle of a side (never at a corner: two cells round a corner can't be joined over the corridor)
  const start = r.int(0, 3) * Math.PI / 2 + (r.next() - 0.5) * 0.4;
  const prio = Array(N * N).fill(-1);
  for (const c of INNER) {
    const [x, y] = xy(c);
    const ang = (Math.atan2(y - 4.5, x - 4.5) - start + Math.PI * 4) % (Math.PI * 2);
    prio[c] = depth(c) * 70 + (1 - ang / (Math.PI * 2)) * 90 + r.next() * (depth(c) ? 25 : 6);
  }
  return prio;
}

/** An empty cell shut in on its own (no empty cell or corridor beside it): no block put there could ever be joined. */
function stranded(cells: Cells): boolean {
  for (const c of INNER) {
    if (cells[c]) continue;
    if (!cells[c - 1] || !cells[c + 1] || !cells[c - N] || !cells[c + N]) continue;
    return true;
  }
  return false;
}

/** Place the lines in reverse clearing order (each one joinable over the blocks placed before it), with backtracking. */
function place(r: Rng, lines: Line[]): Cells | null {
  const cells: Cells = Array(N * N).fill('');
  const prio = fillPrio(r);
  let budget = 3000;
  const rec = (i: number): boolean => {
    if (i === lines.length) return true;
    const empty = INNER.filter(c => !cells[c]).sort((x, y) => prio[y]! - prio[x]!);
    // the cell first in fill order must be taken now (else it is left behind, shut in); any later line of the same kind
    // (the same waypoint, or joined directly) and another length may go here instead. In the last few cells, every
    // assignment is tried.
    const kind = (l: Line) => lineWays(l)[0] ?? '-';
    const sig = (l: Line) => kind(l) + lineSeq(l).length;
    const alt = [...new Map(lines.slice(i).map((l, k) => [l, i + k] as const).filter(([l]) => kind(l) === kind(lines[i]!)).map(([l, j]) => [sig(l), j] as const).reverse()).values()].reverse();
    const all = empty.length <= 9;
    for (const j of alt) {
      [lines[i], lines[j]] = [lines[j]!, lines[i]!];
      if (placeOne(i, empty, all)) return true;
      [lines[i], lines[j]] = [lines[j]!, lines[i]!];
      if (budget < 0) return false;
    }
    return false;
  };
  const placeOne = (i: number, empty: number[], all: boolean): boolean => {
    const seq = lineSeq(lines[i]!);
    const fixed = seq.map(k => (k.startsWith('w:') ? cells.indexOf(k) : -1));
    const fresh = seq.map((_, j) => j).filter(j => fixed[j]! < 0);
    if (empty.length < fresh.length) return false;
    // assignments of the new blocks to the next few cells in fill order (a wider window when the line has to reach a
    // waypoint already on the board), shuffled
    const win = all ? empty : empty.slice(0, fresh.length + (fixed.some(f => f >= 0) ? 6 : 3));
    const tries: number[][] = [];
    const go = (j: number, acc: number[]) => {
      if (j === fresh.length) { tries.push(acc.slice()); return; }
      for (const c of win) if (!acc.includes(c)) { acc.push(c); go(j + 1, acc); acc.pop(); }
    };
    go(0, []);
    r.shuffle(tries);
    const must = tries.filter(t => t.includes(empty[0]!));
    let n = 0;
    for (const t of must) {
      if (--budget < 0) return false;
      const blocks = seq.map((_, j) => (fixed[j]! >= 0 ? fixed[j]! : t[fresh.indexOf(j)]!));
      fresh.forEach((j, k) => { cells[t[k]!] = seq[j]!; });
      const ok = !stranded(cells) && joinPaths(cells, blocks);
      if (ok && rec(i + 1)) return true;
      fresh.forEach((_, k) => { cells[t[k]!] = ''; });
      if (ok && ++n >= (all ? 6 : 3)) return false; // a few working placements failed further on: give up this branch
    }
    return false;
  };
  return rec(0) ? cells : null;
}

/** A board from a seed (the same on every device). The lines of one waypoint are placed together and first (they are
 *  cleared last, so its block stands long), then the rest, longer ones first. */
export function makeBoard(seed: number): Board {
  const r = new Rng(seed);
  for (let attempt = 0; attempt < 400; attempt++) {
    const lines = pickLines(r);
    if (!lines) continue;
    const ways = r.shuffle([...new Set(lines.flatMap(lineWays))]);
    const order = [
      ...ways.flatMap(w => r.shuffle(lines.filter(l => lineWays(l)[0] === w))),
      ...r.shuffle(lines.filter(l => !lineWays(l).length)).map(l => ({ l, k: l.mons.length + r.next() * 1.5 })).sort((a, b) => b.k - a.k).map(x => x.l),
    ];
    const cells = place(r, order);
    if (cells) return { seed, lines: order, cells };
  }
  throw new Error('shisen: no board');
}
/** The board as it stands once these lines (ids, in clearing order) are gone. */
export function boardAfter(b: Board, cleared: string[]): { cells: Cells; remaining: Line[] } {
  let cells = b.cells, remaining = b.lines.slice();
  for (const id of cleared) {
    const l = remaining.find(x => x.id === id);
    if (!l) continue;
    cells = clearLine(cells, l, remaining);
    remaining = remaining.filter(x => x !== l);
  }
  return { cells, remaining };
}

// ---------- days, pay ----------
/** The daily board's seed for a local day number (`tp.ts` `today()`). */
export function dailySeed(day: number): number {
  let h = (day * 2654435761) >>> 0;
  h ^= 0x5153e; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0; h = (h ^ (h >>> 16)) >>> 0;
  return h;
}
export const freeSeed = () => Math.floor(Math.random() * 2 ** 31);
/** TP for a cleared board: full pay (1,000) within 4 minutes, down to the floor at 20; the daily pays half again. */
export function shisenPay(ms: number, daily: boolean): number {
  const t = Math.max(0, Math.min(1, (ms / 60000 - 4) / 16));
  const base = 1000 - 600 * t;
  return Math.round((daily ? base * 1.5 : base) / 10) * 10;
}
export const mmss = (ms: number) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export const SHISEN_HOWTO: HowToSection[] = HOWTO.shisen;
