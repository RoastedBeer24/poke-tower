// The insides of buildings. A room keeps the cells the game already knows: every counter, machine and person is written into the game by its cell (ui/screens/TownLobby.tsx, game/quickSpots.ts,
// game/townLife.ts, the tests), so the plan a room is built from is its old one, cell for cell, and the build fails if a cell that could be walked on no longer can (or the other way round). Everything
// in it is drawn anew for that room: its walls (they rise to the north and on both sides, never to the south: nothing stands between the camera and the floor), its floor, what stands on the cells
// that are shut, what hangs on the walls, where its light comes from.
import { blend, clamp, col, land, mix, nz, Pic, rand, step } from './land.mjs'; import { Sketch, TER } from './design.mjs'; import { box, line } from './kit.mjs'; import { cyl } from '../legendplaces/lib.mjs'; import { bicycle as bikeDraw } from './fronts.mjs'; import * as B from './hd/body.mjs';
export const INK = mix(col('coal')[0], col('navy')[0], 0.4);
const HD2 = !!process.env.HD;   // the HD look has its own light: no drawn outlines there, and every piece is a body (hd/body.mjs)
/** a picture with a dark line round it (the line lies outside w x h) */
export const pic = (w, h, f, o = INK) => { const p = new Pic(w, h); f(p); if (!o) return p; const q = new Pic(w + 2, h + 2); q.put(p, 1, 1); return HD2 ? q : q.outline(o); };
const tone = (R, v) => step(R, clamp(v, 0, 0.999));

/** rows: '#' wall, 'P' a wall's spur into the room, '.' floor, '_' floor shut in behind a counter (the game still counts it as floor), any other character = a floor cell something stands on. exits: the door cells (the south row), each [x, y]; more(s) = other ways (stairs: s.way) before the plan is closed. */
export const room = (rows, exits, to, id, wallH = 2, more = null) => { const H = rows.length, W = rows[0].length, s = new Sketch(W, H, '#', { open: '.', wall: '#', keep: '_', deep: 1 });
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#' || c === 'P') { if (y < H - 1 || c === 'P') s.z.set(x, y, wallH); } else if (c === '_') s.set(x, y, '_'); else { s.set(x, y, '.'); if (c !== '.') s.block(x, y); } }));
  for (const [x, y] of exits) s.way(x, y, to, id); if (exits.length) s.spawn = { x: exits[0][0], y: exits[0][1] - 1 }; more?.(s);   // more: other ways out (stairs) and, with no door, where one arrives
  s.finish(); s.walk = s.walk.map((r, y) => [...r].map((c, x) => (rows[y][x] === '_' ? '1' : c)).join(''));   // '_' = floor shut in behind a counter: the game's cell stays what it was
  rows.forEach((r, y) => [...r].forEach((c, x) => { if ((c === '.' || c === '_') !== (s.walk[y][x] === '1')) throw new Error(`the room's cell ${x},${y} is no longer what the game knows ('${c}')`); }));
  // beyond the plan: a wall one cell thick on each side that has none of its own and behind, a sill along the south at the floor's height
  const full = x => rows.every((r, y) => r[x] === '#'), west = !full(0), east = !full(W - 1), sill = [...rows[H - 1]].filter(c => c !== '#').length > exits.length;
  const z0 = s.z.at.bind(s.z), h0 = s.heights, ring = (x, y) => ((((x === -1 && west) || (x === W && east)) && y >= -1 && y < (sill ? H : H - 1)) || (y === -1 && x >= (west ? -1 : 0) && x <= (east ? W : W - 1)) ? wallH : 0);
  s.z.at = (x, y) => (s.z.in(x, y) ? z0(x, y) : ring(x, y)); s.heights = (x, y) => (s.z.in(x, y) ? h0(x, y) : [ring(x, y) * TER, ring(x, y) * TER]);
  s.beyond = (a, b) => (ring(a, b) || (b === H && sill && a >= -1 && a <= W) || (b === H - 1 && !sill && ((a === -1 && west) || (a === W && east))) ? '#' : 'X'); s.rows0 = rows; s.exits = exits; s.wallH = wallH; return s; };
/** where a plan's character stands: [[x, y], …] */
export const cellsOf = (s, c) => s.rows0.flatMap((r, y) => [...r].map((q, x) => (q === c ? [x, y] : null)).filter(Boolean));
/** runs of a character along a row: [[x, y, n], …] */
export const runsOf = (s, c) => { const out = []; s.rows0.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === c) { let n = 1; while (r[x + n] === c) n++; out.push([x, y, n]); x += n - 1; } }); return out; };

// ---------------- floors: f(x, y) in the picture's own pixels (cells are 16 wide and the margins whole cells, so 16 px patterns sit on the cells)
/** square tiles of two tones, a joint between them */
export const tiles = (A, B = A, { n = 16, joint = null, k = 0.62, gloss = 0.05 } = {}) => (x, y) => { const i = x % n, j = y % n, q = (Math.floor(x / n) + Math.floor(y / n)) & 1, R = q ? B : A; if (i === 0 || j === 0) return joint ?? R[2];
  return tone(R, k + (i === 1 || j === 1 ? 0.1 : i === n - 1 || j === n - 1 ? -0.06 : 0) + (nz(x, y, 22, 7) - 0.5) * gloss * 2 + ((i + j) % 9 === 0 && i > 3 && j > 3 ? gloss : 0)); };
