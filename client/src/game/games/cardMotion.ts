// How cards and chips move on the 3D card tables (블랙잭 / 텍사스 홀덤, alone and with friends). Pure: the rules say what lies on the table (`TState`), a `Board` works out the ways from what lay there before: dealt out of
// the shoe one after another, turned over, chips pushed in and out. Nothing is decided here, and a card nobody may see yet has no face at all.
import type { PCard } from './cards';

export type P2 = [number, number];
/** One card where it is to lie. The list's order = the order they are dealt / turned in. `gap`: how long the next one waits for it. */
export interface TCard { id: string; c?: PCard; up: boolean; x: number; y: number; k?: number; turn?: number; dim?: boolean; gap?: number; /** its place in its hand (later ones lie on top) */ o?: number }
/** Chips worth `n`; `from` = whose side they come from. */
export interface TPile { id: string; n: number; x: number; y: number; from: P2; k?: number }
export interface TState {
  round: number; cards: TCard[]; piles: TPile[];
  /** where a pile goes when it is taken away (else back where it came from; null = it is only gone, its chips move as another's) */ gone?: Record<string, P2 | null>;
  /** the chips move before the cards (a betting round is over) */ chipsFirst?: boolean;
  /** the dealer button */ button?: P2;
  /** the hand whose turn it is: middle and half sizes */ on?: [number, number, number, number];
}
export const CARD_W = 0.42, CARD_H = 0.6, THICK = 0.007;
export const SHOE: P2 = [1.66, 0.4], TRAY_AT: P2 = [-1.75, 0.95];
const FLY = 0.34, GAP = 0.14, TURN = 0.36, PUSH = 0.38;

export interface Pose { x: number; y: number; z: number; turn: number; /** 0 = face down, 1 = face up */ up: number; k: number; dim: number }
interface Seg { t0: number; t1: number; a: Pose; b: Pose; arc: number }
interface Card { c?: PCard; segs: Seg[]; out: boolean; /** not seen before this moment */ born: number }
interface Pile { n: number; x: number; y: number; k: number; from: P2; /** amounts still to come: at `t` it is `n` */ next: { t: number; n: number }[] }
export interface Mover { n: number; a: P2; b: P2; t0: number; t1: number; k: number }
const ease = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const near = (a: Pose, b: Pose) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.turn - b.turn) + Math.abs(a.k - b.k) + Math.abs(a.dim - b.dim) < 1e-4;

export class Board {
  cards = new Map<string, Card>(); piles = new Map<string, Pile>(); movers: Mover[] = [];
  round = -1; button: { a: P2; b: P2; t0: number; t1: number } | null = null;
  /** when everything lies still */ end = 0;
  /** when each card of the last change lands (for the sound) */ lands: number[] = [];

