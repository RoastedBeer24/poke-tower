// 함께 보는 레이스 (owner's pick 20, 2026-12): the shared race day of a room (ui/multi/raceRoom.ts). The host picks one of three
// races, everybody has a minute to fill their own slip, all slips go into the SAME pools (race.ts: a pile on one runner lowers its
// odds for everyone), then all watch the same run. TP never crosses the wire: each player's own save buys its slip the moment the
// host's view shows the run, and is paid by what that view shows (`syncRace`), keyed by the page (`nonce`) and the race number, so
// a view seen twice pays once and a slip from before a reload (settled by the seat, frame.tsx settleLeftover) never pays again.
// Pure rules here; tests/raceRoom.test.ts.
import type { Rng } from '../rng';
import { addTicket, BETS, makeRace, MAX_TICKETS, pickKey, racePay, startRace, ticketCost, ticketCount, type BetKind, type Race, type Ticket } from './race';
import { showSecs, type Run } from './raceSim';
import { COURSES, KINDS, makeCard, TYPE_RACES, type Card, type KindId } from './raceTrack';

const KINDS_OK = new Set<string>(Object.keys(KINDS)), BETS_OK = new Set<string>(Object.keys(BETS));
export const RACE_MAX = 8, BET_MS = 60_000;
/** Emotes everybody may send while waiting and while the race runs. */
export const CHEERS = ['가라!', '힘내!', '역전이다!', '지금이야!', '믿었다!', '으악!', '제발!', '축하해!', '아깝다!', 'ㅋㅋㅋ'];
export interface RaceSeat { id: string; name: string; nonce: string; slip: Ticket[]; ready: boolean }
export interface RaceDay {
  phase: 'pick' | 'bet' | 'run' | 'done';
  /** counts the races of this room */ no: number;
  cards: Card[]; card: Card | null;
  seats: RaceSeat[];
  /** the run, from the moment it starts (the host's: everybody sees and is paid by the same one) */ run: Required<Run> | null;
}
export function threeCards(r: Rng): Card[] {
  const out: Card[] = [], ids = Object.keys(KINDS) as KindId[];
  while (out.length < 3) out.push(makeCard(r, out.map(c => c.course.id), ids.filter(k => !out.some(c => c.kind === k))));
  return out;
}
export const newDay = (r: Rng): RaceDay => ({ phase: 'pick', no: 0, cards: threeCards(r), card: null, seats: [], run: null });

