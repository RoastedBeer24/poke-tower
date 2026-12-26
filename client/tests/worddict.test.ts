import { describe, expect, it } from 'vitest';
import { Rng } from '../src/game/rng';
import {
  dictOf, lookup, choOf, newRush, rushTry, placements, placeable, fits, rushHint, cellsOf, RUSH_REVEAL,
  newCrush, crushTry, crushFind, crushCleared, readPath, hamiltonian, adjacent,
  choQuestions, choAnswer, choAnswers, choBoxes, rushPay, crushPay, choPay, choAnswerPay, PAY_CAP, WORDDICT_HOWTO,
  type RushState,
} from '../src/game/games/worddict';

const rnd = (seed: number) => { const r = new Rng(seed); return () => r.next(); };

describe('포켓몬 사전: dictionaries', () => {
  it('포켓몬: base forms of the original species, the site renames, golden = legendary / mythical', () => {
    const d = dictOf('mon');
    expect(d.words.length).toBeGreaterThan(1000);
    expect(d.words.every(w => /^[가-힣]{2,}$/.test(w.w))).toBe(true);
    for (const w of ['폴리곤투', '폴리곤지', '타입널', '니드런', '피카츄', '리자몽']) expect(d.set.has(w), w).toBe(true);
    expect(d.set.has('폴리곤2')).toBe(false);
    expect(d.words.filter(w => w.w === '니드런')).toHaveLength(1);
    expect(d.set.get('뮤츠')!.gold).toBe(true);
    expect(d.set.get('프리져')!.gold).toBe(true);   // sub-legendary
    expect(d.set.get('세레비')!.gold).toBe(true);   // mythical
    expect(d.set.get('피카츄')!.gold).toBe(false);
    const gold = d.words.filter(w => w.gold).length;
    expect(gold).toBeGreaterThan(80); expect(gold).toBeLessThan(110);
    expect([...d.set.keys()].some(w => w.includes('포모나'))).toBe(false);
    // typing the original spelling counts
    expect(lookup(d, '폴리곤2')!.w).toBe('폴리곤투');
    expect(lookup(d, '폴리곤z')!.w).toBe('폴리곤지');
    expect(lookup(d, '타입:널')!.w).toBe('타입널');
    expect(lookup(d, ' 피카 츄 ')!.w).toBe('피카츄');
    expect(lookup(d, '피카')).toBeNull();
  });
  it('기술: real moves with Max Moves, no G-Max or custom moves, golden = the 35 Z-Moves', () => {
    const d = dictOf('move');
    expect(d.words.length).toBeGreaterThan(850);
    expect(d.words.every(w => /^[가-힣]{2,}$/.test(w.w))).toBe(true);
    expect(d.words.filter(w => w.gold)).toHaveLength(35);
    expect(d.set.has('다이제트')).toBe(true);
    expect(d.set.has('기충전')).toBe(true);
    expect(d.set.has('십만볼트')).toBe(true);
    expect(d.set.has('천만볼트')).toBe(true);
    expect(d.set.get('천만볼트')!.gold).toBe(true);
    expect(d.set.has('거다이편타')).toBe(false);
    expect(d.set.has('유성연타')).toBe(false); // this game's own move
    expect(lookup(d, '10만볼트')!.w).toBe('십만볼트');
    expect(lookup(d, 'hp회복')!.w).toBe('에이치피회복');
  });
  it('초성', () => {
    expect(choOf('피카츄')).toBe('ㅍㅋㅊ');
    expect(choOf('꼬부기')).toBe('ㄲㅂㄱ');
  });
});

