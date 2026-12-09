// 마작: one hand (East 1) of four-player riichi mahjong against three AI players, closed hands only (no pon / chi / kan).
// Tiles 0-33: 0-8 만수, 9-17 통수, 18-26 삭수, 27-30 동남서북, 31-33 백발중. The player is East (the dealer).
// Points ignore fu (a table by han, the dealer's column); TP comes from the points (`mjTp`).
import { shuffle } from './common';

export const MJ_STAKE = 100;
export const SEAT_KO = ['동', '남', '서', '북'];
export const HONOR_KO = ['동', '남', '서', '북', '백', '발', '중'];
export const SUIT_KO = ['만', '통', '삭'];
export const tileName = (t: number) => (t >= 27 ? HONOR_KO[t - 27]! : `${(t % 9) + 1}${SUIT_KO[Math.floor(t / 9)]}`);
const isHonor = (t: number) => t >= 27;
const isTerminal = (t: number) => t < 27 && (t % 9 === 0 || t % 9 === 8);
const isYaochu = (t: number) => isHonor(t) || isTerminal(t);
export const counts = (h: number[]) => { const c = new Array<number>(34).fill(0); for (const t of h) c[t]!++; return c; };

// ---- Shanten ----
function normalShanten(c: number[]): number {
  let best = 8;
  const scan = (i: number, m: number, t: number, p: number) => {
    while (i < 34 && !c[i]) i++;
    if (i >= 34) { best = Math.min(best, 8 - 2 * m - Math.min(t, 4 - m) - p); return; }
    if (c[i]! >= 3) { c[i]! -= 3; scan(i, m + 1, t, p); c[i]! += 3; }
    const seq = i < 27 && i % 9 <= 6;
    if (seq && c[i + 1] && c[i + 2]) { c[i]!--; c[i + 1]!--; c[i + 2]!--; scan(i, m + 1, t, p); c[i]!++; c[i + 1]!++; c[i + 2]!++; }
    if (c[i]! >= 2 && !p) { c[i]! -= 2; scan(i, m, t, 1); c[i]! += 2; }
    if (m + t < 4) {
      if (c[i]! >= 2) { c[i]! -= 2; scan(i, m, t + 1, p); c[i]! += 2; }
      if (i < 27 && i % 9 <= 7 && c[i + 1]) { c[i]!--; c[i + 1]!--; scan(i, m, t + 1, p); c[i]!++; c[i + 1]!++; }
      if (seq && c[i + 2]) { c[i]!--; c[i + 2]!--; scan(i, m, t + 1, p); c[i]!++; c[i + 2]!++; }
    }
    c[i]!--; scan(i, m, t, p); c[i]!++;
  };
  scan(0, 0, 0, 0);
  return best;
}
function chiitoiShanten(c: number[]): number {
  let pairs = 0, kinds = 0;
  for (const n of c) { if (n >= 2) pairs++; if (n) kinds++; }
  return 6 - pairs + Math.max(0, 7 - kinds);
}
function kokushiShanten(c: number[]): number {
  let kinds = 0, pair = 0;
  for (let t = 0; t < 34; t++) if (isYaochu(t) && c[t]) { kinds++; if (c[t]! >= 2) pair = 1; }
  return 13 - kinds - pair;
}
/** -1 = a complete hand (14 tiles), 0 = tenpai (13 tiles). */
export function shanten(hand: number[]): number {
  const c = counts(hand);
  return Math.min(normalShanten(c), chiitoiShanten(c), kokushiShanten(c));
}
/** Tiles that would complete a 13-tile hand. */
export function waits(hand: number[]): number[] {
  const out: number[] = [];
  const c = counts(hand);
  for (let t = 0; t < 34; t++) { if (c[t]! >= 4) continue; if (shanten([...hand, t]) === -1) out.push(t); }
  return out;
}
/** Tiles (kinds and how many are unseen by `seen`) that bring a 13-tile hand closer. */
export function ukeire(hand: number[], seen: number[] = []): number {
  const s = shanten(hand), c = counts([...hand, ...seen]);
  let n = 0;
  for (let t = 0; t < 34; t++) if (c[t]! < 4 && shanten([...hand, t]) < s) n += 4 - c[t]!;
  return n;
}

