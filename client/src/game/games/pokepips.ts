// 포케핍스 (the Game Corner's 퍼즐 게임기; rules from pokequiz.app's guide, owner's call): a domino placement puzzle. Each
// domino carries two Pokemon; the board (cells on a grid, all joined, maybe with holes on 어려움) is split into coloured
// regions, most with a condition every Pokemon in it must meet (type, generation, evolution method, Eviolite, baby, x4 /
// x1/4 match-ups, or a relation: same type / same generation / no shared type / no shared generation). Fill every cell
// with the dominoes so every condition holds. Each board has exactly ONE placement (a domino turned around counts as
// another), checked by counting solutions when it is made; the finished check uses the conditions, not the answer.
import { Dex, ORIGINAL_SPECIES, TYPES, koItem, koType, species, specMeta, toID } from '../dex';
import { ro } from '../battle/josa';
import { Rng } from '../rng';
import { HOWTO, type HowToSection } from './howto';

export type PipsLevel = 'normal' | 'hard';
export const PIPS_LEVELS: Record<PipsLevel, { label: string; dominoes: number; regions: [number, number]; maxRegion: number; holes: boolean; free: [number, number]; pay: number; par: number; bounds: [number, number][] }> = {
  normal: { label: '보통', dominoes: 7, regions: [7, 10], maxRegion: 4, holes: false, free: [0.2, 0.34], pay: 500, par: 4 * 60, bounds: [[4, 5], [5, 4], [5, 5]] },
  hard: { label: '어려움', dominoes: 12, regions: [11, 16], maxRegion: 5, holes: true, free: [0.06, 0.18], pay: 1300, par: 10 * 60, bounds: [[6, 6], [6, 5], [5, 6], [7, 5], [5, 7]] },
};

export type PipsCond =
  | { k: 'free' }
  | { k: 'type'; t: string }
  | { k: 'gen'; op: '=' | '>=' | '<='; g: number }
  | { k: 'item'; item: string }
  | { k: 'trade' }
  | { k: 'evio'; yes: boolean }
  | { k: 'baby' }
  | { k: 'x4'; t: string }
  | { k: 'x14'; t: string }
  | { k: 'sameType' } | { k: 'sameGen' } | { k: 'diffType' } | { k: 'diffGen' };
const RELATION = new Set(['sameType', 'sameGen', 'diffType', 'diffGen']);
const STONES = ['firestone', 'waterstone', 'thunderstone', 'leafstone', 'moonstone', 'sunstone', 'icestone', 'shinystone', 'duskstone', 'dawnstone'];
const BABIES = new Set(['pichu', 'cleffa', 'igglybuff', 'togepi', 'tyrogue', 'smoochum', 'elekid', 'magby', 'azurill', 'wynaut', 'budew', 'chingling', 'bonsly', 'mimejr', 'happiny', 'munchlax', 'riolu', 'mantyke', 'toxel']);

export interface PipsMon { id: string; types: number; gen: number; nfe: boolean; item: string; trade: boolean; baby: boolean; x4: number; x14: number }
let POOL: PipsMon[] | null = null;
const MON = new Map<string, PipsMon>();
const REGIONAL = /^(Alola|Galar|Hisui|Paldea|Paldea-Combat|Paldea-Blaze|Paldea-Aqua|Bloodmoon)$/;
function monOf(id: string): PipsMon {
  const s = species(id);
  let types = 0, x4 = 0, x14 = 0;
  for (const t of s.types) types |= 1 << TYPES.indexOf(t);
  TYPES.forEach((t, i) => {
    const m = Dex.getImmunity(t, s.types) ? 2 ** Dex.getEffectiveness(t, s.types) : 0;
    if (m === 4) x4 |= 1 << i; else if (m === 0.25) x14 |= 1 << i;
  });
  const item = s.evoType === 'useItem' ? toID(s.evoItem ?? '') : '';
  return { id: s.id, types, gen: s.forme === 'Bloodmoon' ? 9 : specMeta(s.id).gen, nfe: !!s.nfe, item: STONES.includes(item) ? item : '', trade: s.evoType === 'trade', baby: BABIES.has(s.id), x4, x14 };
}
/** Standard forms: every original species and its regional forms (no Megas, no battle-only forms, no 포모나 forms). */
export function pipsPool(): PipsMon[] {
  if (POOL) return POOL;
  const forms = Dex.species.all().filter(s => s.num > 0 && s.num <= 1025 && REGIONAL.test(s.forme ?? '') && !(s.isNonstandard && /CAP|Custom/.test(s.isNonstandard))).map(s => s.id);
  POOL = [...ORIGINAL_SPECIES, ...forms].map(monOf);
  for (const m of POOL) MON.set(m.id, m);
  return POOL;
}
export const pipsMon = (id: string): PipsMon => { pipsPool(); return MON.get(id) ?? monOf(id); };

