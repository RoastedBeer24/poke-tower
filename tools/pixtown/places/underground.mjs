// 지하 발굴장: the dig under the plaza. The adit comes in through the north wall into the entrance hall (the guide's camp); two slopes go down to the main gallery, whose west end has a spring and whose
// east end the shaft down to the old power plant; two more slopes go down to the deep level: a flooded room under the fall, the room the rift opens in, and a room of fallen rock.
// Walls to dig are heaps of loose rock at the foot of a rock face (short dead-end drifts lead to the deep ones); veins stand on the floor. The spots themselves (ids the server knows:
// server/src/index.ts MINE_SPOT) are listed here and go into the map's JSON and the region index; game/mine.ts reads where the rift's veins stand from data/spots.json.
import { bedrock, blend, col, land, MAT, mix, N, nz, P, path, Pic, rand, step, water } from '../land.mjs'; import { Sketch } from '../design.mjs'; import { sign } from '../cells.mjs'; import { barrel, crate } from '../props.mjs';
const RK = blend(col('earth'), col('stone'), 0.46), FL = blend(col('earth'), col('sand'), 0.34), DP = blend(RK, col('slate'), 0.4), PA = blend(FL, col('bone'), 0.3), WT = blend(col('teal'), col('navy'), 0.62), OR = blend(col('brass'), col('sun'), 0.3), WD = col('wood'), V = blend(col('coal'), col('earth'), 0.2);
const W = 50, H = 46, s = new Sketch(W, H, '^', { wall: '^', open: '.:/H', keep: '~O' });
// the deep level (1), the main gallery (2), the entrance hall (3); the rock stands high over them in the north and at the sides
s.z.rect(1, 0, 0, W, H); s.z.rect(2, 0, 0, W, 27).blob(2, 17, 27, 4, 1.5, { seed: 4 }).blob(2, 33.6, 27, 4.6, 1.6, { seed: 5 });
s.z.rect(3, 14, 0, 23, 14).blob(3, 25, 14, 4, 1.3, { seed: 6 });
s.z.rect(6, 0, 0, W, 6).rect(6, 0, 0, 14, 18).rect(6, 37, 0, 13, 18).blob(6, 0, 26, 2.4, 13, { seed: 7 }).blob(6, W, 26, 2.4, 13, { seed: 8 });
// the hall, the gallery (west end, middle, east end), the deep level's three bays
s.blob('.', 25, 9.3, 9.8, 3.5, { seed: 2 }).blob('.', 25, 13.6, 3.4, 1.5, { seed: 6 });   // and the ledge it ends in, over the gallery
s.blob('.', 11, 22, 8.2, 3.5, { seed: 3 }).blob('.', 25, 21.4, 5.6, 3.8, { seed: 4 }).blob('.', 39, 22, 8.2, 3.5, { seed: 5 });
s.blob('.', 10.6, 34.6, 4.6, 3.6, { seed: 6 }).blob('.', 26, 36.4, 6.2, 4.6, { seed: 7 }).blob('.', 41.6, 35, 5.4, 3.8, { seed: 8 });
// the spring at the foot of the west wall, the stream down the gallery's west side, its fall, and the flooded corner of the deep level
s.blob('~', 4.8, 19.8, 2.5, 1.5, { rough: 0.2, seed: 3 }).run('~', [[5, 20.4], [4.4, 23], [4.2, 26], [4, 29], [3.8, 33], [4.6, 36.2], [6, 38]], 2.3, { rough: 0.2 }).blob('~', 9.4, 40.3, 6.6, 3, { rough: 0.24, seed: 5 });
// the adit's mouth; the shaft down to the power plant, in the east gallery's north wall; the crack the rift opens along
s.rect('.', 21, 6, 8, 3, '^'); s.block(21, 6, 3, 1).block(26, 6, 3, 1);
s.rect('O', 42, 18, 3, 3); s.rect('.', 41, 21, 5, 1);
s.run('O', [[20.4, 39.6], [23, 39.2], [25.6, 40], [28.4, 39.4], [30.6, 39.8]], 1, { on: '.^', rough: 0.3 });
// short dead-end drifts north from the deep bays, up to the face under the gallery
const drift = (x, y) => { const L = s.z.at(x, y); for (const a of [x, x + 1]) for (let b = y; s.z.at(a, b) === L && b > y - 8; b--) s.set(a, b, '.', '^'); };
drift(12, 32); drift(21, 33); drift(30, 33); drift(37, 32); drift(46, 32);
s.trail([[24.5, 7.4], [24.5, 9.6]], 22, 3).trail([[24.5, 9.6], [21, 11], [18.6, 12.4], [18.5, 13.6]], 22, 3.2).trail([[24.5, 9.6], [28, 11], [32.4, 12.4], [32.5, 13.6]], 22, 3.2);
s.trail([[18.5, 18.2], [17, 20.6], [13.6, 22.4], [10.4, 24], [8.6, 26.4]], 22, 3.2).trail([[32.5, 18.2], [34, 20.6], [37.4, 22.6], [40.6, 24.2], [42.5, 26.4]], 22, 3.2).trail([[18.5, 18.6], [21.6, 20.8], [25, 21.4], [28.6, 20.8], [32.5, 18.6]], 20, 3.2);
s.trail([[37.4, 22.6], [40.6, 22], [43.5, 21.6]], 18, 2.6);
s.trail([[8.5, 31.2], [9, 33.6], [12, 35.6], [16, 36.4], [20.6, 36], [26, 35.4]], 22, 3.2).trail([[42.5, 31.2], [42, 33.6], [39, 35.6], [35, 36.4], [31, 36], [26, 35.4]], 22, 3.2);
s.ramp(17, 14, 3, 4); s.ramp(31, 14, 3, 4); s.ramp(7, 27, 3, 4); s.ramp(41, 27, 3, 4);
s.block(2, 26, 1, 3).block(5, 26, 2, 3);   // nothing stands beside the fall
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.z.at(x, y) === 6 && s.at(x, y) !== '^') s.set(x, y, '^');   // nothing lies on top of the high rock
// walls to dig: a heap of loose rock on a floor cell right under a face (the cell is shut; you dig it from in front or beside)
const DIG = { dig_0: [19, 6], dig_1: [30, 6], dig_2: [8, 18], dig_3: [13, 18], dig_4: [23, 16], dig_5: [27, 16], dig_6: [38, 18], dig_7: [46, 18], dig_8: [34, 6],
  dig_r0: [12, 27], dig_r1: [16, 29], dig_r2: [21, 27], dig_r3: [30, 29], dig_r4: [37, 28], dig_r5: [46, 27] };
