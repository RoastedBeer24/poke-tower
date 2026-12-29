// 마이 하우스's furniture that the tilted view needs drawn anew (game/home.ts DECOR): Emerald's pictures of these are seen from straight above (a tent's roof, a slide, a flower bed with its patch
// of grass), which stood up like boards or lay like carpets. Each is a small drawing of its own (tools/pixtown/prefab.mjs), stood on the piece's tile by the town (Town.tsx `Spot.prefab`).
// The other pieces (desks, plants, the fountain...) are pictures of things seen from the front already: the plain look stands that very picture up, the HD look a body in its colours
// (tools/pixtown/furniture.mjs; so have the pieces drawn anew here). Dolls, cushions and whatever shows a Pokemon or a Poke Ball have no drawing here: they stay the game's own sprites (KEPT there).
//   node tools/pixtown/prefabs/decor.mjs        (tools/pixtown/hd/show.mjs draws the bodies side by side)
import { box, clamp, col, mix, nz, rand, step } from '../kit.mjs';
import { add, block, card, face, fill, kinds, pic, quad, quads, slope, stuff, top } from '../solids.mjs';
import * as N from '../nature.mjs'; import { tent } from '../pieces.mjs';
import { prefab, saveMarks } from '../prefab.mjs'; import { hdMore, hdOf } from '../solids.mjs'; import { Mesh } from '../hd/mesh.mjs'; import * as F from '../furniture.mjs';
const blend = (R, Q, k) => R.map((c, i) => mix(c, Q[i], k)), WD = blend(col('wood'), col('sand'), 0.2), TB = blend(col('timber'), col('wood'), 0.4), ST = col('stone'), K = col('coal'), LF = col('leaf'), W = col('white'), OUT = 0xff241c1a;
/** Something lying on the ground that is walked over: a flat picture just above it (k = how it moves: 2 still water), cut into pieces a tile big like the ground under it. (Depth is only
 *  right at a quad's corners: one big flat quad sinks into the smaller ones of the ground in its middle.) */
const lay = (p, x, y, z = 0.4, k = 0) => { const id = add(p); for (let b = 0; b < p.h; b += 16) for (let a = 0; a < p.w; a += 16) { const w = Math.min(16, p.w - a), h = Math.min(16, p.h - b); let any = false; for (let j = 0; j < h && !any; j++) for (let i = 0; i < w; i++) if (p.d[(b + j) * p.w + a + i]) { any = true; break; } if (!any) continue;
  const X = x + a, Y = y - p.h + b; if (k) kinds.set(quads.length, k); quad(id, [X, Y, z], [X + w, Y, z], [X + w, Y + h, z], [X, Y + h, z], 1.04, [a, b, w, h]); } };
const stand = (p, x, y, z = 0) => card(p, x, y, z, p.mv ?? 1);

// --- flower beds: clumps of flowers that stand and bend (walked through) ---
const flowerBed = (names, kind, leafy = 'lawn') => S => { for (const [x, y, s, n] of [[0, -12, 1, 4], [3, -7, 2, 4], [-1, -2, 3, 3]]) stand(N.flowers(names, s + kind * 5, { leafy, w: 12, h: 9, n, kind }), x, y); };
// --- 돌길: flagstones set in the grass ---
const path = () => { const R = blend(ST, col('sand'), 0.25), at = [[1, 1, 7, 6], [9, 0, 6, 5], [0, 8, 6, 7], [7, 6, 8, 5], [8, 12, 7, 4]];
  lay(pic(16, 16, p => { for (const [x, y, w, h] of at) box(p, x, y, w, h, (i, j) => { const c = (i === 0 || i === w - 1) && (j === 0 || j === h - 1); return c ? 0 : j === h - 1 || i === w - 1 ? R[2] : j === 0 || i === 0 ? R[6] : step(R, 0.68 + (rand(x + i, y + j, 5) - 0.5) * 0.12); }); }), 0, 0, 0.4); };
