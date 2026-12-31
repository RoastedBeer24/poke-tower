import { describe, expect, it } from 'vitest';
import { BACK, OUT, ballStep, guide, move, newBody, onTrail, partner, topOf, wayTo, wild, type Body, type Env, type InBall, type Kind } from '../src/ui/scene/monBody';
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
      expect(far).toBeLessThan(pace > 6 ? 12 : 3.6); expect(late / n).toBeGreaterThan(0.7); expect(late / n).toBeLessThan(pace > 6 ? 6 : 2.4);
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

describe('a partner that falls behind', () => {
  const big = (x: number, y: number) => x >= 0 && x < 90 && y >= 0 && y < 9;
  const go = (pace: number, secs: number, stop: number, riding = false) => {
    const r = rng(77), b = newBody(1, 4, 0, 0, r), me = { x: 2.2, y: 4, moving: false }; let q: InBall | null = null, jump = 0, fast = 0, slowMs = 0, stillMs = 0; const seen: string[] = [];
    for (let f = 0; f < 60 * (secs + stop); f++) {
      const now: number = f * DT * 1000; me.moving = now < secs * 1000 && now > 300; if (me.moving) me.x += pace * DT; stillMs = me.moving ? 0 : stillMs + DT * 1000; slowMs = me.moving && pace > 6 ? 0 : slowMs + DT * 1000;
      const e: Env = { now, me, free: big, others: [b], rnd: r }, was: InBall | null = q; q = ballStep(q, b, e, { riding: riding && me.moving, swim: false, slowMs, stillMs }, DT); if ((q as InBall | null)?.phase !== (was as InBall | null)?.phase) seen.push((q as InBall | null)?.phase ?? 'here');
      if (q) { if (q.phase === 'out' && was?.phase !== 'out') { b.x = q.x; b.y = q.y; b.v = 0; b.trail.length = 0; } continue; }
      const px = b.x, py = b.y; partner(b, K, e, { held: false, pace, len }); move(b, K, e, DT); const d = Math.hypot(b.x - px, b.y - py); jump = Math.max(jump, d); fast = Math.max(fast, b.v);
    }
    return { b, me, seen, jump, fast };
  };
  it('a walk: always on foot, close by, and never in the ball', () => { const g = go(5, 14, 4); expect(g.seen).toEqual([]); expect(g.jump).toBeLessThan(0.14); expect(Math.hypot(g.me.x - g.b.x, g.me.y - g.b.y)).toBeLessThan(2.8); });
  it('a short run: it falls behind, comes after you at its own speed and gets there', () => { const g = go(9, 3, 5); expect(g.seen).toEqual([]); expect(g.fast).toBeLessThan(topOf(K) + 0.1); expect(g.jump).toBeLessThan(0.14); expect(Math.hypot(g.me.x - g.b.x, g.me.y - g.b.y)).toBeLessThan(2.8); });
  it('lost on a bicycle: into the ball, out again beside you once you stand', () => { const g = go(16, 4, 3, true); expect(g.seen).toEqual(['back', 'in', 'out', 'here']); expect(Math.hypot(g.me.x - g.b.x, g.me.y - g.b.y)).toBeLessThan(2.8); expect(BACK.melt + BACK.fly + OUT.toss + OUT.open + OUT.grow).toBeLessThan(2000); });
  it('follows over a ledge you leapt', () => {
    const wall = (x: number, y: number) => y !== 3 || x < 0, r = rng(4), b = newBody(3, 1, 0, 0, r), me = { x: 3, y: 2, moving: true }; b.trail.push({ x: 3, y: 2, hop: true });
    for (let f = 0; f < 240; f++) { me.moving = me.y < 5; if (me.moving) me.y = Math.min(5, me.y + 4 * DT); const e: Env = { now: f * 16.7, me, free: (x, y) => wall(x, y) || onTrail(b, x, y), others: [b], rnd: r }; partner(b, K, e, { held: false, pace: 4, len }); move(b, K, e, DT); } expect(b.y).toBeGreaterThan(3.5);
  });
});

