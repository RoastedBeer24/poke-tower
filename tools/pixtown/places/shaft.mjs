// 깊은 갱도: the floors under the 지하 발굴장 (client/src/game/shaft.ts). Four strata of ten floors; each has six floors' plans (`node places/shaft.mjs <stratum 1-4> <1-6>`) and the den of its 우두머리 (`<stratum> 0`), one map a run of this
// script: all of them with `sh places/shaft.sh`. Six plans (PLAN), laid out differently in each stratum (mirrored, with or without the upper gallery's ledge, other pools). What breaks (rocks, veins, the ladder under a rock) is stood by the game on the
// open cells; here lie only the cave, the ladder you came down (named spot `up`), the place of the lift (`lift`) and a stone in the pool where a chest may stand (`isle`).
import { readFileSync, writeFileSync, existsSync } from 'node:fs'; import { locked, bedrock, blend, col, land, MAT, mix, N, nz, P, rand, water } from '../land.mjs'; import { Sketch } from '../design.mjs'; import * as C from '../cave.mjs'; import {  } from '../magma.mjs'; import {  } from '../props.mjs';
const T = +process.argv[2], M = +process.argv[3]; if (!(T >= 1 && T <= 4 && M >= 0 && M <= 6)) throw new Error('shaft.mjs <1-4> <0-6>');
const ST = [null,
  { name: '흙 갱도', RK: blend(col('earth'), col('stone'), 0.42), FL: blend(col('earth'), col('sand'), 0.36), DP: blend(col('earth'), col('slate'), 0.45), dark: 'coal' },
  { name: '얼어붙은 갱도', RK: blend(col('stone'), col('ice'), 0.38), FL: blend(col('snow'), col('ice'), 0.22), DP: blend(col('slate'), col('ice'), 0.36), dark: 'night' },
  { name: '용암 갱도', RK: blend(col('coal'), col('terra'), 0.22), FL: blend(col('ash'), col('coal'), 0.42), DP: blend(col('coal'), col('terra'), 0.36), dark: 'coal' },
  { name: '수정 갱도', RK: blend(col('navy'), col('slate'), 0.5), FL: blend(blend(col('navy'), col('slate'), 0.5), col('plum'), 0.2), DP: blend(blend(col('navy'), col('slate'), 0.4), col('jade'), 0.28), dark: 'night' }][T];
