// 시공의 미궁 숙련 기록 (game/games/maze/records.ts): what is noted for each hero, once a run, on both players' saves, over two devices and from older saves.
import { describe, expect, it } from 'vitest';
import { HEROES } from '../src/game/games/maze/boons';
import { RUN_ZONES } from '../src/game/games/maze/foes';
import { backfillHeroes, FULL, heroRec, noteStart, REC_FINALS, REC_HEROES } from '../src/game/games/maze/records';
import { cleanRun, deeper, newRun, noteRoom, noteWin, openHeroes, STEPS, type Run } from '../src/game/games/maze/run';
import { mergeSaves } from '../src/game/saveSync';
import { compactSave } from '../src/game/saveSize';
import type { Meta } from '../src/game/types';

const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
/** A run that has just beaten its 최종 보스. */
function won(seed: number, lines: string[], asc = 0, time = 1200, sp = 'mew'): Run { const r = newRun(seed, lines, asc); r.zone = RUN_ZONES - 1; r.path = [0, 1, 2, 3]; r.step = STEPS - 1; r.gate = { kind: 'final' }; r.room = `final:${sp}`; r.cleared = true; r.gates = []; r.state = 'won'; r.time = time; return r; }
const play = (m: Meta, r: Run, i = 0, line = r.ps[i]!.line) => { noteStart(m, r.id, line); noteRoom(m, r, i, 1); noteWin(m, r, i); };
const merged = (o: Meta, a: Meta, b: Meta) => mergeSaves({ meta: o } as never, { meta: a } as never, { meta: b } as never).slot.meta as Meta;

