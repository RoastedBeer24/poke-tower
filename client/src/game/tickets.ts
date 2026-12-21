// 스카우트 티켓 (owner's call, 2026-12): battle content pays tickets for clears (a climb won, a facility boss, a
// tournament won, every 10th floor of 하나의 난관) and ticket pieces for progress (a climb stage, every 7 wins, a
// tournament round, a strong trainer in 하나의 난관); PIECES_PER_TICKET pieces make a ticket. A ticket signs one scout
// candidate in place of the standard price (SCOUT_TP); dearer ones (shiny, hidden ability, special) cost the ticket plus
// the difference in TP (scout.ts sign). Stored as counters only (got / pieces / used, saveSync count), so two devices'
// earnings and spendings always add up: tickets = got + floor(pieces / 10) - used.
import type { Meta } from './types';

export const PIECES_PER_TICKET = 10;
export interface TicketSave { got?: number; pieces?: number; used?: number }
const of = (meta: Meta): TicketSave => (meta.scoutTicket ??= {});
export const ticketsOf = (meta: Meta) => Math.max(0, (meta.scoutTicket?.got ?? 0) + Math.floor((meta.scoutTicket?.pieces ?? 0) / PIECES_PER_TICKET) - (meta.scoutTicket?.used ?? 0));
export const piecesOf = (meta: Meta) => (meta.scoutTicket?.pieces ?? 0) % PIECES_PER_TICKET;

type Listener = (gain: { tickets: number; pieces: number; why: string }) => void;
const listeners = new Set<Listener>();
/** The UI shows what was earned (ui: App mounts one); none in tests. */
export function onTickets(f: Listener): () => void { listeners.add(f); return () => { listeners.delete(f); }; }
const tell = (tickets: number, pieces: number, why: string) => { for (const f of listeners) f({ tickets, pieces, why }); };

export function addTickets(meta: Meta, n: number, why = '') {
  if (n <= 0) return;
  const t = of(meta); t.got = (t.got ?? 0) + n;
  tell(n, 0, why);
}
/** Adds pieces; a full set of PIECES_PER_TICKET becomes a ticket by itself (ticketsOf). */
export function addPieces(meta: Meta, n: number, why = '') {
  if (n <= 0) return;
  const t = of(meta), before = Math.floor((t.pieces ?? 0) / PIECES_PER_TICKET);
  t.pieces = (t.pieces ?? 0) + n;
  tell(Math.floor(t.pieces / PIECES_PER_TICKET) - before, n, why);
}
/** Spends a ticket; false if there is none. */
export function spendTicket(meta: Meta): boolean {
  if (ticketsOf(meta) <= 0) return false;
  const t = of(meta); t.used = (t.used ?? 0) + 1;
  return true;
}
