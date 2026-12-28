// 마이 하우스's farm buildings (game/homeLots.ts BUILDINGS: 온실, 창고, 사설 대장간, 양봉통, 숙성통, 풍차, 축사, 버섯 재배장). The player puts each where they like, so none is part of the
// farm's own drawing: each is a drawing of its own (tools/pixtown/prefab.mjs) that the game stands on its lot. All of them are high at the front and low at the back (a saltbox roof, a lean-to, a
// squat round tower), as steep as the camera looks at most: the field and whoever walks behind a building stay in sight. Doors are where the game has them (BUILDINGS[..].door).
// Writes public/scenes/prefab_<gfx>.bin, their marks into client/src/data/prefabs.json and the windmill's sails (public/town/chars/mill_sails.png: a quarter turn in 12 pictures).
//   node tools/pixtown/prefabs/farm.mjs
import { writeFileSync } from 'fs';
import { box, clamp, col, mix, nz, Pic, rand, step } from '../kit.mjs';
import { block, card, cone, disc, east, face, fill, masonry, pic, slope, stuff, tiles, top, tube, west } from '../solids.mjs';
import { prefab, saveMarks } from '../prefab.mjs'; import { png } from '../../legendplaces/lib.mjs';
const blend = (R, Q, k) => R.map((c, i) => mix(c, Q[i], k)), CHARS = new URL('../../../client/public/town/chars/', import.meta.url).pathname;
const WD = blend(col('wood'), col('sand'), 0.15), TB = blend(col('timber'), col('wood'), 0.4), ST = col('stone'), IR = col('iron'), BRS = col('brass'), W = col('white'), K = col('coal'), LF = col('leaf'), LW = col('lawn');
const clear = (p, x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < p.w && j < p.h) p.d[j * p.w + i] = 0; };

// --- what walls and roofs are made of: (picture, width, height, 's' front | 'e' side) ---
const planks = (R, s = 1, pw = 6) => (p, a, b) => box(p, 0, 0, a, b, (i, j) => { const u = i % pw; return step(R, 0.56 + (rand(Math.floor(i / pw), 1, s) - 0.5) * 0.14 - (u === 0 ? 0.22 : u === 1 ? -0.07 : 0) - (j < 2 ? 0.12 : 0) + (nz(i, j, 7, s) - 0.5) * 0.05); });
const stones = (R, s = 1) => (p, a, b) => { p.put(masonry(a, b, R, { zx: 11, zy: 6, seed: s, k: 0.66 }), 0, 0); };
const logs = (R, s = 1) => (p, a, b) => box(p, 0, 0, a, b, (i, j) => { const v = (b - 1 - j) % 6; return step(R, 0.56 + (v === 0 ? -0.3 : v === 5 ? 0.13 : v === 4 ? 0.06 : 0) + (nz(i * 2, Math.floor((b - 1 - j) / 6) * 9, 12, s) - 0.5) * 0.12 - (j < 2 ? 0.1 : 0)); });
const shingles = R => (w, h, seed) => tiles(w, h, R, seed);
/** sheets with raised seams running down the slope */
const seamed = (R, pw = 7) => (w, h, seed) => fill(w, h, (i, j) => { const u = (i + seed) % pw; return j >= h - 2 ? R[j === h - 1 ? 0 : 2] : u === 0 ? R[5] : u === 1 ? R[1] : step(R, 0.52 + (rand(Math.floor((i + seed) / pw), 3, seed) - 0.5) * 0.14 + (nz(i, j, 9, seed) - 0.5) * 0.08 + (j < 2 ? 0.12 : 0)); });
/** a strip of stone under a wall */
const footing = (p, a, b, R = ST, h = 4) => box(p, 0, b - h, a, h, (i, j) => (j === 0 ? R[6] : (i + (j & 1) * 5) % 10 === 0 ? R[2] : R[j === h - 1 ? 2 : 4]));
/** corner boards and a board under the eaves */
const trim = (p, a, b, R, base = 4) => { for (const X of [0, a - 3]) box(p, X, 0, 3, b - base, i => R[i === 0 ? 5 : i === 1 ? 4 : 2]); box(p, 0, 0, a, 2, (i, j) => R[j ? 3 : 1]); };
/** a window: frame, four panes, a sill (lit = a warm ramp for a window with fire behind it) */
const window4 = (p, x, y, w, h, F, lit = null) => { const G = col('glass'); box(p, x - 1, y - 1, w + 2, h + 2, (i, j) => (i === 0 || j === 0 ? F[6] : i === w + 1 || j === h + 1 ? F[1] : F[3])); box(p, x, y, w, h, (i, j) => (i === w >> 1 || j === h >> 1 ? F[4] : lit ? step(lit, 0.9 - (j / h) * 0.3 - ((i * 3 + j) % 7 === 0 ? 0.2 : 0)) : (i + j) % 9 < 2 ? G[6] : G[j < h / 2 ? 3 : 4])); box(p, x - 2, y + h + 1, w + 4, 2, (i, j) => F[j ? 1 : 5]); };
/** a boarded door with iron bands (two leaves if `two`), its frame round it */
const plankDoor = (p, x, y, w, h, D, F, { two = 0, brace = null } = {}) => { box(p, x - 2, y - 2, w + 4, h + 2, (i, j) => (i < 2 || j < 2 || i > w + 1 ? F[i === 0 || j === 0 ? 6 : 2] : 0)); box(p, x, y, w, h, (i, j) => { if (two && (i === (w >> 1) - 1 || i === w >> 1)) return D[i === w >> 1 ? 0 : 1]; if (j === 3 || j === h - 4) return IR[i % 5 === 2 ? 6 : 3]; const u = i % 4; return step(D, 0.56 - (u === 0 ? 0.2 : 0) + (rand(i >> 2, 2, w) - 0.5) * 0.12 - (j < 2 ? 0.16 : 0)); });
  if (brace) for (const [x0, x1] of two ? [[0, (w >> 1) - 2], [(w >> 1) + 1, w - 1]] : [[0, w - 1]]) for (let j = 5; j < h - 5; j++) { const t = (j - 5) / (h - 11), a = Math.round(x0 + (x1 - x0) * t), b = Math.round(x1 - (x1 - x0) * t); for (const i of [a, b]) { p.set(x + i, y + j, brace[5]); p.set(x + i + (i < x1 ? 1 : -1), y + j, brace[4]); } }
  if (!two) { p.set(x + w - 3, y + (h >> 1) + 1, BRS[6]); p.set(x + w - 3, y + (h >> 1) + 2, BRS[3]); } else for (const i of [(w >> 1) - 3, (w >> 1) + 2]) p.set(x + i, y + (h >> 1) + 1, BRS[6]); };