/** boards running east and west, their butts staggered */
export const boards = (R, { bw = 8, len = 52, k = 0.58 } = {}) => (x, y) => { const b = Math.floor(y / bw), j = y % bw, o = Math.floor(rand(b, 3, 5) * len), i = (x + o) % len, t = rand(b, Math.floor((x + o) / len), 9);
  if (j === 0) return R[1]; if (i === 0) return R[1]; return tone(R, k + (t - 0.5) * 0.16 + (j === 1 ? 0.07 : 0) + (nz(x * 0.6, y * 3, 8, 3 + b) - 0.5) * 0.1 - ((i === 2 || i === len - 2) && (j === 3 || j === bw - 3) ? 0.2 : 0)); };
/** a woven carpet */
export const carpet = (R, k = 0.5) => (x, y) => tone(R, k + (((x + y) & 1) ? 0.03 : -0.03) + (nz(x, y, 30, 4) - 0.5) * 0.08);
/** stone flags of uneven sizes */
export const flags = (R, { k = 0.56 } = {}) => (x, y) => { const row = Math.floor(y / 12), o = Math.floor(rand(row, 1, 3) * 24), w = 24, i = (x + o) % w, j = y % 12, t = rand(row, Math.floor((x + o) / w), 7); if (i === 0 || j === 0) return R[1];
  return tone(R, k + (t - 0.5) * 0.2 + (i === 1 || j === 1 ? 0.08 : 0) + (nz(x, y, 9, 5) - 0.5) * 0.12); };
/** paint a patch of the floor: f(i, j, w, h) in its own pixels (0 = leave the floor) */
export const paint = (S, cx, cy, cw, ch, f, dx = 0, dy = 0) => { const X = Math.round(S.px(cx) + dx), Y = Math.round(S.py(cy) + dy), w = Math.round(cw * 16), h = Math.round(ch * 16); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = f(i, j, w, h, S.ground.d[(Y + j) * S.W + X + i]); if (c) S.ground.d[(Y + j) * S.W + X + i] = c; } };
/** a rug: a border, a field, a figure in the middle */
export const rug = (R, B = R, { edge = 2, fig = null } = {}) => (i, j, w, h) => { const e = Math.min(i, j, w - 1 - i, h - 1 - j); if (e === 0) return B[1]; if (e <= edge) return B[e === 1 ? 5 : 4]; if (e === edge + 1) return B[2];
  if (fig) { const c = fig(i - w / 2, j - h / 2, w, h); if (c) return c; } return tone(R, 0.5 + (((i + j) & 1) ? 0.03 : -0.03) + (nz(i, j, 26, 3) - 0.5) * 0.06); };
/** the day falling in at a window or a door: painted on the floor in the plain look; in the HD look a light of its own that goes out with the sun (hd.ts: a lamp's last number 2) */
export const daylight = (S, cx, cy, rx, ry, c, k) => { if (HD2) S.lights.push([S.px(cx), S.py(cy), 20, Math.round(rx * 1.25), Math.round(k * 2.2 * 100) / 100, 2]); else glow(S, cx, cy, rx, ry, c, k); };
/** what one sees through a window from inside, in the HD look: the sky's own light, dark by night (hd.ts, alpha 254) */
export const outdoors = (c, what = 254) => (HD2 && c ? B.glow(c, what) : c);
/** what is seen through a pane by the season (hd.ts): 252 = leaves, in the season's colour; 253 = where snow lies in the winter (else as painted, green = leaves) */
export const PANE = { leaf: 252, snow: 253 }, drift = (i, up, k = 1) => up < 1 + k * (1 + nz(i * 3, 5, 9, 21) * 3.4);
/** light lying on the floor (from a window, a door): an uneven patch that fades at its edge */
export const glow = (S, cx, cy, rx, ry, c, k = 0.3) => { const X = Math.round(S.px(cx)), Y = Math.round(S.py(cy)); for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) { const d = Math.hypot(x / rx, y / ry); if (d < 1) { const i = (Y + y) * S.W + X + x; S.ground.d[i] = mix(S.ground.d[i], c, (1 - d) ** 1.4 * k); } } };

// ---------------- walls: f(u, v) for the faces: u runs along the wall, v down from its top (0 … 56)
/** a papered wall over a wainscot: paper(u, v) gives the paper's colour */
export const wallFace = ({ paper, dado = col('wood'), trim = dado, top = 3, split = 36, h = 56 }) => (u, v) => { u = Math.round(u); v = Math.round(v);
  if (v < top) return trim[v === 0 ? 6 : v === top - 1 ? 2 : 4]; if (v < split) return v === top ? mix(paper(u, v), INK, 0.3) : paper(u, v); if (v < split + 3) return trim[v === split ? 6 : v === split + 2 ? 1 : 4];
  if (v >= h - 4) return dado[v === h - 4 ? 5 : v >= h - 1 ? 0 : 2]; return u % 12 === 0 ? dado[1] : tone(dado, 0.5 + (u % 12 === 1 ? 0.1 : 0) - (v - split) * 0.004 + (nz(u * 2, v * 0.5, 8, 5) - 0.5) * 0.08); };
