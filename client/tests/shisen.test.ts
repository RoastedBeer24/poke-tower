import { describe, expect, it } from 'vitest';
import {
  allLines, lineSeq, lineWays, makeBoard, boardAfter, joinable, joinPaths, segPaths, traceOk, clearLine, lineFor, dailySeed,
  shisenPay, isRing, at, xy, N, TRADE, SHISEN_HOWTO, type Cells, type Line,
} from '../src/game/games/shisen';
import { REGION_FORM_IDS } from '../src/game/battle/custom';
import { Rng } from '../src/game/rng';

const find = (id: string) => allLines().find(l => l.id === id);
const turns = (cells: number[]) => {
  let t = 0;
  for (let i = 2; i < cells.length; i++) {
    const [ax, ay] = xy(cells[i - 2]!), [bx, by] = xy(cells[i - 1]!), [cx, cy] = xy(cells[i]!);
    if (bx - ax !== cx - bx || by - ay !== cy - by) t++;
  }
  return t;
};

describe('진화 사천성 lines', () => {
  it('follows the guide: waypoints per step, 2-3 Pokemon, under 5 blocks, no waypoint twice', () => {
    const all = allLines();
    expect(all.length).toBeGreaterThan(300);
    for (const l of all) {
      expect(l.mons.length).toBeGreaterThanOrEqual(2);
      expect(l.mons.length).toBeLessThanOrEqual(3);
      expect(lineSeq(l).length).toBeLessThan(5);
      expect(new Set(lineWays(l)).size).toBe(lineWays(l).length);
      for (const m of l.mons) expect(REGION_FORM_IDS).not.toContain(m);
    }
    expect(find('pichu>pikachu>raichu')?.ways).toEqual([null, 'thunderstone']);
    expect(find('pichu>pikachu>raichualola')?.ways).toEqual([null, 'thunderstone']);
    expect(find('machop>machoke>machamp')?.ways).toEqual([null, TRADE]);
    expect(find('scyther>scizor')?.ways).toEqual([TRADE]); // the held Metal Coat has no block
    expect(find('scyther>kleavor')?.ways).toEqual(['blackaugurite']);
    expect(find('happiny>chansey>blissey')?.ways).toEqual(['ovalstone', null]);
    expect(find('sneasel>weavile')?.ways).toEqual(['razorclaw']);
    expect(find('kubfu>urshifu')?.ways).toEqual(['scrollofdarkness']);
    expect(find('applin>appletun')?.ways).toEqual(['sweetapple']);
    expect(find('bulbasaur>ivysaur>venusaur')?.ways).toEqual([null, null]);
    expect(all.some(l => l.mons.includes('porygon'))).toBe(false); // two trades
    // a branch per family: Eevee's eight lines share one family
    const eevee = all.filter(l => l.mons[0] === 'eevee');
    expect(eevee.length).toBe(8);
    expect(new Set(eevee.map(l => l.fam)).size).toBe(1);
  });
});

describe('paths', () => {
  const empty = (): Cells => Array(N * N).fill('');
  it('joins touching blocks directly and other blocks with at most 2 turns over empty cells', () => {
    const c = empty();
    c[at(2, 2)] = 'p:a'; c[at(3, 2)] = 'p:b';
    expect(segPaths(c, at(2, 2), at(3, 2))).toEqual([[]]);
    c[at(2, 5)] = 'p:c'; c[at(6, 7)] = 'p:d';
    const ps = segPaths(c, at(2, 5), at(6, 7));
    expect(ps.length).toBeGreaterThan(3);
    for (const p of ps) {
      expect(turns([at(2, 5), ...p, at(6, 7)])).toBeLessThanOrEqual(2);
      for (const x of p) expect(c[x]).toBe('');
    }
  });
  it('uses the corridor along one side, but not round a corner when the inside is full', () => {
    const c = empty();
    for (let y = 1; y <= 8; y++) for (let x = 1; x <= 8; x++) c[at(x, y)] = 'p:x' + x + y;
    expect(segPaths(c, at(2, 1), at(7, 1)).length).toBe(1); // up, along the top, down
    expect(segPaths(c, at(1, 3), at(3, 1))).toEqual([]); // left side to top side: 3 turns
    expect(segPaths(c, at(1, 3), at(4, 5))).toEqual([]); // shut in
  });
  it('segments of one line never share a cell', () => {
    const c = empty();
    for (let y = 1; y <= 8; y++) for (let x = 1; x <= 8; x++) c[at(x, y)] = 'p:x' + x + y;
    // blocks on the top row: each segment needs the corridor cell above the middle block, so a third block can't follow
    expect(joinPaths(c, [at(2, 1), at(5, 1)])).not.toBeNull();
    expect(joinPaths(c, [at(5, 1), at(7, 1)])).not.toBeNull();
    expect(joinPaths(c, [at(2, 1), at(5, 1), at(7, 1)])).toBeNull();
    // with the cell below the middle block open, the second segment goes round underneath
    c[at(5, 2)] = ''; c[at(6, 2)] = ''; c[at(7, 2)] = '';
    expect(joinPaths(c, [at(2, 1), at(5, 1), at(7, 1)])).not.toBeNull();
  });
  it('checks the finger followed the path: one cell may be missed, else 60%; blocks alone never pass', () => {
    const path = [1, 2, 3, 4, 5];
    expect(traceOk([7], new Set())).toBe(true); // a path of one empty cell is not checked
    expect(traceOk(path, new Set([1, 2, 3, 4]))).toBe(true);
    expect(traceOk(path, new Set([1, 2, 3]))).toBe(true); // 60%
    expect(traceOk(path, new Set([1, 2]))).toBe(false);
    expect(traceOk(path, new Set())).toBe(false);
    expect(traceOk(path, new Set(), 'loose')).toBe(false);
    expect(traceOk(path, new Set([3]), 'loose')).toBe(false);
    expect(traceOk(path, new Set([3, 4]), 'loose')).toBe(true);
  });
  it('picks the combination closest to the trace', () => {
    const c = empty();
    c[at(3, 4)] = 'p:a'; c[at(6, 4)] = 'p:b'; c[at(4, 4)] = 'p:w'; c[at(5, 4)] = 'p:w2';
    const over = [at(3, 3), at(4, 3), at(5, 3), at(6, 3)];
    const under = [at(3, 5), at(4, 5), at(5, 5), at(6, 5)];
    expect(joinPaths(c, [at(3, 4), at(6, 4)], [over])).toEqual([over]);
    expect(joinPaths(c, [at(3, 4), at(6, 4)], [under])).toEqual([under]);
    expect(joinPaths(c, [at(3, 4), at(6, 4)], [[]])).toBeNull(); // the blocks alone
  });
});

