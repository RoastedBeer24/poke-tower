// 포켓몬 퍼즐리그 (game/games/pleague.ts)
import { describe, expect, it } from 'vitest';
import { FLASH, HOLD, PL_H, PL_W, POP, RIVALS, S, at, blocksOf, chainGarbage, comboGarbage, cpuInput, heightOf, newCpu, newPl, resolveFlat, sendTo, speedAt, tickPl, type PlBoard, type PlEvent } from '../src/game/games/pleague';

/** rows from the top down, '.' empty, 1-6 colours */
function board(rows: string[]): PlBoard {
  const b = newPl(1, { speed: 1e9 });
  b.a.fill(null);
  rows.slice().reverse().forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') b.a[y * PL_W + x] = { c: +ch, s: S.Idle, t: 0 }; }));
  return b;
}
const run = (b: PlBoard, n: number, f?: (i: number) => object) => { const ev: PlEvent[] = []; const out: { w: number; h: number }[] = []; for (let i = 0; i < n; i++) { ev.push(...tickPl(b, f?.(i))); out.push(...b.out); } return { ev, out }; };

describe('퍼즐리그', () => {
  it('starts with no line ready, on any seed', () => {
    for (let s = 1; s < 40; s++) { const b = newPl(s); expect(run(b, 40).ev.filter(e => e.k === 'clear')).toEqual([]); }
  });
  it('three in a line clear; four send a block', () => {
    const b = board(['1.....', '21....', '13....']);
    b.cx = 0; b.cy = 1;
    const r = run(b, 200, i => (i === 0 ? { swap: true } : {}));
    expect(r.ev.filter(e => e.k === 'clear')).toMatchObject([{ combo: 3, chain: 1 }]);
    expect(r.out).toEqual([]);
    expect(heightOf(b)).toBe(2);
    const c = board(['..1...', '11211.']); c.cx = 2; c.cy = 1;
    const d = board(['..1...', '11.11.']);
    expect(run(d, 200).out).toEqual([{ w: 4, h: 1 }]);
    void c;
  });
  it('a panel moved over a hole falls', () => {
    const b = board(['1.....', '2.....']); b.cx = 0; b.cy = 1;
    run(b, 60, i => (i === 0 ? { swap: true } : {}));
    expect(at(b, 1, 0)?.c).toBe(1); expect(at(b, 0, 1)).toBeNull();
  });
  it('what falls on a clear and clears again is a chain, sent as a whole-row block', () => {
    const b = board(['2.....', '1.....', '1.....', '122...']);
    // the 1s stand on column 0: 1,1,1 clear → 2 falls beside 2 2
    const r = run(b, 400);
    expect(r.ev.filter(e => e.k === 'clear').map(e => e.chain)).toEqual([1, 2]);
    expect(r.out).toEqual([{ w: 6, h: 1 }]);
    expect(b.chain).toBe(1); expect(b.best).toBe(2);
    // the same clears one after the other without falling: no chain
    const c = board(['1.....', '1.....', '1.222.']);
    expect(run(c, 400).ev.filter(e => e.k === 'clear')).toMatchObject([{ combo: 6, chain: 1 }]);
  });
  it('a block falls whole, rests, and turns into panels row by row when a clear touches it', () => {
    const b = board(['11.1..', '23232.']);
    sendTo(b, { w: 6, h: 2 }, 5);
    run(b, 60);
    expect(blocksOf(b)).toMatchObject([{ x: 0, y: 2, w: 6, h: 2, s: S.Idle }]);
    b.cx = 2; b.cy = 1;
    const r = run(b, FLASH + 3 * POP + 200, i => (i === 0 ? { swap: true } : {}));
    expect(r.ev.find(e => e.k === 'clear')).toMatchObject({ combo: 3, n: 1 });
    const g = blocksOf(b);
    expect(g).toHaveLength(1); expect(g[0]!.h).toBe(1);
    expect(b.a.filter(c => c?.c).length).toBeGreaterThanOrEqual(5 + 1 + 6 - 6);
  });
  it('rises, and is over when it stays at the top', () => {
    const b = newPl(3, { speed: 10 });
    let n = 0;
    while (!b.over && n < 5000) { tickPl(b); n++; }
    expect(b.over).toBe(true); expect(n).toBeGreaterThan(HOLD);
    const c = newPl(3, { speed: 1e9 }), h = heightOf(c);
    run(c, 30, i => (i === 0 ? { raise: true } : {}));
    expect(heightOf(c)).toBe(h + 1);
  });
  it('garbage tables', () => {
    expect(comboGarbage(3)).toEqual([]); expect(comboGarbage(7)).toEqual([{ w: 6, h: 1 }]); expect(chainGarbage(1)).toEqual([]); expect(chainGarbage(4)).toEqual([{ w: 6, h: 3 }]);
    expect(speedAt(600, 60)).toBeLessThan(600);
    const f = new Int8Array(PL_W * PL_H); f.set([1, 1, 1]); expect(resolveFlat(f)).toEqual([3, 1, 3, 0]);
  });
  it('nothing floats, no panel is lost: the board stays sound under the computer player', () => {
    const b = newPl(11, { speed: 260 }), cpu = newCpu(RIVALS[7]!.skill, 5);
    for (let i = 0; i < 12000 && !b.over; i++) {
      if (i % 900 === 899) sendTo(b, { w: 3 + (i % 4), h: 1 });
      tickPl(b, cpuInput(b, cpu));
      for (let y = 1; y < PL_H; y++) for (let x = 0; x < PL_W; x++) { const c = at(b, x, y); if (c?.c && c.s === S.Idle && c.land === undefined) expect(!!at(b, x, y - 1)).toBe(true); }
    }
    expect(b.cleared).toBeGreaterThan(100);
  });
  it('the same seed and input play the same', () => {
    const go = () => { const b = newPl(7, { speed: 200 }), c = newCpu(RIVALS[4]!.skill, 9); for (let i = 0; i < 3000; i++) tickPl(b, cpuInput(b, c)); return JSON.stringify([b.score, b.a]); };
    expect(go()).toBe(go());
  });
  it('later rivals are stronger', () => {
    const duel = (i: number, j: number, seed: number) => {
      const p = [newPl(seed), newPl(seed + 100)], c = [newCpu(RIVALS[i]!.skill, seed), newCpu(RIVALS[j]!.skill, seed + 1)];
      for (let f = 0; f < 60 * 420; f++) {
        for (const k of [0, 1]) { p[k]!.speed = speedAt(420, f / 60); tickPl(p[k]!, cpuInput(p[k]!, c[k]!)); }
        p[0]!.out.forEach(g => sendTo(p[1]!, g)); p[1]!.out.forEach(g => sendTo(p[0]!, g));
        if (p[0]!.over || p[1]!.over) return p[1]!.over && !p[0]!.over ? 0 : 1;
      }
      return -1;
    };
    const rate = (i: number, j: number) => { let w = 0; for (let s = 1; s <= 8; s++) if (duel(i, j, s * 31) === 0) w++; return w; };
    expect(rate(4, 0)).toBeGreaterThanOrEqual(6);
    expect(rate(9, 4)).toBeGreaterThanOrEqual(6);
  });
});
