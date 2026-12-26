// 포켓몬 사전 (the 퍼즐 게임기; rules from CrossWord Rush, cwrush.com, owner's call): two dictionaries (포켓몬 이름 /
// 기술명) and three modes.
// - RUSH: a start word lies on the grid. Each new word must cross the word placed last (at one of its letters, Korean
//   syllable blocks being the letters) and may not clash with or touch any other word, like a real crossword. The timer
//   refills to its full value after every word; the round ends when it runs out or no word can be placed any more.
//   Score = the placed word's letters (golden words x2). Hints by score: 0-50 the 초성 and then one letter at a time,
//   50-100 the 초성 only, 100+ none.
// - CRUSH: a board full of syllables laid from dictionary words. Drag through orthogonally adjacent cells to spell a word
//   and it disappears; the path may pass over empty cells and turn there. Score = letter cells stepped + empty cells
//   crossed (golden x2). Timed; a hint lights a word after a while without progress.
// - 초성퀴즈: the 초성 boxes of a word; any dictionary word with the same 초성 is right. Time per question, number of
//   questions and a timed hint (one letter opens at half time) are chosen at the start.
// Dictionaries follow the site's: the original Pokemon's Korean names (base forms only; 폴리곤2 → 폴리곤투, 폴리곤Z →
// 폴리곤지, 타입:널 → 타입널, 니드런♀/♂ → 니드런; golden = legendary, sub-legendary and mythical Pokemon) and the real
// moves' names (Max Moves included, G-Max moves and this game's own moves not; names with digits or letters spelled out
// the same way, e.g. 10만볼트 → 십만볼트; golden = the 35 Z-Moves). Typing the original spelling counts too.
import { Dex, koMove, koSpeciesNum, specMeta, species, ORIGINAL_SPECIES } from '../dex';
import { HOWTO, type HowToSection } from './howto';

export type DictId = 'mon' | 'move';
export interface Word { w: string; gold: boolean }
export interface Dict {
  id: DictId; name: string; words: Word[];
  /** word text → word */ set: Map<string, Word>;
  /** syllable → words holding it */ bySyl: Map<string, Word[]>;
  /** first syllable → words */ byFirst: Map<string, Word[]>;
  /** 초성 string → words */ byCho: Map<string, Word[]>;
  /** another spelling (digits, letters, symbols) → the word */ alias: Map<string, string>;
}
export const DICT_NAME: Record<DictId, string> = { mon: '포켓몬', move: '기술' };
export const isHangul = (s: string) => /^[가-힣]+$/.test(s);

/** The site's renames for names with digits, letters or symbols (the grid's letters are syllable blocks). */
const MON_RENAME: Record<string, string> = { '폴리곤2': '폴리곤투', '폴리곤Z': '폴리곤지', '타입:널': '타입널', '니드런♀': '니드런', '니드런♂': '니드런' };
const MOVE_RENAME: Record<string, string> = {
  '1000만볼트': '천만볼트', '10만볼트': '십만볼트', '10만마력': '십만마력', '텍스처2': '텍스처투', 'DD래리어트': '디디래리어트',
  'G의힘': '지의힘', 'HP회복': '에이치피회복', '3연화살': '삼연화살', 'V제너레이트': '브이제너레이트',
};
const squash = (s: string) => s.replace(/\s+/g, '').toUpperCase();

function build(id: DictId, list: [string, boolean][], rename: Record<string, string>): Dict {
  const set = new Map<string, Word>(), alias = new Map<string, string>();
  for (const [raw, gold] of list) {
    const w = rename[raw] ?? raw;
    if (!isHangul(w) || w.length < 2) continue; // one-syllable words can't cross anything (뮤 stays out, like 1-letter words)
    if (w !== raw) alias.set(squash(raw), w);
    const old = set.get(w);
    if (old) { old.gold ||= gold; continue; }
    set.set(w, { w, gold });
  }
  const words = [...set.values()];
  const bySyl = new Map<string, Word[]>(), byFirst = new Map<string, Word[]>(), byCho = new Map<string, Word[]>();
  const push = (m: Map<string, Word[]>, k: string, v: Word) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); };
  for (const x of words) {
    for (const c of new Set(x.w)) push(bySyl, c, x);
    push(byFirst, x.w[0]!, x);
    push(byCho, choOf(x.w), x);
  }
  return { id, name: DICT_NAME[id], words, set, bySyl, byFirst, byCho, alias };
}

