// 포켓몬 퍼즐리그 (owner's pick 13, 2026-12): the rules of Pokemon Puzzle League (N64; the Panel de Pon rules), no UI. A 6x12 stack
// that keeps rising; a two-wide cursor swaps panels sideways; three or more alike in a line clear, one after another; what falls on a
// clear and clears again is a CHAIN, four or more at once a COMBO. In a versus match both send garbage blocks to the other side; a
// clear touching a block turns its bottom row into panels (which can go on with the chain). The one whose stack stays at the top loses.
// 60 steps a second (`tickPl`); deterministic for a seed and its inputs. The computer player: `cpuInput`.
import type { Meta } from '../types';
export const PL_W = 6, PL_H = 12;
/** rows kept above the top for blocks waiting to fall in */
const ROWS = 30;
/** idle, swapping, hovering (about to fall), falling, clearing, garbage at rest, garbage turning into panels */
export const enum S { Idle, Swap, Hover, Fall, Clear, Turn }
export interface Cell {
  c: number;          // 1-6 a panel's colour, 0 garbage
  s: S; t: number;    // state, frames left in it
  k?: 1;              // came down after a clear: a clear with it goes on the chain
  dx?: number;        // the swap's way (drawing)
  ord?: number; len?: number;   // place in its clear and the whole clear's frames (drawing: pops one by one)
  g?: number;         // garbage: its block's id
  land?: number;      // frames since it landed (drawing)
}
export interface Block { id: number; x: number; w: number; h: number }
export interface Garbage { w: number; h: number }
export interface PlEvent { k: 'swap' | 'clear' | 'pop' | 'land' | 'thud' | 'send' | 'danger' | 'over'; x?: number; y?: number; combo?: number; chain?: number; n?: number }
export interface PlBoard {
  a: (Cell | null)[];   // a[y * PL_W + x], y = 0 at the bottom
  next: number[];       // the row coming up
  cx: number; cy: number;
  rise: number;         // 0-1, how far the next row has come up
  stop: number;         // frames the stack stands still (combos and chains)
  hold: number;         // frames left at the top before it is over
  chain: number;        // 1 = none
  frame: number; score: number; best: number /* longest chain */; cleared: number;
  speed: number;        // frames for a whole row
  colors: number;
  inbox: (Garbage & { at: number })[];   // blocks on their way
  blocks: number;       // ids given
  side: 0 | 1;          // where the next narrow block falls
  out: Garbage[];       // sent this step
  over: boolean;
  seed: number;
  raise: boolean;       // a row being pushed up by hand
  rows: number;         // rows come up so far (a held panel moves up with them)
}
export interface PlInput { dx?: -1 | 0 | 1; dy?: -1 | 0 | 1; swap?: boolean; raise?: boolean; to?: [number, number] }
export const FLASH = 36, POP = 7, HOVER = 9, SWAP = 4, HOLD = 75, TURN_ROW = 8;