/** Whether one Pokemon meets a one-Pokemon condition (relations and free regions: true). */
export function meets(c: PipsCond, m: PipsMon): boolean {
  switch (c.k) {
    case 'type': return !!(m.types & (1 << TYPES.indexOf(c.t)));
    case 'gen': return c.op === '=' ? m.gen === c.g : c.op === '>=' ? m.gen >= c.g : m.gen <= c.g;
    case 'item': return m.item === c.item;
    case 'trade': return m.trade;
    case 'evio': return m.nfe === c.yes;
    case 'baby': return m.baby;
    case 'x4': return !!(m.x4 & (1 << TYPES.indexOf(c.t)));
    case 'x14': return !!(m.x14 & (1 << TYPES.indexOf(c.t)));
    default: return true;
  }
}
/** Whether a whole group meets a condition (a full region, or a partial one: a relation that already fails stays failed). */
export function groupMeets(c: PipsCond, ms: PipsMon[]): boolean {
  if (!RELATION.has(c.k)) return ms.every(m => meets(c, m));
  if (c.k === 'sameType') return !ms.length || ms.reduce((a, m) => a & m.types, -1) !== 0;
  if (c.k === 'sameGen') return ms.every(m => m.gen === ms[0]!.gen);
  if (c.k === 'diffType') { let u = 0; for (const m of ms) { if (u & m.types) return false; u |= m.types; } return true; }
  const g = new Set(ms.map(m => m.gen)); return g.size === ms.length;
}

export interface PipsPuzzle {
  level: PipsLevel;
  w: number; h: number;
  /** grid positions (y * w + x) of the board's cells, in reading order */
  cells: number[];
  /** each cell's region (index into conds) */
  region: number[];
  conds: PipsCond[];
  /** the dominoes: two Pokemon each (first = the left one in the tray) */
  dominoes: [string, string][];
  /** the answer: per domino, the grid positions of its first and second Pokemon */
  answer: [number, number][];
}

