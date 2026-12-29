// 대공동 중층, laid out for the low camera (2026-12: steps of one tile): three bare shelves of rock halfway down the great crater. The river that left the meadow above comes over the wall, crosses them and falls from each to the next; from
// the lowest it drops into the cloud that hides the bottom. The way winds down beside it: west on the upper shelf (4), over a bridge to the east on the middle one (3), back west on the lowest (2) and into a cleft beside the last pool
// (대공동 하층: you step down into it facing south).
import { bedrock, blend, clamp, col, land, lawn, mix, N, nz, P, path, rand, step, water } from '../land.mjs'; import { Sketch } from '../design.mjs'; import { grassCell, sign, woods } from '../cells.mjs'; import * as C from '../cave.mjs';
const L = blend(col('lawn'), col('teal'), 0.3), RK = blend(col('stone'), col('slate'), 0.28), WT = blend(col('aqua'), col('sea'), 0.5), PA = blend(col('gravel'), RK, 0.4), CR = blend(col('aqua'), col('lilac'), 0.35), MI = blend(col('white'), col('sky'), 0.22), PV = blend(col('coal'), col('navy'), 0.3);
const s = new Sketch(58, 58, '^', { wall: '^', open: '.,"=/H', keep: '~_O' }); s.tile = true;
// ---- how high it lies: the shelves (4, 3, 2) over the cloud (0), and the crater's wall at the sides
s.z.rect(2, 0, 0, 58, 51).rect(3, 0, 0, 58, 35).rect(4, 0, 0, 58, 18).rect(6, 0, 0, 3, 18).rect(6, 55, 0, 3, 18).rect(5, 0, 18, 3, 17).rect(5, 55, 18, 3, 17).rect(4, 0, 35, 2, 16).rect(4, 56, 35, 2, 16);
// ---- open ground on each shelf
s.room('.', 5, 4, 27, 13, 2).rect('.', 20, 0, 4, 5).room('.', 41, 4, 12, 13, 2).rect('.', 30, 5, 13, 4); s.room('.', 5, 22, 18, 12, 2).room('.', 26, 22, 27, 12, 2); s.room('.', 5, 39, 29, 11, 2).room('.', 33, 39, 20, 11, 2);
// ---- the river: over the wall, along the first shelf, down, under the second bridge, down, and out into the air
s.rect('~', 36, 0, 3, 12).rect('~', 30, 11, 9, 3).rect('~', 30, 13, 3, 9).room('~', 25, 21, 11, 5, 1).rect('~', 22, 23, 5, 3).rect('~', 22, 25, 3, 13).room('~', 18, 38, 11, 6, 1).rect('~', 27, 41, 5, 3).rect('~', 30, 43, 3, 8);
for (let y = 51; y < 58; y++) for (let x = 0; x < 58; x++) s.set(x, y, '_');
// ---- roads
s.road([[21, 0], [21, 6], [35, 6]]).road([[39, 6], [46, 6], [46, 11]]).road([[21, 6], [21, 11], [10, 11], [10, 17]]).road([[10, 20], [10, 28], [21, 28]]).road([[25, 28], [44, 28], [44, 34]]).road([[44, 37], [44, 46], [34, 46]]).road([[29, 46], [15, 46]]).road([[13, 46], [13, 47]]).road([[13, 41], [17, 41], [17, 46]]).road([[13, 41], [13, 42]]).road([[13, 46], [15, 46]]);
s.ramp(10, 18, 2).ramp(44, 35, 2); s.deck(35, 6, 5, 2, 'x').deck(21, 28, 5, 2, 'x').deck(29, 46, 5, 2, 'x');
s.rect('O', 12, 43, 4, 3); for (let x = 12; x < 16; x++) for (const y of [43, 44, 45]) s.hand.add(x + ',' + y);   // the cleft
// ---- tall grass, in beds
s.room('"', 6, 6, 8, 4, 1, '.').room('"', 23, 12, 6, 4, 1, '.').room('"', 43, 12, 8, 4, 1, '.').room('"', 14, 23, 7, 4, 1, '.').room('"', 6, 30, 7, 3, 1, '.').room('"', 37, 23, 7, 4, 1, '.').room('"', 47, 29, 5, 4, 1, '.').room('"', 5, 40, 6, 4, 1, '.').room('"', 36, 41, 6, 4, 1, '.').room('"', 47, 40, 5, 5, 1, '.');
for (const [x, y, w, h] of [[0, 0, 21, 1], [23, 0, 13, 1], [39, 0, 19, 1], [0, 0, 1, 51], [57, 0, 1, 51]]) s.rect('^', x, y, w, h);
// ---- what stands on open ground
const GEM = [[17, 4, 18, 28, 1], [28, 4, 16, 24, 2], [50, 5, 20, 34, 3], [6, 15, 16, 22, 4], [42, 15, 18, 24, 5], [6, 23, 20, 32, 6], [49, 22, 20, 36, 7], [29, 32, 14, 20, 8], [17, 39, 16, 26, 9], [52, 47, 16, 22, 1], [36, 39, 18, 28, 2]], BLD = [[14, 14, 1], [44, 9, 2], [17, 31, 3], [35, 31, 1], [24, 49, 2], [39, 49, 3], [8, 48, 1]];
for (const l of [GEM, BLD]) for (const [x, y] of l) s.block(x, y);
s.way(21, 0, 'asdal/crater_top', 2, 'down').way(22, 0, 'asdal/crater_top', 3, 'down').way(13, 43, 'asdal/crater_low', 0, 'up').way(14, 43, 'asdal/crater_low', 1, 'up'); s.free.add('13,43').add('14,43'); s.spawn = { x: 21, y: 2 };
s.sign(24, 4, '대공동 중층\n\n구덩이 벽을 타고 강이 떨어지는 바위 턱.\n발밑으로는 구름이 깔려 바닥이 보이지 않는다.\n북쪽: 대공동 상층').sign(16, 41, '바위 틈 아래: 대공동 하층\n\n수정이 빛나는 동굴.\n이 아래에는 아주 오래된 것과 아주 먼 훗날의 것이 함께 산다고 한다.');
s.spots = { cave: [13, 42], brink: [[31, 50, 'x']] }; s.finish(); if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
const rk = bedrock(RK, L, 5, { drift: 0.62 }), depth = (x, y) => { const h = nz(x, y * 1.7, 74, 5) * 0.6 + nz(x, y * 1.7, 30, 6) * 0.28 + nz(x, y * 1.7, 12, 7) * 0.12, l = nz(x - 5, (y - 6) * 1.7, 74, 5) * 0.6 + nz(x - 5, (y - 6) * 1.7, 30, 6) * 0.28 + nz(x - 5, (y - 6) * 1.7, 12, 7) * 0.12; return step(MI, clamp(0.36 + h * 0.62 + (h - l) * 1.9, 0.2, 0.99)); };   // the sea of cloud: it drifts (move 9), as the sky pillar's does
land('crater_mid', { sketch: s, title: '대공동 중층', seed: 37, tall: '"', wet: '~', cliff: { R: RK, tex: { sy: 1.15, band: 0.2 } }, sky: [206, 224, 238], haze: [206, 224, 238, 0.44], rimRock: RK, run: (x, y) => y < 51,
  of: { '.': 'turf', '"': 'turf', s: 'turf', '=': 'path', '/': 'path', '^': 'rock', '~': 'river', H: 'river', _: 'depth', O: 'pit' },
  mat: { turf: { level: 2, R: L, f: (g => (x, y) => { const c = g(x, y); return nz(x, y, 34, 9) > 0.66 ? mix(c, RK[4], 0.6) : c; })(lawn(L)), face: RK, hang: 1, drop: { river: 6, pit: 12 }, rim: 1 },
    rock: { level: 2.1, R: RK, soft: 4, f: rk, rim: 1, face: RK, drop: { river: 8 } }, river: { level: 0, wet: 1, alone: 1, R: WT, soft: 5, bed: RK[4], f: water(WT, { shallow: 5, deep: 14 }) }, path: { level: 1.9, R: PA, f: path(PA), rim: 0, soft: 6, drop: { river: 5, pit: 12 }, face: PA },
    pit: { level: 0, R: PV, soft: 4, dark: 1, f: (x, y, d) => (d < 2 ? RK[2] : d < 5 ? RK[1] : d < 8 ? PV[1] : PV[0]), rim: 0, drop: { turf: 0, path: 0 } }, depth: { level: 0, wet: 1, move: 9, alone: 1, R: MI, soft: 12, rim: 0, f: depth } },
  put: { '"': grassCell(['teal', 'lawn', 'pinegr']), s: sign, '.': (S, x, y, a, b) => { const q = rand(a, b, 71); if (q < 0.035) S.put(N.rock(RK, 10, 8, b % 5), x + 2, y + 12, { shade: 0.3 }); else if (q < 0.065) S.put(N.tuft('teal', 9, 9, 1 + (a % 4)), x + 2, y + 12, { shade: 0 }); } },
  wood: [{ ...woods({ kinds: ['fir:pinegr', 'fir:teal'], bushes: ['pinegr', 'leaf'], berry: null, rock: RK, k: 1.1, gap: 46 }), on: '^', hide: 1, bush: (r, north) => { const q = r.next(); return q < 0.74 ? N.rock(RK, 14 + Math.floor(r.next() * 3) * 4, north ? 9 : 11 + Math.floor(r.next() * 2) * 4, 1 + Math.floor(r.next() * 4)) : q < 0.8 && !north ? C.prisms(CR, 13, 18, 1 + Math.floor(r.next() * 5), 4) : N.bush(q < 0.9 ? 'pinegr' : 'teal', 16 + Math.floor(r.next() * 2) * 4, north ? 10 : 12 + Math.floor(r.next() * 2) * 3, 1 + Math.floor(r.next() * 4)); } }],
  before: S => { for (const [x, y, w, h, k] of GEM) { const p = C.prisms(CR, w, h, k, 6); S.put(p, S.px(x) + 8 - p.w / 2, S.py(y) + 14, { shade: 0.4, thin: 1 }); S.fx.push(['glint', S.px(x) + 8, S.py(y) + 4, undefined, 1]); S.lights.push([S.px(x) + 8, S.py(y) + 12, S.zb(S.px(x) + 8, S.py(y) + 10) + 12, 34, 0.4, 0]); } for (const [x, y, k] of BLD) S.put(N.rock(RK, 15, 13, k), S.px(x), S.py(y) + 14, { shade: 0.4 }); },
  after: S => { S.lights.push([S.px(14), S.py(44), 2 * 28 - 6, 50, 0.3, 0]); } });
void P;
