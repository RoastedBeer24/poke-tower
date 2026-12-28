// The four working houses of 타워 광장 (owner's call, 2026-12: a building's shape says what it is, from afar and for grown-ups): 프렌들리숍, 도감 연구소, 자전거 공방, 대장간. Each fills its lot
// (w x 4 cells, the front 1 px behind the cells' edge) and keeps its door where the game has it; a yard or a bay is a real room cut into the lot, never open to walk in.
// Each returns what it adds to the night and the air: { lights: [[x, y, z, r, strength, warm]], fx: [[kind, x, y, z, how much]] }.
import { box, col, line, mix, nz, rand, sat, step } from './kit.mjs';
import { block, card, disc, dome, east, face, fill, flatRoof, gable, masonry, pic, slope, stuff, top, tube, west, NORTH } from './solids.mjs';
import { door, GOODS, wall, win } from './facade.mjs'; import { bicycle, wheel } from './fronts.mjs';
const blend = (R, Q, k) => R.map((c, i) => mix(c, Q[i], k)), dim = (R, k) => R.map(c => sat(c, k));
const T = col('timber'), S = col('stone'), I = col('iron'), K = col('coal'), Br = col('brass'), W = col('white'), ST = col('steel'), WD = col('wood'), FI = col('fire'), GL = col('glow'), Gs = col('glass'), SEA = col('sea');
const D = 62, clear = (p, x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < p.w && j < p.h) p.d[j * p.w + i] = 0; };
/** a small picture written as rows of signs, m = what each stands for */
const art = (p, x, y, rows, m) => rows.forEach((r, j) => [...r].forEach((c, i) => c !== '.' && p.set(x + i, y + j, m[c])));
/** A room cut into a house behind the hole in its front: floor, back wall, side walls. d = how deep. */
const room = (x, y, z, w, h, d, floor, back, side) => { top(fill(w, d, floor), x, y, z + 0.4, 0.96); face(pic(w, h, back), x, y - d, z, 0.94); const s = fill(d, h, side); west(s, x + w, y, z, 0.8); east(s, x, y, z, 0.74); };
/** sheets of metal with raised seams, some of them glass */
const sheets = (w, h, R, glass = [], pw = 8) => fill(w, h, (i, j) => { const k = Math.floor(i / pw), u = i % pw; if (j > h - 3) return R[j === h - 1 ? 0 : 6]; if (glass.includes(k) && u > 0 && j > 5 && j < h - 7) return u === 1 || j === 6 || j === h - 8 ? K[2] : (u + j) % 11 < 2 ? Gs[6] : Gs[j < h / 2 ? 3 : 4]; return u === 0 ? R[6] : u === 1 ? R[1] : step(R, 0.56 + (rand(k, 3, 4) - 0.5) * 0.1 + (nz(i * 2, j, 11, 5) - 0.5) * 0.1 + (j < 2 ? 0.14 : 0)); });
const sideWalls = (x, y, z, w, h, o, rise = 0, f = null) => { const p = pic(D, h + rise, (q, a, b) => { wall(q, a, b, { ...o, quoin: null, eave: 0 }); f?.(q, a, b); if (rise) for (let i = 0; i < a; i++) for (let j = 0; j < rise * Math.abs((i + 0.5) / a * 2 - 1); j++) q.d[j * a + i] = 0; }); east(p, x + w, y, z); west(p, x, y, z); };
const sill = (x, y, z, w) => block(x - w / 2, y + 1, z, w, 4, 2, stuff(S, 0.72));
/** a sign on the roof's edge: two legs, a framed board, f draws on it */
const board = (x, y, z, w, h, R, F, f) => { for (const X of [x + 5, x + w - 8]) block(X, y, z - 5, 3, 2, 5, stuff(I, 0.5)); block(x, y + 1, z, w, 3, h, (a, b, s) => (s === 's' ? pic(a, b, p => { box(p, 0, 0, a, b, (i, j) => { const e = Math.min(i, j, a - 1 - i, b - 1 - j); return e === 0 ? K[1] : e === 1 ? F[i < 2 || j < 2 ? 6 : 3] : step(R, 0.5 + (j < 5 ? -0.08 : 0)); }); f(p); }) : stuff(F, 0.5)(a, b, s))); };
const aircon = (x, y, z) => block(x, y, z, 15, 11, 9, (a, b, s) => (s === 't' ? pic(a, b, p => { box(p, 0, 0, a, b, (i, j) => (i === 0 || j === 0 ? ST[6] : i === a - 1 || j === b - 1 ? ST[2] : ST[5])); for (let v = 1; v < b - 1; v++) for (let u = 2; u < a - 2; u++) { const d = Math.hypot(u - 7, (v - 5) * 1.1); if (d < 4.6) p.set(u, v, d > 3.6 ? ST[2] : Math.abs(Math.sin(Math.atan2(v - 5, u - 7) * 2)) > 0.6 ? ST[1] : ST[4]); } }) : fill(a, b, (i, j) => (j === b - 1 ? K[0] : j % 2 ? ST[2] : ST[4]))));

