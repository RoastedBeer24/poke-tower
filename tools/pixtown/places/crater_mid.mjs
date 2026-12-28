// 대공동 중층: bare shelves of rock halfway down the great crater. The river that left the meadow above comes over the wall, crosses three shelves and falls from each to the next;
// from the lowest it drops into the mist. The way winds down beside it: west on the upper shelf, east on the middle one, and into a cave beside the last pool (대공동 하층).
import { bedrock, blend, clamp, col, land, lawn, MAT, mix, N, P, path, rand, step, water } from '../land.mjs'; import { Sketch } from '../design.mjs'; import { nz } from '../kit.mjs'; import { grassCell, sign, woods } from '../cells.mjs';
const L = blend(col('lawn'), col('teal'), 0.3), RK = blend(col('stone'), col('slate'), 0.28), WT = blend(col('aqua'), col('sea'), 0.5), PA = blend(col('gravel'), RK, 0.4), CR = blend(col('aqua'), col('lilac'), 0.35), MI = blend(col('white'), col('sky'), 0.22), F = blend(col('floor'), col('teal'), 0.2);
const PV = blend(col('coal'), col('navy'), 0.3);
const s = new Sketch(52, 50, '^', { wall: '^', open: '.,"=/H', keep: '~_' });
// the shelves (2, 3, 4) over the cloud that hides the bottom (0), and the crater's wall round them
s.z.rect(2, 0, 0, 52, 43).blob(2, 11, 43, 9, 2.4, { seed: 2 }).blob(2, 40, 43, 10, 2.8, { seed: 3 });
s.z.rect(3, 0, 0, 52, 31).blob(3, 30, 31, 6, 2.2, { seed: 4 }).blob(3, 47, 31, 5, 2.4, { seed: 5 });
s.z.rect(4, 0, 0, 52, 16).blob(4, 20, 16, 6, 2.4, { seed: 6 }).blob(4, 42, 16, 8, 2.6, { seed: 7 });
s.z.blob(5, 0, 22, 4.4, 27, { seed: 2 }).blob(5, 52, 22, 4.4, 27, { seed: 3 }).blob(5, 44, 0, 9, 3, { seed: 4 }).blob(5, 5, 0, 8, 2.6, { seed: 5 }).blob(6, -1, 14, 3, 16, { seed: 6 }).blob(6, 53, 14, 3, 16, { seed: 7 }).blob(6, 46, -1, 7, 2.6, { seed: 8 });
// open ground on each shelf
s.blob('.', 17, 8, 12, 5.4, { seed: 2 }).blob('.', 43, 9.5, 4.6, 3.6, { seed: 3 }).blob('.', 30, 5, 5, 3, { seed: 4 });
s.blob('.', 12, 24, 8.6, 4.6, { seed: 5 }).blob('.', 36, 25, 10, 4, { seed: 6 }).blob('.', 21, 25, 4, 2.4, { seed: 7 });
s.blob('.', 13, 38.6, 9, 2.6, { seed: 8 }).blob('.', 39, 37.6, 8, 3.6, { seed: 9 }).blob('.', 10, 34, 4, 2.6, { seed: 3 }).blob('.', 26, 39.6, 5, 1.8, { seed: 4 });
// the river
s.run('~', [[38, -2], [37.6, 4], [37, 8.4], [33, 11.4], [30, 13.4], [29.4, 16], [29, 19]], 3, { rough: 0.2 }).blob('~', 28, 19.6, 5, 2.4, { rough: 0.2, seed: 3 });
s.run('~', [[25.6, 20.6], [23.6, 23], [23, 27], [21.4, 30], [20.6, 33]], 3, { rough: 0.2 }).blob('~', 19.4, 34.4, 4.6, 2.2, { rough: 0.2, seed: 5 });
s.run('~', [[22, 35.4], [25, 36.4], [27.2, 38], [27.6, 40], [27.6, 42.4]], 3, { rough: 0.2 });
for (let y = 43; y < 50; y++) for (let x = 0; x < 52; x++) if (s.z.at(x, y) === 0) s.set(x, y, '_');   // the depth: the river ends in the air
s.trail([[20.5, -2], [20.5, 3], [17, 8], [12, 12], [10, 15.4]], 24, 3.6).trail([[10, 20], [11, 23.6], [16, 24.6], [20, 24.6]], 24, 3.4).trail([[27, 24.6], [32, 24.6], [37, 26], [39, 30.4]], 24, 3.4).trail([[39, 35], [38.6, 38], [34, 39.6], [31, 39.6]], 24, 3.4).trail([[24, 39.6], [18, 39.4], [14.6, 37.4], [15.4, 35], [13, 33.6]], 24, 3.4);
s.trail([[19, 7], [26, 6.4], [34, 6.6]], 20, 3).trail([[41, 6.6], [44, 9]], 20, 3);
s.ramp(9, 16, 3, 4); s.ramp(38, 31, 3, 4);
s.deck(34, 6, 7, 2, 'x').deck(20, 24, 7, 2, 'x').deck(24, 39, 7, 2, 'x');
// the cave's mouth beside the last pool
s.rect('O', 11, 35, 4, 2); s.free.add('12,35').add('13,35');   /* a cleft in the lowest shelf: you step down into it from the north */
for (let y = 0; y < 43; y++) for (let x = 0; x < s.w; x++) if (s.at(x, y) === '^' && s.z.at(x, y) < 5 && nz(x * 16, y * 16, 110, 9) - y * 0.006 > 0.52) s.set(x, y, '#');   // a few stands of trees on the upper shelves
s.block(32, 8, 2, 1).block(41, 8, 2, 1).block(18, 26, 2, 1).block(27, 26, 2, 1).block(22, 41, 2, 1).block(31, 41, 2, 1);   // nothing stands at a bridge's foot
s.blob('"', 22, 10.4, 3.6, 1.6, { on: '.' }).blob('"', 44, 11, 2.6, 1.4, { on: '.', seed: 2 }).blob('"', 8, 26, 2.6, 2, { on: '.', seed: 3 }).blob('"', 43, 23.6, 3.4, 1.5, { on: '.', seed: 4 }).blob('"', 43, 39.6, 3, 1.4, { on: '.', seed: 5 }).blob('"', 8, 39.4, 2.6, 1.2, { on: '.', seed: 6 }).blob('"', 12, 6, 3, 1.4, { on: '.', seed: 7 });
for (const [x, y] of [[9, 9], [25, 10], [46, 8], [6, 22], [31, 28], [45, 27], [17, 36], [34, 36], [46, 39], [15, 41]]) s.set(x, y, 'k', '.#^'); for (const [x, y] of [[27, 3], [14, 13], [33, 14], [47, 13], [5, 28], [17, 21], [33, 21], [47, 21], [26, 29], [43, 29], [7, 35], [24, 33], [33, 33], [46, 34], [20, 41], [36, 41], [5, 41]]) s.set(x, y, 'c', '.#^');
s.way(20, 0, 'asdal/crater_top', 2, 'down').way(21, 0, 'asdal/crater_top', 3, 'down').way(12, 35, 'asdal/crater_low', 0, 'up').way(13, 35, 'asdal/crater_low', 1, 'up'); s.spawn = { x: 20, y: 2 };
s.sign(23, 2, '대공동 중층\n\n구덩이 벽을 타고 강이 떨어지는 바위 턱.\n발밑으로는 구름이 깔려 바닥이 보이지 않는다.\n북쪽: 대공동 상층').sign(9, 34, '바위 틈 아래: 대공동 하층\n\n수정이 빛나는 동굴.\n이 아래에는 아주 오래된 것과 아주 먼 훗날의 것이 함께 산다고 한다.');
s.spots = { cave: [12, 34], brink: [[27, 42, 'x']] }; s.finish();
const rk = bedrock(RK, L, 5, { drift: 0.62 }), depth = (x, y) => { const h = nz(x, y * 1.7, 74, 5) * 0.6 + nz(x, y * 1.7, 30, 6) * 0.28 + nz(x, y * 1.7, 12, 7) * 0.12, l = nz(x - 5, (y - 6) * 1.7, 74, 5) * 0.6 + nz(x - 5, (y - 6) * 1.7, 30, 6) * 0.28 + nz(x - 5, (y - 6) * 1.7, 12, 7) * 0.12; return step(MI, clamp(0.36 + h * 0.62 + (h - l) * 1.9, 0.2, 0.99)); };   // the sea of cloud that fills the crater below: it drifts (move 9), as the sky pillar's does
if (process.argv.includes('--plan')) console.log(s.text()); else land('crater_mid', { sketch: s, title: '대공동 중층', seed: 37, tall: '"', wet: '~', cliff: { R: RK, tex: { sy: 1.15, band: 0.2 } }, sky: [156, 192, 220], haze: [206, 224, 238, 0.44],
  of: { '.': 'turf', '"': 'turf', k: 'turf', s: 'turf', '/': 'turf', '#': 'floor', '^': 'rock', c: 'rock', '~': 'river', H: 'river', _: 'depth', O: 'pit' },
  mat: { turf: { level: 2, R: L, f: (g => (x, y) => { const c = g(x, y); return nz(x, y, 34, 9) > 0.66 ? mix(c, RK[4], 0.6) : c; })(lawn(L)), face: RK, hang: 1, drop: { river: 6, pit: 12 }, rim: 1 }, floor: { level: 1.9, R: F, f: MAT.moss(F, 8), rim: 0, hang: 1, drop: { river: 6 }, face: RK },
    rock: { level: 2.1, R: RK, soft: 4, f: rk, rim: 1, face: RK, drop: { river: 8 } }, river: { level: 0, wet: 1, alone: 1, R: WT, soft: 6, f: water(WT, { shallow: 5, deep: 14 }) }, path: { level: 1.9, R: PA, f: path(PA), rim: 0, soft: 6, drop: { river: 5 }, face: PA },
    pit: { level: 0, R: PV, soft: 4, f: (x, y, d) => (d < 2 ? RK[2] : d < 5 ? RK[1] : d < 8 ? PV[1] : PV[0]), rim: 0, drop: { turf: 0, path: 0 } },
    depth: { level: 0, wet: 1, move: 9, alone: 1, R: MI, soft: 12, rim: 0, f: depth } },
  put: { '"': grassCell(['teal', 'lawn', 'pinegr']), s: sign, k: (S, x, y, a) => S.put(N.rock(RK, 26, 20, a % 5), x - 6, y + 14),
    c: (S, x, y, a, b) => { S.put(P.crystal(CR, 20 + (a % 3) * 5, 28 + (b % 3) * 8, a + b), x - 5, y + 14, { shade: 0.4 }); S.fx.push(['glint', x + 8, y, undefined, 1]); S.lights.push([x + 8, y + 10, S.zb(x + 8, y + 10) + 12, 34, 0.4, 0]); },
    '.': (S, x, y, a, b) => { const q = rand(a, b, 71); if (q < 0.035) S.put(N.rock(RK, 10, 8, b % 5), x + 2, y + 12, { shade: 0.3 }); else if (q < 0.065) S.put(N.tuft('teal', 9, 9, 1 + (a % 4)), x + 2, y + 12, { shade: 0 }); } },
  wood: [woods({ kinds: ['fir:pinegr', 'fir:teal', 'leaf'], bushes: ['pinegr', 'leaf'], berry: null, rock: RK }), { on: '^', gap: 96, sizes: [1, 0.62, 0.4], kinds: [{ w: 40, h: 30, n: 2, trunk: 0, pic: (w, h, q) => N.rock(RK, w, h, q) }], bush: r => (r.next() < 0.1 ? N.rock(RK, 14 + Math.floor(r.next() * 3) * 4, 11 + Math.floor(r.next() * 2) * 3, 1 + Math.floor(r.next() * 4)) : r.next() < 0.08 ? N.tuft('teal', 10, 10, 1 + Math.floor(r.next() * 4)) : null) }],
  after: S => { S.lights.push([S.px(13), S.py(36), 2 * 28 - 6, 50, 0.3, 0]); },
});