const cache: Partial<Record<DictId, Dict>> = {};
export function dictOf(id: DictId): Dict {
  const have = cache[id];
  if (have) return have;
  let list: [string, boolean][];
  if (id === 'mon') {
    const nums = [...new Set(ORIGINAL_SPECIES.map(s => species(s).num))].sort((a, b) => a - b);
    list = nums.map(n => {
      const sp = species(ORIGINAL_SPECIES.find(s => species(s).num === n)!);
      const m = specMeta(sp.id);
      return [koSpeciesNum(n), m.legendary || m.mythical || sp.tags.includes('Sub-Legendary') || sp.tags.includes('Mythical') || sp.tags.includes('Restricted Legendary')];
    });
  } else {
    // real moves only: no G-Max moves (not in the site's data), none of this game's own (nums 10000+)
    list = Dex.moves.all().filter(m => m.num > 0 && m.num < 10000 && m.isNonstandard !== 'Gigantamax' && m.isNonstandard !== 'CAP')
      .map(m => [koMove(m.id), !!m.isZ]);
  }
  return (cache[id] = build(id, list, id === 'mon' ? MON_RENAME : MOVE_RENAME));
}

/** What the player typed, as a dictionary word if it is one (spaces ignored, other spellings like 10만볼트 accepted). */
export function lookup(d: Dict, input: string): Word | null {
  const s = squash(input);
  const w = d.alias.get(s) ?? s;
  return d.set.get(w) ?? null;
}

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
/** A syllable's 초성 (other characters stay as they are). */
export const choOfSyl = (c: string) => { const k = c.charCodeAt(0) - 0xac00; return k >= 0 && k < 11172 ? CHO[Math.floor(k / 588)]! : c; };
export const choOf = (w: string) => [...w].map(choOfSyl).join('');

const wordPts = (w: Word) => w.w.length * (w.gold ? 2 : 1);

// ---------------------------------------------------------------- RUSH
export type Dir = 'h' | 'v';
export interface Placed { w: string; x: number; y: number; dir: Dir; gold: boolean; pts: number }
export interface RushState {
  dict: DictId;
  /** "x,y" → syllable */ cells: Record<string, string>;
  /** "x,y" → the directions words run through it (1 = across, 2 = down) */ dirs: Record<string, number>;
  words: Placed[]; score: number;
}
/** The full timer (s); it refills after every word. */
export const RUSH_TIME = 20;
/** One more letter of the hint opens every this many seconds (0-50 points). */
export const RUSH_REVEAL = 3;
const key = (x: number, y: number) => `${x},${y}`;
const DIRBIT: Record<Dir, number> = { h: 1, v: 2 };
const step = (d: Dir): readonly [number, number] => (d === 'h' ? [1, 0] : [0, 1]);

export interface Placement { x: number; y: number; dir: Dir; fresh: number }
/** Whether `w` fits at (x, y) going `dir`: letters match where it overlaps (only words running the other way), the cells
 * just before and after it are empty, and its new letters touch nothing beside them. */