/** Come in (or come back). A new page's old slip is dropped: that page settled what it had. */
export function sit(d: RaceDay, id: string, name: string, nonce: string): boolean {
  const s = d.seats.find(x => x.id === id);
  if (s) { s.name = name; if (s.nonce !== nonce) { s.nonce = nonce; s.slip = []; s.ready = false; } return true; }
  if (d.seats.length >= RACE_MAX) return false;
  d.seats.push({ id, name, nonce, slip: [], ready: false });
  return true;
}
/** Leave. Once the race runs a slip stays in the pools (its owner was settled by it), so nobody's odds change after the start. */
export function stand(d: RaceDay, id: string) {
  const s = d.seats.find(x => x.id === id);
  if (!s) return;
  if (d.phase === 'run' || d.phase === 'done') { s.nonce = ''; return; }
  d.seats = d.seats.filter(x => x !== s);
}
export function openRace(d: RaceDay, k: number): boolean {
  const c = d.cards[k];
  if (d.phase !== 'pick' || !c) return false;
  d.card = c; d.no++; d.phase = 'bet'; d.run = null;
  for (const s of d.seats) { s.slip = []; s.ready = false; }
  return true;
}
export function reroll(d: RaceDay, r: Rng): boolean { if (d.phase !== 'pick') return false; d.cards = threeCards(r); return true; }
/** A slip sent by a player, checked and merged (null = not one). */
export function cleanSlip(v: unknown, field: number): Ticket[] | null {
  if (!Array.isArray(v) || v.length > 200) return null;
  let out: Ticket[] = [];
  for (const t of v as Partial<Ticket>[]) {
    const def = t && typeof t.kind === 'string' && BETS_OK.has(t.kind) ? BETS[t.kind as BetKind] : null;
    if (!def || !Array.isArray(t.picks) || t.picks.length !== def.n || new Set(t.picks).size !== def.n) return null;
    if (!t.picks.every(p => Number.isInteger(p) && p >= 0 && p < field) || !Number.isInteger(t.n) || t.n! < 1 || t.n! > MAX_TICKETS) return null;
    out = addTicket(out, t.kind as BetKind, t.picks, t.n!);
  }
  return out;
}
export function putSlip(d: RaceDay, id: string, no: number, v: unknown): boolean {
  const s = d.seats.find(x => x.id === id);
  if (d.phase !== 'bet' || no !== d.no || !s || !d.card) return false;
  const slip = cleanSlip(v, d.card.n);
  if (!slip) return false;
  s.slip = slip; s.ready = false;
  return true;
}
export function setReady(d: RaceDay, id: string, on: boolean): boolean {
  const s = d.seats.find(x => x.id === id);
  if (d.phase !== 'bet' || !s) return false;
  s.ready = on; return true;
}
/** Everybody present is ready and somebody bought something. */
export const allReady = (d: RaceDay, here: (id: string) => boolean) => d.phase === 'bet' && d.seats.some(s => here(s.id) && s.slip.length) && d.seats.filter(s => here(s.id)).every(s => s.ready);
export function startDay(d: RaceDay, race: Race, seed: number): boolean {
  if (d.phase !== 'bet' || !d.card) return false;
  const run = startRace(race, seed);
  // centimetres and hundredths are plenty for the show; the finish times stay exact (the order comes with them)
  d.run = { ...run, pos: run.pos.map(p => p.map(x => Math.round(x * 100) / 100)), events: run.events.map(e => ({ ...e, t: Math.round(e.t * 100) / 100, s: Math.round(e.s * 100) / 100 })) };
  d.phase = 'run';
  return true;
}
/** How long the show takes (the slow finish and the pause after it counted in). */
export const showMs = (c: Card) => showSecs(c.dist) * 1000 * 1.35 + 6000;
export function endRun(d: RaceDay): boolean { if (d.phase !== 'run') return false; d.phase = 'done'; return true; }
export function nextRace(d: RaceDay, r: Rng, here: (id: string) => boolean): boolean {
  if (d.phase !== 'done') return false;
  d.phase = 'pick'; d.card = null; d.run = null; d.cards = threeCards(r);
  d.seats = d.seats.filter(s => s.nonce && here(s.id));
  for (const s of d.seats) { s.slip = []; s.ready = false; }
  return true;
}
/** Everybody's tickets together: what the pools hold besides the crowd's money. */
export const allSlips = (d: Pick<RaceDay, 'seats'>, not?: string): Ticket[] => d.seats.filter(s => s.id !== not).flatMap(s => s.slip);
/** What one player's slip pays, everybody's tickets in the pools. */
export const seatPay = (race: Race, d: Pick<RaceDay, 'seats'>, s: RaceSeat, order: readonly number[]) => racePay(race, allSlips(d), order, s.slip);
/** How many tickets are on each runner by each player (the 「누가 무엇을 샀나」 list groups by bet). */
export const sameBet = (a: Ticket, b: Ticket) => pickKey(a.kind, a.picks) === pickKey(b.kind, b.picks);

// ---- one player's own save ----
export interface RaceMine { nonce: string; /** the race already bought */ no: number; owed: number; cost: number; paid: boolean; /** the TP was gone (spent on another device): the slip counts for nothing */ void?: boolean }
export const newRaceMine = (nonce: string): RaceMine => ({ nonce, no: 0, owed: 0, cost: 0, paid: true });
export interface RaceIo { stake(n: number): boolean; pay(n: number, cost: number): void }
/** The view shows a run: buy my slip of it once. Returns what the seat holds (null = nothing open). `over` = I have seen the finish
 * (or the race is done): pay it. */
