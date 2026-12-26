// 포켓몬 레이스: the betting (owner's call, 2026-12: tickets of 100 TP, up to 1,000 a race, seven kinds, odds as at a real
// track). Pari-mutuel: everybody's money on a kind of ticket goes into one pool, the track keeps its cut (단승 / 연승 20%, the
// rest 27%, as in Korea) and the winners share what is left. So odds are never set by hand and need no upper limit: nobody can
// win more than the pool holds, and a big bet lowers its own odds. The crowd bets by its own estimate of the race (quick runs
// of raceSim.ts, a little noise, long shots a little overbet, abilities a little underrated), never by the real result.
import { Rng } from '../rng';
import { KINDS, type Card } from './raceTrack';
import { estimate, makeField, runRace, type Run, type Runner } from './raceSim';

export const TICKET_TP = 100, MAX_TICKETS = 1000;
export type BetKind = 'win' | 'place' | 'wide' | 'quinella' | 'exacta' | 'trio' | 'trifecta';
/** n = runners to name; ordered = in the order they finish; back = the part of the pool paid out; share = of the race's money. */
export const BETS: Record<BetKind, { name: string; n: 1 | 2 | 3; ordered?: boolean; back: number; share: number; rule: string }> = {
  win: { name: '단승식', n: 1, back: 0.8, share: 0.17, rule: '1등을 맞힌다' },
  place: { name: '연승식', n: 1, back: 0.8, share: 0.13, rule: '고른 포켓몬이 3등 안에 든다' },
  wide: { name: '복연승식', n: 2, back: 0.73, share: 0.12, rule: '고른 둘이 모두 3등 안에 든다' },
  quinella: { name: '복승식', n: 2, back: 0.73, share: 0.18, rule: '1·2등을 순서 없이 맞힌다' },
  exacta: { name: '쌍승식', n: 2, ordered: true, back: 0.73, share: 0.12, rule: '1·2등을 순서대로 맞힌다' },
  trio: { name: '3복승식', n: 3, back: 0.73, share: 0.13, rule: '1·2·3등을 순서 없이 맞힌다' },
  trifecta: { name: '3쌍승식', n: 3, ordered: true, back: 0.73, share: 0.15, rule: '1·2·3등을 순서대로 맞힌다' },
};
export const BET_KINDS = Object.keys(BETS) as BetKind[];
export interface Ticket { kind: BetKind; picks: number[]; n: number }
/** Few runners (7 or less): 연승식 pays for the first two only. */
export const placesOf = (n: number) => (n <= 7 ? 2 : 3);
export const betRule = (k: BetKind, n: number) => (k === 'place' && placesOf(n) === 2 ? '고른 포켓몬이 2등 안에 든다' : BETS[k].rule);

/** Does a bet win with this finishing order (runner indexes, first place first)? */
export function hits(kind: BetKind, picks: readonly number[], order: readonly number[], field = order.length): boolean {
  switch (kind) {
    case 'win': return order[0] === picks[0];
    case 'place': return order.slice(0, placesOf(field)).includes(picks[0]!);
    case 'quinella': return picks.every(p => order.slice(0, 2).includes(p));
    case 'wide': case 'trio': return picks.every(p => order.slice(0, 3).includes(p));
    default: return picks.every((p, i) => order[i] === p); // exacta, trifecta
  }
}

// ---- the crowd ----
export interface Race { card: Card; field: Runner[]; /** the crowd's opinion of who wins (adds up to 1) */ crowd: number[]; second: number[]; third: number[]; /** its opinion of who is paid at 연승식 (adds up to 1) */ inPlace: number[]; /** what the crowd put on this race, TP */ money: number; /** the paper's marks: ◎ ○ ▲ △ △ by runner */ marks: string[] }
const normal = (r: Rng) => (r.next() + r.next() + r.next() + r.next() - 2) * 1.73;
const norm = (a: number[]) => { const s = a.reduce((x, y) => x + y, 0); return a.map(x => x / s); };
export const CROWD_RUNS = 320, CROWD_SEES = 0.85;
export function makeRace(card: Card): Race {
  const r = new Rng(card.seed ^ 0x5bd1e995), field = makeField(card), n = field.length;
  const e = estimate(card, field, CROWD_RUNS, r.int(1, 1e9), CROWD_SEES);
  // a strength per runner from its firsts, seconds and thirds together (steadier than the wins alone)
  const base = e.map(x => x[0]! * 0.6 + x[1]! * 0.28 + x[2]! * 0.12 + 0.35 / CROWD_RUNS);
  const win = norm(e.map((x, i) => x[0]! * 0.75 + base[i]! * 0.25));
  const crowd = norm(win.map(p => p ** 0.94 * Math.exp(0.1 * normal(r))));
  const second = norm(crowd.map(p => p ** 0.84)), third = norm(crowd.map(p => p ** 0.7));
  const pl = placesOf(n), inPlace = norm(e.map(x => ((x[0]! + x[1]! + (pl === 3 ? x[2]! : 0)) * 0.97 + 0.012) ** 0.97 * Math.exp(0.06 * normal(r))));
  const paper = win.map(p => p * Math.exp(0.22 * normal(r))), rank = field.map((_, i) => i).sort((a, b) => paper[b]! - paper[a]!);
  const marks = field.map(() => ''); ['◎', '○', '▲', '△', '△'].forEach((m, k) => { if (k < n - 1) marks[rank[k]!] = m; });
  return { card, field, crowd, second, third, inPlace, money: Math.round((KINDS[card.kind].pool * (0.8 + r.next() * 0.5)) / 1000) * 1000, marks };
}
/** The crowd's chance for a finish i-j-k (the later places are more open than the first). */
function top3(q: Race, i: number, j: number, k: number): number {
  return q.crowd[i]! * (q.second[j]! / (1 - q.second[i]!)) * (q.third[k]! / (1 - q.third[i]! - q.third[j]!));
}
const PERMS: Record<number, number[][]> = { 1: [[0]], 2: [[0, 1], [1, 0]], 3: [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]] };
/** The part of a pool the crowd puts on a bet. */
export function crowdShare(q: Race, kind: BetKind, picks: readonly number[]): number {
  const others = (not: readonly number[]) => q.field.map((_, i) => i).filter(i => !not.includes(i));
  const a = picks[0]!, b = picks[1]!, c = picks[2]!;
  const two = (i: number, j: number) => q.crowd[i]! * (q.second[j]! / (1 - q.second[i]!));
  switch (kind) {
    case 'win': return q.crowd[a]!;
    case 'exacta': return two(a, b);
    case 'quinella': return two(a, b) + two(b, a);
    case 'trifecta': return top3(q, a, b, c);
    case 'trio': return PERMS[3]!.reduce((s, p) => s + top3(q, picks[p[0]!]!, picks[p[1]!]!, picks[p[2]!]!), 0);
    case 'place': return q.inPlace[a]!;
    default: { // wide: both in the first three (three winning pairs)
      let p = 0;
      for (const k of others([a, b])) for (const [i, j, l] of [[a, b, k], [b, a, k], [a, k, b], [b, k, a], [k, a, b], [k, b, a]] as const) p += top3(q, i, j, l);
      return p / 3;
    }
  }
}
/** Winning bets that share a pool. */
const sharers = (q: Race, k: BetKind) => (k === 'place' ? placesOf(q.field.length) : k === 'wide' ? 3 : 1);
export const poolOf = (q: Race, k: BetKind) => Math.round((q.money * BETS[k].share) / TICKET_TP);

