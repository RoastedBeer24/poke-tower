// 게임코너: where each game stands is the owner's own layout (ui/screens/TownLobby.tsx `corner`), so the room keeps its cells: the bank of slot machines and the bank of arcade cabinets (the mahjong
// machines at its foot) on the west side, the two consoles in the north-west corner, the U of counter in the back wall (배틀 토토, the prize exchange, the cards; the clerks stand inside it, the
// broadcast screens and the prize shelf behind them), the roulette table and the dice table, the sofas in the north-east behind their planter. Carpet, dark walls, the machines its light.
import { blend, box, build, cabinet, cellsOf, col, counter, counterV, exitMat, frame, glow, hang, INK, line, mix, nz, paint, pic, plant, room, rug, runsOf, sofa, stand1, step, wallFace } from '../indoor.mjs';
const DU = col('dusk'), GP = col('grape'), GD = col('gold'), RD = blend(col('red'), col('grape'), 0.3), WH = col('white'), CR = col('cream'), TB = blend(col('timber'), col('grape'), 0.35), FE = blend(col('lawn'), col('jade'), 0.4), ST = col('stone'), IR = col('iron'), GL = col('glow'), NE = col('neon'), SK = col('sky'), VI = col('violet'), LF = col('leaf');
const s = room([
  '######################',
  '######################',
  'GGv..VVV.e_____e..hhhh',
  '.........ccccccc..ssss',
  '.....................p',
  '..SS...AA.............',
  '..SS...AA.....RR..DD..',
  '..SS...AA.....RR..DD..',
  '..SS...AA.....RR..DD..',
  '..SS...MM.............',
  '......................'], [[11, 10], [12, 10]], 'MAP_MAUVILLE_CITY', 5);
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
const SYM = [col('red')[5], GD[5], col('lawn')[5], SK[5], WH[6], VI[5]];
/** a slot machine: lights on its head, the three reels, the buttons, the tray; its lever at the side */
const slot = k => pic(15, 27, p => { box(p, 0, 0, 13, 4, (i, j) => (j === 0 ? GD[6] : (i + k) % 3 === 0 && j === 2 ? WH[6] : GD[j === 3 ? 2 : 4])); box(p, 0, 4, 13, 10, (i, j) => step(RD, 0.62 - j * 0.02 - (i > 10 ? 0.1 : 0)));
  box(p, 1, 6, 11, 6, (i, j) => (i === 0 || j === 0 || i === 10 || j === 5 ? GD[3] : i % 3 === 0 ? ST[3] : j === 2 || j === 3 ? SYM[(Math.floor(i / 3) * 2 + k + (j & 1)) % 6] : WH[6])); box(p, 0, 14, 13, 3, (i, j) => (j === 0 ? GD[6] : j === 2 ? GD[2] : i % 4 === 1 ? [col('red')[5], SK[5], col('lawn')[5]][(i >> 2) % 3] : GD[4]));
  box(p, 0, 17, 13, 10, (i, j) => (j > 7 ? RD[0] : i > 2 && i < 10 && j > 2 && j < 6 ? INK : step(RD, 0.4 - j * 0.02))); box(p, 13, 9, 1, 8, () => ST[4]); box(p, 13, 6, 2, 3, (i, j) => col('red')[j === 0 ? 6 : 4]); });
/** an arcade cabinet: its screen alight */
const arcade = (R, k) => cabinet(R, (i, j) => { const C = [SK, NE, VI, GL][k % 4]; return (i * 3 + j * 5 + k) % 7 === 0 ? WH[6] : j > 4 ? C[3] : (i + j + k) % 4 === 0 ? C[6] : C[4]; }, { h: 28, top: blend(R, WH, 0.2), side: blend(R, INK ? col('coal') : R, 0.4) });
/** an electric mahjong table: tiles standing in a row, the screen behind */
const mahjong = pic(14, 22, p => { box(p, 0, 0, 14, 5, (i, j) => (i === 0 || j === 0 || i === 13 ? IR[4] : (i + j) % 3 ? FE[3] : FE[5])); box(p, 0, 5, 14, 8, (i, j) => (i === 0 || i === 13 ? TB[4] : step(FE, 0.56 - j * 0.02))); for (let i = 2; i < 12; i += 2) box(p, i, 8, 1, 3, (a, b) => (b === 0 ? WH[6] : CR[5]));
  box(p, 0, 13, 14, 9, (i, j) => (j === 0 ? TB[5] : j > 6 ? TB[0] : TB[i % 7 === 0 ? 1 : 2])); });