// ---------- solving ----------
/** Count placements (up to `cap`); -1 when the search ran out of budget. */
export function countPips(p: Omit<PipsPuzzle, 'answer' | 'level'>, cap = 2, budget = 400000): number {
  return solvePips(p, cap, budget).count;
}
/** Placements found (up to `cap`), each as the Pokemon on every cell (index into p.cells); count -1 = out of budget. */
export function solvePips(p: Omit<PipsPuzzle, 'answer' | 'level'>, cap = 2, budget = 400000): { count: number; sols: string[][] } {
  const n = p.cells.length;
  const idx = new Map(p.cells.map((g, i) => [g, i]));
  const right = p.cells.map(g => (g % p.w < p.w - 1 ? idx.get(g + 1) ?? -1 : -1));
  const down = p.cells.map(g => idx.get(g + p.w) ?? -1);
  const mons = p.dominoes.map(d => [pipsMon(d[0]), pipsMon(d[1])] as const);
  const members: PipsMon[][] = p.conds.map(() => []);
  const fits = (ci: number, m: PipsMon) => {
    const r = p.region[ci]!, c = p.conds[r]!;
    if (c.k === 'free') return true;
    if (!RELATION.has(c.k)) return meets(c, m);
    members[r]!.push(m); const ok = groupMeets(c, members[r]!); members[r]!.pop(); return ok;
  };
  const covered = new Array(n).fill(false), used = new Array(mons.length).fill(false);
  const left = p.cells.map(g => (g % p.w > 0 ? idx.get(g - 1) ?? -1 : -1));
  const up = p.cells.map(g => idx.get(g - p.w) ?? -1);
  const nbs = p.cells.map((_, i) => [left[i]!, right[i]!, up[i]!, down[i]!].filter(k => k >= 0));
  /** a cell next to the two just covered that has no free neighbour left can never be covered */
  const strands = (x: number, y: number) => {
    for (const c of [...nbs[x]!, ...nbs[y]!]) if (!covered[c] && !nbs[c]!.some(k => !covered[k])) return true;
    return false;
  };
  const on: string[] = new Array(n).fill('');
  const sols: string[][] = [];
  let found = 0, nodes = 0, out = false;
  const rec = (from: number): boolean => {
    if (++nodes > budget) { out = true; return true; }
    let i = from;
    while (i < n && covered[i]) i++;
    if (i >= n) { sols.push(on.slice()); return ++found >= cap; }
    for (const nb of [right[i]!, down[i]!]) {
      if (nb < 0 || covered[nb]) continue;
      for (let d = 0; d < mons.length; d++) {
        if (used[d]) continue;
        // identical dominoes would count twice: the first unused one stands for them all
        for (let o = 0; o < 2; o++) {
          const a = mons[d]![o]!, b = mons[d]![1 - o]!;
          if (o === 1 && a.id === b.id) continue;
          if (!fits(i, a)) continue;
          members[p.region[i]!]!.push(a);
          if (fits(nb, b)) {
            members[p.region[nb]!]!.push(b);
            covered[i] = covered[nb] = true; used[d] = true; on[i] = a.id; on[nb] = b.id;
            const stop = !strands(i, nb) && rec(i + 1);
            covered[i] = covered[nb] = false; used[d] = false;
            members[p.region[nb]!]!.pop();
            if (stop) { members[p.region[i]!]!.pop(); return true; }
          }
          members[p.region[i]!]!.pop();
        }
      }
    }
    return false;
  };
  rec(0);
  return { count: out && found < cap ? -1 : found, sols };
}

// ---------- making ----------
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
function shapeOf(rng: Rng, w: number, h: number, count: number, holes: boolean): [number, number][] | null {
  for (let t = 0; t < 60; t++) {
    const taken = new Set<number>();
    const doms: [number, number][] = [];
    const free = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && !taken.has(y * w + x);
    const x0 = rng.int(0, w - 2), y0 = rng.int(0, h - 1);
    if (!free(x0 + 1, y0)) continue;
    doms.push([y0 * w + x0, y0 * w + x0 + 1]); taken.add(doms[0]![0]); taken.add(doms[0]![1]);
    let stuck = 0;
    while (doms.length < count && stuck < 400) {
      const from = rng.pick([...taken]);
      const [dx, dy] = rng.pick(DIRS);
      const x1 = (from % w) + dx, y1 = Math.floor(from / w) + dy;
      const [ex, ey] = rng.pick(DIRS);
      const x2 = x1 + ex, y2 = y1 + ey;
      if (!free(x1, y1) || !free(x2, y2) || (x1 === x2 && y1 === y2)) { stuck++; continue; }
      const a = y1 * w + x1, b = y2 * w + x2;
      doms.push([a, b]); taken.add(a); taken.add(b);
    }
    if (doms.length < count) continue;
    if (!holes && hasHole(taken, w)) continue;
    return doms;
  }
  return null;
}
/** An empty spot inside the board's box that can't reach the box's edge through empty spots. */
function hasHole(taken: Set<number>, w: number): boolean {
  const xs = [...taken].map(g => g % w), ys = [...taken].map(g => Math.floor(g / w));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const seen = new Set<number>(), stack: number[] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const g = y * w + x;
    if ((x === x0 || x === x1 || y === y0 || y === y1) && !taken.has(g)) { seen.add(g); stack.push(g); }
  }
  while (stack.length) {
    const g = stack.pop()!, x = g % w, y = Math.floor(g / w);
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, ng = ny * w + nx;
      if (nx < x0 || nx > x1 || ny < y0 || ny > y1 || taken.has(ng) || seen.has(ng)) continue;
      seen.add(ng); stack.push(ng);
    }
  }
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!taken.has(y * w + x) && !seen.has(y * w + x)) return true;
  return false;
}
/** Cells merged into `target` regions of at most `max` cells (each region joined). A domino's two cells never share a
 * region: it could lie the other way round there and the placement would not be the only one. */