// ---------------- 대장간: a stone smithy under a slate gable, beside it the open yard with the forge alight under its great chimney, the anvil in front of it
const anvil = pic(18, 18, p => { box(p, 5, 9, 9, 9, (i, j) => (j === 0 ? WD[5] : j === 6 ? I[5] : WD[i < 2 ? 4 : i > 6 ? 1 : 3])); art(p, 0, 1, ['.6666666666666666.', '555555555555555555', '..44444444444444..', '....33333333333...', '......333333......', '......222222......', '.....43333333.....', '.....22222222.....'], I); for (let i = 7; i < 14; i++) { p.set(i, 0, FI[i < 9 ? 4 : i < 11 ? 5 : 6]); } }).outline(K[0]).crop();
export function smithy(x, y, z) {
  const R = blend(col('warm'), S, 0.45), RO = blend(dim(col('slate'), 0.9), blend(K, R, 0.35), 0.62), TB = blend(T, K, 0.15), SO = blend(R, K, 0.45), h = 40, bw = 37, rise = 21, FY = z + 3;
  const stone = (a, b, s = 1, k = 0.66) => masonry(a, b, R, { zx: 13, zy: 7, seed: s, k });
  // the shop
  face(pic(bw, h, p => { p.put(stone(bw, h, 2), 0, 0); box(p, 0, 0, bw, 5, (i, j) => (j < 2 ? TB[j ? 4 : 6] : j === 4 ? R[1] : TB[2])); door(p, 17, h - 26, 14, 26, TB, { F: S, arch: 7 }); for (const j of [h - 17, h - 6]) box(p, 17, j, 11, 2, (i, q) => I[q ? 1 : 5]); box(p, 7, h - 25, 2, 3, () => I[4]); box(p, 5, h - 22, 6, 2, (i, j) => I[j ? 1 : 5]); box(p, 5, h - 20, 6, 6, i => (i === 0 || i === 5 ? K[1] : i < 3 ? GL[6] : GL[5])); box(p, 6, h - 14, 4, 1, () => I[2]); }), x, y, z);
  const ss = pic(D, h, p => { p.put(stone(D, h, 4, 0.62), 0, 0); win(p, 10, 14, 12, 12, { F: TB, lit: 1 }); win(p, 36, 14, 12, 12, { F: TB }); }); west(ss, x, y, z); east(ss, x + bw, y, z);
  face(pic(bw, rise, p => { box(p, 0, 0, bw, rise, (i, j) => step(TB, 0.46 + (rand(i >> 2, 2, 3) - 0.5) * 0.14 - (i % 4 === 0 ? 0.18 : 0) - (j < 3 ? 0.1 : 0))); art(p, bw / 2 - 9.5 | 0, 9, ['.................', '66666666666666666', '.555555555555555.', '...44444444444...', '......44444......', '.....4444444.....', '....333333333....'], I.map((c, i) => (i === 6 ? GL[6] : i === 5 ? Br[6] : i === 4 ? Br[5] : Br[3]))); for (let i = 0; i < bw; i++) for (let j = 0; j < rise * Math.abs((i + 0.5) / bw * 2 - 1); j++) p.d[j * bw + i] = 0; }), x, y, z + h);
  gable(x, y, z + h, bw, D, rise, RO, 5, 3, 3, 2); sill(x + 24, y, z, 20);
  // the yard: its floor a step up, flags black with soot round the fire
  const X = x + bw, w = 64 - bw; block(X, y, z, w, D, 3, (a, b, s) => (s === 't' ? fill(a, b, (i, j) => { const r = Math.floor(j / 7), o = (r & 1) * 5, u = (i + o) % 10; return u === 0 || j % 7 === 0 ? SO[1] : mix(step(R, 0.62 + (rand(Math.floor((i + o) / 10), r, 6) - 0.5) * 0.18), K[2], Math.max(0, 0.42 - Math.hypot(i - a / 2, (j - 32) * 0.8) * 0.02)); }) : stone(a, b, 3, 0.74)));
  // the forge house at its back, the fire in its mouth
  const fy = y - 28, fh = 36, mw = 17, mx = Math.round((w - mw) / 2); face(pic(w, fh, p => { p.put(stone(w, fh, 7, 0.6), 0, 0); p.shade((i, j) => { const u = (i + 0.5 - w / 2) / (mw / 2 + 3), v = (fh - 12 - j) / 12, r = v > 0 ? Math.hypot(u, v) : Math.abs(u); if (r > 1) return 0; if (r > 0.74) return S[(Math.floor(Math.atan2(v, u) * 4 + 9) & 1) ? 5 : 3]; if (j > fh - 5) return S[j === fh - 5 ? 6 : 3]; const q = (fh - 5 - j) / 16 + Math.abs(u) * 0.35 + (nz(i * 4, j * 3, 7, 3) - 0.5) * 0.5; return q < 0.22 ? GL[6] : q < 0.42 ? FI[6] : q < 0.62 ? FI[5] : q < 0.8 ? FI[3] : FI[1]; }); }), X, fy, z + 3);
  top(stuff(SO, 0.5)(w, D - 28, 't'), X, fy, z + 3 + fh); west(stone(D - 28, fh, 8, 0.55), X, fy, z + 3); east(stone(D - 28, fh, 8, 0.55), X + w, fy, z + 3);
  // its chimney, narrower at each step, the brim lit from below
  const cx = X + w / 2, cz = z + 3 + fh; let cy = fy - 4;
  let up = cz; for (const [a, b] of [[23, 5], [18, 14], [15, 8]]) { block(cx - a / 2, cy, up, a, a - 3, b, (i, j, s) => (s === 't' ? stuff(R, 0.8)(i, j, s) : stone(i, j, a, s === 's' ? 0.64 : 0.56))); up += b; cy -= 1.5; } block(cx - 9, cy + 1, up, 18, 15, 4, (a, b, s) => (s === 't' ? fill(a, b, (i, j) => { const e = Math.min(i, j, a - 1 - i, b - 1 - j); return e < 3 ? R[e === 0 && j > 5 ? 5 : 6] : e === 3 ? (j > b / 2 ? FI[4] : FI[2]) : K[(i + j) % 3 ? 0 : 1]; }) : stuff(R, 0.78)(a, b, s)));
  // boards over the smith's head, on two posts
  const ay = y - 15; slope(sheets(w + 2, 17, blend(TB, col('rust'), 0.35), [], 5), X - 1, X + w + 1, fy, z + 41, ay, z + 35); face(fill(w + 2, 3, (i, j) => TB[j === 0 ? 6 : j === 2 ? 0 : 3]), X - 1, ay + 0.2, z + 32); for (const px of [X + 1, X + w - 4]) block(px, ay, z + 3, 3, 3, 30, stuff(TB, 0.58));
  // what a smith uses: the anvil, the quench tub, tongs and hammers on the shop's wall, coal
  card(anvil, cx - anvil.w / 2 - 2, y - 5, FY); tube(fill(22, 11, (i, j) => (j === 2 || j === 8 ? I[i % 5 ? 3 : 6] : i % 4 === 0 ? WD[1] : WD[3])), X + w - 6, y - 7, 4, 4.4, FY, FY + 11, 9); disc(X + w - 6, y - 7, 4.4, FY + 11, (i, j, q) => (q > 0.78 ? WD[5] : (i + j) % 3 === 0 ? SEA[6] : SEA[4]));
  card(pic(9, 7, p => { for (let i = 0; i < 9; i++) for (let j = Math.round(Math.abs(i - 4) * 1.1 + rand(i, 1, 6) * 1.4); j < 7; j++) p.set(i, j, rand(i, j, 5) > 0.84 ? FI[5] : K[rand(i, j, 3) > 0.5 ? 1 : 3]); }), X + 2, y - 16, FY);
  return { lights: [[cx, fy + 3, z + 14, 56, 0.62, 1], [cx, y + 6, z + 6, 34, 0.42, 1], [x + 8, y + 3, z + 22, 22, 0.4, 1]], fx: [['smoke', cx, cy - 6, up + 8, 1], ['flame', cx - 3, fy + 1, z + 9, 0.8], ['flame', cx + 3, fy + 1, z + 9, 0.7], ['spark', cx, fy + 3, z + 14, 0.45]] };
}

