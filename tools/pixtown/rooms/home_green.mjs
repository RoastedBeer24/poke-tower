// 온실 (마이 하우스): a glasshouse. Iron frames and panes for walls over a low brick base, flags round a bed of earth in the middle: the 8x4 field of game/home.ts GREEN_FIELD, tilled and planted by
// the player (the soil patches and crops are drawn over it by the game). The potting bench runs down the west side, the rain-water tank stands at the back wall with its dripping tap, shelves of
// seedlings in the north-east, a raised bed of big leaves on the east side, baskets hanging from the frame. Cells as the game knows them (tools/pixtown/indoor.mjs).
import { blend, box, build, cellsOf, clamp, col, cyl, daylight, exitMat, flags, hang, line, mix, nz, paint, pic, rand, room, runsOf, stand1, step } from '../indoor.mjs'; import { barrel } from '../props.mjs'; import * as H from './homehd.mjs'; const HD2 = process.env.HD === '2'; import { cask } from '../indoor.mjs'; import { beyond } from './homehd.mjs';
const FR = blend(col('white'), col('jade'), 0.22), ST = blend(col('warm'), col('stone'), 0.5), BR = blend(col('terra'), col('warm'), 0.25), WD = blend(col('wood'), col('sand'), 0.2), EA = col('earth'), SK = col('sky'), LF = col('leaf'), LW = col('lawn'), IR = col('iron'), TE = col('terra'), SE = blend(col('sea'), col('sky'), 0.4);
const s = room([
  '###############',
  '###############',
  '_p.....TT.ssss.',
  '_p.........tt..',
  '_p.............',
  'qq..........bbb',
  '............bbb',
  'k...........bbb',
  'k..............'], [[2, 8], [3, 8]], 'asdal/home_farm', 3);
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
const F = { x: 3, y: 4, w: 8, h: 4 };   // game/home.ts GREEN_FIELD
/** the walls: panes of glass in an iron frame (sky and a drift of cloud behind them, a slant of light on each pane), a low base of brick */
const glass = (u, v) => { u = Math.round(u); v = Math.round(v); const H = 56, y = H - v;   // v runs down from the wall's top, y up from the floor
  if (y <= 12) return y === 12 ? ST[6] : y === 11 ? ST[3] : y < 2 ? BR[0] : (y % 5 === 4 || (u + (Math.floor(y / 5) & 1) * 6) % 12 === 0) ? BR[1] : step(BR, 0.5 + ((Math.floor(u / 12) * 5 + Math.floor(y / 5) * 3) % 4) * 0.035);
  if (HD2) return v < 1 ? FR[6] : beyond(u, y);   // (its iron stands before it: homehd.mjs glassFrame)
  if (v < 3) return FR[v === 0 ? 6 : v === 2 ? 2 : 4]; const i = u % 16; if (i === 0 || i === 15) return FR[i ? 2 : 5]; if (i === 1) return FR[6]; if (v === 22 || v === 23) return FR[v === 22 ? 6 : 3];
  const cloud = nz(u * 2, v * 5, 40, 11) > 0.62 && v < 24, shine = (i + v) % 23 < 2 || (i + v) % 23 === 5; return shine ? mix(SK[6], 0xffffffff, 0.5) : cloud ? mix(SK[6], 0xffffffff, 0.3) : step(SK, 0.9 - (v / H) * 0.3); };
/** a clay pot with a seedling or a flower */
const pot = (k, tall = 0) => pic(8, 12 + tall, p => { const h = p.h; box(p, 1, h - 6, 6, 6, (i, j) => (j === 0 ? TE[6] : (i === 0 || i === 5) && j > 3 ? 0 : TE[i < 2 ? 5 : i > 3 ? 2 : 4])); const C = [col('red'), col('sun'), col('pink'), col('violet'), col('white'), col('orange')][k % 6];
  for (let j = 0; j < h - 6; j++) { const w = Math.round(1 + Math.sin((j / (h - 6)) * Math.PI) * 2.4); for (let i = -w; i <= w; i++) if ((i + j + k) % 3 || j > 2) p.set(4 + i, j, (k % 3 === 0 && j < 3 && Math.abs(i) < 2) ? C[5] : [LF, LW][k % 2][clamp(3 + i + (j & 1), 2, 6)]); } });