export const at = (b: PlBoard, x: number, y: number) => (x < 0 || x >= PL_W || y < 0 || y >= ROWS ? undefined : b.a[y * PL_W + x]);
const put = (b: PlBoard, x: number, y: number, c: Cell | null) => { b.a[y * PL_W + x] = c; };
function rnd(b: PlBoard): number { b.seed = (b.seed + 0x6d2b79f5) | 0; let t = Math.imul(b.seed ^ (b.seed >>> 15), 1 | b.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
/** Colours for a new row: never a ready-made line with itself or the rows above it. */
function rowOf(b: PlBoard, above: (x: number, n: number) => number): number[] {
  const r: number[] = [];
  for (let x = 0; x < PL_W; x++) {
    const no = new Set<number>();
    if (x > 1 && r[x - 1] === r[x - 2]) no.add(r[x - 1]!);
    if (above(x, 1) && above(x, 1) === above(x, 2)) no.add(above(x, 1));
    const ok = Array.from({ length: b.colors }, (_, i) => i + 1).filter(c => !no.has(c));
    r.push(ok[Math.floor(rnd(b) * ok.length)]!);
  }
  return r;
}
export function newPl(seed: number, o: { speed?: number; colors?: number; rows?: number } = {}): PlBoard {
  const b: PlBoard = { a: Array(ROWS * PL_W).fill(null), next: [], cx: 2, cy: 5, rise: 0, stop: 0, hold: HOLD, chain: 1, frame: 0, score: 0, best: 1, cleared: 0, speed: o.speed ?? 600, colors: o.colors ?? 5, inbox: [], blocks: 0, side: 0, out: [], over: false, seed: seed | 0, raise: false, rows: 0 };
  const rows = o.rows ?? 5;
  for (let y = rows - 1; y >= 0; y--) {
    const r = rowOf(b, (x, n) => at(b, x, y + n)?.c ?? 0);
    r.forEach((c, x) => put(b, x, y, { c, s: S.Idle, t: 0 }));
  }
  // an uneven top, as the game starts
  for (let x = 0; x < PL_W; x++) { const cut = Math.floor(rnd(b) * 3); for (let k = 0; k < cut; k++) put(b, x, rows - 1 - k, null); }
  b.next = rowOf(b, (x, n) => at(b, x, n - 1)?.c ?? 0);
  return b;
}
export const heightOf = (b: PlBoard) => { for (let y = ROWS - 1; y >= 0; y--) for (let x = 0; x < PL_W; x++) { const c = at(b, x, y); if (c && c.s !== S.Fall) return y + 1; } return 0; };
export const busy = (b: PlBoard) => b.a.some(c => c && (c.s === S.Clear || c.s === S.Turn));
const swappable = (b: PlBoard, x: number, y: number) => { const c = at(b, x, y); if (c === undefined) return false; if (!c) return at(b, x, y + 1)?.s !== S.Hover; return c.c > 0 && (c.s === S.Idle || c.s === S.Fall); };
export function canSwap(b: PlBoard): boolean {
  const { cx: x, cy: y } = b;
  return (!!at(b, x, y) || !!at(b, x + 1, y)) && swappable(b, x, y) && swappable(b, x + 1, y);
}
/** Garbage a combo sends: 4 -> 3 wide ... 7 -> a whole row, more -> two pieces. */
export const comboGarbage = (n: number): Garbage[] => (n < 4 ? [] : n <= 7 ? [{ w: n - 1, h: 1 }] : n <= 9 ? [{ w: 4, h: 1 }, { w: 4, h: 1 }] : n <= 12 ? [{ w: 6, h: 1 }, { w: 6, h: 1 }] : [{ w: 6, h: 1 }, { w: 6, h: 1 }, { w: 6, h: 1 }]);
/** Garbage a finished chain sends. */
export const chainGarbage = (n: number): Garbage[] => (n < 2 ? [] : [{ w: PL_W, h: Math.min(12, n - 1) }]);
export const comboScore = (n: number) => n * 10 + (n > 3 ? (n - 2) * (n - 3) * 10 : 0);
export const chainScore = (n: number) => (n < 2 ? 0 : [50, 80, 150, 300, 400, 500, 700, 900, 1100, 1300, 1500][Math.min(10, n - 2)]!);
/** A block on its way to this board (`delay` frames until it may fall). */
export const sendTo = (b: PlBoard, g: Garbage, delay = 70) => { b.inbox.push({ w: Math.max(1, Math.min(PL_W, g.w | 0)), h: Math.max(1, Math.min(12, g.h | 0)), at: b.frame + delay }); };
export const incoming = (b: PlBoard) => b.inbox.reduce((a, g) => a + (g.w === PL_W ? g.h : 0.5), 0);

/** The rectangle of each block still on the board. */
export function blocksOf(b: PlBoard): (Block & { y: number; s: S; t: number })[] {
  const m = new Map<number, Block & { y: number; s: S; t: number }>();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < PL_W; x++) {
    const c = at(b, x, y);
    if (!c || c.c || !c.g) continue;
    const k = m.get(c.g);
    if (!k) m.set(c.g, { id: c.g, x, y, w: 1, h: 1, s: c.s, t: c.t }); else { k.w = Math.max(k.w, x - k.x + 1); k.h = Math.max(k.h, y - k.y + 1); }
  }
  return [...m.values()];
}
const solid = (c: Cell | null | undefined) => !!c && c.s !== S.Fall && c.s !== S.Hover;

export function tickPl(b: PlBoard, i: PlInput = {}): PlEvent[] {
  const ev: PlEvent[] = [];
  b.out = [];
  if (b.over) return ev;
  b.frame++;
  // --- the cursor ---
  if (i.to) { b.cx = Math.max(0, Math.min(PL_W - 2, i.to[0])); b.cy = Math.max(0, Math.min(PL_H - 1, i.to[1])); }
  b.cx = Math.max(0, Math.min(PL_W - 2, b.cx + (i.dx ?? 0)));
  b.cy = Math.max(0, Math.min(PL_H - 1, b.cy + (i.dy ?? 0)));
  if (i.swap && canSwap(b)) {
    const { cx: x, cy: y } = b, l = at(b, x, y) ?? null, r = at(b, x + 1, y) ?? null;
    put(b, x, y, r && { c: r.c, s: S.Swap, t: SWAP, dx: 1, ...(r.k ? { k: 1 as const } : {}) });
    put(b, x + 1, y, l && { c: l.c, s: S.Swap, t: SWAP, dx: -1, ...(l.k ? { k: 1 as const } : {}) });
    ev.push({ k: 'swap' });
  }
  // --- timers ---
  const cleared: [number, number][] = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < PL_W; x++) {
    const c = at(b, x, y);
    if (!c) continue;
    if (c.land !== undefined && ++c.land > 12) delete c.land;
    if (c.t > 0 && --c.t === 0) {
      if (c.s === S.Swap) { c.s = S.Idle; delete c.dx; }
      else if (c.s === S.Hover) c.s = S.Fall;
      else if (c.s === S.Clear) cleared.push([x, y]);
      else if (c.s === S.Turn) { c.s = S.Idle; if (c.c) c.k = 1; delete c.ord; delete c.len; }
    } else if (c.s === S.Clear && c.len && c.ord !== undefined && c.t === c.len - FLASH - c.ord * POP) ev.push({ k: 'pop', x, y, n: c.ord, chain: b.chain });
  }
  for (const [x, y] of cleared) {
    put(b, x, y, null);
    // whatever rests on it goes on the chain
    for (let u = y + 1; u < ROWS; u++) { const c = at(b, x, u); if (!c || !c.c || (c.s !== S.Idle && c.s !== S.Hover)) break; c.k = 1; }
  }
  // --- garbage falls whole, a row a step ---
  for (const g of blocksOf(b).sort((p, q) => p.y - q.y)) {
    if (g.s === S.Turn) continue;
    let free = g.y > 0;
    for (let x = g.x; free && x < g.x + g.w; x++) if (at(b, x, g.y - 1)) free = false;
    const cells: Cell[] = [];
    for (let y = g.y; y < g.y + g.h; y++) for (let x = g.x; x < g.x + g.w; x++) { const c = at(b, x, y); if (c?.g === g.id) cells.push(c); }
    if (free) {
      for (const c of cells) c.s = S.Fall;
      for (let y = g.y; y < g.y + g.h; y++) for (let x = g.x; x < g.x + g.w; x++) { const c = at(b, x, y); if (c?.g === g.id) { put(b, x, y, null); put(b, x, y - 1, c); } }
    } else if (g.s === S.Fall) {
      for (const c of cells) c.s = S.Idle;
      ev.push({ k: 'thud', x: g.x, y: g.y, n: g.w * g.h });
    }
  }
  // --- panels fall ---
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < PL_W; x++) {
    const c = at(b, x, y);
    if (!c || !c.c) continue;
    const under = y > 0 ? at(b, x, y - 1) : undefined;
    if (c.s === S.Fall) {
      if (y > 0 && !under) { put(b, x, y, null); put(b, x, y - 1, c); }
      else if (y > 0 && under!.s === S.Fall) { /* falls on with the one below */ }
      else if (y > 0 && under!.s === S.Hover) { c.s = S.Hover; c.t = under!.t; }
      else { c.s = S.Idle; c.land = 0; ev.push({ k: 'land', x, y }); }
    } else if (c.s === S.Idle && y > 0 && (!under || under.s === S.Hover)) {
      const t = under?.s === S.Hover ? under.t : HOVER;
      if (t > 0) { c.s = S.Hover; c.t = t; if (under?.k) c.k = 1; }
    }
  }
  match(b, ev);
  // a panel at rest that cleared nothing is no longer part of the chain
  let live = false;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < PL_W; x++) {
    const c = at(b, x, y);
    if (!c) continue;
    if (c.k && c.s === S.Idle && c.land !== undefined && c.land > 0 && (y === 0 || solid(at(b, x, y - 1)))) delete c.k;
    else if (c.k && c.s === S.Idle && c.land === undefined && y > 0 && solid(at(b, x, y - 1)) && at(b, x, y - 1)!.s !== S.Swap) delete c.k;
    else if (c.k && c.s === S.Idle && y === 0) delete c.k;
    if (c.k || c.s === S.Clear || c.s === S.Turn) live = true;
  }
  if (!live && b.chain > 1) {
    for (const g of chainGarbage(b.chain)) b.out.push(g);
    ev.push({ k: 'send', chain: b.chain });
    b.chain = 1;
  }
  // --- blocks that wait fall in once nothing is clearing ---
  if (b.inbox.length && !live && b.inbox[0]!.at <= b.frame) drop(b, b.inbox.shift()!);
  // --- the stack rises ---
  const moving = live || b.a.some(c => c && (c.s === S.Fall || c.s === S.Hover));
  let top = false;
  for (let x = 0; x < PL_W && !top; x++) { const c = at(b, x, PL_H - 1); if (c && c.s !== S.Fall) top = true; }
  if (i.raise && !live && !top) { b.raise = true; b.stop = 0; }
  if (b.stop > 0 && !live) b.stop--;
  if (top) {
    b.raise = false;
    if (!moving && b.stop <= 0) { if (b.hold === HOLD) ev.push({ k: 'danger' }); if (--b.hold <= 0) { b.over = true; ev.push({ k: 'over' }); } }
  } else {
    b.hold = Math.min(HOLD, b.hold + 1);
    if (!live && (b.stop <= 0 || b.raise)) {
      b.rise += b.raise ? 1 / 9 : 1 / b.speed;
      if (b.rise >= 1) up(b);
    }
  }
  return ev;
}
function up(b: PlBoard) {
  b.rise = 0; b.raise = false; b.score += 1; b.rows++;
  for (let y = ROWS - 1; y > 0; y--) for (let x = 0; x < PL_W; x++) put(b, x, y, at(b, x, y - 1) ?? null);
  b.next.forEach((c, x) => put(b, x, 0, { c, s: S.Idle, t: 0 }));
  b.cy = Math.min(PL_H - 1, b.cy + 1);
  b.next = rowOf(b, (x, n) => at(b, x, n - 1)?.c ?? 0);
}
function drop(b: PlBoard, g: Garbage) {
  let y = PL_H;
  for (let k = ROWS - 1; k >= PL_H; k--) if (Array.from({ length: PL_W }, (_, x) => at(b, x, k)).some(Boolean)) { y = k + 1; break; }
  const h = Math.min(g.h, ROWS - 1 - y);
  if (h < 1) return;   // the stack is far over the top already
  const x = g.w === PL_W ? 0 : b.side ? PL_W - g.w : 0, id = ++b.blocks;
  if (g.w < PL_W) b.side = b.side ? 0 : 1;
  for (let j = 0; j < h; j++) for (let k = 0; k < g.w; k++) put(b, x + k, y + j, { c: 0, s: S.Fall, t: 0, g: id });
}
/** Lines of three or more among panels at rest. */
function lines(b: PlBoard): Set<number> {
  const ok = (x: number, y: number) => { const c = at(b, x, y); return c && c.c && c.s === S.Idle && (y === 0 || solid(at(b, x, y - 1))) ? c.c : 0; };
  const hit = new Set<number>();
  for (let y = 0; y < PL_H; y++) for (let x = 0; x < PL_W; x++) {
    const c = ok(x, y);
    if (!c) continue;
    if (ok(x + 1, y) === c && ok(x + 2, y) === c) for (let k = 0; k < 3; k++) hit.add(y * PL_W + x + k);
    if (y + 2 < PL_H && ok(x, y + 1) === c && ok(x, y + 2) === c) for (let k = 0; k < 3; k++) hit.add((y + k) * PL_W + x);
  }
  return hit;
}
function match(b: PlBoard, ev: PlEvent[]) {
  const hit = lines(b);
  if (!hit.size) return;
  const cells = [...hit].map(i => [i % PL_W, Math.floor(i / PL_W)] as const).sort((p, q) => q[1] - p[1] || p[0] - q[0]);
  const chained = cells.some(([x, y]) => at(b, x, y)!.k), n = cells.length;
  if (chained) b.chain++;
  // blocks it touches, and the blocks those touch
  const turned = new Set<number>(), q: [number, number][] = cells.map(([x, y]) => [x, y]);
  const seen = new Set<number>(hit);
  while (q.length) {
    const [x, y] = q.pop()!;
    for (const [i, j] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
      const c = at(b, i, j), id = j * PL_W + i;
      if (!c || c.c || !c.g || c.s !== S.Idle || seen.has(id)) continue;
      seen.add(id); turned.add(c.g); q.push([i, j]);
    }
  }
  const blocks = blocksOf(b).filter(g => turned.has(g.id)).sort((p, r) => p.y - r.y);
  const len = FLASH + n * POP + (blocks.length ? blocks.reduce((a, g) => a + g.w * g.h, 0) * 2 + TURN_ROW : 0);
  cells.forEach(([x, y], k) => { const c = at(b, x, y)!; c.s = S.Clear; c.t = FLASH + n * POP; c.len = c.t; c.ord = k; delete c.land; });
  for (const g of blocks) {
    // its bottom row becomes panels, the rest stays a (lower) block
    const row = rowOf(b, () => 0);
    for (let y = g.y; y < g.y + g.h; y++) for (let x = g.x; x < g.x + g.w; x++) {
      const c = at(b, x, y)!;
      c.s = S.Turn; c.t = len; c.len = len; c.ord = (y - g.y) * g.w + (x - g.x);
      if (y === g.y) { c.c = row[x]!; delete c.g; }
    }
  }
  b.cleared += n;
  b.score += comboScore(n) + chainScore(b.chain) * (chained ? 1 : 0);
  b.best = Math.max(b.best, b.chain);
  for (const g of comboGarbage(n)) b.out.push(g);
  // a big clear holds the stack still for a while, longer when it is near the top
  const high = heightOf(b) >= PL_H - 2;
  if (n > 3) b.stop = Math.max(b.stop, (high ? 90 : 30) + n * 12);
  if (chained) b.stop = Math.max(b.stop, (high ? 150 : 60) + b.chain * 30);
  const [x, y] = cells[0]!;
  ev.push({ k: 'clear', x, y, combo: n, chain: chained ? b.chain : 1, n: blocks.length });
}

