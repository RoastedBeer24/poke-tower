// 대공동 상층, laid out for the low camera (2026-12: steps of one tile): the highest shelves inside the great crater. You come out of a tunnel in the crater's wall on to a grassy terrace (2); a stream falls down the wall beside it, crosses
// the terrace under a bridge and drops to a tarn on the meadow below (1), runs out of it to the south and drops once more to the lowest shelf (0), where the way goes on down into the crater (대공동 중층). Pale rock, light woods, a few
// crystals that grew up from below.
import { bedrock, blend, col, land, lawn, MAT, N, nz, P, path, rand, water } from '../land.mjs'; import { Sketch } from '../design.mjs'; import { flowerCell, grassCell, sign, woods } from '../cells.mjs'; import * as C from '../cave.mjs';
const L = blend(col('lawn'), col('lime'), 0.3), RK = blend(col('stone'), col('cream'), 0.4), WT = blend(col('aqua'), col('sea'), 0.4), PA = blend(col('gravel'), col('earth'), 0.3), CR = blend(col('aqua'), col('lilac'), 0.35);
const s = new Sketch(58, 52, '^', { wall: '^', open: '.,"=/H', keep: '~' }); s.tile = true;
// ---- how high it lies: the lowest shelf (0), the meadow (1), the terrace (2), the crater's wall round the north, the west and the east (4, 5)
s.z.rect(1, 0, 0, 58, 36).rect(2, 0, 0, 58, 19).rect(4, 0, 0, 58, 7).rect(5, 0, 0, 58, 3).rect(4, 0, 0, 3, 19).rect(4, 55, 0, 3, 19).rect(3, 0, 19, 2, 17).rect(3, 56, 19, 2, 17);
// ---- open ground
s.room('.', 5, 8, 48, 10, 2).room('.', 4, 23, 23, 12, 2).room('.', 26, 24, 9, 11, 1).room('.', 38, 23, 16, 12, 2).rect('.', 33, 31, 7, 3); s.room('.', 5, 40, 30, 10, 2).room('.', 38, 40, 16, 9, 2);
// ---- the stream: down the wall, over the terrace, into the tarn, on to the south and down again
s.rect('~', 30, 0, 3, 23).room('~', 26, 22, 12, 7, 2).rect('~', 34, 28, 3, 13).room('~', 32, 40, 8, 5, 1).rect('~', 35, 44, 3, 8);
// ---- roads
s.road([[13, 7], [13, 13], [29, 13]]).road([[33, 13], [47, 13]]).road([[13, 13], [13, 18]]).road([[13, 21], [13, 31], [33, 31]]).road([[37, 31], [45, 31]]).road([[21, 31], [21, 35]]).road([[21, 38], [21, 47], [27, 47], [27, 51]]).road([[21, 47], [34, 47]]).road([[38, 47], [46, 47]]);
s.ramp(13, 19, 2).ramp(21, 36, 2); s.deck(29, 13, 5, 2, 'x').deck(33, 31, 5, 2, 'x').deck(34, 47, 5, 2, 'x');
// ---- tall grass and flowers, in beds
s.room('"', 6, 14, 6, 3, 1, '.').room('"', 41, 9, 8, 3, 1, '.').room('"', 5, 25, 6, 5, 1, '.').room('"', 17, 25, 6, 4, 1, '.').room('"', 45, 24, 7, 5, 1, '.').room('"', 7, 42, 8, 4, 1, '.').room('"', 44, 42, 7, 4, 1, '.').room('"', 25, 41, 5, 4, 1, '.');
s.room(',', 18, 9, 6, 2, 0, '.').room(',', 38, 15, 6, 2, 0, '.').room(',', 5, 32, 5, 2, 0, '.').room(',', 27, 30, 4, 1, 0, '.').room(',', 40, 25, 3, 3, 0, '.').room(',', 10, 47, 6, 2, 0, '.');
for (const [x, y, w, h] of [[0, 0, 13, 1], [15, 0, 15, 1], [33, 0, 25, 1], [0, 0, 1, 52], [57, 0, 1, 52], [0, 51, 27, 1], [29, 51, 6, 1], [38, 51, 20, 1]]) s.rect('^', x, y, w, h);
// ---- what stands on open ground
const GEM = [[5, 9, 20, 34, 1], [27, 8, 18, 30, 2], [35, 8, 18, 28, 3], [52, 16, 18, 26, 4], [4, 33, 16, 20, 5], [53, 33, 16, 22, 6], [25, 23, 16, 26, 7], [51, 24, 20, 34, 8], [6, 48, 16, 20, 9], [52, 41, 20, 32, 1], [34, 41, 14, 20, 2]], BLD = [[38, 8, 2], [17, 23, 3], [40, 33, 1], [6, 41, 2], [41, 48, 3]];
for (const l of [GEM, BLD]) for (const [x, y] of l) s.block(x, y);
s.way(13, 7, 'asdal/ruins', 2, 'down').way(14, 7, 'asdal/ruins', 2, 'down').way(27, 51, 'asdal/crater_mid', 0, 'up').way(28, 51, 'asdal/crater_mid', 1, 'up'); s.spawn = { x: 13, y: 9 }; s.free.add('13,7').add('14,7'); s.hand.add('13,7').add('14,7');
s.sign(16, 9, '대공동 상층\n\n거대한 구덩이 안쪽, 가장 높은 풀밭.\n굴을 따라 오르면 고대 유적으로 돌아간다.').sign(25, 46, '남쪽: 대공동 중층\n\n폭포를 따라 구덩이 아래로 내려가는 길.\n아래로 갈수록 낯선 포켓몬이 나타난다.');
s.spots = { tunnel: [13, 9], tarn: [[31, 26, 'x']] }; s.finish(); if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
const rk = bedrock(RK, L, 3, { drift: 0.7 });
land('crater_top', { sketch: s, title: '대공동 상층', seed: 31, tall: '"', wet: '~', cliff: { R: RK, tex: { sy: 1.1, band: 0.18 } }, sky: [168, 200, 212], haze: [214, 232, 238, 0.4], rimRock: RK, run: (x, y) => x > 28 && (y < 23 || y > 28 && (y < 40 || y > 44)),
  of: { '.': 'grass', ',': 'grass', '"': 'grass', s: 'grass', '=': 'path', '/': 'path', '^': 'rock', '~': 'pond', H: 'pond' },
  mat: { grass: { level: 2, R: L, f: lawn(L), face: blend(col('earth'), RK, 0.4), hang: 1, drop: { pond: 6 }, rim: 1 }, rock: { level: 2.1, R: RK, soft: 4, f: rk, rim: 1, face: RK, drop: { pond: 8 } },
    pond: { level: 0, wet: 1, alone: 1, R: WT, soft: 6, bed: col('sand')[4], f: water(WT, { still: 1, shallow: 6, deep: 15, bed: col('sand')[4] }) }, path: { level: 1.9, R: PA, f: path(PA), rim: 0, soft: 6, drop: { pond: 5 }, face: PA } },
  pond: { reeds: 0, lily: 0.06 },
  put: { '"': grassCell(['lime', 'leaf', 'lawn']), ',': flowerCell([['white', 'yellow'], ['lilac', 'white'], ['pink', 'white']]), s: sign,
    '.': (S, x, y, a, b) => { const q = rand(a, b, 71); if (q < 0.025) S.put(N.rock(RK, 10, 8, b % 5), x + 2, y + 12, { shade: 0.3 }); else if (q < 0.07) S.put(N.tuft(q < 0.05 ? 'lime' : 'lawn', 9, 9, 1 + (a % 4)), x + 2, y + 12, { shade: 0 }); } },
  wood: { ...woods({ kinds: ['lime', 'leaf', 'lime'], k: 1.15, gap: 38 }), on: '^', hide: 1, bush: (r, north) => { const q = r.next(); return q < 0.6 ? N.rock(RK, 14 + Math.floor(r.next() * 3) * 4, north ? 9 : 11 + Math.floor(r.next() * 2) * 4, 1 + Math.floor(r.next() * 4)) : N.bush(q < 0.8 ? 'lime' : 'leaf', 16 + Math.floor(r.next() * 2) * 4, north ? 10 : 12 + Math.floor(r.next() * 2) * 3, 1 + Math.floor(r.next() * 4)); } },
  before: S => { for (const [x, y, w, h, k] of GEM) { const p = C.prisms(CR, w, h, k, 6); S.put(p, S.px(x) + 8 - p.w / 2, S.py(y) + 14, { shade: 0.4, thin: 1 }); S.fx.push(['glint', S.px(x) + 8, S.py(y) + 4, undefined, 1]); S.lights.push([S.px(x) + 8, S.py(y) + 12, S.zb(S.px(x) + 8, S.py(y) + 10) + 12, 30, 0.34, 0]); } for (const [x, y, k] of BLD) S.put(N.rock(RK, 15, 13, k), S.px(x), S.py(y) + 14, { shade: 0.4 }); },
  solids: S => { C.tunnel(S.px(14), S.py(7) + 2.5, S.base(S.px(14), S.py(7) + 8), { R: RK, w: 40, h: 40 }); S.feet.push([S.px(10), S.py(5), S.px(13), S.py(7) + 2], [S.px(15), S.py(5), S.px(18), S.py(7) + 2]); } });
void MAT; void P; void nz;
