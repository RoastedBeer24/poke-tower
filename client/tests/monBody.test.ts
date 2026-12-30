import { describe, expect, it } from 'vitest';
import { guide, move, newBody, partner, wild, type Body, type Env, type Kind } from '../src/ui/scene/monBody';
// how Pokemon with bodies go about (ui/scene/monBody.ts)
const rng = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const K: Kind = { walk: 1.1, run: 3.4, r: 0.4, quirks: ['q_a'], sleeps: true, cries: true, blinks: true }, len = () => 1, DT = 1 / 60;
const MAP = ['############', '#..........#', '#...##.....#', '#...##.....#', '#..........#', '#......#...#', '#..........#', '############'], open = (x: number, y: number) => MAP[y]?.[x] === '.';
const angle = (a: number) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
describe('Pokemon bodies', () => {
  it('wild ones go about by themselves: never into a wall, never sideways, near home, and not all the time', () => {
    for (let s = 1; s <= 12; s++) {
      const r = rng(s * 977), B = [[2, 2], [8, 3], [6, 6]].map(([x, y]) => newBody(x!, y!, 0, 0, r)), homes = B.map(b => ({ x: b.x, y: b.y })), way = B.map(() => 0), still = B.map(() => 0); let slip = 0, turned = 0;
      for (let f = 0; f < 60 * 90; f++) { const now = f * DT * 1000, env: Env = { now, me: { x: 10, y: 6, moving: false }, free: (x, y) => open(x, y) && !(x === 10 && y === 6), others: B, rnd: r };
        B.forEach((b, i) => { const px = b.x, py = b.y, h = b.h; wild(b, K, env, { home: homes[i]!, range: 4, temper: i === 1 ? 'shy' : i === 2 ? 'bold' : undefined, held: false, len }); move(b, K, env, DT); const d = Math.hypot(b.x - px, b.y - py); way[i]! += d; if (d < 0.0005) still[i]!++; if (d > 0.012 && angle(Math.atan2(-(b.x - px), b.y - py) - b.h) > 0.6) slip++; turned = Math.max(turned, angle(b.h - h)); expect(open(Math.round(b.x), Math.round(b.y)), `${s}: ${b.x},${b.y}`).toBe(true); }); }
      way.forEach((w, i) => { expect(w).toBeGreaterThan(6); expect(still[i]! / 5400).toBeGreaterThan(0.2); }); expect(slip / 16200).toBeLessThan(0.02); expect(turned).toBeLessThan(0.2);
    }
  });
  it('a partner keeps up on foot, stays on the way you went, and turns to you when you stop', () => {
    for (const pace of [5, 9]) for (let s = 1; s <= 6; s++) {
      const r = rng(s * 31 + pace), b = newBody(1, 1, 0, 0, r), me = { x: 1, y: 2, moving: false }, path: [number, number][] = [[1, 6], [9, 6], [9, 4], [6, 4], [6, 1], [2, 1], [2, 4]]; let i = 0, far = 0, late = 0, n = 0;
      const env = (now: number): Env => ({ now, me, free: open, others: [b], rnd: r });
      for (let f = 0; f < 60 * 14; f++) { const g = path[i]; if (g && f > 30) { const dx = g[0] - me.x, dy = g[1] - me.y, d = Math.hypot(dx, dy), v = pace * DT; me.moving = true; if (d <= v) { me.x = g[0]; me.y = g[1]; i++; } else { me.x += dx / d * v; me.y += dy / d * v; } } else me.moving = false;
        const e = env(f * DT * 1000); partner(b, K, e, { held: false, pace, len }); move(b, K, e, DT); expect(open(Math.round(b.x), Math.round(b.y))).toBe(true); if (me.moving && f > 90) { const d = Math.hypot(me.x - b.x, me.y - b.y); far = Math.max(far, d); late += d; n++; } }
      expect(far).toBeLessThan(pace > 6 ? 5 : 3.6); expect(late / n).toBeGreaterThan(0.7); expect(late / n).toBeLessThan(pace > 6 ? 3.2 : 2.4);
      let facing = 0; for (let f = 0; f < 60 * 3; f++) { const e = env(14000 + f * DT * 1000); partner(b, K, e, { held: true, pace, len }); move(b, K, e, DT); if (f > 120 && angle(Math.atan2(-(me.x - b.x), me.y - b.y) - b.h) < 0.3) facing++; } expect(facing).toBeGreaterThan(50);
    }
  });
  it('a hop comes down again, and a body asked to stand stands', () => {
    const r = rng(5), b: Body = newBody(2, 1, 0, 0, r), e: Env = { now: 0, me: null, free: open, others: [], rnd: r }; b.vz = 2.6; let top = 0; for (let f = 0; f < 120; f++) { move(b, K, { ...e, now: f * 16 }, DT); top = Math.max(top, b.z); } expect(top).toBeGreaterThan(0.1); expect(b.z).toBe(0); expect(b.v).toBe(0);
  });
});
describe('two on one way', () => {
  it('pass each other instead of standing nose to nose', () => {
    const r = rng(9), a = newBody(2, 4, 0, 0, r), b = newBody(9, 4, 0, 0, r); a.goal = { x: 9, y: 4, v: 1.4, near: 0.2 }; b.goal = { x: 2, y: 4, v: 1.4, near: 0.2 }; let near = 9;
    for (let f = 0; f < 60 * 8; f++) { const e: Env = { now: f * 16.7, me: null, free: open, others: [a, b], rnd: r }; move(a, K, e, DT); move(b, K, e, DT); near = Math.min(near, Math.hypot(a.x - b.x, a.y - b.y)); }
    expect(a.goal).toBeNull(); expect(b.goal).toBeNull(); expect(a.x).toBeGreaterThan(8.5); expect(b.x).toBeLessThan(2.5); expect(near).toBeGreaterThan(0.25);
  });
});

it('one that is moved by the town walks while it goes and stands when it stands', () => {
  const r = rng(3), b = newBody(1, 1, 0, 0, r); for (let f = 1; f <= 60; f++) guide(b, K, { now: f * 16.7, me: null, free: open, others: [], rnd: r }, 1 + f / 60 * 2, 1, -Math.PI / 2, DT);
  expect(b.walk).toBeGreaterThan(0.8); expect(b.h).toBeCloseTo(-Math.PI / 2, 1); expect(b.x).toBeCloseTo(3, 5); const t = b.t; for (let f = 61; f <= 120; f++) guide(b, K, { now: f * 16.7, me: null, free: open, others: [], rnd: r }, 3, 1, -Math.PI / 2, DT); expect(b.walk).toBeLessThan(0.05); expect(b.t).toBeCloseTo(t + 1, 1);
});
