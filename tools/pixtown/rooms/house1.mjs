// 도감 연구소: the research room. The work table in the middle (instruments, papers, a sample tray), built-in book cases and the big survey screen in the back wall, a window, a plant in each
// front corner. Cells as the game knows them (tools/pixtown/indoor.mjs).
import { blend, books, box, build, cellsOf, col, exitMat, frame, glow, hang, line, paint, pic, plain, plant, room, rug, screen, stand1, step, tiles, wallFace, window, nz } from '../indoor.mjs';
const JD = blend(col('jade'), col('stone'), 0.35), WH = col('white'), ST = col('stone'), WD = blend(col('wood'), col('cream'), 0.2), GL = col('glow'), SK = col('sky'), PL = col('plaster');
const s = room([
  '###########',
  '###########',
  '...........',
  '...........',
  '.....tT....',
  '.....TT....',
  '...........',
  'p.........p'], [[3, 7], [4, 7]], 'MAP_MAUVILLE_CITY', 4);
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
/** the work table: two cells by two; a microscope, flasks, a sample tray, papers */
const bench = pic(30, 38, p => { box(p, 0, 0, 30, 24, (i, j) => step(WH, 0.86 - j * 0.006 - ((i + j * 2) % 23 === 0 ? 0.08 : 0))); box(p, 0, 24, 30, 2, (i, j) => ST[j ? 2 : 4]); box(p, 0, 26, 30, 12, (i, j) => (i % 15 === 0 ? ST[1] : j > 9 ? ST[1] : step(ST, 0.5 - j * 0.02)));
  for (const x of [3, 18]) box(p, x, 29, 9, 5, (i, j) => (i === 0 || j === 0 ? ST[5] : ST[3]));
  box(p, 3, 3, 8, 6, (i, j) => (i === 0 || j === 0 ? WH[6] : (i + j) % 3 ? col('cream')[6] : ST[4]));                                                          // papers
  box(p, 13, 2, 5, 9, (i, j) => (j < 2 ? ST[2] : j < 6 ? (i === 2 ? ST[5] : 0) : ST[i === 0 ? 5 : 3])); box(p, 12, 10, 7, 2, (i, j) => ST[j ? 1 : 4]);          // a microscope
  for (const [x, c] of [[21, 'lawn'], [25, 'pink']]) { box(p, x, 3, 3, 3, () => WH[6]); box(p, x - 1, 6, 5, 4, (i, j) => (((i === 0 || i === 4) && j === 0) ? 0 : j < 1 ? WH[6] : col(c)[5])); }   // flasks
  box(p, 3, 13, 12, 8, (i, j) => (i === 0 || j === 0 || i === 11 || j === 7 ? ST[3] : (i % 4 === 2 && j % 3 === 2) ? col(['red', 'sun', 'sky'][(i + j) % 3])[5] : WH[5]));   // the sample tray
  box(p, 19, 14, 8, 6, (i, j) => (i === 0 || j === 0 ? ST[5] : j < 4 ? GL[4 + ((i + j) & 1)] : ST[3])); });
const survey = (i, j, w, h) => { const bar = [5, 9, 6, 12, 8, 14, 10][Math.floor(i / 5) % 7]; if (j === h - 2 || i === 1) return GL[6]; if (i % 5 > 0 && i % 5 < 4 && h - 2 - j <= bar && j < h - 2) return col(['lawn', 'sky', 'sun'][Math.floor(i / 5) % 3])[5]; return blend(col('navy'), col('sea'), 0.3)[2]; };
build('house1', s, { title: '도감 연구소', floorR: PL, wallR: JD, floor: tiles(blend(PL, JD, 0.12), blend(PL, JD, 0.3), { k: 0.8, joint: blend(PL, JD, 0.5)[3] }), wallF: wallFace({ paper: plain(blend(PL, JD, 0.25), 0.82), dado: JD, trim: WH, split: 38 }),
  after: S => {
    paint(S, 4, 3.6, 4, 3, rug(blend(JD, SK, 0.3), JD, { edge: 2 }), 0, 0);
    hang(S, books(2, WD, 3, 4), 0, 2, 0, { n: 2 }); hang(S, books(1, WD, 5, 4), 2, 2, 0);
    hang(S, screen(40, 26, survey), 4, 2, 14, { n: 3, dx: 0 }); glow(S, 5.5, 2.9, 30, 12, GL[6], 0.16); S.lights.push([S.px(5) + 8, S.py(2) + 4, 24, 40, 0.24, 0]);
    hang(S, window(20, 18, WH, SK), 7, 2, 20, { n: 2 }); glow(S, 8, 3.3, 24, 16, SK[6], 0.22);
    hang(S, frame(12, 14, (i, j) => (Math.hypot(i - 4.5, j - 5.5) < 4 ? col('lawn')[4 + ((i + j) & 1)] : col('cream')[6]), WD), 3, 2, 24, { dx: 1 }); hang(S, books(1, WD, 8, 4), 10, 2, 0, { dx: -1 });
    stand1(S, bench, 5, 5, 2, { shade: 0.4 }); for (const [x, y] of cellsOf(s, 'p')) stand1(S, plant('leaf', col('terra'), x + 2, 28, 14), x, y);
    exitMat(S, s, JD); for (const [x, y] of [[2, 3], [8, 6], [6, 6]]) S.fx.push(['glint', S.px(x) + 8, S.py(y) + 8, 0, 0.4]);
  } });
void line; void nz;