drift(16, 34);
for (const [id, [x, y]] of Object.entries(DIG)) { s.set(x, y, '.'); for (let b = y + 1; b < y + 4 && s.at(x, b) === '^'; b++) s.set(x, b, '.'); if (!(s.z.at(x, y - 1) > s.z.at(x, y)) || s.z.at(x, y + 1) !== s.z.at(x, y)) throw new Error(`${id} at ${x},${y} is not under a face`); s.block(x, y); }
// veins: rocks that stand on the floor, off the ways
const ORE = { ore_0: [25, 12, 'copper iron'], ore_1: [7, 22, 'iron coal'], ore_2: [15, 24, 'copper coal'], ore_3: [25, 24, 'copper coal'], ore_4: [36, 20, 'iron copper'], ore_5: [46, 23, 'coal iron'], ore_6: [33, 9, 'copper iron'], ore_7: [22, 19, 'iron coal'], ore_8: [38, 25, 'coal copper'],
  ore_r0: [13, 33, 'gold silver'], ore_r1: [10, 37, 'gem silver'], ore_r2: [24, 33, 'gold gem'], ore_r3: [29, 34, 'silver gold'], ore_r4: [38, 34, 'gem gold'], ore_r5: [45, 36, 'silver gem'] };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.z.at(x, y) === 1 && s.at(x, y) === '.') s.set(x, y, ':');   // the deep level's rough floor
