// 포켓몬 레이스: eight Pokemon run 100 m, bets are tickets (마권, owner's call 2026-12): 100 TP each, up to 1,000 a race
// (100,000 TP), seven kinds as at a Korean race track. Each runner has a strength from its Speed and today's form; the
// finishing order is drawn from the strengths one place after another (each place: strength / the strengths left), so every
// bet's chance is known exactly and its odds = RACE_BACK / chance (at most MAX_ODDS). The run shown is made to fit the order.
import { ORIGINAL_SPECIES as ALL_SPECIES, species } from '../dex';
import { shuffle } from './common';

export const TICKET_TP = 100, MAX_TICKETS = 1000;
export const RUNNERS = 8, RACE_LEN = 100;
/** What comes back on average on any bet (below MAX_ODDS). */
export const RACE_BACK = 0.88, MAX_ODDS = 1000;
/** form: -1 (poor) to 1 (best) */
export interface Runner { id: string; form: number; w: number }

export type BetKind = 'win' | 'place' | 'wide' | 'quinella' | 'exacta' | 'trio' | 'trifecta';
/** n = runners to name; ordered = in the order they finish. */
export const BETS: Record<BetKind, { name: string; n: 1 | 2 | 3; ordered?: boolean; rule: string }> = {
  win: { name: '단승식', n: 1, rule: '1등을 맞힌다' },
  place: { name: '연승식', n: 1, rule: '고른 포켓몬이 3등 안에 든다' },
  wide: { name: '복연승식', n: 2, rule: '고른 둘이 모두 3등 안에 든다' },
  quinella: { name: '복승식', n: 2, rule: '1·2등을 순서 없이 맞힌다' },
  exacta: { name: '쌍승식', n: 2, ordered: true, rule: '1·2등을 순서대로 맞힌다' },
  trio: { name: '3복승식', n: 3, rule: '1·2·3등을 순서 없이 맞힌다' },
  trifecta: { name: '3쌍승식', n: 3, ordered: true, rule: '1·2·3등을 순서대로 맞힌다' },
};
export const BET_KINDS = Object.keys(BETS) as BetKind[];
export interface Ticket { kind: BetKind; picks: number[]; n: number }

/** Does a bet win with these first three (runner indexes, first place first)? */
export function hits(kind: BetKind, picks: readonly number[], top: readonly number[]): boolean {
  switch (kind) {
    case 'win': return top[0] === picks[0];
    case 'place': return top.slice(0, 3).includes(picks[0]!);
    case 'wide': return picks.every(p => top.slice(0, 3).includes(p));
    case 'quinella': return picks.every(p => top.slice(0, 2).includes(p));
    case 'trio': return picks.every(p => top.slice(0, 3).includes(p));
    default: return picks.every((p, i) => top[i] === p); // exacta, trifecta
  }
}
/** The chance of a bet: all 336 orders of the first three, added up. */
export function chanceOf(rs: readonly Runner[], kind: BetKind, picks: readonly number[]): number {
  const W = rs.reduce((a, r) => a + r.w, 0);
  let p = 0;
  for (let i = 0; i < rs.length; i++) for (let j = 0; j < rs.length; j++) for (let k = 0; k < rs.length; k++) {
    if (i === j || j === k || i === k || !hits(kind, picks, [i, j, k])) continue;
    const a = rs[i]!.w, b = rs[j]!.w;
    p += (a / W) * (b / (W - a)) * (rs[k]!.w / (W - a - b));
  }
  return p;
}
/** Cut to hundredths below 10, tenths below 100, whole numbers above. */
export function oddsOf(rs: readonly Runner[], kind: BetKind, picks: readonly number[]): number {
  const x = RACE_BACK / chanceOf(rs, kind, picks), u = x < 10 ? 100 : x < 100 ? 10 : 1;
  return Math.min(MAX_ODDS, Math.max(1.01, Math.floor(x * u) / u));
}
export const oddsText = (x: number) => (x < 10 ? x.toFixed(2) : x < 100 ? x.toFixed(1) : x.toLocaleString());

