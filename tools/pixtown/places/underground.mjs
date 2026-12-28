// 지하 발굴장, laid out for the low camera (2026-12: steps of one tile): the dig under the plaza. You come in from the south, walking on north as you did into the adit on the plaza, along the cart rails into the hall (the guide's camp,
// a still pool); the rails climb the incline ahead to the main gallery and part there to its two ends, where slopes go up to the far level: three bays under the high rock, the middle one with the crack the rift opens along. In the
// gallery's east the shaft goes down to the old power plant. The farther in, the better the finds. The water stands still (owner's report: a stream and a fall looked wrong in a cave).
// Walls to dig are heaps of loose rock at the foot of a rock face; veins stand on the floor. The spots themselves (ids the server knows: server/src/index.ts MINE_SPOT) are listed here and go into the
// map's JSON and the region index; game/mine.ts reads where the rift's veins stand from data/spots.json.
import { blend, col, land, mix, N, nz, P, step, water } from '../land.mjs'; import { Sketch } from '../design.mjs'; import { sign } from '../cells.mjs'; import { barrel } from '../props.mjs'; import * as C from '../cave.mjs';
const RK = blend(col('earth'), col('stone'), 0.46), FL = blend(col('earth'), col('sand'), 0.34), DP = blend(RK, col('slate'), 0.4), WT = blend(blend(col('teal'), col('navy'), 0.62), DP, 0.3), OR = blend(col('brass'), col('sun'), 0.3), V = blend(col('coal'), col('earth'), 0.2), DARK = mix(col('coal')[0], 0xff000000, 0.82);
const W = 50, H = 46, s = new Sketch(W, H, '^', { wall: '^', open: '.:/', keep: '~O', deep: 1, cave: 1 }); s.tile = true; const hall = C.floor(s, 1), gal = C.floor(s, 2), far = C.floor(s, 3);
hall('.', 12, 26, 26, 13, 2); hall('.', 23, 38, 4, 8); hall('~', 32, 32, 4, 4, 1);
gal('.', 4, 14, 14, 10, 2); gal('.', 16, 14, 17, 11, 1); gal('.', 31, 14, 15, 10, 2);
far(':', 5, 6, 11, 7, 1); far(':', 7, 13, 7, 1); far(':', 18, 5, 14, 9, 1); far(':', 34, 6, 12, 7, 1); far(':', 36, 13, 8, 1); far(':', 13, 8, 24, 3);
for (let x = 20; x < 30; x++) { s.set(x, 12, 'O'); s.hand.add(x + ',12'); }   // the crack the rift opens along, before the bay's south edge
C.rock(s); s.ramp(8, 14, 3, 4); s.ramp(39, 14, 3, 4); s.ramp(23, 25, 3, 4);
// walls to dig: a heap of loose rock on a floor cell right under a face (the cell is shut; you dig it from in front or beside). _r = the far level's
const DIG = { dig_0: [6, 14], dig_1: [15, 14], dig_2: [17, 14], dig_3: [25, 14], dig_4: [31, 14], dig_5: [36, 14], dig_6: [43, 14], dig_7: [18, 26], dig_8: [32, 26],
  dig_r0: [7, 6], dig_r1: [12, 6], dig_r2: [20, 5], dig_r3: [29, 5], dig_r4: [37, 6], dig_r5: [43, 6] };
for (const [id, [x, y]] of Object.entries(DIG)) { if (!'.:'.includes(s.at(x, y)) || !(s.z.at(x, y - 1) > s.z.at(x, y)) || s.z.at(x, y + 1) !== s.z.at(x, y)) throw new Error(`${id} at ${x},${y} is not under a face`); s.block(x, y); }
// veins: rocks that stand on the floor, off the ways
const ORE = { ore_0: [16, 35, 'copper iron'], ore_1: [6, 21, 'iron coal'], ore_2: [14, 17, 'copper coal'], ore_3: [28, 17, 'copper coal'], ore_4: [35, 17, 'iron copper'], ore_5: [43, 22, 'coal iron'], ore_6: [29, 36, 'copper iron'], ore_7: [20, 17, 'iron coal'], ore_8: [29, 23, 'coal copper'],
  ore_r0: [7, 9, 'gold silver'], ore_r1: [13, 11, 'gem silver'], ore_r2: [20, 8, 'gold gem'], ore_r3: [29, 7, 'silver gold'], ore_r4: [36, 11, 'gem gold'], ore_r5: [43, 9, 'silver gem'] };