/** one cell of the potting bench along the west side: boards, pots, a trowel */
const benchV = k => pic(14, 30, p => { box(p, 0, 7, 14, 14, (i, j) => step(WD, 0.82 - j * 0.012 - (j % 5 === 4 ? 0.12 : 0))); box(p, 0, 21, 14, 2, (i, j) => WD[j ? 1 : 3]); box(p, 0, 23, 14, 7, (i, j) => (i === 0 || i === 13 ? WD[2] : j === 3 ? WD[2] : mix(WD[0], 0xff000000, 0.3)));
  if (k % 3 === 2) { line(p, 3, 17, 9, 11, IR[5]); box(p, 8, 9, 3, 3, () => WD[5]); box(p, 2, 9, 4, 4, (i, j) => EA[(i + j) & 1 ? 2 : 3]); } else { p.put(pot(k, k % 2 ? 3 : 0), 0, k % 2 ? 0 : 3); p.put(pot(k + 3, k % 2 ? 0 : 4), 7, k % 2 ? 5 : 1); } });
/** the bench's end, two cells: seed trays and a sack of soil */
const benchEnd = pic(30, 23, p => { box(p, 0, 0, 30, 11, (i, j) => step(WD, 0.82 - j * 0.014 - (j % 5 === 4 ? 0.12 : 0))); box(p, 0, 11, 30, 2, (i, j) => WD[j ? 1 : 3]); box(p, 0, 13, 30, 10, (i, j) => (i === 0 || i === 29 || i === 14 ? WD[2] : j === 4 ? WD[2] : mix(WD[0], 0xff000000, 0.3)));
  box(p, 2, 2, 12, 7, (i, j) => (i === 0 || j === 0 || i === 11 || j === 6 ? IR[3] : (i % 3 === 1 && j % 3 === 1) ? LW[5] : EA[2])); box(p, 17, 1, 10, 9, (i, j) => (((i === 0 || i === 9) && (j === 0 || j === 8)) ? 0 : j < 2 ? col('cream')[6] : col('cream')[i > 6 ? 3 : 5])); box(p, 20, 4, 4, 3, () => LF[4]); });
/** the rain-water tank: a steel drum on a stand, a pipe down from the roof, its tap */
const tank = pic(30, 40, p => { cyl(p, 15, 4, 26, 12, SE, { cap: 0.28, top: 0.6 }); for (const y of [10, 19]) for (let i = 3; i < 27; i++) if (p.get(i, y)) p.set(i, y, IR[4]); box(p, 5, 30, 20, 3, (i, j) => IR[j === 0 ? 5 : 2]); for (const x of [6, 22]) box(p, x, 33, 2, 7, () => IR[3]);
  box(p, 22, 0, 2, 6, () => IR[5]); box(p, 13, 26, 4, 2, () => col('brass')[5]); box(p, 14, 28, 2, 3, () => col('brass')[3]); });
/** shelves of seedlings: steps of boards, a row of pots on each */
const tiers = (n, rows, seed) => pic(n * 16 - 2, rows * 11 + 6, p => { for (let r = 0; r < rows; r++) { const y = r * 11 + 9; box(p, 0, y, p.w, 2, (i, j) => WD[j ? 2 : 5]); for (let i = 0; i + 8 <= p.w; i += 8) p.put(pot(seed + r * 5 + i, (r * 3 + i) % 4), i, y - 12 - ((r * 3 + i) % 4)); } for (const x of [0, p.w - 2]) box(p, x, 6, 2, p.h - 6, () => WD[3]); });
/** one row of the raised bed: its far kerb and its earth (the front kerb shows under the last row only) */
const bedRow = (n, last) => pic(n * 16 - 2, last ? 19 : 12, p => { box(p, 0, 0, p.w, 2, (i, j) => WD[j ? 3 : 6]); box(p, 0, 2, p.w, 10, (i, j) => (i < 2 || i > p.w - 3 ? WD[i < 2 ? 5 : 2] : step(EA, 0.34 + (nz(i * 5, j * 5 + n, 7, 4) - 0.5) * 0.2))); if (last) box(p, 0, 12, p.w, 7, (i, j) => (j === 0 ? WD[6] : j > 5 ? WD[0] : WD[i % 12 === 0 ? 1 : 3])); });
/** a big-leaved plant for the bed (mv 3) */
const frond = (seed, h, L = LF) => { const p = pic(22, h, q => { const n = 7; for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + ((k + 0.5) / n - 0.5) * 2.7, len = (h - 2) * (0.6 + rand(seed, k, 3) * 0.4), droop = 0.5 + rand(seed, k, 9) * 0.5; for (let t = 0; t <= len; t += 0.5) { const u = t / len, x = 11 + Math.cos(a) * t * 0.8, y = h - 1 + Math.sin(a) * t + u * u * len * 0.3 * droop, wd = Math.max(0.6, Math.sin(Math.PI * Math.min(1, u * 1.1)) * 3.2);
  for (let e = -wd; e <= wd; e++) q.set(x + e, y, L[clamp(Math.round(3.6 + (e / wd) * 1.4 - u * 0.5 + (k & 1)), 1, 6)]); q.set(x, y, L[2]); } } }); p.mv = 3; return p; };
