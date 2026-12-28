// 게임코너, laid out for THIS game's own Game Corner (owner's call, 2026-12: the room was Emerald's with new art; now the plan itself is ours). Read from the door northwards:
// the lobby rug in the middle aisle; west of it the slot hall (two rows of four machines, played from the south) and the mahjong machines; along the back wall, from the west, the two consoles
// (게임기, 퍼즐 게임기) and the arcade cabinets, then one long counter with its three windows (배틀 토토 under the broadcast screens, the card dealer, the prize exchange with the capsule machine at
// its end; the clerks stand inside it), the drinks machines; east of the aisle the two tables (roulette, dice: three cells wide and two deep, the dealer behind each, players before it);
// in the south-east corner the sofas to rest on. A dark navy hall with brass, like its front outside (fronts.mjs HALL); what glows is the machines, the screens and the signs.
import { B, blend, box, build, cabinet, cellsOf, col, counter, counterV, exitMat, frame, glow, hang, INK, line, mix, nz, paint, pic, plant, room, rug, runsOf, sofa, stand1, step, wallFace } from '../indoor.mjs';
const DU = col('dusk'), GP = col('grape'), GD = col('gold'), RD = blend(blend(col('navy'), col('dusk'), 0.45), col('grape'), 0.25), WN = blend(col('red'), col('grape'), 0.55), BR = col('brass'), WH = col('white'), CR = col('cream'), TB = blend(col('timber'), col('grape'), 0.35), FE = blend(col('lawn'), col('jade'), 0.4), ST = col('stone'), IR = col('iron'), GL = col('glow'), NE = col('neon'), SK = col('sky'), VI = col('violet'), LF = col('leaf');
const s = room([
  '##########################',
  '##########################',
  'pGG.AAAApe__________eK.VVp',
  '.........cccccccccccc.....',
  '..........................',
  '..........................',
  '.SSSS..MM.................',
  '...............RRR..DDD...',
  '...............RRR..DDD...',
  '.SSSS.....................',
  '..........................',
  '..........................',
  '..................pssssp..',
  '..........................',
  '..........................'], [[12, 14], [13, 14]], 'MAP_MAUVILLE_CITY', 5);
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
const SYM = [col('red')[5], GD[5], col('lawn')[5], SK[5], WH[6], VI[5]];
/** a slot machine: lights on its head, the three reels, the buttons, the tray; its lever at the side */
const slot = k => slotBody(pic(15, 27, p => { box(p, 0, 0, 13, 4, (i, j) => (j === 0 ? GD[6] : (i + k) % 3 === 0 && j === 2 ? WH[6] : GD[j === 3 ? 2 : 4])); box(p, 0, 4, 13, 10, (i, j) => step(RD, 0.62 - j * 0.02 - (i > 10 ? 0.1 : 0)));
  box(p, 1, 6, 11, 6, (i, j) => (i === 0 || j === 0 || i === 10 || j === 5 ? GD[3] : i % 3 === 0 ? ST[3] : j === 2 || j === 3 ? SYM[(Math.floor(i / 3) * 2 + k + (j & 1)) % 6] : WH[6])); box(p, 0, 14, 13, 3, (i, j) => (j === 0 ? GD[6] : j === 2 ? GD[2] : i % 4 === 1 ? [col('red')[5], SK[5], col('lawn')[5]][(i >> 2) % 3] : GD[4]));
  box(p, 0, 17, 13, 10, (i, j) => (j > 7 ? RD[0] : i > 2 && i < 10 && j > 2 && j < 6 ? INK : step(RD, 0.4 - j * 0.02))); box(p, 13, 9, 1, 8, () => ST[4]); box(p, 13, 6, 2, 3, (i, j) => BR[j === 0 ? 6 : 4]); }));
