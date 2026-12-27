// 대공동 상층: the highest shelf inside the great crater. You come out of a tunnel in the crater's wall on to a grassy terrace; a stream falls down the wall beside it, rests in a tarn on the meadow below
// and drops again to the lowest shelf, where the way goes on down into the crater (대공동 중층). Pale rock, light woods, a few crystals that grew up from below.
import { bedrock, blend, col, land, lawn, MAT, mix, N, P, path, rand, water } from '../land.mjs'; import { Sketch } from '../design.mjs'; import { nz } from '../kit.mjs'; import { flowerCell, grassCell, sign, woods } from '../cells.mjs';
const L = blend(col('lawn'), col('lime'), 0.3), F = col('floor'), RK = blend(col('stone'), col('cream'), 0.4), WT = blend(col('aqua'), col('sea'), 0.4), PA = blend(col('gravel'), col('earth'), 0.3), CR = blend(col('aqua'), col('lilac'), 0.35);
const s = new Sketch(56, 46, '^', { wall: '^', open: '.,"=/H', keep: '~' });
// the shelves: the meadow, the terrace above it, and the crater's wall in steps round the north, the west and the east
s.z.rect(1, 0, 0, 56, 32).blob(1, 9, 32, 10, 3.4, { seed: 2 }).blob(1, 45, 32, 11, 3.6, { seed: 3 });
s.z.rect(2, 0, 0, 56, 17).blob(2, 5, 17, 5, 2.4, { seed: 6 }).blob(2, 41, 17, 12, 3, { seed: 5 });
s.z.rect(3, 0, 0, 56, 6).blob(3, 30, 6, 8, 2.6, { seed: 7 }).blob(3, 1, 14, 5, 17, { seed: 2 }).blob(3, 55, 14, 5, 17, { seed: 4 }).rect(4, 0, 0, 56, 4).blob(4, 0, 9, 3.4, 10, { seed: 3 }).blob(4, 56, 9, 3.4, 10, { seed: 5 }).rect(5, 0, 0, 56, 2);
// open ground
s.blob('.', 15, 11.5, 9, 3.6, { seed: 2 }).blob('.', 42, 11.5, 9, 3.4, { seed: 3 }).blob('.', 25.5, 13, 3.4, 2, { seed: 4 }).blob('.', 35, 13, 3.4, 2, { seed: 5 });
s.blob('.', 15, 24.5, 10, 5.5, { seed: 4 }).blob('.', 45, 25, 7.5, 5, { seed: 5 }).blob('.', 27, 29, 10, 2.4, { seed: 6 }).blob('.', 40, 29, 5, 2.2, { seed: 7 });
s.blob('.', 24, 40, 12, 4.4, { seed: 7 }).blob('.', 48, 40.5, 6, 3.6, { seed: 8 }).blob('.', 38, 40.5, 5, 2.4, { seed: 9 });
// the stream: down the wall, a pool on the terrace, the tarn, and on to the south
s.run('~', [[30, -2], [30.4, 4], [30, 9]], 3, { rough: 0.2 }).blob('~', 30, 10.6, 3.6, 2, { rough: 0.2, seed: 3 }).run('~', [[30, 11], [30.2, 16], [30.6, 20]], 3, { rough: 0.2 }).blob('~', 31, 23, 6.6, 3.4, { rough: 0.2, seed: 5 });
s.run('~', [[35, 24.6], [38, 27.5], [39.6, 31], [40, 36], [41.6, 41], [42.6, 48]], 3, { rough: 0.2 }).blob('~', 40.4, 36.6, 3, 2, { rough: 0.3, seed: 4 });
s.trail([[15.5, 7], [15.5, 11], [15, 15], [15, 16.4]], 24, 3.4).trail([[15, 21], [16, 25], [20, 29], [23, 31.4]], 24, 3.4).trail([[23, 36], [24.4, 40], [26.5, 44], [26.5, 48]], 24, 3.6);
s.trail([[16, 12.6], [21, 13.5], [26, 13.5]], 20, 3).trail([[35, 13.5], [40, 12.6], [46, 12]], 20, 3).trail([[21, 28.8], [28, 29.4], [35, 29.4]], 20, 3).trail([[42, 29.4], [45, 27], [46, 24]], 20, 3).trail([[25, 40.6], [32, 41], [37, 40.6]], 20, 3).trail([[45, 40.6], [49, 40.6]], 20, 3);
s.ramp(14, 17, 3, 4); s.ramp(22, 32, 3, 4);
s.deck(27, 13, 7, 2, 'x').deck(36, 29, 6, 2, 'x').deck(38, 40, 7, 2, 'x');
// the tunnel's mouth in the wall
s.rect('.', 12, 6, 8, 3, '^'); s.block(12, 6, 3, 1).block(17, 6, 3, 1);
s.rect('.', 25, 26, 13, 2, '^').blob('.', 23.4, 22.6, 2.4, 3, { seed: 9, on: '^' });   // the tarn's shore lies open: nothing tall between it and the eye
// what is left inside the wall: light woods here, bare shelves of rock there
for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.at(x, y) === '^' && s.z.at(x, y) < 3 && nz(x * 16, y * 16, 120, 5) + (y > 30 ? 0.08 : 0) > 0.47) s.set(x, y, '#');
for (let y = 31; y < 39; y++) for (let x = 34; x < 46; x++) s.set(x, y, '^', '#');   // the last fall drops through a bare gorge: no crowns before it
s.block(24, 15, 3, 2).block(32, 15, 4, 2).block(34, 31, 2, 1).block(42, 31, 2, 1);   // nothing stands at a bridge's foot
s.blob('"', 9, 12.6, 3, 1.5, { on: '.' }).blob('"', 45, 10.6, 3.6, 1.4, { on: '.', seed: 2 }).blob('"', 9, 25, 3, 2.6, { on: '.', seed: 3 }).blob('"', 21, 22, 3, 1.5, { on: '.', seed: 4 }).blob('"', 47, 23.4, 3.6, 2, { on: '.', seed: 5 }).blob('"', 16, 40, 3.4, 2, { on: '.', seed: 6 }).blob('"', 31, 42.6, 3.4, 1.3, { on: '.', seed: 7 }).blob('"', 50, 41.6, 2.6, 1.5, { on: '.', seed: 8 });
s.blob(',', 21, 10, 2.4, 1.2, { on: '.' }).blob(',', 39, 10.4, 2.4, 1.1, { on: '.', seed: 2 }).blob(',', 12, 21, 2.6, 1.3, { on: '.', seed: 3 }).blob(',', 43, 28, 2.2, 1.1, { on: '.', seed: 4 }).blob(',', 29, 38, 2.6, 1.2, { on: '.', seed: 5 }).blob(',', 19, 26.6, 2, 1.2, { on: '.', seed: 6 });
for (const [x, y] of [[8, 9], [22, 15], [38, 14], [49, 13], [7, 22], [24, 26], [50, 27], [14, 37], [33, 38], [51, 38]]) s.set(x, y, 'k', '.#'); for (const [x, y] of [[20, 8], [47, 9], [6, 28], [51, 21], [13, 43], [46, 43], [26, 10], [34, 10], [25, 20], [37, 21], [44, 31], [36, 37], [45, 37], [9, 20], [19, 37], [52, 43], [5, 34]]) s.set(x, y, 'c', '.#^');
s.way(15, 6, 'asdal/ruins', 2, 'down').way(16, 6, 'asdal/ruins', 2, 'down').way(26, 45, 'asdal/crater_mid', 0, 'up').way(27, 45, 'asdal/crater_mid', 1, 'up'); s.spawn = { x: 15, y: 8 };
s.sign(18, 9, '대공동 상층\n\n거대한 구덩이 안쪽, 가장 높은 풀밭.\n굴을 따라 오르면 고대 유적으로 돌아간다.').sign(22, 41, '남쪽: 대공동 중층\n\n폭포를 따라 구덩이 아래로 내려가는 길.\n아래로 갈수록 낯선 포켓몬이 나타난다.');
s.spots = { tunnel: [15, 7], tarn: [[31, 23, 'x']] }; s.finish();
const rk = bedrock(RK, L, 3, { drift: 0.7 });
if (process.argv.includes('--plan')) console.log(s.text()); else land('crater_top', { sketch: s, title: '대공동 상층', seed: 31, tall: '"', wet: '~', cliff: { R: RK, tex: { sy: 1.1, band: 0.18 } }, sky: [168, 200, 212], haze: [214, 232, 238, 0.4],
  of: { '.': 'grass', ',': 'grass', '"': 'grass', k: 'grass', c: 'grass', s: 'grass', '/': 'grass', '#': 'floor', '^': 'rock', '~': 'pond', H: 'pond' },
  mat: { grass: { level: 2, R: L, f: lawn(L), face: blend(col('earth'), RK, 0.4), hang: 1, drop: { pond: 6 }, rim: 1 }, floor: { level: 1.8, R: F, f: MAT.moss(F, 8), rim: 0, hang: 1, drop: { pond: 6 }, face: blend(col('earth'), col('mud'), 0.3) }, rock: { level: 2.1, R: RK, soft: 4, f: rk, rim: 1, face: RK, drop: { pond: 8 } },
    pond: { level: 0, wet: 1, alone: 1, R: WT, soft: 7, f: water(WT, { still: 1, shallow: 6, deep: 15, bed: col('sand')[4] }) }, path: { level: 1.9, R: PA, f: path(PA), rim: 0, soft: 6, drop: { pond: 5 }, face: PA } },
  pond: { reeds: 0.12, lily: 0.06 },
  put: { '"': grassCell(['lime', 'leaf', 'lawn']), ',': flowerCell([['white', 'yellow'], ['lilac', 'white'], ['pink', 'white']]), s: sign, k: (S, x, y, a) => S.put(N.rock(RK, 24, 18, a % 5), x - 5, y + 14),
    c: (S, x, y, a, b) => { S.put(P.crystal(CR, 20 + (a % 3) * 4, 26 + (b % 3) * 7, a + b), x - 4, y + 14, { shade: 0.4 }); S.fx.push(['glint', x + 8, y + 2, undefined, 1]); S.lights.push([x + 8, y + 10, S.zb(x + 8, y + 10) + 12, 30, 0.34, 0]); },
    '.': (S, x, y, a, b) => { const q = rand(a, b, 71); if (q < 0.025) S.put(N.rock(RK, 10, 8, b % 5), x + 2, y + 12, { shade: 0.3 }); else if (q < 0.07) S.put(N.tuft(q < 0.05 ? 'lime' : 'lawn', 9, 9, 1 + (a % 4)), x + 2, y + 12, { shade: 0 }); } },
  wood: [woods({ kinds: ['lime', 'leaf', 'lime', 'fir:pinegr'], bushes: ['lime', 'leaf'], berry: 'lilac' }), { on: '^', gap: 104, sizes: [1, 0.62, 0.4], kinds: [{ w: 40, h: 30, n: 2, trunk: 0, pic: (w, h, q) => N.rock(RK, w, h, q) }], bush: r => (r.next() < 0.1 ? N.rock(RK, 14 + Math.floor(r.next() * 3) * 4, 11 + Math.floor(r.next() * 2) * 3, 1 + Math.floor(r.next() * 4)) : r.next() < 0.1 ? N.tuft('lime', 10, 10, 1 + Math.floor(r.next() * 4)) : null) }],
  after: S => { const m = P.caveMouth(RK, 126, 78, 36, null, col('navy')); S.put(m, S.px(16) - m.w / 2, S.py(6) + 2, { shade: 0, tall: 1, z: 2 * 28 }); },
});
void mix;