export function fits(st: RushState, w: string, x: number, y: number, dir: Dir): Placement | null {
  const [dx, dy] = step(dir), [px, py] = [dy, dx];
  if (st.cells[key(x - dx, y - dy)] || st.cells[key(x + dx * w.length, y + dy * w.length)]) return null;
  let fresh = 0, over = 0;
  for (let k = 0; k < w.length; k++) {
    const cx = x + dx * k, cy = y + dy * k, c = st.cells[key(cx, cy)];
    if (c) {
      if (c !== w[k] || (st.dirs[key(cx, cy)]! & DIRBIT[dir])) return null;
      over++;
    } else {
      if (st.cells[key(cx + px, cy + py)] || st.cells[key(cx - px, cy - py)]) return null;
      fresh++;
    }
  }
  return fresh > 0 && over > 0 ? { x, y, dir, fresh } : null;
}
/** Every way to place `w` crossing the word placed last. */
export function placements(st: RushState, w: string): Placement[] {
  const last = st.words[st.words.length - 1];
  if (!last) return [];
  const dir: Dir = last.dir === 'h' ? 'v' : 'h';
  const [lx, ly] = step(last.dir), [dx, dy] = step(dir);
  const out: Placement[] = [];
  for (let i = 0; i < last.w.length; i++) {
    const cx = last.x + lx * i, cy = last.y + ly * i;
    for (let j = 0; j < w.length; j++) {
      if (w[j] !== last.w[i]) continue;
      const p = fits(st, w, cx - dx * j, cy - dy * j, dir);
      if (p) out.push(p);
    }
  }
  return out;
}
const usedSet = (st: RushState) => new Set(st.words.map(p => p.w));
/** Words of the dictionary not used yet that can be placed now (the round ends when there are none). */
export function placeable(st: RushState, d: Dict = dictOf(st.dict), limit = Infinity): Word[] {
  const last = st.words[st.words.length - 1];
  if (!last) return [];
  const used = usedSet(st), seen = new Set<string>(), out: Word[] = [];
  for (const c of new Set(last.w)) {
    for (const x of d.bySyl.get(c) ?? []) {
      if (used.has(x.w) || seen.has(x.w)) continue;
      seen.add(x.w);
      if (placements(st, x.w).length) { out.push(x); if (out.length >= limit) return out; }
    }
  }
  return out;
}
/** Put `w` on the grid at `p` (a new state). */
export function place(st: RushState, w: Word, p: Placement): RushState {
  const cells = { ...st.cells }, dirs = { ...st.dirs };
  const [dx, dy] = step(p.dir);
  for (let k = 0; k < w.w.length; k++) {
    const kk = key(p.x + dx * k, p.y + dy * k);
    cells[kk] = w.w[k]!; dirs[kk] = (dirs[kk] ?? 0) | DIRBIT[p.dir];
  }
  const pts = st.words.length ? wordPts(w) : 0; // the start word scores nothing
  return { ...st, cells, dirs, words: [...st.words, { w: w.w, x: p.x, y: p.y, dir: p.dir, gold: w.gold, pts }], score: st.score + pts };
}
export type RushTry = { ok: true; st: RushState; word: Placed } | { ok: false; why: 'unknown' | 'used' | 'nofit' };
/** Try a typed word. Of several ways to place it, the one that leaves the most words to go on with is used. */
export function rushTry(st: RushState, input: string): RushTry {
  const d = dictOf(st.dict), w = lookup(d, input);
  if (!w) return { ok: false, why: 'unknown' };
  if (usedSet(st).has(w.w)) return { ok: false, why: 'used' };
  const ps = placements(st, w.w);
  if (!ps.length) return { ok: false, why: 'nofit' };
  let best = place(st, w, ps[0]!), bestN = ps.length > 1 ? placeable(best, d, 60).length : 0;
  for (const p of ps.slice(1)) {
    const s = place(st, w, p), n = placeable(s, d, 60).length;
    if (n > bestN) { best = s; bestN = n; }
  }
  return { ok: true, st: best, word: best.words[best.words.length - 1]! };
}
/** A new round: a start word (3-5 letters, not golden) that leaves plenty of words to cross it. */
export function newRush(dict: DictId, r: () => number = Math.random): RushState {
  const d = dictOf(dict);
  const pool = d.words.filter(x => x.w.length >= 3 && x.w.length <= 5 && !x.gold);
  const empty: RushState = { dict, cells: {}, dirs: {}, words: [], score: 0 };
  let best: RushState | null = null, bestN = -1;
  for (let i = 0; i < 40; i++) {
    const w = pool[Math.floor(r() * pool.length)]!;
    const st = place(empty, w, { x: 0, y: 0, dir: r() < 0.5 ? 'h' : 'v', fresh: w.w.length });
    const n = placeable(st, d, 30).length;
    if (n > bestN) { best = st; bestN = n; }
    if (n >= 12) break;
  }
  return best!;
}
/** The hint for a word by the score: each letter shown as itself or its 초성; null = no hint any more (100+ points). */
export function rushHint(score: number, w: string, elapsed: number): string[] | null {
  if (score >= 100) return null;
  const cho = [...w].map(choOfSyl);
  if (score >= 50) return cho;
  const open = Math.min(w.length - 1, Math.floor(elapsed / RUSH_REVEAL));
  return [...w].map((c, i) => (i < open ? c : cho[i]!));
}
/** The grid's extent (inclusive). */
export function bounds(st: RushState) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const k of Object.keys(st.cells)) {
    const [x, y] = k.split(',').map(Number) as [number, number];
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
}
/** The cells a placed word covers. */
export const cellsOf = (p: Placed) => { const [dx, dy] = step(p.dir); return [...p.w].map((_, k) => key(p.x + dx * k, p.y + dy * k)); };