// --- 통나무 울타리 / 울타리 기둥 ---
const post = (p, x, h) => box(p, x, p.h - h, 4, h, (i, j) => (j === 0 ? (i === 0 || i === 3 ? 0 : WD[6]) : WD[[5, 4, 3, 1][i]]));
const fence = S => { face(pic(16, 13, p => { for (const y of [4, 8]) box(p, 0, y, 16, 3, (i, j) => (j === 0 ? WD[6] : j === 1 ? WD[(i >> 2) & 1 ? 4 : 3] : WD[1])); post(p, 0, 13); post(p, 12, 13); }).outline(OUT), 0, -7, 0); S.shade(8, -5, 9, 2.4, 0.8); };
const fencePost = S => { stand(pic(6, 14, p => post(p, 1, 14)).outline(OUT), 5, -6); S.shade(8, -5, 3.4, 1.8, 0.8); };
// --- 꽃 상자: a box of boards with flowers standing in it ---
const flowerBox = names => S => { const R = blend(col('wood'), col('warm'), 0.3);
  block(1, -4, 0, 14, 7, 6, (a, b, s) => (s === 't' ? fill(a, b, (i, j) => (i === 0 || j === 0 || i === a - 1 || j === b - 1 ? R[5] : step(col('earth'), 0.4 + (rand(i, j, 3) - 0.5) * 0.2))) : fill(a, b, (i, j) => (j === 0 ? R[6] : j === b - 1 ? R[1] : i % 5 === 4 ? R[1] : R[s === 's' ? 4 : 2]))));
  stand(N.flowers(names, 4, { w: 11, h: 9, n: 4, kind: 1 }), 0, -7, 5); S.shade(9, -6, 9, 4, 0.78); };
// --- 나무 표지판 ---
const sign = S => { stand(pic(16, 17, p => { for (const x of [3, 11]) box(p, x, 3, 2, 14, i => WD[i ? 2 : 5]); box(p, 1, 2, 14, 9, (i, j) => (i === 0 || j === 0 ? TB[6] : i === 13 || j === 8 ? TB[1] : (j === 3 || j === 5) && i > 2 && i < 11 ? TB[1] : TB[4])); }).outline(OUT), 0, -6); S.shade(8, -5, 7, 2.2, 0.8); };
// --- 덤불 / 바위 ---
const bush = (name, w, h, seed, o = {}) => S => { stand(N.bush(name, w, h, seed, o), 8 - (w + 2) / 2, -4); S.shade(8, -5, w * 0.48, h * 0.22, 0.76); };
const rocks = S => { stand(N.rock('grey', 12, 10, 2), -1, -7); stand(N.rock('stone', 8, 6, 5), 7, -3); stand(N.tuft('lawn', 6, 6, 3), 0, -2); S.shade(8, -5, 8, 3.4, 0.76); };

