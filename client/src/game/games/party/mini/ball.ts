// 큰 공 축구: a ball far bigger than who plays it. One who leans on it moves it at a crawl, two side by side roll it twice as fast; a tackle gives it a kick, two tackles at almost the same moment a mighty one. First to three goals, or more when the time is up; a draw goes on for a last quarter
// of a minute. The knack: it is not where the ball is but which side of it one stands on; push off its middle to turn it; and plant oneself in its way (b) to send it back; whoever is tackled is off the ball for a moment.
import { bump, can, clamp, inBox, knock, luck, move, pose, range, sec, seat, tapA, tell, toward, turnTo, walk, type Base, type Input, type Mem, type MiniDef } from '../core';

/** the field: half its length and depth, how far its corners are cut, half a goal's mouth, how deep a goal is */
export const LX = 186, LY = 94, CUT = 34, MOUTH = 42, DEEP = 30, BALL = 18, GOALS = 3, REST = sec(2.2);
export interface Big { x: number; y: number; z: number; vx: number; vy: number; vz: number }
export interface Soccer extends Base { b: Big; sc: [number, number]; /** a goal: when, whose, who touched it last */ at: number; won: number; by: number; last: number; /** the first whistle after a goal */ go: number; ds: number[]; hold: number[]; /** the last tackle on the ball: when, by whom */ tk: [number, number]; own: number[]; /** pushing now */ pu: number[]; extra: number; n1: number; /** how long the ball has been stuck between both sides */ jam: number }
const HOME: readonly [number, number][] = [[62, -30], [92, 34]];
const line = (s: Soccer) => { const c = [0, 0]; s.g.forEach((g, k) => { const t = s.tm[k]!, p = HOME[c[t]!++ % 2]!; Object.assign(g, { x: t ? p[0] : -p[0], y: t ? -p[1] : p[1], z: 0, vx: 0, vy: 0, vz: 0, st: s.n, f: t ? Math.PI : 0 }); }); };
/** the ball against the field's edge; true = it struck it hard */
function edge(b: Big) { const r = BALL, in0 = Math.abs(b.y) < MOUTH - r * 0.55; let hit = 0; const wall = (nx: number, ny: number, d: number) => { const o = b.x * nx + b.y * ny - (d - r); if (o <= 0) return; b.x -= nx * o; b.y -= ny * o; const v = b.vx * nx + b.vy * ny; if (v > 0) { hit = Math.max(hit, v); b.vx -= nx * v * 1.62; b.vy -= ny * v * 1.62; } };
  wall(0, 1, LY); wall(0, -1, LY); const past = Math.abs(b.x) > LX - 3; if (!in0 && !past) { wall(1, 0, LX); wall(-1, 0, LX); } if (past) { if (Math.abs(b.y) > MOUTH - r) { b.y = Math.sign(b.y) * (MOUTH - r); b.vy *= -0.4; } const q = LX + DEEP - r; if (Math.abs(b.x) > q) { b.x = Math.sign(b.x) * q; b.vx *= -0.3; } } else { const q = Math.SQRT1_2, d = (LX + LY - CUT) * q; for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) wall(i * q, j * q, d); } return hit; }