function regionsOf(rng: Rng, cells: number[], w: number, target: number, max: number, partner: Map<number, number>): number[] | null {
  const idx = new Map(cells.map((g, i) => [g, i]));
  const reg = cells.map((_, i) => i);
  const size = new Map(cells.map((_, i) => [i, 1]));
  let count = cells.length, stuck = 0;
  while (count > target && stuck < 500) {
    const i = rng.int(0, cells.length - 1), g = cells[i]!;
    const [dx, dy] = rng.pick(DIRS);
    if ((dx === 1 && g % w === w - 1) || (dx === -1 && g % w === 0)) { stuck++; continue; }
    const j = idx.get(g + dx + dy * w);
    if (j === undefined || reg[j] === reg[i]) { stuck++; continue; }
    const a = reg[i]!, b = reg[j]!;
    if (cells.some((c, k) => (reg[k] === a || reg[k] === b) && (reg[idx.get(partner.get(c)!)!] === a || reg[idx.get(partner.get(c)!)!] === b))) { stuck++; continue; }
    // small regions first: merging two big ones is less likely
    if (size.get(a)! + size.get(b)! > max || (size.get(a)! + size.get(b)! > 2 && rng.chance(0.35))) { stuck++; continue; }
    for (let k = 0; k < reg.length; k++) if (reg[k] === b) reg[k] = a;
    size.set(a, size.get(a)! + size.get(b)!); size.delete(b);
    count--; stuck = 0;
  }
  if (count > target) return null;
  const ids = [...new Set(reg)];
  return reg.map(r => ids.indexOf(r));
}
/** Every condition a group of Pokemon meets (no relations on one cell; evolution item, trade, Eviolite, baby, x4 and
 * x1/4 only on regions of 4 cells or fewer, as the site does). */
export function condsFor(ms: PipsMon[]): PipsCond[] {
  const out: PipsCond[] = [];
  const small = ms.length <= 4;
  TYPES.forEach((t, i) => { if (ms.every(m => m.types & (1 << i))) out.push({ k: 'type', t }); });
  const gens = ms.map(m => m.gen), lo = Math.min(...gens), hi = Math.max(...gens);
  if (lo === hi) out.push({ k: 'gen', op: '=', g: lo });
  if (lo > 1) out.push({ k: 'gen', op: '>=', g: lo });
  if (hi < 9) out.push({ k: 'gen', op: '<=', g: hi });
  if (small) {
    if (ms[0]!.item && ms.every(m => m.item === ms[0]!.item)) out.push({ k: 'item', item: ms[0]!.item });
    if (ms.every(m => m.trade)) out.push({ k: 'trade' });
    if (ms.every(m => m.nfe)) out.push({ k: 'evio', yes: true });
    if (ms.every(m => !m.nfe)) out.push({ k: 'evio', yes: false });
    if (ms.every(m => m.baby)) out.push({ k: 'baby' });
    TYPES.forEach((t, i) => {
      if (ms.every(m => m.x4 & (1 << i))) out.push({ k: 'x4', t });
      if (ms.every(m => m.x14 & (1 << i))) out.push({ k: 'x14', t });
    });
  }
  if (ms.length >= 2) {
    for (const k of ['sameType', 'sameGen', 'diffType', 'diffGen'] as const) if (groupMeets({ k }, ms)) out.push({ k });
  }
  return out;
}
/** How many of the board's Pokemon meet a one-Pokemon condition (a relation counts as loose). */
const matchCount = (c: PipsCond, board: PipsMon[]) => (RELATION.has(c.k) ? board.length * 0.3 : board.filter(m => meets(c, m)).length);

