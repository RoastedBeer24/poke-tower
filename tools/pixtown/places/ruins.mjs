// 고대 유적: a temple under the desert's sand. A pillared hall behind a low door, stairs up to the altar whose shrine door leads to the sky pillar, a store room of jars and standing stones in the west,
// and in the east a room whose floor fell into the great hollow below (a rope goes down). Rock rises to the north only: nothing stands between the camera and a floor.
import { blend, clamp, col, land, MAT, mix, N, nz, P, rand, stairs, step } from '../land.mjs'; import { Sketch } from '../design.mjs';
const T = blend(col('sand'), col('bone'), 0.35), D = blend(col('sand'), col('earth'), 0.42), RD = blend(col('terra'), col('earth'), 0.3), J = blend(col('jade'), col('stone'), 0.3), V = blend(col('coal'), col('earth'), 0.22), SA = blend(col('sand'), col('sun'), 0.12);
const s = new Sketch(46, 40, '#', { open: '.:=/', keep: 'O', wall: '#', deep: 1 }), AX = 22;
s.z.rect(2, 0, 0, 46, 32).rect(3, 0, 0, 46, 8);
const room = (x, y, w, h, c = '.', z = 0) => { s.rect(c, x, y, w, h); s.z.rect(z, x, y, w, h); };
room(11, 14, 23, 19); room(20, 33, 5, 4); room(2, 21, 7, 11); room(9, 30, 2, 2); room(36, 21, 8, 11); room(34, 30, 2, 2);
room(15, 8, 15, 6, '=', 1); s.z.rect(1, 19, 5, 7, 3); s.rect('=', 19, 8, 7, 1); s.ramp(20, 14, 5, 4);
// the floor that fell in, and the sand that came in after it
s.blob('O', 40, 24.4, 3, 2.5, { on: '.', rough: 0.34, seed: 5 }); s.set(40, 27, 'O').set(39, 27, 'O').set(41, 27, 'O'); s.rect('.', 37, 28, 6, 1);
s.blob(':', 22, 35, 2.4, 1.5, { on: '.', seed: 2 }).blob(':', 42.6, 30.6, 2, 1.5, { on: '.', seed: 3 }).blob(':', 12, 27.4, 1.5, 2.3, { on: '.', seed: 4 }).blob(':', 3, 30.4, 1.8, 1.4, { on: '.', seed: 6 }).blob(':', 31.6, 15, 2, 1.2, { on: '.', seed: 7 });
const PIL = [[15, 18, 46, 0], [15, 22, 46, 0], [15, 26, 30, 1], [15, 30, 46, 0], [29, 18, 46, 0], [29, 22, 26, 1], [29, 26, 46, 0], [29, 30, 46, 0]]; for (const [x, y] of PIL) s.block(x, y);
const FIRE = [[18, 18], [26, 18], [12, 31], [32, 31], [5, 26], [43, 29], [16, 9], [28, 9]]; for (const [x, y] of FIRE) s.block(x, y);
const STONE = [[3, 22, 30, 1], [5, 22, 36, 2], [7, 22, 28, 3]]; for (const [x, y] of STONE) s.block(x, y);
const URN = [[2, 25, 0], [2, 26, 1], [8, 24, 2], [8, 25, 0], [6, 31, 1], [43, 22, 2], [36, 22, 0], [33, 15, 1], [11, 15, 0], [12, 15, 2]]; for (const [x, y] of URN) s.block(x, y);
for (const [x, y] of [[13, 17], [31, 21], [27, 31], [16, 27], [30, 23], [4, 29], [37, 25]]) s.set(x, y, 'k', '.:'); s.block(16, 27).block(30, 23);
for (const x of [19, 20, 21, 23, 24, 25]) s.block(x, 8); s.block(21, 37).block(23, 37);
s.way(22, 37, 'asdal/desert', 2, 'up').way(22, 8, 'asdal/skypillar', 0, 'down').way(40, 22, 'asdal/crater_top', 0, 'up'); s.rect('.', 22, 37, 1, 1); s.spawn = { x: 22, y: 36 }; s.free.add('40,22'); s.block(41, 21);   /* the rope goes down from the hole's north rim: you climb down facing south */
s.sign(18, 31, '고대 유적\n\n모래 아래에 잠든 옛 신전.\n북쪽 제단의 문은 하늘기둥으로,\n동쪽 방의 무너진 바닥은 대공동으로 이어진다.');
s.spots = { altar: [22, 11], pit: [40, 28], store: [5, 27] }; s.finish();
const [ML, MT] = [11, 13], X0 = (AX + ML) * 16 + 8, slab = MAT.slab(T, 5, 32), crack = (x, y) => { const a = nz(x, y, 34, 21), b = nz(x, y, 11, 22); return Math.abs(a - 0.5) < 0.012 + b * 0.012 && nz(x, y, 90, 23) > 0.5; };
// the hall's floor: big slabs, a worn runner of red tiles with a jade border down its middle, cracks, sand in the corners
const floor = (x, y, d) => { const u = Math.abs(x - X0), cy = y / 16 - MT; let c = slab(x, y); const wear = nz(x, y, 26, 4);
  if (cy > 13.6 && cy < 37 && u < 27) { if (u > 23 && u < 26) c = wear < 0.7 ? step(J, 0.5 + (Math.floor(y / 6) % 2) * 0.2) : c; else if (u < 22 && wear < 0.74) { const i = Math.floor((x - X0 + 220) / 11), j = Math.floor(y / 11), e = ((x - X0 + 220) % 11 < 1) || (y % 11 < 1); c = e ? RD[2] : step(RD, 0.5 + (rand(i, j, 3) - 0.5) * 0.2 + ((i + j) % 2 ? 0.1 : -0.04)); } }
  if (crack(x, y)) c = T[1]; if (nz(x, y, 30, 9) > 0.7 && d < 12) c = mix(c, SA[5], 0.5); return d < 2 ? T[2] : c; };