// ---------------- the computer player ----------------
export interface CpuSkill { move: number /* frames a cursor step */; think: number /* frames between plans */; chain: number /* 0-1: how much it looks for chains */; miss: number /* chance of a poor plan */; low: number /* raises the stack below this many rows */ }
export interface Cpu { skill: CpuSkill; plan: { y: number; x: number; to: number } | null; wait: number; seed: number }
export const newCpu = (skill: CpuSkill, seed: number): Cpu => ({ skill, plan: null, wait: 40, seed: seed | 0 });
type Flat = Int8Array;   // colours by cell, 0 empty, 9 garbage or anything not at rest
const flat = (b: PlBoard): Flat => { const f = new Int8Array(PL_H * PL_W); for (let i = 0; i < f.length; i++) { const c = b.a[i]; f[i] = !c ? 0 : c.c && c.s === S.Idle ? c.c : 9; } return f; };
function settleFlat(f: Flat, from: Int8Array) {
  for (let x = 0; x < PL_W; x++) { let w = 0; for (let y = 0; y < PL_H; y++) { const c = f[y * PL_W + x]!; if (!c) continue; if (c === 9) { w = y + 1; continue; } if (w !== y) { f[w * PL_W + x] = c; f[y * PL_W + x] = 0; from[w * PL_W + x] = 1; } w++; } }
}
/** Let a position fall and clear until it rests: [panels cleared, longest chain, biggest clear, garbage touched]. */
export function resolveFlat(f: Flat): [number, number, number, number] {
  let sum = 0, chain = 0, big = 0, gar = 0;
  const from = new Int8Array(f.length);
  for (let guard = 0; guard < 20; guard++) {
    settleFlat(f, from);
    const hit: number[] = [];
    const mark = new Uint8Array(f.length);
    for (let y = 0; y < PL_H; y++) for (let x = 0; x < PL_W; x++) {
      const i = y * PL_W + x, c = f[i]!;
      if (!c || c === 9) continue;
      if (x < PL_W - 2 && f[i + 1] === c && f[i + 2] === c) mark[i] = mark[i + 1] = mark[i + 2] = 1;
      if (y < PL_H - 2 && f[i + PL_W] === c && f[i + 2 * PL_W] === c) mark[i] = mark[i + PL_W] = mark[i + 2 * PL_W] = 1;
    }
    for (let i = 0; i < mark.length; i++) if (mark[i]) hit.push(i);
    if (!hit.length) break;
    chain++; sum += hit.length; big = Math.max(big, hit.length);
    for (const i of hit) { if (f[i + PL_W] === 9 || f[i - PL_W] === 9 || (i % PL_W && f[i - 1] === 9) || (i % PL_W < PL_W - 1 && f[i + 1] === 9)) gar++; }
    for (const i of hit) f[i] = 0;
  }
  return [sum, chain, big, gar];
}
function plan(b: PlBoard, cpu: Cpu): Cpu['plan'] {
  const f0 = flat(b), k = cpu.skill, tops = Array.from({ length: PL_W }, (_, x) => { let h = 0; for (let y = 0; y < PL_H; y++) if (f0[y * PL_W + x]) h = y + 1; return h; });
  const max = Math.max(...tops), danger = max >= PL_H - 3;
  let best: Cpu['plan'] = null, bs = -Infinity;
  const r = () => { cpu.seed = (cpu.seed * 1103515245 + 12345) & 0x7fffffff; return cpu.seed / 0x7fffffff; };
  const poor = r() < k.miss;
  for (let y = 0; y < PL_H; y++) for (let x = 0; x < PL_W; x++) {
    const c = f0[y * PL_W + x]!;
    if (!c || c === 9) continue;
    for (const d of [-1, 1]) {
      const f = f0.slice();
      for (let to = x + d; to >= 0 && to < PL_W; to += d) {
        const i = y * PL_W + to, o = f[i]!;
        if (o === 9) break;
        f[i] = c; f[i - d] = o;
        const under = y === 0 || f[i - PL_W];
        const g = f.slice(), [sum, chain, big, gar] = resolveFlat(g);
        const way = Math.abs(to - x) + (Math.abs(b.cx - Math.min(x, x + d)) + Math.abs(b.cy - y)) * 0.5;
        let s = -way * 0.35;
        if (sum) s += 6 + (big - 3) * 5 + (chain - 1) * 22 * k.chain + gar * (danger ? 6 : 3) + (danger ? y * 0.9 : 0);
        else {
          // nothing clears: even the stack out, bring like colours together
          const h = tops[x]! - 1 === y && !under ? tops[x]! - tops[to]! : 0;
          s += h > 1 ? h * 1.1 : -4;
          if (under && ((y > 0 && f[i - PL_W] === c) || f[i + PL_W] === c)) s += 1.2;
        }
        s += poor ? r() * 14 : r() * 0.6;
        if (s > bs) { bs = s; best = { y, x, to }; }
        if (!under) break;   // it falls here
      }
    }
  }
  return bs > -3.5 ? best : null;
}
/** The computer's input for this frame. */
export function cpuInput(b: PlBoard, cpu: Cpu): PlInput {
  if (cpu.wait > 0) { cpu.wait--; return {}; }
  const k = cpu.skill;
  if (!cpu.plan) {
    cpu.plan = plan(b, cpu);
    cpu.wait = k.think;
    if (!cpu.plan) return heightOf(b) < k.low && !b.inbox.length ? { raise: true } : {};
    if (heightOf(b) < k.low && !busy(b)) return { raise: true };
    return {};
  }
  const p = cpu.plan, d = p.to > p.x ? 1 : -1, wx = d > 0 ? p.x : p.x - 1;
  const c = at(b, p.x, p.y);
  if (!c?.c || p.x === p.to) { cpu.plan = null; return {}; }
  cpu.wait = k.move;
  if (b.cy !== p.y) return { dy: b.cy < p.y ? 1 : -1 };
  if (b.cx !== wx) return { dx: b.cx < wx ? 1 : -1 };
  if (!canSwap(b)) { cpu.plan = null; return {}; }
  p.x += d;
  if (p.x === p.to) cpu.plan = null;
  return { swap: true };
}

