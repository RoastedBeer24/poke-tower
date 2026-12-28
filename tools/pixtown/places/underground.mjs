// 지하 발굴장: the dig under the plaza. You come in from the south, walking on north as you did into the adit on the plaza (owner's call, 2026-12: the way you walk in is the way you go on), into the
// entrance hall (the guide's camp, a still pool); two slopes go up to the main gallery, whose east end has the shaft down to the old power plant; two more slopes go up to the far level: three bays under the
// high rock, the middle one with the crack the rift opens along. The farther in, the better the finds. No stream and no fall any more (owner's report: they looked wrong in a cave): the water stands still.
// Walls to dig are heaps of loose rock at the foot of a rock face; veins stand on the floor. The spots themselves (ids the server knows: server/src/index.ts MINE_SPOT) are listed here and go into the
// map's JSON and the region index; game/mine.ts reads where the rift's veins stand from data/spots.json.
import { bedrock, blend, col, land, MAT, mix, N, nz, P, path, Pic, rand, step, water } from '../land.mjs'; import { Sketch } from '../design.mjs'; import { sign } from '../cells.mjs'; import { barrel, crate } from '../props.mjs';
const RK = blend(col('earth'), col('stone'), 0.46), FL = blend(col('earth'), col('sand'), 0.34), DP = blend(RK, col('slate'), 0.4), PA = blend(FL, col('bone'), 0.3), WT = blend(blend(col('teal'), col('navy'), 0.62), DP, 0.3), OR = blend(col('brass'), col('sun'), 0.3), WD = col('wood'), V = blend(col('coal'), col('earth'), 0.2);
const DARK = mix(col('coal')[0], 0xff000000, 0.35);
const W = 50, H = 46, s = new Sketch(W, H, '^', { wall: '^', open: '.:/H', keep: '~O' });
// the entrance level (1), the main gallery (2), the far level (3); the rock stands high over them in the north and at the sides
s.z.rect(1, 0, 0, W, H); s.z.rect(2, 0, 0, W, 28); s.z.rect(3, 0, 0, W, 15);
s.z.rect(6, 0, 0, W, 6).rect(6, 0, 0, 3, H).rect(6, 48, 0, 2, H).rect(6, 47, 0, 3, 16).blob(6, 0, 27, 2.2, 12, { seed: 7 }).blob(6, W, 27, 2.2, 12, { seed: 8 });
// the far level's three bays and the way between them; the gallery (west end, middle, east end); the entrance hall and the tongue of floor that runs out south
s.blob('.', 10.4, 10.2, 5.2, 3, { seed: 6 }).blob('.', 25, 10, 6.4, 3.2, { seed: 7 }).blob('.', 39.6, 10.2, 5.2, 3, { seed: 8 }).run('.', [[10, 11.4], [25, 11.8], [40, 11.4]], 3.4);
s.blob('.', 11, 22.4, 7.6, 4, { seed: 3 }).blob('.', 25, 22, 5.6, 4.2, { seed: 4 }).blob('.', 39, 22.4, 7.6, 4, { seed: 5 });
s.blob('.', 24.6, 36, 10.6, 4.2, { seed: 2 }).rect('.', 22, 38, 6, 8);
// the still pool in the hall's east corner
s.blob('~', 39.4, 38, 4.4, 2.3, { rough: 0.22, seed: 3 }); s.blob('.', 37, 35.4, 4, 1.6, { on: '^', seed: 4 });
// the shaft down to the power plant: a timbered pit in the east gallery's floor; you step down into it from the north. The crack the rift opens along, across the middle bay
s.rect('.', 40, 20, 7, 2); s.rect('O', 42, 22, 3, 2);
s.run('O', [[20.4, 12.6], [23, 12.2], [25.6, 13], [28.4, 12.4], [30.6, 12.8]], 1, { on: '.^', rough: 0.3 });
s.trail([[24.5, 52], [24.5, 40], [24.5, 36.4]], 22, 0).trail([[24.5, 36.4], [21, 34.6], [18.6, 33.4], [18.5, 32]], 22, 3.2).trail([[24.5, 36.4], [28, 34.6], [32.4, 33.4], [32.5, 32]], 22, 3.2);
s.trail([[18.5, 27.6], [17, 25.4], [13.6, 23.6], [11.4, 21.4], [12.5, 19.2]], 22, 3.2).trail([[32.5, 27.6], [34, 25.4], [36.4, 23.4], [38.6, 21.4], [38.5, 19.2]], 22, 3.2).trail([[18.5, 27.4], [21.6, 25.2], [25, 24.6], [28.6, 25.2], [32.5, 27.4]], 20, 3.2);
s.trail([[36.4, 23.4], [40, 21.4], [43.5, 20.6]], 18, 2.6);
s.trail([[12.5, 14.6], [12, 12.4], [16, 11.4], [21, 10.6], [25, 10.2]], 22, 3.2).trail([[38.5, 14.6], [39, 12.4], [35, 11.4], [30, 10.6], [25, 10.2]], 22, 3.2);
s.ramp(17, 28, 3, 4); s.ramp(31, 28, 3, 4); s.ramp(11, 15, 3, 4); s.ramp(37, 15, 3, 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.z.at(x, y) === 6 && s.at(x, y) !== '^') s.set(x, y, '^');   // nothing lies on top of the high rock
// walls to dig: a heap of loose rock on a floor cell right under a face (the cell is shut; you dig it from in front or beside). _r = the far level's
const DIG = { dig_0: [6, 15], dig_1: [17, 15], dig_2: [21, 15], dig_3: [25, 15], dig_4: [29, 15], dig_5: [33, 15], dig_6: [43, 15], dig_7: [22, 28], dig_8: [28, 28],
  dig_r0: [8, 6], dig_r1: [13, 6], dig_r2: [21, 6], dig_r3: [29, 6], dig_r4: [37, 6], dig_r5: [42, 6] };
