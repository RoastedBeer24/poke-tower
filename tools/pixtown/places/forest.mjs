// 초록 숲길, laid out for the low camera (owner's call, 2026-12: composed anew, not the old plan with models on it). The ground climbs away from the camera, so every cliff and every fall faces it and nothing walked on lies behind
// something tall: the river comes out of the high wood (3 -> 2), drops two levels into a gorge (0) and runs into a lake; the road from the town to the desert crosses the gorge on a long bridge right before the falls.
import { bedrock, blend, col, land, lawn, MAT, N, P, path, water } from '../land.mjs'; import { Sketch } from '../design.mjs'; import { flowerCell, grassCell, sign, woods } from '../cells.mjs';
const L = col('lawn'), F = col('floor'), WT = col('sea'), PA = blend(col('gravel'), col('earth'), 0.4);
const s = new Sketch(66, 58, '#', { open: '.,"=/H', keep: '~' }); s.tile = true;
// ---- how high it lies: the gorge and the lake below (0), a terrace on both sides (1), the high wood (2), the ridge towards the volcano (3). Every edge runs along the cells' lines, no jog shorter than two
s.z.rect(1, 0, 0, 66, 31).rect(1, 0, 31, 16, 2).rect(1, 48, 31, 18, 2).rect(0, 24, 17, 16, 41).rect(0, 22, 17, 20, 5);
s.z.rect(2, 0, 0, 66, 17).rect(2, 0, 17, 10, 2).rect(2, 56, 17, 10, 2).rect(3, 0, 0, 44, 8).rect(3, 0, 8, 6, 2).rect(3, 36, 8, 8, 2);
// ---- open ground, in rooms: the ridge, the high wood west and east of the stream and the glade before 달빛 숲, the terrace, both banks of the gorge, the glades below
s.room('.', 10, 2, 14, 5).rect('.', 14, 0, 4, 3).rect('.', 14, 6, 4, 2);
s.room('.', 6, 10, 24, 6, 2).room('.', 34, 10, 28, 6, 2).room('.', 50, 4, 12, 9, 2).rect('.', 16, 15, 4, 2);
s.room('.', 0, 21, 23, 9).rect('.', 8, 28, 6, 5).room('.', 41, 21, 23, 9).rect('.', 62, 26, 4, 4).rect('.', 51, 28, 6, 5);
s.room('.', 24, 21, 8, 16, 2).room('.', 34, 21, 6, 16, 2).room('.', 2, 37, 28, 11, 2).room('.', 35, 37, 28, 7, 2).room('.', 49, 42, 14, 7, 2).room('.', 18, 46, 12, 9, 2).rect('.', 22, 53, 6, 5);
// ---- the stream: over the ridge, through the high wood, two levels down into its pool, along the gorge into the lake
s.rect('~', 31, 0, 3, 18).room('~', 27, 17, 11, 5).rect('~', 31, 21, 3, 9).rect('~', 29, 27, 5, 3).rect('~', 29, 27, 3, 10).rect('~', 29, 34, 5, 3).rect('~', 31, 34, 3, 11).room('~', 28, 44, 21, 9, 2).rect('~', 43, 51, 5, 7);
// ---- roads, two cells wide
s.road([[0, 24], [24, 24]]).road([[40, 24], [46, 24], [46, 27], [64, 27]]).road([[10, 24], [10, 33]]).road([[10, 36], [10, 39], [29, 39]]).road([[35, 39], [53, 39], [53, 36]]).road([[53, 27], [53, 33]]).road([[24, 39], [24, 56]]).road([[17, 20], [17, 24]]).road([[17, 13], [17, 16]]).road([[15, 13], [29, 13]]).road([[35, 13], [54, 13], [54, 0]]).road([[15, 0], [15, 8]]).road([[15, 11], [15, 13]]);
s.ramp(10, 33, 2).ramp(53, 33, 2).ramp(17, 17, 2).ramp(15, 8, 2); s.deck(24, 24, 16, 2, 'x', { z: 1, R: 'timber' }).deck(30, 13, 5, 2).deck(30, 39, 5, 2);
// ---- tall grass and flowers, in beds
s.room('"', 1, 27, 7, 3, 1, '.').room('"', 57, 22, 6, 4, 1, '.').room('"', 13, 42, 8, 4, 1, '.').room('"', 25, 30, 4, 5, 1, '.').room('"', 38, 41, 7, 3, 1, '.').room('"', 56, 42, 6, 5, 1, '.').room('"', 8, 10, 6, 3, 1, '.').room('"', 41, 10, 7, 3, 1, '.').room('"', 19, 3, 4, 3, 1, '.');
s.room(',', 4, 21, 5, 2, 0, '.').room(',', 48, 22, 5, 2, 0, '.').room(',', 57, 37, 4, 3, 1, '.').room(',', 50, 44, 4, 3, 1, '.').room(',', 23, 10, 5, 2, 0, '.').room(',', 36, 30, 3, 4, 0, '.').room(',', 27, 41, 3, 4, 0, '.').room(',', 57, 6, 4, 3, 1, '.');
s.way(0, 24, 'mauville', 13, 'right').way(0, 25, 'mauville', 14, 'right').way(15, 0, 'asdal/volcano', 0, 'down').way(16, 0, 'asdal/volcano', 1, 'down').way(65, 27, 'asdal/desert', 0, 'left').way(65, 28, 'asdal/desert', 1, 'left').way(24, 57, 'asdal/swamp', 0, 'up').way(25, 57, 'asdal/swamp', 1, 'up').way(54, 0, 'asdal/moonwood', 0, 'down').way(55, 0, 'asdal/moonwood', 1, 'down');
s.rect('#', 50, 0, 4, 4).rect('#', 56, 0, 6, 4);   // 달빛 숲's way in is two cells wide: the log shuts it by day
for (const [x, y, w, h] of [[0, 0, 15, 1], [17, 0, 37, 1], [56, 0, 10, 1], [0, 0, 1, 24], [0, 26, 1, 32], [65, 0, 1, 27], [65, 29, 1, 29], [0, 57, 24, 1], [26, 57, 40, 1]]) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (s.d[y + j][x + i] !== '~') s.set('#', x + i, y + j);   // the map ends in the wood, but for the roads
s.rect('#', 5, 37, 6, 2).block(6, 39, 4, 2);   // the old hollow tree, mushrooms at its foot
s.sign(3, 23, '초록 숲길\n\n키 큰 풀숲에는 숲에 사는 포켓몬이 숨어 있다.\n서쪽: 타워 광장  ·  동쪽: 모래바람 사막').sign(18, 4, '북쪽: 불꽃산 기슭\n\n뜨거운 재가 날리니 조심할 것.').sign(22, 52, '남쪽: 안개 늪지\n\n발밑이 질척해진다. 나무다리를 따라 걸을 것.').sign(52, 11, '북동쪽: 달빛 숲\n\n밤이 되어야 길이 열린다.');
s.spots = { moonLog: [[54, 2], [55, 2]] }; s.finish();
if (process.argv.includes('--plan')) console.log(s.text()); else land('forest', {
  sketch: s, title: '초록 숲길', seed: 11, tall: '"', wet: '~', of: { '.': 'grass', ',': 'grass', '"': 'grass', o: 'grass', '=': 'path', '/': 'path', '#': 'floor', '~': 'pond', H: (x, y) => (y > 23 && y < 26 && (x < 31 || x > 33) ? 'grass' : 'pond') }, cliff: { R: blend(col('stone'), col('earth'), 0.45) },
  mat: { grass: { level: 2, R: L, f: lawn(L), face: blend(col('earth'), col('mud'), 0.3), hang: 1, drop: { pond: 6 }, rim: 1 }, floor: { level: 1.8, R: F, f: MAT.moss(F, 8), rim: 0, hang: 1, drop: { pond: 6 }, face: blend(col('earth'), col('mud'), 0.3) }, pond: { level: 0, wet: 1, bed: blend(col('moss'), col('sand'), 0.55)[5], alone: 1, R: WT, soft: 7, f: water(WT, { still: 1, shallow: 5, deep: 13, bed: col('moss')[4] }) }, crag: { level: 2, R: blend(col('stone'), col('earth'), 0.45), f: bedrock(blend(col('stone'), col('earth'), 0.45), L, 3, { drift: 0.55 }), rim: 0 }, path: { level: 1.9, R: PA, f: path(PA), rim: 0, soft: 6, drop: { pond: 5 }, face: PA } },
  run: (x, y) => x > 27 && x < 36 && y < 45, pond: { reeds: 0, lily: 0.12 }, put: { '"': grassCell(['leaf', 'leaf', 'lawn']), ',': flowerCell([['pink', 'white'], ['yellow', 'orange'], ['violet', 'white']]), s: sign },
  wood: woods({ kinds: ['leaf', 'lawn', 'fir'], k: 1.3, gap: 36 }), before: S => { for (const [x, y, n] of [[6, 40, 2], [9, 40, 1], [6, 39, 1], [9, 39, 2]]) { S.put(N.shroom(n > 1 ? 'red' : 'orange', n), S.px(x) + 1, S.py(y) + 13, { shade: 0.4 }); S.lights.push([S.px(x) + 8, S.py(y) + 9, S.zb(S.px(x) + 8, S.py(y) + 9) + 6, 30, 0.42, 0]); } },
  solids: S => { S.feet.push([S.px(6) + 3, S.py(39) + 2, S.px(10) - 3, S.py(41) - 2]); P.oldTree(S, 7.5, 39.3); },
});