const RIFT = [[24, 38], [27, 38], [30, 38]], GUIDE = [20, 9];
// the guide's camp at the hall's west end, and lanterns beside the ways (never beside a slope)
const LAMP = [[22, 7], [15, 20], [6, 24], [25, 19], [35, 23], [45, 20], [11, 33], [19, 34], [33, 34], [40, 33], [21, 38]];
const FALLEN = [[44, 33, 24, 20], [39, 37, 20, 17]];   // the east bay's fallen rock
s.block(16, 7, 3, 2).block(17, 9).block(16, 10); for (const [x, y] of [...LAMP, ...FALLEN]) s.block(x, y);
s.block(17, 38, 4, 2).block(18, 40, 16, 3);   // nothing stands in front of the crack
s.way(24, 6, 'mauville', 8, 'down').way(43, 20, 'asdal/newmauville', 0, 'down').way(25, 6, 'mauville', 8, 'down'); s.spawn = { x: 24, y: 8 };
s.sign(27, 8, '지하 발굴장\n\n반짝이는 벽은 파 보고, 광석 바위는 곡괭이로 캔다.\n아래층으로 갈수록 귀한 것이 나온다.\n굴 밖: 타워 광장').sign(40, 21, '수직갱\n\n사다리 아래는 뉴보라 발전소.\n오래전에 멈춘 발전소에 아직 전기가 흐른다.');
s.spots = { rift: RIFT.map(p => [...p]), taxi: [26, 10], guide: GUIDE, lake: [[9, 37, 'x']] }; s.finish();
// every spot can be reached with every vein standing (the rift's too), and nothing is cut off by them
{ const shut = new Set([...Object.values(ORE), ...RIFT, GUIDE].map(([x, y]) => x + ',' + y)), ok = (x, y) => s.walk[y]?.[x] === '1' && !shut.has(x + ',' + y), seen = new Set([s.spawn.x + ',' + s.spawn.y]), q = [[s.spawn.x, s.spawn.y]];
  while (q.length) { const [x, y] = q.pop(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + i) + ',' + (y + j); if (ok(x + i, y + j) && !seen.has(k)) { seen.add(k); q.push([x + i, y + j]); } } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ok(x, y) && !seen.has(x + ',' + y)) throw new Error(`a vein cuts ${x},${y} off`);
  for (const [id, [x, y]] of Object.entries(ORE)) if (s.walk[y][x] !== '1' || ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => seen.has((x + i) + ',' + (y + j)))) throw new Error(`${id} can't be reached`);
  for (const [id, [x, y]] of Object.entries(DIG)) if (s.walk[y][x] !== '0' || !seen.has(x + ',' + (y + 1))) throw new Error(`${id} can't be dug`);
  for (const [x, y] of RIFT) if (s.walk[y][x] !== '1') throw new Error(`a rift vein stands on rock at ${x},${y}`); }
const npcs = [{ id: 'ug_guide', x: GUIDE[0], y: GUIDE[1], gfx: 'hiker', name: '발굴장 안내원', text: '…', story: true, face: 'down' },
  ...Object.entries(DIG).map(([id, [x, y]]) => ({ id, x, y, gfx: 'dig_sparkle', name: '', text: '', dig: true })), ...Object.entries(ORE).map(([id, [x, y, k]]) => ({ id, x, y, gfx: 'breakable_rock', name: '', text: '', ore: k.split(' ') }))];
