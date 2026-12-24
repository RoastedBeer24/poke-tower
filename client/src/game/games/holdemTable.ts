// 친구와 카드 테이블 · 텍사스 홀덤: a fixed-limit table for 2-4 players (online friends; the host runs it, ui/multi/cards.ts).
// Same limits as the solo table (game/games/holdem.ts): blinds 5/10, bets 10 before the turn and 20 after, four bets a
// round, everything x the table's unit (HE_UNITS). Multi-way pots with side pots for all-ins; an all-in raise for less than
// a full bet does not reopen the betting. With fewer than two players at the table the dealer AI (dealerAct) takes a
// seat with the house's stack (as the solo table's dealer), and leaves once two friends sit.
// Each player buys in from their own TP when they sit and gets their chips back as TP when they stand up (the client does
// that on its own save: `sit` ids, `cashed`). No UI here.
import { deck, type PCard } from './cards';
import { HE_BUYIN, HE_HOUSE, HE_SB, HE_BB, HE_CAP, HE_UNITS, betSize, handScore, cmpScore, dealerAct, HAND_KO } from './holdem';

export const HT_MAX = 4;
export const HT_AI = 'ai';
export type HtAct = 'fold' | 'check' | 'call' | 'raise';
export interface HtSeat { id: string; name: string; stack: number; /** this sitting's id (the client pays the buy-in / takes the cash-out by it) */ sit: string; ai?: true }
export interface HtPot { amount: number; ids: string[] }
export interface HtResult { won: Record<string, number>; best: Record<string, number>; text: string }
export interface HtHand {
  no: number;
  ids: string[];                    // dealt in, in seat order
  hole: Record<string, PCard[]>;
  board: PCard[]; deck: PCard[];
  bets: Record<string, number>;     // this street
  put: Record<string, number>;      // the whole hand
  folded: string[];
  street: number; cur: number; raises: number;
  acted: string[];                  // acted since the last full raise
  toAct: string | null;
  button: string;
  over: boolean; show: boolean;
  result?: HtResult;
  log: string[];
}
export interface HtTable {
  u: number;
  seats: HtSeat[];
  hand: HtHand | null;
  /** the last button's seat id */ btn: string | null;
  no: number;
  /** the dealer AI may sit when fewer than two friends do */ ai: boolean;
  /** sit id → chips paid back when that sitting ended (newest kept) */ cashed: Record<string, number>;
}

export const htUnit = (u: unknown) => (HE_UNITS as readonly number[]).includes(u as number) ? (u as number) : 1;
export const htBuyin = (u: number) => HE_BUYIN * u;
export function newTable(u: number, ai = true): HtTable {
  return { u: htUnit(u), seats: [], hand: null, btn: null, no: 0, ai, cashed: {} };
}
const humans = (t: HtTable) => t.seats.filter(s => !s.ai);
export const seatOf = (t: HtTable, id: string) => t.seats.find(s => s.id === id);
const isLive = (h: HtHand, id: string) => h.ids.includes(id) && !h.folded.includes(id);

/** Sit down with the table's buy-in. */
export function htSit(t: HtTable, id: string, name: string, sit: string): boolean {
  if (id === HT_AI || seatOf(t, id) || humans(t).length >= HT_MAX) return false;
  // the AI gives its chair up between hands when the table is full
  if (t.seats.length >= HT_MAX) { const ai = seatOf(t, HT_AI); if (!ai || (t.hand && !t.hand.over && t.hand.ids.includes(HT_AI))) return false; t.seats = t.seats.filter(s => s !== ai); }
  t.seats.push({ id, name: name.slice(0, 20), stack: htBuyin(t.u), sit });
  return true;
}
function cash(t: HtTable, s: HtSeat) {
  if (s.ai) return;
  t.cashed[s.sit] = s.stack;
  const keys = Object.keys(t.cashed);
  if (keys.length > 24) delete t.cashed[keys[0]!];
}
/** Stand up: a hand in play is folded (what is already in the pot stays there), the chips behind are cashed. */
export function htStand(t: HtTable, id: string): boolean {
  const s = seatOf(t, id);
  if (!s) return false;
  const h = t.hand;
  if (h && !h.over && isLive(h, id)) {
    if (h.toAct === id) htAct(t, id, 'fold');
    else { h.folded.push(id); h.log.push(`${s.name}: 자리를 떠서 폴드`); settleIfDone(t); }
  }
  cash(t, s);
  t.seats = t.seats.filter(x => x !== s);
  return true;
}