/** The same bet, however it was picked: unordered picks sorted. */
export const pickKey = (kind: BetKind, picks: readonly number[]) => `${kind}:${(BETS[kind].ordered ? picks.slice() : picks.slice().sort((a, b) => a - b)).join('-')}`;
export const ticketCount = (ts: readonly Ticket[]) => ts.reduce((a, t) => a + t.n, 0);
export const ticketCost = (ts: readonly Ticket[]) => ticketCount(ts) * TICKET_TP;
/** Buy n tickets (added to the same bet's; never above MAX_TICKETS in all). */
export function addTicket(ts: readonly Ticket[], kind: BetKind, picks: readonly number[], n: number): Ticket[] {
  const room = Math.min(Math.floor(n), MAX_TICKETS - ticketCount(ts));
  if (room <= 0 || picks.length !== BETS[kind].n || new Set(picks).size !== picks.length) return ts.slice();
  const key = pickKey(kind, picks), at = ts.findIndex(t => pickKey(t.kind, t.picks) === key);
  return at >= 0 ? ts.map((t, i) => (i === at ? { ...t, n: t.n + room } : t)) : [...ts, { kind, picks: picks.slice(), n: room }];
}
export const ticketPay = (rs: readonly Runner[], t: Ticket, top: readonly number[]) => (hits(t.kind, t.picks, top) ? Math.round(t.n * TICKET_TP * oddsOf(rs, t.kind, t.picks)) : 0);
export const racePay = (rs: readonly Runner[], ts: readonly Ticket[], top: readonly number[]) => ts.reduce((a, t) => a + ticketPay(rs, t, top), 0);

// ---- the field and the run ----
const POOL = () => ALL_SPECIES.filter(id => { const s = species(id); return !s.nfe && s.baseStats.spe >= 60 && s.baseStats.spe <= 130 && !s.tags.length; });
const strength = (id: string, form: number) => Math.exp((species(id).baseStats.spe - 95) / 42 + form * 0.35);
export function makeRace(r: () => number = Math.random): Runner[] {
  return shuffle(POOL(), r).slice(0, RUNNERS).map(id => { const form = Math.round((r() * 2 - 1) * 100) / 100; return { id, form, w: strength(id, form) }; });
}
/** The finishing order: each place drawn from the ones left, by strength. */
export function drawOrder(rs: readonly Runner[], r: () => number = Math.random): number[] {
  const left = rs.map((_, i) => i), out: number[] = [];
  while (left.length) {
    let x = r() * left.reduce((a, i) => a + rs[i]!.w, 0), k = 0;
    while (k < left.length - 1 && (x -= rs[left[k]!]!.w) >= 0) k++;
    out.push(left.splice(k, 1)[0]!);
  }
  return out;
}
/** A run that ends in this order: positions (0-RACE_LEN) tick by tick until all are in; everyone surges and flags on the way. */
export function runRace(order: readonly number[], r: () => number = Math.random): number[][] {
  let at = 92 + r() * 14;
  const end: number[] = [];
  for (const i of order) { end[i] = at; at += 0.6 + r() * r() * 7; }
  const wave = order.map(() => [(r() - 0.5) * 0.16, (r() - 0.5) * 0.09, (r() - 0.5) * 0.05]);
  const ticks: number[][] = [];
  for (let t = 0; t <= Math.ceil(Math.max(...end)); t++) {
    ticks.push(end.map((e, i) => { const u = Math.min(1, t / e); return RACE_LEN * (u + wave[i]!.reduce((a, w, k) => a + w * Math.sin((k + 1) * Math.PI * u), 0)); }));
  }
  return ticks;
}
/** Form as words (the paddock tip). */
export const formWord = (f: number) => (f >= 0.5 ? '최상' : f >= 0 ? '좋음' : f >= -0.5 ? '보통' : '나쁨');
