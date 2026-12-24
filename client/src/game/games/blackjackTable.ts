// 친구와 카드 테이블 · 블랙잭: up to four friends against one dealer (the host runs the shoe and the dealer,
// ui/multi/cards.ts). House rules as the solo table (game/games/blackjack.ts): six decks, the dealer stands on all 17s,
// blackjack pays 3:2, double on any first two cards, one split. Each player bets freely and acts in turn; the round is
// settled against the dealer's one hand. Each player's TP moves on their own save (by the bet's `rq` id). No UI here.
import { deck, type PCard } from './cards';
import { bjReturn, bjValue, canSplit, dealerPlay, isBlackjack } from './blackjack';

export const BT_MAX = 4;
export const BT_MIN_BET = 10;
export const BT_MAX_BET = 10_000_000;
export const BT_RESHUFFLE = 104; // fewer cards left than this: a fresh six-deck shoe before the next round
export type BtAct = 'hit' | 'stand' | 'double' | 'split';
export interface BtHand { cards: PCard[]; bet: number; done: boolean; split?: boolean }
export interface BtSeat {
  id: string; name: string;
  /** the bet placed for the next round, and its id (the client stakes / is paid by it) */ bet: number | null; rq: string | null;
  hands: BtHand[]; cur: number;
  /** in the round being played (its bet's id) */ in: string | null;
}
export interface BtTable {
  round: number;
  phase: 'bet' | 'play' | 'done';
  seats: BtSeat[];
  dealer: PCard[];
  shoe: PCard[];
  /** the seat whose turn it is (index into seats) */ turn: number;
  /** what each player got back in the settled round (stake included), by player id */ result: Record<string, number>;
}

export const newBtTable = (rnd: () => number = Math.random): BtTable => ({ round: 0, phase: 'bet', seats: [], dealer: [], shoe: deck(6, rnd), turn: -1, result: {} });
const seat = (t: BtTable, id: string) => t.seats.find(s => s.id === id);
export const okBet = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= BT_MIN_BET && n <= BT_MAX_BET;
export const okRq = (rq: unknown): rq is string => typeof rq === 'string' && /^[a-z0-9]{4,16}$/.test(rq);

export function btJoin(t: BtTable, id: string, name: string): boolean {
  if (seat(t, id)) return true;
  if (t.seats.length >= BT_MAX) return false;
  t.seats.push({ id, name: name.slice(0, 20), bet: null, rq: null, hands: [], cur: 0, in: null });
  return true;
}
/** Leave the table: hands in play stand (the client settled its own seat), the chair is freed. */
export function btLeave(t: BtTable, id: string, rnd?: () => number) {
  const i = t.seats.findIndex(x => x.id === id);
  if (i < 0) return;
  t.seats.splice(i, 1);
  if (t.phase !== 'play') return;
  if (i < t.turn) t.turn--;                                   // the chairs after it moved up
  else if (i === t.turn) { t.turn--; nextTurn(t, rnd, true); } // it was their turn: on to the next player
}
/** Put down (or take back, n = null) a bet for the next round. */
export function btBet(t: BtTable, id: string, n: number | null, rq: string | null): boolean {
  const s = seat(t, id);
  if (!s || t.phase === 'play') return false;
  if (n === null) { s.bet = null; s.rq = null; return true; }
  if (!okBet(n) || !okRq(rq)) return false;
  s.bet = n; s.rq = rq;
  return true;
}
export const btReady = (t: BtTable) => t.phase !== 'play' && t.seats.some(s => s.bet);
export const btAllIn = (t: BtTable, present: (id: string) => boolean) => btReady(t) && t.seats.filter(s => present(s.id)).every(s => s.bet);