export const stripes = (A, B, w = 8) => (u, v) => (Math.floor(u / w) & 1 ? A : B)[4 + (v < 8 ? 0 : 1) - (nz(u, v, 20, 3) > 0.7 ? 1 : 0)];
export const plain = (R, k = 0.7) => (u, v) => tone(R, k - v * 0.002 + (nz(u, v, 26, 4) - 0.5) * 0.05);
export const dots = (R, D, n = 12) => (u, v) => ((u % n === 3 && v % n === 5) || (u % n === 9 && v % n === 11) ? D[5] : tone(R, 0.7 - v * 0.002));
export const bricks = (R, k = 0.56) => (u, v) => { const r = Math.floor(v / 6), i = (u + (r & 1) * 7) % 14, j = v % 6; return i === 0 || j === 0 ? R[1] : tone(R, k + (rand(r, Math.floor((u + (r & 1) * 7) / 14), 5) - 0.5) * 0.22 + (j === 1 ? 0.07 : 0)); };
export const planksV = (R, w = 10, k = 0.58) => (u, v) => (u % w === 0 ? R[1] : tone(R, k + (rand(Math.floor(u / w), 2, 8) - 0.5) * 0.16 + (u % w === 1 ? 0.08 : 0) + (nz(u * 3, v * 0.5, 8, 2) - 0.5) * 0.08));
export const VOID = col('coal')[0];
/** How far (px) a point of the drawing's ground is from the room's floor (s = the room's sketch, ML / MT = the drawing's margins in cells). */
export const floorDist = (s, [ML, MT]) => { const H = s.rows0.length, W = s.rows0[0].length, fl = (a, b) => a >= 0 && b >= 0 && a < W && b < H && s.rows0[b][a] !== '#' && s.rows0[b][a] !== 'P';
  return (x, y) => { const a = Math.floor(x / 16) - ML, b = Math.floor(y / 16) - MT; let m = 99; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (fl(a + i, b + j)) { const X = (a + i + ML) * 16, Y = (b + j + MT) * 16; m = Math.min(m, Math.hypot(Math.max(X - x, 0, x - X - 15), Math.max(Y - y, 0, y - Y - 15))); } return m; }; };
/** The top of a cut wall: a cap of its plaster along the room (a light lip, a seam where it ends), and behind it the dark outside, deeper step by step: a wall has a thickness, the rest is
 *  not a slab. near = floorDist; without it the whole top is one tone. */
export const wallTop = (R, near = null) => (x, y, d) => { if (!near) return tone(R, d < 1.5 ? 0.42 : 0.2); const f = near(x, y);
  if (f < 2) return tone(R, 0.54); if (f < 7) return tone(R, 0.38 + (nz(x, y, 12, 3) - 0.5) * 0.06); if (f < 8) return tone(R, 0.15);
  return mix(tone(R, 0.13), VOID, Math.min(1, Math.ceil((f - 8) / 4) / 3)); };

// ---------------- what stands on the floor (all seen from the south, a top to each; widths in cells where it says n)
const cab = (w, h, t, R, T, f, d = t < 6 ? 10 : 15, hh = 0) => B.boxed(pic(w, h, p => { box(p, 0, 0, w, t, (i, j) => tone(T, 0.86 - j * (0.16 / t) - (i > w - 3 ? 0.06 : 0) + (nz(i * 3, j * 4, 9, 3) - 0.5) * 0.05)); box(p, 0, t, w, 1, () => T[2]);
  box(p, 0, t + 1, w, h - t - 1, (i, j) => tone(R, 0.6 - (j / (h - t)) * 0.18 - (i > w - 3 ? 0.1 : i < 1 ? -0.08 : 0))); box(p, 0, h - 2, w, 2, (i, j) => R[j ? 0 : 1]); f?.(p, t + 1, h - t - 3); }), t, d, { h: hh });
/** a counter n cells long: a top to lean on, a panelled front, a strip of metal under the top */
export const counter = (n, R, T = R, trim = null) => cab(n * 16 - 2, 21, 8, R, T, (p, y0, hh) => { for (let i = 0; i < p.w; i++) { if (trim) p.set(i, y0, trim[i % 7 === 3 ? 6 : 4]); if (i % 16 === 15 || i === 0) for (let j = 1; j < hh; j++) p.set(i, y0 + j, R[1]); else if (i % 16 === 1) for (let j = 2; j < hh; j++) p.set(i, y0 + j, R[5]); } }, 11, 10);
/** a barrel (props.mjs) as a body */
export const cask = (p, R) => B.own(p, m => B.cask(m, 0, -7, R, col('iron')));
/** a till / something set on a counter h high: x, y = its foot in the drawing as before; in the HD look it stands on the top */
export const onTop = (S, p, X, Y, h = 10, o = {}) => (HD2 ? S.put(p, X, Y + 5, { shade: 0, z: h, auto: false, ...o }) : S.put(p, X, Y, { shade: 0, thin: 1, auto: false, ...o }));
export const tillBody = p => B.own(p, m => { const S = col('stone'), G = col('glow'); m.box(-5, 1, 0, 10, 8, 3, B.mat(S, 0.6)); m.box(-4, -2, 3, 8, 3, 6, (a, b, s) => (s === 's' ? B.fill(a, b, (i, j) => (i === 0 || j === 0 || i === a - 1 || j === b - 1 ? S[4] : B.glow(G[5]))) : B.mat(S, 0.6)(a, b, s))); }, 0);
/** a flap across a gap in a counter: only its edge shows */
export const flap = (R, T = R, w = 16) => B.own(pic(w, 8, p => { box(p, 0, 0, w, 3, (i, j) => T[5 - j]); box(p, 0, 3, w, 5, (i, j) => (j === 4 ? R[0] : i % 5 === 2 ? R[2] : R[3])); }), m => m.box(-w / 2 - 1, -2, 11, w + 2, 11, 2, B.mat(T, 0.8)));
const GOODS = ['red', 'sun', 'sky', 'lawn', 'pink', 'orange', 'violet', 'white', 'teal', 'gold'];
/** a row of small goods standing on a board: boxes, bottles, jars, tins */
const goodsRow = (p, x, y, w, h, seed, names = GOODS) => { for (let i = 0; i < w;) { const k = Math.floor(rand(seed, i, 3) * 4), gw = 2 + Math.floor(rand(seed, i, 5) * 2), gh = Math.min(h, 3 + Math.floor(rand(seed, i, 7) * (h - 2))), C = col(names[Math.floor(rand(seed, i, 11) * names.length)]); if (i + gw > w) break;
  for (let a = 0; a < gw; a++) for (let b = 0; b < gh; b++) p.set(x + i + a, y + h - 1 - b, k === 1 && b === gh - 1 ? (a === 0 ? 0 : col('white')[6]) : b === gh - 1 ? C[6] : a === gw - 1 ? C[3] : k === 2 && b === 1 ? col('white')[6] : C[5]); i += gw + (rand(seed, i, 13) < 0.3 ? 1 : 0); } };