/** a drinks machine: a lit window of cans, the hatch below */
const vend = (R, k) => pic(14, 33, p => { box(p, 0, 0, 14, 4, (i, j) => step(R, 0.84 - j * 0.03)); box(p, 0, 4, 14, 29, (i, j) => step(R, 0.56 - j * 0.006 - (i > 11 ? 0.1 : 0))); box(p, 1, 6, 9, 15, (i, j) => (i === 0 || j === 0 || i === 8 || j === 14 ? ST[2] : j % 5 === 4 ? ST[4] : i % 2 ? col(['red', 'sun', 'sky', 'lawn', 'orange', 'white'][(i + j * 2 + k) % 6])[5] : blend(SK, WH, 0.5)[6]));
  box(p, 11, 8, 2, 6, (i, j) => (j % 2 ? GL[5] : ST[2])); box(p, 2, 24, 8, 4, (i, j) => (j === 0 ? ST[5] : INK)); box(p, 0, 31, 14, 2, () => R[0]); });
/** a table three cells deep: its top is drawn as deep as three rows of floor look from here (a row of floor is 10.7 px on the screen, a picture stands at its full height: drawn 48 px deep the
 *  top would stand like a board and hide whoever is behind the table), the front face under it */
const TOP = 30, tableOf = (C, f) => pic(30, TOP + 12, p => { box(p, 0, 0, 30, TOP, (i, j) => (i < 2 || j < 2 || i > 27 || j > TOP - 3 ? (i === 0 || j === 0 ? GD[5] : TB[4]) : step(C, 0.5 + (((i + j) & 1) ? 0.03 : -0.03))));
  box(p, 0, TOP, 30, 12, (i, j) => (j === 0 ? TB[1] : j === 2 ? GD[4] : j > 9 ? TB[0] : TB[i % 15 === 0 ? 1 : 3])); f(p); });
/** the roulette table: the wheel at its head, the betting cloth before it */
const roulette = tableOf(FE, p => { for (let j = -6; j <= 6; j++) for (let i = -9; i <= 9; i++) { const d = Math.hypot(i, j * 1.5), a = Math.floor(((Math.atan2(j * 1.5, i) + Math.PI) / (Math.PI * 2)) * 14); if (d < 9.4) p.set(15 + i, 9 + j, d > 8.2 ? GD[4] : d > 5 ? (a === 0 ? col('lawn')[4] : a % 2 ? col('red')[4] : col('coal')[1]) : d > 4 ? GD[5] : d > 1.4 ? TB[5 - (i > 0 ? 2 : 0)] : GD[6]); } p.set(20, 6, WH[6]);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) box(p, 3 + c * 3, 18 + r * 3, 2, 2, () => (r === 2 ? GD[c % 2 ? 4 : 5] : (r + c) % 2 ? col('red')[4] : col('coal')[1])); });
/** the dice table: three dice under a glass dome, the betting cloth */
const dice = tableOf(blend(FE, SK, 0.35), p => { for (const [x, y] of [[10, 7], [15, 5], [14, 10]]) box(p, x, y, 4, 4, (i, j) => (i === 0 || j === 0 ? WH[6] : (i === 2 && j === 2) || (i === 1 && j === 3 && x > 12) || (i === 3 && j === 1 && x > 12) ? col('red')[4] : CR[5]));
  for (let j = -6; j <= 6; j++) for (let i = -9; i <= 9; i++) { const d = Math.hypot(i, j * 1.5); if (d < 9.4 && d > 8.2) p.set(15 + i, 9 + j, i + j < -5 ? WH[6] : SK[5]); else if (d < 8 && (i + j === -7 || i + j === -8) && i < -1) p.set(15 + i, 9 + j, WH[6]); }
  box(p, 3, 19, 11, 4, (i, j) => (i === 0 || j === 0 || i === 10 || j === 3 ? GD[5] : col('red')[4])); box(p, 16, 19, 11, 4, (i, j) => (i === 0 || j === 0 || i === 10 || j === 3 ? GD[5] : col('coal')[1])); for (let c = 0; c < 6; c++) box(p, 4 + c * 4, 24, 3, 3, (i, j) => (j === 0 ? GD[5] : [SK, VI, GL][c % 3][4])); });