function slotBody(p) { const q = B.upright(p, { head: [0, 4], face: [4, 10], deck: [14, 3], base: [17, 10], w: 13 }, RD, 0), f = q.mesh; q.mesh = () => { const m = f(); m.box(7, -3, 11, 1.2, 1.2, 8, B.mat(ST, 0.7)); B.drum(m, 7.6, -3.6, 18.6, 21.6, 1.7, B.mat(col('red'), 0.66), col('red'), 6); return m; }; return q; }
/** an arcade cabinet: its screen alight */
const arcade = (R, k) => cabinet(R, (i, j) => { const C = [SK, NE, VI, GL][k % 4]; return (i * 3 + j * 5 + k) % 7 === 0 ? WH[6] : j > 4 ? C[3] : (i + j + k) % 4 === 0 ? C[6] : C[4]; }, { h: 28, top: blend(R, WH, 0.2), side: blend(R, INK ? col('coal') : R, 0.4) });
/** an electric mahjong table: tiles standing in a row, the screen behind */
const mahjong = pic(14, 22, p => { box(p, 0, 0, 14, 5, (i, j) => (i === 0 || j === 0 || i === 13 ? IR[4] : (i + j) % 3 ? FE[3] : FE[5])); box(p, 0, 5, 14, 8, (i, j) => (i === 0 || i === 13 ? TB[4] : step(FE, 0.56 - j * 0.02))); for (let i = 2; i < 12; i += 2) box(p, i, 8, 1, 3, (a, b) => (b === 0 ? WH[6] : CR[5]));
  box(p, 0, 13, 14, 9, (i, j) => (j === 0 ? TB[5] : j > 6 ? TB[0] : TB[i % 7 === 0 ? 1 : 2])); });
/** a drinks machine: a lit window of cans, the hatch below */
const vend = (R, k) => B.boxed(pic(14, 33, p => { box(p, 0, 0, 14, 4, (i, j) => step(R, 0.84 - j * 0.03)); box(p, 0, 4, 14, 29, (i, j) => step(R, 0.56 - j * 0.006 - (i > 11 ? 0.1 : 0))); box(p, 1, 6, 9, 15, (i, j) => (i === 0 || j === 0 || i === 8 || j === 14 ? ST[2] : j % 5 === 4 ? ST[4] : i % 2 ? col(['red', 'sun', 'sky', 'lawn', 'orange', 'white'][(i + j * 2 + k) % 6])[5] : blend(SK, WH, 0.5)[6]));
  box(p, 11, 8, 2, 6, (i, j) => (j % 2 ? GL[5] : ST[2])); box(p, 2, 24, 8, 4, (i, j) => (j === 0 ? ST[5] : INK)); box(p, 0, 31, 14, 2, () => R[0]); }), 4, 11);
/** a table three cells wide and two deep: its top is drawn as deep as two rows of floor look from here (a row of floor is 10.7 px on the screen, a picture stands at its full height: drawn 32 px deep the
 *  top would stand like a board and hide whoever is behind the table), the front face under it */
const TW = 46, TOP = 21, tableOf = (C, f, more) => B.boxed(pic(TW, TOP + 12, p => { box(p, 0, 0, TW, TOP, (i, j) => (i < 2 || j < 2 || i > TW - 3 || j > TOP - 3 ? (i === 0 || j === 0 ? GD[5] : TB[4]) : step(C, 0.5 + (((i + j) & 1) ? 0.03 : -0.03))));
  box(p, 0, TOP, TW, 12, (i, j) => (j === 0 ? TB[1] : j === 2 ? GD[4] : j > 9 ? TB[0] : TB[i % 15 === 0 ? 1 : 3])); f(p); }), TOP, 30, { more });