/** shop shelves n cells long: three boards of goods */
export const shelf = (n, R, seed = 1, names = GOODS, rows = 3) => { const hh = 7 + rows * 9; return cab(n * 16 - 2, hh, 4, R, R, p => { for (let r = 0; r < rows; r++) { const y = 6 + r * 9; box(p, 1, y, p.w - 2, 8, (i, j) => (j === 7 ? R[5] : mix(R[0], INK, 0.3 + j * 0.02))); goodsRow(p, 2, y, p.w - 4, 7, seed * 7 + r, names); } }); };
/** books on shelves */
export const books = (n, R, seed = 1, rows = 3) => { const hh = 7 + rows * 9; return cab(n * 16 - 2, hh, 4, R, R, p => { for (let r = 0; r < rows; r++) { const y = 6 + r * 9; box(p, 1, y, p.w - 2, 8, (i, j) => (j === 7 ? R[5] : mix(R[0], INK, 0.4)));
  for (let i = 0; i < p.w - 4;) { const bw = 1 + Math.floor(rand(seed + r, i, 3) * 2), bh = 5 + Math.floor(rand(seed + r, i, 5) * 3), C = col(GOODS[Math.floor(rand(seed + r, i, 9) * GOODS.length)]), gap = rand(seed + r, i, 15) < 0.12; if (!gap) for (let a = 0; a < bw; a++) for (let b = 0; b < bh; b++) p.set(2 + i + a, y + 6 - b, b === bh - 2 ? col('cream')[6] : C[a ? 3 : 5]); i += bw + (gap ? 2 : 0); } } }); };
/** a low stand n cells long with goods laid out on its top */
export const stand = (n, R, T = R, seed = 1, names = GOODS) => cab(n * 16 - 2, 22, 9, R, T, p => { goodsRow(p, 2, 0, p.w - 4, 7, seed, names); for (let i = 7; i < p.w; i += 8) for (let j = 12; j < 19; j++) p.set(i, j, R[2]); });
/** a table n cells long on legs */
export const table = (n, R, T = R, cloth = null) => B.own(pic(n * 16 - 2, 18, p => { const w = p.w; box(p, 0, 0, w, 9, (i, j) => (cloth ? tone(cloth, 0.8 - j * 0.02 - ((i + j) % 6 === 0 ? 0.1 : 0)) : tone(T, 0.84 - j * 0.03 + (nz(i * 2, j * 6, 9, 4) - 0.5) * 0.08))); box(p, 0, 9, w, 2, (i, j) => (cloth ?? T)[j ? 2 : 3]);
  for (const x of [1, w - 4]) box(p, x, 11, 3, 7, (i, j) => R[i === 0 ? 4 : i === 2 ? 1 : 3]); box(p, 4, 11, w - 8, 1, () => R[1]); }), m => { const w = n * 16 - 2, C = cloth ? B.cloth(cloth, 0.78) : B.mat(T, 0.78); B.legs(m, w - 2, 13, 11, B.mat(R, 0.5)); if (!cloth) m.box(-w / 2 + 2, -2, 8, w - 4, 10, 3, B.mat(R, 0.5)); m.box(-w / 2, 0, cloth ? 7 : 11, w, 14, cloth ? 6 : 2, C); });
/** a round stool, a chair seen from behind or from the front */
export const stool = (R, S = R) => B.own(pic(10, 11, p => { box(p, 1, 0, 8, 5, (i, j) => (((i === 0 || i === 7) && (j === 0 || j === 4)) ? 0 : S[j < 2 ? 6 : j === 4 ? 3 : 5])); for (const x of [2, 7]) box(p, x, 5, 1, 6, () => R[2]); box(p, 3, 8, 4, 1, () => R[2]); }), m => { B.drum(m, 0, -4, 0, 1, 3.4, B.mat(R, 0.5), R, 8); B.drum(m, 0, -4, 1, 7, 1.1, B.mat(R, 0.6), null, 6); B.drum(m, 0, -4, 7, 10, 4.6, B.cloth(S, 0.62), S, 10); });
export const chair = (R, S = R, back = 1) => B.own(pic(12, 19, p => { if (back) { box(p, 1, 0, 10, 9, (i, j) => (j === 0 ? R[6] : i === 0 || i === 9 ? R[4] : j % 3 === 1 ? R[2] : R[3])); box(p, 1, 9, 10, 5, (i, j) => S[j < 2 ? 5 : 3]); } else { box(p, 1, 2, 10, 4, (i, j) => R[j ? 3 : 5]); box(p, 1, 6, 10, 7, (i, j) => S[j < 4 ? 6 - (j >> 1) : 3]); }
  for (const x of [1, 10]) box(p, x, back ? 14 : 13, 1, 5, () => R[1]); }), m => { B.legs(m, 11, 11, 7, B.mat(R, 0.5), 1.6); m.box(-5.5, 0, 7, 11, 11, 2.4, B.cloth(S, 0.66)); if (back) m.box(-5.5, 0.6, 9, 11, 1.8, 9, B.mat(R, 0.66)); else m.box(-5.5, -9.6, 9, 11, 1.8, 10, B.mat(R, 0.66)); });