describe('RUSH', () => {
  const blank = (w: string, dir: 'h' | 'v' = 'h'): RushState => {
    const st: RushState = { dict: 'mon', cells: {}, dirs: {}, words: [], score: 0 };
    [...w].forEach((c, k) => { const kk = dir === 'h' ? `${k},0` : `0,${k}`; st.cells[kk] = c; st.dirs[kk] = dir === 'h' ? 1 : 2; });
    st.words.push({ w, x: 0, y: 0, dir, gold: false, pts: 0 });
    return st;
  };
  it('a word must cross the last word, the other way', () => {
    const st = blank('피카츄');
    const ps = placements(st, '라이츄');
    expect(ps).toEqual([{ x: 2, y: -2, dir: 'v', fresh: 2 }]);
    expect(placements(st, '이상해씨')).toEqual([]); // no shared letter
    const r = rushTry(st, '라이츄');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.word.pts).toBe(3);
    expect(r.st.score).toBe(3);
    expect(rushTry(r.st, '라이츄')).toEqual({ ok: false, why: 'used' });
    expect(rushTry(r.st, '아무말')).toEqual({ ok: false, why: 'unknown' });
  });
  it('golden words score double; the start word scores nothing', () => {
    const st2 = blank('피츄');
    expect(rushTry(st2, '뮤츠').ok).toBe(false); // 츄 ≠ 츠: nothing to cross
    const st3 = blank('츠타호');
    const r3 = rushTry(st3, '뮤츠');
    expect(r3.ok && r3.word.pts).toBe(4);
  });
  it('no clash, no touching, no running along a word', () => {
    // 피카츄 across, 라이츄 down through 츄; then a word across must cross 라이츄 and not touch 피카츄
    const st = blank('피카츄');
    const r = rushTry(st, '라이츄');
    if (!r.ok) throw new Error('setup');
    const s = r.st;
    // 라이 at (2,-2),(2,-1). An across word through 이 at (2,-1) going right touches nothing; going left it would sit
    // right above 카 / 피: touching → refused
    expect(fits(s, '이브이', 2, -1, 'h')).not.toBeNull();
    expect(fits(s, '이브이', 0, -1, 'h')).toBeNull();
    expect(fits(s, '피이', 1, -1, 'h')).toBeNull();
    // through 라 at (2,-2): row -2 is clear of row 0 (row -1 between them stays empty beside the new letters)
    expect(fits(s, '라프라스', 2, -2, 'h')).not.toBeNull();
    // the cell after the end must be empty: ending right before an occupied cell is refused
    expect(fits(s, '카라', 1, -2, 'h')).not.toBeNull();
    // never along a word running the same way
    expect(fits(st, '카츄', 1, 0, 'h')).toBeNull();
  });
  it('random rounds keep the grid a valid crossword', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const r = rnd(seed);
      let st = newRush(seed % 2 ? 'mon' : 'move', r);
      expect(placeable(st).length).toBeGreaterThan(3);
      for (let i = 0; i < 25; i++) {
        const opts = placeable(st);
        if (!opts.length) break;
        const w = opts[Math.floor(r() * opts.length)]!;
        const t = rushTry(st, w.w);
        expect(t.ok).toBe(true);
        if (!t.ok) break;
        st = t.st;
      }
      // every placed word reads back from the grid; every maximal run of 2+ letters is a placed word
      for (const p of st.words) expect(cellsOf(p).map(k => st.cells[k]).join('')).toBe(p.w);
      const words = new Set(st.words.map(p => `${p.dir}:${p.x},${p.y}`));
      for (const k of Object.keys(st.cells)) {
        const [x, y] = k.split(',').map(Number) as [number, number];
        for (const [dir, dx, dy] of [['h', 1, 0], ['v', 0, 1]] as const) {
          if (st.cells[`${x - dx},${y - dy}`] || !st.cells[`${x + dx},${y + dy}`]) continue;
          expect(words.has(`${dir}:${x},${y}`), `run at ${k} ${dir}`).toBe(true);
        }
      }
      expect(st.score).toBe(st.words.reduce((a, p) => a + p.pts, 0));
    }
  });
  it('hints by score', () => {
    expect(rushHint(10, '피카츄', 0)).toEqual(['ㅍ', 'ㅋ', 'ㅊ']);
    expect(rushHint(10, '피카츄', RUSH_REVEAL)).toEqual(['피', 'ㅋ', 'ㅊ']);
    expect(rushHint(10, '피카츄', 99)).toEqual(['피', '카', 'ㅊ']); // never the whole word
    expect(rushHint(60, '피카츄', 99)).toEqual(['ㅍ', 'ㅋ', 'ㅊ']);
    expect(rushHint(100, '피카츄', 0)).toBeNull();
  });
});

