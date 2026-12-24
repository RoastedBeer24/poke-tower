import { describe, it, expect } from 'vitest';
import type { Meta, SaveSlot } from '../src/game/types';
import { addPieces, addTickets, ticketsOf, piecesOf, spendTicket, PIECES_PER_TICKET } from '../src/game/tickets';
import { candidates, sign, candPrice, ticketExtra, SCOUT_FREE, SCOUT_TP } from '../src/game/scout';
import { mergeSaves } from '../src/game/saveSync';
import { FACILITIES, streakTickets, winBp } from '../src/game/facility/facility';
import { today } from '../src/game/tp';

describe('스카우트 티켓', () => {
  it('pieces make tickets, spending counts down', () => {
    const m = { tp: 0 } as unknown as Meta;
    addPieces(m, PIECES_PER_TICKET - 1);
    expect(ticketsOf(m)).toBe(0);
    addPieces(m, 3);
    expect(ticketsOf(m)).toBe(1);
    expect(piecesOf(m)).toBe(2);
    addTickets(m, 1);
    expect(spendTicket(m)).toBe(true);
    expect(spendTicket(m)).toBe(true);
    expect(spendTicket(m)).toBe(false);
  });
  it('two devices\' earnings and spendings add up', () => {
    const base = { slot: 0, version: 5, updatedAt: 1, meta: { tp: 0, scoutTicket: { pieces: 8 } } } as unknown as SaveSlot;
    const a = structuredClone(base), b = structuredClone(base);
    a.updatedAt = 2; b.updatedAt = 3;
    addPieces(a.meta, 3); spendTicket(a.meta);
    addPieces(b.meta, 3); addTickets(b.meta, 1);
    const r = mergeSaves(base, a, b);
    expect(r.clean).toBe(true);
    // 14 pieces = 1 ticket, +1 ticket, -1 used
    expect(ticketsOf(r.slot.meta)).toBe(1);
    expect(piecesOf(r.slot.meta)).toBe(4);
  });
  it('a ticket signs a candidate; dearer ones pay the difference', () => {
    const m = { tp: 100000, scoutSalt: 7, scoutFree: SCOUT_FREE } as unknown as Meta;
    const c = candidates(m, today())[0]!;
    expect(sign(m, c, true).ok).toBe(false); // no ticket
    addTickets(m, 1);
    expect(sign(m, c, true).ok).toBe(true);
    expect(m.tp).toBe(100000 - ticketExtra(c));
    expect(ticketExtra(c)).toBe(candPrice(c) - SCOUT_TP);
    expect(ticketsOf(m)).toBe(0);
  });
  it('streak facilities: a ticket for a Frontier Brain, pieces every 7 wins; battles pay more', () => {
    const m = { tp: 0 } as unknown as Meta;
    for (let w = 1; w <= 21; w++) streakTickets(m, FACILITIES.tower, w);
    expect(m.scoutTicket).toEqual({ got: 1, pieces: 6 });
    expect(winBp(FACILITIES.tower, 1)).toBe(120 * 2);
  });
});