/** a sofa n cells long, its back to the wall */
export const sofa = (n, R, pillow = null) => B.own(pic(n * 16 - 2, 22, p => { const w = p.w; box(p, 0, 0, w, 9, (i, j) => tone(R, 0.8 - j * 0.035 - (i % 16 === 15 ? 0.12 : 0))); box(p, 3, 9, w - 6, 7, (i, j) => (((i + 3) % ((w - 6) / n | 0) === 0 && i) ? R[2] : tone(R, 0.74 - j * 0.03))); box(p, 3, 16, w - 6, 4, (i, j) => R[j === 0 ? 2 : 3]);
  for (const x of [0, w - 3]) box(p, x, 6, 3, 14, (i, j) => R[j < 2 ? 6 : i === 2 && x === 0 ? 2 : 4]); box(p, 1, 20, w - 2, 2, (i, j) => (i < 3 || i > w - 6 ? R[1] : 0)); if (pillow) for (let c = 0; c < n; c++) box(p, 5 + c * 16, 6, 6, 5, (i, j) => pillow[(i === 0 || i === 5) && (j === 0 || j === 4) ? 3 : j === 0 ? 6 : 5]); }), m => { const w = n * 16 - 2, h = w / 2, C = B.cloth(R, 0.64), D = B.cloth(R, 0.54); m.box(-h, 0, 1.5, w, 14, 4, D); for (let c = 0; c < n; c++) m.box(-h + 3 + c * (w - 6) / n + 0.3, 0.6, 5.5, (w - 6) / n - 0.6, 10.6, 3.4, C); m.box(-h, -10, 5.5, w, 5, 11, C); for (const x of [-h, h - 3.4]) m.box(x, 1, 1.5, 3.4, 15, 9.5, C); B.legs(m, w, 15, 1.5, B.mat(col('timber'), 0.4)); if (pillow) for (let c = 0; c < n; c++) m.box(-h + 6 + c * 16, -8, 9, 7, 2.4, 6.5, B.cloth(pillow, 0.76)); });
/** a seat turned side on (its back to the east or the west): one cell of a row of seats along a side wall */
export const seat = (R, left = 1, W = col('timber')) => B.own(pic(14, 19, p => { const bx = left ? 0 : 10, sx = left ? 4 : 0; box(p, bx, 0, 4, 15, (i, j) => (j === 0 ? R[6] : j < 3 ? R[5] : i === (left ? 3 : 0) ? R[1] : R[3])); box(p, sx, 6, 10, 5, (i, j) => (j === 0 ? R[6] : i === (left ? 9 : 0) ? R[4] : R[5])); box(p, sx, 11, 10, 4, (i, j) => (j === 0 ? R[1] : R[j === 3 ? 1 : 2]));
  box(p, 0, 15, 14, 4, (i, j) => (i < 2 || i > 11 ? W[j === 3 ? 0 : 2] : j === 0 ? W[1] : 0)); }), m => { const C = B.cloth(R, 0.64), D = B.cloth(R, 0.52), k = left ? 1 : -1; B.legs(m, 14, 15, 3, B.mat(W, 0.44)); m.box(-7, 0, 3, 14, 15.5, 4, D); m.box(left ? -3 : -7, 0, 7, 10, 15.5, 2.6, C); m.box(left ? -7 : 3, 0, 7, 4, 15.5, 11, C); void k; });
/** a counter's cell where it runs north and south: mostly its top */
export const counterV = (R, T = R, trim = null, on = null) => cab(14, 23, 14, R, T, (p, y0) => { if (trim) for (let i = 0; i < p.w; i++) p.set(i, y0, trim[i % 7 === 3 ? 6 : 4]); on?.(p); }, 16, 10);
/** a bicycle seen side on (two cells) */
export const bike = (R, lift = 0) => B.slab(pic(32, 21 + lift, p => { bikeDraw(p, 0, 20, R); }), 3);
/** a plant in a pot (it sways a little: mv 3) */
export const plant = (leaf = 'leaf', P = col('terra'), seed = 1, h = 26, w = 14) => { const L = col(leaf), p = pic(w, h, q => { const cx = w / 2, ph = 8; box(q, cx - 4, h - ph, 8, ph, (i, j) => { const s = j > ph - 3 ? 1 : 0; return i < s || i > 7 - s ? 0 : j < 2 ? P[j ? 3 : 6] : P[i < 3 ? 5 : i > 5 ? 2 : 4]; });
  const n = 7; for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + ((k + 0.5) / n - 0.5) * 2.5, len = (h - ph - 2) * (0.62 + rand(seed, k, 3) * 0.38), bend = (rand(seed, k, 5) - 0.5) * 0.5; for (let t = 0; t <= len; t += 0.5) { const u = t / len, x = cx + Math.cos(a + bend * u) * t * 0.78, y = h - ph - 1 + Math.sin(a) * t, wd = Math.max(0.5, Math.sin(Math.PI * Math.min(1, u * 1.15)) * 2.3);
    for (let e = -wd; e <= wd; e++) q.set(x + e, y, L[clamp(Math.round(3.4 + (e / wd) * 1.2 + (k % 2) - u * 0.6), 1, 6)]); } } }); p.mv = 3; return B.own(p, m => { B.drum(m, 0, -5, 0, 7, 3.4, B.mat(P, 0.62), col('earth'), 10, 4.8); const k = (h - 7) / 19, r = w / 14 * 3.6; B.leaves(m, [[0, -5, 7 + 7 * k, r * 1.25, 6 * k], [-3.4, -4, 7 + 6 * k, r, 4.4 * k], [3.4, -4.6, 7 + 7.4 * k, r, 4.6 * k], [0.6, -7, 7 + 13 * k, r * 0.9, 5 * k], [-1.6, -2.4, 7 + 11 * k, r * 0.8, 4.2 * k]], L, seed); }); };