const BB = (t: HtTable) => HE_BB * t.u;
/** Players with chips enough to be dealt in. */
const eligible = (t: HtTable) => t.seats.filter(s => s.stack >= BB(t));
export function htCanStart(t: HtTable): boolean {
  if (t.hand && !t.hand.over) return false;
  const ok = (s: HtSeat) => s.stack >= BB(t);
  const people = humans(t).filter(ok).length;
  const ai = seatOf(t, HT_AI);
  const aiIn = people === 1 && (ai ? ok(ai) || t.ai : t.ai && t.seats.length < HT_MAX);
  return people + (aiIn ? 1 : 0) >= 2;
}

/** Deal a new hand (false when fewer than two can play). Players short of a big blind stand up first. */
export function htDeal(t: HtTable, rnd: () => number = Math.random): boolean {
  if (t.hand && !t.hand.over) return false;
  for (const s of t.seats.slice()) if (s.stack < BB(t)) { cash(t, s); t.seats = t.seats.filter(x => x !== s); } // busted / short: up
  const people = humans(t).length;
  const ai = seatOf(t, HT_AI);
  if (ai && people >= 2) t.seats = t.seats.filter(s => s !== ai);
  else if (!ai && t.ai && people === 1 && t.seats.length < HT_MAX) t.seats.push({ id: HT_AI, name: '딜러', stack: HE_HOUSE * t.u, sit: HT_AI, ai: true });
  const ids = eligible(t).map(s => s.id);
  if (ids.length < 2) { t.hand = null; return false; }
  // the button moves to the next player after the last one (seat order)
  const order = t.seats.map(s => s.id);
  const lastAt = t.btn ? order.indexOf(t.btn) : -1;
  let button = ids[0]!;
  for (let k = 1; k <= order.length; k++) { const id = order[(lastAt + k + order.length) % order.length]!; if (ids.includes(id)) { button = id; break; } }
  t.btn = button;
  const d = deck(1, rnd);
  t.no++;
  const h: HtHand = { no: t.no, ids, hole: {}, board: [], deck: d, bets: {}, put: {}, folded: [], street: 0, cur: 0, raises: 1, acted: [], toAct: null, button, over: false, show: false, log: [] };
  for (const id of ids) { h.hole[id] = [d.pop()!, d.pop()!]; h.bets[id] = 0; h.put[id] = 0; }
  const bi = ids.indexOf(button);
  const at = (k: number) => ids[(bi + k) % ids.length]!;
  const heads = ids.length === 2;
  const sb = heads ? button : at(1), bb = heads ? at(1) : at(2);
  pay(t, h, sb, HE_SB * t.u); pay(t, h, bb, HE_BB * t.u);
  h.cur = HE_BB * t.u;
  h.log.push(`새 판: ${seatOf(t, sb)!.name} 스몰 · ${seatOf(t, bb)!.name} 빅 블라인드`);
  t.hand = h;
  // first to act before the flop: the button heads-up, else the one after the big blind
  h.toAct = heads ? button : nextActor(t, h, bb, true);
  return true;
}
function pay(t: HtTable, h: HtHand, id: string, n: number) {
  const s = seatOf(t, id)!;
  const p = Math.max(0, Math.min(n, s.stack));
  s.stack -= p; h.bets[id] = (h.bets[id] ?? 0) + p; h.put[id] = (h.put[id] ?? 0) + p;
  return p;
}
const stackOf = (t: HtTable, id: string) => seatOf(t, id)?.stack ?? 0;
/** Live players who still have chips to act with. */
const actors = (t: HtTable, h: HtHand) => h.ids.filter(id => isLive(h, id) && stackOf(t, id) > 0);
const owes = (h: HtHand, id: string) => h.cur - (h.bets[id] ?? 0);
/** The next player after `from` (seat order) who must act; null when none. `any` = ignore whether they already acted. */
function nextActor(t: HtTable, h: HtHand, from: string, any = false): string | null {
  const i = h.ids.indexOf(from);
  for (let k = 1; k <= h.ids.length; k++) {
    const id = h.ids[(i + k) % h.ids.length]!;
    if (!isLive(h, id) || stackOf(t, id) <= 0) continue;
    if (any || !h.acted.includes(id) || owes(h, id) > 0) return id;
  }
  return null;
}