export const pickKey = (kind: BetKind, picks: readonly number[]) => `${kind}:${(BETS[kind].ordered ? picks.slice() : picks.slice().sort((a, b) => a - b)).join('-')}`;
export const ticketCount = (ts: readonly Ticket[]) => ts.reduce((a, t) => a + t.n, 0);
export const ticketCost = (ts: readonly Ticket[]) => ticketCount(ts) * TICKET_TP;
/** The odds of a bet with these tickets of yours in the pools too: cut to a tenth, never below 1.0. */
export function oddsOf(q: Race, kind: BetKind, picks: readonly number[], mine: readonly Ticket[] = []): number {
  const key = pickKey(kind, picks), own = mine.filter(t => t.kind === kind), pool = poolOf(q, kind);
  const on = Math.floor(pool * crowdShare(q, kind, picks)) + ticketCount(own.filter(t => pickKey(kind, t.picks) === key));
  const net = (BETS[kind].back * (pool + ticketCount(own))) / sharers(q, kind);
  return Math.max(1, Math.floor((net / Math.max(1, on)) * 10 + 1e-9) / 10);
}
export const oddsText = (x: number) => x.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Buy n tickets (added to the same bet's; never above MAX_TICKETS in all). */
export function addTicket(ts: readonly Ticket[], kind: BetKind, picks: readonly number[], n: number): Ticket[] {
  const room = Math.min(Math.floor(n), MAX_TICKETS - ticketCount(ts));
  if (room <= 0 || picks.length !== BETS[kind].n || new Set(picks).size !== picks.length) return ts.slice();
  const key = pickKey(kind, picks), at = ts.findIndex(t => pickKey(t.kind, t.picks) === key);
  return at >= 0 ? ts.map((t, i) => (i === at ? { ...t, n: t.n + room } : t)) : [...ts, { kind, picks: picks.slice(), n: room }];
}
export const ticketPay = (q: Race, ts: readonly Ticket[], t: Ticket, order: readonly number[]) => (hits(t.kind, t.picks, order) ? Math.round(t.n * TICKET_TP * oddsOf(q, t.kind, t.picks, ts)) : 0);
/** What the tickets `own` pay with all of `ts` in the pools (alone: they are the same). */
export const racePay = (q: Race, ts: readonly Ticket[], order: readonly number[], own = ts) => own.reduce((a, t) => a + ticketPay(q, ts, t, order), 0);
/** The dividends board after a race: every winning bet of every kind with its final odds. */
export function dividends(q: Race, ts: readonly Ticket[], order: readonly number[]): { kind: BetKind; picks: number[]; odds: number }[] {
  const [a, b, c] = order as [number, number, number];
  const win: [BetKind, number[]][] = [['win', [a]], ...order.slice(0, placesOf(order.length)).map(i => ['place', [i]] as [BetKind, number[]]), ['quinella', [a, b]], ['exacta', [a, b]], ['wide', [a, b]], ['wide', [a, c]], ['wide', [b, c]], ['trio', [a, b, c]], ['trifecta', [a, b, c]]];
  return win.map(([kind, picks]) => ({ kind, picks, odds: oddsOf(q, kind, picks, ts) }));
}
export const startRace = (q: Race, seed: number): Required<Run> => runRace(q.card, q.field, seed);
/** How far behind, in words (a length = 2.4 m at racing speed). */
export function margin(sec: number): string {
  const l = (sec * 16.2) / 2.4;
  return l < 0.06 ? '코차' : l < 0.18 ? '머리차' : l < 0.35 ? '목차' : l < 0.65 ? '반 마신' : l < 10.5 ? `${Math.max(1, Math.round(l))}마신` : '대차';
}
export const timeText = (s: number) => `${Math.floor(s / 60)}분 ${(s % 60).toFixed(1).padStart(4, '0')}초`;