// --- 미끄럼틀 (2 x 3; its tile is the left one of its south row): a tower with a ladder at the back, the chute down to the south ---
const slide = S => { const FR = blend(col('sky'), col('steel'), 0.35), CH = blend(col('sun'), col('yellow'), 0.5), RD = col('red'), zt = 20, y0 = -44, y1 = -31, x0 = 8, x1 = 24;
  // the tower: four posts and its deck (the front posts stand in the front face, the back ones in a face behind)
  const posts = (h, rail) => pic(x1 - x0, h, p => { for (const x of [0, x1 - x0 - 3]) box(p, x, 0, 3, h, i => FR[[6, 4, 2][i]]); if (rail) { box(p, 0, 0, x1 - x0, 2, (i, j) => RD[j ? 3 : 6]); box(p, 0, 5, x1 - x0, 1, () => RD[4]); } else for (let i = 3; i < x1 - x0 - 3; i++) { const j = Math.round(4 + (i - 3) / (x1 - x0 - 6) * (h - 9)); p.set(i, j, FR[3]); p.set(x1 - x0 - 1 - i, j, FR[2]); } });
  face(posts(zt + 9, 1), x0, y0, 0); top(fill(x1 - x0, y1 - y0, (i, j) => (j % 4 === 3 ? WD[2] : WD[i < 2 ? 6 : 4])), x0, y1, zt); face(posts(zt, 0), x0, y1, 0);
  face(fill(x1 - x0, 2, (i, j) => WD[j ? 1 : 3]), x0, y1, zt - 2);
  // the ladder up its east side, leaning out
  quad(pic(8, 26, p => { for (const x of [0, 7]) box(p, x, 0, 1, 26, () => FR[x ? 2 : 5]); for (let j = 2; j < 26; j += 4) box(p, 1, j, 6, 1, () => FR[4]); }), [x1 + 1, y0 + 4, zt + 1], [x1 + 1, y1 - 1, zt + 1], [x1 + 7, y1 - 1, 0], [x1 + 7, y0 + 4, 0], 0.9);
  // the chute: its bed between two raised edges, a level run-out at its foot
  const L = Math.round(Math.hypot(y1 + 9, zt - 3));
  slope(fill(12, L, (i, j) => (i < 2 || i > 9 ? RD[i === 0 || i === 10 ? 6 : 3] : step(CH, 0.78 - (j / L) * 0.2 + ((i + j * 3) % 11 === 0 ? 0.12 : 0) - (i === 2 ? 0.2 : 0)))), x0 + 2, x1 - 2, y1, zt, -9, 3);
  top(fill(12, 6, (i, j) => (i < 2 || i > 9 || j > 3 ? RD[i === 0 || i === 10 || j === 4 ? 6 : 3] : CH[5])), x0 + 2, -3, 3); face(fill(12, 3, (i, j) => RD[j ? 1 : 3]), x0 + 2, -3, 0);
  S.shade(18, -22, 13, 17, 0.74); };
// --- 텐트 (3 x 2): pieces.mjs's ridge tent in two cloths ---
const tentOf = (a, b) => S => { tent(S, 7, -3, 34, 24, 23, blend(col(a), W, 0.1), blend(W, col('cream'), 0.5)); for (const [x, y] of [[2, -2], [45, -2], [3, -27], [44, -27]]) stand(pic(2, 4, p => box(p, 0, 0, 2, 4, i => WD[i ? 2 : 5])), x, y); void b; S.shade(26, -13, 24, 10, 0.76); };
// --- 물놀이장 (3 x 3, walked into): a blown-up ring with water in it ---
const pool = S => { const A = col('sky'), B = W, WA = blend(col('aqua'), col('sky'), 0.4), c = 24, ring = (x, y) => Math.hypot(x + 0.5 - c, y + 0.5 - c);
  lay(pic(48, 48, p => box(p, 0, 0, 48, 48, (i, j) => { const r = ring(i, j); return r > 16.5 ? 0 : step(WA, 0.62 + (nz(i * 2, j * 3, 9, 4) - 0.5) * 0.3 + ((i * 2 + j * 5) % 23 < 2 ? 0.2 : 0) - (r > 14 ? 0.18 : 0)); })), 0, 0, 0.4, 2);
  lay(pic(48, 48, p => box(p, 0, 0, 48, 48, (i, j) => { const r = ring(i, j); if (r > 22 || r < 16.5) return 0; const a = Math.atan2(j - c, i - c), R = Math.floor((a + Math.PI) / (Math.PI / 6)) & 1 ? A : B, t = (r - 16.5) / 5.5; return r > 21.2 || r < 17.2 ? R[2] : step(R, 0.55 + Math.sin(t * Math.PI) * 0.36 - (j - c) / 90); })), 0, 0, 0.8);
  S.shade(24, -24, 24, 23, 0.84); };