/** a small tree in a square tub two cells wide (mv 3) */
export const tubTree = (leaf = 'leaf', T = col('stone'), seed = 1) => { const L = col(leaf), B = col('bark'), p = pic(30, 46, q => { box(q, 3, 32, 24, 14, (i, j) => (j < 3 ? T[6 - j] : j === 3 ? T[2] : tone(T, 0.56 - (j - 4) * 0.02 - (i > 20 ? 0.12 : 0)))); box(q, 5, 33, 20, 2, () => col('earth')[2]); box(q, 13, 20, 4, 13, (i) => B[i === 0 ? 5 : i === 3 ? 1 : 3]);
  for (const [cx, cy, rx, ry] of [[15, 9, 10, 8], [8, 15, 7, 6], [22, 15, 7, 6], [15, 17, 9, 6]]) for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) { const d = (x / rx) ** 2 + (y / ry) ** 2; if (d < 1) q.set(cx + x, cy + y, L[clamp(Math.round(3.6 - y / ry * 1.6 - x / rx * 0.8 + (nz((cx + x) * 3 + seed * 20, (cy + y) * 3, 7, 5) - 0.5) * 2.2), 1, 6)]); } }); p.mv = 3; return B.own(p, m => { m.box(-12, 0, 0, 24, 14, 11, B.mat(T, 0.6)); m.box(-10, -2, 11, 20, 10, 0.4, B.mat(col('earth'), 0.4)); B.drum(m, 0, -7, 11, 26, 2, B.mat(col('bark'), 0.55), null, 7, 1.4); B.leaves(m, [[0, -7, 36, 9, 9], [-7, -6, 29, 6.6, 6], [7, -6.4, 29.6, 6.6, 6], [0, -3, 28, 7.4, 6], [2, -9, 42, 5.6, 5]], L, seed); }, 1); };
/** a cabinet / chest of drawers / wardrobe: one cell */
export const drawers = (R, rows = 3, h = 26, K = col('brass')) => cab(14, h, 4, R, R, (p, y0, hh) => { const rh = Math.floor(hh / rows); for (let r = 0; r < rows; r++) { box(p, 1, y0 + r * rh, 12, 1, () => R[1]); box(p, 1, y0 + r * rh + 1, 12, 1, () => R[5]); box(p, 5, y0 + r * rh + (rh >> 1), 4, 1, () => K[5]); } });
/** a bed: its head to the north (two cells long) or to the west (two cells wide) */
export const bed = (R, B2 = col('white'), Q = col('sky')) => B.own(pic(14, 34, p => { box(p, 0, 0, 14, 5, (i, j) => R[j === 0 ? 6 : j === 4 ? 2 : 4]); box(p, 1, 5, 12, 7, (i, j) => B2[(i < 1 || i > 10) && (j < 1 || j > 5) ? 4 : j === 6 ? 4 : 6]); box(p, 0, 12, 14, 17, (i, j) => (j === 0 ? Q[6] : tone(Q, 0.66 - j * 0.012 - ((i + j) % 7 === 0 ? 0.08 : 0))));
  box(p, 0, 29, 14, 5, (i, j) => R[j === 0 ? 5 : j > 3 ? 1 : 3]); }), m => { const w = 14; m.box(-7, 0, 0, w, 32, 6, B.mat(R, 0.56)); m.box(-6.4, -1, 6, w - 1.2, 30, 2.4, B.cloth(B2, 0.86)); m.box(-7.2, -0.6, 5, w + 0.4, 20, 4.4, B.cloth(Q, 0.64)); m.box(-5, -23, 8.4, 10, 6.4, 2.4, B.cloth(B2, 0.94)); m.box(-7, -30.5, 0, w, 2, 16, B.mat(R, 0.66)); m.box(-7, 1, 0, w, 1.6, 9, B.mat(R, 0.62)); });
/** a screen on a wall or on a stand: w x h, what it shows = f(i, j) */
export const screen = (w, h, f, R = col('iron')) => B.own(pic(w, h, p => { box(p, 0, 0, w, h, (i, j) => (i === 0 || j === 0 ? R[5] : i === w - 1 || j === h - 1 ? R[1] : i === 1 || j === 1 || i === w - 2 || j === h - 2 ? R[3] : f(i - 2, j - 2, w - 4, h - 4))); }), m => m.box(-w / 2, 1, 0, w, 3, h, (a, b, q) => (q === 's' ? B.fill(a, b, (i, j) => (i < 2 || j < 2 || i > w - 3 || j > h - 3 ? R[i === 0 || j === 0 ? 5 : 3] : B.glow(f(i - 2, j - 2, w - 4, h - 4)))) : B.mat(R, 0.5)(a, b, q))), 0);
/** a machine one cell wide with a screen and a board of buttons: an arcade cabinet, a terminal */
export const cabinet = (R, f, { h = 30, top = null, side = null } = {}) => { const q = cab(14, h, 4, R, top ?? R, p => { box(p, 2, 6, 10, 9, (i, j) => (i === 0 || j === 0 || i === 9 || j === 8 ? col('coal')[1] : f(i - 1, j - 1, 8, 7))); box(p, 1, 16, 12, 4, (i, j) => (j === 0 ? R[6] : j === 3 ? R[2] : R[5]));
  for (const [x, c] of [[3, 'red'], [6, 'sun'], [9, 'sky']]) p.set(x, 17, col(c)[5]); p.set(4, 18, col('white')[6]); box(p, 3, 22, 8, h - 26, (i, j) => (i === 0 || j === 0 ? R[2] : (side ?? R)[4])); }); return B.upright(q, { head: [4, 2], face: [6, 9], deck: [16, 4], base: [20, h - 20] }, R, 1); };
