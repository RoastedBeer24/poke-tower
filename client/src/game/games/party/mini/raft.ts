// 급류 뗏목: four rafts down a jungle river, to the east. The middle runs fast and is full of rocks, the edges are slow and safe. The knack: who rides close behind another in his wake, or slips past a rock by a hair, gathers strokes for a spurt.
import { can, clamp, HZ, luck, pose, sec, tapA, tell, bump, type Base, type Input, type Mem, type MiniDef } from '../core';

export const LEN = 5440, WIDE = 92, GO = 60;
/** [x, y, r, kind (0-2 rocks, 3 = a trunk that drifts from side to side), its beat] */ export type Rock = [number, number, number, number, number];
export interface Course { rocks: Rock[]; pads: [number, number][] }
export interface Raft extends Base { /** the course's seed */ k: number; /** strokes gathered, 0-3 */ e: number[]; /** spurting until */ bo: number[]; /** a fast patch carries it until */ pa: number[]; /** arrived (tick) */ fi: number[]; /** in whose wake (0 = nobody's, else seat + 1) */ wk: number[]; /** can't strike a rock again until */ sf: number[] }
let made: { k: number; c: Course } | null = null;
/** the course out of its seed: the same on every device */
export function course(k: number): Course { if (made?.k === k) return made.c; let r = k; const f = () => { r = (r + 0x6d2b79f5) | 0; let t = Math.imul(r ^ (r >>> 15), 1 | r); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, rocks: Rock[] = [], pads: [number, number][] = [];
  let x = 400, n = 0; while (x < LEN - 170) { const u = x / LEN, q = f(), y = (v: number) => Math.round(v); if (q < 0.5) rocks.push([y(x), y((f() - 0.5) * 120), 10 + Math.floor(f() * 5), Math.floor(f() * 3), 0]); else if (q < 0.74) { const c = (f() - 0.5) * 76, g = 28 + f() * 8; rocks.push([y(x), y(c - g), 12, 0, 0], [y(x + (f() - 0.5) * 20), y(c + g), 13, 1, 0]); if (n++ % 2 === 0) pads.push([y(x + 6), y(c)]); } else if (q < 0.88 && u > 0.2) { rocks.push([y(x), 0, 11, 3, Math.round(f() * 400)]); x += 40; } else { for (let i = 0; i < 3; i++) rocks.push([y(x + i * 34), y((i - 1) * 31 * (q < 0.94 ? 1 : -1) + (f() - 0.5) * 8), 10 + i, i, 0]); x += 60; } x += 118 - u * 34 + f() * 40; }
  for (let i = 0; i < 6; i++) { const px = 700 + i * 720 + Math.round(f() * 200), py = Math.round((f() - 0.5) * 140); if (!rocks.some(o => Math.abs(o[0] - px) < 42 && (o[3] === 3 || Math.abs(o[1] - py) < 34))) pads.push([px, py]); } return (made = { k, c: { rocks, pads } }).c; }
export const rockY = (o: Rock, n: number) => (o[3] === 3 ? Math.sin((n + o[4]) / 62) * 58 : o[1]);
/** the river's own speed */ export const stream = (y: number) => 76 + 60 * (1 - clamp(y / WIDE, -1, 1) ** 2);
const def: MiniDef<Raft> = {
  id: 'raft', name: '급류 뗏목', kind: 'ffa', secs: 70, goal: '뗏목을 타고 가장 먼저 강어귀에 닿으세요!',
  keys: { move: '위아래로 물길 고르기', a: '힘껏 젓기 (모은 노 하나를 써요)' }, btn: { a: '젓기' },
  tips: ['강 가운데는 빠르지만 바위가 많고, 가장자리는 느리지만 안전해요.', '다른 뗏목 바로 뒤의 물살을 타면 빨라지고 노도 금방 모여요.', '앞사람과 멀어질수록 물살이 밀어 주고 노도 저절로 모여요. 끝까지 포기하지 마세요!', '바위 옆을 아슬아슬하게 스치면 노가 하나 모여요. 하얀 물살을 타면 쑥 나아가요.'],
  init: b => { const n = b.g.length, z = () => Array(n).fill(0) as number[], s: Raft = { ...b, k: (b.r ^ 0x51ab37) | 0, e: Array(n).fill(1) as number[], bo: z(), pa: z(), fi: z(), wk: z(), sf: z() }; s.g.forEach((g, i) => { g.x = 0; g.y = (i - (n - 1) / 2) * 42; g.f = 0; }); return s; },
  step: (s, I) => {
    const c = course(s.k), lead = Math.max(...s.g.map(g => g.x));
    s.g.forEach((g, k) => { const i = I[k]!, fin = s.fi[k]! > 0;
      if (tapA(g, i) && can(s, g) && s.e[k]! >= 1 && s.n >= s.bo[k]! - 8 && !fin) { s.e[k]!--; s.bo[k] = s.n + sec(0.95); pose(s, g, 'attack', true); tell(s, 'row', k, g.x, g.y); }
      // whose wake
      let w = 0; if (!fin) s.g.forEach((o, j) => { const dx = o.x - g.x; if (j !== k && dx > 16 && dx < 104 && Math.abs(o.y - g.y) < 13) w = j + 1; }); if (w && !s.wk[k]) tell(s, 'wake', k, g.x, g.y); s.wk[k] = w;
      const behind = clamp((lead - g.x) / 360, 0, 1), was = Math.floor(s.e[k]!); s.e[k] = Math.min(3, s.e[k]! + (w ? 0.62 : 0.075 + (fin ? 0 : behind * 0.3)) / HZ); if (Math.floor(s.e[k]!) > was) tell(s, 'oar', k, g.x, g.y);
      const back = behind * 40, hit = s.n < g.st, want = fin ? 26 : hit ? 34 : stream(g.y) + i.x * 14 + back + (w ? 30 : 0) + (s.n < s.bo[k]! ? 82 : 0) + (s.n < s.pa[k]! ? 66 : 0);
      g.vx += (want - g.vx) * (s.n < s.bo[k]! ? 0.09 : 0.05); g.vy += ((hit || fin ? 0 : i.y * 100) - g.vy) * 0.13; const x0 = g.x; g.x += g.vx / HZ; g.y += g.vy / HZ; if (Math.abs(g.y) > WIDE) { g.y = clamp(g.y, -WIDE, WIDE); g.vy *= -0.3; } g.f = Math.abs(i.y) > 0.3 && !fin ? Math.atan2(i.y * 0.7, 1) : 0;
      if (!hit && s.n > g.a0 + 22) pose(s, g, 'idle');
      // rocks: struck, or passed by a hair
      if (!fin) for (const o of c.rocks) { const dx = o[0] - g.x; if (dx > 60 || dx < -40) continue; const y = rockY(o, s.n), d = Math.hypot(dx, y - g.y), R = o[2] + 9; if (d < R && s.n >= s.sf[k]!) { const ux = (g.x - o[0]) / (d || 1), uy = (g.y - y) / (d || 1); g.vx = -52 + ux * 20; g.vy = (uy || 0.3) * 120; g.st = s.n + 27; s.sf[k] = s.n + 40; s.bo[k] = 0; s.pa[k] = 0; pose(s, g, 'hurt', true); tell(s, 'crash', k, o[0], y); } else if (d < R - 2) { const uy = g.y >= y ? 1 : -1; g.y += uy * 1.6; } else if (x0 <= o[0] && g.x > o[0] && Math.abs(g.y - y) < R + 9 && s.n >= s.sf[k]! && s.e[k]! < 3) { s.e[k] = Math.min(3, s.e[k]! + 1); tell(s, 'graze', k, g.x, g.y); } }
      if (!fin) for (const p of c.pads) if (Math.abs(p[0] - g.x) < 15 && Math.abs(p[1] - g.y) < 15 && s.n >= s.pa[k]! - 40) { if (s.n >= s.pa[k]!) tell(s, 'pad', k, g.x, g.y); s.pa[k] = s.n + sec(0.9); }
      if (!fin && g.x >= LEN) { s.fi[k] = s.n; tell(s, 'home', k, s.fi.filter(v => v).length); }
    });
    bump(s, 10.5, 0.85); s.g.forEach(g => { g.f = g.f || 0; });
    const got = s.fi.filter(v => v), first = Math.min(...got, 1e9); if (got.length >= s.g.length - (s.g.length > 2 ? 0 : 1) || s.n > first + sec(6)) s.end = s.n;
  },
  after: s => s.g.forEach(g => { g.vx += (24 - g.vx) * 0.05; g.vy *= 0.94; g.x += g.vx / HZ; g.y = clamp(g.y + g.vy / HZ, -WIDE, WIDE); }),
  bot: (s, me, lv, m: Mem): Input => {
    const g = s.g[me]!, o: Input = { x: 1, y: 0, a: false, b: false }, c = course(s.k); if (s.fi[me]) return o; m.y ??= g.y;
    // the best line ahead: fast water, away from what lies in it, in another's wake
    if (s.n >= (m.u ?? 0)) { m.u = s.n + [30, 22, 10][lv]!; const see = [115, 135, 185][lv]!, v = Math.max(70, g.vx); let q = -1e9; for (let y = -86; y <= 86; y += 6) { let p = stream(y) * [0.5, 0.8, 1][lv]! - Math.abs(y - g.y) * 0.45 + luck(m) * [22, 14, 4][lv]!; for (const r of c.rocks) { const dx = r[0] - g.x; if (dx < -8 || dx > see) continue; const yy = rockY(r, s.n + dx / v * HZ * [0.35, 0.6, 1][lv]!), gap = Math.abs(yy - y) - r[2] - 9, t = 1 - dx / see * 0.55, mid = Math.min(Math.abs(yy - (g.y + (y - g.y) * Math.min(1, dx / v * 1.4))), Math.abs(yy - y)) - r[2] - 9; if (gap < [1, 3, 3][lv]!) p -= 190 * t; else if (gap < 9 && lv === 2) p += 9; else if (gap < 8) p -= 20 * t; if (mid < 1 && dx < 90) p -= 60 * t; }
        for (const e of c.pads) { const dx = e[0] - g.x; if (dx > 0 && dx < see && Math.abs(e[1] - y) < 9) p += [16, 26, 44][lv]!; } if (lv > 0) s.g.forEach((e, k) => { const dx = e.x - g.x; if (k !== me && dx > 18 && dx < 150 && Math.abs(e.y - y) < 9) p += [8, 16, 30][lv]!; }); if (p > q) { q = p; m.y = y; } } }
    const d = m.y! - g.y - g.vy * 0.1; o.y = clamp(d / 9, -1, 1); const clear = !c.rocks.some(r => r[0] - g.x > 0 && r[0] - g.x < [70, 110, 130][lv]! && Math.abs(rockY(r, s.n + 20) - m.y!) < r[2] + 11);
    if (s.e[me]! >= (lv === 2 ? 1 : 1.5) && clear && s.n > s.bo[me]! && Math.abs(d) < 12 && luck(m) < [0.014, 0.02, 0.09][lv]!) o.a = !g.ba; return o;
  },
  score: s => s.g.map((g, k) => (s.fi[k] ? 1e5 - s.fi[k]! : Math.round(g.x))), show: (s, me) => (s.fi[me] ? '도착' : `${Math.min(99, Math.max(0, Math.floor(s.g[me]!.x / LEN * 100)))}%`),
  record: { of: (s, me) => (s.fi[me] ? Math.round(s.fi[me]! / 6) / 10 : 99.9), text: n => (n >= 99 ? '완주 못 함' : `${n.toFixed(1)}초`), lower: true },
};
export default def;
