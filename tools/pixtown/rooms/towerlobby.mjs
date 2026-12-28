// 포켓몬 타워 로비 (the 2026-12 remake: laid out for what the game does here, not Emerald's room). A tall hall, the same on both sides of its carpet: the great gate into the tower in an alcove in the
// middle of the back wall, the climb's attendant at a lectern before it; a long desk on either side of the alcove with two windows each (타워 · 하우스, 팩토리 · 룰렛 | 운빨 · 토너먼트, 스카우트), the
// attendants shut in behind it and the day's boards on the wall over them; a brass plate in the floor before every window says where to stand. The box terminals stand in the alcove beside the gate.
// In the hall: the west wing is the waiting lounge, the east wing the 전설 연구가's projector (a low dais, its console beside it). Nothing taller than a desk stands free on the floor: whoever walks
// behind it is seen. Who stands where is written in ui/screens/TownLobby.tsx by these cells.
import { B, blend, box, build, cabinet, cellsOf, clock, col, counter, doorway, exitMat, frame, glow, hang, INK, mix, nz, paint, pic, plant, room, rug, runsOf, screen, seat, sofa, stand1, step, table, tiles, wallFace } from '../indoor.mjs';
const NV = col('navy'), BR = col('brass'), ST = col('stone'), CR = blend(col('cream'), col('stone'), 0.3), TB = blend(col('timber'), col('navy'), 0.3), RD = blend(col('red'), col('navy'), 0.25), SL = col('steel'), GL = col('glow'), SK = col('sky'), WH = col('white');
const s = room([
  '###########################',
  '###########################',
  '__________P.....P__________',
  '__________P.....P__________',
  'ccccccccccc.kkk.ccccccccccc',
  '...........................',
  '...........................',
  '...........................',
  's.SSS..............mm.HH..s',
  's.....................HH..s',
  's..tt.....................s',
  '...........................',
  '...........................',
  '...........................',
  'p.........................p'], [[13, 14], [12, 14], [14, 14]], 'MAP_MAUVILLE_CITY', 7, 3);
