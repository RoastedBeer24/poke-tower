import { describe, expect, it } from 'vitest';
import { PUZZLES, PIC_SIZES, solutionOf, clues, isDone, lineClue, picrossPay, pickPuzzle, sizeOf, type Cell } from '../src/game/games/picross';
import { makeBoard, findLines, canMove, swap, resolveStep, supportOf, typeMult, autoSupports, reshuffle, hasMove, dropRocks, ROCK, SH_FOES } from '../src/game/games/shuffle';
import { starsOf, autoTeam, athlonPay, hurdlePoints, smashPoints } from '../src/game/games/athlon';
import { MACHINE_GAMES, payOut, startPlay, blockedWhy } from '../src/game/games/common';
import { TP_SOURCES } from '../src/game/tp';
import type { Meta } from '../src/game/types';

describe('Smart Rotom games', () => {
  it('every game machine has a TP source and pays in full (no daily cap)', () => {
    expect(MACHINE_GAMES).toEqual(['picross', 'shuffle', 'pleague', 'defense', 'party', 'maze', 'maze2', 'auto', 'volley', 'athlon', 'golf', 'rhythm', 'hide']);
    const meta = { tp: 0 } as Meta;
    for (const id of MACHINE_GAMES) {
      expect(TP_SOURCES[id]).toBeTruthy();
      startPlay(meta, id);
      expect(payOut(meta, id, 99999)).toBe(99999);
      expect(blockedWhy(meta, id)).toBe('');
      startPlay(meta, id);
      expect(payOut(meta, id, 500)).toBe(500);
    }
  });
  it('picross puzzles decode to their size, keep their colours and fill in from their clues', () => {
    for (const k of ['s', 'm', 'l'] as const) expect(PUZZLES.filter(p => sizeOf(p) === k).length).toBeGreaterThan(80);
    for (const p of PUZZLES) {
      const sol = solutionOf(p);
      expect(sol.length).toBe(p.w * p.h);
      expect(Math.max(...sol)).toBeLessThanOrEqual(p.p.length);
      const c = clues(sol, p.w, p.h);
      expect(c.rows.length).toBe(p.h);
      expect(c.cols.length).toBe(p.w);
      // each clue adds up to its line's coloured cells
      for (let y = 0; y < p.h; y++) expect(c.rows[y]!.reduce((a, r) => a + r.n, 0)).toBe(sol.slice(y * p.w, y * p.w + p.w).filter(Boolean).length);
      expect(isDone(sol, sol.slice() as Cell[])).toBe(true);
      expect(isDone(sol, sol.map(v => (v ? 1 : 0)) as Cell[])).toBe(p.p.length === 1);
    }
    expect(lineClue([1, 1, 2, 0, 2, 2])).toEqual([{ n: 2, c: 1 }, { n: 1, c: 2 }, { n: 2, c: 2 }]);
    expect(sizeOf(pickPuzzle('m'))).toBe('m');
    expect(picrossPay('s', PIC_SIZES.s.time - PIC_SIZES.s.par)).toBe(840);
    expect(picrossPay('s', 0)).toBe(420); expect(picrossPay('l', PIC_SIZES.l.time - PIC_SIZES.l.par)).toBe(2100);
  });
  it('shuffle: boards start without lines, moves must make one, clears fall and refill', () => {
    const sups = ['pikachu', 'squirtle', 'charmander', 'bulbasaur'].map(supportOf);
    for (let t = 0; t < 20; t++) {
      let b = makeBoard();
      expect(findLines(b)).toEqual([]);
      b = dropRocks(reshuffle(b), 3);
      expect(b.filter(v => v === ROCK).length).toBe(3);
      if (!hasMove(b)) b = reshuffle(b);
      let moved = false;
      for (let i = 0; i < 36 && !moved; i++) for (let j = 0; j < 36 && !moved; j++) if (canMove(b, i, j)) {
        const r = resolveStep(swap(b, i, j), sups, 'gyarados', 1)!;
        expect(r.clear.damage).toBeGreaterThan(0);
        expect(r.after.every(v => v >= 0)).toBe(true);
        moved = true;
      }
      expect(moved).toBe(true);
    }
    expect(typeMult('Electric', 'gyarados')).toBe(4);
    expect(typeMult('Electric', 'garchomp')).toBe(0.25);
    expect(autoSupports('gyarados', ['jolteon', 'charizard', 'raichu'])[0]).toMatch(/jolteon|raichu/);
    expect(SH_FOES.length).toBeGreaterThan(300);
  });
  it('pokeathlon stars follow base stats', () => {
    expect(starsOf('jolteon').speed).toBe(5);
    expect(starsOf('snorlax').speed).toBe(1);
    expect(starsOf('snorlax').stamina).toBeGreaterThanOrEqual(4);
    expect(autoTeam([])).toHaveLength(3);
    expect(hurdlePoints(13)).toBe(150);
    expect(hurdlePoints(30)).toBe(0);
    expect(smashPoints(100)).toBe(150);
    expect(athlonPay(450)).toBe(405);
  });
});
