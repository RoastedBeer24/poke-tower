// 프렌들리숍: the shop on the plaza's east street. The clerk's corner behind an L of counter in the north-west (the till on it), goods on the wall behind and all along the back wall, a block of
// display stands in the middle of the floor, more along the east wall. Cells as the game knows them (tools/pixtown/indoor.mjs).
import { blend, box, build, cellsOf, col, counter, counterV, exitMat, frame, glow, hang, mix, paint, pic, plant, room, rug, runsOf, shelf, stand, stand1, tiles, wallFace, window, plain, step, nz } from '../indoor.mjs';
const SK = col('sky'), WH = col('white'), ST = col('stone'), WD = blend(col('wood'), col('cream'), 0.25), BL = blend(col('sea'), col('sky'), 0.4), RD = col('red');
const s = room([
  '###########',
  '###########',
  '__v........',
  '__v.......e',
  'ccc...dd..e',
  '......dd..e',
  '......dd..e',
  '...........'], [[3, 7], [4, 7]], 'MAP_MAUVILLE_CITY', 3);
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
const till = p => { box(p, 3, 2, 8, 6, (i, j) => (j === 0 ? ST[6] : i === 7 ? ST[2] : j < 3 ? col('glow')[5] : ST[4])); box(p, 2, 8, 10, 3, (i, j) => ST[j === 0 ? 5 : 2]); };
const sale = (i, j, w, h) => (j < 4 ? RD[5] : (i + j) % 6 < 2 && j > 5 && j < h - 2 ? col('sun')[5] : WH[6]);
build('mart', s, { title: '프렌들리숍', floorR: WH, wallR: BL, floor: tiles(blend(WH, SK, 0.12), blend(WH, SK, 0.4), { k: 0.8, joint: blend(WH, SK, 0.5)[3] }), wallF: wallFace({ paper: plain(blend(WH, SK, 0.22), 0.86), dado: BL, trim: WH, split: 38 }),
  after: S => {
    // the clerk's corner: the counter's two arms, the till where you pay
    for (const [x, y] of cellsOf(s, 'v')) stand1(S, counterV(BL, WH, SK, y === 3 ? till : null), x, y); for (const [x, y, n] of runsOf(s, 'c')) stand1(S, counter(n, BL, WH, SK), x, y, n);
    // goods along the back wall, a window in it, the day's offers
    hang(S, shelf(2, WD, 3, undefined, 2), 0, 2, 12, { n: 2 }); for (const [x, k] of [[3, 5], [5, 7], [8, 9]]) hang(S, shelf(2, WD, k, undefined, 3), x, 2, 3, { n: 2 });
    hang(S, window(18, 16, WH, SK), 7, 2, 22, { dx: 0 }); glow(S, 7.5, 3.2, 22, 14, SK[6], 0.2); hang(S, frame(14, 14, sale, RD), 10, 2, 22);
    // the stands in the middle and along the east wall
    for (const [x, y, n] of runsOf(s, 'd')) stand1(S, stand(n, WD, WH, 11 + y * 3), x, y, n); for (const [x, y] of cellsOf(s, 'e')) stand1(S, stand(1, WD, WH, 31 + y), x, y);
    paint(S, 3, 5.4, 2, 1.4, rug(SK, BL, { edge: 1 })); exitMat(S, s, BL);
    S.lights.push([S.px(2) + 8, S.py(3), 20, 30, 0.2, 1]); for (const [x, y] of [[5, 3], [9, 6], [1, 6]]) S.fx.push(['glint', S.px(x) + 8, S.py(y) + 8, 0, 0.4]);
  } });
void mix; void pic; void plant; void step; void nz;
