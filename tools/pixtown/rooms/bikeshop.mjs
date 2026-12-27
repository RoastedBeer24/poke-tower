// 자전거 가게: the shop floor in front, the two show bicycles on their stage behind the long counter in the north-west, a new model on a stand in the middle, bicycles parked in a row along the
// east wall, parts, tyres and the work bench along the west one; a nook behind the counter's end in the north-east. Cells as the game knows them (tools/pixtown/indoor.mjs).
import { bike, blend, boards, box, boxes, build, cellsOf, col, counter, exitMat, frame, glow, hang, INK, paint, pic, plain, room, rug, runsOf, shelf, stand, stand1, step, wallFace, window } from '../indoor.mjs';
import { wheel } from '../fronts.mjs';
const SN = col('sun'), TL = col('teal'), OR = col('orange'), WD = blend(col('wood'), col('cream'), 0.2), WH = col('white'), ST = col('stone'), SK = col('sky'), IR = col('iron'), RD = col('red');
const s = room([
  '############',
  '############',
  'kkk___k.....',
  'ccccccc.....',
  'ww....mm..bb',
  'ww........bb',
  'ww........bb',
  'ww........bb',
  'ww........bb'], [[3, 8], [4, 8]], 'MAP_MAUVILLE_CITY', 2);
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
/** tyres stacked flat */
const tyres = n => pic(13, n * 4 + 5, p => { for (let k = 0; k < n; k++) { const y = p.h - 6 - k * 4; for (let j = 0; j < 6; j++) for (let i = 0; i < 13; i++) { const u = (i - 6) / 6.5, v = (j - 2.5) / 3; if (u * u + v * v < 1) p.set(i, y + j, u * u + v * v < 0.2 && k === n - 1 ? IR[0] : IR[j < 2 ? 4 : i > 8 ? 1 : 2]); } } });
/** the new model on its stand: a low platform two cells wide, the bicycle on it */
const show = pic(30, 31, p => { box(p, 0, 16, 30, 6, (i, j) => step(WH, 0.9 - j * 0.02)); box(p, 0, 22, 30, 9, (i, j) => (j === 0 ? ST[2] : j > 6 ? TL[1] : TL[i % 10 === 0 ? 2 : 4])); const b = bike(OR); p.put(b, -1, 0); });
/** the work bench: a vice, a wheel being trued, spanners */
const bench = pic(30, 24, p => { box(p, 0, 6, 30, 8, (i, j) => step(WD, 0.84 - j * 0.03)); box(p, 0, 14, 30, 1, () => WD[1]); box(p, 0, 15, 30, 9, (i, j) => (i % 15 === 0 || j > 6 ? WD[1] : WD[3])); wheel(p, 8, 6, 6); box(p, 18, 3, 5, 5, (i, j) => IR[j === 0 ? 5 : i === 4 ? 1 : 3]); box(p, 19, 8, 3, 2, () => IR[2]);
  for (const [x, c] of [[24, 'red'], [26, 'sky']]) box(p, x, 7, 1, 5, (i, j) => (j < 1 ? ST[6] : col(c)[4])); });
const tools = (i, j, w, h) => { const k = Math.floor(i / 5), m = i % 5; if (j > 2 && j < 4 + (k * 3) % 7 + 4 && m === 2) return ST[5]; if (j > 2 && j < 5 && m > 0 && m < 4) return k % 2 ? RD[4] : SK[4]; return blend(WD, col('cream'), 0.4)[5]; };
const sign = (i, j, w, h) => { const d = Math.hypot(i - w / 2 + 0.5, j - h / 2 + 0.5); return d < 6.5 && d > 4.6 ? INK : d < 1.6 ? ST[5] : d < 4.6 && (Math.abs(i - w / 2 + 0.5) < 0.8 || Math.abs(j - h / 2 + 0.5) < 0.8) ? ST[4] : WH[6]; };
build('bikeshop', s, { title: '자전거 가게', floorR: WD, wallR: TL, floor: boards(WD, { k: 0.66 }), wallF: wallFace({ paper: plain(blend(SN, WH, 0.35), 0.84), dado: TL, trim: WH, split: 38 }),
  after: S => {
    // the stage behind the counter: its boards a tone paler, the two show bicycles, boxes and tyres at its ends
    paint(S, 0, 2, 7, 1, (i, j, w, h, c) => (j < 15 ? step(blend(WD, WH, 0.35), 0.74 - (j % 5 === 0 ? 0.14 : 0) - ((i + j * 7) % 31 === 0 ? 0.08 : 0)) : c));
    stand1(S, boxes(WD, 1), 0, 2); stand1(S, tyres(4), 1, 2); stand1(S, boxes(WD, 2), 2, 2); stand1(S, tyres(3), 6, 2); stand1(S, bike(RD), 3, 2, 2, { dx: -4, dy: -6, shade: 0.3 }); stand1(S, bike(SK), 4, 2, 2, { dx: 9, dy: -9, shade: 0.3 });
    for (const [x, y, n] of runsOf(s, 'c')) stand1(S, counter(n, TL, WH, OR), x, y, n);
    // on the back wall: the shop's sign, helmets and parts, the tool board; in the nook a window and the price list
    hang(S, frame(18, 18, sign, OR), 0, 2, 26, { dx: 2 }); hang(S, shelf(2, WD, 4, ['red', 'sky', 'sun', 'white', 'lawn'], 2), 2, 2, 20, { n: 2 }); hang(S, frame(26, 14, tools, WD), 4, 2, 24, { n: 2, dx: 3 });
    hang(S, window(20, 18, WH, SK), 8, 2, 18, { n: 2 }); glow(S, 9, 3.2, 24, 14, SK[6], 0.22); hang(S, frame(13, 16, (i, j) => (j % 3 === 1 && i > 1 && i < 9 ? ST[3] : WH[6]), OR), 11, 2, 20, { dx: -2 });
    // the new model, the row of bicycles, the west wall's bench, parts and tyres
    stand1(S, show, 6, 4, 2, { shade: 0.4 }); S.lights.push([S.px(7), S.py(4), 26, 34, 0.24, 1]);
    cellsOf(s, 'b').filter(([x]) => x === 10).forEach(([x, y], k) => stand1(S, bike([TL, RD, SN, SK, OR][k % 5]), x, y, 2, { shade: 0.3 }));
    // the west wall: the work bench at the back, then one long table of helmets, lamps, bells and locks (a piece a row: each stands before the last, so the run reads as one table)
    const GOODS = [['white', 'red', 'sky', 'sun'], ['teal', 'orange', 'white'], ['red', 'white', 'lawn'], ['sky', 'sun', 'orange', 'white']];
    cellsOf(s, 'w').filter(([x]) => x === 0).forEach(([x, y], k) => stand1(S, k ? stand(2, WD, WH, 4 + k, GOODS[k - 1]) : bench, x, y, 2));
    paint(S, 3, 5.5, 5, 2, rug(blend(TL, ST, 0.4), TL, { edge: 1 })); exitMat(S, s, OR);
    for (const [x, y] of [[7, 4], [10, 6], [4, 2]]) S.fx.push(['glint', S.px(x) + 8, S.py(y) + 4, 6, 0.4]);
  } });