// ---- Winning hands ----
interface Meld { kind: 'seq' | 'tri'; t: number }
interface Shape { pair: number; melds: Meld[] }
function decompose(hand: number[]): Shape[] {
  const c = counts(hand), out: Shape[] = [];
  const rec = (melds: Meld[], pair: number) => {
    let i = 0;
    while (i < 34 && !c[i]) i++;
    if (i >= 34) { out.push({ pair, melds: melds.slice() }); return; }
    if (c[i]! >= 3) { c[i]! -= 3; melds.push({ kind: 'tri', t: i }); rec(melds, pair); melds.pop(); c[i]! += 3; }
    if (i < 27 && i % 9 <= 6 && c[i + 1] && c[i + 2]) {
      c[i]!--; c[i + 1]!--; c[i + 2]!--; melds.push({ kind: 'seq', t: i }); rec(melds, pair); melds.pop(); c[i]!++; c[i + 1]!++; c[i + 2]!++;
    }
  };
  for (let p = 0; p < 34; p++) if (c[p]! >= 2) { c[p]! -= 2; rec([], p); c[p]! += 2; }
  return out.filter(s => s.melds.length === 4);
}
export interface Yaku { name: string; han: number }
export interface WinInfo { yaku: Yaku[]; han: number; dora: number; points: number; yakuman: boolean }
export interface WinCtx { win: number; tsumo: boolean; riichi: boolean; ippatsu?: boolean; seat: number; dora: number[]; ura?: number[]; haitei?: boolean;
  doubleRiichi?: boolean; /** the seat's first draw with nobody having discarded twice (tenhou / chiihou) */ first?: boolean }
const doraOf = (ind: number) => (ind < 27 ? Math.floor(ind / 9) * 9 + ((ind % 9) + 1) % 9 : ind < 31 ? 27 + ((ind - 27 + 1) % 4) : 31 + ((ind - 31 + 1) % 3));
export const doraTiles = (inds: number[]) => inds.map(doraOf);
const DEALER = [0, 1500, 2900, 5800, 11600, 12000, 18000, 18000, 24000, 24000, 24000, 36000, 36000, 48000];
const CHILD = [0, 1000, 2000, 3900, 7700, 8000, 12000, 12000, 16000, 16000, 16000, 24000, 24000, 32000];
export const handPoints = (han: number, dealer: boolean) => (dealer ? DEALER : CHILD)[Math.min(13, han)]!;