/** A house high near its front and low at its back: the front wall (H) at y, the ridge (zr) yr px behind it, the back eave (zb) d px behind it; the eaves stick out o px. */
function saltbox(x, y, w, d, { H, zr, yr, zb, o = 3 }, skin, roofTex, RO, front, cap = RO) {
  face(pic(w, H, p => { skin(p, w, H, 's'); front?.(p); }), x, y, 0);
  const prof = i => (i < yr ? H + (zr - H) * (i / yr) : zr - (zr - zb) * ((i - yr) / (d - yr)));
  const side = flip => pic(d, zr, p => { skin(p, d, zr, 'e'); for (let i = 0; i < d; i++) clear(p, i, 0, 1, Math.round(zr - prof(flip ? d - 1 - i : i))); });
  east(side(0), x + w, y, 0); west(side(1), x, y, 0);
  const a = x - o, b = x + w + o, k = (zr - H) / yr, Lf = Math.round(Math.hypot(yr + o, (yr + o) * k)), Lb = Math.round(Math.hypot(d - yr + 2, zr - zb));
  slope(roofTex(w + o * 2, Lf, 3), a, b, y - yr, zr + 1, y + o, H - o * k + 1);
  slope(roofTex(w + o * 2, Lb, 5), b, a, y - yr, zr + 1, y - d - 2, zb, 0.62);
  face(fill(w + o * 2, 3, (i, j) => RO[j ? 1 : 3]), a, y + o, H - o * k - 2);
  block(a, y - yr + 2, zr - 1, w + o * 2, 4, 2, stuff(cap, 0.62));
  return k;
}
// --- 온실 (5 x 5, its door in the middle of the front: a way in, so the doorway stands open) ---
function greenhouse(S) {
  const FR = blend(W, col('jade'), 0.2), BR = blend(col('terra'), col('warm'), 0.25), SK = col('sky'), SB = blend(col('warm'), ST, 0.5), x = 3, y = -1, w = 74, d = 60, G = { H: 28, zr: 40, yr: 16, zb: 13 }, dx = 37, dh = 23;
  const BL = [col('pink'), col('yellow'), col('red'), col('violet')];
  const pane = (i, v, H, s) => { const yb = H - 1 - v;   // v down from the wall's top, yb up from the ground
    if (yb < 7) return yb === 6 ? SB[6] : yb === 5 ? SB[3] : (yb % 3 === 2 || (i + (Math.floor(yb / 3) & 1) * 5) % 10 === 0) ? BR[1] : step(BR, 0.52 + (rand(Math.floor(i / 10), Math.floor(yb / 3), s) - 0.5) * 0.1);
    const u = i % 12; if (u === 0) return FR[5]; if (u === 11) return FR[2]; if (v < 2) return FR[v ? 3 : 6]; if (yb === 18) return FR[4];
    const ph = 5 + Math.round(nz(i * 5, s * 7, 14, 5) * 8 + Math.sin(i * 0.9 + s) * 2);   // what grows behind the glass
    if (yb - 7 < ph) { const t = (yb - 7) / ph, fl = t > 0.55 && rand(i >> 1, yb >> 1, s + 9) > 0.86; return mix(fl ? BL[(i >> 3) % 4][5] : [LF, LW][(Math.floor(i / 5) + s) & 1][clamp(Math.round(2 + t * 3 + ((i + yb) & 1)), 1, 6)], SK[5], 0.3); }
    return (i + v) % 17 < 2 ? mix(SK[6], 0xffffffff, 0.55) : step(SK, 0.84 - (v / H) * 0.22); };
  const skin = (p, a, b, s) => box(p, 0, 0, a, b, (i, j) => pane(i, j, b, s === 's' ? 1 : 2));
  const glassRoof = (a, L, seed) => fill(a, L, (i, j) => { const u = i % 12; if (u === 0 || j === 0) return FR[5]; if (u === 11 || j === L - 1) return FR[2]; if (j % 12 === 11) return FR[4]; return (i + j * 2 + seed) % 19 < 2 ? mix(SK[6], 0xffffffff, 0.6) : step(SK, 0.92 - (j / L) * 0.16); });
  // the inside, seen through the doorway: shade, a path of flags, a bench of pots at the back
  face(pic(20, 26, p => { box(p, 0, 0, 20, 26, (i, j) => mix(step(LF, 0.2 + (nz(i * 3, j * 3, 6, 2) - 0.5) * 0.14), K[0], 0.45)); for (const [X, c] of [[3, 2], [9, 0], [14, 1]]) { box(p, X, 17, 4, 4, (i, j) => BR[j === 0 ? 5 : i === 3 ? 1 : 3]); box(p, X - 1, 12, 6, 5, (i, j) => ((i + j) % 3 === 0 ? BL[c][5] : LW[3 + ((i + j) & 1)])); } box(p, 0, 21, 20, 5, (i, j) => mix(WD[j === 0 ? 4 : 2], K[0], 0.3)); }), x + dx - 10, y - 15, 0);
  top(fill(16, 15, (i, j) => ((i + (Math.floor(j / 5) & 1) * 4) % 8 === 0 || j % 5 === 0 ? SB[2] : step(SB, 0.62 + (rand(i >> 3, Math.floor(j / 5), 3) - 0.5) * 0.14 - (j < 9 ? 0.2 : 0)))), x + dx - 8, y, 0.3);
  saltbox(x, y, w, d, G, skin, glassRoof, FR, p => { box(p, dx - 9, G.H - dh - 2, 18, dh + 2, (i, j) => (i < 2 || j < 2 || i > 15 ? FR[i === 0 || j === 0 ? 6 : i === 17 ? 2 : 4] : 0)); clear(p, dx - 7, G.H - dh, 14, dh); });
  // the door, swung open against the wall
  face(pic(5, dh, p => box(p, 0, 0, 5, dh, (i, j) => (i === 0 || j === 0 ? FR[6] : i === 4 || j === dh - 1 ? FR[2] : j === dh >> 1 ? FR[4] : mix(SK[4], 0xffffffff, (i + j) % 7 < 2 ? 0.5 : 0.1)))), x + dx + 8, y + 0.6, 0);
  block(x + dx - 9, y + 4, 0, 18, 4, 1.5, stuff(SB, 0.72));
  S.lights.push([x + dx, y - 6, 14, 44, 0.42, 1]); S.shade(x + w + 7, y - d / 2 - 2, 11, d / 2 + 4, 0.72);
}