/** a pot or vase on a stand, a statue's plinth: a round pedestal with something on it */
export const pedestal = (R, h = 22, capR = null, capF = null) => pic(14, h + 10, p => { cyl(p, 7, 14, h + 6, 5, R, { cap: 0.3 }); box(p, 1, h + 6, 12, 3, (i, j) => R[j === 0 ? 5 : j === 2 ? 1 : 3]); box(p, 1, 10, 12, 3, (i, j) => R[j === 0 ? 6 : j === 2 ? 2 : 4]); capF?.(p, capR); });
/** a hanging / standing lamp's glow is a light; the lamp itself: a shade on a rod */
export const floorLamp = (R = col('brass'), S = col('cream')) => B.own(pic(12, 34, p => { box(p, 1, 0, 10, 9, (i, j) => (i < 2 - (j >> 2) || i > 7 + (j >> 2) ? 0 : S[j === 8 ? 3 : i > 6 ? 5 : 6])); box(p, 5, 9, 2, 21, (i) => R[i ? 3 : 6]); box(p, 2, 30, 8, 3, (i, j) => R[j === 0 ? 6 : j === 2 ? 1 : 4]); }), m => { B.drum(m, 0, -5, 0, 2, 4, B.mat(R, 0.6), R, 10); B.drum(m, 0, -5, 2, 25, 1, B.mat(R, 0.7), null, 6); B.drum(m, 0, -5, 24, 33, 6, (a, b) => B.fill(a, b, (i, j) => B.glow(S[j > b - 2 ? 4 : 6])), S, 12, 3.6); });
/** a crate or a stack of boxes */
export const boxes = (R = col('wood'), seed = 1) => B.own(pic(14, 22, p => { for (const [x, y, w, h] of seed % 2 ? [[0, 8, 14, 14], [2, 0, 9, 8]] : [[0, 10, 14, 12], [1, 2, 12, 8]]) { box(p, x, y, w, h, (i, j) => (i === 0 || j === 0 ? R[6] : i === w - 1 || j === h - 1 ? R[1] : j < 3 ? R[5] : j === 3 ? R[2] : (i + j) % 7 === 0 ? R[3] : R[4])); box(p, x + (w >> 1) - 1, y + 3, 2, h - 4, () => col('cream')[5]); } }), m => { const f = (a, b, q) => B.fill(a, b, (i, j) => (i === 0 || j === 0 ? R[6] : i === a - 1 || j === b - 1 ? R[2] : q === 't' ? ((j === b >> 1) ? col('cream')[5] : R[5]) : (i === a >> 1 || i === (a >> 1) - 1) ? col('cream')[5] : (i + j) % 7 === 0 ? R[3] : R[4])); m.box(-7, 0, 0, 14, 13, 11, f); m.box(seed % 2 ? -5 : -6, -2, 11, seed % 2 ? 9 : 11, 9, 7, f); });

// ---------------- what hangs on a wall (put with z above the floor)
/** a window: a frame, panes, the sky's colour in them */
export const window = (w, h, R = col('wood'), sky = col('sky'), { bars = 1, sill = 1, live = 0 } = {}) => B.own(pic(w, h + (sill ? 2 : 0), p => { box(p, 0, 0, w, h, (i, j) => (i === 0 || j === 0 ? R[6] : i === w - 1 || j === h - 1 ? R[2] : i === 1 || j === 1 || i === w - 2 || j === h - 2 ? R[4] : tone(sky, 0.92 - (j / h) * 0.3 - ((i - j + 40) % 11 < 2 ? -0.06 : 0))));
  if (bars) { for (let j = 2; j < h - 2; j++) p.set(w >> 1, j, R[4]); for (let i = 2; i < w - 2; i++) p.set(i, h >> 1, R[4]); } if (sill) box(p, 0, h, w, 2, (i, j) => R[j ? 2 : 6]); }), m => { const D = B.mat(R, 0.72); m.box(-w / 2, 0.4, sill ? 2 : 0, w, 1, h, (a, b, q) => (q === 's' ? B.fill(a, b, (i, j) => (live ? c => outdoors(c, drift(i, h - 4 - j) ? PANE.snow : 254) : c => c)(step(sky, clamp(0.94 - (j / h) * 0.3 - ((i - j + 40) % 11 < 2 ? -0.06 : 0), 0, 1)))) : D(a, b, q))); for (const x of [-w / 2, w / 2 - 2]) m.box(x, 2, sill ? 2 : 0, 2, 2, h, D); for (const z of [sill ? 2 : 0, h + (sill ? 0 : -2)]) m.box(-w / 2, 2, z, w, 2, 2, D); if (bars) { m.box(-0.6, 1.4, 2, 1.2, 1, h - 2, D); m.box(-w / 2, 1.4, h / 2 + 1, w, 1, 1.2, D); } if (sill) m.box(-w / 2 - 1, 4, 0, w + 2, 4, 2, D); }, 0);