/** The best reading of a complete 14-tile hand, or null when it is not complete or has no yaku. */
export function scoreHand(hand: number[], ctx: WinCtx): WinInfo | null {
  if (shanten(hand) !== -1) return null;
  const c = counts(hand);
  const yakuhai = (t: number) => (t >= 31 ? 1 : 0) + (t === 27 ? 1 : 0) + (t === 27 + ctx.seat ? 1 : 0);
  const common: Yaku[] = [];
  if (ctx.riichi) common.push(ctx.doubleRiichi ? { name: '더블 리치', han: 2 } : { name: '리치', han: 1 });
  if (ctx.ippatsu) common.push({ name: '일발', han: 1 });
  if (ctx.tsumo) common.push({ name: '멘젠쯔모', han: 1 });
  if (ctx.haitei) common.push({ name: ctx.tsumo ? '해저로월' : '하저로어', han: 1 });
  const allIn = (f: (t: number) => boolean) => hand.every(f);
  if (allIn(t => !isYaochu(t))) common.push({ name: '탕야오', han: 1 });
  const suits = new Set(hand.filter(t => t < 27).map(t => Math.floor(t / 9)));
  const honors = hand.some(isHonor);
  const flush: Yaku[] = suits.size === 1 ? [honors ? { name: '혼일색', han: 3 } : { name: '청일색', han: 6 }] : [];
  const dora = hand.filter(t => doraTiles(ctx.dora).includes(t)).length + (ctx.riichi && ctx.ura ? hand.filter(t => doraTiles(ctx.ura!).includes(t)).length : 0);
  const finish = (yaku: Yaku[], yakuman = false): WinInfo | null => {
    if (!yaku.length) return null;
    const han = yaku.reduce((a, y) => a + y.han, 0) + (yakuman ? 0 : dora);
    return { yaku, han, dora: yakuman ? 0 : dora, points: handPoints(yakuman ? 13 : han, ctx.seat === 0), yakuman };
  };
  // Yakuman of the whole hand (any reading)
  const whole: Yaku[] = [];
  if (ctx.first && ctx.tsumo) whole.push({ name: ctx.seat === 0 ? '천화' : '지화', han: 13 });
  if (kokushiShanten(c) === -1) whole.push({ name: '국사무쌍', han: 13 });
  if (allIn(isHonor)) whole.push({ name: '자일색', han: 13 });
  if (allIn(isTerminal)) whole.push({ name: '청노두', han: 13 });
  if (allIn(t => [19, 20, 21, 23, 25, 32].includes(t))) whole.push({ name: '녹일색', han: 13 });
  if (suits.size === 1 && !honors) {
    const b = Math.floor(hand[0]! / 9) * 9;
    if (c[b]! >= 3 && c[b + 8]! >= 3 && [1, 2, 3, 4, 5, 6, 7].every(k => c[b + k]! >= 1)) whole.push({ name: '구련보등', han: 13 });
  }
  if (kokushiShanten(c) === -1) return finish(whole, true);
  let best: WinInfo | null = null;
  const better = (w: WinInfo | null) => { if (w && (!best || (w.yakuman !== best.yakuman ? w.yakuman : w.han > best.han))) best = w; };
  for (const s of decompose(hand)) {
    const tri = s.melds.filter(m => m.kind === 'tri'), seq = s.melds.filter(m => m.kind === 'seq');
    // a ron on a triplet's tile opens that triplet (unless the tile could also finish a sequence or the pair)
    const winOnTri = !ctx.tsumo && tri.some(m => m.t === ctx.win) && !seq.some(m => ctx.win >= m.t && ctx.win <= m.t + 2) && s.pair !== ctx.win;
    const concealed = tri.length - (winOnTri ? 1 : 0);
    const ym: Yaku[] = [...whole];
    if (concealed === 4) ym.push({ name: '스안커', han: 13 });
    if ([31, 32, 33].every(d => tri.some(m => m.t === d))) ym.push({ name: '대삼원', han: 13 });
    const winds = [27, 28, 29, 30].filter(d => tri.some(m => m.t === d)).length;
    if (winds === 4) ym.push({ name: '대사희', han: 13 });
    else if (winds === 3 && s.pair >= 27 && s.pair <= 30) ym.push({ name: '소사희', han: 13 });
    if (ym.length) { better(finish(ym, true)); continue; }
    const y: Yaku[] = [...common, ...flush];
    for (const m of tri) { const n = yakuhai(m.t); if (n) y.push({ name: `역패 ${HONOR_KO[m.t - 27]}`, han: n }); }
    const pairFree = !yakuhai(s.pair);
    const ryanmen = seq.some(m => (ctx.win === m.t && m.t % 9 !== 6) || (ctx.win === m.t + 2 && m.t % 9 !== 0));
    if (seq.length === 4 && pairFree && ryanmen) y.push({ name: '핑후', han: 1 });
    const seqKeys = seq.map(m => m.t).sort((a, b) => a - b);
    const dup = seqKeys.filter((t, i) => seqKeys.indexOf(t) !== i).length;
    if (seqKeys.length === 4 && dup === 2 && seqKeys[0] === seqKeys[1] && seqKeys[2] === seqKeys[3]) y.push({ name: '량페코', han: 3 });
    else if (dup >= 1) y.push({ name: '이페코', han: 1 });
    for (let n = 0; n < 7; n++) if ([0, 9, 18].every(b => seq.some(m => m.t === b + n))) { y.push({ name: '삼색동순', han: 2 }); break; }
    for (const b of [0, 9, 18]) if ([0, 3, 6].every(k => seq.some(m => m.t === b + k))) { y.push({ name: '일기통관', han: 2 }); break; }
    for (let n = 0; n < 9; n++) if ([0, 9, 18].every(b => tri.some(m => m.t === b + n))) { y.push({ name: '삼색동각', han: 2 }); break; }
    const groupYao = (m: Meld) => (m.kind === 'tri' ? isYaochu(m.t) : isTerminal(m.t) || isTerminal(m.t + 2));
    if (seq.length && s.melds.every(groupYao) && isYaochu(s.pair)) y.push(honors ? { name: '찬타', han: 2 } : { name: '준찬타', han: 3 });
    if (tri.length === 4) y.push({ name: '또이또이', han: 2 });
    if (concealed === 3) y.push({ name: '산안커', han: 2 });
    if ([31, 32, 33].filter(d => tri.some(m => m.t === d)).length === 2 && s.pair >= 31) y.push({ name: '소삼원', han: 2 });
    if (allIn(isYaochu)) y.push({ name: '혼노두', han: 2 });
    better(finish(y));
  }
  if (whole.length) better(finish(whole, true)); // e.g. seven pairs of honours, or tenhou on any shape
  if (chiitoiShanten(c) === -1) {
    const y: Yaku[] = [...common, ...flush, { name: '치또이쯔', han: 2 }];
    if (allIn(isYaochu)) y.push({ name: '혼노두', han: 2 });
    better(finish(y));
  }
  return best;
}