// --- 창고 (3 x 3): a lean-to of boards, a pair of doors ---
function shed(S) {
  const R = blend(col('wood'), col('warm'), 0.3), RO = blend(col('slate'), col('grey'), 0.4), D = blend(col('bark'), col('wood'), 0.4), x = 3, y = -1, w = 42, d = 34, H = 26, zb = 12, o = 3, k = (H - zb) / d, skin = (p, a, b) => { planks(R, 2)(p, a, b); footing(p, a, b); trim(p, a, b, TB); };
  face(pic(w, H, p => { skin(p, w, H); plankDoor(p, 11, H - 21, 20, 21, D, TB, { two: 1, brace: W }); }), x, y, 0);
  const side = flip => pic(d, H, p => { skin(p, d, H); for (let i = 0; i < d; i++) clear(p, i, 0, 1, Math.round((H - zb) * ((flip ? d - 1 - i : i) / d))); });
  east(side(0), x + w, y, 0); west(side(1), x, y, 0);
  // the roof, seen from its high side: its rows lap towards the back
  const L = Math.round(Math.hypot(d + o + 2, (d + o + 2) * k)); slope(tiles(w + o * 2, L, RO, 4), x + w + o, x - o, y + o, H + o * k + 1, y - d - 2, zb - 2 * k + 1, 0.96);
  face(fill(w + o * 2, 3, (i, j) => RO[j ? 1 : 3]), x - o, y + o, H + o * k - 2);
  S.shade(x + w + 6, y - d / 2 - 1, 9, d / 2 + 3, 0.74);
}

