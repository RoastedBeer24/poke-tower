import { describe, expect, it } from 'vitest';
import {
  DOKU_CLUES, choOf, clearMarksFor, conflicts, countLayouts, dokuDailySeed, dokuMon, dokuMons, dokuPay, isSolved, makeDoku, monsOfPair, pairCode,
  pairHints, pairLimit, pairName, searchMons, typeDone, unitsOf, type DokuSize,
} from '../src/game/games/pokedoku';
import { TYPES } from '../src/game/dex';

const T = (name: string) => TYPES.indexOf(name);

describe('포케도쿠', () => {
  it('knows the dual-type Pokemon the site counts: 144 pairs exist, the 9 missing ones', () => {
    const pairs = new Set(dokuMons().map(m => m.pair));
    expect(pairs.size).toBe(144);
    const missing = [['Normal', 'Ice'], ['Normal', 'Bug'], ['Normal', 'Rock'], ['Normal', 'Steel'], ['Fire', 'Fairy'], ['Ice', 'Poison'], ['Ground', 'Fairy'], ['Bug', 'Dragon'], ['Rock', 'Ghost']];
    for (const [a, b] of missing) expect(monsOfPair(pairCode(T(a!), T(b!)))).toEqual([]);
    // the site's examples: one Pokemon only
    expect(monsOfPair(pairCode(T('Bug'), T('Ghost'))).map(m => m.id)).toEqual(['shedinja']);
    expect(monsOfPair(pairCode(T('Electric'), T('Psychic'))).map(m => m.id)).toEqual(['raichualola']);
    expect(monsOfPair(pairCode(T('Dragon'), T('Fairy'))).map(m => m.id)).toEqual(['altariamega']);
    expect(monsOfPair(pairCode(T('Fire'), T('Ice'))).map(m => m.id)).toEqual(['darmanitangalarzen']);
    // forms of one species with the same types are one entry; no fan-made Megas or 포모나 forms
    const ids = new Set(dokuMons().map(m => m.id));
    expect(ids.has('kyurem') && !ids.has('kyuremblack') && !ids.has('kyuremwhite')).toBe(true);
    expect(ids.has('empoleonmega') || ids.has('flygonmega') || ids.has('musharnapomona')).toBe(false);
    expect(dokuMons().every(m => m.types[0] !== m.types[1])).toBe(true);
  });

  it('makes boards with the site\'s clue counts whose type layout is the only one', () => {
    for (const n of [3, 6, 9] as DokuSize[]) {
      for (let s = 1; s <= (n === 9 ? 4 : 8); s++) {
        const b = makeDoku(n, s * 1013);
        expect(b.types.length).toBe(n === 9 ? 18 : n * 2);
        expect(b.pairs.length).toBe(n * n);
        const clues = b.clue.filter(Boolean).length;
        expect(clues).toBeGreaterThanOrEqual(DOKU_CLUES[n]);
        expect(clues).toBeLessThanOrEqual(DOKU_CLUES[n] + (n === 9 ? 6 : 3));
        // every unit has every board type exactly once in the answer
        const { units } = unitsOf(n);
        for (const u of units) {
          const ts = u.flatMap(i => [Math.floor(b.pairs[i]! / 18), b.pairs[i]! % 18]).sort((x, y) => x - y);
          expect(ts).toEqual(b.types);
        }
        // a pair at most once (3x3) / twice, never more often than it has Pokemon; answer Pokemon distinct and of their pair
        const uses = new Map<number, number>();
        for (const p of b.pairs) uses.set(p, (uses.get(p) ?? 0) + 1);
        for (const [p, k] of uses) { expect(k).toBeLessThanOrEqual(Math.min(pairLimit(n), monsOfPair(p).length)); }
        expect(new Set(b.answer).size).toBe(n * n);
        b.answer.forEach((id, i) => expect(dokuMon(id)!.pair).toBe(b.pairs[i]));
        // unique from the clues
        expect(countLayouts(n, b.types, b.pairs.map((p, i) => (b.clue[i] ? p : -1)), 2, 1e7)).toBe(1);
        expect(isSolved(b, b.answer)).toBe(true);
      }
    }
  });

  it('makes boards fast and the same for the same seed (dailies)', () => {
    const t = performance.now();
    const a = makeDoku(9, dokuDailySeed(20000, 9));
    expect(performance.now() - t).toBeLessThan(2000);
    expect(makeDoku(9, dokuDailySeed(20000, 9))).toEqual(a);
    expect(dokuDailySeed(20000, 6)).not.toBe(dokuDailySeed(20000, 9));
    expect(dokuDailySeed(20001, 6)).not.toBe(dokuDailySeed(20000, 6));
  });

  it('marks conflicts, accepts any Pokemon of the right pair and refuses the same Pokemon twice', () => {
    const b = makeDoku(3, 77);
    const cells: (string | null)[] = b.answer.slice();
    // swap one non-clue cell for another Pokemon of its pair when there is one: still solved
    const i = b.clue.findIndex((c, k) => !c && monsOfPair(b.pairs[k]!).length > 1);
    if (i >= 0) { cells[i] = monsOfPair(b.pairs[i]!).find(m => m.id !== b.answer[i])!.id; expect(isSolved(b, cells)).toBe(true); }
    // the same Pokemon twice is a conflict
    const two = b.answer.slice(); const j = b.clue.findIndex(c => !c), k = b.clue.findIndex((c, x) => !c && x !== j);
    two[k] = two[j]!;
    expect(conflicts(b, two).has(j) && conflicts(b, two).has(k)).toBe(true);
    expect(isSolved(b, two)).toBe(false);
    // a type twice in a row: both cells conflict (cell 1 takes cell 0's Pokemon's pair partner from another row)
    expect(conflicts(b, b.answer).size).toBe(0);
    for (const t of b.types) expect(typeDone(b, b.answer, t)).toBe(true);
    const r0: (string | null)[] = b.answer.slice(); r0[1] = null;
    const clash = monsOfPair(b.pairs[0]!).find(m => m.id !== b.answer[0]);
    if (clash && !b.clue[1]) {
      r0[1] = clash.id;
      expect(conflicts(b, r0).has(0) && conflicts(b, r0).has(1)).toBe(true);
      expect(isSolved(b, r0)).toBe(false);
      expect(typeDone(b, r0, clash.types[0])).toBe(false);
    }
  });

  it('clears notes of a placed Pokemon\'s types in its units', () => {
    const b = makeDoku(6, 5);
    const cells: (string | null)[] = b.clue.map((c, i) => (c ? b.answer[i]! : null));
    const marks = cells.map(() => b.types.map(() => 1));
    const at = b.clue.findIndex(c => !c);
    const id = b.answer[at]!;
    const cleared = clearMarksFor(b, cells, marks, at, id);
    expect(marks[at]!.every(v => v === 0)).toBe(true);
    const ks = dokuMon(id)!.types.map(t => b.types.indexOf(t));
    const { units, of } = unitsOf(6);
    const near = new Set(of[at]!.flatMap(u => units[u]!));
    marks.forEach((m, i) => {
      if (i === at || cells[i]) return;
      for (const k of ks) expect(m[k]).toBe(near.has(i) ? 0 : 1);
    });
    expect(cleared.length).toBeGreaterThan(0);
  });

  it('searches by Korean / English name and 초성, prefix first, only Pokemon of board types', () => {
    expect(choOf('피카츄')).toBe('ㅍㅋㅊ');
    const b = makeDoku(9, 3);
    const r = searchMons(b, '리자');
    expect(r[0]!.name.startsWith('리자')).toBe(true);
    expect(searchMons(b, 'ㄹㅈㅁ').some(m => m.id === 'charizard')).toBe(true);
    expect(searchMons(b, 'chariz').some(m => m.id === 'charizard')).toBe(true);
    expect(searchMons(b, '라이츄').some(m => m.id === 'raichualola')).toBe(true);
    expect(searchMons(b, 'ㄱ').length).toBeLessThanOrEqual(12);
    const small = makeDoku(3, 9);
    for (const m of searchMons(small, 'ㄱ', 999)) expect(m.types.every(t => small.types.includes(t))).toBe(true);
  });

  it('lists pair hints for the board', () => {
    const b = makeDoku(9, 1);
    const h = pairHints(b);
    expect(h.none.map(pairName)).toContain('노말·얼음');
    expect(h.none.length).toBe(9);
    expect(h.one.every(([, ms]) => ms.length === 1)).toBe(true);
    expect(h.two.every(([, ms]) => ms.length === 2)).toBe(true);
    expect(pairHints(makeDoku(3, 2)).two).toEqual([]);
  });

  it('pays by size and time, dailies a quarter more', () => {
    expect(dokuPay(3, 120, false)).toBe(280);
    expect(dokuPay(9, 1500, false)).toBe(3500);
    expect(dokuPay(9, 1500, true)).toBe(4375);
    expect(dokuPay(6, 99999, false)).toBe(700);
    expect(dokuPay(6, 15 * 60, false)).toBe(1400 - 5 * 56);
    expect(dokuPay(6, 5 * 60, false)).toBe(1400 + 5 * 56);
  });
});