/** a planter four cells long: clipped shrubs in a box (mv 3) */
const hedge = n => { const p = pic(n * 16 - 2, 22, q => { box(q, 0, 12, q.w, 10, (i, j) => (j === 0 ? TB[5] : j > 7 ? TB[0] : TB[i % 16 === 15 ? 1 : 3])); for (let i = 0; i < q.w; i++) { const h = Math.round(9 + Math.sin(i * 0.42) * 2 + Math.sin(i * 1.3) * 1); for (let j = 0; j < h; j++) q.set(i, 12 - j, LF[Math.max(1, Math.min(6, Math.round(2.6 + (j / h) * 2.6 + (nz(i * 4, j * 4, 6, 3) - 0.5) * 2.4)))]); } }); p.mv = 3; return p; };
/** signs of light on the wall: sevens, a star, a pair of dice */
const neon = (w, h, f) => pic(w, h, p => { box(p, 0, 0, w, h, (i, j) => f(i, j) || mix(DU[1], INK, 0.4)); }, DU[0]);
const seven = (C) => neon(31, 15, (i, j) => { const x = (i - 2) % 10, y = j - 3; return i > 1 && x < 7 && y >= 0 && y < 9 && (y < 2 || (x === 5 - Math.floor((y - 2) / 2) || x === 6 - Math.floor((y - 2) / 2))) ? C[y < 1 ? 6 : 5] : 0; });
const starN = C => neon(15, 15, (i, j) => { const x = Math.abs(i - 7), y = Math.abs(j - 7); return x + y < 3 || (x === 0 && y < 7) || (y === 0 && x < 7) || (x === y && x < 4) ? C[x + y < 2 ? 6 : x + y < 5 ? 5 : 4] : 0; });
const bracket = (i, j, w, h) => { const D = blend(col('navy'), col('sea'), 0.3); if (j === 1 || j === h - 2) return 0 || D[3]; const c = Math.floor(i / 9), y = j - 2; if (i % 9 < 6 && c < 3 && y % (4 << c) === (1 << c) + c) return [SK, GL, col('red')][c][5]; if (c === 3 && Math.abs(y - h / 2 + 2) < 3 && i % 9 < 6) return GD[6]; return D[2]; };
const prizes = pic(14, 24, p => { box(p, 0, 0, 14, 24, (i, j) => (i === 0 || i === 13 || j % 8 === 7 ? TB[5] : mix(DU[1], INK, 0.3))); for (const [x, y, c, w, h] of [[2, 2, 'red', 4, 5], [8, 3, 'sky', 4, 4], [2, 11, 'sun', 3, 4], [6, 10, 'violet', 5, 5], [3, 18, 'lawn', 4, 5], [9, 19, 'white', 3, 4]]) { box(p, x, y, w, h, (i, j) => col(c)[j === 0 ? 6 : i === w - 1 ? 3 : 5]); p.set(x + (w >> 1), y, GD[6]); } }, TB[1]);
const suits = (i, j, w, h) => { const k = Math.floor(i / 9), x = (i % 9) - 4, y = j - 7, red = k % 2; const on = k % 2 === 0 ? (Math.abs(x) + Math.abs(y + 1) < 4 || (Math.abs(x) < 1 && y > 0 && y < 5)) : (Math.abs(x) + Math.abs(y) < 4.5 && y > -3) || (Math.hypot(Math.abs(x) - 1.6, y + 2.5) < 2); return on ? (red ? col('red')[5] : INK) : CR[6]; };
const carpetF = (x, y) => { const i = x % 32, j = y % 32, d = Math.abs(i - 16) + Math.abs(j - 16); return d === 11 ? GD[3] : d < 3 ? GD[4] : d < 11 ? step(GP, 0.3 + (((x + y) & 1) ? 0.02 : -0.02)) : step(RD, 0.34 + (((x + y) & 1) ? 0.02 : -0.02) + (nz(x, y, 30, 4) - 0.5) * 0.05); };
build('corner', s, { title: '게임코너', floorR: RD, wallR: DU, floor: carpetF, wallF: wallFace({ paper: (u, v) => (u % 20 === 10 && v % 12 === 6 ? GD[4] : step(blend(DU, GP, 0.5), 0.44 + (u % 20 < 10 ? 0.03 : 0) - v * 0.002)), dado: TB, trim: GD, split: 38 }), json: () => ({ gloom: 0.22 }),
  after: S => {
    // the counter and what stands behind it
    for (const [x, y] of cellsOf(s, 'e')) stand1(S, counterV(TB, CR, GD), x, y); for (const [x, y, n] of runsOf(s, 'c')) stand1(S, counter(n, TB, CR, GD), x, y, n);
    hang(S, frame(40, 22, bracket, IR), 9, 2, 18, { n: 3, dx: -2 }); hang(S, prizes, 12, 2, 16, { dx: 1 }); hang(S, frame(38, 16, suits, GD), 13, 2, 20, { n: 3, dx: 2 }); glow(S, 12.5, 2.8, 56, 12, GL[6], 0.14);
    S.lights.push([S.px(10) + 8, S.py(2) + 4, 30, 40, 0.3, 0], [S.px(14) + 8, S.py(2) + 4, 30, 36, 0.24, 1], [S.px(12) + 8, S.py(2) + 4, 26, 24, 0.2, 1]);
    // the consoles, a plant, the drinks machines along the back wall
    stand1(S, cabinet(blend(VI, IR, 0.4), (i, j) => ((i + j) % 3 ? NE[5] : NE[6]), { h: 31 }), 0, 2); stand1(S, cabinet(blend(SK, IR, 0.5), (i, j) => (j % 2 ? GL[5] : GL[6]), { h: 31 }), 1, 2); stand1(S, plant('leaf', TB, 3, 26, 14), 2, 2);
    cellsOf(s, 'V').forEach(([x, y], k) => { stand1(S, vend([col('red'), SK, col('lawn')][k], k), x, y); S.lights.push([S.px(x) + 8, S.py(y) + 10, 14, 20, 0.2, 0]); });
    S.lights.push([S.px(1), S.py(2) + 10, 16, 30, 0.3, 0]);
    // the machines: slots, arcade cabinets, the mahjong tables
    cellsOf(s, 'S').forEach(([x, y], k) => { stand1(S, slot(k), x, y, 1, { dx: 1 }); if (k % 2 === 0) S.lights.push([S.px(x) + 16, S.py(y) + 4, 16, 26, 0.22, 1]); });
    cellsOf(s, 'A').forEach(([x, y], k) => { stand1(S, arcade([blend(SK, IR, 0.4), blend(VI, IR, 0.3), blend(NE, IR, 0.5), blend(col('orange'), IR, 0.3)][(k + (y & 1)) % 4], k), x, y); if (k % 2 === 0) S.lights.push([S.px(x) + 16, S.py(y) + 4, 16, 26, 0.24, 0]); });
    for (const [x, y] of cellsOf(s, 'M')) stand1(S, mahjong, x, y);
    // the tables
    stand1(S, roulette, 14, 8, 2, { shade: 0.44 }); stand1(S, dice, 18, 8, 2, { shade: 0.44 }); S.lights.push([S.px(15), S.py(7), 26, 46, 0.3, 1], [S.px(19), S.py(7), 26, 46, 0.3, 1]);
    // the corner to rest in: sofas before their planter, a plant
    for (const [x, y, n] of runsOf(s, 'h')) stand1(S, hedge(n), x, y, n); for (const [x, y, n] of runsOf(s, 's')) stand1(S, sofa(n, RD, GD), x, y, n); for (const [x, y] of cellsOf(s, 'p')) stand1(S, plant('lawn', TB, 5, 26, 14), x, y);
    // lights on the walls
    hang(S, seven(col('red')), 2, 2, 34, { n: 2, dx: 8 }); hang(S, starN(GL), 5, 2, 36, { dx: -6 }); hang(S, starN(SK), 8, 2, 32); hang(S, starN(VI), 16, 2, 30, { n: 2 }); hang(S, seven(GD), 18, 2, 36, { n: 3, dx: 8 });
    for (const [x, k] of [[3, 1], [8, 0], [16.5, 0], [19.5, 1]]) S.lights.push([S.px(x) + 8, S.py(2) + 4, 40, 30, 0.26, k]);
    paint(S, 10, 4.4, 4, 4.4, rug(blend(RD, GD, 0.2), GD, { edge: 2 })); exitMat(S, s, GD);
    for (const [x, y] of [[2.5, 5], [7.5, 5], [15, 6], [19, 6], [12, 3], [1, 2]]) S.fx.push(['glint', S.px(x) + 4, S.py(y) + 2, 14, 0.6]);
  } });
void line; void frame;