describe('시공의 미궁: 영웅별 숙련 기록', () => {
  it('a run entered, its rooms and its win go to the hero played, whatever its starting moves', () => {
    const m = {} as Meta, r = won(5, ['riolu:2'], 2, 900.4); play(m, r, 0, 'riolu:2');
    expect(heroRec(m, 'riolu')).toEqual({ runs: 1, wins: 1, room: FULL, top: 3, t: 900, deep: 0, duo: 0, fin: ['mew'] }); expect(heroRec(m, 'riolu:1').wins).toBe(1); expect(heroRec(m, 'ralts')).toMatchObject({ runs: 0, wins: 0, room: 0 });
    expect(m.maze!.start).toBe('riolu:2'); expect(m.maze!.runs).toBe(1); expect(m.maze!.clears).toBe(1); expect(m.maze!.best).toBe(FULL);
    play(m, won(6, ['riolu'], 1, 1500, 'kyogre')); expect(heroRec(m, 'riolu')).toMatchObject({ runs: 2, wins: 2, top: 3, t: 900, fin: ['mew', 'kyogre'] });
    const lost = newRun(7, ['ralts'], 0); noteStart(m, 7, 'ralts'); lost.zone = 1; lost.step = 2; noteRoom(m, lost, 0, 3); expect(heroRec(m, 'ralts')).toMatchObject({ runs: 1, wins: 0, room: STEPS + 3, t: 0, top: 0 });
  });
  it('a run counts once: told twice, read back from the device, or begun anew in the room after a reload', () => {
    const m = {} as Meta, r = won(9, ['bulbasaur']); expect(noteStart(m, 9, 'bulbasaur')).toBe(true); expect(noteStart(m, 9, 'bulbasaur')).toBe(false); noteRoom(m, r, 0, 1); expect(noteWin(m, r, 0)).toBe(true); expect(noteWin(m, r, 0)).toBe(false);
    const again = cleanRun(copy({ ...r, state: 'room' }))!; expect(again.id).toBe(9); again.state = 'won'; expect(noteWin(m, again, 0)).toBe(false); expect(heroRec(m, 'bulbasaur')).toMatchObject({ runs: 1, wins: 1 }); expect(m.maze!.clears).toBe(1);
    deeper(r); noteRoom(m, r, 0, 1); expect(r.endless).toBeTruthy(); const q = heroRec(m, 'bulbasaur'); expect(q.wins).toBe(1); expect(q.deep).toBeGreaterThan(0); expect(q.deep).toBe(m.maze!.deep); expect(q.room).toBe(FULL);
  });
  it('two players: each save keeps its own hero', () => {
    const r = won(12, ['charmander', 'gastly'], 1), a = {} as Meta, b = {} as Meta; play(a, r, 0); play(b, r, 1);
    expect(Object.keys(a.maze!.by!)).toEqual(['charmander']); expect(Object.keys(b.maze!.by!)).toEqual(['gastly']); expect(heroRec(b, 'gastly')).toMatchObject({ runs: 1, wins: 1, duo: 1, top: 2 });
  });
  it('two devices: runs and wins add up, bests stay bests', () => {
    const o = {} as Meta; play(o, won(20, ['ralts'], 0, 1000)); const a = copy(o), b = copy(o); play(a, won(21, ['ralts'], 1, 1300, 'kyogre')); play(b, won(22, ['ralts'], 0, 800, 'groudon')); play(b, won(23, ['aron'], 0, 700));
    const m = merged(o, a, b); expect(heroRec(m, 'ralts')).toMatchObject({ runs: 3, wins: 3, top: 2, t: 800 }); expect(new Set(heroRec(m, 'ralts').fin)).toEqual(new Set(['mew', 'kyogre', 'groudon'])); expect(heroRec(m, 'aron').wins).toBe(1); expect(m.maze!.clears).toBe(4);
  });
  it('older saves: a hero that got through has at least one win, never counted twice', () => {
    const m = { maze: { heroes: ['ralts', 'riolu'], clears: 5, runs: 9, best: FULL, top: 3, finals: ['mew'] } } as Meta; backfillHeroes(m); const once = copy(m); backfillHeroes(m); expect(m).toEqual(once);
    expect(heroRec(m, 'ralts')).toMatchObject({ runs: 1, wins: 1, room: FULL, top: 1, fin: [] }); expect(m.maze!.clears).toBe(5);
    const one = { maze: { heroes: ['ralts'], clears: 4, runs: 9, best: FULL, top: 3, finals: ['mew', 'kyogre'], duo: 1 } } as Meta; backfillHeroes(one); expect(heroRec(one, 'ralts')).toMatchObject({ runs: 4, wins: 4, top: 3, duo: 1, fin: ['mew', 'kyogre'] });
    const a = copy(m), b = copy(m); play(a, won(31, ['ralts'])); play(b, won(32, ['ralts'])); expect(heroRec(merged(m, a, b), 'ralts')).toMatchObject({ runs: 3, wins: 3 });
    play(m, won(33, ['aron'])); backfillHeroes(m); expect(heroRec(m, 'aron').wins).toBe(1); const none = {} as Meta; backfillHeroes(none); expect(none.maze).toBeUndefined();
  });
  it('bounded: only real numbers and names, a line a hero', () => {
    const by: Record<string, unknown> = { 'bad id!': { runs: 3 }, ralts: { runs: 2, wins: 0, t: NaN, top: 'x', junk: 5, fin: ['mew', 'mew', 7, ...Array.from({ length: 400 }, (_, i) => 'a' + i)] }, riolu: { wins: 0 } }; for (let i = 0; i < 200; i++) by['x' + i] = { runs: 1 };
    const s = { meta: { maze: { by } } } as never as { meta: Meta }; compactSave(s as never); const g = s.meta.maze!.by!; expect(Object.keys(g).length).toBeLessThanOrEqual(REC_HEROES); expect(g['bad id!']).toBeUndefined(); expect(g.riolu).toBeUndefined(); expect(Object.keys(g.ralts!).sort()).toEqual(['fin', 'runs']); expect(g.ralts!.fin!.length).toBe(REC_FINALS); expect(REC_HEROES).toBeGreaterThanOrEqual(HEROES.length);
    const once = copy(s); compactSave(s as never); expect(s).toEqual(once);
  });
  it('a record only: it opens nothing and a run never reads it', () => {
    const by = { ralts: { runs: 99, wins: 99, top: 6 } }; expect(openHeroes({ maze: { by } } as never).length).toBe(openHeroes({} as never).length);
  });
});