// ---------------- 프렌들리숍: a well-lit town store: a deep blue fascia over one long glass front, shelves full behind it, a canopy with lamps, the basket sign on the roof
const basket = (p, x, y) => { art(p, x, y, ['........66..........', '.......6..6...bb....', '......6...rr..bb.gg.', '..tt.6..rrRrr.wb.gGg', '.ttt6...rRrrr.bbgggg', '.tT6666666666666666.', '66ttTrrrrrrrbbbggG66', '.6..5..5..5..5..5.6.', '.6.5.55.55.55.55.56.', '.6..5..5..5..5..5.6.', '..6555555555555556..', '...66666666666666...'], { 6: W[6], 5: W[4], r: col('red')[5], R: col('red')[6], b: col('sky')[4], w: W[6], g: col('lawn')[4], G: col('lawn')[6], t: col('sun')[4], T: col('sun')[2] }); };
export function mart(x, y, z) {
  const N = blend(col('navy'), col('sea'), 0.35), w = 64, h = 52, F = blend(ST, K, 0.45), WL = blend(W, S, 0.25);
  const front = pic(w, h, p => { wall(p, w, h, { wall: WL, plinth: S, eave: 0 }); for (let j = 18; j < h - 5; j += 5) for (let i = 1; i < w - 1; i++) if (i < 8 || i > 60) p.set(i, j, WL[3]);
    box(p, 0, 0, w, 16, (i, j) => (j === 0 ? N[6] : j === 15 ? N[0] : j === 2 || j === 13 ? (i % 2 ? Br[5] : Br[6]) : step(N, 0.44 - j * 0.006)));   // the fascia
    const mk = (cx, f) => f(cx); mk(8, a => art(p, a, 5, ['.66.', '.66.', '6666', '6556', '6556', '6666'], { 5: col('sky')[5], 6: W[6] })); mk(20, a => art(p, a, 5, ['...g..', '.rrr..', 'rrrrr.', 'rrRrr.', '.rrr..'], { g: col('lawn')[5], r: col('red')[5], R: col('red')[6] })); mk(31, a => art(p, a, 4, ['.tttt.', 'tTtTtt', 'tttttt', 'tttttt', '.tttt.'].map(s => s), { t: col('sun')[4], T: col('sun')[6] })); mk(43, a => art(p, a, 4, ['wwwww', 'wrrrw', 'wwwww', 'bbbbb', 'bbbbb', 'bbbbb'], { w: W[6], r: col('red')[4], b: col('sky')[4] })); mk(54, a => art(p, a, 5, ['cccc.', 'cwwcc', 'cwwc.c', 'cccccc', 'cccc.'], { c: W[5], w: WD[3] }));
    const gx = 8, gy = 18, gw = 52; box(p, gx - 1, gy - 1, gw + 2, h - gy + 1, () => F[1]);   // the glass front: a lit shop behind it
    box(p, gx, gy, gw, h - gy - 3, (i, j) => { const bay = i < 31 ? i : i - 31; if (i === 31 || i === 32 || i === 0 || i === gw - 1 || j === 0 || j === h - gy - 4) return F[j === 0 || i === 0 ? 6 : 4]; void bay; return j < 5 ? GL[6] : step(blend(col('cream'), GL, 0.4), 0.84 - j * 0.012); });
    // the shelves of the show window
    for (const [k, sy] of [[0, h - 23], [1, h - 13], [2, h - 5]]) { box(p, 41, sy, 18, 2, (i, j) => (j ? WD[2] : WD[5])); if (k) for (let i = 0; i < 3; i++) (k === 1 ? GOODS.potion : (q, X, Y, n) => box(q, X, Y - 6, 5, 6, (a, b) => { const C = col(['red', 'sun', 'jade'][n]); return a === 0 || b === 0 ? C[6] : a === 4 || b === 5 ? C[2] : b === 2 ? W[6] : C[4]; }))(p, 41 + i * 6, sy, i + (k === 2 ? 0 : 2)); }
    box(p, 41, h - 29, 18, 6, (i, j) => (j > 2 && i % 3 ? col(['orange', 'lawn', 'pink', 'sky'][(i / 3 | 0) % 4])[j === 3 ? 6 : 4] : 0));
    for (let k = 0; k < 9; k++) { p.set(43 + k, h - 9 - k, mix(p.get(43 + k, h - 9 - k), W[6], 0.6)); p.set(44 + k, h - 9 - k, mix(p.get(44 + k, h - 9 - k), W[6], 0.45)); }
    box(p, 1, h - 5, w - 2, 5, (i, j) => (i > 6 && i < 60 && i > 40 ? S[j === 0 ? 6 : j === 4 ? 1 : 4] : i <= 6 || i >= 60 ? S[j === 0 ? 6 : j === 4 ? 1 : 4] : 0) || p.get(1 + i, h - 5 + j));
    door(p, 11, h - 26, 26, 26, F, { F: ST, leaf: 2, glass: 1 }); box(p, 9, h - 30, 30, 2, (i, j) => (j ? GL[5] : GL[6])); });
  face(front, x, y, z); sideWalls(x, y, z, w, h, { wall: WL, plinth: S }, 0, (p, a) => { box(p, 0, 0, a, 16, (i, j) => (j === 0 ? N[6] : j === 15 ? N[0] : j === 2 || j === 13 ? Br[5] : N[3])); win(p, 8, 22, 18, 16, { F }); win(p, 36, 22, 18, 16, { F }); });
  flatRoof(x, y, z + h, w, D, blend(ST, S, 0.5), dim(WL, 0.96), 5); sill(x + 24, y, z, 34);
  // the canopy: a thin slab with lamps under its edge
  block(x + 3, y + 7, z + 36, 58, 7, 3, (a, b, s) => (s === 't' ? fill(a, b, (i, j) => (j === b - 1 ? W[6] : W[i % 12 === 0 ? 3 : 5])) : fill(a, b, (i, j) => (j === 0 ? W[6] : j === 1 ? W[4] : i % 9 === 4 || i % 9 === 5 ? GL[6] : F[1]))));
  board(x + 10, y - 3, z + h + 3, 44, 20, N, Br, p => basket(p, 12, 4));
  { const gx = x + 8, gz = z + h + 1; slope(fill(48, 13, (i, j) => (i % 12 === 0 || j === 0 || j === 12 ? ST[5] : (i + j) % 13 < 3 ? Gs[6] : Gs[j < 6 ? 3 : 4])), gx, gx + 48, y - 34, gz + 8, y - 24, gz); slope(fill(48, 13, (i, j) => (i % 12 === 0 || j === 0 ? ST[4] : Gs[3])), gx + 48, gx, y - 34, gz + 8, y - 44, gz, NORTH); }   // the rooflight
  aircon(x + 44, y - 46, z + h); aircon(x + 26, y - 46, z + h);
  return { lights: [[x + 50, y + 3, z + 14, 40, 0.4, 1], [x + 24, y + 4, z + 26, 30, 0.45, 1], [x + 32, y, z + h + 18, 26, 0.34, 0]], fx: [] };
}