/** a basket hung from the frame: a chain, the bowl, leaves trailing (mv 3) */
const basket = (seed, C) => { const p = pic(16, 30, q => { line(q, 8, 0, 3, 9, IR[4]); line(q, 8, 0, 13, 9, IR[4]); for (let j = 0; j < 6; j++) for (let i = 0; i < 12; i++) { const u = (i - 5.5) / 6, v = j / 6; if (u * u + v * v * 0.9 < 1) q.set(2 + i, 10 + j, j === 0 ? TE[6] : TE[i < 4 ? 5 : i > 8 ? 2 : 4]); }
  for (let k = 0; k < 9; k++) { const x = 1 + Math.floor(rand(seed, k, 2) * 14), len = 5 + Math.floor(rand(seed, k, 4) * 13); for (let t = 0; t < len; t++) { const xx = x + Math.round(Math.sin(t * 0.6 + k) * 1.2); q.set(xx, 9 + t, [LF, LW][k & 1][clamp(5 - Math.floor(t / 4), 2, 6)]); if (t % 4 === 2) q.set(xx + (k & 1 ? 1 : -1), 9 + t, [LF, LW][k & 1][5]); if (C && t > 2 && (t + k) % 6 === 0) q.set(xx, 9 + t, C[5]); } } }); p.mv = 3; return p; };