export interface HtLegal { fold: boolean; check: boolean; call: number; raise: boolean; size: number }
/** What the player to act may do (null when it isn't their turn). */
export function htLegal(t: HtTable, id: string): HtLegal | null {
  const h = t.hand;
  if (!h || h.over || h.toAct !== id) return null;
  const toCall = owes(h, id), stack = stackOf(t, id);
  const others = actors(t, h).filter(x => x !== id).length > 0;
  return {
    fold: true,
    check: toCall === 0,
    call: Math.min(toCall, stack),
    raise: h.raises < HE_CAP && others && stack > toCall && !h.acted.includes(id),
    size: betSize(h.street) * t.u,
  };
}

/** The player to act does `a`. False when it isn't legal (the host ignores it). */
export function htAct(t: HtTable, id: string, a: HtAct): boolean {
  const h = t.hand;
  const L = htLegal(t, id);
  if (!h || !L) return false;
  const name = seatOf(t, id)!.name;
  if (a === 'fold') {
    h.folded.push(id); h.log.push(`${name}: 폴드`);
  } else if (a === 'check') {
    if (!L.check) return false;
    h.log.push(`${name}: 체크`);
    h.acted.push(id);
  } else if (a === 'call') {
    if (L.call <= 0) return false;
    pay(t, h, id, L.call);
    h.log.push(`${name}: 콜${stackOf(t, id) === 0 ? ' (올인)' : ''}`);
    h.acted.push(id);
  } else if (a === 'raise') {
    if (!L.raise) return false;
    const toCall = owes(h, id);
    const paid = pay(t, h, id, toCall + L.size);
    const bet = h.cur === 0;
    if (paid - toCall >= L.size) { h.cur = h.bets[id]!; h.raises++; h.acted = [id]; } // a full raise reopens the betting
    else { h.cur = Math.max(h.cur, h.bets[id]!); h.acted.push(id); }                      // all-in for less: others only call it
    h.log.push(`${name}: ${bet ? '벳' : '레이즈'}${stackOf(t, id) === 0 ? ' (올인)' : ''}`);
  } else return false;
  advance(t, id);
  return true;
}

function advance(t: HtTable, last: string) {
  const h = t.hand!;
  if (settleIfDone(t)) return;
  const act = actors(t, h);
  const done = act.every(p => owes(h, p) === 0 && (h.acted.includes(p) || act.length === 1));
  if (!done) { h.toAct = nextActor(t, h, last); if (h.toAct) return; }
  // the betting round is over
  if (h.street >= 3 || act.length <= 1) { runOut(h); showdown(t); return; }
  h.street++;
  h.board.push(...h.deck.splice(-(h.street === 1 ? 3 : 1)).reverse());
  for (const id of h.ids) h.bets[id] = 0;
  h.cur = 0; h.raises = 0; h.acted = [];
  h.toAct = nextActor(t, h, h.button, true);
  if (!h.toAct) { runOut(h); showdown(t); }
}
function runOut(h: HtHand) {
  while (h.board.length < 5) h.board.push(h.deck.pop()!);
  h.street = 3;
}
/** One player left: they take everything. True when the hand ended here. */
function settleIfDone(t: HtTable): boolean {
  const h = t.hand!;
  if (h.over) return true;
  const live = h.ids.filter(id => !h.folded.includes(id));
  if (live.length > 1) return false;
  const win = live[0]!;
  const total = Object.values(h.put).reduce((a, b) => a + b, 0);
  const s = seatOf(t, win);
  if (s) s.stack += total;
  h.over = true; h.toAct = null;
  h.result = { won: { [win]: total }, best: {}, text: `${s?.name ?? win}: ${total.toLocaleString()}칩을 가져갔다.` };
  return true;
}