// the altar's floor: paler, with a seal of rings
const AY = (10.1 + MT) * 16, seal = (x, y, d) => { const u = x - X0, v = (y - AY) * 1.2, r = Math.hypot(u, v), a = Math.atan2(v, u); let c = mix(slab(x, y), T[6], 0.25); const wear = nz(x, y, 22, 6) < 0.66;
  if (wear && (Math.abs(r - 34) < 2 || Math.abs(r - 20) < 1.4)) c = J[4]; else if (wear && r < 32 && r > 22 && Math.floor((a + 3.1416) / 6.2832 * 16) % 2) c = J[3]; else if (wear && r < 16) c = Math.sin(a * 4 + r * 0.2) > 0 ? J[5] : RD[4]; return d < 2 ? T[2] : c; };
const sand = (g => (x, y, d) => mix(g(x, y), SA[d < 3 ? 3 : 5], 0.25))(MAT.sand(SA, 4)), dark = (x, y) => step(V, 0.1 + nz(x, y, 60, 3) * 0.07);
// what fell in: the edge's broken slabs, then nothing, and far below a breath of the hollow's crystal light
const abyss = (x, y, d) => { const g = clamp((d - 14) / 30, 0, 1), n = nz(x, y, 26, 8); return d < 3 ? T[1] : d < 9 ? step(D, 0.3 - d * 0.02 + (nz(x, y, 7, 3) - 0.5) * 0.2) : mix(V[0], col('aqua')[2], g * 0.34 * (0.5 + n)); };
// the walls: courses of sandstone, a carved band under their top
const br = (u, v) => { const row = Math.floor(v / 9), o = (row & 1) * 11, i = Math.floor((u + o) / 22), a = (((u + o) % 22) + 22) % 22, b = ((v % 9) + 9) % 9; if (v > 5 && v < 14) { const k = Math.floor(u / 7), g = (((u % 7) + 7) % 7); return v === 6 || v === 13 ? RD[2] : g === 0 ? RD[2] : step(rand(k, 2, 5) > 0.7 ? J : RD, 0.46 + (rand(k, 1, 5) > 0.5 && g > 1 && g < 5 && v > 7 && v < 12 ? 0.3 : 0)); } return a < 1 || b < 1 ? D[1] : step(D, 0.58 + (rand(i, row, 7) - 0.5) * 0.22 + (b < 2 ? 0.12 : 0) - v * 0.002 + (nz(u, v, 14, 3) - 0.5) * 0.16); };
if (process.argv.includes('--plan')) console.log(s.text()); else land('ruins', { sketch: s, title: '고대 유적', outdoor: false, seed: 23, wet: '', fish: 0, round: 3, rough: 0.04, soft: 2, cliff: { R: D, f: br }, sky: [14, 10, 12], json: () => ({ gloom: 0.62 }),
  of: { '.': 'floor', k: 'floor', s: 'floor', ':': 'sand', '=': 'altar', '/': 'step', '#': 'dark', O: 'pit' },
  mat: { floor: { level: 2, R: T, f: floor, rim: 0, hard: 1, face: D }, altar: { level: 2, R: T, f: seal, rim: 0, hard: 1, face: D }, step: { level: 2, R: T, f: stairs(T, 2), rim: 0, hard: 1 }, sand: { level: 2.06, R: SA, soft: 7, f: sand, rim: 0 }, dark: { level: 2.2, R: V, f: dark, rim: 0, hard: 1, face: V }, pit: { level: 0, R: V, soft: 5, f: abyss, rim: 0, drop: { floor: 0 } } },
  put: { k: (S, x, y, a, b) => { S.put(N.rock(D, 22, 16, 1 + ((a + b) % 5)), x - 4, y + 14); S.put(N.rock(D, 9, 7, a % 5), x + 12, y + 16, { shade: 0.3 }); }, s: (S, x, y) => S.put(P.menhir(T, 16, 20, 4, { glow: 'jade' }), x - 2, y + 14),
    '.': (S, x, y, a, b, n, r) => { const q = r.next(); if (q < 0.022) S.put(N.rock(D, 8, 6, b % 5), x + 3, y + 11, { shade: 0.3 }); }, ':': (S, x, y, a, b, n, r) => { if (r.next() < 0.1) S.put(N.rock(D, 9, 7, a % 5), x + 2, y + 12, { shade: 0.3 }); } },
  after: S => { for (const [x, y, k] of URN) S.put(P.urn(k === 2 ? RD : D, k === 1 ? 12 : 15, k === 1 ? 15 : 19, x + y, k ? 'jade' : 'terra'), S.px(x) + (k === 1 ? 1 : -1), S.py(y) + 14);
    for (const [x, y, h, q] of STONE) S.put(P.menhir(T, 18, h, q, { glow: 'jade' }), S.px(x) - 3, S.py(y) + 14); for (const [x, y] of STONE) S.lights.push([S.px(x) + 8, S.py(y) + 4, 16, 34, 0.4, 0]);
    S.put(P.drum(T, 30), S.px(16) - 6, S.py(27) + 13, { shade: 0.4 }); S.put(P.drum(T, 26), S.px(30) - 2, S.py(23) + 14, { shade: 0.4 }); S.put(P.ropeStake(), S.px(41) + 1, S.py(21) + 12, { shade: 0.3 });
    S.lights.push([S.px(22) + 8, S.py(37), 6, 60, 0.5, 1], [S.px(40) + 8, S.py(24) + 8, 0, 70, 0.34, 0]); S.fx.push(['magic', S.px(40) + 8, S.py(24) + 8, undefined, 1.2]); },
  solids: S => { P.temple(S, 19, 8, { w: 7, h: 46, R: T, door: 28, cols: [0, 6], fire: 0, seed: 4, rise: 0 }); PIL.forEach(([x, y, h, b], i) => P.column(S, S.px(x) + 8, S.py(y) + 13, h, { R: T, broken: b, seed: i + 3 }));
    for (const x of [21, 23]) P.column(S, S.px(x) + 8, S.py(37) + 13, 24, { R: T, r: 6, seed: x }); for (const [x, y] of FIRE) P.brazier(S, S.px(x) + 8, S.py(y) + 13, D); } });
void blend; void mix;