describe('boards', () => {
  const check = (seed: number) => {
    const b = makeBoard(seed);
    for (let i = 0; i < N * N; i++) expect(!!b.cells[i]).toBe(!isRing(i));
    // every line's blocks are on the board once; one line per family; no Pokemon twice
    expect(new Set(b.lines.map(l => l.fam)).size).toBe(b.lines.length);
    const keys = new Set(b.lines.flatMap(lineSeq));
    expect(keys.size).toBe(64);
    for (const k of keys) expect(b.cells.filter(x => x === k).length).toBe(1);
    // one 통신교환 used by 2-3 lines, two or more stone-like items, one of them by 3-4 lines
    const users = (w: string) => b.lines.filter(l => lineWays(l).includes(w)).length;
    expect(users(TRADE)).toBeGreaterThanOrEqual(2);
    expect(users(TRADE)).toBeLessThanOrEqual(3);
    const ways = [...new Set(b.lines.flatMap(lineWays))].filter(w => w !== TRADE);
    expect(ways.length).toBeGreaterThanOrEqual(2);
    expect(ways.some(w => users(w) >= 3 && users(w) <= 4)).toBe(true);
    return b;
  };
  it('fills the inner 8x8 with about 25-30 lines and can always be cleared, in any order', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const b = check(seed);
      expect(b.lines.length).toBeGreaterThanOrEqual(23);
      expect(b.lines.length).toBeLessThanOrEqual(31);
      // clear in random order: whatever is joinable now
      const r = new Rng(seed * 7);
      let { cells, remaining } = boardAfter(b, []);
      expect(joinable(cells, remaining).length).toBeGreaterThan(0);
      while (remaining.length) {
        const can = joinable(cells, remaining);
        expect(can.length).toBeGreaterThan(0);
        const l = r.pick(can);
        cells = clearLine(cells, l, remaining);
        remaining = remaining.filter(x => x !== l);
      }
      expect(cells.every(x => !x)).toBe(true); // the waypoints went with their last line
    }
  });
  it('a waypoint stays while a line still uses it', () => {
    const b = makeBoard(5);
    const trade = b.lines.filter(l => lineWays(l).includes(TRADE));
    let { cells, remaining } = boardAfter(b, []);
    for (let i = 0; i < trade.length; i++) {
      cells = clearLine(cells, trade[i]!, remaining);
      remaining = remaining.filter(x => x !== trade[i]);
      expect(cells.includes('w:' + TRADE)).toBe(i < trade.length - 1);
    }
  });
  it('boardAfter replays the cleared lines; lineFor reads blocks only in order', () => {
    const b = makeBoard(3);
    const { cells, remaining } = boardAfter(b, []);
    const l = joinable(cells, remaining)[0] as Line;
    const blocks = lineSeq(l).map(k => cells.indexOf(k));
    expect(lineFor(cells, blocks, remaining)).toBe(l);
    expect(lineFor(cells, blocks.slice().reverse(), remaining)).toBeNull();
    expect(lineFor(cells, blocks.slice(0, -1), remaining)).toBeNull();
    const after = boardAfter(b, [l.id]);
    expect(after.remaining.length).toBe(b.lines.length - 1);
    for (const k of lineSeq(l).filter(k => k.startsWith('p:'))) expect(after.cells.includes(k)).toBe(false);
  });
  it('the daily board is the same on every device; boards are quick to make', () => {
    const d = 20000;
    expect(makeBoard(dailySeed(d)).cells).toEqual(makeBoard(dailySeed(d)).cells);
    expect(dailySeed(d)).not.toBe(dailySeed(d + 1));
    const t = performance.now();
    for (let s = 100; s < 130; s++) makeBoard(s);
    expect((performance.now() - t) / 30).toBeLessThan(300);
  });
});

describe('pay', () => {
  it('pays by time, the daily half again', () => {
    expect(shisenPay(3 * 60000, false)).toBe(1000);
    expect(shisenPay(30 * 60000, false)).toBe(400);
    expect(shisenPay(10 * 60000, false)).toBeLessThan(1000);
    expect(shisenPay(10 * 60000, false)).toBeGreaterThan(400);
    expect(shisenPay(3 * 60000, true)).toBe(1500);
    for (let m = 1; m < 30; m++) expect(shisenPay(m * 60000, false)).toBeGreaterThanOrEqual(shisenPay((m + 1) * 60000, false));
  });
  it('has its explanation', () => {
    expect(SHISEN_HOWTO.length).toBeGreaterThan(2);
  });
});