/** Pokemon for a region of `size` cells picked around a condition theme, so small regions get interesting conditions. */
function themed(rng: Rng, size: number, pool: PipsMon[], taken: Set<string>): PipsMon[] {
  const left = pool.filter(m => !taken.has(m.id));
  const pickN = (list: PipsMon[], k: number) => (list.length >= k ? rng.shuffle(list.slice()).slice(0, k) : null);
  const kinds: [string, number][] = size <= 4
    ? [['type', 4], ['gen', 3], ['item', size <= 2 ? 3 : 1], ['trade', size <= 2 ? 2 : 0.5], ['evio', 2], ['baby', size === 1 ? 1 : 0.3], ['x4', size <= 2 ? 1.5 : 0.5], ['x14', size <= 2 ? 1 : 0.3], ['rel', size >= 2 ? 4 : 0], ['any', 2]]
    : [['type', 3], ['gen', 2], ['rel', 4], ['any', 2]];
  for (let t = 0; t < 8; t++) {
    const k = rng.weighted(kinds);
    let got: PipsMon[] | null = null;
    if (k === 'type') { const i = rng.int(0, 17); got = pickN(left.filter(m => m.types & (1 << i)), size); }
    else if (k === 'gen') { const g = rng.int(1, 9); got = pickN(left.filter(m => m.gen === g), size); }
    else if (k === 'item') { const it = rng.pick(STONES); got = pickN(left.filter(m => m.item === it), size); }
    else if (k === 'trade') got = pickN(left.filter(m => m.trade), size);
    else if (k === 'evio') { const y = rng.chance(0.5); got = pickN(left.filter(m => m.nfe === y), size); }
    else if (k === 'baby') got = pickN(left.filter(m => m.baby), size);
    else if (k === 'x4' || k === 'x14') { const i = rng.int(0, 17); got = pickN(left.filter(m => (k === 'x4' ? m.x4 : m.x14) & (1 << i)), size); }
    else if (k === 'rel') {
      const r = rng.pick(['sameType', 'sameGen', 'diffType', 'diffGen'] as const);
      const g: PipsMon[] = [];
      for (let tries = 0; g.length < size && tries < 200; tries++) {
        const m = rng.pick(left);
        if (!g.includes(m) && groupMeets({ k: r }, [...g, m])) g.push(m);
      }
      got = g.length === size ? g : null;
    } else got = pickN(left, size);
    if (got) return got;
  }
  return rng.shuffle(left.slice()).slice(0, size);
}

