import { describe, expect, it } from 'vitest';
import type { PCard } from '../src/game/games/cards';
import { newTable, htSit, htDeal, htAct, htLegal, htStand, htCanStart, htView, htAiMove, sidePots, splitPots, HT_AI, type HtTable } from '../src/game/games/holdemTable';
import { newBtTable, btJoin, btBet, btDeal, btAct, btLegal, btLeave, btStandBack, btView, okBet, type BtTable } from '../src/game/games/blackjackTable';
import { syncBj, syncHe, newBjMine, newHeMine, type TableIo } from '../src/game/games/tableSync';

const C = (s: string): PCard[] => s.split(' ').map(x => ({ r: 'TJQKA'.includes(x[0]!) ? 10 + 'TJQKA'.indexOf(x[0]!) : Number(x[0]), s: x[1] as PCard['s'] }));
const total = (t: HtTable) => t.seats.reduce((a, s) => a + s.stack, 0) + (t.hand && !t.hand.over ? Object.values(t.hand.put).reduce((a, b) => a + b, 0) : 0);
/** Everyone raises while they may, else calls / checks. */
function playOut(t: HtTable) {
  for (let k = 0; k < 200 && t.hand && !t.hand.over; k++) {
    const id = t.hand.toAct!;
    const L = htLegal(t, id)!;
    expect(htAct(t, id, L.raise ? 'raise' : L.check ? 'check' : 'call')).toBe(true);
  }
  expect(t.hand!.over).toBe(true);
}
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

describe('친구와 홀덤: pots', () => {
  it('side pots by contribution level, folded money stays in', () => {
    const pots = sidePots({ a: 100, b: 50, c: 100, d: 20 }, ['a', 'b', 'c']);
    expect(pots).toEqual([{ amount: 170, ids: ['a', 'b', 'c'] }, { amount: 100, ids: ['a', 'c'] }]);
    // an uncalled top layer goes back to the only one who put it in
    expect(sidePots({ a: 80, b: 30 }, ['a', 'b'])).toEqual([{ amount: 60, ids: ['a', 'b'] }, { amount: 50, ids: ['a'] }]);
  });
  it('split pots with the odd chip to the left of the button', () => {
    const won = splitPots([{ amount: 25, ids: ['a', 'b', 'c'] }], id => (id === 'c' ? [0, 9] : [1, 5]), ['b', 'c', 'a']);
    expect(won).toEqual({ b: 13, a: 12 });
  });
});