// ---- A hand ----
export interface MjState {
  wall: number[]; dora: number[]; ura: number[];
  hands: number[][]; rivers: number[][]; riichi: (number | null)[]; // riichi: index in the river of the riichi tile
  turn: number; drawn: number | null; ippatsu: boolean[];
  /** passed a ron: furiten until that seat's next discard (for good after riichi) */
  passed?: boolean[];
  /** riichi declared with the seat's first discard */
  dbl?: boolean[];
  over?: { winner: number | null; from?: number; tsumo?: boolean; info?: WinInfo; tenpai?: boolean[]; hand?: number[] };
}
const sortTiles = (h: number[]) => h.sort((a, b) => a - b);
export function mjNew(r: () => number = Math.random): MjState {
  const tiles = shuffle(Array.from({ length: 136 }, (_, i) => Math.floor(i / 4)), r);
  const dead = tiles.splice(0, 14);
  const hands = [0, 1, 2, 3].map(() => sortTiles(tiles.splice(0, 13)));
  return { wall: tiles, dora: [dead[4]!], ura: [dead[5]!], hands, rivers: [[], [], [], []], riichi: [null, null, null, null], turn: 0, drawn: null, ippatsu: [false, false, false, false] };
}
/** Draw for the player whose turn it is (false: the wall is empty). */
export function mjDraw(s: MjState): boolean {
  const t = s.wall.shift();
  if (t === undefined) return false;
  s.drawn = t;
  return true;
}
export const fullHand = (s: MjState, seat: number) => (s.drawn !== null && s.turn === seat ? [...s.hands[seat]!, s.drawn] : s.hands[seat]!);
export function canTsumo(s: MjState, seat: number): WinInfo | null {
  if (s.turn !== seat || s.drawn === null) return null;
  const first = !s.rivers[seat]!.length && s.rivers.reduce((a, r) => a + r.length, 0) < 4;
  return scoreHand(fullHand(s, seat), { win: s.drawn, tsumo: true, riichi: s.riichi[seat] !== null, doubleRiichi: !!s.dbl?.[seat], ippatsu: s.ippatsu[seat], seat, dora: s.dora, ura: s.ura, haitei: !s.wall.length, first });
}
/** Furiten: a winning tile is in your own river. */
export const furiten = (s: MjState, seat: number) => !!s.passed?.[seat] || waits(s.hands[seat]!).some(t => s.rivers[seat]!.includes(t));
/** Passing a ron: temporary furiten (riichi furiten when the seat is in riichi). */
export function passRonFuriten(s: MjState, seat: number) { (s.passed ??= [false, false, false, false])[seat] = true; }
export function canRon(s: MjState, seat: number, tile: number): WinInfo | null {
  if (furiten(s, seat)) return null;
  return scoreHand([...s.hands[seat]!, tile], { win: tile, tsumo: false, riichi: s.riichi[seat] !== null, doubleRiichi: !!s.dbl?.[seat], ippatsu: s.ippatsu[seat], seat, dora: s.dora, ura: s.ura, haitei: !s.wall.length });
}
/** A discard passed by a seat waiting on it (no ron, even one with no yaku): temporary furiten, as in riichi rules. */
export function seeDiscard(s: MjState, seat: number, tile: number) {
  if (waits(s.hands[seat]!).includes(tile)) passRonFuriten(s, seat);
}
/** Discard (the drawn tile or one from the hand); with `riichi`, declare. Returns the tile. */
export function mjDiscard(s: MjState, tile: number, riichi = false): number {
  const seat = s.turn;
  const h = s.hands[seat]!;
  if (s.drawn !== null && tile === s.drawn) s.drawn = null;
  else { h.splice(h.indexOf(tile), 1); if (s.drawn !== null) { h.push(s.drawn); s.drawn = null; } sortTiles(h); }
  s.ippatsu[seat] = false;
  if (s.passed?.[seat] && s.riichi[seat] === null) s.passed[seat] = false;
  if (riichi && s.riichi[seat] === null) {
    // the seat's first discard, nobody's turn interrupted (no calls in this game): double riichi
    if (!s.rivers[seat]!.length && s.rivers.reduce((a, r) => a + r.length, 0) < 4) (s.dbl ??= [false, false, false, false])[seat] = true;
    s.riichi[seat] = s.rivers[seat]!.length; s.ippatsu[seat] = true;
  }
  s.rivers[seat]!.push(tile);
  return tile;
}
/** Riichi is allowed when the hand stays tenpai after this discard and the wall has 4 tiles or more. */
export function riichiDiscards(s: MjState, seat: number): number[] {
  if (s.riichi[seat] !== null || s.wall.length < 4) return [];
  const all = fullHand(s, seat);
  return [...new Set(all)].filter(t => { const h = all.slice(); h.splice(h.indexOf(t), 1); return shanten(h) === 0; });
}
/** After someone else's discard: a win breaks ippatsu for nobody, any discard ends the discarder's turn. */
export function nextTurn(s: MjState) { s.turn = (s.turn + 1) % 4; }
export function endDraw(s: MjState) {
  const tenpai = s.hands.map(h => shanten(h) === 0);
  s.over = { winner: null, tenpai };
}
export function endWin(s: MjState, winner: number, info: WinInfo, from?: number) {
  const hand = from === undefined ? fullHand(s, winner) : [...s.hands[winner]!, s.rivers[from]!.at(-1)!];
  s.over = { winner, from, tsumo: from === undefined, info, hand: sortTiles(hand.slice()) };
}