const RIFT = [[21, 11], [25, 11], [28, 11]], GUIDE = [18, 31], CART = [[5, 20], [6, 20], [36, 20], [37, 20], [28, 26], [29, 26]];
// the guide's camp under the hall's north wall, lamps on the rock beside the ways, carts at the ends of the line
const LAMP = [[22, 44], [27, 44], [17, 26], [33, 26], [12, 14], [30, 14], [35, 14], [19, 5], [30, 5], [6, 6], [44, 6]];
s.block(14, 26, 3, 2).block(13, 27).block(12, 28).block(4, 21); for (const [x, y] of LAMP) if (s.at(x, y) !== '^') s.block(x, y); for (const [x, y] of CART) s.block(x, y); s.block(4, 20).block(38, 20);
s.block(43, 18, 1, 2).block(45, 18, 1, 2).block(44, 19); s.free.add('44,18'); s.hand.add('44,18');   /* the shaft: stepped down into from the north */
s.way(24, 45, 'mauville', 8, 'up').way(44, 18, 'asdal/newmauville', 0, 'up').way(25, 45, 'mauville', 8, 'up').way(23, 45, 'mauville', 8, 'up').way(26, 45, 'mauville', 8, 'up'); s.spawn = { x: 24, y: 43 };
s
 .sign(21, 26, '지하 발굴장\n\n반짝이는 벽은 파 보고, 광석 바위는 곡괭이로 캔다.\n안쪽으로 들어갈수록 귀한 것이 나온다.\n남쪽 굴 밖: 타워 광장').sign(42, 18, '수직갱\n\n사다리 아래는 뉴보라 발전소.\n오래전에 멈춘 발전소에 아직 전기가 흐른다.');
s.spots = { rift: RIFT.map(p => [...p]), taxi: [26, 42], guide: GUIDE, lake: [[33, 34, 'x']] }; s.finish();
// every spot can be reached with every vein standing (the rift's too), and nothing is cut off by them
{ const shut = new Set([...Object.values(ORE), ...RIFT, GUIDE].map(([x, y]) => x + ',' + y)), ok = (x, y) => s.walk[y]?.[x] === '1' && !shut.has(x + ',' + y), seen = new Set([s.spawn.x + ',' + s.spawn.y]), q = [[s.spawn.x, s.spawn.y]];
  while (q.length) { const [x, y] = q.pop(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + i) + ',' + (y + j); if (ok(x + i, y + j) && !seen.has(k)) { seen.add(k); q.push([x + i, y + j]); } } }
  if (process.argv.includes('--plan')) { C.show(s, { D: Object.values(DIG), V: Object.values(ORE), R: RIFT, G: [GUIDE], C: CART, L: LAMP }); process.exit(0); }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ok(x, y) && !seen.has(x + ',' + y)) throw new Error(`a vein cuts ${x},${y} off`);
  for (const [id, [x, y]] of Object.entries(ORE)) if (s.walk[y][x] !== '1' || ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => seen.has((x + i) + ',' + (y + j)))) throw new Error(`${id} can't be reached`);
  for (const [id, [x, y]] of Object.entries(DIG)) if (s.walk[y][x] !== '0' || !seen.has(x + ',' + (y + 1))) throw new Error(`${id} can't be dug`);
  for (const [x, y] of RIFT) if (s.walk[y][x] !== '1') throw new Error(`a rift vein stands on rock at ${x},${y}`); }
const npcs = [{ id: 'ug_guide', x: GUIDE[0], y: GUIDE[1], gfx: 'hiker', name: '발굴장 안내원', text: '…', story: true, face: 'down' },
  ...Object.entries(DIG).map(([id, [x, y]]) => ({ id, x, y, gfx: 'dig_sparkle', name: '', text: '', dig: true })), ...Object.entries(ORE).map(([id, [x, y, k]]) => ({ id, x, y, gfx: 'breakable_rock', name: '', text: '', ore: k.split(' ') }))];