const tools = pic(26, 26, p => { box(p, 0, 2, 26, 2, (i, j) => WD[j ? 2 : 5]); for (const [x, k] of [[4, 0], [11, 1], [18, 2], [23, 3]]) { line(p, x, 4, x, 20, WD[4]); if (k === 0) box(p, x - 2, 20, 5, 5, (i, j) => IR[j === 0 ? 6 : i === 4 ? 2 : 4]); else if (k === 1) { box(p, x - 3, 20, 7, 1, () => IR[5]); for (let i = -3; i <= 3; i += 2) box(p, x + i, 21, 1, 3, () => IR[4]); } else if (k === 2) box(p, x - 3, 19, 4, 3, (i, j) => IR[j ? 3 : 6]); else box(p, x - 1, 20, 3, 4, (i, j) => IR[j === 3 ? 2 : 5]); } });
const sack = pic(12, 13, p => { for (let j = 0; j < 13; j++) for (let i = 0; i < 12; i++) { const u = (i - 5.5) / 6, v = (j - 7) / 6.5; if (u * u + v * v < 1 || (j < 3 && Math.abs(i - 5.5) < 2.5)) p.set(i, j, j === 2 ? WD[2] : col('cream')[clamp(5 - Math.floor((i + j) / 6), 2, 6)]); } box(p, 4, 6, 4, 3, () => LF[4]); });
const earth = (i, j, w, h) => { const e = Math.min(i, j, w - 1 - i, h - 1 - j); return e === 0 ? WD[2] : e === 1 ? WD[5] : e === 2 ? WD[3] : e === 3 ? EA[1] : step(EA, 0.4 + (nz(i * 4, j * 4, 9, 5) - 0.5) * 0.16 + ((i * 7 + j * 13) % 37 === 0 ? 0.12 : 0) - ((i * 5 + j * 3) % 41 === 0 ? 0.12 : 0)); };
build('home_green', s, { key: 'asdal/home_green', title: '온실', floorR: ST, wallR: FR, floor: flags(ST, { k: 0.66 }), wallF: glass,
  after: S => {
    // the field: a bed of earth in a wooden kerb, sunk into the flags (what is tilled and grown there the game draws over it)
    paint(S, F.x, F.y, F.w, F.h, earth, 0, 0);
    // daylight through the roof: three shafts across the floor
    for (const [x, y, rx] of [[4.5, 4.5, 30], [8.5, 6.5, 34], [12, 3.5, 22]]) daylight(S, x, y, rx, 14, col('sun')[6], 0.13);
    if (!process.env.HD) daylight(S, 7, 2.6, 110, 10, SK[6], 0.14); if (HD2) { hang(S, H.own(pic(240, 58, () => 0, 0), H.glassFrame(15, 7), 1), 0, 2, 0, { n: 15 }); for (const [x, y] of [[4, 2], [11, 2]]) { hang(S, H.own(pic(9, 13, () => 0, 0), H.lantern(IR, 2.2), 0), x, 2, 40, { dx: x === 4 ? -10 : -8 }); S.lights.push([S.px(x) + 8, S.py(y) + 20, 40, 72, 0.4, 1]); } }
    if (!HD2) S.lights.push([S.px(7), S.py(4), 60, 120, 0.22, 1], [S.px(3), S.py(3), 40, 50, 0.14, 0], [S.px(12), S.py(3), 40, 50, 0.14, 0]);
    // the west side: the potting bench (a piece a cell, each standing before the last), its end, the water butt and a sack
    cellsOf(s, 'p').forEach(([x, y], k) => stand1(S, H.own(benchV(k), H.benchV(k), 0), x, y)); for (const [x, y, n] of runsOf(s, 'q')) stand1(S, H.own(benchEnd, H.benchEnd, 0), x, y, n);
    cellsOf(s, 'k').forEach(([x, y], k) => stand1(S, k ? H.own(sack, H.plainSack(blend(col('cream'), col('sand'), 0.3)), 0) : cask(barrel(blend(WD, SE, 0.25)), blend(WD, SE, 0.25)), x, y, 1, { dy: k ? -2 : 0 }));
    // the back wall: tools, the tank and its tap, seedling shelves
    tools.thick = 2; hang(S, tools, 4, 2, 14, { n: 2, dx: -7 }); for (const [x, y, n] of runsOf(s, 'T')) stand1(S, H.own(tank, H.tank(SE), 1), x, y, n, { shade: 0.44 }); S.fx.push(['drip', S.px(8), S.py(2) + 12, 6, 0.8]);
    paint(S, 7.2, 2.7, 1.6, 0.5, (i, j, w, h, c) => (Math.hypot((i - w / 2) / (w / 2), (j - h / 2) / (h / 2)) < 1 ? mix(c, SE[3], 0.4) : 0));
    for (const [x, y, n] of runsOf(s, 's')) stand1(S, H.own(tiers(n, 3, 2), H.tiers(n, 3, 2), 0), x, y, n); for (const [x, y, n] of runsOf(s, 't')) stand1(S, H.own(tiers(n, 1, 9), H.tiers(n, 1, 9), 0), x, y, n);
    // the raised bed on the east side: a row a piece, big leaves on each
    const rows = [...new Set(cellsOf(s, 'b').map(c => c[1]))].sort((a, b) => a - b);
    rows.forEach((y, r) => { stand1(S, H.own(bedRow(3, r === rows.length - 1), H.bedRow(3, r === 0, r === rows.length - 1, r + 1), 0), 12, y, 3, { shade: r === rows.length - 1 ? 0.36 : 0 });
      if (!HD2) [[12, 0, 26, LF], [13, 5, 34, LW], [14, -1, 24, LF]].forEach(([x, dx, h, L], k) => { if ((k + r) % 3 !== 1 || r === 1) stand1(S, frond(r * 7 + k, h - (r === 1 ? 0 : 6), (k + r) & 1 ? LW : L), x, y, 1, { dx, dy: r === rows.length - 1 ? -9 : -3, shade: 0 }); }); });
    // baskets hanging from the frame
    [[2, 2, col('pink')], [6, 3, null], [9, 5, col('sun')], [14, 8, col('violet')]].forEach(([x, seed, C]) => hang(S, H.own(basket(seed, C), H.hanging(seed, C), 0), x, 2, 22, { dx: x === 14 ? -2 : 0 }));
    exitMat(S, s, blend(LW, ST, 0.4));
    for (const [x, y] of [[2.5, 2], [6, 2], [10, 2], [13, 2]]) S.fx.push(['glint', S.px(x), S.py(y) - 2, 34, 0.5]);
  } });
