// 도감 연구소 (the 2026-12 remake: a room for what the lab does in this game: the dex and the quiz). The big survey screen in the middle of the back wall with the researcher before it, book
// cases to its west and a window to its east; the researcher's work table in the west; two glass cases of finds on the floor (things people stop to look at); in the east the quiz corner: the
// assistant's desk with its bell and question cards, served across it. Who stands where is written in ui/screens/TownLobby.tsx by these cells.
import { B, blend, books, box, build, cellsOf, col, exitMat, frame, glow, hang, INK, paint, pic, plain, plant, room, rug, runsOf, screen, stand1, step, tiles, wallFace, window } from '../indoor.mjs';
const JD = blend(col('jade'), col('stone'), 0.35), WH = col('white'), ST = col('stone'), WD = blend(col('wood'), col('cream'), 0.2), GL = col('glow'), SK = col('sky'), PL = col('plaster'), BR = col('brass');
const s = room([
  '#############',
  '#############',
  '.............',
  '.............',
  '.tt..........',
  '........eeqq.',
  '...ee........',
  '.............',
  '.............',
  'p...........p'], [[6, 9], [5, 9], [7, 9]], 'MAP_MAUVILLE_CITY', 4);
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
/** the work table, two cells: a microscope, flasks, a sample tray, papers */
const bench = pic(30, 21, p => { box(p, 0, 0, 30, 10, (i, j) => step(WH, 0.86 - j * 0.012 - ((i + j * 2) % 23 === 0 ? 0.08 : 0))); box(p, 0, 10, 30, 2, (i, j) => ST[j ? 2 : 4]); box(p, 0, 12, 30, 9, (i, j) => (i % 15 === 0 ? ST[1] : j > 6 ? ST[1] : step(ST, 0.5 - j * 0.02)));
  box(p, 2, 2, 7, 6, (i, j) => (i === 0 || j === 0 ? WH[6] : (i + j) % 3 ? col('cream')[6] : ST[4])); box(p, 12, 0, 5, 7, (i, j) => (j < 2 ? ST[2] : j < 5 ? (i === 2 ? ST[5] : 0) : ST[i === 0 ? 5 : 3])); box(p, 11, 7, 7, 2, (i, j) => ST[j ? 1 : 4]);
  for (const [x, c] of [[21, 'lawn'], [25, 'pink']]) { box(p, x, 1, 3, 3, () => WH[6]); box(p, x - 1, 4, 5, 4, (i, j) => (((i === 0 || i === 4) && j === 0) ? 0 : j < 1 ? WH[6] : col(c)[5])); } });
/** a glass case two cells wide: finds laid out on cloth (a coiled shell, a leaf, a feather, crystals), a brass rim */
const showcase = k => B.boxed(pic(30, 22, p => { const C = blend(JD, WH, 0.5); box(p, 0, 0, 30, 11, (i, j) => (i === 0 || j === 0 || i === 29 || j === 10 ? BR[j === 0 ? 6 : 3] : step(C, 0.72 - ((i + j) % 2) * 0.03 + ((i - j + 40) % 13 < 2 ? 0.14 : 0)))); box(p, 0, 11, 30, 11, (i, j) => (j === 0 ? BR[2] : j > 8 ? WD[0] : i % 15 === 0 ? WD[1] : step(WD, 0.56 - j * 0.02)));
  const spiral = (cx, cy) => { for (let a = 0; a < 26; a++) { const t = a / 26 * 9, r = 0.4 + t * 0.32; p.set(cx + Math.cos(t) * r, cy + Math.sin(t) * r * 0.7, a % 3 ? ST[6] : ST[3]); } }, leaf = (cx, cy, R) => { for (let i = -3; i <= 3; i++) for (let j = -1; j <= 1; j++) if (Math.abs(i) + Math.abs(j) * 2 < 4) p.set(cx + i, cy + j, R[j === 0 ? 3 : 5]); }, gem = (cx, cy, R) => { for (let j = 0; j < 4; j++) for (let i = -1; i <= 1; i++) if (j > 0 || i === 0) p.set(cx + i, cy - 3 + j, R[i < 0 ? 6 : j === 3 ? 3 : 5]); };
  if (k) { spiral(6, 5); leaf(15, 5, col('lawn')); gem(23, 7, SK); gem(26, 6, col('violet')); } else { gem(5, 7, col('sun')); gem(8, 6, col('red')); spiral(15, 5); leaf(24, 4, col('orange')); leaf(23, 7, col('leaf')); } }), 11, 14);