// --- 사설 대장간 (4 x 4): stone under slate, the forge's light in the window, a chimney that smokes ---
function smithy(S) {
  // A working forge: a small stone and timber shop on the right (the door where the game has it), and on the left an open work yard with what a smith uses in plain sight:
  // the hearth with its coals alight under a stone flue, the anvil on its stump, the quench barrel, a heap of coal, tongs and hammers on a rack.
  const R = blend(ST, col('grey'), 0.35), RO = blend(col('slate'), K, 0.35), D = blend(col('bark'), K, 0.25), FI = col('fire'), SEA = col('sea'), x = 24, y = -1, w = 38, d = 44, G = { H: 25, zr: 34, yr: 14, zb: 14 }, dx = 16;
  const skin = (p, a, b, s) => { stones(R, s === 's' ? 2 : 5)(p, a, b); box(p, 0, 0, a, 2, (i, j) => TB[j ? 3 : 1]); for (const X of [0, a - 3]) box(p, X, 0, 3, b, i => TB[i === 0 ? 5 : i === 1 ? 4 : 2]); };
  saltbox(x, y, w, d, G, skin, shingles(RO), RO, p => { plankDoor(p, dx - 7, G.H - 21, 14, 21, D, IR); window4(p, 27, G.H - 18, 7, 9, IR, FI); });
  // the sign: an anvil cut from iron plate, hung from a bracket over the door
  face(pic(13, 9, p => { box(p, 0, 0, 13, 1, () => IR[2]); p.set(2, 1, IR[3]); p.set(10, 1, IR[3]); box(p, 1, 2, 11, 7, (i, j) => (i === 0 || j === 0 ? TB[5] : i === 10 || j === 6 ? TB[1] : TB[3])); for (const [i, j] of [[3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3], [9, 3], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [8, 4], [5, 5], [6, 5], [4, 6], [5, 6], [6, 6], [7, 6]]) p.set(i, j + 1 > 7 ? 7 : j, IR[j === 3 ? 6 : 5]); }), x + dx - 6.5, y + 2.5, G.H - 8);
  block(x + dx - 9, y + 4, 0, 18, 4, 1.5, stuff(ST, 0.7));
  // the yard's floor: packed dark earth with flags and soot
  top(fill(22, 44, (i, j) => ((i + (Math.floor(j / 6) & 1) * 4) % 9 === 0 || j % 6 === 0 ? mix(ST[1], K[1], 0.4) : mix(step(ST, 0.42 + (rand(Math.floor(i / 9), Math.floor(j / 6), 4) - 0.5) * 0.16), K[2], 0.38 + (j < 22 ? 0.12 : 0)))), 2, y, 0.3);
  // the hearth at the back of the yard: a stone bench, coals glowing on it, a flue rising behind
  const hx = 4, hy = y - 22; block(hx, hy, 0, 17, 11, 9, (a, b, s) => (s === 't' ? fill(a, b, (i, j) => { if (i < 2 || j < 2 || i > a - 3 || j > b - 2) return R[j > b - 2 ? 3 : 5]; const q = nz(i * 3, j * 3, 4, 9); return q > 0.62 ? FI[6] : q > 0.45 ? FI[5] : q > 0.3 ? FI[3] : K[2]; }) : pic(a, b, p => { p.put(masonry(a, b, R, { zx: 7, zy: 4, seed: 3, k: 0.62 }), 0, 0); if (s === 's') { box(p, 4, 3, a - 8, b - 3, (i, j) => (j === 0 || i === 0 || i === a - 9 ? R[1] : K[1])); for (let i = 6; i < a - 6; i++) if (rand(i, 2, 8) > 0.35) p.set(i, b - 2 - (rand(i, 4, 8) > 0.6 ? 1 : 0), FI[rand(i, 6, 8) > 0.5 ? 6 : 4]); } })));
  block(hx + 4, hy - 5, 9, 9, 6, 15, (a, b, s) => (s === 't' ? fill(a, b, (i, j) => (i > 1 && j > 1 && i < a - 2 && j < b - 2 ? K[1] : R[6])) : pic(a, b, p => { p.put(masonry(a, b, R, { zx: 6, zy: 4, seed: 8, k: 0.56 }), 0, 0); box(p, 0, b - 3, a, 3, (i, j) => mix(R[3], FI[4], 0.5 - j * 0.15)); box(p, 0, 0, a, 2, (i, j) => R[j ? 3 : 6]); })));
  // the anvil on its stump, in front
  const ax = 5, ay = y - 5; block(ax + 2, ay, 0, 7, 5, 5, (a, b, s) => (s === 't' ? fill(a, b, (i, j) => (((i - 3) * (i - 3) + (j - 2) * (j - 2)) % 3 === 0 ? WD[2] : WD[4])) : fill(a, b, (i, j) => (i % 3 === 0 ? D[2] : D[4 - (j === b - 1 ? 2 : 0)]))));
  card(pic(13, 7, p => { for (const [i0, i1, j, c] of [[0, 12, 0, 6], [0, 12, 1, 5], [2, 10, 2, 4], [4, 8, 3, 3], [4, 8, 4, 3], [3, 9, 5, 4], [2, 10, 6, 2]]) for (let i = i0; i <= i1; i++) p.set(i, j, IR[i === i0 ? Math.min(6, c + 1) : i === i1 ? Math.max(1, c - 2) : c]); p.set(12, 0, 0); p.set(12, 1, IR[3]); p.set(0, 1, 0); }), ax - 1, ay - 2, 5);
  // a billet glowing on the anvil, the hammer laid across the stump
  card(pic(6, 2, p => box(p, 0, 0, 6, 2, (i, j) => FI[i < 2 ? 3 : j ? 5 : 6])), ax + 3, ay - 2.5, 12);
  // the quench barrel: staves, two hoops, water
  const bx = 18.5, by = y - 5.5; tube(fill(20, 9, (i, j) => (j === 2 || j === 6 ? IR[i % 4 ? 3 : 5] : i % 4 === 0 ? D[1] : WD[3 - (j > 6 ? 1 : 0)])), bx, by, 3.2, 3.6, 0, 9, 8); disc(bx, by, 3.6, 9, (i, j, q) => (q > 0.8 ? D[3] : (i + j) % 3 === 0 ? SEA[6] : SEA[4]));
  // coal heaped by the hearth, and the rack of tools on the shop's wall side
  card(pic(8, 6, p => { for (let i = 0; i < 8; i++) { const h = Math.round(5 - Math.abs(i - 3.5) * 1.2 + rand(i, 1, 6)); for (let j = 6 - h; j < 6; j++) p.set(i, j, rand(i, j, 5) > 0.82 ? IR[5] : K[rand(i, j, 3) > 0.5 ? 1 : 2]); } }), 14, y - 14, 0);
  card(pic(7, 15, p => { box(p, 0, 0, 7, 2, (i, j) => TB[j ? 2 : 5]); box(p, 3, 2, 1, 13, () => TB[3]); box(p, 0, 5, 7, 1, () => TB[4]); for (const [i, c] of [[1, 6], [5, 4]]) { box(p, i, 6, 1, 7, () => WD[4]); box(p, i - 1, 6, 3, 2, () => IR[c]); } }), 16.5, y - 24, 0);
  S.fx.push(['smoke', hx + 8.5, hy - 8, 27, 0.8], ['spark', hx + 8.5, hy - 4, 12, 0.45], ['flame', hx + 6, hy - 5, 10, 0.7], ['flame', hx + 11, hy - 6, 10, 0.6]);
  S.lights.push([hx + 8, hy + 2, 10, 44, 0.75, 1], [x + 30, y + 5, 12, 26, 0.4, 1]); S.shade(x + w + 7, y - d / 2 - 2, 11, d / 2 + 4, 0.72);
}
function barn(S) {
  const R = blend(col('red'), col('rust'), 0.5), RO = blend(col('bark'), col('coal'), 0.4), x = 2, y = -1, w = 60, d = 47, G = { H: 26, zr: 35, yr: 15, zb: 15 }, dx = 22;
  const skin = (p, a, b) => { planks(R, 3, 5)(p, a, b); footing(p, a, b, ST, 3); trim(p, a, b, W, 3); };
  saltbox(x, y, w, d, G, skin, seamed(RO), RO, p => { plankDoor(p, dx - 11, G.H - 22, 22, 22, blend(R, K, 0.2), W, { two: 1, brace: W }); window4(p, 41, G.H - 18, 11, 9, W); }, blend(W, ST, 0.3));
  S.lights.push([x + 47, y + 5, 12, 24, 0.3, 1]); S.shade(x + w + 6, y - d / 2 - 2, 11, d / 2 + 4, 0.72);
}