// ---------------------------------------------------------------- CRUSH
export interface CrushState { dict: DictId; w: number; h: number; cells: (string | null)[]; score: number; found: string[]; plan: { w: string; path: number[] }[] }
export const CRUSH_SIZE = { w: 7, h: 7 };
export const CRUSH_TIME = 120;
/** Seconds without a word before a hint lights up. */
export const CRUSH_IDLE = 10;
const nbrs = (i: number, w: number, h: number) => {
  const x = i % w, y = Math.floor(i / w), out: number[] = [];
  if (x > 0) out.push(i - 1); if (x < w - 1) out.push(i + 1); if (y > 0) out.push(i - w); if (y < h - 1) out.push(i + w);
  return out;
};
export const adjacent = (a: number, b: number, w: number) => (Math.abs(a - b) === 1 && Math.floor(a / w) === Math.floor(b / w)) || Math.abs(a - b) === w;
/** A random path through every cell (a serpentine shaken by backbite moves). */
export function hamiltonian(w: number, h: number, r: () => number = Math.random): number[] {
  let p: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p.push(y * w + (y % 2 ? w - 1 - x : x));
  const pos = new Int32Array(w * h);
  const reindex = () => p.forEach((c, i) => { pos[c] = i; });
  reindex();
  for (let it = 0; it < w * h * 30; it++) {
    if (r() < 0.5) { p.reverse(); reindex(); }
    const L = p.length, end = p[L - 1]!, ns = nbrs(end, w, h), q = ns[Math.floor(r() * ns.length)]!;
    if (q === p[L - 2]) continue;
    const i = pos[q]!;
    const tail = p.slice(i + 1).reverse();
    p = p.slice(0, i + 1).concat(tail);
    for (let k = i + 1; k < L; k++) pos[p[k]!] = k;
  }
  return p;
}
/** A full board: a path through every cell cut into dictionary words (2-6 letters, no word twice). */
export function newCrush(dict: DictId, r: () => number = Math.random, size = CRUSH_SIZE): CrushState {
  const d = dictOf(dict), byLen = new Map<number, Word[]>();
  for (const x of d.words) if (x.w.length <= 6) { const a = byLen.get(x.w.length); if (a) a.push(x); else byLen.set(x.w.length, [x]); }
  const path = hamiltonian(size.w, size.h, r), cells: (string | null)[] = Array(size.w * size.h).fill(null), plan: CrushState['plan'] = [];
  const used = new Set<string>();
  let at = 0;
  while (at < path.length) {
    const rem = path.length - at;
    const lens = [2, 3, 4, 5, 6].filter(n => n <= rem && rem - n !== 1);
    // mostly 3-5 letters: lively words, room for long ones
    const weights = lens.map(n => (n === 2 ? 1 : n === 6 ? 1.5 : 3));
    let t = r() * weights.reduce((a, b) => a + b, 0), len = lens[0]!;
    for (let k = 0; k < lens.length; k++) { if ((t -= weights[k]!) < 0) { len = lens[k]!; break; } }
    const pool = (byLen.get(len) ?? []).filter(x => !used.has(x.w));
    const word = pool[Math.floor(r() * pool.length)]!;
    used.add(word.w);
    const cut = path.slice(at, at + len);
    cut.forEach((c, k) => { cells[c] = word.w[k]!; });
    plan.push({ w: word.w, path: cut });
    at += len;
  }
  return { dict, w: size.w, h: size.h, cells, score: 0, found: [], plan };
}
export type CrushTry = { ok: true; st: CrushState; word: Word; pts: number; letters: number; empties: number } | { ok: false; why: 'short' | 'unknown' | 'path'; text: string };
/** The path's reading: trailing empty cells dropped, its letters, the empty cells crossed. */
export function readPath(st: CrushState, path: number[]) {
  const p = path.slice();
  while (p.length && st.cells[p[p.length - 1]!] === null) p.pop();
  const letters = p.filter(i => st.cells[i] !== null);
  return { path: p, text: letters.map(i => st.cells[i]).join(''), letters: letters.length, empties: p.length - letters.length };
}
/** A drag let go: a dictionary word spelled along adjacent cells (starting on a letter) disappears. */
export function crushTry(st: CrushState, path: number[]): CrushTry {
  const r = readPath(st, path);
  const okPath = r.path.length > 0 && st.cells[r.path[0]!] !== null && new Set(r.path).size === r.path.length
    && r.path.every((c, i) => i === 0 || adjacent(r.path[i - 1]!, c, st.w));
  if (!okPath) return { ok: false, why: 'path', text: r.text };
  if (r.letters < 2) return { ok: false, why: 'short', text: r.text };
  const w = dictOf(st.dict).set.get(r.text);
  if (!w) return { ok: false, why: 'unknown', text: r.text };
  const pts = (r.letters + r.empties) * (w.gold ? 2 : 1);
  const cells = st.cells.slice();
  for (const i of r.path) cells[i] = null;
  return { ok: true, st: { ...st, cells, score: st.score + pts, found: [...st.found, w.w] }, word: w, pts, letters: r.letters, empties: r.empties };
}
export const crushCleared = (st: CrushState) => st.cells.every(c => c === null);
/** A word that can be spelled now and a path for it (null: none; the round is over). Laid words still whole come first. */
export function crushFind(st: CrushState): { w: string; path: number[] } | null {
  for (const p of st.plan) if (p.path.every((c, k) => st.cells[c] === p.w[k])) return p;
  const d = dictOf(st.dict), W = st.w, H = st.h;
  // letter cells reachable from `from` for the next letter `ch`: a neighbour, or across unused empty cells (shortest way)
  const reach = (from: number, ch: string, used: Set<number>) => {
    const out: { to: number; via: number[] }[] = [], seen = new Set<number>([from]);
    const q: { c: number; via: number[] }[] = [];
    for (const n of nbrs(from, W, H)) {
      if (used.has(n)) continue;
      if (st.cells[n] === null) { seen.add(n); q.push({ c: n, via: [n] }); } else if (st.cells[n] === ch) out.push({ to: n, via: [] });
    }
    while (q.length) {
      const { c, via } = q.shift()!;
      for (const n of nbrs(c, W, H)) {
        if (seen.has(n) || used.has(n)) continue;
        seen.add(n);
        if (st.cells[n] === null) q.push({ c: n, via: [...via, n] });
        else if (st.cells[n] === ch) out.push({ to: n, via });
      }
    }
    return out;
  };
  const dfs = (w: string, k: number, path: number[], used: Set<number>): number[] | null => {
    if (k === w.length) return path;
    for (const { to, via } of reach(path[path.length - 1]!, w[k]!, used)) {
      const u = new Set(used); via.forEach(c => u.add(c)); u.add(to);
      const got = dfs(w, k + 1, [...path, ...via, to], u);
      if (got) return got;
    }
    return null;
  };
  for (let i = 0; i < st.cells.length; i++) {
    const c = st.cells[i];
    if (c === null) continue;
    for (const x of d.byFirst.get(c!) ?? []) {
      const got = dfs(x.w, 1, [i], new Set([i]));
      if (got) return { w: x.w, path: got };
    }
  }
  return null;
}