const speck = (u, v) => (nz(u, v, 70, 9) > 0.6 && nz(u, v, 5, 3) > 0.78 ? OR[nz(u, v, 3, 4) > 0.5 ? 5 : 3] : null);
const crack = (x, y, d) => (d < 1.5 ? DP[1] : d > 3 && nz(x, y, 4, 6) > 0.74 ? OR[nz(x, y, 3, 2) > 0.5 ? 6 : 4] : V[d < 4 ? 1 : 0]);   // black, with ore glinting far down
const deepF = C.slate(DP, 5), M = C.massMat(RK, DARK, C.slate(RK, 7)), stone = (R, r, by) => N.rock(R, by ? 13 : [17, 20, 23][Math.floor(r.next() * 3)], by ? 8 : 8 + Math.floor(r.next() * 3) * 2, 1 + Math.floor(r.next() * 4));
land('underground', { sketch: s, title: '지하 발굴장', outdoor: false, seed: 51, wet: '~', fish: 0, rimRock: RK, rimPiece: (r, by) => stone(RK, r, by), cliff: { R: RK, tex: { sy: 1.25, band: 0.3 }, f: speck, skip: C.unseen(s) }, sky: [12, 9, 8], json: () => ({ gloom: 0.64, npcs }),
  of: { '.': 'floor', s: 'floor', '/': 'floor', ':': 'deep', '^': 'rock', X: 'mass', '~': 'pool', O: 'pit' },
  mat: { floor: { level: 2, R: FL, f: C.dirt(FL, RK, 4), rim: 1, face: RK, drop: { pool: 5, pit: 10 } }, deep: { level: 2, R: DP, f: deepF, rim: 1, face: RK, drop: { pit: 10 } }, ...M,
    pool: { level: 0, wet: 1, alone: 1, R: WT, soft: 4, f: water(WT, { shallow: 5, deep: 13, bed: DP[4] }) }, pit: { level: 0, R: V, soft: 3, dark: 1, f: crack, rim: 0, drop: { floor: 0, deep: 0 } } },
  put: { s: sign,
    '.': (S, x, y, a, b, n, r) => { const q = r.next(); if (q < 0.035 && S.D.isOpen(a, b)) S.put(N.rock(RK, 6 + (a % 2), 5, b % 5), x + 3, y + 12, { shade: 0.3 }); },
    ':': (S, x, y, a, b, n, r) => { const q = r.next(); if (q < 0.05 && S.D.isOpen(a, b)) S.put(N.rock(DP, 7, 6, b % 5), x + 3, y + 12, { shade: 0.3 }); },
    '^': (S, x, y, a, b, n, r) => { const by = [[1, 0], [-1, 0], [0, -1]].some(([i, j]) => S.D.isOpen(a + i, b + j) && S.D.z.at(a + i, b + j) === S.D.z.at(a, b)); const q = r.next(), low = [1, 2, 3, 4].some(k => S.D.isOpen(a, b - k)); if (by) S.put(low ? N.rock(RK, 16 + (a % 3) * 3, 7 + ((a + b) % 2) * 2, 1 + ((a + b) % 5)) : q < 0.1 ? C.spike(RK, 11, 17 + (a % 3) * 4, a * 7 + b) : stone(RK, r), x + r.range(-1, 3), y + 13); },
    '~': (S, x, y, a, b, n, r) => { const q = r.next(), z = S.zb(x + 8, y + 8) + 1; if (q < 0.12) S.fx.push(['glint', x + 8, y + 8, z]); else if (q < 0.24) S.fx.push(['drip', x + 8, y + 8, z]); },
    O: (S, x, y, a, b, n, r) => { if (r.next() < 0.5) S.fx.push(['glint', x + 8, y + 8, S.zb(x + 8, y + 8) + 1]); } },
  before: S => { const p = (x, y) => [S.px(x) + 8, S.py(y) + 8]; C.rails(S, [[S.px(24) + 8, S.py(45) + 200], p(24, 20)], RK); C.rails(S, [p(5, 20), p(37, 20)], RK); C.shaft.paint(S, S.px(43), S.py(18)); },
  solids: S => { const at = (x, y) => [S.px(x) + 8, S.py(y) + 8, S.base(S.px(x) + 8, S.py(y) + 8)], wall = (x, y) => [S.px(x) + 8, S.py(y) + 1, S.base(S.px(x) + 8, S.py(y) + 9)];
    C.tent(S, S.px(14) + 3, S.py(28) - 3, 42, 25, 27); S.feet.push([S.px(14), S.py(26), S.px(17), S.py(28)]); C.crate(S.px(12) + 8, S.py(28) + 13, 28);
    CART.forEach(([x, y], i) => { if (i % 2) return; const [X, Y, Z] = at(x, y); C.cart(X + 8, Y, Z, { ore: ['terra', 'coal', 'brass'][i / 2], seed: i + 2, along: 'x' }); S.feet.push([S.px(x), S.py(y), S.px(x) + 32, S.py(y) + 16]); });
    for (const [x, y] of [[4, 20], [38, 20]]) { const [X, Y, Z] = at(x, y); C.buffer(X, Y, Z); S.feet.push([S.px(x) + 2, S.py(y), S.px(x) + 14, S.py(y) + 16]); }
    { const [, , Z] = at(24, 44); C.frame(S.px(25), S.py(42), Z, 58, 36); } C.shaft.kerb(S, S.px(43), S.py(18)); S.feet.push([S.px(43), S.py(18), S.px(46), S.py(20)]);
    for (const [x, y, k] of [[13, 14, 1], [22, 14, 2], [34, 14, 3], [22, 26, 0], [28, 26, 0]]) { if (!k) continue; const [X, Y, Z] = wall(x, y); C.adit(X, Y, Z, { seed: k, w: 22, h: 21 }); } },
  after: S => { S.lights.push([S.px(25), S.py(44), 28 + 12, 70, 0.36, 0]);
    for (const [id, [x, y]] of Object.entries(DIG)) { const q = x * 3 + y, big = N.rock(/_r/.test(id) ? DP : RK, 18, 19, q % 7), sm = N.rock(/_r/.test(id) ? DP : RK, 9, 7, q % 5); S.put(big, S.px(x) + 8 - big.w / 2, S.py(y) + 12, { shade: 0.3 }); S.put(sm, S.px(x) + (q % 2 ? 9 : -1), S.py(y) + 15, { shade: 0.2, thin: 1 }); }
    for (const [x, y] of LAMP) P.lamplight(S, S.px(x) + 6, S.py(y) + 13);
    S.put(barrel(), S.px(13), S.py(27) + 13); S.put(barrel(), S.px(4), S.py(21) + 13); S.lights.push([S.px(44) + 8, S.py(18) + 8, 2 * 28 - 4, 50, 0.3, 0]);
    for (const x of [21, 25, 29]) S.lights.push([S.px(x), S.py(12) + 8, 3 * 28, 40, 0.3, 1]); },
});
