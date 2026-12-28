// 자전거 가게 (the 2026-12 remake: a show room for the two bicycles the game sells). The two models stand on low lit stages in the middle of the floor (마하 west, 더트 east); the owner serves
// from behind his counter in the north-east, the workshop's tool board and parts on the wall behind him; the work bench with a wheel being trued and stacked tyres in the north-west; a row of
// bicycles parked along the east wall; windows on the street in the back wall. Who stands where is written in ui/screens/TownLobby.tsx by these cells.
import { B, onTop, tillBody, bike, blend, boards, box, boxes, build, cellsOf, col, counter, counterV, exitMat, frame, glow, hang, INK, paint, pic, plain, room, rug, runsOf, shelf, stand1, step, wallFace, window } from '../indoor.mjs';
import { wheel } from '../fronts.mjs';
const SN = col('sun'), TL = col('teal'), OR = col('orange'), WD = blend(col('wood'), col('cream'), 0.2), WH = col('white'), ST = col('stone'), SK = col('sky'), IR = col('iron'), RD = col('red'), GL = col('glow');
const s = room([
  '#############',
  '#############',
  'wwt.....v____',
  '........ccccc',
  '.............',
  '.MM.DD.....bb',
  '...........bb',
  '...........bb',
  '...........bb',
  '.............'], [[6, 9], [5, 9], [7, 9]], 'MAP_MAUVILLE_CITY', 2);
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
/** tyres stacked flat */
const tyres = n => B.own(pic(13, n * 4 + 5, p => { for (let k = 0; k < n; k++) { const y = p.h - 6 - k * 4; for (let j = 0; j < 6; j++) for (let i = 0; i < 13; i++) { const u = (i - 6) / 6.5, v = (j - 2.5) / 3; if (u * u + v * v < 1) p.set(i, y + j, u * u + v * v < 0.2 && k === n - 1 ? IR[0] : IR[j < 2 ? 4 : i > 8 ? 1 : 2]); } } }), m => { for (let k = 0; k < n; k++) m.lathe(B.fill(40, 4, (i, j) => IR[j === 0 ? 3 : i % 3 ? 1 : 2]), 0, -7, [[4.6, k * 4], [6.6, k * 4 + 1], [6.6, k * 4 + 3], [4.6, k * 4 + 4]], { n: 12, cap: B.fill(10, 10, () => IR[0]) }); }, 0);
/** a model on its stage: a low platform two cells wide with a lit edge, the bicycle on it */
const show = (R, T) => B.own(pic(30, 31, p => { box(p, 0, 16, 30, 6, (i, j) => step(WH, 0.9 - j * 0.02)); box(p, 0, 22, 30, 9, (i, j) => (j === 0 ? ST[2] : j === 1 ? GL[(i >> 1) % 2 ? 6 : 5] : j > 6 ? T[1] : T[i % 10 === 0 ? 2 : 4])); const b = bike(R); p.put(b, -1, 0); }), m => { m.box(-15, 0, 0, 30, 15, 7, (a, b, s) => (s === 't' ? B.mat(WH, 0.84)(a, b, s) : B.fill(a, b, (i, j) => (j === 0 ? ST[4] : j === 1 ? B.glow(GL[6]) : j > 5 ? T[1] : T[i % 10 === 0 ? 2 : 4])))); m.add(B.thick(bike(R), 3), 0, -7.5, 7); }, 0);
/** the work bench: a vice, a wheel being trued, spanners */
const bench = pic(30, 24, p => { box(p, 0, 6, 30, 8, (i, j) => step(WD, 0.84 - j * 0.03)); box(p, 0, 14, 30, 1, () => WD[1]); box(p, 0, 15, 30, 9, (i, j) => (i % 15 === 0 || j > 6 ? WD[1] : WD[3])); wheel(p, 8, 6, 6); box(p, 18, 3, 5, 5, (i, j) => IR[j === 0 ? 5 : i === 4 ? 1 : 3]); box(p, 19, 8, 3, 2, () => IR[2]);
  for (const [x, c] of [[24, 'red'], [26, 'sky']]) box(p, x, 7, 1, 5, (i, j) => (j < 1 ? ST[6] : col(c)[4])); });