/** Deal a round to everyone with a bet down. */
export function btDeal(t: BtTable, rnd: () => number = Math.random): boolean {
  if (!btReady(t)) return false;
  if (t.shoe.length < BT_RESHUFFLE) t.shoe = deck(6, rnd);
  t.round++;
  t.result = {};
  t.phase = 'play';
  const draw = () => t.shoe.pop() ?? deck(1, rnd)[0]!;
  for (const s of t.seats) {
    if (s.bet && s.rq) { s.in = s.rq; s.hands = [{ cards: [], bet: s.bet, done: false }]; }
    else { s.in = null; s.hands = []; }
    s.bet = null; s.rq = null; s.cur = 0;
  }
  const players = t.seats.filter(s => s.in);
  for (let k = 0; k < 2; k++) for (const s of players) s.hands[0]!.cards.push(draw());
  t.dealer = [draw(), draw()];
  const dbj = isBlackjack(t.dealer);
  for (const s of players) if (dbj || isBlackjack(s.hands[0]!.cards)) s.hands[0]!.done = true;
  t.turn = -1;
  nextTurn(t, rnd, true);
  return true;
}
/** Move to the next hand that still has to act; when none is left the dealer plays and the round is settled. */
function nextTurn(t: BtTable, rnd?: () => number, fromStart = false) {
  const s0 = t.seats[t.turn];
  if (!fromStart && s0) {
    const k = s0.hands.findIndex(h => !h.done);
    if (k >= 0) { s0.cur = k; return; }
  }
  for (let i = t.turn + 1; i < t.seats.length; i++) {
    const s = t.seats[i]!;
    const k = s.in ? s.hands.findIndex(h => !h.done) : -1;
    if (k >= 0) { t.turn = i; s.cur = k; return; }
  }
  settle(t, rnd);
}
function settle(t: BtTable, rnd: () => number = Math.random) {
  const draw = () => t.shoe.pop() ?? deck(1, rnd)[0]!;
  const players = t.seats.filter(s => s.in);
  const live = players.some(s => s.hands.some(h => bjValue(h.cards).total <= 21));
  if (live) t.dealer = dealerPlay(t.dealer, draw);
  t.result = {};
  for (const s of players) t.result[s.id] = s.hands.reduce((a, h) => a + bjReturn(h.cards, h.bet, t.dealer, { natural: !h.split }), 0);
  t.phase = 'done';
  t.turn = -1;
}

export interface BtLegal { hit: boolean; stand: boolean; double: boolean; split: boolean; bet: number }
/** What the player whose turn it is may do (null otherwise). */
export function btLegal(t: BtTable, id: string): BtLegal | null {
  const s = t.seats[t.turn];
  if (t.phase !== 'play' || !s || s.id !== id) return null;
  const h = s.hands[s.cur];
  if (!h || h.done) return null;
  return { hit: true, stand: true, double: h.cards.length === 2, split: canSplit(h.cards) && s.hands.length === 1, bet: h.bet };
}
export function btAct(t: BtTable, id: string, a: BtAct, rnd: () => number = Math.random): boolean {
  const L = btLegal(t, id);
  if (!L || !L[a]) return false;
  const s = t.seats[t.turn]!, h = s.hands[s.cur]!;
  const draw = () => t.shoe.pop() ?? deck(1, rnd)[0]!;
  if (a === 'hit') { h.cards.push(draw()); if (bjValue(h.cards).total >= 21) h.done = true; }
  else if (a === 'stand') h.done = true;
  else if (a === 'double') { h.bet *= 2; h.cards.push(draw()); h.done = true; }
  else if (a === 'split') {
    const aces = h.cards[0]!.r === 14;
    const two: BtHand = { cards: [h.cards[1]!, draw()], bet: h.bet, done: aces, split: true };
    h.cards = [h.cards[0]!, draw()]; h.split = true; h.done = aces;
    s.hands.splice(s.cur + 1, 0, two);
  }
  nextTurn(t, rnd);
  return true;
}
/** Everything a player has on the table this round. */
export const btStaked = (t: BtTable, id: string) => (seat(t, id)?.hands ?? []).reduce((a, h) => a + h.bet, 0);
/** What each player in the round would get back if every hand stood now (the dealer drawing from a copy of the shoe):
 * a player who leaves mid-round is settled with this. */
export function btStandBack(t: BtTable): Record<string, number> {
  const out: Record<string, number> = {};
  if (t.phase !== 'play') return out;
  const copy = t.shoe.slice();
  const players = t.seats.filter(s => s.in);
  const live = players.some(s => s.hands.some(h => bjValue(h.cards).total <= 21));
  const final = live ? dealerPlay(t.dealer, () => copy.pop() ?? deck(1)[0]!) : t.dealer;
  for (const s of players) out[s.id] = s.hands.reduce((a, h) => a + bjReturn(h.cards, h.bet, final, { natural: !h.split }), 0);
  return out;
}
/** What one player sees: the dealer's hole card hidden while the round is played, no shoe. */
export function btView(t: BtTable): BtTable {
  return { ...t, shoe: [], dealer: t.phase === 'play' ? t.dealer.slice(0, 1) : t.dealer.slice(), seats: t.seats.map(s => ({ ...s, hands: s.hands.map(h => ({ ...h, cards: h.cards.slice() })) })), result: { ...t.result } };
}