/** the windows: [the attendant's column, its colour] */
const WINDOWS = [[3, 'sky'], [7, 'lawn'], [19, 'sun'], [23, 'violet']], H = 84;
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
const paper = (u, v) => { const d = Math.abs(((u + 8) % 16) - 8) + Math.abs(((v + 12) % 24) - 12); return d === 3 ? BR[4] : d < 3 ? NV[2] : step(NV, 0.44 + (u % 16 < 8 ? 0.035 : 0) - v * 0.001 + (nz(u, v, 30, 3) - 0.5) * 0.03); };
/** a window's plate over the desk: its colour between brass rules */
const plate = n => B.slab(pic(30, 9, p => { box(p, 0, 0, 30, 9, (i, j) => (i === 0 || j === 0 || i === 29 || j === 8 ? BR[j === 0 ? 6 : 3] : i === 1 || i === 28 || j === 1 || j === 7 ? BR[5] : step(col(n), 0.5 + (j < 4 ? 0.12 : 0) + ((i + j) % 9 === 0 ? 0.1 : 0)))); }), 2);
const banner = pic(12, 38, p => { box(p, 0, 0, 12, 2, (i, j) => BR[j ? 3 : 6]); box(p, 1, 2, 10, 36, (i, j) => (j > 30 && Math.abs(i - 4.5) > 35 - j ? 0 : i === 0 || i === 9 ? BR[5] : step(RD, 0.62 - j * 0.006))); for (let k = 0; k < 5; k++) for (let i = -k; i <= k; i++) { p.set(6 + i, 8 + k, BR[5]); p.set(6 + i, 17 - k, BR[4]); } });
/** the tower's sign over the gate: a star in a ring of brass */
const emblem = pic(24, 24, p => { for (let j = 0; j < 24; j++) for (let i = 0; i < 24; i++) { const d = Math.hypot(i - 11.5, j - 11.5), a = Math.atan2(j - 11.5, i - 11.5), r = 4.2 + 5.2 * Math.abs(Math.cos(a * 2.5 + Math.PI / 2)) ** 1.6; if (d > 11.8) continue; p.set(i, j, d > 9.8 ? BR[i + j < 22 ? 6 : 3] : d < r ? GL[d < 3 ? 6 : 5] : NV[i + j < 22 ? 3 : 2]); } }, BR[1]);
/** a board on the wall behind a desk: rows of names and marks */
const board = (hue) => (i, j, w, h) => (j < 4 ? col(hue)[j === 3 ? 3 : 5] : j % 4 === 1 && i > 1 && i < w - 2 ? (i < 5 ? col(hue)[5] : i % 11 < 8 ? WH[5] : 0) || NV[1] : NV[1]);
const list = (i, j, w, h) => { const C = col('gravel'); return (i > 1 && i < 12 && j > 1 && j < 10) || (i > 13 && i < w - 2 && j > 2 && j < 8) || (i > 13 && i < w - 6 && j > 9 && j < h - 2) ? (j % 2 === 0 && i % 9 > 1 ? WH[4] : WH[6]) : C[5 - ((i + j) % 11 === 0 ? 1 : 0)]; };
/** a long desk n cells: lower than a shop's counter, so whoever serves behind it is seen from the shoulders up */
const desk = n => B.boxed(pic(n * 16 - 2, 16, p => { const w = p.w, T = blend(ST, CR, 0.4); box(p, 0, 0, w, 7, (i, j) => step(T, 0.88 - j * 0.025 - (i > w - 3 ? 0.06 : 0) + (nz(i * 3, j * 4, 9, 3) - 0.5) * 0.05)); box(p, 0, 8, w, 8, (i, j) => (j > 5 ? TB[0] : i % 16 === 15 || i === 0 ? TB[1] : i % 16 === 1 ? TB[5] : step(TB, 0.58 - j * 0.03))); for (let i = 0; i < w; i++) p.set(i, 7, BR[i % 7 === 3 ? 6 : 4]); }), 7, 8, { h: 7 });
/** the lectern before the gate: a short desk, richer than the long ones, a lamp on it */
const lectern = pic(46, 19, p => { const w = 46; box(p, 0, 2, w, 6, (i, j) => step(blend(ST, CR, 0.4), 0.88 - j * 0.02 + (nz(i * 3, j * 4, 9, 3) - 0.5) * 0.05)); box(p, 0, 8, w, 1, () => BR[3]); box(p, 0, 9, w, 10, (i, j) => (j === 0 ? BR[5] : j > 7 ? RD[1] : i === 0 || i === w - 1 ? RD[2] : step(RD, 0.6 - j * 0.02)));
  for (let k = 0; k < 4; k++) for (let i = -k; i <= k; i++) { if (k < 3) { p.set(23 + i, 11 + k, BR[5]); p.set(23 + i, 16 - k, BR[4]); } } box(p, 4, 3, 8, 4, (i, j) => (i === 0 || j === 0 ? WH[6] : j % 2 ? WH[5] : ST[4])); box(p, 36, 0, 4, 5, (i, j) => (j < 3 ? GL[i === 0 ? 6 : 5] : BR[j === 3 ? 6 : 3])); });
/** the projector's dais, two cells by two: a low round plate of steel, a ring of light in it */
const dais = pic(30, 27, p => { for (let j = 0; j < 22; j++) for (let i = 0; i < 30; i++) { const u = (i - 14.5) / 15, v = (j - 10.5) / 10.5, d = u * u + v * v; if (d < 1) p.set(i, j, d > 0.82 ? SL[u + v < 0 ? 6 : 3] : d > 0.5 && d < 0.64 ? GL[5 + ((i + j) & 1)] : d < 0.07 ? GL[6] : step(blend(SL, NV, 0.4), 0.5 - v * 0.14 + ((i * 3 + j) % 7 === 0 ? 0.08 : 0))); }
  for (let j = 11; j < 27; j++) for (let i = 0; i < 30; i++) { const u = (i - 14.5) / 15, v = (j - 15.5) / 10.5; if (u * u + v * v < 1 && !p.get(i, j)) p.set(i, j, SL[j > 24 ? 0 : i < 8 ? 3 : i > 22 ? 1 : 2]); } });