  /** What is to lie there now. Returns when it does (seconds, on `now`'s clock). `still` = at once. */
  set(s: TState, now: number, still = false): number {
    let clock = now; this.lands = [];
    for (const [id, c] of this.cards) if (c.out && c.segs[c.segs.length - 1]!.t1 < now) this.cards.delete(id);
    this.movers = this.movers.filter(m => m.t1 > now);
    if (still) { this.cards.clear(); this.piles.clear(); this.movers = []; }
    const keep = new Set(s.cards.map(c => c.id)), left = [...this.cards].filter(([id, c]) => !keep.has(id) && !c.out);
    // the last hand's cards go to the tray together
    left.forEach(([, c], i) => { const a = this.last(c); this.add(c, { t0: Math.max(now + i * 0.02, c.segs[c.segs.length - 1]!.t1), t1: 0, a, b: { ...a, x: TRAY_AT[0], y: TRAY_AT[1], up: 0, z: 0.03 + i * THICK, dim: 0 }, arc: 0.12 }, 0.3); c.out = true; });
    if (left.length && s.round !== this.round) clock = now + 0.3;
    if (s.chipsFirst) clock = Math.max(clock, this.chips(s, now));
    else for (const p of s.piles) if (!this.piles.has(p.id)) clock = Math.max(clock, this.push(p, now) - 0.2);
    s.cards.forEach(q => {
      const to: Pose = { x: q.x, y: q.y, z: 0.006 + (q.o ?? 0) * THICK * 1.15, turn: q.turn ?? 0, up: q.up ? 1 : 0, k: q.k ?? 1, dim: q.dim ? 1 : 0 }, had = this.cards.get(q.id);
      if (still) { this.cards.set(q.id, { ...(q.c ? { c: q.c } : {}), segs: [{ t0: now, t1: now, a: to, b: to, arc: 0 }], out: false, born: now }); return; }
      if (!had || had.out) {
        const c: Card = { ...(q.c ? { c: q.c } : {}), segs: [], out: false, born: clock }; this.cards.set(q.id, c);
        this.add(c, { t0: clock, t1: 0, a: { x: SHOE[0], y: SHOE[1], z: 0.1, turn: -1.3, up: 0, k: to.k, dim: 0 }, b: to, arc: 0.16 }, FLY); this.lands.push(clock + FLY * 0.8); clock += q.gap ?? GAP; return;
      }
      if (q.c) had.c = q.c;
      const a = this.last(had), t = had.segs[had.segs.length - 1]!.t1;
      if (a.up !== to.up) { this.add(had, { t0: Math.max(clock, t), t1: 0, a, b: to, arc: 0.1 }, TURN); clock = Math.max(clock, t) + (q.gap ?? TURN + 0.1); this.lands.push(clock); }
      else if (!near(a, to) || Math.abs(a.z - to.z) > 1e-4) this.add(had, { t0: Math.max(now, t), t1: 0, a, b: to, arc: 0 }, 0.22);
    });
    const down = Math.max(clock, ...[...this.cards.values()].filter(c => !c.out).map(c => c.segs[c.segs.length - 1]!.t1));
    if (!s.chipsFirst) this.chips(s, still ? now : left.length && s.round !== this.round ? now : down);
    if (still) this.movers = [];
    if (still) for (const p of this.piles.values()) { const n = p.next[p.next.length - 1]; if (n) p.n = n.n; p.next = []; }
    const b = s.button, o = this.button; if (!b) this.button = null; else if (!o || o.b[0] !== b[0] || o.b[1] !== b[1]) this.button = { a: o?.b ?? b, b, t0: now, t1: still || !o ? now : now + 0.4 };
    this.round = s.round;
    this.end = still ? now : Math.max(now, down, ...this.movers.map(m => m.t1), this.button?.t1 ?? 0);
    return this.end;
  }
  private last(c: Card): Pose { return c.segs[c.segs.length - 1]!.b; }
  private add(c: Card, s: Seg, dur: number) { s.t1 = s.t0 + dur; if (c.segs.length > 6) c.segs.splice(0, c.segs.length - 6); c.segs.push(s); }
  private push(p: TPile, t: number) { this.piles.set(p.id, { n: 0, x: p.x, y: p.y, k: p.k ?? 1, from: p.from, next: [{ t: t + PUSH, n: p.n }] }); this.movers.push({ n: p.n, a: p.from, b: [p.x, p.y], t0: t, t1: t + PUSH, k: p.k ?? 1 }); return t + PUSH; }
  /** piles that grow get chips pushed to them, ones that are gone slide away */
  private chips(s: TState, t: number) {
    let end = t; const want = new Map(s.piles.map(p => [p.id, p]));
    for (const [id, p] of [...this.piles]) { if (want.has(id)) continue; const n = p.next[p.next.length - 1]?.n ?? p.n, at = Math.max(t, p.next[p.next.length - 1]?.t ?? t); this.piles.delete(id); const to = s.gone?.[id]; if (n && to !== null) { this.movers.push({ n, a: [p.x, p.y], b: to ?? p.from, t0: at, t1: at + PUSH, k: p.k }); end = Math.max(end, at + PUSH); } }
    for (const p of s.piles) {
      const o = this.piles.get(p.id); if (!o) { end = Math.max(end, this.push(p, t)); continue; }
      o.x = p.x; o.y = p.y; o.from = p.from; const n = o.next[o.next.length - 1]?.n ?? o.n; if (n === p.n) continue;
      const at = Math.max(t, o.next[o.next.length - 1]?.t ?? t), dt = p.n > n ? PUSH : 0; if (dt) this.movers.push({ n: p.n - n, a: p.from, b: [p.x, p.y], t0: at, t1: at + dt, k: o.k });
      o.next.push({ t: at + dt, n: p.n }); end = Math.max(end, at + dt);
    }
    return end;
  }
  /** Where a card is at `t`; null = still in the shoe, or away. */
  pose(id: string, t: number): Pose | null {
    const c = this.cards.get(id); if (!c || t < c.born) return null; let s: Seg | undefined; for (const q of c.segs) if (t >= q.t0) s = q; if (!s) return c.segs[0]!.a;
    if (c.out && s === c.segs[c.segs.length - 1] && t >= s.t1) return null;
    const u = s.t1 > s.t0 ? (t - s.t0) / (s.t1 - s.t0) : 1; if (u >= 1) return s.b; const e = ease(u), f = ease(s.a.x === s.b.x && s.a.y === s.b.y ? u : (u - 0.3) / 0.65), up = mix(s.a.up, s.b.up, f);
    return { x: mix(s.a.x, s.b.x, e), y: mix(s.a.y, s.b.y, e), z: mix(s.a.z, s.b.z, e) + Math.sin(Math.PI * Math.min(1, u)) * s.arc + Math.sin(Math.PI * up) * CARD_W * 0.5 * s.b.k, turn: mix(s.a.turn, s.b.turn, e), up, k: s.b.k, dim: mix(s.a.dim, s.b.dim, e) };
  }
  pileAt(id: string, t: number) { const p = this.piles.get(id)!; let n = p.n; for (const q of p.next) if (t >= q.t) n = q.n; return { n, x: p.x, y: p.y, k: p.k }; }
  static along(m: Mover, t: number): P2 | null { if (t < m.t0 || t >= m.t1) return null; const e = ease((t - m.t0) / (m.t1 - m.t0)); return [mix(m.a[0], m.b[0], e), mix(m.a[1], m.b[1], e)]; }
}