// ---------------------------------------------------------------- 초성퀴즈
export interface ChoQ { w: string; cho: string; /** the letter the timed hint opens */ reveal: number }
/** Seconds per question (0 = no limit), questions per round. */
export const CHO_TIMES = [5, 10, 20, 0] as const;
export const CHO_COUNTS = [10, 20, 50] as const;
export type ChoTime = (typeof CHO_TIMES)[number];
/** `n` questions with different 초성 (2-6 letters). */
export function choQuestions(dict: DictId, n: number, r: () => number = Math.random): ChoQ[] {
  const d = dictOf(dict), pool = d.words.filter(x => x.w.length <= 6), out: ChoQ[] = [], seen = new Set<string>();
  for (let guard = 0; out.length < n && guard < n * 50; guard++) {
    const x = pool[Math.floor(r() * pool.length)]!, cho = choOf(x.w);
    if (seen.has(cho)) continue;
    seen.add(cho);
    out.push({ w: x.w, cho, reveal: Math.floor(r() * x.w.length) });
  }
  return out;
}
/** The typed word if it is a dictionary word with the question's 초성 (null = wrong). */
export function choAnswer(dict: DictId, q: ChoQ, input: string): Word | null {
  const w = lookup(dictOf(dict), input);
  return w && choOf(w.w) === q.cho ? w : null;
}
/** Every dictionary word that answers the question. */
export const choAnswers = (dict: DictId, q: ChoQ) => (dictOf(dict).byCho.get(q.cho) ?? []).map(x => x.w);
/** The boxes shown: 초성, with the hint letter opened at half time (timed rounds with the hint on). */
export function choBoxes(q: ChoQ, hint: boolean, time: number, elapsed: number): string[] {
  const open = hint && time > 0 && elapsed >= time / 2;
  return [...q.cho].map((c, i) => (open && i === q.reveal ? q.w[i]! : c));
}