// ---- AI ----
/** The AI's discard: least shanten, then most tiles that help; against a riichi it drops safe tiles when far behind. */
export function aiDiscard(s: MjState, seat: number, r: () => number = Math.random): { tile: number; riichi: boolean } {
  const all = fullHand(s, seat);
  if (s.riichi[seat] !== null) return { tile: s.drawn!, riichi: false };
  const seen = s.rivers.flat();
  const opts = [...new Set(all)].map(t => {
    const h = all.slice(); h.splice(h.indexOf(t), 1);
    return { t, sh: shanten(h), uk: ukeire(h, seen), h };
  });
  const minSh = Math.min(...opts.map(o => o.sh));
  const threat = s.riichi.some((x, i) => x !== null && i !== seat);
  let pool = opts.filter(o => o.sh === minSh);
  if (threat && minSh >= 2) {
    const safe = opts.filter(o => s.riichi.some((x, i) => x !== null && i !== seat && s.rivers[i]!.includes(o.t)));
    if (safe.length) pool = safe;
  }
  const best = Math.max(...pool.map(o => o.uk));
  const pick = pool.filter(o => o.uk === best);
  const o = pick[Math.floor(r() * pick.length)]!;
  return { tile: o.t, riichi: o.sh === 0 && s.wall.length >= 4 };
}
/** TP for a finished hand (the stake is already paid): a win returns it plus the points / 40; tenpai at a draw returns it. */
/** What a win pays: the stake back plus the points / 40. */
export const mjWinTp = (points: number) => MJ_STAKE + Math.round(points / 40);
export function mjTp(s: MjState): number {
  const o = s.over;
  if (!o) return 0;
  if (o.winner === 0 && o.info) return mjWinTp(o.info.points);
  if (o.winner === null && o.tenpai?.[0]) return MJ_STAKE;
  return 0;
}