describe('친구와 홀덤: a hand', () => {
  it('three players, a short all-in: main pot to the short stack, side pot to the next best', () => {
    const t = newTable(1, false);
    htSit(t, 'a', 'A', 'sa'); htSit(t, 'b', 'B', 'sb'); htSit(t, 'c', 'C', 'sc');
    t.seats[0]!.stack = 300; t.seats[1]!.stack = 40; t.seats[2]!.stack = 300;
    expect(htDeal(t, seeded(1))).toBe(true);
    const h = t.hand!;
    expect(h.button).toBe('a');
    expect(h.bets).toEqual({ a: 0, b: 5, c: 10 });
    expect(h.toAct).toBe('a'); // after the big blind
    h.hole = { a: C('Kh Kd'), b: C('Ah As'), c: C('2c 7d') };
    h.deck = C('4h Jd 9c 8h 3s');
    playOut(t);
    expect(h.board.map(c => c.r)).toEqual([3, 8, 9, 11, 4]);
    expect(h.put).toEqual({ a: 240, b: 40, c: 240 });
    expect(h.result!.won).toEqual({ b: 120, a: 400 });
    expect(t.seats.map(s => s.stack)).toEqual([460, 120, 60]);
    expect(total(t)).toBe(640);
  });
  it('heads-up: the button is the small blind and acts first; a fold gives the pot', () => {
    const t = newTable(10, false);
    htSit(t, 'a', 'A', 'sa'); htSit(t, 'b', 'B', 'sb');
    htDeal(t, seeded(2));
    const h = t.hand!;
    expect(h.bets[h.button]).toBe(50);
    expect(h.toAct).toBe(h.button);
    const other = h.button === 'a' ? 'b' : 'a';
    expect(htAct(t, other, 'call')).toBe(false); // not their turn
    expect(htAct(t, h.button, 'check')).toBe(false); // must call the big blind
    expect(htAct(t, h.button, 'fold')).toBe(true);
    expect(h.over).toBe(true);
    expect(t.seats.find(s => s.id === other)!.stack).toBe(3000 + 50);
  });
  it('chips are conserved over many random hands, players bust out and are cashed', () => {
    const t = newTable(1, false);
    for (const id of ['a', 'b', 'c', 'd']) htSit(t, id, id.toUpperCase(), 's' + id);
    const start = total(t);
    const r = seeded(7);
    let hands = 0;
    while (htCanStart(t) && hands < 400) {
      htDeal(t, r);
      for (let k = 0; k < 200 && !t.hand!.over; k++) {
        const id = t.hand!.toAct!;
        const L = htLegal(t, id)!;
        const x = r();
        htAct(t, id, x < 0.15 && !L.check ? 'fold' : x < 0.5 && L.raise ? 'raise' : L.check ? 'check' : 'call');
        expect(total(t) + Object.values(t.cashed).reduce((a, b) => a + b, 0)).toBe(start);
      }
      hands++;
    }
    expect(hands).toBeGreaterThan(5);
    expect(total(t) + Object.values(t.cashed).reduce((a, b) => a + b, 0)).toBe(start);
  });
  it('an all-in raise for less does not reopen the betting', () => {
    const t = newTable(1, false);
    htSit(t, 'a', 'A', 'sa'); htSit(t, 'b', 'B', 'sb'); htSit(t, 'c', 'C', 'sc');
    t.seats[2]!.stack = 25; // the big blind: 15 behind after posting
    htDeal(t, seeded(3));
    const h = t.hand!;
    expect(htAct(t, 'a', 'raise')).toBe(true);  // 20
    expect(htAct(t, 'b', 'call')).toBe(true);   // 20
    expect(htAct(t, 'c', 'raise')).toBe(true);  // all-in to 25: short
    expect(h.cur).toBe(25);
    const L = htLegal(t, 'a')!;
    expect(L.raise).toBe(false);
    expect(L.call).toBe(5);
  });
  it('standing up mid-hand folds, cashes the chips behind', () => {
    const t = newTable(1, false);
    htSit(t, 'a', 'A', 'sa'); htSit(t, 'b', 'B', 'sb'); htSit(t, 'c', 'C', 'sc');
    htDeal(t, seeded(4));
    const sb = t.hand!.ids[1]!;
    expect(htStand(t, sb)).toBe(true);
    expect(t.cashed['s' + sb]).toBe(295);
    expect(t.seats.some(s => s.id === sb)).toBe(false);
    expect(t.hand!.folded).toContain(sb);
    playOut(t);
    expect(total(t) + 295).toBe(900);
  });
  it('the dealer AI sits in for a lone player and gives way to a second friend', () => {
    const t = newTable(1, true);
    htSit(t, 'a', 'A', 'sa');
    expect(htCanStart(t)).toBe(true);
    htDeal(t, seeded(5));
    expect(t.seats.some(s => s.id === HT_AI)).toBe(true);
    for (let k = 0; k < 100 && !t.hand!.over; k++) {
      const id = t.hand!.toAct!;
      htAct(t, id, id === HT_AI ? htAiMove(t, seeded(9)) : htLegal(t, id)!.check ? 'check' : 'call');
    }
    expect(t.hand!.over).toBe(true);
    htSit(t, 'b', 'B', 'sb');
    htDeal(t, seeded(6));
    expect(t.seats.some(s => s.id === HT_AI)).toBe(false);
    expect(t.hand!.ids.sort()).toEqual(['a', 'b']);
  });
  it('a view hides the deck and the others\' hole cards until a showdown', () => {
    const t = newTable(1, false);
    htSit(t, 'a', 'A', 'sa'); htSit(t, 'b', 'B', 'sb');
    htDeal(t, seeded(8));
    const v = htView(t, 'a');
    expect(v.hand!.deck).toEqual([]);
    expect(Object.keys(v.hand!.hole)).toEqual(['a']);
    expect(t.hand!.deck.length).toBeGreaterThan(0);
  });
});

