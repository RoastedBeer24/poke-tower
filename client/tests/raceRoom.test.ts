import { describe, expect, it } from 'vitest';
import { Rng } from '../src/game/rng';
import { oddsOf, TICKET_TP } from '../src/game/games/race';
import { allReady, allSlips, cleanDay, endRun, newDay, newRaceMine, nextRace, openRace, putSlip, raceOf, seatPay, setReady, sit, stand, startDay, syncRace, type RaceDay, type RaceIo } from '../src/game/games/raceRoom';

const here = () => true;
function day(seed = 5): RaceDay { const d = newDay(new Rng(seed)); sit(d, 'a', 'A', 'pa'); sit(d, 'b', 'B', 'pb'); openRace(d, 0); return d; }
const wallet = (tp: number) => { const w = { tp, log: [] as number[] }; const io: RaceIo = { stake: n => { if (w.tp < n) return false; w.tp -= n; w.log.push(-n); return true; }, pay: n => { w.tp += n; w.log.push(n); } }; return { w, io }; };

describe('함께 보는 레이스', () => {
  it('everybody\'s tickets share one pool: a friend on the same runner lowers its odds', () => {
    const d = day(), q = raceOf(d.card!);
    putSlip(d, 'a', 1, [{ kind: 'win', picks: [0], n: 100 }]);
    const alone = oddsOf(q, 'win', [0], allSlips(d));
    putSlip(d, 'b', 1, [{ kind: 'win', picks: [0], n: 1000 }]);
    expect(oddsOf(q, 'win', [0], allSlips(d))).toBeLessThan(alone);
    putSlip(d, 'b', 1, [{ kind: 'win', picks: [1], n: 1000 }]);
    expect(oddsOf(q, 'win', [0], allSlips(d))).toBeGreaterThan(alone);
  });
  it('refuses bad slips and slips for another race', () => {
    const d = day();
    for (const bad of [null, 'x', [{ kind: 'win', picks: [0, 1], n: 1 }], [{ kind: 'win', picks: [99], n: 1 }], [{ kind: 'win', picks: [0], n: 1.5 }], [{ kind: 'win', picks: [0], n: 5000 }], [{ kind: 'toString', picks: [0], n: 1 }], [{ kind: 'quinella', picks: [1, 1], n: 1 }]]) expect(putSlip(d, 'a', 1, bad)).toBe(false);
    expect(putSlip(d, 'a', 2, [{ kind: 'win', picks: [0], n: 1 }])).toBe(false);
    expect(putSlip(d, 'zz', 1, [{ kind: 'win', picks: [0], n: 1 }])).toBe(false);
    expect(putSlip(d, 'a', 1, [{ kind: 'win', picks: [0], n: 1000 }, { kind: 'win', picks: [1], n: 1000 }])).toBe(true);
    expect(d.seats[0]!.slip.reduce((n, t) => n + t.n, 0)).toBe(1000);
  });
  it('starts early only when all are ready and somebody bought', () => {
    const d = day();
    setReady(d, 'a', true); setReady(d, 'b', true);
    expect(allReady(d, here)).toBe(false);
    putSlip(d, 'a', 1, [{ kind: 'win', picks: [0], n: 1 }]);
    expect(allReady(d, here)).toBe(false); // a changed slip takes the ready back
    setReady(d, 'a', true);
    expect(allReady(d, here)).toBe(true);
  });
  it('each save buys once and is paid once, by the same run and pools; a reload is never paid twice', () => {
    const d = day(9), q = raceOf(d.card!), A = wallet(100000), B = wallet(100000), ma = newRaceMine('pa'), mb = newRaceMine('pb');
    putSlip(d, 'a', 1, q.field.map((_, i) => ({ kind: 'win', picks: [i], n: 10 })));
    putSlip(d, 'b', 1, [{ kind: 'win', picks: [0], n: 7 }]);
    expect(syncRace(ma, d, 'a', q, false, A.io)).toBeNull();
    expect(A.w.log).toEqual([]);
    startDay(d, q, 77);
    const seen = cleanDay(JSON.parse(JSON.stringify(d)))!;
    expect(seen).not.toBeNull();
    const pay = seatPay(q, seen, seen.seats[0]!, seen.run!.order), cost = q.field.length * 10 * TICKET_TP;
    expect(pay).toBeGreaterThan(0);
    for (let k = 0; k < 3; k++) expect(syncRace(ma, seen, 'a', q, false, A.io)).toBe(pay);
    expect(A.w.tp).toBe(100000 - cost);
    stand(d, 'b');  // B walks out while it runs: B's tickets stay in the pools
    expect(seatPay(q, d, d.seats[0]!, d.run!.order)).toBe(pay);
    endRun(d);
    for (let k = 0; k < 3; k++) expect(syncRace(ma, d, 'a', q, true, A.io)).toBeNull();
    expect(A.w.log).toEqual([-cost, pay]);
    // B reloaded: a new page never buys or is paid for the old slip
    sit(d, 'b', 'B', 'pb2');
    const mb2 = newRaceMine('pb2');
    expect(syncRace(mb2, d, 'b', q, true, B.io)).toBeNull(); expect(syncRace(mb, d, 'b', q, true, B.io)).toBeNull();
    expect(B.w.log).toEqual([]);
    expect(nextRace(d, new Rng(3), here)).toBe(true);
    expect(d.seats.every(s => !s.slip.length)).toBe(true);
  });
  it('a race never seen to its end is paid when the next one shows; no TP = the slip is void', () => {
    const d = day(11), q = raceOf(d.card!), A = wallet(100000), B = wallet(50), ma = newRaceMine('pa'), mb = newRaceMine('pb');
    putSlip(d, 'a', 1, q.field.map((_, i) => ({ kind: 'win', picks: [i], n: 1 }))); putSlip(d, 'b', 1, [{ kind: 'win', picks: [0], n: 1 }]);
    startDay(d, q, 5); syncRace(ma, d, 'a', q, false, A.io);
    expect(syncRace(mb, d, 'b', q, false, B.io)).toBeNull(); expect(mb.void).toBe(true); expect(B.w.tp).toBe(50);
    endRun(d); nextRace(d, new Rng(4), here); openRace(d, 1);
    expect(syncRace(ma, d, 'a', raceOf(d.card!), false, A.io)).toBeNull();
    expect(A.w.log).toHaveLength(2);
  });
  it('a view with rubbish in it is dropped', () => {
    const d = day(); startDay(d, raceOf(d.card!), 1);
    const j = () => JSON.parse(JSON.stringify(d));
    expect(cleanDay(null)).toBeNull();
    let x = j(); x.run.order[0] = 99; expect(cleanDay(x)).toBeNull();
    x = j(); x.card.course.id = 'moon'; expect(cleanDay(x)).toBeNull();
    x = j(); x.run = null; expect(cleanDay(x)).toBeNull();
    expect(JSON.stringify(d).length).toBeLessThan(60000);
  });
});