// a stalagmite, a ladder's top, loose rock heaped against a face
const spike = (R, w, h, q) => { const p = new Pic(w + 2, h + 1); for (let j = 0; j < h; j++) { const u = j / (h - 1), half = Math.max(0.5, (u ** 0.82) * w / 2 + (nz(q * 31, j * 4, 9, 3) - 0.5) * 1.6); for (let i = -Math.round(half); i <= Math.round(half); i++) { const v = i / (half + 0.5); p.set(Math.round(w / 2 + 1 + i), j, step(R, 0.66 - v * 0.26 - (j % 5 === 0 ? 0.1 : 0) + (nz(i * 5 + q * 9, j * 3, 8, 5) - 0.5) * 0.24 - (u > 0.9 ? 0.16 : 0))); } } return p; };
const ladder = (() => { const p = new Pic(13, 19); for (let j = 0; j < 19; j++) { for (const i of [0, 1, 11, 12]) p.set(i, j, WD[j === 0 ? 6 : i === 0 || i === 11 ? 5 : 3]); if (j % 5 === 3) for (let i = 2; i < 11; i++) p.set(i, j, WD[4]); else if (j % 5 === 4) for (let i = 2; i < 11; i++) p.set(i, j, WD[1]); } return p; })();
const speck = (u, v) => (nz(u, v, 70, 9) > 0.6 && nz(u, v, 5, 3) > 0.78 ? OR[nz(u, v, 3, 4) > 0.5 ? 6 : 4] : null);
const shaft = (x, y, d) => (d < 2 ? WD[2] : d < 4 ? WD[4] : d < 7 ? V[1] : mix(V[0], col('aqua')[3], Math.min(1, (d - 7) / 18) * 0.3 * (0.5 + nz(x, y, 20, 4))));   // timbered round its rim; far down a breath of the plant's light
const crack = (x, y, d) => (d < 1.5 ? DP[1] : d > 3 && nz(x, y, 4, 6) > 0.74 ? OR[nz(x, y, 3, 2) > 0.5 ? 6 : 4] : V[d < 4 ? 1 : 0]);   // black, with ore glinting far down
const deepF = (g => (x, y, d) => { const c = g(x, y), n = nz(x, y, 6, 8); return d < 2 ? DP[2] : n > 0.84 ? DP[5] : n < 0.1 ? DP[1] : c; })(bedrock(DP, null, 5));
if (process.argv.includes('--plan')) { const ru = '   ' + Array.from({ length: W }, (_, i) => i % 10).join(''), mark = {}; for (const [x, y] of Object.values(DIG)) mark[x + ',' + y] = 'D'; for (const [x, y] of Object.values(ORE)) mark[x + ',' + y] = 'V'; for (const [x, y] of RIFT) mark[x + ',' + y] = 'R'; mark[GUIDE + ''] = 'G'; console.log(ru); s.d.forEach((r, y) => console.log(String(y).padStart(2) + ' ' + r.map((c, x) => mark[x + ',' + y] ?? (s.walk[y][x] === '1' ? (c === '.' ? ' ' : c) : c === '^' ? String(s.z.at(x, y)) : c === '.' ? 'x' : c)).join(''))); console.log(ru); }else land('underground', { sketch: s, title: '지하 발굴장', outdoor: false, seed: 51, wet: '~', fish: 0, cliff: { R: RK, tex: { sy: 1.25, band: 0.3 }, f: speck }, sky: [12, 9, 8], json: () => ({ gloom: 0.64, npcs }),
  of: { '.': 'floor', s: 'floor', '/': 'floor', ':': 'deep', '^': 'rock', '~': 'stream', O: 'pit' },
  mat: { floor: { level: 2, R: FL, f: bedrock(FL, RK, 4, { drift: 0.55 }), rim: 1, face: RK, drop: { stream: 5 } }, deep: { level: 2, R: DP, f: deepF, rim: 1, face: RK, drop: { stream: 5 } },
    rock: { level: 2.1, R: RK, soft: 4, f: (g => (x, y) => mix(g(x, y), V[1], 0.6))(bedrock(RK, null, 7)), rim: 1, face: RK, drop: { stream: 8 } },
    stream: { level: 0, wet: 1, alone: 1, R: WT, soft: 5, f: water(WT, { shallow: 5, deep: 13, bed: DP[4] }) }, path: { level: 1.9, R: PA, f: path(PA), rim: 0, soft: 6, drop: { stream: 4 }, face: PA },
    pit: { level: 0, R: V, soft: 4, f: (x, y, d) => (y / 16 - 13 > 30 ? crack(x, y, d) : shaft(x, y, d)), rim: 0, drop: { floor: 0, deep: 0 } } },
  put: { s: sign,
    '.': (S, x, y, a, b, n, r) => { const q = r.next(); if (q < 0.035) S.put(N.rock(RK, 6 + (a % 2), 5, b % 5), x + 3, y + 12, { shade: 0.3 }); },
    ':': (S, x, y, a, b, n, r) => { const q = r.next(); if (q < 0.05) S.put(N.rock(DP, 7, 6, b % 5), x + 3, y + 12, { shade: 0.3 }); },
    '~': (S, x, y, a, b, n, r) => { const q = r.next(), z = S.zb(x + 8, y + 8) + 1; if (q < 0.05) S.fx.push(['glint', x + 8, y + 8, z]); else if (q < 0.1 && b > 36) S.fx.push(['drip', x + 8, y + 8, z]); },
    O: (S, x, y, a, b, n, r) => { if (b > 30 && r.next() < 0.5) S.fx.push(['glint', x + 8, y + 8, S.zb(x + 8, y + 8) + 1]); } },
  wood: [{ on: '^', gap: 90, sizes: [1, 0.7, 0.5], kinds: [{ w: 40, h: 30, n: 3, trunk: 0, pic: (w, h, q) => N.rock(RK, w, h, q) }, { w: 16, h: 40, n: 2, trunk: 0, pic: (w, h, q) => spike(RK, w, h, q) }],
    bush: r => (r.next() < 0.16 ? N.rock(RK, 14 + Math.floor(r.next() * 3) * 4, 11 + Math.floor(r.next() * 2) * 3, 1 + Math.floor(r.next() * 4)) : r.next() < 0.12 ? spike(RK, 10, 14 + Math.floor(r.next() * 3) * 4, Math.floor(r.next() * 9)) : null) }],
  solids: S => { P.tent(S, S.px(16) + 3, S.py(9) - 3, 42, 26, 27, col('bone'), col('terra')); },
  after: S => { const m = P.caveMouth(RK, 126, 78, 36, null, V); S.put(m, S.px(25) - m.w / 2, S.py(6) + 2, { shade: 0, tall: 1, z: 3 * 28 }); S.lights.push([S.px(25), S.py(7) + 4, 3 * 28 + 12, 70, 0.4, 0]);
    for (const [id, [x, y]] of Object.entries(DIG)) { const q = x * 3 + y, big = N.rock(/_r/.test(id) ? DP : RK, 18, 19, q % 7), sm = N.rock(/_r/.test(id) ? DP : RK, 9, 7, q % 5); S.put(big, S.px(x) + 8 - big.w / 2, S.py(y) + 12, { shade: 0.3 }); S.put(sm, S.px(x) + (q % 2 ? 9 : -1), S.py(y) + 15, { shade: 0.2, thin: 1 }); }
    for (const [x, y] of LAMP) P.lamplight(S, S.px(x) + 6, S.py(y) + 13);
    for (const [x, y, w, h] of FALLEN) { const p = N.rock(DP, w - 6, h, x + y); S.put(p, S.px(x) + 8 - p.w / 2, S.py(y) + 14, { shade: 0.4 }); }
    S.put(crate(14, 13, 's'), S.px(17) + 1, S.py(9) + 13); S.put(crate(14, 12, 't'), S.px(17) + 1, S.py(9) + 1, { shade: 0 }); S.put(barrel(), S.px(16), S.py(10) + 13); S.lights.push([S.px(17) + 8, S.py(9), 3 * 28 + 8, 50, 0.42, 1]);
    S.put(ladder, S.px(43) + 2, S.py(21), { shade: 0, thin: 1 }); S.lights.push([S.px(43) + 8, S.py(19) + 8, 2 * 28 - 6, 62, 0.4, 0]);
    for (const x of [22, 26, 30]) S.lights.push([S.px(x), S.py(39) + 8, 28, 40, 0.3, 1]); },
});