const tools = (i, j, w, h) => { const k = Math.floor(i / 5), m = i % 5; if (j > 2 && j < 4 + (k * 3) % 7 + 4 && m === 2) return ST[5]; if (j > 2 && j < 5 && m > 0 && m < 4) return k % 2 ? RD[4] : SK[4]; return blend(WD, col('cream'), 0.4)[5]; };
const sign = (i, j, w, h) => { const d = Math.hypot(i - w / 2 + 0.5, j - h / 2 + 0.5); return d < 6.5 && d > 4.6 ? INK : d < 1.6 ? ST[5] : d < 4.6 && (Math.abs(i - w / 2 + 0.5) < 0.8 || Math.abs(j - h / 2 + 0.5) < 0.8) ? ST[4] : WH[6]; };
const till = p => { box(p, 3, 3, 8, 6, (i, j) => (j === 0 ? ST[6] : i === 7 ? ST[2] : j < 3 ? GL[5] : ST[4])); box(p, 2, 9, 10, 3, (i, j) => ST[j === 0 ? 5 : 2]); };
// ---- the HD look: the same pieces as bodies (hd/body.mjs)
B.own(bench, m => { const F = B.rows(bench, 15, 9), T = B.rows(bench, 8, 6); m.box(-15, 0, 0, 30, 14, 9, (a, b, s) => (s === 's' ? F : s === 't' ? B.fill(a, b, (i, j) => T.get(i, Math.floor(j / b * 6)) || WD[4]) : B.mat(WD, 0.5)(a, b, s))); m.box(4, -4, 9, 6, 6, 5, B.mat(IR, 0.6)); B.wheel(m, -7, -8, 15.4, 6.4, 1.6, B.fill(30, 2, () => IR[1]), B.fill(13, 13, (i, j) => { const d = Math.hypot(i - 6, j - 6); return d > 5 ? IR[1] : d < 1.4 ? ST[6] : (Math.round(Math.atan2(j - 6, i - 6) * 8 / Math.PI) & 1) ? ST[4] : 0; })); }, 0);
build('bikeshop', s, { title: '자전거 가게', floorR: WD, wallR: TL, floor: boards(WD, { k: 0.66 }), wallF: wallFace({ paper: plain(blend(SN, WH, 0.35), 0.84), dado: TL, trim: WH, split: 38 }),
  after: S => {
    // the show floor: a runner under the two stages, a pool of light on each
    paint(S, 0.5, 4.6, 6, 1.9, rug(blend(TL, ST, 0.4), TL, { edge: 1 }));
    cellsOf(s, 'M').slice(0, 1).forEach(([x, y]) => { stand1(S, show(RD, TL), x, y, 2, { shade: 0.4 }); glow(S, x + 1, y + 0.4, 26, 14, GL[6], 0.24); S.lights.push([S.px(x) + 16, S.py(y), 26, 34, 0.3, 1]); });
    cellsOf(s, 'D').slice(0, 1).forEach(([x, y]) => { stand1(S, show(col('lawn'), OR), x, y, 2, { shade: 0.4 }); glow(S, x + 1, y + 0.4, 26, 14, GL[6], 0.24); S.lights.push([S.px(x) + 16, S.py(y), 26, 34, 0.3, 1]); });
    // the back wall, west to east: the shop's sign, the tool board over the bench, two windows on the street; behind the counter helmets and parts, the price list
    hang(S, frame(18, 18, sign, OR), 2, 2, 28, { dx: 2 }); hang(S, frame(26, 14, tools, WD), 0, 2, 28, { n: 2, dx: 1 });
    for (const x of [4, 6]) { hang(S, window(22, 20, WH, SK), x, 2, 16, { n: 2, dx: -6 + (x - 4) * 2 }); glow(S, x + 0.8, 3.2, 22, 14, SK[6], 0.2); }
    hang(S, shelf(2, WD, 4, ['red', 'sky', 'sun', 'white', 'lawn'], 3), 9, 2, 8, { n: 2 }); hang(S, frame(13, 16, (i, j) => (j % 3 === 1 && i > 1 && i < 9 ? ST[3] : WH[6]), OR), 12, 2, 22, { dx: -1 }); hang(S, shelf(1, WD, 6, ['white', 'orange', 'teal'], 2), 11, 2, 14, { dx: 3 });
    // the counter (the till on its end), the bench and the tyres
    for (const [x, y] of cellsOf(s, 'v')) stand1(S, counterV(TL, WH, OR), x, y); for (const [x, y, n] of runsOf(s, 'c')) stand1(S, counter(n, TL, WH, OR), x, y, n); onTop(S, tillBody(pic(12, 10, p => till(p), 0)), S.px(12) - 2, S.py(3) + 6);
    for (const [x, y, n] of runsOf(s, 'w')) stand1(S, bench, x, y, n); for (const [x, y] of cellsOf(s, 't')) stand1(S, tyres(4), x, y);
    // the parked row along the east wall: a bicycle a row
    cellsOf(s, 'b').filter(([x, y]) => x === 11 && (!process.env.HD || y % 2 === 0)).forEach(([x, y], k) => stand1(S, bike([TL, SN, SK, OR][k % 4]), x, y, 2, { shade: 0.3 }));
    exitMat(S, s, OR);
    for (const [x, y] of [[2, 5], [5, 5], [11, 6], [10, 2]]) S.fx.push(['glint', S.px(x) + 8, S.py(y) + 2, 10, 0.4]);
  } });
void boxes;