// ---------------- matches ----------------
export interface Rival { id: string; name: string; who: string; mon: string; skill: CpuSkill; speed: number; colors: number; pay: number /** every win after the first (about 150-300 TP a minute) */; again: number; line: string }
const sk = (move: number, think: number, chain: number, miss: number, low: number): CpuSkill => ({ move, think, chain, miss, low });
/** 스타디움: the Kanto leaders in order, then the last three. `who` = the bust in public/portraits/npc ('' = the Pokemon itself). */
export const RIVALS: Rival[] = [
  { id: 'brock', name: '웅', who: 'brock', mon: 'onix', skill: sk(14, 50, 0, 0.5, 3), speed: 620, colors: 5, pay: 400, again: 400, line: '바위처럼 단단한 내 퍼즐을 무너뜨려 봐!' },
  { id: 'misty', name: '이슬', who: 'misty', mon: 'starmie', skill: sk(12, 42, 0.1, 0.42, 3), speed: 580, colors: 5, pay: 500, again: 500, line: '물 흐르듯 이어지는 내 연쇄를 보여 줄게!' },
  { id: 'surge', name: '마티스', who: 'surge', mon: 'raichu', skill: sk(10, 36, 0.15, 0.36, 4), speed: 540, colors: 5, pay: 600, again: 550, line: '전장에서도 퍼즐에서도 속도가 생명이다!' },
  { id: 'erika', name: '민화', who: 'erika', mon: 'vileplume', skill: sk(9, 32, 0.3, 0.3, 4), speed: 510, colors: 5, pay: 700, again: 600, line: '차분하게, 한 줄씩 피워 볼까요?' },
  { id: 'koga', name: '독수', who: 'koga', mon: 'weezing', skill: sk(8, 27, 0.4, 0.24, 4), speed: 470, colors: 5, pay: 850, again: 650, line: '방해 블록의 독, 천천히 퍼질 것이다. 훠훠훠!' },
  { id: 'sabrina', name: '초련', who: 'sabrina', mon: 'alakazam', skill: sk(7, 22, 0.6, 0.17, 5), speed: 430, colors: 5, pay: 1000, again: 680, line: '이 승부의 끝은 이미 보였어.' },
  { id: 'blaine', name: '강연', who: 'blaine', mon: 'arcanine', skill: sk(6, 18, 0.7, 0.12, 5), speed: 390, colors: 5, pay: 1200, again: 700, line: '우오오! 불타는 연쇄로 태워 주마!' },
  { id: 'giovanni', name: '비주기', who: 'giovanni', mon: 'persian', skill: sk(5, 14, 0.85, 0.08, 5), speed: 350, colors: 5, pay: 1400, again: 780, line: '힘이란 무엇인지 알려 주지.' },
  { id: 'blue', name: '그린', who: 'blue', mon: 'blastoise', skill: sk(4, 11, 1, 0.05, 6), speed: 310, colors: 6, pay: 1700, again: 850, line: '이 몸이 세상에서 제일 세다는 걸 보여 주지!' },
  { id: 'mewtwo', name: '뮤츠', who: '', mon: 'mewtwo', skill: sk(3, 7, 1.1, 0.02, 6), speed: 270, colors: 6, pay: 2200, again: 1100, line: '…….' },
];
/** The rows come faster as a match goes on: frames a row after `sec` seconds. */
export const speedAt = (base: number, sec: number) => Math.max(110, Math.round(base * Math.pow(0.9, sec / 20)));
/** 마라톤: the speed level by panels cleared. */
export const marathonLevel = (cleared: number) => Math.min(30, 1 + Math.floor(cleared / 40));
export const marathonSpeed = (lv: number) => Math.max(75, Math.round(620 * Math.pow(0.915, lv - 1)));
export const marathonPay = (score: number) => Math.min(6000, Math.round(score / 12) * 1);
/** TP for a stadium match: the rival's, a little for a lost one that lasted. */
export const rivalPay = (r: Rival, won: boolean, sec: number, chain: number, first: boolean) => (won ? (first ? r.pay : r.again) + Math.min(5, chain - 1) * 40 : Math.min(120, Math.floor(sec / 60) * 40));