const chips = (m, h, list) => { for (const [x, y, n, c] of list) B.drum(m, x, y, h, h + n * 1.3, 1.7, (a, b) => B.fill(a, b, (i, j) => (i % 4 === 0 ? WH[6] : col(c)[j % 2 ? 3 : 5])), col(c), 8); };
/** the roulette table: the wheel at its head, the betting cloth before it */
const roulette = tableOf(FE, p => { for (let j = -5; j <= 5; j++) for (let i = -8; i <= 8; i++) { const d = Math.hypot(i, j * 1.55), a = Math.floor(((Math.atan2(j * 1.55, i) + Math.PI) / (Math.PI * 2)) * 14); if (d < 8.4) p.set(12 + i, 10 + j, d > 7.3 ? GD[4] : d > 4.4 ? (a === 0 ? col('lawn')[4] : a % 2 ? WN[4] : col('coal')[1]) : d > 3.5 ? GD[5] : d > 1.3 ? TB[5 - (i > 0 ? 2 : 0)] : GD[6]); } p.set(16, 8, WH[6]);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) box(p, 24 + c * 3, 5 + r * 4, 2, 3, () => (r === 2 ? GD[c % 2 ? 4 : 5] : (r + c) % 2 ? WN[4] : col('coal')[1])); }, (m, h) => { m.lathe(B.fill(60, 5, (i, j) => (j < 2 ? GD[6 - j] : TB[4])), -10.5, -15.5, [[8.8, h], [9.2, h + 2.6], [7.4, h + 2.6]], { n: 16 }); B.drum(m, -10.5, -15.5, h, h + 4, 1.1, B.mat(GD, 0.7), GD, 6); for (let k = 0; k < 4; k++) { const a = k * 1.57; m.box(-10.5 + Math.cos(a) * 2 - 1, -15.5 + Math.sin(a) * 2 + 0.5, h + 2.4, 2, 1, 1, B.mat(GD, 0.8)); } chips(m, h, [[20, -5, 3, 'red'], [16, -5, 2, 'sky'], [20, -25, 5, 'gold'], [15.6, -25, 4, 'violet'], [11, -25, 3, 'red']]); });
/** the dice table: three dice under a glass dome, the betting cloth */
const dice = tableOf(blend(FE, SK, 0.35), p => { for (const [x, y] of [[8, 8], [13, 6], [12, 11]]) box(p, x, y, 4, 4, (i, j) => (i === 0 || j === 0 ? WH[6] : (i === 2 && j === 2) || (i === 1 && j === 3 && x > 10) || (i === 3 && j === 1 && x > 10) ? WN[4] : CR[5]));
  for (let j = -5; j <= 5; j++) for (let i = -8; i <= 8; i++) { const d = Math.hypot(i, j * 1.55); if (d < 8.4 && d > 7.3) p.set(12 + i, 10 + j, i + j < -5 ? WH[6] : SK[5]); }
  box(p, 24, 4, 9, 5, (i, j) => (i === 0 || j === 0 || i === 8 || j === 4 ? GD[5] : WN[4])); box(p, 34, 4, 9, 5, (i, j) => (i === 0 || j === 0 || i === 8 || j === 4 ? GD[5] : col('coal')[1])); for (let c = 0; c < 5; c++) box(p, 24 + c * 4, 12, 3, 4, (i, j) => (j === 0 ? GD[5] : [SK, VI, GL][c % 3][4])); }, (m, h) => { m.lathe(B.fill(60, 5, (i, j) => (j < 2 ? GD[6 - j] : SK[4])), -10.5, -15.5, [[8.4, h], [8.8, h + 2], [7.4, h + 2]], { n: 16 }); const die = q => (a, b) => B.fill(a, b, (i, j) => ((i === 1 && j === 1) || (q && i === 2 && j === 2) ? WN[3] : WH[6])); m.box(-15, -13, h, 4, 4, 4, die(0)); m.box(-9, -12, h, 4, 4, 4, die(1)); m.box(-11.6, -17.6, h, 4, 4, 4, die(1)); chips(m, h, [[20, -5, 4, 'gold'], [16, -5, 3, 'red'], [20, -26, 3, 'sky'], [15.6, -26, 5, 'violet']]); });