describe('a partner comes to you, not along your footprints', () => {
  const field = (rows: string[]) => (x: number, y: number) => rows[y]?.[x] === '.';
  /** you walk `path` at `pace`; how far each of you went and where it was */
  const walk = (free: (x: number, y: number) => boolean, from: [number, number], path: [number, number][], o: { pace?: number; rest?: number; short?: (x: number, y: number) => boolean; at?: [number, number]; r?: number } = {}) => {
    const r = rng(41), kind = { ...K, r: o.r ?? K.r }, pace = o.pace ?? 5, b = newBody(o.at?.[0] ?? from[0], o.at?.[1] ?? from[1], 0, 0, r), me = { x: from[0], y: from[1], moving: true }; let i = 0, mine = 0, its = 0, after = 0; const cells = new Set<string>();
    for (let f = 0; f < 60 * 60 && after < 60 * (o.rest ?? 3); f++) { const g = path[i]; me.moving = !!g; if (g) { const dx = g[0] - me.x, dy = g[1] - me.y, d = Math.hypot(dx, dy), v = pace * DT; if (d <= v) { me.x = g[0]; me.y = g[1]; i++; } else { me.x += dx / d * v; me.y += dy / d * v; } mine += Math.min(d, v); } else after++;
      const px = b.x, py = b.y, e: Env = { now: f * DT * 1000, me, free, ...(o.short ? { short: o.short } : {}), others: [b], rnd: r }; partner(b, kind, e, { held: true, pace, len }); move(b, kind, e, DT); its += Math.hypot(b.x - px, b.y - py); expect(free(Math.round(b.x), Math.round(b.y))).toBe(true); cells.add(`${Math.round(b.x)},${Math.round(b.y)}`); }
    return { b, me, mine, its, cells, gap: Math.hypot(me.x - b.x, me.y - b.y) };
  };
  const open9 = field(Array.from({ length: 20 }, () => '.'.repeat(30)));
  it('cuts across an open place', () => { const g = walk(open9, [2, 2], [[14, 2], [14, 12]], { pace: 9 }); expect(g.mine).toBeCloseTo(22, 0); expect(g.its).toBeLessThan(19); expect(g.gap).toBeLessThan(2); });
  it('you turn round and come back: it doesn\'t go to where you turned', () => { const g = walk(open9, [2, 5], [[14, 5], [14, 7], [4, 7]], { pace: 9 }); expect(g.its).toBeLessThan(g.mine * 0.75); expect(g.gap).toBeLessThan(2); });
  const house = field(['..............', '..............', '..##########..', '..##########..', '..##########..', '..............', '..............']);
  it('goes round a house by the shorter side', () => { const g = walk(house, [1, 3], [[1, 0], [12, 0], [12, 6], [1, 6]], { pace: 16 }); expect(g.its).toBeLessThan(g.mine * 0.65); expect(g.gap).toBeLessThan(2); const w = wayTo({ now: 0, me: null, free: house, others: [], rnd: () => 0 }, 1, 1, 1, 6); expect(w!.len).toBe(5); });
  it('keeps to your way where it may not choose its own', () => { const g = walk(open9, [2, 2], [[8, 2], [8, 8]], { pace: 5, short: () => false }); expect(g.cells.has('7,2') || g.cells.has('8,2')).toBe(true); expect(g.gap).toBeLessThan(2); });
  it('on the plaza itself: always near, never stuck, whatever its size', async () => {
    const { readFileSync } = await import('node:fs'), M = JSON.parse(readFileSync('public/town/mauville.json', 'utf8')) as { w: number; h: number; walk: string[]; warps: { x: number; y: number }[]; signs: { x: number; y: number }[] };
    const shut = new Set([...M.warps, ...M.signs].map(q => `${q.x},${q.y}`)), free = (x: number, y: number) => M.walk[y]?.[x] === '1' && !shut.has(`${x},${y}`), cells: [number, number][] = []; for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) if (free(x, y)) cells.push([x, y]);
    const r = rng(7); let lost = 0, balls = 0, frames = 0, far = 0;
    for (const size of [0.25, 0.5, 0.9]) for (let run = 0; run < 8; run++) {
      const kind = { ...K, r: size }; let c = cells[Math.floor(r() * cells.length)]!, dir = 0, dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const; const me = { x: c[0], y: c[1], moving: true }, b = newBody(c[0], c[1], 0, 0, r); let q: InBall | null = null, to = c, halt = 0, stuck = 0;
      for (let f = 0; f < 60 * 40; f++) {
        if (halt > 0) { halt--; me.moving = false; } else { const dx = to[0] - me.x, dy = to[1] - me.y, d = Math.hypot(dx, dy), v = 5 * DT; me.moving = true; if (d <= v) { me.x = to[0]; me.y = to[1]; if (r() < 0.02) halt = 90; for (let t = 0; t < 12; t++) { if (t || r() < 0.15) dir = Math.floor(r() * 4); const n: [number, number] = [to[0] + dirs[dir]![0], to[1] + dirs[dir]![1]]; if (free(n[0], n[1])) { to = n; break; } } } else { me.x += dx / d * v; me.y += dy / d * v; } }
        const e: Env = { now: f * DT * 1000, me, free, others: [b], rnd: r }, was: InBall | null = q; q = ballStep(q, b, e, { riding: false, swim: false, slowMs: 9999, stillMs: 9999 }, DT); if (q && !was) balls++; if (q) { if ((q as InBall).phase === 'out') { b.x = (q as InBall).x; b.y = (q as InBall).y; b.trail.length = 0; } continue; }
        partner(b, kind, e, { held: false, pace: 5, len }); move(b, kind, e, DT); const gap = Math.hypot(me.x - b.x, me.y - b.y); frames++; far = Math.max(far, gap); if (gap > 3 && b.v < 0.2) stuck++; else stuck = 0; if (stuck === 60) lost++;
      }
    }
    if (process.env.PETSTAT) console.log({ lost, balls, frames, far }); expect(balls).toBe(0); expect(lost).toBe(0); expect(far).toBeLessThan(6);
  });
});
