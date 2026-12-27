// 포켓몬 타워 로비: the hall under the tower. Four gates in the back wall, each in its own bay between wall spurs, an attendant at each gate's flap in the long desk; a carpet from the door to the desk;
// seats along the east wall, the box terminal beside them, the notice board in the west, a tree in a tub in each front corner. Cells as the game knows them (tools/pixtown/indoor.mjs).
import { box, build, cabinet, cellsOf, clock, col, counter, doorway, exitMat, flap, frame, glow, hang, INK, mix, nz, paint, pic, plant, rand, room, rug, runsOf, seat, stand1, step, tiles, tubTree, wallFace, blend } from '../indoor.mjs';
const NV = col('navy'), BR = col('brass'), ST = col('stone'), CR = blend(col('cream'), col('stone'), 0.3), TB = blend(col('timber'), col('navy'), 0.3), RD = blend(col('red'), col('navy'), 0.25), SL = col('steel'), GL = col('glow');
const s = room([
  '#########################',
  '#########################',
  '....P...P...P...P...P....',
  '....P...P...P...P...P....',
  '....P...P...P...P...P...s',
  '....cc.ccc.ccc.ccc.cc...s',
  '........................s',
  '.........................',
  'tt.....................tt',
  'tt.....................tt'], [[12, 9], [13, 9]], 'MAP_MAUVILLE_CITY', 7);
const GATES = [[6, 'red'], [10, 'sky'], [14, 'lawn'], [18, 'sun']];
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
const paper = (u, v) => { const d = Math.abs(((u + 8) % 16) - 8) + Math.abs(v - 18); return d === 3 ? BR[4] : d < 3 ? NV[2] : step(NV, 0.44 + (u % 16 < 8 ? 0.035 : 0) - v * 0.0015 + (nz(u, v, 30, 3) - 0.5) * 0.03); };
const sign = n => pic(14, 7, p => { box(p, 0, 0, 14, 7, (i, j) => (i === 0 || j === 0 || i === 13 || j === 6 ? BR[4] : col(n)[(i + j) % 5 === 0 ? 6 : 5])); });
const sconce_ = () => pic(6, 9, p => { box(p, 1, 0, 4, 5, (i, j) => (j === 4 ? BR[3] : col('cream')[i === 0 ? 6 : 5])); box(p, 2, 5, 2, 3, (i) => BR[i ? 3 : 6]); box(p, 0, 8, 6, 1, () => BR[4]); }, BR[1]);
void sconce_;
const banner = pic(10, 22, p => { box(p, 0, 0, 10, 2, (i, j) => BR[j ? 3 : 6]); box(p, 1, 2, 8, 20, (i, j) => (j > 15 && Math.abs(i - 3.5) > 19 - j ? 0 : i === 0 || i === 7 ? RD[5] : step(RD, 0.6 - j * 0.008))); for (let k = 0; k < 4; k++) for (let i = -k; i <= k; i++) { p.set(5 + i, 6 + k, BR[5]); p.set(5 + i, 13 - k, BR[4]); } });
const notice = (i, j, w, h) => { const C = col('gravel'); if ((i > 1 && i < 9 && j > 1 && j < 10) || (i > 10 && i < 19 && j > 2 && j < 7) || (i > 20 && i < w - 2 && j > 1 && j < 11) || (i > 10 && i < 17 && j > 8 && j < h - 2)) return (j % 2 === 0 && i % 9 > 1 ? col('white')[4] : col('white')[6]); return C[5 - ((i + j) % 11 === 0 ? 1 : 0)]; };
build('towerlobby', s, { title: '포켓몬 타워 로비', floorR: CR, wallR: NV, floor: tiles(CR, blend(CR, ST, 0.45), { joint: mix(ST[3], CR[3], 0.5), k: 0.7 }), wallF: wallFace({ paper, dado: TB, trim: BR }), json: () => ({ pcs: [[22, 1]] }),
  after: S => {
    // the carpet: along the desk, and from the door up to it
    const field = (i, j) => step(RD, 0.5 + (((i + j) & 1) ? 0.03 : -0.03) + (nz(i, j, 26, 3) - 0.5) * 0.06), side = (i, j, w) => { const e = Math.min(i, w - 1 - i); return e === 0 ? BR[1] : e <= 2 ? BR[e === 1 ? 5 : 4] : e === 3 ? BR[2] : field(i, j); };
    paint(S, 3, 6, 19, 1, rug(RD, BR, { edge: 2 }), 0, 1); paint(S, 11.5, 7, 2, 3, side, 0, -3); paint(S, 11.5, 6.5, 2, 0.6, (i, j, w) => (i > 3 && i < w - 4 ? field(i, j) : 0), 0, 1);
    // the gates: a double door in each bay, its sign over it, its light on the floor
    for (const [x, n] of GATES) { hang(S, doorway(26, 34, SL, blend(SL, NV, 0.35), { two: 1, glass: GL, lamp: col(n) }), x, 2, 0); hang(S, sign(n), x, 2, 37); glow(S, x + 0.5, 2.6, 20, 12, col(n)[6], 0.16); S.lights.push([S.px(x) + 8, S.py(2) + 4, 30, 30, 0.22, 0]); }
    // the desk and the flap at each attendant's place
    for (const [x, y, n] of runsOf(s, 'c')) stand1(S, counter(n, TB, blend(ST, CR, 0.4), BR), x, y, n, { dx: n === 2 ? (x < 10 ? 0 : 0) : 0 });
    for (const [x] of GATES) S.put(flap(TB, blend(ST, CR, 0.4), 18), S.px(x) - 1, S.py(6) + 1, { shade: 0, thin: 1, auto: false });
    // on the spurs: a banner and a lamp each
    for (const x of [4, 8, 12, 16, 20]) { hang(S, banner, x, 5, 22); S.lights.push([S.px(x) + 8, S.py(5) + 6, 26, 34, 0.26, 1]); }
    // the west wall: the notice board and a clock; the east: the box terminal, a poster
    hang(S, frame(34, 22, notice, col('wood')), 0, 2, 16, { n: 2, dx: 3 }); hang(S, clock(BR), 2, 2, 24, { dx: 6 });
    hang(S, cabinet(blend(SL, NV, 0.2), (i, j) => (j % 2 ? GL[5] : GL[4]), { h: 30 }), 22, 2, 0); S.lights.push([S.px(22) + 8, S.py(2) + 4, 16, 22, 0.2, 0]);
    hang(S, frame(14, 18, (i, j, w, h) => (j > 11 ? col('lawn')[4] : Math.abs(i - 6) < 2 + (j >> 2) && j > 2 ? ST[5] : col('sky')[5]), BR), 23, 2, 20, { dx: 6 });
    // seats along the east wall, a plant beside the notice board, a tree in a tub in each front corner
    for (const [x, y] of cellsOf(s, 's')) stand1(S, seat(RD, 0), x, y, 1, { dx: 1 });
    stand1(S, tubTree('leaf', ST, 1), 0, 9, 2); stand1(S, tubTree('lawn', ST, 2), 23, 9, 2);
    exitMat(S, s, NV);
    for (const [x, y] of [[2, 4], [9, 7], [16, 7], [21, 5], [6, 8], [19, 8]]) S.fx.push(['glint', S.px(x) + 8, S.py(y) + 8, 0, 0.5]);
  } });
void INK; void plant; void rand;