// ---- what lies where ----
/** `n` cards side by side round `x`, the later ones over the earlier: their middles. A long hand is laid closer. */
const row = (n: number, x: number, step: number, wide: number) => { const s = n > 1 ? Math.min(step, wide / (n - 1)) : 0; return Array.from({ length: n }, (_, i) => x + (i - (n - 1) / 2) * s); };
export interface BjSeatView { id: string; hands: { cards: PCard[]; bet: number; back?: number }[]; cur?: number }
export const BJ_DEALER: P2 = [0, 0.66];
/** Where the hands of a blackjack table lie: one seat (its two hands wide apart) or up to four. */
export function bjSpots(seats: number, hands: number, seat: number, hand: number): { x: number; y: number; k: number; wide: number } {
  if (seats === 1) return { x: hands > 1 ? (hand ? 0.72 : -0.72) : 0, y: -0.58, k: 1, wide: hands > 1 ? 0.72 : 1.3 };
  const w = Math.min(1.05, 3.3 / seats), x = (seat - (seats - 1) / 2) * w; return { x: hands > 1 ? x + (hand ? 0.21 : -0.21) * (w / 0.9) : x, y: -0.56 + Math.abs(x) * 0.12, k: hands > 1 ? 0.62 : 0.8, wide: hands > 1 ? 0.15 : seats > 3 ? 0.36 : 0.42 };
}
/** The blackjack table. `hole` = the dealer's second card lies face down (its face is not given). `over` = settled: `back` of each hand is what it got. */
export function bjState(round: number, seats: BjSeatView[], dealer: PCard[], hole: boolean, over: boolean, turn = -1): TState {
  const first: TCard[][] = [[], []], more: TCard[] = [], piles: TPile[] = [], gone: Record<string, P2 | null> = {}; let on: TState['on'];
  seats.forEach((s, si) => s.hands.forEach((h, hi) => {
    const p = bjSpots(seats.length, s.hands.length, si, hi), xs = row(h.cards.length, p.x, 0.27 * p.k, p.wide), split = s.hands.length > 1;
    h.cards.forEach((c, i) => { const own = split ? (i === 0 ? hi : -1) : i < 2 ? i : -1, q: TCard = { id: `${round}:${s.id}:${own >= 0 ? 'p' + own : `h${hi}:${i}`}`, c, up: true, x: xs[i]!, y: p.y, k: p.k, o: i }; if (own >= 0 && !split) first[own]!.push(q); else if (own === 0) first[0]!.push(q); else if (own === 1) first[1]!.push(q); else more.push(q); });
    const id = `${round}:${s.id}:b${hi}`, me: P2 = [p.x, -1.35], at: P2 = [p.x + 0.02, p.y + 0.46 * (0.4 + 0.6 * p.k) + 0.06], won = h.back ?? 0;
    if (!over || won >= h.bet) piles.push({ id, n: h.bet, x: at[0], y: at[1], from: me, k: p.k }); else gone[id] = [0, 1.3];
    if (over && won > h.bet) piles.push({ id: id + 'w', n: won - h.bet, x: at[0] + 0.3 * p.k, y: at[1], from: [0, 1.3], k: p.k });
    if (!over && si === turn && (s.cur ?? 0) === hi) on = [p.x, p.y, (xs[xs.length - 1]! - xs[0]!) / 2 + CARD_W * p.k / 2 + 0.05, CARD_H * p.k / 2 + 0.05];
  }));
  const dn = Math.max(dealer.length, hole ? 2 : 0), dx = row(dn, BJ_DEALER[0], dn > 2 ? 0.3 : 0.48, 1.7), d: TCard[] = dx.map((x, i) => ({ id: `${round}:d${i}`, ...(hole && i === 1 ? {} : { c: dealer[i]! }), up: !(hole && i === 1), x, y: BJ_DEALER[1], o: i, ...(i > 1 || !hole && i === 1 ? { gap: 0.62 } : {}) }));
  return { round, cards: [...first[0]!, ...d.slice(0, 1), ...first[1]!, ...more, ...d.slice(1)], piles, gone, ...(on ? { on } : {}) };
}
export const POT: P2 = [-1.36, 0.06];
export interface HeSeatView { id: string; hole?: PCard[]; inHand: boolean; folded?: boolean; stack: number; bet: number; won?: number }
/** The seats round a hold'em table: `me` (or the first) at the near side, the others along the far side from the left. */
export function heSpots(n: number, i: number): { x: number; y: number; k: number; side: 1 | -1 } { if (i === 0) return { x: 0, y: -0.78, k: 1, side: -1 }; const m = n - 1, x = m === 1 ? 0 : (i - 1 - (m - 1) / 2) * (m === 2 ? 1.4 : 1.04) - 0.14 /* a little to the left: the shoe stands at the right */; return { x, y: 0.86, k: m > 1 ? 0.78 : 0.86, side: 1 }; }
export function heState(round: number, seats: HeSeatView[], board: PCard[], pot: number, over: boolean, button: string | undefined, act: string | undefined, places = seats.length): TState {
  const holes: TCard[][] = [[], []], piles: TPile[] = [], gone: Record<string, P2 | null> = {}; let on: TState['on'], b: P2 | undefined;
  seats.forEach((s, i) => {
    const p = heSpots(places, i), w = 0.4 * p.k, edge: P2 = [p.x, p.side * 1.4];
    if (s.inHand) for (let j = 0; j < 2; j++) holes[j]!.push({ id: `${round}:${s.id}:${j}`, ...(s.hole?.[j] ? { c: s.hole[j]! } : {}), up: !!s.hole?.[j], x: p.x + (j ? w / 2 : -w / 2), y: p.y, k: p.k, turn: j ? -0.05 : 0.05, dim: !!s.folded, o: j, ...(s.hole && over && i ? { gap: 0.2 } : {}) });
    if (s.stack > 0) piles.push({ id: `stack:${s.id}`, n: s.stack, x: p.x + (i ? w + 0.24 : 0.8), y: p.y - p.side * 0.02, from: over && (s.won ?? 0) > 0 ? POT : edge, k: 0.85 });
    const bid = `${round}:bet:${s.id}`; if (s.bet > 0) piles.push({ id: bid, n: s.bet, x: p.x, y: p.side > 0 ? 0.47 : -0.31, from: [p.x + 0.5, p.y], k: 0.7 }); else gone[bid] = POT;
    if (button === s.id) b = [p.x - w - 0.2, p.y + (p.side > 0 ? -0.14 : 0.16)];
    if (!over && act === s.id) on = [p.x, p.y, w + 0.06, CARD_H * p.k / 2 + 0.06];
  });
  if (pot > 0) piles.push({ id: `${round}:pot`, n: pot, x: POT[0], y: POT[1], from: [0, -0.4], k: 0.85 });
  else gone[`${round}:pot`] = null; // it goes to whoever won, as their stack's new chips
  return { round, cards: [...holes[0]!, ...holes[1]!, ...board.map((c, i): TCard => ({ id: `${round}:c${i}`, c, up: true, x: (i - 2) * 0.4, y: 0.06, k: 0.88, ...(i > 2 ? { gap: 0.4 } : {}) }))], piles, gone, chipsFirst: !over, ...(b ? { button: b } : {}), ...(on ? { on } : {}) };
}