/** the quiz desk, two cells: a bell, a stack of question cards, a lamp */
const quiz = pic(30, 21, p => { const T = blend(JD, WH, 0.3); box(p, 0, 1, 30, 8, (i, j) => step(T, 0.8 - j * 0.02)); box(p, 0, 9, 30, 1, () => BR[4]); box(p, 0, 10, 30, 11, (i, j) => (j > 8 ? JD[0] : i === 0 || i === 29 ? JD[1] : step(JD, 0.56 - j * 0.02)));
  for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) { const q = ['.###.', '#...#', '...#.', '..#..', '..#..', '.....', '..#..'][j][i]; if (q === '#') p.set(12 + i, 12 + j, WH[6]); }
  for (let j = 0; j < 5; j++) for (let i = -3; i <= 3; i++) if (Math.abs(i) <= 1 + j * 0.6) p.set(6 + i, 2 + j, BR[i < 0 ? 6 : 4]); p.set(6, 1, BR[6]); box(p, 3, 7, 7, 1, () => BR[2]);
  for (let k = 0; k < 3; k++) box(p, 17 + k, 5 - k, 8, 3, (i, j) => (i === 0 || j === 0 ? WH[6] : [col('sun'), SK, col('pink')][k][5])); });
const survey = (i, j, w, h) => { const bar = [5, 9, 6, 12, 8, 14, 10, 7, 13][Math.floor(i / 5) % 9]; if (j === h - 2 || i === 1) return GL[6]; if (i % 5 > 0 && i % 5 < 4 && h - 2 - j <= bar && j < h - 2) return col(['lawn', 'sky', 'sun'][Math.floor(i / 5) % 3])[5]; return blend(col('navy'), col('sea'), 0.3)[2]; };
// ---- the HD look: the same pieces as bodies (hd/body.mjs)
B.boxed(bench, 11, 14); B.boxed(quiz, 9, 14);
build('house1', s, { title: '도감 연구소', floorR: PL, wallR: JD, floor: tiles(blend(PL, JD, 0.12), blend(PL, JD, 0.3), { k: 0.8, joint: blend(PL, JD, 0.5)[3] }), wallF: wallFace({ paper: plain(blend(PL, JD, 0.25), 0.82), dado: JD, trim: WH, split: 38 }),
  after: S => {
    paint(S, 4.5, 2.6, 4, 2, rug(blend(JD, SK, 0.3), JD, { edge: 2 }), 0, 0); paint(S, 9.6, 5.9, 2.8, 1.5, rug(blend(col('sun'), WH, 0.4), BR, { edge: 1 }), 0, 0);
    // the back wall: book cases, the survey screen (its light on the floor), a chart, a window
    hang(S, books(2, WD, 3, 4), 0, 2, 0, { n: 2 }); hang(S, books(1, WD, 5, 4), 2, 2, 0);
    hang(S, screen(56, 28, survey), 5, 2, 14, { n: 3, dx: 8 }); glow(S, 7, 2.9, 40, 12, GL[6], 0.18); S.lights.push([S.px(6) + 16, S.py(2) + 4, 26, 46, 0.26, 0]);
    hang(S, frame(12, 14, (i, j) => (Math.hypot(i - 4.5, j - 5.5) < 4 ? col('lawn')[4 + ((i + j) & 1)] : col('cream')[6]), WD), 3, 2, 26, { dx: 4 }); hang(S, window(22, 18, WH, SK), 10, 2, 20, { n: 2 }); glow(S, 11, 3.3, 24, 16, SK[6], 0.22); hang(S, books(1, WD, 8, 4), 12, 2, 0);
    for (const [x, y, n] of runsOf(s, 't')) stand1(S, bench, x, y, n, { shade: 0.4 });
    runsOf(s, 'e').forEach(([x, y, n], k) => { stand1(S, showcase(k), x, y, n, { shade: 0.4 }); S.lights.push([S.px(x) + 16, S.py(y) + 6, 12, 22, 0.18, 1]); });
    for (const [x, y, n] of runsOf(s, 'q')) stand1(S, quiz, x, y, n, { shade: 0.4 });
    for (const [x, y] of cellsOf(s, 'p')) stand1(S, plant('leaf', col('terra'), x + 2, 28, 14), x, y);
    exitMat(S, s, JD); for (const [x, y] of [[4, 6], [8, 5], [10, 7], [3, 6]]) S.fx.push(['glint', S.px(x) + 8, S.py(y) + 2, 8, 0.4]);
  } });
void INK;