describe('CRUSH', () => {
  it('a random Hamiltonian path', () => {
    const p = hamiltonian(7, 7, rnd(3));
    expect(new Set(p).size).toBe(49);
    for (let i = 1; i < p.length; i++) expect(adjacent(p[i - 1]!, p[i]!, 7)).toBe(true);
  });
  it('boards are full and made of dictionary words; generation is fast', () => {
    const t0 = performance.now();
    for (let seed = 1; seed <= 20; seed++) {
      const st = newCrush(seed % 2 ? 'mon' : 'move', rnd(seed));
      expect(st.cells.every(c => c !== null)).toBe(true);
      const d = dictOf(st.dict);
      for (const p of st.plan) {
        expect(d.set.has(p.w)).toBe(true);
        expect(p.path.map(i => st.cells[i]).join('')).toBe(p.w);
      }
      expect(new Set(st.plan.map(p => p.w)).size).toBe(st.plan.length);
    }
    expect(performance.now() - t0).toBeLessThan(3000);
  });
  it('spelling a word removes it; paths may cross empty cells and turn there; scoring', () => {
    // a hand-made 4x3 board
    //  피 . 카 .
    //  . . . 츄
    //  리 자 몽 .
    const N = null;
    const st = { dict: 'mon' as const, w: 4, h: 3, score: 0, found: [], plan: [],
      cells: ['피', N, '카', N, N, N, N, '츄', '리', '자', '몽', N] as (string | null)[] };
    // 피 → (1) → 카 → (3) → 츄 : 3 letters + 2 empties
    const r = crushTry(st, [0, 1, 2, 3, 7]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.letters).toBe(3); expect(r.empties).toBe(2); expect(r.pts).toBe(5);
    expect(r.st.cells[0]).toBeNull(); expect(r.st.cells[7]).toBeNull();
    // trailing empty cells don't count
    expect(readPath(st, [8, 9, 10, 11])).toMatchObject({ text: '리자몽', letters: 3, empties: 0 });
    expect(crushTry(st, [8, 9, 10, 11]).ok && (crushTry(st, [8, 9, 10, 11]) as { pts: number }).pts).toBe(3);
    // a jump is not a path; a non-word fails
    expect(crushTry(st, [0, 2]).ok).toBe(false);
    expect(crushTry(st, [8, 9]).ok).toBe(false);
    // golden x2: 뮤츠 across two empty cells
    const g = { ...st, cells: ['뮤', N, N, '츠', N, N, N, N, N, N, N, N] as (string | null)[] };
    const rg = crushTry(g, [0, 1, 2, 3]);
    expect(rg.ok && rg.pts).toBe(8);
    expect(rg.ok && crushCleared(rg.st)).toBe(true);
  });
  it('the finder finds words through empty cells, and none on a dead board', () => {
    const N = null;
    const st = { dict: 'mon' as const, w: 4, h: 3, score: 0, found: [], plan: [],
      cells: ['피', N, N, N, N, N, N, '카', N, '츄', N, N] as (string | null)[] };
    const f = crushFind(st);
    expect(f?.w).toBe('피카츄');
    expect(crushTry(st, f!.path).ok).toBe(true);
    const dead = { ...st, cells: ['피', N, N, N, N, N, N, N, N, N, N, '퓌'] as (string | null)[] };
    expect(crushFind(dead)).toBeNull();
  });
  it('played to the end by the finder, every round clears or gets stuck with points', () => {
    for (let seed = 1; seed <= 5; seed++) {
      let st = newCrush('mon', rnd(seed * 7));
      for (let i = 0; i < 100; i++) {
        const f = crushFind(st);
        if (!f) break;
        const t = crushTry(st, f.path);
        expect(t.ok).toBe(true);
        if (!t.ok) break;
        st = t.st;
      }
      expect(st.score).toBeGreaterThanOrEqual(49);
    }
  });
});

describe('초성퀴즈', () => {
  it('questions have different 초성; any word with the same 초성 is right', () => {
    const qs = choQuestions('mon', 50, rnd(5));
    expect(qs).toHaveLength(50);
    expect(new Set(qs.map(q => q.cho)).size).toBe(50);
    for (const q of qs) {
      expect(choAnswer('mon', q, q.w)?.w).toBe(q.w);
      for (const a of choAnswers('mon', q)) expect(choAnswer('mon', q, a)).not.toBeNull();
    }
    const q = { w: '피카츄', cho: 'ㅍㅋㅊ', reveal: 1 };
    expect(choAnswer('mon', q, '라이츄')).toBeNull();
    expect(choAnswer('mon', q, '피카')).toBeNull();
    expect(choBoxes(q, true, 10, 4)).toEqual(['ㅍ', 'ㅋ', 'ㅊ']);
    expect(choBoxes(q, true, 10, 5)).toEqual(['ㅍ', '카', 'ㅊ']);
    expect(choBoxes(q, false, 10, 9)).toEqual(['ㅍ', 'ㅋ', 'ㅊ']);
    expect(choBoxes(q, true, 0, 99)).toEqual(['ㅍ', 'ㅋ', 'ㅊ']); // no limit: no timed hint
  });
  it('the same seed gives the same questions', () => {
    expect(choQuestions('move', 20, rnd(9))).toEqual(choQuestions('move', 20, rnd(9)));
  });
});

describe('TP', () => {
  it('pays by score, capped', () => {
    expect(rushPay(0)).toBe(0);
    expect(rushPay(50)).toBe(350);
    expect(rushPay(1000)).toBe(PAY_CAP);
    expect(crushPay(100, false)).toBe(700);
    expect(crushPay(100, true, 30)).toBe(700 + 150 + 60);
    expect(choAnswerPay(5, 2.5, false)).toBeCloseTo(30); expect(choAnswerPay(5, 0, false)).toBeCloseTo(39); expect(choAnswerPay(5, 5, false)).toBeCloseTo(21);
    expect(choAnswerPay(10, 5, true)).toBeCloseTo(21.6);
    expect(choAnswerPay(0, 99, true)).toBe(12);
    expect(choPay(1e6)).toBe(PAY_CAP);
  });
  it('has an explanation', () => {
    expect(WORDDICT_HOWTO.length).toBeGreaterThan(3);
  });
});
