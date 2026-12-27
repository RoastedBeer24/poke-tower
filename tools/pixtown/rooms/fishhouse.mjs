// 낚시의 집: the angler's cottage on the beach, a shop in its one room. Rods in their rack, a net, a ring buoy and the bait shelf on the back wall, two windows on the sea; the tackle table in
// the middle; bait barrels and a crate in the north-west corner; a rag rug. Cells as the game knows them (tools/pixtown/indoor.mjs).
import { blend, boards, box, boxes, build, cellsOf, col, exitMat, frame, glow, hang, INK, line, paint, pic, planksV, room, rug, shelf, stand1, step, wallFace, window } from '../indoor.mjs'; import { barrel } from '../props.mjs';
const WD = blend(col('wood'), col('sand'), 0.25), DK = blend(col('timber'), col('wood'), 0.5), SE = col('sea'), SK = col('sky'), WH = col('white'), RD = col('red'), ST = col('stone'), CR = col('cream'), BR = col('brass');
const s = room([
  '############',
  '############',
  '............',
  'bc....N.....'.replace('N', '.'),
  'b......tT...',
  '.......TT...',
  '............',
  '............',
  '............'], [[5, 8], [6, 8]], 'asdal/beach', 0);
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
/** the tackle table, two cells by two: boxes of hooks and floats, a reel, a coil of line, tins of bait */
const tackle = pic(30, 36, p => { box(p, 0, 0, 30, 23, (i, j) => step(WD, 0.82 - j * 0.006 - (j % 6 === 5 ? 0.14 : 0) + ((i * 7 + j) % 29 === 0 ? -0.08 : 0))); box(p, 0, 23, 30, 2, (i, j) => WD[j ? 1 : 3]); for (const x of [1, 26]) box(p, x, 25, 3, 11, (i) => DK[i === 0 ? 5 : i === 2 ? 1 : 3]); box(p, 4, 25, 22, 2, () => DK[2]);
  box(p, 3, 3, 10, 7, (i, j) => (i === 0 || j === 0 || i === 9 || j === 6 ? SE[2] : (i % 3 === 1 && j % 3 === 1) ? [RD[5], col('sun')[5], WH[6]][(i + j) % 3] : SE[5]));     // a box of floats
  for (let a = 0; a < 20; a++) { const t = (a / 20) * 6.28; p.set(20 + Math.cos(t) * 4, 6 + Math.sin(t) * 3, CR[6]); p.set(20 + Math.cos(t) * 2.4, 6 + Math.sin(t) * 1.8, CR[4]); }                            // a coil of line
  box(p, 4, 13, 6, 6, (i, j) => (((i === 0 || i === 5) && (j === 0 || j === 5)) ? 0 : j < 2 ? ST[6] : ST[i > 3 ? 2 : 4])); box(p, 6, 12, 2, 1, () => BR[5]);                                                // a reel
  for (const [x, c] of [[14, 'lawn'], [19, 'red'], [24, 'sun']]) box(p, x, 14, 4, 5, (i, j) => (j === 0 ? WH[6] : col(c)[i === 3 ? 3 : 5])); });
/** rods standing in a rack on the wall */
const rods = pic(34, 30, p => { box(p, 0, 24, 34, 3, (i, j) => DK[j === 0 ? 5 : j === 2 ? 1 : 3]); box(p, 0, 8, 34, 2, (i, j) => DK[j ? 2 : 5]); for (let k = 0; k < 6; k++) { const x = 3 + k * 5 + (k % 2), C = [RD, SE, col('lawn'), BR, SE, RD][k]; line(p, x, 26, x + 1, 0, [DK[3], col('bone')[5], DK[4]][k % 3]); box(p, x - 1, 19, 3, 4, (i, j) => C[j === 0 ? 6 : 4]); p.set(x + 1, 13, ST[6]); } });
/** a net hung in a swag, floats along its edge */
const net = pic(30, 20, p => { for (let i = 0; i < 30; i++) { const sag = Math.round(Math.sin((i / 29) * Math.PI) * 9); for (let j = 0; j <= 8 + sag; j++) if ((i + j) % 4 === 0 || (i - j + 40) % 4 === 0) p.set(i, j, CR[j < 2 ? 6 : 4]); if (i % 6 === 3) { p.set(i, 9 + sag, RD[5]); p.set(i, 10 + sag, RD[3]); } } box(p, 0, 0, 30, 1, () => DK[3]); }, 0);
/** a ring buoy */
const buoy = pic(15, 15, p => { for (let j = 0; j < 15; j++) for (let i = 0; i < 15; i++) { const d = Math.hypot(i - 7, j - 7), a = Math.atan2(j - 7, i - 7); if (d < 7.5 && d > 3.4) p.set(i, j, Math.floor(((a + Math.PI) / Math.PI) * 2 + 0.5) % 2 ? RD[d > 6 ? 3 : 5] : WH[d > 6 ? 4 : 6]); } });
const lamp = pic(8, 12, p => { box(p, 3, 0, 2, 2, () => BR[3]); box(p, 1, 2, 6, 2, (i, j) => BR[j ? 3 : 6]); box(p, 2, 4, 4, 5, (i) => col('glow')[i === 0 ? 6 : 5]); box(p, 1, 9, 6, 2, (i, j) => BR[j ? 2 : 5]); });
build('fishhouse', s, { key: 'asdal/fishhouse', title: '낚시의 집', floorR: WD, wallR: DK, floor: boards(WD, { k: 0.62, bw: 8 }), wallF: wallFace({ paper: planksV(blend(WD, CR, 0.3), 9, 0.7), dado: DK, trim: blend(WD, CR, 0.5), split: 40 }),
  json: () => ({ npcs: [{ id: 'fish_shop', x: 6, y: 3, gfx: 'fisherman', name: '낚시의 집 주인', text: '…', story: true, face: 'down' }], signs: [] }),
  after: S => {
    paint(S, 2, 5.2, 5, 2.4, rug(blend(SE, SK, 0.3), blend(RD, WD, 0.3), { edge: 2, fig: (x, y) => (Math.abs(x) % 12 < 2 || Math.abs(y) % 10 < 2 ? blend(SE, WH, 0.3)[5] : 0) }));
    hang(S, buoy, 0, 2, 26, { dx: 2 }); hang(S, rods, 2, 2, 6, { n: 2, dx: 2 }); hang(S, window(20, 18, blend(WD, CR, 0.5), SK), 4, 2, 20, { n: 2, dx: 6 }); glow(S, 5.4, 3.3, 24, 16, SK[6], 0.24);
    hang(S, shelf(2, DK, 9, ['red', 'lawn', 'sun', 'white', 'sky'], 2), 7, 2, 18, { n: 2 }); hang(S, net, 9, 2, 26, { n: 2, dx: 2 }); hang(S, window(16, 16, blend(WD, CR, 0.5), SK), 11, 2, 20, { dx: -3 }); glow(S, 11, 3.2, 18, 14, SK[6], 0.2);
    hang(S, lamp, 6, 2, 38, { dx: 8 }); S.lights.push([S.px(6) + 12, S.py(2) + 6, 34, 44, 0.28, 1]);
    stand1(S, barrel(WD), 0, 3); stand1(S, boxes(WD, 2), 1, 3); stand1(S, barrel(blend(WD, SE, 0.3)), 0, 4); stand1(S, tackle, 7, 5, 2, { shade: 0.4 });
    exitMat(S, s, blend(SE, ST, 0.3));
  } });
void INK; void cellsOf; void frame;