/** A puzzle for a seed (same seed, same puzzle on every device). */
/** Node budget of one uniqueness check while making a puzzle (a board that needs more is dropped). */
const BUDGET = 40000;
export function makePips(level: PipsLevel, seed: number): PipsPuzzle {
  const L = PIPS_LEVELS[level];
  const rng = new Rng(seed);
  const pool = pipsPool();
  for (let attempt = 0; attempt < 400; attempt++) {
    const [w, h] = rng.pick(L.bounds);
    const doms = shapeOf(rng, w, h, L.dominoes, L.holes);
    if (!doms) continue;
    const cells = doms.flat().sort((a, b) => a - b);
    const target = rng.int(L.regions[0], L.regions[1]);
    const partner = new Map<number, number>();
    for (const [a, b] of doms) { partner.set(a, b); partner.set(b, a); }
    const region = regionsOf(rng, cells, w, target, L.maxRegion, partner);
    if (!region) continue;
    const nreg = Math.max(...region) + 1;
    // Pokemon: region by region around a theme
    const at = new Map<number, PipsMon>();
    const taken = new Set<string>();
    for (let r = 0; r < nreg; r++) {
      const mine = cells.filter((_, i) => region[i] === r);
      const ms = themed(rng, mine.length, pool, taken);
      mine.forEach((g, k) => { at.set(g, ms[k]!); taken.add(ms[k]!.id); });
    }
    const board = [...at.values()];
    const groups = Array.from({ length: nreg }, (_, r) => cells.filter((_, i) => region[i] === r).map(g => at.get(g)!));
    const options = groups.map(g => condsFor(g).filter(c => g.length > 1 || (!RELATION.has(c.k) && matchCount(c, board) >= 2)));
    if (options.some(o => !o.length)) continue;
    const dominoes = doms.map(([a, b]) => [at.get(a)!.id, at.get(b)!.id] as [string, string]);
    const base = { w, h, cells, region, dominoes };
    // conditions: start from tight ones, then while another placement fits, change a condition that rules it out
    const sorted = options.map(o => o.slice().sort((x, y) => matchCount(x, board) - matchCount(y, board)));
    const conds0 = sorted.map(o => o[Math.min(o.length - 1, Math.floor(rng.next() ** 3 * o.length))]!);
    const answerOn = cells.map(g => at.get(g)!.id);
    let conds: PipsCond[] | null = null;
    for (let t = 0; t < 40; t++) {
      const { count, sols } = solvePips({ ...base, conds: conds0 }, 2, BUDGET);
      if (count === 1) { conds = conds0; break; }
      if (count < 0) break;
      const alt = sols.find(s => s.some((id, i) => id !== answerOn[i]));
      if (!alt) break;
      // regions where the other placement puts other Pokemon, and a condition the answer meets there but it doesn't
      const fixes: [number, PipsCond][] = [];
      for (let r = 0; r < nreg; r++) {
        const altMs = cells.map((_, i) => i).filter(i => region[i] === r).map(i => pipsMon(alt[i]!));
        for (const c of sorted[r]!) if (!groupMeets(c, altMs)) fixes.push([r, c]);
      }
      if (!fixes.length) break;
      // prefer a region whose condition is loose now, and the tighter fixes
      fixes.sort((a, b) => matchCount(b[1], board) * 0 + matchCount(conds0[b[0]]!, board) - matchCount(conds0[a[0]]!, board));
      const [r, c] = fixes[Math.floor(rng.next() ** 2 * fixes.length)]!;
      conds0[r] = c;
    }
    if (!conds) continue;
    // free regions: as many as the level likes while the placement stays the only one
    const want = Math.round(nreg * (L.free[0] + rng.next() * (L.free[1] - L.free[0])));
    let free = 0;
    for (const r of rng.shuffle(Array.from({ length: nreg }, (_, i) => i))) {
      if (free >= want) break;
      const keep = conds[r]!;
      conds[r] = { k: 'free' };
      if (countPips({ ...base, conds }, 2, BUDGET) === 1) free++; else conds[r] = keep;
    }
    return { level, ...base, conds, answer: doms.map(([a, b]) => [a, b]) };
  }
  throw new Error('pokepips: no puzzle');
}
export const pipsDailySeed = (day: number, level: PipsLevel) => ((day * 2246822519) ^ (level === 'hard' ? 0x9e37 : 0x51f1) ^ 0x7a1) >>> 0;

// ---------- play ----------
/** rot: 0 = first Pokemon left of the second, 1 = above it, 2 = right of it, 3 = below it (each tap turns it 90° clockwise). */
export const ROT_STEP: Record<number, [number, number]> = { 0: [1, 0], 1: [0, 1], 2: [-1, 0], 3: [0, -1] };
export interface Placed { at: number | null; rot: number }
/** The grid positions a domino covers with its first Pokemon at `at` (null if the second would leave the grid). */
export function coverOf(p: { w: number; h: number }, at: number, rot: number): [number, number] | null {
  const [dx, dy] = ROT_STEP[rot]!;
  const x = (at % p.w) + dx, y = Math.floor(at / p.w) + dy;
  if (x < 0 || y < 0 || x >= p.w || y >= p.h) return null;
  return [at, y * p.w + x];
}
/** Which Pokemon sits on each grid position now. */
export function occupancy(p: PipsPuzzle, placed: Placed[]): Map<number, { d: number; half: 0 | 1 }> {
  const out = new Map<number, { d: number; half: 0 | 1 }>();
  placed.forEach((pl, d) => {
    if (pl.at === null) return;
    const c = coverOf(p, pl.at, pl.rot);
    if (!c) return;
    out.set(c[0], { d, half: 0 }); out.set(c[1], { d, half: 1 });
  });
  return out;
}
/** Why a domino can't go there ('' = it can). */
export function placeProblem(p: PipsPuzzle, placed: Placed[], d: number, at: number, rot: number): '' | 'out' | 'overlap' {
  const c = coverOf(p, at, rot);
  if (!c || !c.every(g => p.cells.includes(g))) return 'out';
  const occ = occupancy(p, placed);
  if (c.some(g => occ.has(g) && occ.get(g)!.d !== d)) return 'overlap';
  return '';
}
export type RegionState = 'open' | 'ok' | 'bad';
export function regionStates(p: PipsPuzzle, placed: Placed[]): RegionState[] {
  const occ = occupancy(p, placed);
  return p.conds.map((c, r) => {
    const mine = p.cells.filter((_, i) => p.region[i] === r);
    if (!mine.every(g => occ.has(g))) return 'open';
    if (c.k === 'free') return 'ok';
    const ms = mine.map(g => { const o = occ.get(g)!; return pipsMon(p.dominoes[o.d]![o.half]); });
    return groupMeets(c, ms) ? 'ok' : 'bad';
  });
}
export const pipsSolved = (p: PipsPuzzle, placed: Placed[]) => placed.every(pl => pl.at !== null) && regionStates(p, placed).every(s => s === 'ok');
/** The answer as placements. */
export function answerPlaced(p: PipsPuzzle): Placed[] {
  return p.answer.map(([a, b]) => {
    const dx = (b % p.w) - (a % p.w), dy = Math.floor(b / p.w) - Math.floor(a / p.w);
    const rot = Number(Object.keys(ROT_STEP).find(k => ROT_STEP[+k]![0] === dx && ROT_STEP[+k]![1] === dy));
    return { at: a, rot };
  });
}

