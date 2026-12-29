// 안개 늪지, laid out for the low camera (owner's call, 2026-12: composed anew for steps of one tile). The path from the wood comes down a slope into one wide bog of shallow brown water; four knolls stand in it, planked walks run from each to
// the next, a fisher's hut stands on stilts in the north-west, a ring of old stones on the western knoll, drowned trunks and great trees between; the southern bank leads on to the flower hill.
import { blend, col, land, MAT, mix, N, nz, P, path, rand, water } from '../land.mjs'; import { Sketch } from '../design.mjs'; import { grassCell, sign, woods } from '../cells.mjs'; import * as F2 from '../frost.mjs'; import * as Q from '../shore.mjs';
const G = blend(col('moss'), col('swamp'), 0.45), M = blend(col('mud'), col('earth'), 0.3), F = blend(col('floor'), col('swamp'), 0.5), WT = blend(col('swamp'), col('teal'), 0.42), PA = blend(col('mud'), col('gravel'), 0.35), s = new Sketch(64, 52, '#', { open: '.,"=/Hm', keep: '~' }); s.tile = true;
s.z.rect(1, 0, 0, 64, 12);
// ---- the bog, the stream that falls into it, the ground in it
s.room('~', 4, 16, 56, 25, 3).rect('~', 50, 0, 3, 18);
s.room('.', 15, 4, 32, 7, 2).rect('.', 30, 0, 2, 5).rect('.', 29, 9, 4, 3).room('.', 24, 16, 14, 6, 2);
s.room('.', 6, 26, 14, 9, 2).room('.', 25, 26, 13, 7, 2).room('.', 44, 23, 13, 9, 2).room('.', 11, 40, 42, 8, 2).rect('.', 28, 47, 2, 5);
s.room('m', 6, 32, 6, 3, 1, '.').room('m', 33, 30, 5, 3, 1, '.').room('m', 51, 28, 5, 4, 1, '.').room('m', 38, 40, 6, 2, 0, '.').room('m', 24, 19, 4, 3, 1, '.');
// ---- tall grass, in beds
s.room('"', 17, 6, 6, 4, 1, '.').room('"', 38, 6, 6, 4, 1, '.').room('"', 15, 29, 4, 4, 1, '.').room('"', 47, 24, 6, 3, 1, '.').room('"', 14, 43, 7, 4, 1, '.').room('"', 43, 43, 7, 4, 1, '.');
// ---- the path, and the planked walks from knoll to knoll
s.road([[30, 0], [30, 11]]).road([[30, 16], [30, 20]]).road([[30, 41], [30, 42], [28, 42], [28, 50]]);
s.ramp(30, 12, 2);
const WALK = [[30, 21, 2, 6, 'y'], [30, 32, 2, 9, 'y'], [19, 29, 7, 2, 'x'], [37, 28, 8, 2, 'x'], [10, 34, 2, 7, 'y'], [49, 31, 2, 10, 'y'], [13, 18, 12, 2, 'x']];
WALK.forEach(([x, y, w, h, d], i) => s.deck(x, y, w, h, d, { up: 4, draw: i ? () => 0 : S => Q.pier(S, WALK, { R: blend(col('wood'), col('swamp'), 0.22) }) }));
// ---- the map ends in the wood, but for the ways out
for (const [x, y, w, h] of [[0, 0, 30, 1], [32, 0, 18, 1], [53, 0, 11, 1], [0, 0, 1, 52], [63, 0, 1, 52], [0, 51, 28, 1], [30, 51, 34, 1]]) s.rect('#', x, y, w, h);
// ---- what stands on open ground
const STONES = [[8, 27, 28, 1], [11, 26, 34, 2], [14, 26, 30, 3], [8, 30, 22, 4], [16, 28, 24, 5]], STUMPS = [[27, 27, 26, 1], [55, 26, 30, 2], [22, 40, 24, 3], [41, 40, 30, 1], [34, 17, 24, 2]], CAPS = [[36, 27, 1], [54, 23, 2], [18, 40, 1], [26, 16, 2], [47, 40, 2], [25, 4, 1], [35, 4, 2]], LOGS = [[34, 45, 34], [20, 4, 30]];
for (const l of [STONES, STUMPS, CAPS]) for (const [x, y] of l) s.block(x, y); for (const [x, y] of LOGS) s.block(x, y, 2, 1); s.block(13, 15, 4, 3);
s.way(30, 0, 'asdal/forest', 6, 'down').way(31, 0, 'asdal/forest', 7, 'down').way(28, 51, 'asdal/flowerhill', 0, 'up').way(29, 51, 'asdal/flowerhill', 1, 'up');
s.sign(33, 5, '안개 늪지\n\n물웅덩이와 키 큰 풀 사이로 늪에 사는 포켓몬이 숨어 있다.\n북쪽: 초록 숲길  ·  남쪽: 꽃밭 언덕').sign(28, 18, '서쪽 나무다리 끝: 낚시꾼의 오두막\n\n등불이 켜진 쪽이 마른 땅이다. 물은 무릎까지 온다.').sign(26, 45, '남쪽: 꽃밭 언덕\n\n바람에서 꽃 냄새가 난다.');
s.spots = { circle: [12, 29] }; s.spawn = { x: 30, y: 2 }; s.say(14, 17, '낚시꾼의 오두막이다. 배를 타고 나갔는지 문이 잠겨 있다.'); s.finish();
const mud = MAT.mud(M, 4), grass = MAT.moss(G, 6), at = (S, p, x, y, o = {}) => S.put(p, S.px(x) + 8 - p.w / 2, S.py(y) + 13, { shade: 0.4, thin: 1, ...o });
// what stands in the water: [x, y, kind, size, seed]
const IN = [[21, 24, 1, 30, 3], [41, 20, 1, 26, 1], [22, 36, 1, 34, 2], [42, 35, 1, 24, 3], [57, 36, 1, 30, 1], [7, 21, 1, 26, 2]];
if (process.argv.includes('--plan')) console.log(s.text()); else land('swamp', { sketch: s, title: '안개 늪지', seed: 9, tall: '"', wet: '~', cliff: { R: blend(col('mud'), col('stone'), 0.4), fall: [WT, col('white')] }, sky: [38, 56, 50], haze: [150, 172, 160, 0.4], rimBush: 'swamp', rimRock: blend(col('stone'), col('moss'), 0.25),
  of: { '.': 'grass', ',': 'grass', '"': 'grass', m: 'mud', '/': 'path', '=': 'path', '#': 'floor', '~': 'bog', H: 'bog', s: 'grass' },
  mat: { grass: { level: 2, R: G, f: grass, face: M, hang: 1, drop: { bog: 5, mud: 2 }, rim: 1 }, floor: { level: 1.8, R: F, f: MAT.moss(F, 8), rim: 0, hang: 1, drop: { bog: 5 }, face: M }, mud: { level: 1, R: M, soft: 6, f: (x, y, d) => { const n = nz(x, y, 22, 7); return n > 0.63 ? mix(WT[4], M[5], 0.35) : n > 0.6 ? M[5] : mud(x, y, d); }, rim: 0, face: M, drop: { bog: 3 } }, bog: { level: 0, wet: 1, alone: 1, bed: M[4], R: WT, soft: 7, f: water(WT, { still: 1, shallow: 7, deep: 18, bed: M[4], dark: (x, y) => 0.32 * Math.max(0, nz(x, y, 70, 3) - 0.4) * 2 }) }, path: { level: 1.9, R: PA, f: path(PA), rim: 0, soft: 5, drop: { bog: 4 }, face: M } },
  run: (x, y) => x > 47 && x < 56 && y < 20, isle: (x, y) => { let d = 1e6; for (const [a, b] of IN) d = Math.min(d, Math.hypot(x - (11 + a) * 16 - 8, (y - (13 + b) * 16 - 11) * 1.3) - 8); return Math.max(0, d); },
  pond: { reeds: 0, lily: 0.12, leaf: 'olive' }, put: { '"': grassCell(['swamp', 'moss', 'olive'], 13, 14), s: sign,
    '~': (S, x, y, a, b) => { const q = rand(a, b, 61); if (q < 0.035) S.fx.push(['bubble', x + 8, y + 8, undefined, 0.8]); else if (q > 0.985) S.fx.push(['fog', x + 8, y + 8, undefined, 1]); }, '.': (S, x, y, a, b) => { const q = rand(a, b, 63); if (q < 0.045) S.put(N.fern('moss', 1 + (a % 4)), x - 1, y + 13, { shade: 0 }); else if (q < 0.06) S.put(N.rock('stone', 8, 6, b % 5, 'moss'), x + 3, y + 11); } },
  wood: { ...woods({ kinds: ['swamp', 'moss'], bushes: ['swamp', 'moss'], berry: null, fern: 'moss', rock: 'stone', k: 1.26, gap: 36 }), on: '#' },
  before: S => { for (const [x, y, h, k] of STONES) at(S, F2.menhir(h, k, 'moss', k % 2 ? 'aqua' : null), x, y, { tall: 1, over: 1 }); for (const [x, y, h, k] of STUMPS) at(S, F2.stump(h, k), x, y, { tall: 1, over: 1 }); for (const [x, y, , h, k] of IN) at(S, F2.stump(h, k), x, y, { tall: 1, over: 1, shade: 0 });
    for (const [x, y, k] of CAPS) { at(S, N.shroom(k > 1 ? 'violet' : 'brass', k), x, y); S.lights.push([S.px(x) + 8, S.py(y) + 10, S.zb(S.px(x) + 8, S.py(y) + 10) + 8, 26, 0.45, 0]); if (k > 1) S.fx.push(['magic', S.px(x) + 8, S.py(y) + 8, undefined, 0.5]); } for (const [x, y, w] of LOGS) S.put(N.log(w, 'wood', 'moss'), S.px(x) - 1, S.py(y) + 13, { shade: 0.3 });
    for (const [x, y] of STONES) S.lights.push([S.px(x) + 8, S.py(y) + 16, S.zb(S.px(x) + 8, S.py(y) + 9) + 16, 24, 0.3, 0]); S.put(Q.boat('wood', 1, 48), S.px(18), S.py(23), { shade: 0 }); },
  solids: S => { F2.stilts(S, S.px(13) + 2, S.py(18) - 1, 4); for (const [x, y] of [[29, 21], [32, 32], [19, 28], [37, 27], [12, 40], [51, 40], [48, 31], [29, 40], [12, 34]]) { P.lamplight(S, S.px(x) + 8, S.py(y) + 12); S.feet.push([S.px(x) + 4, S.py(y) + 4, S.px(x) + 12, S.py(y) + 13]); } },
});
void Q;