for (const [id, [x, y]] of Object.entries(DIG)) { s.set(x, y, '.'); for (let b = y + 1; b < y + 8 && s.at(x, b) === '^'; b++) { s.set(x, b, '.'); s.set(x + 1, b, '.', '^'); } if (!(s.z.at(x, y - 1) > s.z.at(x, y)) || s.z.at(x, y + 1) !== s.z.at(x, y)) throw new Error(`${id} at ${x},${y} is not under a face`); s.block(x, y); }
// veins: rocks that stand on the floor, off the ways
const ORE = { ore_0: [25, 34, 'copper iron'], ore_1: [7, 23, 'iron coal'], ore_2: [15, 21, 'copper coal'], ore_3: [25, 21, 'copper coal'], ore_4: [35, 21, 'iron copper'], ore_5: [45, 24, 'coal iron'], ore_6: [31, 38, 'copper iron'], ore_7: [22, 23, 'iron coal'], ore_8: [28, 23, 'coal copper'],
  ore_r0: [8, 9, 'gold silver'], ore_r1: [14, 9, 'gem silver'], ore_r2: [22, 9, 'gold gem'], ore_r3: [28, 8, 'silver gold'], ore_r4: [36, 9, 'gem gold'], ore_r5: [42, 8, 'silver gem'] };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.z.at(x, y) === 3 && s.at(x, y) === '.') s.set(x, y, ':');   // the far level's rough floor
