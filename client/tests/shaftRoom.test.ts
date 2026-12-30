// 깊은 갱도 · 친구와 함께 (game/shaftRoom.ts): a whole trip of three by the pure rules.
import { describe, expect, it } from 'vitest';
import { freshShaft, shaftStep, shaftTick, validShaft, WAIT_MS, type ShaftRoomState } from '../src/game/shaftRoom';
import { floorOf, ladderAt } from '../src/game/shaft';

const HERE = ['a', 'b', 'c'];
const step = (s: ShaftRoomState, from: string, d: { t: string } & Record<string, unknown>, now = 0, here = HERE) => { const r = shaftStep(s, 'a', from, d, here, now, () => 0.37); if (r) { expect(validShaft(r)).toBe(true); expect(validShaft(JSON.parse(JSON.stringify(r)))).toBe(true); } return r; };
const lobby = (deep = 12) => { let s = freshShaft('a', '가'); for (const p of HERE) s = step(s, p, { t: 'sh-hello', name: p, deep, boss: deep >= 10 ? [1] : [], look: 'm' })!; return s; };
const trip = (floor = 1, deep = 12) => { let s = lobby(deep); if (floor > 1) s = step(s, 'a', { t: 'sh-floor', n: floor })!; for (const p of HERE) s = step(s, p, { t: 'sh-ready', on: true })!; return step(s, 'a', { t: 'sh-start' })!; };
const dig = (s: ShaftRoomState, who = 'b') => step(s, who, { t: 'sh-break', m: s.match, n: s.floor, i: floorOf(s.seed, s.floor).things.find(q => q.ladder)!.i })!;

describe('깊은 갱도 · 친구와 함께', () => {
  it('the lobby: only a lift all of them have, only the host starts, only when all are ready', () => {
    let s = lobby(12); s = step(s, 'c', { t: 'sh-hello', name: 'c', deep: 6, boss: [], look: 'f' })!;
    expect(step(s, 'a', { t: 'sh-floor', n: 10 })).toBeNull(); expect(step(s, 'b', { t: 'sh-floor', n: 5 })).toBeNull(); s = step(s, 'a', { t: 'sh-floor', n: 5 })!; expect(s.floor).toBe(5);
    expect(step(s, 'a', { t: 'sh-start' })).toBeNull(); for (const p of HERE) s = step(s, p, { t: 'sh-ready', on: true })!; expect(step(s, 'b', { t: 'sh-start' })).toBeNull(); s = step(s, 'a', { t: 'sh-start' })!; expect(s.phase).toBe('dig'); expect(s.in).toEqual(HERE);
  });
  it('a rock goes to whoever is first; messages of another trip or floor count for nothing', () => {
    let s = trip(); const i = floorOf(s.seed, 1).things[0]!.i; s = step(s, 'b', { t: 'sh-break', m: s.match, n: 1, i })!; expect(s.broken[i]).toBe('b');
    expect(step(s, 'c', { t: 'sh-break', m: s.match, n: 1, i })).toBeNull(); expect(step(s, 'c', { t: 'sh-break', m: 'old', n: 1, i: i + 1 })).toBeNull(); expect(step(s, 'c', { t: 'sh-break', m: s.match, n: 2, i: i + 1 })).toBeNull(); expect(step(s, 'c', { t: 'sh-break', m: s.match, n: 1, i: 9999 })).toBeNull();
  });
  it('down together: all at the ladder, or fifteen seconds after the first', () => {
    let s = trip(); expect(step(s, 'a', { t: 'sh-down', m: s.match, n: 1 })).toBeNull(); s = dig(s); expect(ladderAt(floorOf(s.seed, 1), Object.keys(s.broken).map(Number))).toBeTruthy();
    let q = step(s, 'a', { t: 'sh-down', m: s.match, n: 1 }, 1000)!; expect(q.floor).toBe(1); expect(shaftTick(q, HERE, 1000 + WAIT_MS - 1)).toBeNull(); const t = shaftTick(q, HERE, 1000 + WAIT_MS)!; expect(t.floor).toBe(2); expect(t.broken).toEqual({}); expect(t.until).toBe(0);
    q = step(q, 'a', { t: 'sh-stay', m: s.match })!; expect(q.until).toBe(0); for (const p of HERE) q = step(q, p, { t: 'sh-down', m: s.match, n: 1 }, 2000)!; expect(q.floor).toBe(2);
    let g = step(s, 'a', { t: 'sh-down', m: s.match, n: 1 }, 0)!; g = step(g, 'b', { t: 'sh-down', m: s.match, n: 1 }, 0, ['a', 'b'])!; expect(g.floor, 'whoever is away is not waited for').toBe(2);
  });
  it("an 우두머리's floor: each beats it for themselves, everybody is waited for, nobody is pulled down", () => {
    let s = trip(10); s = step(s, 'c', { t: 'sh-hello', name: 'c', deep: 12, boss: [], look: 'm' })!; for (const p of ['a', 'b']) s = step(s, p, { t: 'sh-down', m: s.match, n: 10 }, 0)!;
    expect(s.until).toBe(0); expect(shaftTick(s, HERE, 1e9)).toBeNull(); expect(step(s, 'c', { t: 'sh-down', m: s.match, n: 10 })).toBeNull(); s = step(s, 'c', { t: 'sh-boss', k: 1 })!; s = step(s, 'c', { t: 'sh-down', m: s.match, n: 10 })!; expect(s.floor).toBe(11);
  });
  it('going up alone leaves the others there; the last one up ends the trip', () => {
    let s = trip(); s = dig(s); s = step(s, 'a', { t: 'sh-down', m: s.match, n: 1 }, 0)!; s = step(s, 'b', { t: 'sh-down', m: s.match, n: 1 }, 0)!; s = step(s, 'c', { t: 'sh-up', m: s.match, deep: 7 })!; expect(s.floor, 'the two at the ladder go on').toBe(2); expect(s.in).toEqual(['a', 'b']);
    s = step(s, 'a', { t: 'sh-up', m: s.match, deep: 12 })!; s = step(s, 'b', { t: 'sh-bye' })!; expect(s.phase).toBe('lobby'); expect(s.players).toEqual(['a', 'c']); expect(s.ready).toEqual([]);
    expect(shaftTick(trip(), [], 0)!.phase, 'everybody lost').toBe('lobby');
  });
});