// ---------------- 도감 연구소: pale stone and glass, instruments behind the panes, the observatory's dome with its telescope out, a dish and a weather mast on the roof
const dish = pic(21, 24, p => { for (let j = 0; j < 17; j++) for (let i = 0; i < 17; i++) { const u = (i - 8) * 0.8 + (j - 8) * 0.6, v = -(i - 8) * 0.6 + (j - 8) * 0.8, d = Math.hypot(u / 5.6, v / 8.4); if (d < 1) p.set(i + 1, j, d > 0.86 ? W[6] : step(ST, 0.9 - (u + 6) * 0.045)); } line(p, 9, 8, 17, 2, I[3]); box(p, 16, 1, 3, 3, () => col('red')[5]); box(p, 9, 15, 3, 9, i => I[i === 0 ? 5 : 2]); }).outline(K[1]).crop();
const mast = pic(17, 34, p => { box(p, 8, 4, 2, 30, i => ST[i ? 2 : 5]); box(p, 2, 6, 13, 1, () => I[3]); for (const i of [1, 14]) box(p, i, 5, 3, 3, (a, b) => (a + b < 2 ? W[6] : col('red')[4])); art(p, 3, 13, ['55555555...', '6666666666.', '55555555...'], Br); box(p, 6, 22, 6, 7, (i, j) => (j % 2 ? W[4] : W[6])); }).outline(K[1]).crop();
export function lab(x, y, z) {
  const J = dim(col('jade'), 0.78), w = 80, h = 50, WL = blend(col('plaster'), W, 0.6), F = blend(J, K, 0.35), INK = col('night');
  const pane = (p, X, Y, a, b, f) => { box(p, X - 2, Y - 2, a + 4, b + 4, (i, j) => (i === 0 || j === 0 ? F[5] : i === a + 3 || j === b + 3 ? F[1] : F[3])); box(p, X, Y, a, b, (i, j) => step(blend(Gs, INK, 0.45), 0.34 + j / b * 0.26)); f(X, Y); for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const d = i + j; if (i % 12 === 11 || j === 10) p.set(X + i, Y + j, F[i % 12 === 11 ? 4 : 5]); else if (d % 26 > 22) p.set(X + i, Y + j, mix(p.get(X + i, Y + j), W[6], 0.42)); } };
  const front = pic(w, h, p => { wall(p, w, h, { wall: WL, plinth: S, eave: 0 }); for (let j = 10; j < h - 5; j += 10) box(p, 1, j, w - 2, 1, () => WL[4]); for (const i of [31, 48]) box(p, i, 0, 1, h - 5, () => WL[3]);
    box(p, 0, 0, w, 6, (i, j) => (j === 0 ? J[6] : j === 5 ? J[1] : J[j < 3 ? 4 : 3]));
    pane(p, 5, 13, 23, 28, (X, Y) => { // a globe on its stand, flasks on a shelf
      for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) { const d = Math.hypot(i, j); if (d < 6.6) p.set(X + 8 + i, Y + 16 + j, nz(i * 5 + 40, j * 5 + 30, 14, 3) > 0.54 ? col('lawn')[d > 5.4 ? 3 : i + j < -2 ? 6 : 5] : SEA[d > 5.4 ? 2 : i + j < -4 ? 6 : 4]); else if (d < 7.6 && i > -3) p.set(X + 8 + i, Y + 16 + j, Br[5]); } box(p, X + 7, Y + 23, 3, 3, i => Br[i ? 3 : 5]); box(p, X + 4, Y + 26, 9, 2, (i, j) => Br[j ? 2 : 6]);
      box(p, X + 13, Y + 19, 10, 1, () => WD[5]); box(p, X + 13, Y + 27, 10, 1, () => WD[4]); for (const [k, C] of [[0, 'pink'], [4, 'sun']]) art(p, X + 14 + k, Y + 14, ['.6.', '.6.', '.4.', '444', '454'], { 6: W[6], 4: col(C)[4], 5: col(C)[6] }); GOODS.book(p, X + 14, Y + 27, 1); });
    pane(p, 52, 13, 23, 28, (X, Y) => { // the survey's screens over a desk with a microscope
      for (const [i0, C, f] of [[1, 'jade', i => 3 + Math.round(Math.sin(i * 0.9) * 2)], [13, 'sky', i => 6 - ((i * 5) % 7 >> 1)]]) { box(p, X + i0, Y + 12, 10, 9, (i, j) => (i === 0 || j === 0 || i === 9 || j === 8 ? K[2] : INK[2])); for (let i = 1; i < 9; i++) { p.set(X + i0 + i, Y + 13 + f(i), col(C)[6]); if (C === 'sky') for (let j = f(i) + 1; j < 8; j++) p.set(X + i0 + i, Y + 12 + j, col(C)[4]); } }
      box(p, X, Y + 25, 23, 3, (i, j) => (j ? S[2] : S[6])); art(p, X + 9, Y + 18, ['..w..', '.ww..', '..ww.', '...ww', 'w..w.', 'wwwww', '.www.'].slice(0, 7), { w: W[5] }); });
    box(p, 32, 8, 16, 11, (i, j) => { const u = i - 7.5, v = j - 5, d = Math.hypot(u, v); return d < 5.4 ? (d > 4.1 ? Br[u + v < 0 ? 6 : 4] : u + v < -3 ? W[6] : col('aqua')[u + v < 1 ? 5 : 4]) : 0; }); for (let i = 0; i < 4; i++) { p.set(44 + i, 17 + i, Br[5]); p.set(45 + i, 17 + i, Br[3]); }   // the lens over the door
    door(p, 33, h - 26, 14, 26, F, { F: J, glass: 1 }); box(p, 35, h - 23, 10, 19, (i, j) => (i === 0 || j === 0 || i === 9 || j === 18 ? F[2] : (i + j) % 15 < 3 ? W[6] : j < 5 ? 0xffc99a52 : 0xffdbb46c)); box(p, 43, h - 14, 1, 5, () => Br[6]); });
  face(front, x, y, z); sideWalls(x, y, z, w, h, { wall: WL, plinth: S }, 0, (p, a) => { box(p, 0, 0, a, 6, (i, j) => J[j === 0 ? 6 : j === 5 ? 1 : 4]); for (const X of [7, 35]) pane(p, X, 13, 22, 26, () => {}); });
  flatRoof(x, y, z + h, w, D, S, dim(WL, 0.97), 5); sill(x + 40, y, z, 20);
  const t = z + h, cx = x + 40, cy = y - 34, a0 = 0.16; tube(masonry(74, 9, S, { zx: 12, zy: 5, k: 0.78 }), cx, cy, 23, 23, t, t + 9); tube(fill(76, 3, (i, j) => J[j === 0 ? 6 : j === 1 ? 4 : 2]), cx, cy, 24.5, 24.5, t + 8, t + 11);
  const DM = blend(ST, W, 0.45); dome(cx, cy, 22, t + 10, (u, v) => { const q = Math.abs(u - a0), n = 0.16 * (1 - v * 0.4); return q < n && v < 0.88 ? (q > n * 0.78 ? Br[u < a0 ? 5 : 3] : INK[v < 0.12 ? 1 : 2]) : step(DM, 0.74 + (Math.abs((u * 7) % 1) < 0.07 ? -0.2 : 0) + v * 0.1); }, 9);
  // the telescope looks out of the slit
  card(pic(21, 19, p => { for (let k = 0; k < 17; k++) { const r = k > 13 ? 3.6 : k > 6 ? 2.7 : 2.1, X = 2 + k, Y = 16 - k * 0.72; for (let v = -4; v <= 4; v++) if (Math.abs(v) <= r) p.set(X + Math.round(v * 0.45), Math.round(Y + v), k === 14 || k === 7 ? Br[v < 0 ? 6 : 3] : k > 15 ? SEA[6] : step(W, 0.8 - (v + 3) * 0.09)); } }).outline(K[1]), cx + 3, cy + 17, t + 20);
  // sun panels on the roof's front corners, the dish, the weather mast
  for (const X of [x + 5, x + 57]) { slope(fill(18, 12, (i, j) => (i === 0 || j === 0 || i === 17 || j === 11 ? ST[6] : i % 6 === 5 || j % 5 === 4 ? col('navy')[5] : (i + j) % 17 < 2 ? col('sky')[6] : col('navy')[j < 5 ? 2 : 3])), X, X + 18, y - 16, t + 9, y - 6, t + 2); }
  card(dish, x + 60, y - 38, t); card(mast, x + 4, y - 42, t);
  return { lights: [[x + 16, y + 3, z + 20, 32, 0.5, 0], [x + 64, y + 3, z + 20, 32, 0.5, 0], [cx + 6, cy + 18, t + 20, 26, 0.35, 0]], fx: [] };
}