/** its console, two cells: a sloping board of keys, two small screens */
const console_ = pic(30, 22, p => { box(p, 0, 0, 30, 9, (i, j) => (j === 0 ? SL[6] : step(blend(SL, NV, 0.3), 0.66 - j * 0.03))); for (const x of [3, 17]) box(p, x, 1, 10, 6, (i, j) => (i === 0 || j === 0 || i === 9 || j === 5 ? INK : j === 4 - Math.round(Math.sin(i * 0.9 + x) * 1.5) ? GL[6] : blend(NV, col('sea'), 0.4)[2]));
  box(p, 0, 9, 30, 2, (i, j) => SL[j ? 2 : 4]); box(p, 0, 11, 30, 11, (i, j) => (j > 8 ? SL[0] : i % 15 === 0 ? SL[1] : SL[3])); for (const [x, c] of [[5, 'red'], [9, 'sun'], [20, 'sky'], [24, 'lawn']]) p.set(x, 14, col(c)[5]); });
// ---- the HD look: the same pieces as bodies (hd/body.mjs)
B.slab(banner, 1.6); B.slab(emblem, 4); B.boxed(lectern, 9, 9, { h: 8 }); B.boxed(console_, 9, 14);
B.own(dais, m => { const T = B.fill(30, 30, (i, j) => dais.get(1 + i, 1 + Math.floor(j / 30 * 21)) || SL[3]); m.lathe(B.fill(90, 5, (i, j) => (j === 2 && i % 6 < 3 ? B.glow(GL[5]) : SL[j === 0 ? 6 : j > 3 ? 1 : 3])), 0, -15, [[15, 0], [14.6, 5]], { n: 22, cap: T }); }, 0);
build('towerlobby', s, { title: '포켓몬 타워 로비', floorR: CR, wallR: NV, view: [2, 8, 2, 2], floor: tiles(CR, blend(CR, ST, 0.45), { joint: mix(ST[3], CR[3], 0.5), k: 0.7 }), wallF: wallFace({ paper, dado: TB, trim: BR, split: 60, h: H }), json: () => ({ pcs: [[11, 1], [15, 1]] }),
  after: S => {
    // the carpet from the door to the lectern, a round of it in the middle of the hall, and a strip along each desk
    const field = (i, j) => step(RD, 0.5 + (((i + j) & 1) ? 0.03 : -0.03) + (nz(i, j, 26, 3) - 0.5) * 0.06), side = (i, j, w) => { const e = Math.min(i, w - 1 - i); return e === 0 ? BR[1] : e <= 2 ? BR[e === 1 ? 5 : 4] : e === 3 ? BR[2] : field(i, j); };
    paint(S, 12, 5, 3, 9, side, 0, 4);
    paint(S, 10.5, 8, 6, 3.4, (i, j, w, h) => { const d = Math.hypot((i - w / 2 + 0.5) / (w / 2), (j - h / 2 + 0.5) / (h / 2)); return d > 1 ? 0 : d > 0.93 ? BR[1] : d > 0.84 ? BR[5] : d > 0.8 ? BR[2] : d < 0.3 && d > 0.24 ? BR[4] : field(i, j); }, 0, 2);
    for (const x0 of [0, 16]) paint(S, x0, 5, 11, 1, (i, j, w) => (j < 3 || j > 12 ? 0 : j === 3 || j === 12 ? BR[2] : i % 16 === 0 && 0 ? 0 : step(blend(NV, RD, 0.3), 0.42 + (((i + j) & 1) ? 0.03 : -0.02))), 0, 0);
    // where to stand: a brass plate in the floor before every window and before the lectern, a line of studs leading up to it
    for (const x of [...WINDOWS.map(w => w[0]), 13]) { paint(S, x, 5, 1, 1, (i, j) => { const e = Math.min(i - 3, 12 - i, j - 4, 11 - j); return e < 0 ? 0 : e === 0 ? BR[2] : (i + j) % 4 === 0 ? BR[6] : BR[5]; }); if (x !== 13) for (const y of [6, 7]) paint(S, x, y, 1, 1, (i, j) => (Math.abs(i - 7.5) < 1.2 && (j === 3 || j === 11) ? BR[5] : 0)); }
    // the gate: a double door of glass and steel in its alcove, the tower's sign over it, its light down the carpet; a box terminal on either side
    hang(S, doorway(40, 52, BR, blend(SL, NV, 0.35), { two: 1, glass: GL, lamp: GL }), 13, 2, 0); hang(S, emblem, 13, 2, 55); glow(S, 13.5, 3, 34, 22, GL[6], 0.2); S.lights.push([S.px(13) + 8, S.py(2) + 6, 30, 46, 0.34, 1]);
    for (const x of [11, 15]) { hang(S, B.faced(cabinet(blend(SL, NV, 0.2), (i, j) => (j % 2 ? GL[5] : GL[4]), { h: 30 }), 8, SL), x, 2, 0); S.lights.push([S.px(x) + 8, S.py(2) + 4, 16, 20, 0.2, 0]); }
    for (const x of [10, 16]) { hang(S, banner, x, 4, 34); S.lights.push([S.px(x) + 8, S.py(4) + 6, 44, 30, 0.2, 1]); }
    // the long desks, and on the wall behind each window its plate and its board
    for (const [x, y, n] of runsOf(s, 'c')) stand1(S, desk(n), x, y, n);
    for (const [x, n] of WINDOWS) { hang(S, plate(n), x, 2, 62, { dx: 0 }); hang(S, screen(30, 22, board(n)), x, 2, 34); S.lights.push([S.px(x) + 8, S.py(2) + 4, 44, 26, 0.2, 0]); glow(S, x + 0.5, 5.4, 12, 7, col(n)[6], 0.12); }
    hang(S, frame(36, 24, list, col('wood')), 0, 2, 34, { n: 2, dx: 4 }); hang(S, clock(BR), 5, 2, 44); hang(S, clock(BR), 21, 2, 44); hang(S, frame(30, 22, (i, j, w, h) => (j > 15 ? col('lawn')[4] : Math.abs(i - 14) < 3 + (j >> 2) && j > 2 ? ST[5] : SK[5]), BR), 25, 2, 36, { n: 2, dx: -6 });
    stand1(S, lectern, 12, 4, 3);
    // the west wing: the lounge (seats along the wall, a sofa and a low table on a rug); the east wing: the projector on its dais and its console
    paint(S, 1.5, 8, 5, 3.6, rug(blend(NV, SK, 0.25), BR, { edge: 2 }), 0, -2);
    for (const [x, y] of cellsOf(s, 's')) stand1(S, seat(RD, x === 0 ? 1 : 0), x, y, 1, { dx: x === 0 ? -1 : 1 });
    for (const [x, y, n] of runsOf(s, 'S')) stand1(S, sofa(n, RD, BR), x, y, n); for (const [x, y, n] of runsOf(s, 't')) stand1(S, table(n, TB, blend(ST, CR, 0.4)), x, y, n);
    paint(S, 21.2, 7.9, 3.6, 2.3, (i, j, w, h) => { const d = Math.hypot((i - w / 2 + 0.5) / (w / 2), (j - h / 2 + 0.5) / (h / 2)); return d > 1 ? 0 : d > 0.9 ? SL[2] : d > 0.84 ? SL[5] : step(blend(NV, SL, 0.4), 0.4 + (((i >> 2) + (j >> 2)) & 1 ? 0.05 : 0)); });
    stand1(S, dais, 22, 9, 2, { shade: 0.3 }); for (const [x, y, n] of runsOf(s, 'm')) stand1(S, console_, x, y, n);
    glow(S, 23, 8.9, 26, 16, SK[6], 0.26); S.lights.push([S.px(23), S.py(9), 14, 40, 0.4, 0]); S.fx.push(['magic', S.px(23), S.py(9) - 2, 12, 1], ['glint', S.px(22.6), S.py(8.6), 22, 0.6], ['glint', S.px(23.5), S.py(9), 30, 0.5]);
    for (const [x, y] of cellsOf(s, 'p')) stand1(S, plant('leaf', ST, x + 1, 30, 14), x, y);
    // light from above: pools along the hall
    for (const [x, y] of [[6, 12], [20, 12], [13.5, 11.5], [5, 6.5], [22, 6.5]]) glow(S, x, y, 44, 22, GL[6], 0.1);
    exitMat(S, s, NV);
    for (const [x, y] of [[8, 7], [18, 7], [3, 12], [23, 12], [10, 10], [16, 13]]) S.fx.push(['glint', S.px(x) + 8, S.py(y) + 8, 0, 0.5]);
  } });