// ---------------- what the screen draws (also what an online player sends of their board) ----------------
/** cells: rows 0..VIEW_H-1, 0 empty, else colour (7 = part of a block) | look << 3. */
export const VIEW_H = PL_H + 1;
export const enum Look { Rest, Flash, Lit, Gone, SwapL, SwapR, Hover, Land }
export interface PlView { cells: number[]; blocks: number[][] /* id, x, y, w, h */; cx: number; cy: number; rise: number; next: number[]; chain: number; inbox: number; score: number; hold: number; stop: number; over: boolean; high: boolean }
export function viewOf(b: PlBoard): PlView {
  const cells: number[] = [];
  for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < PL_W; x++) {
    const c = at(b, x, y);
    if (!c) { cells.push(0); continue; }
    let look = Look.Rest;
    if (c.s === S.Clear) { const el = (c.len ?? 0) - c.t; look = el < FLASH * 0.7 ? Look.Flash : el < FLASH + (c.ord ?? 0) * POP ? Look.Lit : Look.Gone; }
    else if (c.s === S.Turn) look = (c.len ?? 0) - c.t < FLASH + (c.ord ?? 0) * 3 ? Look.Flash : Look.Lit;
    else if (c.s === S.Swap) look = (c.dx ?? 1) > 0 ? Look.SwapL : Look.SwapR;
    else if (c.s === S.Hover) look = Look.Hover;
    else if (c.land !== undefined && c.land < 7) look = Look.Land;
    cells.push((c.c || 7) | (look << 3));
  }
  return { cells, blocks: blocksOf(b).filter(g => g.y < VIEW_H).map(g => [g.id, g.x, g.y, g.w, g.h]), cx: b.cx, cy: b.cy, rise: Math.round(b.rise * 100) / 100, next: b.next, chain: b.chain, inbox: incoming(b), score: b.score, hold: b.hold, stop: b.stop > 0 ? 1 : 0, over: b.over, high: heightOf(b) >= PL_H - 2 };
}
/** A view another device sent, or null if it isn't one. */
export function cleanView(x: unknown): PlView | null {
  const v = x as PlView, num = (n: unknown, a: number, z: number) => typeof n === 'number' && Number.isFinite(n) && n >= a && n <= z;
  if (!v || !Array.isArray(v.cells) || v.cells.length !== VIEW_H * PL_W || !v.cells.every(c => Number.isInteger(c) && num(c, 0, 63))) return null;
  if (!Array.isArray(v.blocks) || v.blocks.length > 80 || !v.blocks.every(g => Array.isArray(g) && g.length === 5 && g.every(n => Number.isInteger(n) && num(n, 0, 1e6)) && g[1]! < PL_W && g[3]! <= PL_W && g[4]! <= 30)) return null;
  if (!Array.isArray(v.next) || v.next.length !== PL_W || !v.next.every(c => Number.isInteger(c) && num(c, 0, 6))) return null;
  if (!num(v.cx, 0, PL_W - 2) || !num(v.cy, 0, PL_H - 1) || !num(v.rise, 0, 1.2) || !num(v.chain, 0, 999) || !num(v.inbox, 0, 1e5) || !num(v.score, 0, 1e9) || !num(v.hold, 0, HOLD)) return null;
  return { cells: v.cells, blocks: v.blocks, cx: v.cx, cy: v.cy, rise: v.rise, next: v.next, chain: v.chain, inbox: v.inbox, score: v.score, hold: v.hold, stop: v.stop ? 1 : 0, over: !!v.over, high: !!v.high };
}
/** The Pokemon standing by your board: the chosen one, else the card's lead, else the first in the box, else Pikachu. */
export function partnerOf(meta: Meta): string {
  const mons = meta.storage?.mons ?? [], want = meta.pleague?.mon;
  if (want && mons.some(m => m.species === want)) return want;
  return mons.find(m => m.uid === meta.card?.lead)?.species ?? mons[0]?.species ?? 'pikachu';
}
