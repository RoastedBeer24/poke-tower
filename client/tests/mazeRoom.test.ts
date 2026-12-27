// 시공의 미궁 for two (ui/multi/maze.ts): who may do what in the room, and one player leaving.
import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/ui/store', () => ({ currentSlot: () => ({ meta: {} }), useGame: { getState: () => ({}) } }));
import { alone, freshMaze, link, mazeStep, onMazeState, validMaze, watchMate, type MazeState } from '../src/ui/multi/maze';
import { Guest, Host, Solo } from '../src/game/games/maze/net';
import { newRun } from '../src/game/games/maze/run';

const both = () => { let s = mazeStep(freshMaze('a', '가'), 'a', 'a', { t: 'mz-hello', name: '가', line: 'squirtle', top: 0 }, ['a', 'b'], 0)!; s = mazeStep(s, 'a', 'b', { t: 'mz-hello', name: '나', line: 'pikachu', top: 2 }, ['a', 'b'], 0)!; return s; };
const start = (s: MazeState) => mazeStep(s, 'a', 'a', { t: 'mz-start' }, ['a', 'b'], 0, () => 0.4)!;
describe('시공의 미궁 · 둘이서', () => {
  it('two at most, the host sets the difficulty up to what either has open and starts', () => {
    const s = both(); expect(s.players).toEqual(['a', 'b']); expect(validMaze(JSON.parse(JSON.stringify(s)))).toBe(true);
    expect(mazeStep(s, 'a', 'c', { t: 'mz-hello', name: '다', line: 'pikachu' }, ['a', 'b', 'c'], 0)!.players).toHaveLength(2);
    expect(mazeStep(s, 'a', 'b', { t: 'mz-asc', n: 1 }, [], 0)).toBeNull(); expect(mazeStep(s, 'a', 'a', { t: 'mz-asc', n: 3 }, [], 0)).toBeNull(); expect(mazeStep(s, 'a', 'a', { t: 'mz-asc', n: 2 }, [], 0)!.asc).toBe(2);
    expect(mazeStep(s, 'a', 'b', { t: 'mz-line', line: 'missingno' }, [], 0)).toBeNull(); expect(mazeStep(s, 'a', 'b', { t: 'mz-start' }, ['a', 'b'], 0)).toBeNull();
    expect(mazeStep(freshMaze('a', '가'), 'a', 'a', { t: 'mz-start' }, ['a'], 0)).toBeNull();
    const p = start(s); expect([p.phase, p.runner]).toEqual(['play', 'a']); expect(p.match).toBeTruthy();
    expect(mazeStep(p, 'a', 'b', { t: 'mz-line', line: 'squirtle' }, [], 0)).toBeNull(); expect(mazeStep(p, 'a', 'b', { t: 'mz-over', m: 'old' }, [], 0)).toBeNull(); expect(mazeStep(p, 'a', 'b', { t: 'mz-over', m: p.match }, [], 0)!.phase).toBe('lobby');
  });
  it('a friend whose runner is gone, or starts afresh, waits ten seconds at most', () => {
    const p = start(both()), begin = () => { link.match = ''; onMazeState(p, 'b'); const h = new Host(newRun(5, ['squirtle', 'pikachu'], 0), m => (link.drive as Guest).hear(JSON.parse(JSON.stringify(m)))); for (let i = 0; i < 30; i++) h.step({ mx: 0, my: 0 }); };
    begin(); watchMate(false, 1000); watchMate(true, 5000); watchMate(false, 9000); watchMate(false, 18000); expect(link.drive).toBeInstanceOf(Guest); watchMate(false, 19100); expect(link.drive).toBeInstanceOf(Solo);
    begin(); onMazeState(freshMaze('a', '가'), 'b'); expect(link.drive).toBeInstanceOf(Solo);
  });
  it('whoever is left goes on alone: the runner drops the friend, the friend goes on from its own copy', () => {
    const p = start(both());
    link.match = ''; onMazeState(p, 'a'); expect(link.drive).toBeInstanceOf(Host); expect(link.mate).toBe('b'); const host = link.drive as Host; expect(host.r.ps).toHaveLength(2);
    onMazeState(mazeStep(p, 'a', 'b', { t: 'mz-bye' }, ['a'], 0)!, 'a'); expect(link.mate).toBe(''); expect(link.drive).toBe(host);
    link.match = ''; onMazeState(p, 'b'); const g = link.drive as Guest; expect(g).toBeInstanceOf(Guest);
    alone(); expect(link.drive).toBeNull();   // nothing heard yet: nothing to go on with
    link.match = ''; onMazeState(p, 'b'); const h = new Host(newRun(5, ['squirtle', 'pikachu'], 0), m => (link.drive as Guest).hear(JSON.parse(JSON.stringify(m)))); for (let i = 0; i < 30; i++) h.step({ mx: 0, my: 0 });
    expect((link.drive as Guest).on).toBe(true); alone(); expect(link.drive).toBeInstanceOf(Solo); expect((link.drive as Solo).r.ps).toHaveLength(1); expect((link.drive as Solo).r.ps[0]!.line).toBe('pikachu');
  });
});
