// 외딴 섬, laid out for the low camera (owner's call, 2026-12: composed anew for steps of one tile). A headland with the last columns of something old closes the island to the north; below it a meadow round a clear lagoon that opens to the sea in the
// east, sand and palms all round, and the ferry's jetty in the south with a shelter for whoever waits.
import { blend, col, land, lawn, MAT, N, nz, P, path, water } from '../land.mjs'; import { Sketch } from '../design.mjs'; import { grassCell, sign, woods } from '../cells.mjs'; import * as Q from '../shore.mjs'; import * as H from '../hill.mjs';
const L = col('lawn'), F = col('floor'), AQ = blend(col('sea'), col('aqua'), 0.62), PA = blend(col('gravel'), col('sand'), 0.5), SA = blend(col('sand'), col('cream'), 0.25), RK = blend(col('stone'), col('sand'), 0.35), s = new Sketch(62, 50, '~', { wall: '#', open: '.,"=/:H', keep: '~R' }); s.tile = true;
// ---- the headland (1): wood all round it, the grove of the columns inside
s.z.rect(1, 13, 0, 36, 18); s.rect('#', 13, 4, 36, 14).rect('~', 13, 0, 36, 4); s.z.rect(0, 13, 0, 36, 4); s.room('.', 17, 7, 28, 8, 2).rect('.', 29, 14, 4, 4);
// ---- the beach in steps, the meadow, the lagoon and its mouth
for (const [x, w, y0, y1] of [[6, 4, 24, 34], [10, 4, 20, 38], [14, 5, 18, 40], [19, 8, 18, 42], [27, 9, 18, 43], [36, 8, 18, 42], [44, 5, 18, 40], [49, 4, 20, 37], [53, 3, 24, 32]]) s.rect(':', x, y0, w, y1 - y0);
s.rect('.', 13, 18, 36, 4).room('.', 10, 21, 42, 16, 3); s.room('~', 24, 24, 17, 8, 2).rect('~', 40, 26, 22, 3);
s.road([[30, 22], [30, 18]]).road([[14, 22], [46, 22]]).road([[14, 22], [14, 33], [46, 33], [46, 29]]).road([[46, 22], [46, 25]]).road([[30, 33], [30, 41]]).road([[30, 11], [30, 14]]);
s.ramp(30, 18, 2); s.deck(46, 25, 2, 5, 'y'); const PIER = [[30, 42, 3, 6, 'y'], [24, 43, 6, 3, 'x']]; s.rect('~', 24, 42, 6, 1).deck(24, 43, 6, 3, 'x', { up: 4, draw: () => 0 }).deck(30, 42, 3, 6, 'y', { up: 4, draw: S => Q.pier(S, PIER, { posts: [[30.1, 47.7], [32.9, 47.7], [30.1, 44.6], [32.9, 44.6]] }) });
s.rect('=', 30, 38, 2, 4);
s.room('"', 17, 25, 6, 6, 1, '.').room('"', 18, 7, 7, 4, 1, '.').room('"', 38, 9, 6, 5, 1, '.').room('"', 35, 35, 8, 2, 0, '.').room('"', 18, 35, 8, 2, 0, '.').room('"', 48, 30, 3, 4, 0, '.');
for (const [x, y, w, h] of [[17, 19, 10, 2], [35, 19, 9, 2], [33, 12, 4, 2]]) s.rect(',', x, y, w, h, '.');
// ---- by hand
const PALMS = [[15, 18, 46, 1], [19, 18, 42, 2], [24, 18, 49, 3], [38, 18, 44, 1], [43, 18, 48, 2], [46, 18, 41, 3], [7, 24, 44, 2], [12, 20, 40, 1], [50, 20, 45, 3], [54, 24, 41, 1]], REEFS = [[3, 11, 3], [55, 13, 3], [5, 42, 3], [52, 44, 3], [55, 4, 2], [18, 46, 2]], COLS = [[24, 9, 34, 0], [27, 7, 40, 0], [33, 7, 30, 1], [35, 10, 18, 1], [22, 12, 14, 1]];
for (const [x, y] of PALMS) s.block(x, y); for (const [x, y] of COLS) s.block(x, y); for (const [x, y, w] of REEFS) s.rect('R', x, y, w, 2); s.block(29, 7, 2, 1);
s.sign(28, 39, '외딴 섬\n\n라프라스 연락선이 닿는 작은 섬. 남쪽 바다의 포켓몬이 쉬어 간다.\n가운데의 석호에서는 민물 포켓몬도 낚을 수 있다.').sign(33, 20, '북쪽 언덕\n\n누가 세웠는지 모를 돌기둥이 바다를 등지고 서 있다.');
s.spots = { ferry: [30, 46], ferryBack: [31, 45], lapras: [29, 47, 'x'], lagoon: [[23, 23, 'x'], [47, 32, 'x']], dive: [32, 46], diveTo: [33, 46, 'x'] }; s.spawn = { x: 31, y: 45 }; s.finish();
const DV = [33, 44, 6, 5], abyss = (x, y) => { const u = (x / 16 - 11 - DV[0] - DV[2] / 2) / (DV[2] / 2 + 0.6), v = (y / 16 - 13 - DV[1] - DV[3] / 2) / (DV[3] / 2 + 0.6), d = Math.hypot(u, v) + (nz(x, y, 22, 4) - 0.5) * 0.4; return d < 0.8 ? 0.8 : d < 1 ? 0.55 : d < 1.2 ? 0.28 : 0; };
const isle = (x, y) => Math.min(...REEFS.map(([a, b, w]) => { const u = x / 16 - 11 - a - w / 2, v = y / 16 - 13 - b - 1.35, rx = w / 2 - 0.1, ry = 0.62, k = Math.hypot(u / rx, v / ry); return Math.max(0, (k - 1) / Math.max(k, 0.01) * Math.hypot(u, v) * 16); }));
if (process.argv.includes('--plan')) console.log(s.text()); else land('island', { sketch: s, title: '외딴 섬', seed: 9, tall: '"', wet: '~R', cliff: { R: RK }, rimRock: RK, isle,
  of: { '.': 'grass', ',': 'grass', '"': 'grass', '/': 'path', '=': 'path', '#': 'floor', ':': 'sand', '~': 'sea', R: 'sea', H: 'sea', s: 'grass' },
  mat: { grass: { level: 3, R: L, f: lawn(L), face: blend(col('earth'), col('mud'), 0.3), hang: 1, drop: { sea: 6, sand: 3 }, rim: 1 }, floor: { level: 2.9, R: F, f: MAT.moss(F, 8), rim: 0, hang: 1, drop: { sea: 6 }, face: col('earth') }, path: { level: 2.95, R: PA, f: path(PA), rim: 0, soft: 6, drop: { sea: 5 }, face: PA },
    sand: { level: 1, R: SA, soft: 8, f: (g => (x, y, d, w) => { const e = w + (nz(x, y, 18, 4) - 0.5) * 7; return e < 9 ? blend([g(x, y)], [SA[2]], e < 7 ? 0.62 : 0.4)[0] : e < 10.4 ? SA[6] : g(x, y); })(MAT.sand(SA, 3)), rim: 0 }, sea: { level: 0, wet: 1, alone: 1, R: AQ, soft: 9, bed: SA[6], abyss, f: water(AQ, { shallow: 30, deep: 92, dark: abyss }) } },
  wood: { ...woods({ kinds: ['leaf', 'lawn'], berry: 'orange', gap: 36, k: 1.2 }), hide: 1 }, pond: { reeds: 0, lily: 0 },
  put: { '"': grassCell(['lawn', 'leaf', 'lawn']), s: sign, ',': (S, x, y, a, b) => { const c = ['orange', 'magenta', 'sun', 'white'][(b + Math.floor(a / 5)) % 4]; S.put(H.blooms(c, 1, 1 + ((a * 3 + b) % 5), 'leaf'), x - 1, y + 7, { shade: 0 }); S.put(H.blooms(c, 1, 1 + ((a + b * 2) % 5), 'leaf'), x + 1, y + 15, { shade: 0 }); },
    ':': (S, x, y, a, b, n, r) => { const q = r.next(); if (q < 0.03) S.put(N.shell(q < 0.022 ? 'cream' : 'pink'), x + 4, y + 11, { shade: 0.3 }); else if (q < 0.036) S.put(N.starfish('orange', 1 + (a % 3)), x + 3, y + 11, { shade: 0 }); else if (q < 0.05) S.put(N.tuft('olive', 9, 10, 1 + (a % 4)), x + 2, y + 12, { shade: 0 }); } },
  before: S => { const at = (p, a, b, o = {}) => S.put(p, S.px(a) + 8 - p.w / 2, S.py(b) + 13, { shade: 0.4, thin: 1, ...o }); for (const [x, y, h, k] of PALMS) at(N.palm('leaf', h, k, { lean: k % 2 ? 1 : -1 }), x, y, { shade: 0.3, tall: 1 });
    for (const [x, y, w] of REEFS) { at(N.rock(RK, w * 14, 26, x % 4 + 1, 'pinegr'), x + w / 2 - 0.5, y + 0.9, { shade: 0 }); at(N.rock(RK, 17, 13, y % 4 + 1), x + w - 0.8, y + 1.2, { shade: 0 }); at(N.rock(RK, 13, 9, x % 3 + 1), x - 0.3, y + 1.1, { shade: 0 }); }
    at(Q.boat('red', 1), 20, 44.4, { shade: 0 }); at(Q.boat('sun', 1), 37, 29.6, { shade: 0 }); at(Q.drift(40, 1), 29.5, 7); },
  solids: S => { for (const [a, b, h, k] of COLS) P.column(S, S.px(a) + 8, S.py(b) + 12, h, { broken: k, seed: a, R: blend(col('stone'), col('moss'), 0.3) }); H.shelter(S, S.px(24) + 4, S.py(45) - 2); for (const [x, y] of [[28, 20], [13, 34]]) P.lamplight(S, S.px(x) + 8, S.py(y) + 12); },
});