/** The pots of a hand: main pot then side pots, each with who can win it (live players who put in that much). */
export function sidePots(put: Record<string, number>, live: string[]): HtPot[] {
  const levels = [...new Set(Object.values(put).filter(v => v > 0))].sort((a, b) => a - b);
  const pots: HtPot[] = [];
  let prev = 0;
  for (const lv of levels) {
    let amount = 0;
    for (const v of Object.values(put)) amount += Math.max(0, Math.min(v, lv) - prev);
    const ids = live.filter(id => (put[id] ?? 0) >= lv);
    prev = lv;
    if (!amount) continue;
    const last = pots[pots.length - 1];
    if (!ids.length) { if (last) last.amount += amount; continue; }     // only folded money at this level: to the pot below
    if (last && last.ids.length === ids.length && last.ids.every(x => ids.includes(x))) last.amount += amount;
    else pots.push({ amount, ids });
  }
  return pots;
}
/** Split each pot among its best hands; odd chips go one by one from the left of the button. */
export function splitPots(pots: HtPot[], score: (id: string) => number[], order: string[]): Record<string, number> {
  const won: Record<string, number> = {};
  for (const p of pots) {
    let best: string[] = [];
    for (const id of p.ids) {
      const c = best.length ? cmpScore(score(id), score(best[0]!)) : 1;
      if (c > 0) best = [id]; else if (c === 0) best.push(id);
    }
    best.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const each = Math.floor(p.amount / best.length);
    let odd = p.amount - each * best.length;
    for (const id of best) { won[id] = (won[id] ?? 0) + each + (odd > 0 ? 1 : 0); if (odd > 0) odd--; }
  }
  return won;
}
function showdown(t: HtTable) {
  const h = t.hand!;
  const live = h.ids.filter(id => !h.folded.includes(id));
  const scores: Record<string, number[]> = {};
  for (const id of live) scores[id] = handScore([...h.hole[id]!, ...h.board]);
  const bi = h.ids.indexOf(h.button);
  const order = h.ids.map((_, k) => h.ids[(bi + 1 + k) % h.ids.length]!);
  const won = splitPots(sidePots(h.put, live), id => scores[id]!, order);
  for (const [id, n] of Object.entries(won)) { const s = seatOf(t, id); if (s) s.stack += n; }
  const best: Record<string, number> = {};
  for (const id of live) best[id] = scores[id]![0]!;
  const name = (id: string) => seatOf(t, id)?.name ?? id;
  h.over = true; h.show = true; h.toAct = null;
  h.log.push('쇼다운: ' + live.map(id => `${name(id)} ${HAND_KO[best[id]!]}`).join(' / '));
  h.result = { won, best, text: Object.entries(won).map(([id, n]) => `${name(id)} ${HAND_KO[best[id]!]}로 ${n.toLocaleString()}칩`).join(' · ') };
}

/** The dealer AI's move (the solo table's dealerAct, against the bet it faces). */
export function htAiMove(t: HtTable, rnd: () => number = Math.random): HtAct {
  const h = t.hand!, id = h.toAct!;
  const L = htLegal(t, id)!;
  const toCall = owes(h, id);
  const pot = Object.values(h.put).reduce((a, b) => a + b, 0);
  let a = dealerAct({ hole: h.hole[id]!, board: h.board, toCall, pot, raises: h.raises, street: h.street }, rnd);
  if (a === 'bet') a = 'raise';
  if (a === 'raise' && !L.raise) a = toCall ? 'call' : 'check';
  if (a === 'fold' && !toCall) a = 'check';
  if (a === 'call' && !toCall) a = 'check';
  if (a === 'check' && toCall) a = 'call';
  return a as HtAct;
}
/** What a player who lets the clock run out does: check if free, else fold. */
export const htAuto = (t: HtTable, id: string): HtAct => (htLegal(t, id)?.check ? 'check' : 'fold');

/** What one player may see: others' hole cards only at a showdown (not folded ones), no deck. */
export function htView(t: HtTable, me: string): HtTable {
  const v: HtTable = { ...t, seats: t.seats.map(s => ({ ...s })), cashed: { ...t.cashed } };
  if (t.hand) {
    const h = t.hand;
    const hole: Record<string, PCard[]> = {};
    for (const id of h.ids) if (id === me || (h.show && !h.folded.includes(id))) hole[id] = h.hole[id]!.slice();
    v.hand = { ...h, hole, deck: [], bets: { ...h.bets }, put: { ...h.put }, folded: h.folded.slice(), acted: h.acted.slice(), ids: h.ids.slice(), board: h.board.slice(), log: h.log.slice(-6) };
  }
  return v;
}
/** The chips in the middle (the pot plus this street's bets). */
export const htPot = (h: HtHand) => Object.values(h.put).reduce((a, b) => a + b, 0);