const RIFT = [[23, 11], [26, 11], [29, 11]], GUIDE = [20, 36];
// the guide's camp in the hall's west part, away from every wall, and lanterns beside the ways (never beside a slope)
const LAMP = [[22, 41], [27, 41], [15, 24], [6, 22], [25, 20], [35, 25], [46, 21], [9, 12], [19, 9], [31, 9], [41, 12]];
const FALLEN = [[44, 9, 24, 20], [6, 11, 20, 17]];   // fallen rock in the far bays
s.block(15, 35, 4, 2).block(16, 37).block(15, 37); for (const [x, y] of [...LAMP, ...FALLEN]) s.block(x, y);
s.block(19, 13, 14, 2);   // nothing stands in front of the crack
s.way(24, 45, 'mauville', 8, 'up').way(43, 22, 'asdal/newmauville', 0, 'up').way(25, 45, 'mauville', 8, 'up'); s.free.add('43,22'); s.spawn = { x: 24, y: 43 };
s.sign(27, 39, '지하 발굴장\n\n반짝이는 벽은 파 보고, 광석 바위는 곡괭이로 캔다.\n안쪽으로 들어갈수록 귀한 것이 나온다.\n남쪽 굴 밖: 타워 광장').sign(41, 20, '수직갱\n\n사다리 아래는 뉴보라 발전소.\n오래전에 멈춘 발전소에 아직 전기가 흐른다.');
// the hall is cut into the rock, too: the rock west, east and south of it stands a level over its floor (a cliff on every side but where it would hide the floor behind it: three rows south of open ground)
{ const op = (x, y) => '.:~/s'.includes(s.at(x, y)) && s.in(x, y) && s.z.at(x, y) < 2 || (y > 45 && x > 21 && x < 28), up = []; for (let y = 28; y < H; y++) for (let x = 0; x < W; x++) { if (s.z.at(x, y) !== 1 || s.at(x, y) !== '^') continue; let no = s.ramps.some(r => r.y === 28 && x > r.x - 4 && x < r.x + r.w + 3 && y < 34); for (let j = -4; j <= 1 && !no; j++) for (let i = -1; i <= 1; i++) if (op(x + i, y + j)) no = true; if (!no) up.push([x, y]); } for (const [x, y] of up) s.z.set(x, y, 2); }
s.spots = { rift: RIFT.map(p => [...p]), taxi: [26, 42], guide: GUIDE, lake: [[39, 38, 'x']] }; s.finish();
// solid rock: whatever lies more than two cells from the floor is only the dark mass the cave is cut into, nothing stands on it (owner's report, 2026-12: boulders lay all over the high tops)
{ const near = (x, y) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (s.in(x + i, y + j) && (s.walk[y + j][x + i] === '1' || '~O'.includes(s.at(x + i, y + j)))) return true; return false; }; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const top = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => s.z.at(x + i, y + j) < s.z.at(x, y)); if (s.at(x, y) === '^' && (s.z.at(x, y) === 6 || top || !near(x, y))) s.set(x, y, 'X'); } }
// every spot can be reached with every vein standing (the rift's too), and nothing is cut off by them
if (!process.argv.includes('--raw')) { const shut = new Set([...Object.values(ORE), ...RIFT, GUIDE].map(([x, y]) => x + ',' + y)), ok = (x, y) => s.walk[y]?.[x] === '1' && !shut.has(x + ',' + y), seen = new Set([s.spawn.x + ',' + s.spawn.y]), q = [[s.spawn.x, s.spawn.y]];
  while (q.length) { const [x, y] = q.pop(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + i) + ',' + (y + j); if (ok(x + i, y + j) && !seen.has(k)) { seen.add(k); q.push([x + i, y + j]); } } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ok(x, y) && !seen.has(x + ',' + y)) throw new Error(`a vein cuts ${x},${y} off`);
  for (const [id, [x, y]] of Object.entries(ORE)) if (s.walk[y][x] !== '1' || ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => seen.has((x + i) + ',' + (y + j)))) throw new Error(`${id} can't be reached`);
  for (const [id, [x, y]] of Object.entries(DIG)) if (s.walk[y][x] !== '0' || !seen.has(x + ',' + (y + 1))) throw new Error(`${id} can't be dug`);
  for (const [x, y] of RIFT) if (s.walk[y][x] !== '1') throw new Error(`a rift vein stands on rock at ${x},${y}`); }
const npcs = [{ id: 'ug_guide', x: GUIDE[0], y: GUIDE[1], gfx: 'hiker', name: '발굴장 안내원', text: '…', story: true, face: 'down' },
  ...Object.entries(DIG).map(([id, [x, y]]) => ({ id, x, y, gfx: 'dig_sparkle', name: '', text: '', dig: true })), ...Object.entries(ORE).map(([id, [x, y, k]]) => ({ id, x, y, gfx: 'breakable_rock', name: '', text: '', ore: k.split(' ') }))];