// --- 버섯 재배장 (4 x 4): a dark house of logs with no sun inside, a roof of turf where mushrooms have come up ---
function mush(S) {
  const R = blend(col('bark'), col('earth'), 0.35), MO = blend(col('moss'), LF, 0.4), D = blend(col('bark'), K, 0.35), x = 2, y = -1, w = 60, d = 47, G = { H: 22, zr: 31, yr: 14, zb: 14 }, dx = 22, CAP = [col('red'), col('orange'), col('cream')];
  const skin = (p, a, b) => { logs(R, 4)(p, a, b); footing(p, a, b, blend(ST, MO, 0.3), 3); };
  const turf = (a, L, seed) => fill(a, L, (i, j) => { if (j >= L - 2) return j === L - 1 ? R[1] : MO[2]; const c = rand(Math.round(i / 5), Math.round(j / 4), seed), cx = Math.round(i / 5) * 5, cy = Math.round(j / 4) * 4, u = i - cx, v = j - cy;
    if (c > 0.82 && cy > 2 && cy < L - 5 && cx > 3 && cx < a - 4) { const C = CAP[Math.floor(c * 97) % 3]; if (v === -1 && Math.abs(u) <= 1) return C[5]; if (v === 0 && Math.abs(u) <= 2) return u === 0 && C !== CAP[2] ? W[6] : C[4]; if (v === 1 && u === 0) return W[4]; }
    return step(MO, 0.56 + (nz(i * 2, j * 3, 10, seed) - 0.5) * 0.34 - (j < 2 ? -0.14 : 0) - ((i * 7 + j * 3) % 11 === 0 ? 0.14 : 0)); });
  saltbox(x, y, w, d, G, skin, turf, MO, p => { plankDoor(p, dx - 6, G.H - 17, 12, 17, D, R);
    // a small shuttered window, and what grows at the foot of the wall
    box(p, 40, G.H - 14, 10, 7, (i, j) => (i === 0 || j === 0 || i === 9 || j === 6 ? R[1] : i === 4 || i === 5 ? R[0] : j % 2 ? D[3] : D[2]));
    for (const [X, c, s] of [[5, 0, 1], [10, 2, 0], [34, 1, 1], [55, 0, 0], [51, 2, 1]]) { const C = CAP[c], Y = G.H - 4 - s; box(p, X - 2, Y, 5, 2, (i, j) => (j === 0 && (i === 0 || i === 4) ? 0 : j === 0 ? C[5] : C[i === 2 && c !== 2 ? 6 : 3])); box(p, X, Y + 2, 1, 2 + s, () => W[4]); } });
  S.lights.push([x + dx, y + 4, 9, 22, 0.24, 0]); S.fx.push(['glint', x + 14, y - 6, G.H + 6, 0.5], ['glint', x + 44, y - 9, G.H + 8, 0.5]); S.shade(x + w + 6, y - d / 2 - 2, 11, d / 2 + 4, 0.72);
}

