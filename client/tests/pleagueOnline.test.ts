// 퍼즐리그 · 친구와 대전: the lobby / result rules (ui/multi/pleague.ts leagueStep) and what a board sends
import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/ui/save', () => ({ updateSlot: () => undefined }));
vi.mock('../src/ui/social', () => ({ setCurrentRoom: () => undefined }));
import { leagueStep, type LeagueState } from '../src/ui/multi/pleague';
import { cleanView, newPl, tickPl, viewOf } from '../src/game/games/pleague';

const st = (): LeagueState => ({ players: ['a'], names: { a: 'A' }, mons: {}, phase: 'lobby', match: '', seed: 0, wins: {}, v: 0 });
const two = () => leagueStep(st(), 'a', 'b', { t: 'pz-hello', name: 'B', mon: 'pikachu' }, ['a', 'b'])!;
describe('퍼즐리그 online', () => {
  it('a friend sits down, a third only watches, the host starts', () => {
    const s = two();
    expect(s.players).toEqual(['a', 'b']); expect(s.mons.b).toBe('pikachu');
    expect(leagueStep(s, 'a', 'c', { t: 'pz-hello', name: 'C' }, ['a', 'b', 'c'])!.players).toEqual(['a', 'b']);
    expect(leagueStep(s, 'a', 'b', { t: 'pz-start' }, ['a', 'b'])).toBeNull();
    expect(leagueStep(s, 'a', 'a', { t: 'pz-start' }, ['a'])).toBeNull();
    const p = leagueStep(s, 'a', 'a', { t: 'pz-start' }, ['a', 'b'])!;
    expect(p.phase).toBe('play'); expect(p.match).toBeTruthy();
  });
  it('over, quit, gone and leaving end it once, for the other player', () => {
    const p = leagueStep(two(), 'a', 'a', { t: 'pz-start' }, ['a', 'b'])!;
    expect(leagueStep(p, 'a', 'a', { t: 'pz-over', m: 'old' }, [])).toBeNull();
    const e = leagueStep(p, 'a', 'a', { t: 'pz-over', m: p.match }, [])!;
    expect(e).toMatchObject({ phase: 'end', winner: 'b', wins: { b: 1 } });
    expect(leagueStep(e, 'a', 'b', { t: 'pz-over', m: p.match }, [])).toBeNull();
    expect(leagueStep(p, 'a', 'b', { t: 'pz-quit', m: p.match }, [])).toMatchObject({ winner: 'a', why: 'quit' });
    expect(leagueStep(p, 'a', 'a', { t: 'pz-drop', who: 'b' }, [])).toMatchObject({ winner: 'a', why: 'drop', players: ['a'] });
    expect(leagueStep(p, 'a', 'b', { t: 'pz-drop', who: 'a' }, [])).toBeNull();
    expect(leagueStep(p, 'a', 'b', { t: 'pz-bye' }, [])).toMatchObject({ winner: 'a', players: ['a'] });
  });
  it('a view goes over the wire whole and small, junk is refused', () => {
    const b = newPl(5, { speed: 30 });
    for (let i = 0; i < 200; i++) tickPl(b);
    const v = viewOf(b), wire = JSON.stringify(v);
    expect(wire.length).toBeLessThan(700);
    expect(cleanView(JSON.parse(wire))).toEqual(v);
    for (const bad of [null, {}, { ...v, cells: v.cells.slice(1) }, { ...v, cells: v.cells.map(() => 99) }, { ...v, cx: 9 }, { ...v, blocks: [[1, 9, 0, 6, 1]] }]) expect(cleanView(bad)).toBeNull();
  });
});
