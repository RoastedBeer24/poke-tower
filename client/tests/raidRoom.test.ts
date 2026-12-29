// 레이드 lobby (game/raid/room.ts): who sits where, when it may start, and what is kept of a raid that ended.
import { describe, expect, it } from 'vitest';
import { freshRaid, raidRoomStep, startBlock, validRaid, type RaidRoomState } from '../src/game/raid/room';
import { densNow } from '../src/game/raid/dens';
import { createMon } from '../src/game/mon';
import type { PartyMsg } from '../src/ui/multi/party';

const now = Date.parse('2026-12-29T03:07:00Z'), den = densNow(now)[0]!, team = ['garchomp', 'gardevoir'].map((s, i) => ({ ...createMon(s, { level: 80 }), uid: 'u' + i }));
const step = (s: RaidRoomState, from: string, d: object, here = s.players, at = now) => raidRoomStep(s, 'a', from, d as PartyMsg, here, at, () => 0.37);
const must = (s: RaidRoomState, from: string, d: object, here?: string[], at?: number) => { const n = step(s, from, d, here ?? [...new Set([...s.players, from])], at); expect(n, JSON.stringify(d).slice(0, 60)).toBeTruthy(); expect(validRaid(JSON.parse(JSON.stringify(n)))).toBe(true); return n!; };
const hello = (s: RaidRoomState, u: string, shiny = false) => must(s, u, { t: 'rd-hello', name: u.toUpperCase(), look: 'm', den: den.id, shiny });
const lobby = (...l: string[]) => l.reduce((s, u) => must(hello(s, u, u === 'b'), u, { t: 'rd-team', team }), hello(freshRaid('a', 'A'), 'a'));

describe('레이드 대기실', () => {
  it('four seats at most; a team is cleaned and brought to level 50', () => {
    const s = hello(lobby('a', 'b', 'c', 'd'), 'e'); expect(s.den).toBe(den.id); expect(s.players).toEqual(['a', 'b', 'c', 'd']); expect(s.teams.b!.map(m => m.level)).toEqual([50, 50]);
    expect(step(s, 'e', { t: 'rd-team', team })).toBeNull(); expect(step(s, 'b', { t: 'rd-team', team: [{ species: 'nobody' }] })).toBeNull(); expect(step(s, 'b', { t: 'nonsense' })).toBeNull();
  });
  it('starts when everybody there is ready, only by the host and only while the den is open', () => {
    let s = lobby('a', 'b', 'c'); expect(startBlock(s, 'a', ['a', 'b', 'c'], now)).toContain('준비'); expect(startBlock(s, 'a', ['a'], now)).toBeNull(); s = must(must(s, 'b', { t: 'rd-ready', on: true }), 'c', { t: 'rd-ready', on: true });
    expect(startBlock(s, 'a', ['a', 'b', 'c'], den.to + 1)).toContain('닫혔'); expect(step(s, 'b', { t: 'rd-start' })).toBeNull(); expect(step(s, 'a', { t: 'rd-start' }, s.players, den.to + 1)).toBeNull();
    const f = must(s, 'a', { t: 'rd-start' }); expect(f.phase).toBe('fight'); expect(f.crew.map(c => c.who)).toEqual(['a', 'b', 'c']); expect(f.lucky).toBe(false); expect(step(f, 'a', { t: 'rd-start' })).toBeNull(); expect(step(f, 'b', { t: 'rd-ready', on: true })).toBeNull();
    // the host's odds decide: with b as the host it is b's opening that counts
    const g = raidRoomStep(s, 'b', 'b', { t: 'rd-start' } as PartyMsg, ['a', 'b', 'c'], now, () => 0.2); expect(g).toBeNull(); const h = raidRoomStep(must(s, 'a', { t: 'rd-ready', on: true }), 'b', 'b', { t: 'rd-start' } as PartyMsg, ['a', 'b', 'c'], now, () => 0.2); expect(h!.lucky).toBe(true); expect(h!.crew[0]!.who).toBe('b');
  });
  it('the result is kept with cleaned numbers, once; strangers and late words change nothing', () => {
    let s = lobby('a', 'b'); s = must(s, 'b', { t: 'rd-ready', on: true }); s = must(s, 'a', { t: 'rd-start' }); const m = s.match, deed = { score: 900, balls: 99, luck: 9, dmg: 0.4, shell: 0.2, helped: 1, dodges: 3, downs: 0 };
    expect(step(s, 'x', { t: 'rd-over', m, win: true, sec: 90, deeds: {} })).toBeNull(); expect(step(s, 'a', { t: 'rd-over', m: 'old', win: true, sec: 90, deeds: {} })).toBeNull();
    const o = must(s, 'b', { t: 'rd-over', m, win: true, sec: 90, deeds: { a: deed, b: deed, x: deed } }); expect(o.phase).toBe('lobby'); expect(Object.keys(o.last!.deeds)).toEqual(['a', 'b']); expect(o.last!.deeds.a).toMatchObject({ score: 100, balls: 12, luck: 2 }); expect(step(o, 'a', { t: 'rd-over', m, win: false, sec: 1, deeds: {} })).toBeNull();
  });
  it('leaving: a seat is free again, and a fight nobody of its crew is in is over', () => {
    let s = must(lobby('a', 'b'), 'b', { t: 'rd-ready', on: true }); s = must(s, 'a', { t: 'rd-start' }); s = hello(s, 'c'); s = must(s, 'b', { t: 'rd-bye' }); expect(s.phase).toBe('fight'); expect(step(s, 'c', { t: 'rd-gone', who: 'a' })).toBeNull(); s = must(s, 'a', { t: 'rd-bye' }); expect(s.players).toEqual(['c']); expect(s.phase).toBe('lobby');
  });
});
