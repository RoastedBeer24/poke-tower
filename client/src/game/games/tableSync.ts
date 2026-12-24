// 친구와 카드 테이블: what one player's OWN save does as the host's table state comes in (ui/multi/cards.ts). The host
// never touches anyone's TP: each client stakes its bets / buys in when the table shows them taken, and takes its payout /
// cash-out when the table shows it settled, keyed by the request ids it made in this page session (`rq` / `sit`), so a
// state seen twice pays once and a round from before a reload (already settled by the seat) is never paid again.
import type { BtTable } from './blackjackTable';
import type { HtTable } from './holdemTable';

export interface BjMine { staked: number; owe: number; paid: boolean; /** what the round paid if left as it last stood */ last: number }
export interface TableIo {
  /** take n TP for the round (first = the round's opening stake: startPlay); false = not enough TP */
  stake(n: number, first: boolean): boolean;
  /** pay n TP back (the round's result / the cash-out) */
  pay(n: number): void;
}
export const newBjMine = (): BjMine => ({ staked: 0, owe: 0, paid: false, last: 0 });
/** Blackjack: stake what my hands now hold, pay a settled round. Returns what the seat would pay if left now (null = no
 * round of mine open). `back` = the host's stand-now value for me. A round of mine that vanished unsettled (the host
 * restarted the table) is paid as it last stood. */
export function syncBj(mine: Record<string, BjMine>, t: BtTable, me: string, back: number | undefined, io: TableIo): number | null {
  const s = t.seats.find(x => x.id === me);
  let open: number | null = null;
  for (const [rq, m] of Object.entries(mine)) {
    if (m.paid) continue;
    if (!s || s.in !== rq) {
      if (m.staked > 0) { io.pay(m.last); m.paid = true; }
      continue;
    }
    const total = s.hands.reduce((a, h) => a + h.bet, 0);
    if (total > m.staked) {
      const n = total - m.staked;
      if (!io.stake(n, m.staked === 0)) m.owe += n; // could not take it (TP spent elsewhere): taken from the payout
      if (m.staked === 0) m.last = total;
      m.staked = total;
    }
    if (t.phase === 'done' && t.result[me] !== undefined) {
      io.pay(Math.max(0, t.result[me]! - m.owe));
      m.paid = true;
      continue;
    }
    if (t.phase === 'play') { if (back !== undefined) m.last = Math.max(0, back - m.owe); open = m.last; }
  }
  return open;
}

export interface HeMine { bought: boolean; paid: boolean; last: number }
export const newHeMine = (): HeMine => ({ bought: false, paid: false, last: 0 });
/** Hold'em: buy in when the table shows me seated, take the cash-out when it shows my sitting ended. Returns my stack
 * (what standing up now pays; null = not seated on a sitting of mine). A sitting that vanished without a cash-out (the
 * host restarted the table) pays its last stack. */
export function syncHe(mine: Record<string, HeMine>, t: HtTable, me: string, io: TableIo, buyin: number): number | null {
  let back: number | null = null;
  for (const [sit, m] of Object.entries(mine)) {
    if (m.paid) continue;
    const seat = t.seats.find(s => s.id === me && s.sit === sit);
    const cashed = t.cashed[sit];
    if ((seat || cashed !== undefined) && !m.bought) { io.stake(buyin, true); m.bought = true; m.last = buyin; }
    if (!seat && m.bought) { io.pay(cashed ?? m.last); m.paid = true; continue; }
    if (seat && m.bought) back = m.last = seat.stack;
  }
  return back;
}