// --- 풍차 (3 x 3): a squat round mill of plastered stone under a pointed cap; its sails turn in front (the game stands them: `spin`) ---
const SAIL = { n: 12, w: 39, r: 18 };
function mill(S) {
  const PL = blend(col('cream'), W, 0.35), RO = blend(col('red'), col('rust'), 0.4), D = blend(col('sea'), col('teal'), 0.4), cx = 24, cy = -19, r0 = 14, r1 = 10.5, zt = 21, tw = Math.round(Math.PI * r0 * 1.1);
  tube(pic(tw, zt, p => { box(p, 0, 0, tw, zt, (i, j) => { const yb = zt - 1 - j; if (yb < 6) return step(ST, 0.6 + (rand(Math.floor((i + (Math.floor(yb / 3) & 1) * 4) / 8), Math.floor(yb / 3), 5) - 0.5) * 0.16 - (yb % 3 === 0 || (i + (Math.floor(yb / 3) & 1) * 4) % 8 === 0 ? 0.18 : 0)); if (j < 2) return TB[j ? 2 : 4]; if (yb === 13) return TB[3]; return step(PL, 0.78 + (nz(i * 2, j * 2, 9, 3) - 0.5) * 0.1); });
    const m = tw >> 1; plankDoor(p, m - 5, zt - 15, 10, 15, D, TB); box(p, m - 12, 4, 5, 6, (i, j) => (i === 0 || j === 0 || i === 4 || j === 5 ? TB[2] : col('glass')[j < 3 ? 3 : 4])); box(p, m + 8, 4, 5, 6, (i, j) => (i === 0 || j === 0 || i === 4 || j === 5 ? TB[2] : col('glass')[j < 3 ? 3 : 4])); }), cx, cy, r0, r1, 0, zt);
  cone(cx, cy, r1 + 2, zt, zt + 8, RO);
  // sacks of flour by the door
  const sack = pic(9, 9, p => box(p, 0, 0, 9, 9, (i, j) => { const u = (i - 4) / 4.4, v = (j - 5) / 4.2; return u * u + v * v > 1 ? (j < 2 && Math.abs(i - 4) < 2 ? PL[3] : 0) : j === 2 ? WD[2] : step(PL, 0.74 - u * 0.2 - v * 0.14); })).outline(0xff241c1a);
  card(sack, 3, -4, 0); card(sack, 9, -2, 0);
  S.more.spin = { pic: 'mill_sails', n: SAIL.n, w: SAIL.w, x: cx, y: -3, z: 19.5, ms: 150 };
  S.lights.push([cx, -2, 9, 24, 0.3, 1]); S.shade(cx + 15, cy + 4, 9, 13, 0.74);
}
/** The sails: four arms, each a frame with cloth on it, a quarter turn in n pictures (drawn small from a finer grid, so the lattice does not flicker as it turns). */
function sails() {
  const { n, w, r } = SAIL, p = new Pic(w * n, w), SP = blend(col('bark'), K, 0.2), CL = blend(col('cream'), col('sand'), 0.25), c = (w - 1) / 2, Q = 4;
  const at = (x, y, t) => { const R2 = Math.hypot(x, y); if (R2 < 2.3) return R2 < 1.1 ? 3 : 2; for (let k = 0; k < 4; k++) { const a = t + k * Math.PI / 2, u = x * Math.cos(a) + y * Math.sin(a), v = -x * Math.sin(a) + y * Math.cos(a); if (u < 0 || u > r) continue; if (Math.abs(v) < 0.8) return 2;
    if (u > 4.5 && v > 0.8 && v < 6.4) { const e = u - 4.5, f = v - 0.8; return u > r - 0.9 || e < 0.9 || f > 4.7 || Math.abs((e % 4.2) - 0.4) < 0.4 ? 1 : 4; } } return 0; };
  for (let f = 0; f < n; f++) { const t = (f / n) * Math.PI / 2; for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const got = [0, 0, 0, 0, 0]; for (let b = 0; b < Q; b++) for (let a = 0; a < Q; a++) got[at(i + (a + 0.5) / Q - 0.5 - c, j + (b + 0.5) / Q - 0.5 - c, t)]++;
    const m = got[3] > 5 ? 3 : got[2] >= 5 ? 2 : got[1] + got[4] + got[2] < 8 ? 0 : got[1] >= 7 ? 1 : 4; if (m) p.set(f * w + i, j, m === 3 ? BRS[6] : m === 2 ? SP[got[2] > 11 ? 1 : 2] : m === 1 ? SP[4] : CL[got[4] > 12 ? 5 : 4]); } }
  writeFileSync(CHARS + 'mill_sails.png', png(p));
}