// ---------------------------------------------------------------- TP
export const PAY_CAP = 6000;
/** RUSH and CRUSH: the same TP for every point. */
export const POINT_TP = 7;
const capped = (n: number) => Math.min(PAY_CAP, Math.max(0, Math.round(n)));
export const rushPay = (score: number) => capped(score * POINT_TP);
/** CRUSH: a board cleared pays more, the more time is left. */
export const CLEAR_TP = 150, CLEAR_SEC = 2;
export const crushBonus = (left: number) => Math.round(CLEAR_TP + CLEAR_SEC * Math.max(0, left));
export const crushPay = (score: number, cleared: boolean, left = 0) => capped(score * POINT_TP + (cleared ? crushBonus(left) : 0));
/** 초성퀴즈: TP for a right answer halfway through the time limit; x1.3 at once down to x0.7 at the last moment (no limit = flat), x0.8 with the hint on. */
export const CHO_PER: Record<ChoTime, number> = { 5: 30, 10: 27, 20: 24, 0: 12 };
export const choAnswerPay = (time: ChoTime, elapsed: number, hint: boolean) => CHO_PER[time] * (time ? (1.3 - 0.6 * Math.max(0, Math.min(1, elapsed / time))) * (hint ? 0.8 : 1) : 1);
/** The round: its right answers' TP added up. */
export const choPay = (sum: number) => capped(sum);

export const WORDDICT_HOWTO: HowToSection[] = HOWTO.worddict;