// --- 모래밭 (3 x 3, walked into): sand in a frame of boards ---
const sand = S => { const SA = blend(col('sand'), col('cream'), 0.3), F = WD;
  lay(pic(48, 48, p => { box(p, 1, 1, 46, 46, (i, j) => { const e = Math.min(i, j, 45 - i, 45 - j); if (e < 4) return e === 0 ? F[1] : e === 3 ? F[2] : (i + j) % 9 === 0 ? F[3] : F[i < 4 || j < 4 ? 6 : 4]; return step(SA, 0.66 + (nz(i * 2, j * 2, 8, 2) - 0.5) * 0.24 + (e === 4 ? -0.2 : 0) + (Math.hypot(i - 30, j - 17) < 6 ? 0.14 - Math.hypot(i - 30, j - 17) * 0.02 : 0)); });
    for (const [x, y] of [[13, 30], [16, 34], [19, 30]]) { p.set(x, y, SA[2]); p.set(x + 1, y, SA[2]); } }), 0, 0, 0.4);
  // a pail left in a corner
  stand(pic(7, 8, p => { box(p, 1, 2, 5, 6, (i, j) => col('red')[j === 0 ? 6 : i === 4 ? 2 : 4]); box(p, 0, 1, 7, 1, () => W[5]); }).outline(OUT), 34, -36); };

const MADE = {
  decor_g_flower_red: [[1, 1], flowerBed(['red', 'orange'], 1)], decor_g_flower_pink: [[1, 1], flowerBed(['pink', 'white'], 0)], decor_g_flower_yellow: [[1, 1], flowerBed(['yellow', 'gold'], 1)], decor_g_flower_blue: [[1, 1], flowerBed(['sky', 'white'], 0)],
  decor_g_path: [[1, 1], path], decor_g_fence: [[1, 1], fence], decor_g_fence_post: [[1, 1], fencePost], decor_g_flowerbox: [[1, 1], flowerBox(['yellow', 'white'])], decor_g_flowerbox_red: [[1, 1], flowerBox(['red', 'pink'])],
  decor_g_sign: [[1, 1], sign], decor_g_bush_round: [[1, 1], bush('leaf', 14, 13, 3)], decor_g_bush: [[1, 1], bush('lawn', 11, 8, 2, { berry: 'red' })], decor_g_rocks: [[1, 1], rocks],
  decor_g_slide: [[2, 3], slide, { anchor: 0 }], decor_g_tent_red: [[3, 2], tentOf('red', 'white')], decor_g_tent_blue: [[3, 2], tentOf('sky', 'white')], decor_g_pool: [[3, 3], pool], decor_g_sand: [[3, 3], sand],
};
/** the HD look has this body in place of all that was drawn so far */
const body = (f, x = 0) => { quads.forEach((_, i) => hdOf.set(i, [])); const m = new Mesh(), o = new Mesh(); f(o); F.put(m, o, x, 0); hdMore.push(...m.q); };
for (const [k, f] of Object.entries(F.REDONE)) { const [, plain] = MADE['decor_' + k]; MADE['decor_' + k][1] = S => { plain(S); body(f); }; }
/** a piece that keeps its picture in the plain look */
const kept = id => S => { const p = F.sprite('decor_' + id); card(p, 8 - p.w / 2, 0, 0); body(F.BODIES[id], 8); S.shade(8, -4, 8, 3.2, 0.76); if (F.LIT[id]) S.lights.push([...F.LIT[id]]); };
for (const id of Object.keys(F.BODIES)) MADE['decor_' + id] = [[1, 1], kept(id), { side: 8 }];
for (const id of F.MATS) MADE['decor_' + id] = [[1, 1], () => { const p = F.sprite('decor_' + id); lay(p, 8 - p.w / 2, 0, 0.4); body(m => F.matBody(m, id), 8); }];
const only = process.argv.slice(2), marks = {}; for (const [id, [lot, f, o]] of Object.entries(MADE)) if (!only.length || only.includes(id)) marks[id] = prefab(id, lot, f, { over: 99, hd: 1, ...o });
saveMarks(marks);