// a stalagmite
const spike = (R, w, h, q) => { const p = new Pic(w + 2, h + 1); for (let j = 0; j < h; j++) { const u = j / (h - 1), half = Math.max(0.5, (u ** 0.82) * w / 2 + (nz(q * 31, j * 4, 9, 3) - 0.5) * 1.6); for (let i = -Math.round(half); i <= Math.round(half); i++) { const v = i / (half + 0.5); p.set(Math.round(w / 2 + 1 + i), j, step(R, 0.66 - v * 0.26 - (j % 5 === 0 ? 0.1 : 0) + (nz(i * 5 + q * 9, j * 3, 8, 5) - 0.5) * 0.24 - (u > 0.9 ? 0.16 : 0))); } } return p; };
const speck = (u, v) => (nz(u, v, 70, 9) > 0.6 && nz(u, v, 5, 3) > 0.78 ? OR[nz(u, v, 3, 4) > 0.5 ? 5 : 3] : null);
const shaft = (x, y, d) => (d < 2 ? WD[2] : d < 4 ? WD[4] : d < 7 ? V[1] : V[0]);   // timbered round its rim, black below
const crack = (x, y, d) => (d < 1.5 ? DP[1] : d > 3 && nz(x, y, 4, 6) > 0.74 ? OR[nz(x, y, 3, 2) > 0.5 ? 6 : 4] : V[d < 4 ? 1 : 0]);   // black, with ore glinting far down
const deepF = (g => (x, y, d) => { const c = g(x, y), n = nz(x, y, 6, 8); return d < 2 ? DP[2] : n > 0.84 ? DP[5] : n < 0.1 ? DP[1] : c; })(bedrock(DP, null, 5));
if (process.argv.includes('--plan')) { const ru = '   ' + Array.from({ length: W }, (_, i) => i % 10).join(''), mark = {}; for (const [x, y] of Object.values(DIG)) mark[x + ',' + y] = 'D'; for (const [x, y] of Object.values(ORE)) mark[x + ',' + y] = 'V'; for (const [x, y] of RIFT) mark[x + ',' + y] = 'R'; mark[GUIDE + ''] = 'G'; console.log(ru); s.d.forEach((r, y) => console.log(String(y).padStart(2) + ' ' + r.map((c, x) => mark[x + ',' + y] ?? (s.walk[y][x] === '1' ? (c === '.' ? ' ' : c) : c === '^' ? String(s.z.at(x, y)) : c === '.' ? 'x' : c)).join(''))); console.log(ru); }else land('underground', { sketch: s, title: '지하 발굴장', outdoor: false, seed: 51, wet: '~', fish: 0, cliff: { R: RK, tex: { sy: 1.25, band: 0.3 }, f: speck }, sky: [12, 9, 8], json: () => ({ gloom: 0.64, npcs }),
  of: { '.': 'floor', s: 'floor', '/': 'floor', ':': 'deep', '^': 'rock', X: 'mass', '~': 'stream', O: 'pit' },
  mat: { floor: { level: 2, R: FL, f: bedrock(FL, RK, 4, { drift: 0.55 }), rim: 1, face: RK, drop: { stream: 5, pit: 14 } }, deep: { level: 2, R: DP, f: deepF, rim: 1, face: RK, drop: { stream: 5 } },
    rock: { level: 2.1, R: RK, soft: 4, f: (g => (x, y) => mix(g(x, y), V[1], 0.6))(bedrock(RK, null, 7)), rim: 1, face: RK, drop: { stream: 8 } },
    mass: { level: 2.1, R: RK, soft: 4, join: 'rock', f: (g => (x, y, d) => mix(mix(g(x, y), V[1], 0.6), DARK, Math.min(1, Math.max(0, d - 14) / 46)))(bedrock(RK, null, 7)), rim: 1, face: RK, drop: { stream: 8 } },
    stream: { level: 0, wet: 1, alone: 1, R: WT, soft: 5, f: water(WT, { shallow: 5, deep: 13, bed: DP[4] }) }, path: { level: 1.9, R: PA, f: path(PA), rim: 0, soft: 6, drop: { stream: 4 }, face: PA },
    pit: { level: 0, R: V, soft: 4, f: (x, y, d) => (y / 16 - 13 < 17 ? crack(x, y, d) : shaft(x, y, d)), rim: 0, drop: { floor: 0, deep: 0 } } },
  put: { s: sign,
    '.': (S, x, y, a, b, n, r) => { const q = r.next(); if (q < 0.035) S.put(N.rock(RK, 6 + (a % 2), 5, b % 5), x + 3, y + 12, { shade: 0.3 }); },
    ':': (S, x, y, a, b, n, r) => { const q = r.next(); if (q < 0.05) S.put(N.rock(DP, 7, 6, b % 5), x + 3, y + 12, { shade: 0.3 }); },
    '~': (S, x, y, a, b, n, r) => { const q = r.next(), z = S.zb(x + 8, y + 8) + 1; if (q < 0.05) S.fx.push(['glint', x + 8, y + 8, z]); else if (q < 0.09) S.fx.push(['drip', x + 8, y + 8, z]); },
    O: (S, x, y, a, b, n, r) => { if (b < 16 && r.next() < 0.5) S.fx.push(['glint', x + 8, y + 8, S.zb(x + 8, y + 8) + 1]); } },
  wood: [{ on: '^', gap: 90, sizes: [1, 0.7, 0.5], kinds: [{ w: 40, h: 30, n: 3, trunk: 0, pic: (w, h, q) => N.rock(RK, w, h, q) }, { w: 16, h: 40, n: 2, trunk: 0, pic: (w, h, q) => spike(RK, w, h, q) }],
    bush: r => (r.next() < 0.16 ? N.rock(RK, 14 + Math.floor(r.next() * 3) * 4, 11 + Math.floor(r.next() * 2) * 3, 1 + Math.floor(r.next() * 4)) : r.next() < 0.12 ? spike(RK, 10, 14 + Math.floor(r.next() * 3) * 4, Math.floor(r.next() * 9)) : null) }],
  solids: S => { P.tent(S, S.px(15) + 3, S.py(36) - 3, 42, 26, 27, col('bone'), col('terra')); },
  after: S => { S.lights.push([S.px(25), S.py(43), 28 + 12, 76, 0.42, 0]);
    for (const [id, [x, y]] of Object.entries(DIG)) { const q = x * 3 + y, big = N.rock(/_r/.test(id) ? DP : RK, 18, 19, q % 7), sm = N.rock(/_r/.test(id) ? DP : RK, 9, 7, q % 5); S.put(big, S.px(x) + 8 - big.w / 2, S.py(y) + 12, { shade: 0.3 }); S.put(sm, S.px(x) + (q % 2 ? 9 : -1), S.py(y) + 15, { shade: 0.2, thin: 1 }); }
    for (const [x, y] of LAMP) P.lamplight(S, S.px(x) + 6, S.py(y) + 13);
    for (const [x, y, w, h] of FALLEN) { const p = N.rock(DP, w - 6, h, x + y); S.put(p, S.px(x) + 8 - p.w / 2, S.py(y) + 14, { shade: 0.4 }); }
    S.put(crate(14, 13, 's'), S.px(16) + 1, S.py(37) + 13); S.put(barrel(), S.px(15), S.py(37) + 13); S.lights.push([S.px(17) + 8, S.py(36), 28 + 8, 50, 0.42, 1]);
    // the shaft's ladder: it hangs down the pit's north wall into the dark (painted on the ground, as the wall is), its two ends hooked over the rim
    { const X = S.px(43) + 2, Y = S.py(22) - 1, G0 = S.ground; for (let j = 0; j < 30; j++) { const dk = Math.min(1, j / 30), c = k => mix(WD[k], V[0], dk * 0.86); for (const i of [0, 1, 11, 12]) G0.set(X + i, Y + j, c(i === 0 || i === 11 ? 5 : 3)); if (j % 4 === 2) for (let i = 2; i < 11; i++) G0.set(X + i, Y + j, c(4)); else if (j % 4 === 3) for (let i = 2; i < 11; i++) G0.set(X + i, Y + j, mix(V[0], WD[1], 0.4 * (1 - dk))); }
for (let j = -5; j < 0; j++) for (const i of [0, 1, 11, 12]) G0.set(X + i, Y + j, j === -5 ? WD[6] : WD[i === 0 || i === 11 ? 5 : 2]);   // its two ends lie over the rim, flat: whoever stands there stands on them
      S.lights.push([S.px(43) + 8, S.py(22) + 8, 2 * 28 - 4, 62, 0.4, 0]); }
    for (const x of [22, 26, 30]) S.lights.push([S.px(x), S.py(12) + 8, 3 * 28, 40, 0.3, 1]); },
});
