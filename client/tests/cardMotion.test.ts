import { describe, expect, it } from 'vitest';
import { Board, bjState, heState, type TState } from '../src/game/games/cardMotion';
import { btAct, btBet, btDeal, btJoin, btLegal, btView, newBtTable } from '../src/game/games/blackjackTable';
import { htAct, htAiMove, htDeal, htSit, htView, newTable, htPot } from '../src/game/games/holdemTable';

const rng = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
/** the state is laid out in full when the board says it is over, and nothing is left on the way */
function lies(b: Board, s: TState, t: number) {
  expect(new Set(s.cards.map(c => c.id)).size).toBe(s.cards.length); expect(new Set(s.piles.map(p => p.id)).size).toBe(s.piles.length);
  for (const c of s.cards) { const p = b.pose(c.id, t)!; expect(p, c.id).toBeTruthy(); expect([p.x, p.y, p.up, p.k]).toEqual([c.x, c.y, c.up ? 1 : 0, c.k ?? 1]); if (c.up) expect(b.cards.get(c.id)!.c).toEqual(c.c); }
  for (const p of s.piles) expect(b.pileAt(p.id, t).n).toBe(p.n);
  expect(b.piles.size).toBe(s.piles.length); expect(b.movers.every(m => Board.along(m, t) === null)).toBe(true);
  expect([...b.cards.keys()].filter(id => b.pose(id, t)).length).toBe(s.cards.length);
}
describe('cards on the 3D table', () => {
  it('blackjack: every round ends as the rules left it, and a hidden card has no face', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const r = rng(seed), t = newBtTable(r), n = 1 + seed % 4, ids = ['a', 'b', 'c', 'd'].slice(0, n), b = new Board(); let now = 0; ids.forEach(i => btJoin(t, i, i));
      const show = () => { const v = btView(t), s = bjState(v.round, v.seats.map(q => ({ id: q.id, cur: q.cur, hands: q.in ? q.hands.map(h => ({ cards: h.cards, bet: h.bet, ...(v.phase === 'done' ? { back: h.bet * 2 } : {}) })) : [] })), v.dealer, v.phase === 'play', v.phase === 'done', v.turn); if (v.phase === 'play') { const hid = s.cards.filter(c => !c.up); expect(hid.length).toBe(1); expect(hid[0]!.c).toBeUndefined(); } const end = b.set(s, now); expect(end - now).toBeLessThan(9); if (r() < 0.4) now += (end - now) * r(); else { now = end + 0.01; lies(b, s, now); } return [s, end] as const; };
      for (let round = 0; round < 3; round++) { ids.forEach((i, k) => btBet(t, i, 50 + k * 700, `rq${round}${k}x`)); btDeal(t, r); show(); for (let k = 0; k < 60 && t.phase === 'play'; k++) { const s = t.seats[t.turn]!, L = btLegal(t, s.id)!; btAct(t, s.id, L.split ? 'split' : L.double && r() < 0.2 ? 'double' : r() < 0.5 ? 'hit' : 'stand', r); show(); } const [s, end] = show(); now = Math.max(now, end) + 0.01; lies(b, s, now); }
    }
  });
  it("hold'em: chips, folds and showdowns", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const r = rng(seed * 77), t = newTable(1), n = 2 + seed % 3, ids = ['a', 'b', 'c', 'd'].slice(0, n), b = new Board(); let now = 0; ids.forEach((i, k) => htSit(t, i, i, 'sit' + k + 'x'));
      const show = () => { const v = htView(t, 'a'), h = v.hand!, s = heState(h.no, v.seats.map(q => ({ id: q.id, inHand: h.ids.includes(q.id), folded: h.folded.includes(q.id), stack: q.stack, bet: h.over ? 0 : h.bets[q.id] ?? 0, won: h.over ? h.result?.won[q.id] ?? 0 : 0, ...(h.hole[q.id] ? { hole: h.hole[q.id]! } : {}) })), h.board, h.over ? 0 : htPot(h) - Object.values(h.bets).reduce((x, y) => x + y, 0), h.over, h.button, h.toAct ?? undefined); for (const c of s.cards) if (!h.hole[c.id.split(':')[1]!] && !c.id.includes(':c')) expect(c.c).toBeUndefined(); const end = b.set(s, now); expect(end - now).toBeLessThan(9); if (r() < 0.4) now += (end - now) * r(); else { now = end + 0.01; lies(b, s, now); } };
      for (let hand = 0; hand < 4; hand++) { if (!htDeal(t, r)) break; show(); for (let k = 0; k < 80 && !t.hand!.over; k++) { htAct(t, t.hand!.toAct!, htAiMove(t, r)); show(); } }
    }
  });
  it('still = everything lies there at once', () => { const b = new Board(), s = bjState(1, [{ id: 'me', hands: [{ cards: [{ r: 9, s: 's' }, { r: 5, s: 'h' }], bet: 100 }], cur: 0 }], [{ r: 7, s: 'c' }], true, false, 0); expect(b.set(s, 5, true)).toBe(5); lies(b, s, 5); });
});
