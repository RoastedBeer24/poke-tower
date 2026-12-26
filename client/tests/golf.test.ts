// 찌리리공 골프: every hole can be played, its par is what a careful player needs, and the ball never leaves the ground it may be on.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { GOLF_PAR } from '../src/game/achievements';
import { freshGolf, golfRank, golfStepRoom, golfTick, HOLE_MS, SHOW_MS, type GolfState } from '../src/game/games/golfRoom';
import { COURSES, GF_H, GF_W, GOLF_PAR_PAY, golfPay, groundAt, maxStrokes, newBall, parOf, playOut, scoreName, type Ball, type Hole } from '../src/game/games/golf';

/** Steps from every cell to the cup (around walls and water, through the Abra). */
function field(h: Hole): Map<number, number> {
  // Steps to the cup cell by cell; `blocked` = nothing but a wall or water there.
  const id = (x: number, y: number) => y * 100 + x, d = new Map([[id(...h.cup), 0]]), q: [number, number][] = [h.cup];
  while (q.length) {
    const [x, y] = q.shift()!, n = d.get(id(x, y))!;
    const next: [number, number][] = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
    for (const w of h.warps ?? []) { if (w[0] === x && w[1] === y) next.push([w[2], w[3]]); if (w[2] === x && w[3] === y) next.push([w[0], w[1]]); }
    for (const [a, b] of next) if (!d.has(id(a, b)) && !'#~'.includes(groundAt(h, a + 0.5, b + 0.5))) { d.set(id(a, b), n + 1); q.push([a, b]); }
  }
  return d;
}
/** The fewest strokes a patient player finds (a beam search over many shots). */
function solve(h: Hole, angles = 60, powers = [0.12, 0.2, 0.3, 0.42, 0.56, 0.72, 0.88, 1], beam = 5): number {
  const f = field(h), far = (b: Ball) => f.get(Math.floor(b.y) * 100 + Math.floor(b.x)) ?? 999;
  let now = [newBall(h)];
  for (let s = 1; s <= 9; s++) {
    const next: Ball[] = [];
    for (const from of now) for (let a = 0; a < angles; a++) for (const p of powers) {
      const b = { ...from, strokes: 0 };
      playOut(h, b, (a / angles) * Math.PI * 2 + s * 0.013, p, (a % 5) * 0.4);
      if (b.in) return s;
      if (b.strokes === 1) next.push(b);
    }
    next.sort((x, y) => far(x) - far(y));
    now = [];
    for (const b of next) { if (now.every(o => Math.hypot(o.x - b.x, o.y - b.y) > 1)) now.push(b); if (now.length >= beam) break; }
  }
  return 99;
}
describe('찌리리공 골프', () => {
  const all = COURSES.flatMap(c => c.holes.map(h => ({ c, h })));
  it.runIf(process.env.GOLFPAR)('par: writes the pars', () => {
    const pars: Record<string, number> = {};
    for (const { h } of all) { const n = solve(h); pars[h.name] = n >= 99 ? 99 : Math.max(2, Math.min(6, n + 1)); console.log(h.name, n); }
    const data = JSON.parse(readFileSync('src/data/golf.json', 'utf8'));
    for (const c of data) for (const h of c.holes) h.par = pars[h.name];
    writeFileSync('src/data/golf.json', JSON.stringify(data));
  }, 300_000);
  it('27 holes, all of them within reach of their par', () => {
    expect(COURSES.map(c => c.holes.length)).toEqual([9, 9, 9]);
    for (const { c, h } of all) {
      expect(h.rows.length === GF_H * 2 && h.rows.every(r => r.length === GF_W * 2), h.name).toBe(true);
      expect('#~'.includes(groundAt(h, h.tee[0] + 0.5, h.tee[1] + 0.5)) || '#~'.includes(groundAt(h, h.cup[0] + 0.5, h.cup[1] + 0.5)), h.name).toBe(false);
      expect(h.par, h.name).toBeGreaterThanOrEqual(2);
      expect(existsSync(`public/golf/${h.pic}.png`), h.pic).toBe(true);
      // the kerb shuts the hole in: the outermost cells are never open
      expect(h.rows[0]!.includes('.') || h.rows.at(-1)!.includes('.') || h.rows.some(r => r[0] !== '#' || r.at(-1) !== '#'), h.name).toBe(false);
      expect(solve(h, 40, [0.2, 0.32, 0.5, 0.75, 1], 4), `${c.name} ${h.name}`).toBeLessThanOrEqual(h.par);
    }
  }, 120_000);
  it('a ball always comes to rest on open ground, and too many strokes end the hole', () => {
    for (const { h } of all) {
      const b = newBall(h);
      for (let i = 0; i < 40 && !b.in && !b.out; i++) { playOut(h, b, i * 2.4, 0.3 + (i % 8) * 0.1, i); expect('#~'.includes(groundAt(h, b.x, b.y)), `${h.name} ${b.x} ${b.y}`).toBe(false); }
      expect(b.in || (b.out && b.strokes === maxStrokes(h)), h.name).toBe(true);
    }
  });
  it('names and pay', () => {
    expect([scoreName(1, 3), scoreName(2, 3), scoreName(3, 3), scoreName(5, 3)]).toEqual(['홀인원!!', '버디!', '파', '더블 보기']);
    for (const c of COURSES) { expect(golfPay(c.id, 0)).toBe(GOLF_PAR_PAY[c.id]); expect(golfPay(c.id, -3)).toBeGreaterThan(golfPay(c.id, 0)); expect(golfPay(c.id, 45)).toBeGreaterThan(0); }
  });
  it('the par the achievements use', () => { for (const c of COURSES) expect(GOLF_PAR[c.id]).toBe(parOf(c)); });
  it('friends: all on one hole, on when all are done or the time is up, the fewest strokes win', () => {
    const here = ['a', 'b', 'c'], step = (s: GolfState, from: string, d: Record<string, unknown> & { t: string }, now = 0) => golfStepRoom(s, 'a', from, d, here, now) ?? s;
    let s = freshGolf('a', 'A');
    s = step(s, 'b', { t: 'gf-hello', name: 'B', ball: 1 }); s = step(s, 'c', { t: 'gf-hello', name: 'C' });
    expect(golfStepRoom(s, 'a', 'b', { t: 'gf-start' }, here, 0)).toBeNull();
    s = step(s, 'a', { t: 'gf-course', id: 'trail' }); s = step(s, 'a', { t: 'gf-start' });
    for (let h = 0; h < 9; h++) {
      const t0 = s.until - HOLE_MS;
      expect(s.phase).toBe('play'); expect(s.hole).toBe(h);
      expect(golfStepRoom(s, 'a', 'a', { t: 'gf-done', m: 'old', hole: h, n: 3 }, here, t0)).toBeNull();
      s = step(s, 'a', { t: 'gf-done', m: s.match, hole: h, n: 3 }, t0); s = step(s, 'b', { t: 'gf-done', m: s.match, hole: h, n: 2 }, t0);
      if (h < 5) expect(s.phase).toBe('play');
      if (h === 4) s = step(s, 'a', { t: 'gf-gone', who: 'c' }, t0);                                    // c left for good: nobody waits
      if (h < 4) { expect(golfTick(s, here, t0 + 1000)).toBeNull(); s = golfTick(s, here, s.until)!; } // c never finishes: the clock
      expect(s.phase).toBe('show'); expect(s.scores.c![h]).toBe(maxStrokes(COURSES[1]!.holes[h]!));
      expect(golfTick(s, here, s.until - 1)).toBeNull();
      s = golfTick(s, here, s.until)!;
    }
    expect(s.phase).toBe('end'); expect(SHOW_MS).toBeGreaterThan(2000);
    expect(golfRank(s).map(r => [r.p, r.n, r.place])).toEqual([['b', 18, 1], ['a', 27, 2], ['c', expect.any(Number), 3]]);
  });
});