const { RK, FL, DP } = ST, DARK = mix(col(ST.dark)[0], 0xff000000, 0.78), TQ = blend(col('aqua'), col('jade'), 0.3), VI = blend(col('lilac'), col('violet'), 0.35), IC = blend(col('ice'), col('white'), 0.35), LV = [col('red')[1], col('red')[2], col('red')[4], blend(col('red'), col('sun'), 0.4)[4], blend(col('red'), col('sun'), 0.6)[5], col('sun')[5], col('sun')[6]];
const W = 38, H = 32, flip = (T + M) % 2 === 1 && M > 0, s = new Sketch(W, H, '#', { wall: '#', open: '.:/', keep: '~', deep: 1, cave: 1 }); s.tile = true;
const X = (x, w = 1) => (flip ? W - x - w : x), F = L => { const f = C.floor(s, L); return (c, x, y, w, h, cut = 0) => f(c, X(x, w), y, w, h, cut); }, lo = F(1), up = F(2);
let entry, isle = null; const pool = (x, y, w, h, cut = 1, at) => { lo('~', x, y, w, h, cut); if (at) isle = [X(at[0]), at[1]]; }, patch = (x, y, w, h, cut = 1) => { for (let j = 0; j < h; j++) { const e = Math.max(0, cut - Math.min(j, h - 1 - j)); for (let i = e; i < w - e; i++) s.set(X(x + i), y + j, ':', '.'); } };
const PLAN = [
  () => { lo('.', 9, 9, 20, 15, 3); entry = [18, 9]; patch(14, 13, 10, 7, 2); },
  () => { lo('.', 6, 9, 26, 16, 3); pool(15, 15, 9, 6, 2, [19, 17]); entry = [14, 9]; patch(24, 10, 6, 5); patch(8, 17, 5, 5); },
  () => { lo('.', 5, 9, 12, 17, 2); lo('.', 22, 9, 11, 17, 2); lo('.', 15, 11, 9, 5); lo('.', 15, 21, 9, 4); pool(17, 16, 5, 5, 0, [19, 18]); entry = [10, 9]; patch(24, 18, 7, 5); patch(7, 11, 5, 4); },
  () => { lo('.', 6, 9, 26, 17, 2); pool(13, 14, 12, 7, 2, [18, 17]); entry = [23, 9]; patch(7, 20, 6, 4); patch(25, 13, 5, 5); },
  () => { up('.', 7, 7, 24, 7, 1); lo('.', 6, 14, 26, 12, 2); entry = [13, 7]; patch(20, 8, 8, 4); patch(8, 20, 6, 4); pool(22, 19, 6, 5, 1, [24, 21]); },
  () => { lo('.', 5, 9, 24, 6, 1); lo('.', 22, 9, 11, 17, 2); lo('.', 6, 20, 20, 6, 1); lo('.', 6, 14, 6, 8); pool(14, 15, 7, 5, 0, [17, 17]); entry = [11, 9]; patch(24, 18, 7, 5); patch(7, 21, 6, 3); },
  () => { lo('.', 12, 9, 14, 9, 2); lo('.', 5, 15, 12, 11, 2); lo('.', 21, 15, 12, 11, 2); lo('.', 15, 21, 8, 5); pool(17, 18, 4, 3, 0, null); pool(6, 21, 4, 4, 1, null); entry = [18, 9]; patch(25, 17, 6, 5); patch(13, 11, 5, 4); isle = [X(18), 19]; },
];
PLAN[M](); entry = [X(entry[0]), entry[1]];
C.rock(s, { wall: '#', max: 3 }); if (M === 4) s.ramp(X(16, 4), 14, 4, 4);
s.spawn = { x: entry[0], y: entry[1] + 1 }; s.hand.add(entry.join()); s.spots = { up: entry, lift: [entry[0] + (flip ? -3 : 3), entry[1]], ...(isle ? { isle: [...isle, 'x'] } : { heart: [19, 14] }) };
// (the ladder's own cell is shut: you stand before it)
s.block(...entry); s.finish(); if (process.argv.includes('--plan')) { C.show(s, { U: [entry], L: [s.spots.lift], I: isle ? [isle] : [] }); process.exit(0); }
// ---- lamps at the feet of the walls, a few to a map
const wallUp = (x, y) => s.walk[y]?.[x] === '1' && s.z.at(x, y - 1) > s.z.at(x, y), lamps = []; for (let y = 6; y < H - 5; y++) for (let x = 4; x < W - 4; x++) if (wallUp(x, y) && Math.abs(x - entry[0]) > 4 && rand(x, y, T * 7 + M) < 0.3 && !lamps.some(l => Math.hypot(l[0] - x, l[1] - y) < 8) && [-2, -1, 1, 2].every(k => s.walk[y][x + k] === '1') && s.walk[y + 1][x] === '1') lamps.push([x, y]);
const speck = [null, (u, v) => (nz(u, v, 70, 9) > 0.62 && nz(u, v, 5, 3) > 0.79 ? blend(col('brass'), col('sun'), 0.3)[nz(u, v, 3, 4) > 0.5 ? 5 : 3] : null), (u, v) => (nz(u, v, 40, 9) > 0.66 && nz(u, v, 6, 3) > 0.7 ? IC[5] : null), (u, v) => (Math.abs(nz(u, v, 26, 5) - 0.5) < 0.014 && nz(u, v, 60, 2) > 0.5 ? LV[4] : null), (u, v) => (nz(u, v, 60, 9) > 0.6 && nz(u, v, 6, 3) > 0.77 ? (nz(u, v, 90, 2) > 0.5 ? TQ : VI)[5] : null)][T];
const lavaF = (x, y, d) => { const n = nz(x, y, 22, 3), q = Math.sin(x * 0.09 + Math.sin(y * 0.11) * 2.4 + y * 0.3); return d < 2 ? LV[1] : d < 4 ? LV[2] : q > 1.3 || (q > 0.95 && n > 0.5) ? LV[6] : nz(x, y, 9, 8) > 0.8 ? LV[2] : n > 0.62 ? LV[5] : n > 0.44 ? LV[4] : LV[3]; };
const WT = [null, blend(blend(col('teal'), col('navy'), 0.6), DP, 0.3), blend(col('aqua'), col('ice'), 0.35), LV, blend(col('aqua'), col('teal'), 0.35)][T], bedC = T === 4 ? TQ[5] : DP[4];
const floorF = [null, C.dirt(FL, RK, 4 + M), (g => (x, y, d) => (d < 3 ? mix(g(x, y), RK[4], 0.35) : g(x, y)))(MAT.snow(FL, 3 + M)), (g => (x, y) => (Math.abs(nz(x, y, 30, 5 + M) - 0.5) < 0.012 && nz(x, y, 80, 4) > 0.52 ? LV[2] : g(x, y)))(MAT.ash(FL, 3 + M)), bedrock(FL, DP, 4 + M, { drift: 0.6 })][T];
const deepF = [null, C.slate(DP, 5), (g => (x, y, d) => { const c = mix(g(x, y), FL[5], 0.36); return d < 2 ? RK[3] : c; })(MAT.cobble(DP, 5)), bedrock(DP, FL, 5, { drift: 0.6 }), (g => (x, y, d) => (d < 2 ? DP[3] : mix(g(x, y), FL[3], 0.4)))(MAT.facet(blend(TQ, DP, 0.4), 3))][T];
const stone = (r, by, R = RK) => N.rock(R, by ? 13 : 16 + Math.floor(r.next() * 3) * 3, by ? 8 : 8 + Math.floor(r.next() * 3) * 2, 1 + Math.floor(r.next() * 4), ...(T === 2 ? ['snow'] : []));
const cry = (r, w, h) => C.prisms(T === 2 ? IC : r.next() < 0.6 ? TQ : VI, w, h, 1 + Math.floor(r.next() * 6), 4);
const low = (a, b) => [1, 2, 3].some(k => s.isOpen(a, b - k));
const WD = blend(col('wood'), col('bark'), 0.35), key = `shaft_${T}${M}`;
land(key, { sketch: s, title: ST.name, outdoor: false, seed: 60 + T * 10 + M, wet: '~', fish: 0, shallow: 0, rimRock: RK, rimPiece: (r, by) => (T !== 1 && T !== 3 && !by && r.next() < 0.3 ? cry(r, 12, 12) : stone(r, by)), cliff: { R: RK, tex: { sy: 1.25, band: 0.3 }, f: speck, skip: C.unseen(s) }, sky: [2, 2, 3], json: D => ({ gloom: [0, 0.6, 0.42, 0.5, 0.6][T], keep: D.rows(() => true) }),
  of: { '.': 'floor', '/': 'floor', ':': 'deep', '#': 'rock', X: 'mass', '~': 'pool' },
  mat: { floor: { level: 2, R: FL, f: floorF, rim: 1, face: RK, drop: { pool: 5 } }, deep: { level: 2.05, R: DP, soft: 4, f: deepF, rim: 0, face: RK, drop: { pool: 5 } }, ...C.massMat(RK, DARK, T === 1 ? C.slate(RK, 7) : T === 2 ? (g => (x, y) => mix(g(x, y), FL[4], 0.4))(C.slate(RK, 4)) : bedrock(RK, null, 6)),
    pool: T === 3 ? { level: 0, wet: 1, move: 8, alone: 1, R: LV, soft: 5, f: lavaF } : { level: 0, wet: 1, alone: 1, R: WT, soft: 5, bed: bedC, f: water(WT, { still: 1, shallow: 6, deep: 15, bed: bedC }) } },
  put: {
    '.': (S, x, y, a, b, n, r) => { if (S.D.isOpen(a, b) && r.next() < 0.03) S.put(N.rock(T === 2 ? DP : RK, 6 + (a % 2) * 2, 5, b % 5), x + 3, y + 12, { shade: 0.3 }); },
    '~': (S, x, y, a, b, n, r) => { const q = r.next(), z = S.zb(x + 8, y + 8) + 1; if (T === 3) { if (q < 0.2) S.fx.push(['ash', x + 8, y + 8, z]); } else if (q < 0.1) S.fx.push(['glint', x + 8, y + 8, z]); else if (q < 0.18) S.fx.push(['drip', x + 8, y + 8, z]); },
    '#': (S, x, y, a, b, n, r) => { if (![[1, 0], [-1, 0], [0, -1]].some(([i, j]) => S.D.isOpen(a + i, b + j) && S.D.z.at(a + i, b + j) === S.D.z.at(a, b))) return; const l = low(a, b), q = r.next(); S.put((T === 2 || T === 4) && q < 0.34 ? cry(r, 14, l ? 11 : 18) : l ? N.rock(RK, 16 + (a % 3) * 3, 7 + ((a + b) % 2) * 2, 1 + ((a + b) % 5), ...(T === 2 ? ['snow'] : [])) : T === 1 && q < 0.12 ? C.spike(RK, 11, 17 + (a % 3) * 4, a * 7 + b) : stone(r), x + r.range(-1, 2), y + 13); } },
  solids: S => { const x = S.px(entry[0]) + 8, y = S.py(entry[1]), z = S.base(x, y + 8), lit = [0, 0.4, 0.3, 0.3, 0.34][T];
    // the way you came down: a ladder up the wall into the dark, its foot between two posts
    C.shore(x - 14, x + 14, y + 3, z, 40); C.ladder(x, y + 5, z, 52, WD); S.feet.push([S.px(entry[0]), y, S.px(entry[0]) + 16, y + 16]); S.lights.push([x, y + 14, z + 26, 60, lit, 0]);
    if (T === 2) C.icicles(S, IC); },
  after: S => { for (const [x, y] of lamps) P.lamplight(S, S.px(x) + 6, S.py(y) + 3);
    if (isle) { const [a, b] = isle, p = N.rock(T === 2 ? IC : RK, 22, 9, 3); S.put(p, S.px(a) + 8 - p.w / 2, S.py(b) + 13, { shade: 0, thin: 1 }); }
    if (T === 3) for (let k = 0; k < 40; k++) { const a = 5 + Math.floor(rand(k, 1, M) * (W - 10)), b = 6 + Math.floor(rand(k, 2, M) * (H - 11)); if (s.d[b][a] === '~' && rand(k, 3, M) < 0.5) S.lights.push([S.px(a) + 8, S.py(b) + 8, 12, 46, 0.22, 1]); }
    if (T === 4 && isle) S.lights.push([S.px(isle[0]) + 8, S.py(isle[1]) + 8, 8, 100, 0.3, 0]);
    } });
{ const f = new URL('../../../client/src/data/shaftmaps.json', import.meta.url), free = locked(), all = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}; all[key] = { up: entry, lift: s.spots.lift, ...(isle ? { isle } : {}), walk: s.walk.map(r => [...Array(Math.ceil(W / 4)).keys()].map(i => parseInt(r.slice(i * 4, i * 4 + 4).padEnd(4, '0'), 2).toString(16)).join('')) }; writeFileSync(f, JSON.stringify(Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1)))) + '\n'); free(); }
