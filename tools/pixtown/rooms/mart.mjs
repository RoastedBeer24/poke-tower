// 프렌들리숍 (the 2026-12 remake: a shop laid out as one is walked). In at the middle of the front; coolers glowing along the west half of the back wall and shelves along the rest; four low
// gondolas of goods standing north and south with aisles between them (nothing on the floor is taller than a counter: whoever walks an aisle is seen); the till on the east side, by the
// way out: one straight counter with the clerk behind it facing the shop (a sweets rack shuts its open end), served from the south. Who stands where is written in ui/screens/TownLobby.tsx by these cells.
import { B, onTop, tillBody, blend, box, build, cellsOf, col, counter, counterV, exitMat, frame, glow, hang, INK, nz, paint, pic, plain, room, runsOf, shelf, stand, stand1, step, tiles, wallFace, window } from '../indoor.mjs';
const SK = col('sky'), WH = col('white'), ST = col('stone'), WD = blend(col('wood'), col('cream'), 0.25), BL = blend(col('sea'), col('sky'), 0.4), RD = col('red'), GL = col('glow'), SL = col('steel');
const s = room([
  '#############',
  '#############',
  '.............',
  '.............',
  '.gg.gg.gg....',
  '.gg.gg.gg.v__',
  '.gg.gg.gg.ccc',
  '.............',
  '.............',
  '.............'], [[6, 9], [5, 9], [7, 9]], 'MAP_MAUVILLE_CITY', 3);
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
const till = p => { box(p, 3, 3, 8, 6, (i, j) => (j === 0 ? ST[6] : i === 7 ? ST[2] : j < 3 ? GL[5] : ST[4])); box(p, 2, 9, 10, 3, (i, j) => ST[j === 0 ? 5 : 2]); };
const sale = (i, j, w, h) => (j < 4 ? RD[5] : (i + j) % 6 < 2 && j > 5 && j < h - 2 ? col('sun')[5] : WH[6]);
/** a cooler two cells wide: glass doors, lit shelves of bottles and cartons */
const cooler = seed => B.faced(pic(30, 40, p => { box(p, 0, 0, 30, 40, (i, j) => (j < 4 ? SL[j === 0 ? 6 : 4] : j > 36 ? SL[j === 39 ? 0 : 2] : i === 0 || i === 29 || i === 14 || i === 15 ? SL[i === 14 ? 2 : 5] : blend(SK, WH, 0.5)[6]));
  for (let r = 0; r < 4; r++) { const y = 5 + r * 8; for (let i = 1; i < 29; i++) if (i !== 14 && i !== 15) p.set(i, y + 7, SL[4]); for (let i = 2; i < 28; i += 3) { if (i === 14 || i === 13 || i === 15) continue; const C = col(['red', 'sun', 'lawn', 'sky', 'orange', 'white', 'teal'][Math.floor((i * 7 + r * 5 + seed * 3) % 7)]), h = 4 + ((i + r + seed) % 3); for (let b = 0; b < h; b++) { p.set(i, y + 6 - b, b === h - 1 ? WH[6] : C[5]); p.set(i + 1, y + 6 - b, b === h - 1 ? WH[5] : C[3]); } } }
  for (const x of [12, 17]) box(p, x, 16, 1, 8, () => SL[6]); for (let j = 5; j < 36; j++) for (const x of [3, 4, 19, 20]) if ((j + x) % 13 < 9 && p.get(x, j)) p.set(x, j, blend(WH, SK, 0.3)[6]); }, INK), 6, SL);
// ---- the HD look: the same pieces as bodies (hd/body.mjs)

build('mart', s, { title: '프렌들리숍', floorR: WH, wallR: BL, floor: tiles(blend(WH, SK, 0.12), blend(WH, SK, 0.4), { k: 0.8, joint: blend(WH, SK, 0.5)[3] }), wallF: wallFace({ paper: plain(blend(WH, SK, 0.22), 0.86), dado: BL, trim: WH, split: 38 }),
  after: S => {
    // a line in the floor from the door round the aisles to the till
    const lane = (i, j) => ((i + j) % 6 < 3 ? BL[4] : 0);
    paint(S, 0, 3, 13, 1, (i, j) => (j === 7 || j === 8 ? lane(i, 0) : 0)); paint(S, 6, 7, 1, 2.6, (i, j) => (i === 7 || i === 8 ? lane(0, j) : 0)); paint(S, 6, 7, 5, 1, (i, j) => (i > 7 && (j === 7 || j === 8) ? lane(i, 0) : 0), 0, 8);
    // the back wall: coolers (their light on the floor), shelves, the day's offers, a window
    for (const [x, k] of [[0, 1], [2, 2]]) { hang(S, cooler(k), x, 2, 0, { n: 2 }); S.lights.push([S.px(x) + 16, S.py(2) + 4, 20, 30, 0.3, 0]); } glow(S, 2, 2.9, 34, 12, SK[6], 0.3);
    for (const [x, k] of [[5, 5], [7, 7], [11, 9]]) hang(S, shelf(2, WD, k, undefined, 3), x, 2, 3, { n: 2 }); hang(S, window(18, 16, WH, SK), 9, 2, 24, { n: 2 }); glow(S, 10, 3.2, 22, 14, SK[6], 0.2); hang(S, frame(14, 14, sale, RD), 4, 2, 26);
    // the gondolas: each a run of low stands, a piece a row
    for (const [x, y, n] of runsOf(s, 'g')) stand1(S, stand(n, WD, WH, 11 + y * 3 + x, [['red', 'sun', 'orange'], ['sky', 'teal', 'white'], ['lawn', 'sun', 'white'], ['pink', 'violet', 'sky']][Math.floor(x / 3) % 4]), x, y, n);
    // the till: the counter's two arms, the clerk's stool behind, a sweets rack on the counter
    for (const [x, y] of cellsOf(s, 'v')) stand1(S, stand(1, WD, WH, 41, ['pink', 'sun', 'red']), x, y, 1); for (const [x, y, n] of runsOf(s, 'c')) { stand1(S, counter(n, BL, WH, SK, till), x, y, n); }
    paint(S, 10.2, 7.1, 2.6, 0.9, (i, j, w, h) => { const e = Math.min(i, j, w - 1 - i, h - 1 - j); return e === 0 ? BL[2] : e < 3 ? BL[5] : step(SK, 0.5 + (((i + j) & 1) ? 0.03 : -0.03)); });
    S.lights.push([S.px(11) + 8, S.py(6), 20, 30, 0.2, 1]); if (process.env.HD) onTop(S, tillBody(pic(12, 10, p => box(p, 2, 1, 8, 8, () => ST[4]))), S.px(12) - 6, S.py(6) + 4);
    exitMat(S, s, BL);
    for (const [x, y] of [[3, 3], [9, 6], [0, 7]]) S.fx.push(['glint', S.px(x) + 8, S.py(y) + 8, 0, 0.4]);
  } });
void nz;