// ---------------- 자전거 가게: a brick workshop under a metal roof, its shutter rolled up on a bay where a bicycle hangs in the repair stand; the sign is a bicycle
export function bike(x, y, z) {
  const B = dim(blend(col('terra'), col('brickpv'), 0.45), 0.98), TL = dim(col('teal'), 0.86), RO = blend(col('slate'), ST, 0.45), CR = col('cream'), w = 80, h = 44, rise = 17, bx = 38, bw = 37, bh = 29, d = 20;
  face(pic(w, h, p => { wall(p, w, h, { kind: 'brick', wall: B, plinth: S, eave: 0 }); box(p, 0, 0, w, 6, (i, j) => (j === 0 ? CR[6] : j === 5 ? CR[1] : j === 4 ? CR[3] : CR[5])); door(p, 17, h - 26, 14, 26, TL, { F: CR, glass: 1 }); box(p, 15, h - 34, 18, 4, (i, j) => TL[j === 0 ? 6 : j === 3 ? 1 : 4]);
    box(p, bx - 3, h - bh - 7, bw + 6, bh + 7, (i, j) => (j < 7 ? (j === 0 ? ST[6] : j === 6 ? K[1] : ST[4]) : i === 0 || i === bw + 5 ? K[1] : S[i < 2 || i > bw + 3 ? 6 : 4])); clear(p, bx, h - bh, bw, bh); }), x, y, z);
  sideWalls(x, y, z, w, h, { kind: 'brick', wall: B, plinth: S }, rise, p => { for (const X of [9, 36]) win(p, X, rise + 12, 16, 14, { F: CR }); });
  // the shutter: some of it still hangs
  face(fill(bw, 6, (i, j) => (j === 5 ? K[1] : i === 0 || i === bw - 1 ? ST[2] : j % 2 ? ST[3] : ST[5])), x + bx, y - 1, z + bh - 6);
  room(x + bx, y - 0.5, z, bw, bh, d, (i, j) => (j > d - 3 && (i + j) % 8 < 4 ? col('sun')[4] : i % 18 === 0 ? S[2] : step(S, 0.6 + (nz(i, j * 2, 9, 4) - 0.5) * 0.16 - (Math.hypot(i - 24, (j - 11) * 1.8) < 4 ? 0.2 : 0))), (p, a, b) => { box(p, 0, 0, a, b, (i, j) => (j > b - 4 ? S[2] : (i % 4 === 2 && j % 4 === 2) ? CR[2] : step(CR, 0.72))); // tools in a row on the board
    for (const [i, C, l] of [[3, 'red', 6], [7, 'steel', 8], [10, 'sky', 6], [13, 'steel', 7]]) { box(p, i, b - 20, 1, l, () => col(C)[4]); box(p, i - 1, b - 20, 3, 2, () => ST[2]); } wheel(p, 23, b - 14, 6); wheel(p, 32, b - 12, 4); }, (i, j) => (j > bh - 4 ? S[2] : step(CR, 0.56)));
  // the bicycle in its stand, a red tool chest beside it
  const X = x + bx, st = pic(12, 25, p => { box(p, 5, 0, 2, 23, i => I[i ? 2 : 5]); box(p, 1, 22, 10, 3, (i, j) => (j === 0 && (i < 3 || i > 6) ? 0 : I[j === 2 ? 1 : 4])); }); card(st, X + 9, y - 9, z + 0.4); card(pic(32, 21, p => bicycle(p, 1, 21, col('red'))).crop(), X + 1, y - 7.5, z + 2.4);
  block(X + bw - 11, y - 9, z, 10, 7, 11, (a, b, s) => (s === 't' ? fill(a, b, (i, j) => (i > 2 && i < 7 && j === 3 ? ST[6] : col('orange')[5])) : fill(a, b, (i, j) => (j === b - 1 ? K[1] : i === 0 || j === 0 ? col('orange')[6] : j % 4 === 3 ? col('orange')[1] : j % 4 === 1 && i > 3 && i < 7 ? ST[6] : col('orange')[3])))); tube(fill(12, 6, i => (i < 5 ? ST[6] : ST[3])), X + bw - 6, y - 12, 1.6, 1.6, z + 11, z + 16, 6);
  // tyres piled by the door
  card(pic(13, 21, p => { for (let k = 0; k < 4; k++) { const Y = p.h - 6 - k * 4; for (let j = 0; j < 6; j++) for (let i = 0; i < 13; i++) { const u = (i - 6) / 6.5, v = (j - 2.5) / 3; if (u * u + v * v < 1) p.set(i, Y + j, u * u + v * v < 0.2 && k === 3 ? K[0] : I[j < 2 ? 4 : i > 8 ? 1 : 2]); } } }).outline(K[0]).crop(), x + 1, y + 1.5, z);
  // the roof: ribbed metal with panes of glass, its sign
  const m = y - D / 2, o = 3, k = rise / (D / 2), H = Math.round(Math.hypot(D / 2 + o, rise + o * k)), t = z + h, a = x, b = x + w + 3; slope(sheets(b - a, H, RO, [6, 7]), a, b, m, t + rise + 1, y + o, t - o * k + 1); slope(sheets(b - a, H, RO), b, a, m, t + rise + 1, y - D - o, t - o * k + 1, NORTH); face(fill(b - a, 3, (i, j) => (j ? ST[2] : ST[6])), a, y + o, t - o * k - 2); block(a, m + 2, t + rise - 1, b - a, 4, 3, stuff(RO, 0.8));
  board(x + 5, y + 3, t + 5, 38, 25, dim(CR, 1.3), TL, p => { box(p, 2, 2, 34, 21, (i, j) => CR[j < 1 ? 5 : 6]); bicycle(p, 4, 22, TL); });
  block(x + 66, y - 42, t + 6, 8, 8, 15, (p, q, s) => (s === 't' ? stuff(K, 0.3)(p, q, s) : fill(p, q, (i, j) => (j < 2 ? ST[6] : i === 0 ? ST[5] : i > 5 ? ST[2] : ST[4])))); sill(x + 24, y, z, 20);
  return { lights: [[X + bw / 2, y - 2, z + 14, 44, 0.5, 1], [x + 24, y + 4, z + 26, 22, 0.35, 1]], fx: [] };
}