/** the capsule machine: a glass globe of capsules on a brass body, the chute below */
const capsule = pic(14, 30, p => { for (let j = 0; j < 14; j++) for (let i = 0; i < 14; i++) { const d = Math.hypot(i - 6.5, j - 7); if (d < 7) p.set(i, j, d > 6 ? ST[5] : (i * 5 + j * 3) % 7 < 3 ? [WN, SK, GD, VI, FE][(i + j * 2) % 5][5] : d < 3 && i < 6 ? WH[6] : blend(SK, WH, 0.6)[5]); }
  box(p, 1, 13, 12, 17, (i, j) => (j === 0 ? BR[6] : j > 14 ? BR[1] : i === 0 ? BR[5] : i === 11 ? BR[2] : BR[3])); box(p, 4, 16, 6, 4, (i, j) => (i === 0 || j === 0 ? BR[1] : i === 3 && j === 2 ? ST[6] : BR[5])); box(p, 3, 23, 8, 4, (i, j) => (j === 0 ? BR[5] : INK)); });
/** a planter four cells long: clipped shrubs in a box (mv 3) */
const hedge = n => { const p = pic(n * 16 - 2, 22, q => { box(q, 0, 12, q.w, 10, (i, j) => (j === 0 ? TB[5] : j > 7 ? TB[0] : TB[i % 16 === 15 ? 1 : 3])); for (let i = 0; i < q.w; i++) { const h = Math.round(9 + Math.sin(i * 0.42) * 2 + Math.sin(i * 1.3) * 1); for (let j = 0; j < h; j++) q.set(i, 12 - j, LF[Math.max(1, Math.min(6, Math.round(2.6 + (j / h) * 2.6 + (nz(i * 4, j * 4, 6, 3) - 0.5) * 2.4)))]); } }); p.mv = 3; return p; };
/** signs of light on the wall: sevens, a star, a pair of dice */
const neon = (w, h, f) => { const p = pic(w, h, p => { box(p, 0, 0, w, h, (i, j) => f(i, j) || mix(DU[1], INK, 0.4)); }, DU[0]); return process.env.HD ? B.own(p, m => m.box(-w / 2, 1, 0, w, 2, h, (a, b, s) => (s === 's' ? B.fill(a, b, (i, j) => { const c = f(i, j); return c ? B.glow(c) : mix(DU[1], INK, 0.4); }) : B.mat(BR, 0.5)(a, b, s))), 0) : p; };
const seven = (C) => neon(31, 15, (i, j) => { const x = (i - 2) % 10, y = j - 3; return i > 1 && x < 7 && y >= 0 && y < 9 && (y < 2 || (x === 5 - Math.floor((y - 2) / 2) || x === 6 - Math.floor((y - 2) / 2))) ? C[y < 1 ? 6 : 5] : 0; });
const starN = C => neon(15, 15, (i, j) => { const x = Math.abs(i - 7), y = Math.abs(j - 7); return x + y < 3 || (x === 0 && y < 7) || (y === 0 && x < 7) || (x === y && x < 4) ? C[x + y < 2 ? 6 : x + y < 5 ? 5 : 4] : 0; });
const bracket = (i, j, w, h) => { const D = blend(col('navy'), col('sea'), 0.3); if (j === 1 || j === h - 2) return 0 || D[3]; const c = Math.floor(i / 9), y = j - 2; if (i % 9 < 6 && c < 3 && y % (4 << c) === (1 << c) + c) return [SK, GL, col('red')][c][5]; if (c === 3 && Math.abs(y - h / 2 + 2) < 3 && i % 9 < 6) return GD[6]; return D[2]; };
const prizes = pic(14, 24, p => { box(p, 0, 0, 14, 24, (i, j) => (i === 0 || i === 13 || j % 8 === 7 ? TB[5] : mix(DU[1], INK, 0.3))); for (const [x, y, c, w, h] of [[2, 2, 'red', 4, 5], [8, 3, 'sky', 4, 4], [2, 11, 'sun', 3, 4], [6, 10, 'violet', 5, 5], [3, 18, 'lawn', 4, 5], [9, 19, 'white', 3, 4]]) { box(p, x, y, w, h, (i, j) => col(c)[j === 0 ? 6 : i === w - 1 ? 3 : 5]); p.set(x + (w >> 1), y, GD[6]); } }, TB[1]);
const suits = (i, j, w, h) => { const k = Math.floor(i / 9), x = (i % 9) - 4, y = j - 7, red = k % 2; const on = k % 2 === 0 ? (Math.abs(x) + Math.abs(y + 1) < 4 || (Math.abs(x) < 1 && y > 0 && y < 5)) : (Math.abs(x) + Math.abs(y) < 4.5 && y > -3) || (Math.hypot(Math.abs(x) - 1.6, y + 2.5) < 2); return on ? (red ? col('red')[5] : INK) : CR[6]; };
const carpetF = (x, y) => { const i = x % 32, j = y % 32, d = Math.abs(i - 16) + Math.abs(j - 16); return d === 11 ? BR[3] : d < 2 ? BR[4] : d < 11 ? step(RD, 0.4 + (((x + y) & 1) ? 0.02 : -0.02)) : step(RD, 0.3 + (((x + y) & 1) ? 0.02 : -0.02) ); };
// ---- the HD look: the same pieces as bodies (hd/body.mjs)
B.boxed(mahjong, 13, 14, { more: (m, h) => { for (let i = 0; i < 5; i++) for (const y of [-2.4, -11]) m.box(-5.4 + i * 2.2, y, h, 1.8, 1.2, 2.8, B.mat(WH, 0.86)); m.box(-1.4, -6, h, 2.8, 2.8, 1.2, B.mat(GD, 0.6)); } }); B.faced(prizes, 6, TB);
B.own(capsule, m => { const F = B.rows(capsule, 13, 17, 2, 12), t = B.fill(40, 14, (i, j) => { const a = i >> 2, b = j >> 2; return (i + b) % 4 === 3 || j % 4 === 3 ? blend(SK, WH, 0.6)[5] : [WN, SK, GD, VI, FE][(a * 3 + b * 2) % 5][(i & 3) === 0 ? 6 : 5]; }); m.box(-6, 0, 0, 12, 12, 16, (a, b, s) => (s === 's' ? F : B.mat(BR, 0.5)(a, b, s))); m.lathe(t, 0, -6, [[4, 16], [6.4, 18.5], [7, 22], [6, 26], [3.4, 28.6]], { n: 12 }); B.drum(m, 0, -6, 28, 30, 4, B.mat(BR, 0.66), BR, 12, 3); }, 0);
build('corner', s, { title: '게임코너', floorR: RD, wallR: DU, floor: carpetF, wallF: wallFace({ paper: (u, v) => (u % 20 === 10 && v % 12 === 6 ? BR[4] : step(blend(DU, col('navy'), 0.55), 0.4 + (u % 20 < 10 ? 0.03 : 0) - v * 0.002)), dado: TB, trim: BR, split: 38 }), json: () => ({ gloom: 0.22 }),
  after: S => {
    // the counter, its three windows and what hangs behind each: the broadcast screens (토토), the suits (cards), the prize shelves; the capsule machine at its end
    for (const [x, y] of cellsOf(s, 'e')) stand1(S, counterV(TB, CR, BR), x, y); for (const [x, y, n] of runsOf(s, 'c')) stand1(S, counter(n, TB, CR, BR), x, y, n);
    hang(S, frame(40, 22, bracket, IR), 10, 2, 18, { n: 3 }); hang(S, frame(38, 16, suits, BR), 13, 2, 20, { n: 4 }); hang(S, prizes, 17, 2, 16, { dx: 0 }); hang(S, prizes, 18, 2, 16); hang(S, prizes, 19, 2, 16);
    glow(S, 11.5, 2.8, 40, 12, SK[6], 0.12); glow(S, 18.5, 2.8, 40, 12, GL[6], 0.12);
    S.lights.push([S.px(11) + 8, S.py(2) + 4, 30, 40, 0.3, 0], [S.px(14) + 16, S.py(2) + 4, 30, 36, 0.24, 1], [S.px(18) + 8, S.py(2) + 4, 26, 30, 0.22, 1]);
    for (const [x, y] of cellsOf(s, 'K')) { stand1(S, capsule, x, y); S.lights.push([S.px(x) + 8, S.py(y) + 8, 18, 20, 0.24, 1]); }
    // the back wall's west end: the two consoles, the arcade cabinets; its east end: the drinks machines
    cellsOf(s, 'G').forEach(([x, y], k) => stand1(S, k ? cabinet(blend(SK, IR, 0.5), (i, j) => (j % 2 ? GL[5] : GL[6]), { h: 31 }) : cabinet(blend(VI, IR, 0.4), (i, j) => ((i + j) % 3 ? NE[5] : NE[6]), { h: 31 }), x, y)); S.lights.push([S.px(2), S.py(2) + 10, 16, 30, 0.3, 0]);
    cellsOf(s, 'A').forEach(([x, y], k) => { stand1(S, arcade([blend(SK, IR, 0.55), blend(VI, IR, 0.5), blend(NE, IR, 0.6), blend(BR, IR, 0.5)][k % 4], k), x, y); if (k % 2 === 0) S.lights.push([S.px(x) + 16, S.py(y) + 8, 16, 26, 0.24, 0]); });
    cellsOf(s, 'V').forEach(([x, y], k) => { stand1(S, vend([blend(WN, IR, 0.3), blend(SK, IR, 0.4)][k], k), x, y); S.lights.push([S.px(x) + 8, S.py(y) + 10, 14, 20, 0.2, 0]); });
    // the slot hall: two rows of four, each played from the south; the mahjong machines
    cellsOf(s, 'S').forEach(([x, y], k) => { stand1(S, slot(k), x, y, 1, { dx: 1 }); if (k % 2 === 0) S.lights.push([S.px(x) + 16, S.py(y) + 4, 16, 26, 0.22, 1]); });
    for (const [x, y] of cellsOf(s, 'M')) stand1(S, mahjong, x, y);
    // the tables (the dealer stands behind each)
    stand1(S, roulette, 15, 8, 3, { shade: 0.44 }); stand1(S, dice, 20, 8, 3, { shade: 0.44 }); S.lights.push([S.px(16) + 8, S.py(7), 26, 50, 0.3, 1], [S.px(21) + 8, S.py(7), 26, 50, 0.3, 1]);
    // the corner to rest in: the sofas, a plant at each end, a rug before them
    for (const [x, y, n] of runsOf(s, 's')) stand1(S, sofa(n, WN, BR), x, y, n); cellsOf(s, 'p').forEach(([x, y], k) => stand1(S, plant(k % 2 ? 'lawn' : 'leaf', TB, 3 + k * 2, 26, 14), x, y));
    paint(S, 14, 5.7, 10, 4.2, rug(blend(WN, RD, 0.7), BR, { edge: 1 })); paint(S, 0.6, 5.7, 4.8, 5, rug(blend(GP, RD, 0.75), BR, { edge: 1 }));
    paint(S, 19, 13, 4, 1.3, rug(blend(WN, RD, 0.4), BR, { edge: 1 }));
    // signs of light on the walls: over the slot hall's side, the arcade, the far east
    hang(S, seven(BR), 0, 2, 36, { n: 2, dx: 4 }); hang(S, starN(SK), 4, 2, 36, { n: 2 }); hang(S, starN(VI), 6, 2, 36, { n: 2 }); hang(S, starN(GL), 8, 2, 34); hang(S, seven(GD), 22, 2, 36, { n: 3, dx: 8 });
    for (const [x, k] of [[1.5, 1], [5.5, 0], [8, 1], [23.5, 0]]) S.lights.push([S.px(x) + 8, S.py(2) + 4, 40, 30, 0.26, k]);
    // the lobby: a long rug up the middle aisle from the door
    paint(S, 11, 9.6, 4, 4, rug(blend(WN, RD, 0.55), BR, { edge: 2 })); exitMat(S, s, BR);
    for (const [x, y] of [[2.5, 6], [3.5, 9], [16, 7], [21, 7], [14, 3], [5, 2], [21, 2]]) S.fx.push(['glint', S.px(x) + 4, S.py(y) + 2, 14, 0.6]);
  } });
void line; void frame; void hedge; void GP; void LF;