// ---------- words ----------
const GEN_OP: Record<string, string> = { '=': '', '>=': '≥', '<=': '≤' };
/** A condition's badge (short) and its full sentence. */
export function condBadge(c: PipsCond): string {
  switch (c.k) {
    case 'free': return '';
    case 'type': return koType(c.t);
    case 'gen': return GEN_OP[c.op] + c.g;
    case 'item': return koItem(c.item);
    case 'trade': return '교환';
    case 'evio': return c.yes ? '휘석○' : '휘석×';
    case 'baby': return '베이비';
    case 'x4': return `${koType(c.t)}×4`;
    case 'x14': return `${koType(c.t)}×¼`;
    case 'sameType': return '타입=';
    case 'sameGen': return '세대=';
    case 'diffType': return '타입≠';
    case 'diffGen': return '세대≠';
  }
}
export function condText(c: PipsCond): string {
  switch (c.k) {
    case 'free': return '조건 없는 자유 영역';
    case 'type': return `${koType(c.t)} 타입 보유`;
    case 'gen': return `${c.g}세대${c.op === '>=' ? ' 이상' : c.op === '<=' ? ' 이하' : ''}`;
    case 'item': return `${ro(koItem(c.item))} 진화함`;
    case 'trade': return '통신교환으로 진화함';
    case 'evio': return c.yes ? '진화의휘석 적용 (아직 진화할 수 있음)' : '진화의휘석 미적용 (최종 진화형이거나 진화하지 않음)';
    case 'baby': return '베이비 포켓몬';
    case 'x4': return `${koType(c.t)} 타입 공격에 4배 약점`;
    case 'x14': return `${koType(c.t)} 타입 공격을 ¼배로 받음`;
    case 'sameType': return '같은 타입 보유 (모두가 함께 가진 타입이 하나 이상)';
    case 'sameGen': return '같은 세대';
    case 'diffType': return '겹치는 타입 없음';
    case 'diffGen': return '겹치는 세대 없음';
  }
}
/** The item icon a badge shows (Eviolite, Linking Cord, an evolution stone). */
export function condItem(c: PipsCond): string | undefined {
  return c.k === 'item' ? c.item : c.k === 'trade' ? 'linkingcord' : c.k === 'evio' ? 'eviolite' : undefined;
}

// ---------- pay ----------
export function pipsPay(level: PipsLevel, secs: number, daily: boolean): number {
  const { pay, par } = PIPS_LEVELS[level];
  const f = secs <= par ? 1 : Math.max(0.5, 1 - (0.5 * (secs - par)) / (3 * par));
  return Math.round((pay * f * (daily ? 1.25 : 1)) / 10) * 10;
}

export const POKEPIPS_HOWTO: HowToSection[] = HOWTO.pokepips;