const def: MiniDef<Soccer> = {
  id: 'ball', name: '큰 공 축구', kind: '2v2', secs: 90, goal: '커다란 공을 상대 골대에 밀어 넣으세요!',
  keys: { move: '걷기 · 공 밀기', a: '몸통 박치기', b: '버티기' }, btn: { a: '박치기', b: '버티기' },
  tips: ['둘이 나란히 밀면 공이 훨씬 빨리 굴러가요!', '박치기로 공을 차거나 상대를 밀어내요. 둘이 함께하면 엄청난 슛!', '버티고 있으면 굴러온 공을 튕겨 내요. 골대 앞에서 써 보세요.', '3골 먼저 넣으면 이겨요. 비기면 잠깐 연장전!'],
  init: b => { const s: Soccer = { ...b, b: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }, sc: [0, 0], at: 0, won: 0, by: 0, last: -1, go: 0, ds: b.g.map(() => 0), hold: b.g.map(() => 0), tk: [-99, -1], own: b.g.map(() => 0), pu: b.g.map(() => 0), extra: 0, n1: b.lim - sec(15), jam: 0 }; seat(s, s.g.map(() => ({ x: 0, y: 0 }))); line(s); return s; },
  step: (s, I) => {
    const b = s.b;
    if (s.at && s.n >= s.at + REST) { if (Math.max(...s.sc) >= GOALS || s.extra) { s.end = s.n; return; } s.at = 0; s.go = s.n + 40; Object.assign(b, { x: 0, y: 0, z: 60, vx: 0, vy: 0, vz: 0 }); s.last = -1; line(s); tell(s, 'kick'); }
    if (s.n === s.n1 && !s.at) { if (s.sc[0] !== s.sc[1]) { s.end = s.n; return; } s.extra = s.n; tell(s, 'extra'); }
    const run = s.n >= s.go && !s.at;
    s.g.forEach((g, k) => { let i = I[k]!; if (!run && !s.at) i = { ...i, x: 0, y: 0, a: false, b: false }; const on = can(s, g); s.hold[k] = on && i.b && g.z < 1 ? s.hold[k]! + 1 : 0; s.pu[k] = 0;
      if (on && tapA(g, i) && s.n >= s.ds[k]! + 52 && !s.hold[k]) { s.ds[k] = s.n; const a = i.x || i.y ? Math.atan2(i.y, i.x) : g.f; g.f = a; g.vx = Math.cos(a) * 250; g.vy = Math.sin(a) * 250; pose(s, g, 'attack', true); tell(s, 'tackle', k, g.x, g.y); }
      const dash = s.n - s.ds[k]! < 15; if (s.hold[k]) { g.vx *= 0.7; g.vy *= 0.7; if (i.x || i.y) g.f = Math.atan2(i.y, i.x); pose(s, g, 'charge'); } else if (!dash) walk(s, g, i, { speed: 100, grip: 0.22 });
      move(g); const lim = Math.abs(g.y) < MOUTH - 9 ? LX + DEEP - 8 : LX - 7; inBox(g, -lim, -LY + 7, lim, LY - 7); if (Math.abs(g.x) > LX - 7) g.y = clamp(g.y, -MOUTH + 9, MOUTH - 9); else { const o = Math.abs(g.x) + Math.abs(g.y) - (LX + LY - CUT - 9); if (o > 0) { g.x -= Math.sign(g.x) * o / 2; g.y -= Math.sign(g.y) * o / 2; } } });
    bump(s, 9, 0.7);
    // who leans on the ball, strikes it, stands in its way
    let push = 0; s.g.forEach((g, k) => { const dx = b.x - g.x, dy = b.y - g.y, d = Math.hypot(dx, dy) || 0.1, m = BALL + 8; if (d > m + 1.5 || b.z > 20 || s.at) return; const nx = dx / d, ny = dy / d, i = I[k]!, lean = can(s, g) && run ? i.x * nx + i.y * ny : 0, o = Math.max(0, m - d);
      if (s.hold[k]) { b.x += nx * o; b.y += ny * o; const v = b.vx * nx + b.vy * ny; if (v < 0) { b.vx -= nx * v * 1.75; b.vy -= ny * v * 1.75; if (v < -26) { tell(s, 'block', k, g.x + nx * 9, g.y + ny * 9); g.st = s.n + 3; } touch(s, k); } return; }
      if (s.n - s.ds[k]! < 15 && s.ds[k]! > 0 && s.own[k] !== s.ds[k]) { s.own[k] = s.ds[k]!; const mate = s.tk[1] >= 0 && s.tk[1] !== k && s.tm[s.tk[1]] === s.tm[k] && s.n - s.tk[0] < 16, p = mate ? 230 : 140; s.tk = [s.n, k]; const ax = nx * 0.75 + Math.cos(g.f) * 0.25, ay = ny * 0.75 + Math.sin(g.f) * 0.25; b.vx = b.vx * 0.5 + ax * p; b.vy = b.vy * 0.5 + ay * p; b.vz = mate ? 115 : 56; g.vx = -nx * 60; g.vy = -ny * 60; g.st = s.n + 10; s.ds[k] = s.n - 15; s.own[k] = s.ds[k]!; tell(s, mate ? 'super' : 'boot', k, g.x + nx * 9, g.y + ny * 9); touch(s, k); return; }
      g.x -= nx * o * 0.75; g.y -= ny * o * 0.75; b.x += nx * o * 0.25; b.y += ny * o * 0.25; if (lean > 0.25) { b.vx += (nx * 0.8 + i.x * 0.2) * lean * 0.98; b.vy += (ny * 0.8 + i.y * 0.2) * lean * 0.98; push++; s.pu[k] = 1; touch(s, k); const v = g.vx * nx + g.vy * ny, w = Math.max(26, b.vx * nx + b.vy * ny); if (v > w) { g.vx -= nx * (v - w); g.vy -= ny * (v - w); } }
      const v = b.vx * nx + b.vy * ny; if (v < -105 && g.st <= s.n) { knock(s, g, -nx, -ny, 130, 22, 40); tell(s, 'run', k, g.x, g.y); } else if (v < 0 && lean <= 0.25) { b.vx -= nx * v * 0.25; b.vy -= ny * v * 0.25; g.vx -= nx * -v * 0.5; g.vy -= ny * -v * 0.5; } });
    // a tackle into somebody of the other side knocks him off the ball
    s.g.forEach((g, k) => { if (s.n - s.ds[k]! >= 15 || !s.ds[k] || s.at) return; s.g.forEach((o, j) => { if (s.tm[j] === s.tm[k] || o.st > s.n || Math.hypot(o.x - g.x, o.y - g.y) > 19) return; if (s.hold[j]) { knock(s, g, g.x - o.x, g.y - o.y, 140, 20, 30); tell(s, 'block', j, o.x, o.y); } else { knock(s, o, o.x - g.x, o.y - g.y, 165, 34, 60); tell(s, 'run', j, o.x, o.y); } s.ds[k] = s.n - 15; }); });
    // stuck between them: it springs away by itself, back toward the middle of the field
    s.jam = push && Math.hypot(b.vx, b.vy) < 20 ? s.jam + 1 : Math.max(0, s.jam - 2); if (s.jam > 100 && !s.at) { s.jam = 0; const a = Math.atan2(-b.y * 1.4, -b.x * 0.3) + range(s, -0.7, 0.7), v = 110 + Math.abs(b.y) * 0.5; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.vz = 150; s.g.forEach(g => { if (Math.hypot(g.x - b.x, g.y - b.y) < 36) knock(s, g, g.x - b.x, g.y - b.y, 90, 22, 50); }); tell(s, 'spring', b.x, b.y); }
    if (push && s.n % 14 === 0) tell(s, 'roll', push, b.x, b.y);
    b.vz -= 460 / 60; b.z += b.vz / 60; if (b.z <= 0) { if (b.vz < -60) tell(s, 'thud', Math.round(-b.vz), b.x, b.y); b.z = 0; b.vz = b.vz < -60 ? -b.vz * 0.42 : 0; } const k = b.z > 1 ? 0.996 : 0.988; b.vx *= k; b.vy *= k; b.x += b.vx / 60; b.y += b.vy / 60; const h = edge(b); for (const q of ['x', 'y', 'vx', 'vy', 'vz'] as const) b[q] ||= 0; s.g.forEach(g => (g.f ||= 0)); if (h > 34) tell(s, 'wall', Math.round(h), b.x, b.y);
    if (!s.at && run && Math.abs(b.x) > LX + 4) { const t = b.x > 0 ? 0 : 1; s.sc[t]!++; s.at = s.n; s.won = t; s.by = s.last; tell(s, 'goal', t, s.last, b.x, b.y); s.g.forEach((g, i) => { if (s.tm[i] === t) pose(s, g, 'hop', true); }); }
  },
  after: s => { const b = s.b; b.vx *= 0.96; b.vy *= 0.96; b.x += b.vx / 60; b.y += b.vy / 60; edge(b); s.g.forEach(g => { g.vx *= 0.85; g.vy *= 0.85; move(g); }); },
  bot: (s, me, lv, m: Mem): Input => {
    const g = s.g[me]!, b = s.b, o: Input = { x: 0, y: 0, a: false, b: false }, side = s.tm[me]!, F = side ? -1 : 1; if (s.at || s.n < s.go) return o;
    const pal = s.g.findIndex((_, k) => k !== me && s.tm[k] === side), p = pal >= 0 ? s.g[pal]! : g; if (m.t === undefined || s.n > m.t) { m.t = s.n + [38, 22, 10][lv]! + luck(m) * 14; m.e = (luck(m) - 0.5) * [30, 14, 6][lv]!; const mine = Math.hypot(b.x - g.x, b.y - g.y), his = Math.hypot(b.x - p.x, b.y - p.y); m.near = mine < his ? 1 : 0; const own = b.x * F < -60; m.def = own && !m.near && b.vx * F < 30 && luck(m) < [0.25, 0.5, 0.8][lv]! ? 1 : 0; m.idle = luck(m) < [0.22, 0.08, 0][lv]! ? 1 : 0; }
    if (m.idle) return o;
    // in the mouth of one's own goal: stand in its way
    if (m.def) { const x = -F * (LX - 26), y = clamp(b.y + b.vy * 0.5, -MOUTH + 12, MOUTH - 12), d = toward(g, x, y, 5); o.x = d.x; o.y = d.y; if (Math.hypot(b.x - g.x, b.y - g.y) < 58 && b.vx * F < -20 && Math.abs(b.y - g.y) < 24) { o.b = true; o.x = F * 0.2; o.y = 0; } return o; }
    // behind the ball, seen from the goal it should go into; two stand side by side
    const gx = F * (LX + 12), gy = clamp(b.y * 0.3, -14, 14), a = Math.atan2(gy - b.y, gx - b.x), w = pal >= 0 && !m.near ? 1 : 0, up = p.y < g.y ? 1 : -1, off = w ? up * 0.5 : -up * 0.26, c = a + Math.PI + off * -F, R = BALL + 7, tx = b.x + Math.cos(c) * R, ty = b.y + Math.sin(c) * R + m.e!, rel = Math.atan2(g.y - b.y, g.x - b.x), da = turnTo(0, c - rel, 9), dist = Math.hypot(g.x - b.x, g.y - b.y);
    if (Math.abs(da) > 0.75 && dist < BALL + 34) { const s1 = Math.sign(da), r = Math.max(BALL + 13, dist - 1), q = rel + s1 * 0.6, d = toward(g, clamp(b.x + Math.cos(q) * r, -LX + 8, LX - 8), clamp(b.y + Math.sin(q) * r, -LY + 8, LY - 8), 1); o.x = d.x; o.y = d.y; return o; }
    if (Math.abs(da) <= 0.75 && dist < BALL + 13) { o.x = Math.cos(a) * 0.7 + (b.x - g.x) / dist * 0.4; o.y = Math.sin(a) * 0.7 + (b.y - g.y) / dist * 0.4; const l = Math.max(1, Math.hypot(o.x, o.y)); o.x /= l; o.y /= l; const beside = Math.hypot(b.x - p.x, b.y - p.y) < BALL + 14 && (b.x - p.x) * F > 0; if (s.n > s.ds[me]! + 70 && Math.abs(da) < 0.4 && ((s.tk[1] === pal && s.n - s.tk[0] < 12 && luck(m) < [0.1, 0.3, 0.7][lv]!) || luck(m) < (beside ? [0.008, 0.02, 0.045] : [0.006, 0.013, 0.028])[lv]!)) o.a = true; return o; }
    { const q = s.g.findIndex((v, j) => s.tm[j] !== side && Math.hypot(v.x - g.x, v.y - g.y) < 34 && Math.hypot(v.x - b.x, v.y - b.y) < BALL + 14); if (q >= 0 && s.n > s.ds[me]! + 80 && luck(m) < [0.01, 0.03, 0.08][lv]!) { const v = s.g[q]!, e = Math.hypot(v.x - g.x, v.y - g.y) || 1; return { x: (v.x - g.x) / e, y: (v.y - g.y) / e, a: true, b: false }; } }
    const d = toward(g, tx, ty, 3); o.x = d.x; o.y = d.y; return o;
  },
  score: s => s.g.map((_, k) => { const t = s.tm[k]!; return s.sc[t]! + (s.sc[0] === s.sc[1] ? clamp(s.b.x / LX, -1, 1) * (t ? -1 : 1) * 0.1 : 0); }),
  show: (s, k) => `${s.sc[s.tm[k]!]!}골`,
};
const touch = (s: Soccer, k: number) => { s.last = k; };
export default def;