/** A shoe whose next cards (popped from the end) are `next`, padded so the deal does not reshuffle. */
const shoe = (next: string) => [...Array.from({ length: 120 }, () => ({ r: 2, s: 'c' as const })), ...C(next).reverse()];
describe('친구와 블랙잭', () => {
  const table = () => { const t = newBtTable(seeded(1)); btJoin(t, 'a', 'A'); btJoin(t, 'b', 'B'); return t; };
  it('bets are checked; each acts in turn; one dealer hand settles everyone', () => {
    const t = table();
    expect(okBet(5)).toBe(false);
    expect(btBet(t, 'a', 5, 'rqa1')).toBe(false);
    expect(btBet(t, 'a', 100, 'rqa1')).toBe(true);
    expect(btBet(t, 'b', 200, 'rqb1')).toBe(true);
    // deal order: a, b, a, b, dealer, dealer
    t.shoe = shoe('Th Ts 9h 6s Td 7c 5d');
    expect(btDeal(t)).toBe(true);
    expect(btLegal(t, 'b')).toBeNull();
    expect(btAct(t, 'b', 'hit')).toBe(false);
    expect(btView(t).dealer.length).toBe(1);
    expect(btStandBack(t)).toEqual({ a: 200, b: 0 });
    expect(btAct(t, 'a', 'stand')).toBe(true);
    expect(btAct(t, 'b', 'hit')).toBe(true); // 16 + 5 = 21: done by itself
    expect(t.phase).toBe('done');
    expect(t.result).toEqual({ a: 200, b: 400 });
  });
  it('double and split', () => {
    const t = table();
    btBet(t, 'a', 100, 'rqa1'); btBet(t, 'b', 100, 'rqb1');
    t.shoe = shoe('8h 5s 8d 6s Td 7c 3h 2d 9c 5c');
    btDeal(t);
    expect(btLegal(t, 'a')!.split).toBe(true);
    btAct(t, 'a', 'split');                       // 8+3, 8+2
    expect(t.seats[0]!.hands.length).toBe(2);
    btAct(t, 'a', 'stand'); btAct(t, 'a', 'stand');
    btAct(t, 'b', 'double');                      // 5+6+9 = 20 for 200
    expect(t.phase).toBe('done');
    expect(t.result).toEqual({ a: 0, b: 400 });   // 11 and 10 lose to 17
  });
  it('a player leaving on their turn passes it on', () => {
    const t = table();
    btBet(t, 'a', 100, 'rqa1'); btBet(t, 'b', 100, 'rqb1');
    t.shoe = shoe('Th Ts 9h 6s Td 7c');
    btDeal(t);
    btLeave(t, 'a');
    expect(t.seats[t.turn]!.id).toBe('b');
    btAct(t, 'b', 'stand');
    expect(t.result).toEqual({ b: 0 });
  });
  it('each player\'s own save stakes once, pays once, and a vanished round pays as it stood', () => {
    const t: BtTable = table();
    const tp = { n: 1000 };
    const io: TableIo = { stake: n => { if (tp.n < n) return false; tp.n -= n; return true; }, pay: n => { tp.n += n; } };
    const mine = { rqb1: newBjMine() };
    btBet(t, 'a', 100, 'rqa1'); btBet(t, 'b', 100, 'rqb1');
    t.shoe = shoe('Th 8s 9h 3s Td 7c 9d');
    btDeal(t);
    expect(syncBj(mine, btView(t), 'b', btStandBack(t).b, io)).toBe(0);
    expect(syncBj(mine, btView(t), 'b', btStandBack(t).b, io)).toBe(0); // twice: once
    expect(tp.n).toBe(900);
    btAct(t, 'a', 'stand');
    btAct(t, 'b', 'double');                      // 8+3+9 = 20 vs 17
    syncBj(mine, btView(t), 'b', undefined, io);
    syncBj(mine, btView(t), 'b', undefined, io);
    expect(tp.n).toBe(800 + 400);
    // a round that disappears (the host restarted) pays its last stand-now value
    const m2 = { rqb2: newBjMine() };
    btBet(t, 'b', 100, 'rqb2');
    t.shoe = shoe('Th Ts 9h 6s Td 7c');
    btDeal(t);
    syncBj(m2, btView(t), 'b', 0, io);
    expect(tp.n).toBe(1100);
    syncBj(m2, newBtTable(), 'b', undefined, io);
    expect(tp.n).toBe(1100); // stood 16 vs 17: nothing back
    expect(m2.rqb2.paid).toBe(true);
  });
});

describe('친구와 홀덤: each save', () => {
  it('buys in when seated, cashes out once when the sitting ends', () => {
    const t = newTable(1, false);
    let tp = 1000;
    const io: TableIo = { stake: n => { tp -= n; return true; }, pay: n => { tp += n; } };
    const mine = { s1: newHeMine() };
    expect(syncHe(mine, t, 'a', io, 300)).toBeNull();
    expect(tp).toBe(1000);
    htSit(t, 'a', 'A', 's1'); htSit(t, 'b', 'B', 's2');
    expect(syncHe(mine, t, 'a', io, 300)).toBe(300);
    expect(syncHe(mine, t, 'a', io, 300)).toBe(300);
    expect(tp).toBe(700);
    htDeal(t, seeded(3));
    const stack = t.seats[0]!.stack;
    htStand(t, 'a');
    syncHe(mine, t, 'a', io, 300);
    syncHe(mine, t, 'a', io, 300);
    expect(tp).toBe(700 + stack);
    // a sitting this page never asked for (from before a reload) is left alone
    expect(syncHe({}, t, 'b', io, 300)).toBeNull();
  });
});