export function syncRace(m: RaceMine, d: RaceDay, me: string, race: Race | null, over: boolean, io: RaceIo): number | null {
  const s = d.seats.find(x => x.id === me && x.nonce === m.nonce);
  if (d.run && race && s && s.slip.length && m.no !== d.no) {
    if (!m.paid) { io.pay(m.owed, m.cost); m.paid = true; }   // an earlier race never seen to its end
    m.no = d.no; m.cost = ticketCost(s.slip); m.void = !io.stake(m.cost);
    m.owed = m.void ? 0 : seatPay(race, d, s, d.run.order); m.paid = !!m.void;
  }
  if (!m.paid && (over || d.no !== m.no || !d.run)) { io.pay(m.owed, m.cost); m.paid = true; }
  return m.paid ? null : m.owed;
}

// ---- the wire ----
const num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
export function cleanCard(v: unknown): Card | null {
  const c = v as Partial<Card> | null, course = COURSES.find(x => x.id === c?.course?.id);
  if (!c || !course || !c.kind || !KINDS_OK.has(c.kind) || !num(c.dist, 100, 9999) || !course.wx.some(w => w[0] === c.weather) || ![0, 1, 2].includes(c.going as number)
    || !Number.isInteger(c.n) || !num(c.n, 3, 18) || !Number.isInteger(c.seed) || (c.type !== undefined && !TYPE_RACES.includes(c.type))) return null;
  return { course, kind: c.kind, dist: c.dist, weather: c.weather!, going: c.going!, n: c.n, seed: c.seed!, ...(c.type ? { type: c.type } : {}) };
}
function cleanRun(v: unknown, n: number): Required<Run> | null {
  const r = v as Partial<Run> | null;
  if (!r || !Array.isArray(r.order) || r.order.length !== n || new Set(r.order).size !== n || !r.order.every(i => Number.isInteger(i) && i >= 0 && i < n)) return null;
  if (!Array.isArray(r.time) || r.time.length !== n || !r.time.every(t => num(t, 1, 2000))) return null;
  if (!Array.isArray(r.pos) || !r.pos.length || r.pos.length > 2000 || !r.pos.every(p => Array.isArray(p) && p.length === n && p.every(x => num(x, -50, 20000)))) return null;
  if (!Array.isArray(r.trips) || !Array.isArray(r.events)) return null;
  return r as Required<Run>;
}
/** A day sent by the host (null = not one). */
export function cleanDay(v: unknown): RaceDay | null {
  const d = v as Partial<RaceDay> | null;
  if (!d || !['pick', 'bet', 'run', 'done'].includes(d.phase as string) || !Number.isInteger(d.no) || !Array.isArray(d.cards) || !Array.isArray(d.seats) || d.seats.length > RACE_MAX) return null;
  const cards = d.cards.map(cleanCard), card = d.card ? cleanCard(d.card) : null;
  if (cards.some(c => !c) || (d.phase !== 'pick' && !card)) return null;
  const seats: RaceSeat[] = [];
  for (const s of d.seats) {
    const slip = cleanSlip(s?.slip, card?.n ?? 18);
    if (!slip || typeof s.id !== 'string' || typeof s.nonce !== 'string') return null;
    seats.push({ id: s.id, name: String(s.name ?? '').slice(0, 20), nonce: s.nonce, slip, ready: !!s.ready });
  }
  const run = d.run && card ? cleanRun(d.run, card.n) : null;
  if ((d.phase === 'run' || d.phase === 'done') && !run) return null;
  return { phase: d.phase!, no: d.no!, cards: cards as Card[], card, seats, run };
}
const races = new Map<number, Race>();
/** The race of a card (worked out once: the crowd takes a moment). */
export function raceOf(c: Card): Race {
  let q = races.get(c.seed);
  if (!q) { q = makeRace(c); if (races.size > 5) races.clear(); races.set(c.seed, q); }
  return q;
}
export { ticketCount };