/** a framed picture / poster / notice: f(i, j, w, h) inside the frame */
export const frame = (w, h, f, R = col('wood')) => B.own(pic(w, h, p => { box(p, 0, 0, w, h, (i, j) => (i === 0 || j === 0 ? R[6] : i === w - 1 || j === h - 1 ? R[1] : f(i - 1, j - 1, w - 2, h - 2))); }), m => m.box(-w / 2, 1, 0, w, 2, h, (a, b, q) => (q === 's' ? B.fill(a, b, (i, j) => (i === 0 || j === 0 ? R[6] : i === w - 1 || j === h - 1 ? R[2] : f(i - 1, j - 1, w - 2, h - 2) || R[3])) : B.mat(R, 0.6)(a, b, q))), 0);
/** a clock */
export const clock = (R = col('brass')) => B.own(pic(10, 10, p => { for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) { const d = Math.hypot(i - 4.5, j - 4.5); if (d < 5) p.set(i, j, d > 3.8 ? R[i + j < 8 ? 6 : 3] : col('white')[6]); } line(p, 4, 4, 4, 2, INK); line(p, 5, 5, 7, 5, INK); }), m => { const q = B.fill(10, 10, (i, j) => { const d = Math.hypot(i - 4.5, j - 4.5); return d > 3.8 ? R[5] : (i === 4 && j < 5 && j > 1) || (j === 5 && i > 4 && i < 8) ? INK : col('white')[6]; }), n = 12, P = k => { const a = k / n * 6.283; return [Math.sin(a) * 5, Math.cos(a) * 5]; }; for (let i = 0; i < n; i++) { const [a, b] = P(i), [c, d] = P(i + 1); m.tri(q, [0, 2, 5], [a, 2, 5 + b], [c, 2, 5 + d], [[5, 5], [5 + a, 5 - b], [5 + c, 5 - d]], { n: [0, 1, 0] }); m.quad(B.fill(3, 3, () => R[4]), [a, 0, 5 + b], [c, 0, 5 + d], [c, 2, 5 + d], [a, 2, 5 + b], { n: [a / 5, 0, b / 5] }); } }, 0);
/** a door in a wall: a frame, a leaf (two if `two`), a light over it */
export const doorway = (w, h, R, L = R, { two = 0, glass = null, lamp = null } = {}) => B.slab(pic(w, h, p => { box(p, 0, 0, w, h, (i, j) => (i < 2 || i > w - 3 || j < 2 ? R[i === 0 || j === 0 ? 6 : 3] : tone(L, 0.62 - (j / h) * 0.14 - (i > w - 5 ? 0.08 : 0))));
  if (two) for (let j = 2; j < h; j++) { p.set(w >> 1, j, L[1]); p.set((w >> 1) - 1, j, L[5]); } if (glass) for (const x0 of two ? [4, (w >> 1) + 2] : [4]) box(p, x0, 5, two ? (w >> 1) - 6 : w - 8, Math.round(h * 0.4), (i, j) => tone(glass, 0.8 - j * 0.03 - ((i + j) % 7 < 2 ? -0.1 : 0)));
  if (!two) box(p, w - 6, h >> 1, 2, 2, () => col('brass')[6]); if (lamp) box(p, (w >> 1) - 3, 0, 6, 2, () => lamp[6]); }), 3);

/** build a room: the theme's own fields over the ones every room shares */
export const build = (key, s, T) => { const near = s.rows0 ? floorDist(s, T.margin ?? [11, 13]) : null, top = wallTop(T.wallR, near);
  // (a wall's far side looks out on nothing: no face is drawn there, its edge would show as a hairline)
  const [ML, MT] = T.margin ?? [11, 13], out = (x, y) => { const a = Math.floor(x / 16) - ML, b = Math.floor(y / 16) - MT; return !!s.rows0 && (a < 0 || b < 0 || a >= s.rows0[0].length || b >= s.rows0.length) && s.beyond(a, b) === 'X'; };
  // (the land gives every raised level a lit edge: right along the room, but the wall's far edge lies in the dark)
  const dim = S => { if (!near || T.mat?.wall) return; const g = S.ground; for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const f = near(x, y); if (f >= 8 && f < 99 && g.d[y * g.w + x] !== VOID) g.d[y * g.w + x] = top(x, y, 9); } };
  return land(key, { key, sketch: s, outdoor: false, seed: 5, wet: '', fish: 0, round: 1, rough: 0, soft: 1, bank: [0, 0], sky: [9, 9, 14], view: [2, 6, 2, 2], beyond: s.beyond, of: { '.': 'floor', _: 'floor', '#': 'wall', X: 'void' }, ...T,
  mat: { floor: { level: 2, R: T.floorR, f: T.floor, rim: 0, hard: 1, face: T.wallR }, wall: { level: 2.2, R: T.wallR, f: top, rim: 0, hard: 1, face: T.wallR }, void: { level: 2.2, R: col('coal'), f: () => VOID, rim: 0, hard: 1, face: T.wallR }, ...(T.mat ?? {}) },
  cliff: { R: T.wallR, f: T.wallF, move: 0, skip: (x, y) => out(x, y) }, after: S => { dim(S); T.after?.(S); } }); };
/** stand a picture on a cell (its foot on the cell's south edge), n cells wide */
export const stand1 = (S, p, x, y, n = 1, o = {}) => S.put(p, Math.round(S.px(x) + n * 8 - p.w / 2 + (o.dx ?? 0)), S.py(y) + 15 + (o.dy ?? 0), { shade: 0.36, auto: false, ...o });
/** hang a picture on the north wall over the cell x (its foot z px above the floor of row y, the first floor row) */
export const hang = (S, p, x, y, z, o = {}) => S.put(p, Math.round(S.px(x) + (o.n ?? 1) * 8 - p.w / 2 + (o.dx ?? 0)), S.py(y) + 4, { shade: 0, tall: 1, z, thin: 1, auto: false, ...o });
/** the way out: a mat on the door cells, daylight lying on it, the sill's gap */
export const exitMat = (S, s, R = col('red'), day = col('sky')[6]) => { const xs = s.exits.map(e => e[0]), y = s.exits[0][1], x0 = Math.min(...xs), n = xs.length; paint(S, x0, y, n, 1, rug(R, R, { edge: 1 }), 0, 3); paint(S, x0, y + 1, n, 0.75, (i, j) => (j < 2 ? col('stone')[4] : j > 9 ? 0 : tone(col('stone'), 0.72 - j * 0.02)), 0, 0);
  glow(S, x0 + n / 2, y + 0.9, n * 14, 26, day, 0.34); S.lights.push([S.px(x0) + n * 8, S.py(y + 1), 4, 46, 0.3, 0]); };
export { B, blend, clamp, col, mix, nz, Pic, rand, step, box, line, cyl };