// --- 양봉통 (1 x 1): a painted hive of two boxes on a stand, under a lid ---
function hive(S) {
  const Y = blend(col('yellow'), col('cream'), 0.5), M = blend(col('grey'), ST, 0.4), box1 = (a, b, s) => fill(a, b, (i, j) => (s === 't' ? M[4] : j === 0 ? Y[6] : j === b - 1 || j === (b >> 1) ? Y[1] : i === a - 1 ? Y[2] : (s === 's' && j === b - 3 && i > 2 && i < a - 3) ? K[1] : step(Y, 0.62 - (s === 'e' ? 0.12 : 0) + (rand(i >> 1, j >> 1, 3) - 0.5) * 0.06)));
  for (const X of [3, 11]) block(X, -4, 0, 2, 7, 3, stuff(WD, 0.4));
  block(3, -4, 3, 10, 8, 10, box1, { noTop: 1 }); block(2, -3, 13, 12, 10, 2, stuff(M, 0.66));
  S.shade(12, -6, 5, 5, 0.76);
}
// --- 숙성통 (1 x 1): an oak cask lying on its cradle, its head and tap towards us ---
function cask(S) {
  const O = blend(col('wood'), col('bark'), 0.35), p = pic(16, 16, q => { for (let j = 0; j < 13; j++) for (let i = 0; i < 14; i++) { const u = (i - 6.5) / 7, v = (j - 6) / 6.5, e = u * u + v * v; if (e > 1) continue; q.set(1 + i, j, e > 0.74 ? IR[u + v < 0 ? 5 : 2] : (i % 3 === 0 ? O[2] : step(O, 0.62 - u * 0.16 - v * 0.12))); }
    box(q, 7, 6, 2, 2, (i, j) => BRS[j ? 3 : 6]); box(q, 7, 8, 1, 2, () => BRS[2]); for (const X of [2, 11]) box(q, X, 11, 3, 5, (i, j) => WD[j === 0 ? 5 : i === 2 ? 1 : 3]); box(q, 2, 14, 12, 2, (i, j) => WD[j ? 1 : 4]); }).outline(0xff241c1a);
  // its body behind the head: the staves' top and the hoops
  top(fill(12, 9, (i, j) => (j === 2 || j === 6 ? IR[3] : i === 0 || i === 11 ? O[1] : step(O, 0.7 - Math.abs(i - 5.5) * 0.05))), 2, -4, 12.5, 0.92);
  card(p, 0, -3, 0); S.shade(11, -5, 6, 4, 0.76);
}

const MADE = { home_greenhouse: [[5, 5], greenhouse], home_shed: [[3, 3], shed], home_smithy: [[4, 4], smithy], home_barn: [[4, 4], barn], home_mush: [[4, 4], mush], home_mill: [[3, 3], mill, { over: 4 }], home_hive: [[1, 1], hive, { over: 8 }], home_cask: [[1, 1], cask, { over: 8 }] };
const marks = {}; for (const [id, [lot, f, o]] of Object.entries(MADE)) marks[id] = prefab(id, lot, f, o);
sails();
saveMarks(marks);
