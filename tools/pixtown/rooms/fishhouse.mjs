// 낚시의 집 (the 2026-12 remake: the angler's cottage on the beach as a tackle shop). The owner serves from behind a counter in the middle of the back wall, his rods racked on the wall behind
// him and the bait shelf beside; a tank of the day's catch bubbling in the north-east corner, bait barrels and a crate in the north-west; on the floor a table of tackle and an old rowboat laid
// up as a display, its oars across it; a net and a ring buoy on the wall, windows on the sea. The owner is written here (the region index is made from it).
import { B, cask, onTop, tillBody, blend, boards, box, boxes, build, cellsOf, col, counter, counterV, exitMat, runsOf, frame, glow, hang, INK, line, paint, pic, planksV, room, rug, shelf, stand1, step, wallFace, window } from '../indoor.mjs'; import { barrel as barrel0 } from '../props.mjs'; const barrel = R => cask(barrel0(R), R);
const WD = blend(col('wood'), col('sand'), 0.25), DK = blend(col('timber'), col('wood'), 0.5), SE = col('sea'), SK = col('sky'), WH = col('white'), RD = col('red'), ST = col('stone'), CR = col('cream'), BR = col('brass');
const s = room([
  '#############',
  '#############',
  'bb.v_____v.AA',
  'b..ccccccc...',
  '.............',
  '.............',
  '.tT.....RRR..',
  '.TT..........',
  '.............',
  '.............'], [[6, 9], [5, 9], [7, 9]], 'asdal/beach', 0);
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
/** the catch tank, two cells: glass on a wooden stand, weed, pebbles, a few small fish */
const tank = pic(30, 32, p => { box(p, 0, 0, 30, 2, (i, j) => DK[j ? 3 : 6]); box(p, 0, 2, 30, 18, (i, j) => (i === 0 || i === 29 ? WH[5] : j < 2 ? blend(SE, WH, 0.6)[6] : j > 15 ? [CR[4], ST[4], CR[5]][(i * 3 + j) % 3] : step(blend(SE, SK, 0.5), 0.62 - j * 0.012 + ((i + j * 2) % 17 === 0 ? 0.1 : 0))));
  for (const x of [4, 9, 22, 26]) for (let j = 0; j < 7 + (x % 4); j++) p.set(x + ((j >> 1) & 1), 17 - j, col('lawn')[3 + (j % 3)]); for (const [x, y, c] of [[7, 7, 'orange'], [17, 11, 'sun'], [21, 6, 'red'], [13, 14, 'white']]) { box(p, x, y, 4, 2, (i, j) => col(c)[j ? 4 : 6]); p.set(x + 4, y, col(c)[4]); p.set(x + 4, y + 1, col(c)[5]); p.set(x + 1, y, INK); }
  for (let j = 3; j < 17; j++) for (const x of [3, 4]) if ((j + x) % 9 < 6) p.set(x, j, blend(WH, SK, 0.3)[6]); box(p, 0, 20, 30, 2, (i, j) => DK[j ? 1 : 4]); box(p, 0, 22, 30, 10, (i, j) => (i % 15 === 0 || j > 7 ? DK[1] : step(WD, 0.5 - j * 0.02))); });
/** the old rowboat, three cells: laid up on two chocks, thwarts across it, the oars lying in it */
const boat = pic(46, 23, p => { for (let j = 0; j < 19; j++) for (let i = 0; i < 46; i++) { const u = (i - 22.5) / 23, top = 2 + Math.round(u * u * 3), half = 23 * Math.sqrt(Math.max(0, 1 - ((j - 2) / 17) ** 2 * 0.92)); if (j < top || Math.abs(i - 22.5) > half) continue; const rim = j === top || Math.abs(i - 22.5) > half - 1.4;
    p.set(i, j, j < 9 && !rim ? ((j === 5 || j === 6) && (i % 15 > 4 && i % 15 < 8) ? WD[j === 5 ? 6 : 4] : DK[j < 5 ? 1 : 2]) : rim ? WH[j < 9 ? 6 : 4] : j === 12 ? RD[4] : j === 13 ? RD[3] : step(blend(SE, ST, 0.35), 0.66 - (j - 9) * 0.04 + (j % 4 === 0 ? -0.07 : 0))); }
  line(p, 5, 7, 39, 4, WD[6]); line(p, 5, 8, 39, 5, WD[4]); box(p, 38, 2, 5, 3, (i, j) => WD[j ? 5 : 6]); for (const x of [9, 32]) box(p, x, 17, 6, 6, (i, j) => DK[j === 0 ? 5 : i === 5 ? 1 : 3]); });
const till = p => { box(p, 3, 3, 8, 6, (i, j) => (j === 0 ? ST[6] : i === 7 ? ST[2] : j < 3 ? col('glow')[5] : ST[4])); box(p, 2, 9, 10, 3, (i, j) => ST[j === 0 ? 5 : 2]); };
// ---- the HD look: the same pieces as bodies (hd/body.mjs)
B.slab(rods, 2.4); B.slab(net, 1.2); B.slab(buoy, 3.4); B.faced(tank, 13, DK); B.own(lamp, m => { m.box(-1, 2, 8, 2, 4, 2, B.mat(BR, 0.5)); B.drum(m, 0, 2, 2, 8, 2.4, (a, b) => B.fill(a, b, () => B.glow(col('glow')[6])), BR, 8, 2); B.drum(m, 0, 2, 8, 10, 3.2, B.mat(BR, 0.6), BR, 8, 1.4); B.drum(m, 0, 2, 0.6, 2, 2.8, B.mat(BR, 0.5), null, 8); }, 0);
B.own(tackle, m => { m.box(-15, 0, 9, 30, 28, 2.4, (a, b, s) => (s === 't' ? B.fill(a, b, (i, j) => step(WD, 0.8 - (j % 7 === 6 ? 0.16 : 0) + ((i * 7 + j) % 29 === 0 ? -0.08 : 0))) : B.mat(WD, 0.5)(a, b, s))); B.legs(m, 28, 27, 9, B.mat(DK, 0.5), 2.6); m.box(-13, -16, 11.4, 11, 8, 3, (a, b, s) => (s === 't' ? B.fill(a, b, (i, j) => (i === 0 || j === 0 || i === a - 1 || j === b - 1 ? SE[2] : i % 3 === 1 && j % 3 === 1 ? [RD[5], col('sun')[5], WH[6]][(i + j) % 3] : SE[5])) : B.mat(SE, 0.5)(a, b, s))); m.lathe(B.fill(24, 3, (i, j) => CR[4 + (j & 1)]), 6, -19, [[4, 11.4], [4, 14.4], [2.4, 14.4]], { n: 10 }); B.drum(m, -8, -6, 11.4, 15.4, 3, B.mat(ST, 0.66), ST, 10); m.box(-5.4, -5.6, 13, 3, 1, 1, B.mat(BR, 0.7)); [['lawn', 1], ['red', 6], ['sun', 11]].forEach(([c, x]) => B.drum(m, x, -6, 11.4, 16, 2.2, (a, b) => B.fill(a, b, (i, j) => (j === 0 ? WH[6] : col(c)[5])), WH, 8)); }, 0);
B.own(boat, m => { const n = 14, sec = t => { const u = t * 2 - 1, b = 8.4 * Math.sqrt(Math.max(0.02, 1 - Math.abs(u) ** 2.6)), z = 13 + u * u * 3; return { x: u * 23, b, z, k: b * 0.5, zk: 3.4 + u * u * 5 }; }, skin = B.fill(8, 12, (i, j) => (j < 2 ? WH[6 - j] : j === 4 ? RD[4] : j === 5 ? RD[3] : step(blend(SE, ST, 0.35), 0.62 - (j % 4 === 3 ? 0.14 : 0)))), ins = B.fill(8, 10, (i, j) => DK[j % 4 === 3 ? 1 : 3]), Y = -9;
  for (let i = 0; i < n; i++) { const a = sec(i / n), c = sec((i + 1) / n); for (const s of [1, -1]) { const P = (q, w, z) => [q.x, Y + s * w, z], [l, r] = s > 0 ? [a, c] : [c, a]; m.quad(skin, P(l, l.b, l.z), P(r, r.b, r.z), P(r, r.k, r.zk), P(l, l.k, l.zk)); m.quad(ins, P(r, r.b - 1.2, r.z), P(l, l.b - 1.2, l.z), P(l, l.k, l.zk + 1), P(r, r.k, r.zk + 1)); m.quad(B.fill(8, 2, () => WH[6]), P(r, r.b - 1.4, r.z + 0.1), P(l, l.b - 1.4, l.z + 0.1), P(l, l.b, l.z + 0.1), P(r, r.b, r.z + 0.1), { n: [0, 0, 1] }); } m.quad(B.fill(8, 10, (x, y) => DK[y % 4 === 0 ? 2 : 4]), [a.x, Y - a.k, a.zk + 1], [c.x, Y - c.k, c.zk + 1], [c.x, Y + c.k, c.zk + 1], [a.x, Y + a.k, a.zk + 1], { n: [0, 0, 1] }); }
  for (const x of [-12, 0, 11]) m.box(x, Y + 7, 10.4, 4, 14, 1.4, B.mat(WD, 0.76)); for (const y of [Y + 3, Y - 2]) m.box(-17, y, 12, 34, 1.4, 1.4, B.mat(WD, 0.84)); for (const x of [-16, 11]) m.box(x, -2, 0, 5, 14, 4, B.mat(DK, 0.5)); }, 0);
build('fishhouse', s, { key: 'asdal/fishhouse', title: '낚시의 집', floorR: WD, wallR: DK, floor: boards(WD, { k: 0.62, bw: 8 }), wallF: wallFace({ paper: planksV(blend(WD, CR, 0.3), 9, 0.7), dado: DK, trim: blend(WD, CR, 0.5), split: 40 }),
  json: () => ({ npcs: [{ id: 'fish_shop', x: 6, y: 2, gfx: 'fisherman', name: '낚시의 집 주인', text: '…', story: true, face: 'down' }], signs: [[11, 2, '오늘 잡힌 물고기들이 수조 안을 느긋하게 헤엄치고 있다.'], [12, 2, '오늘 잡힌 물고기들이 수조 안을 느긋하게 헤엄치고 있다.'], [8, 6, '오래된 나룻배다. 이제는 바다 대신 가게를 지킨다.'], [9, 6, '오래된 나룻배다. 이제는 바다 대신 가게를 지킨다.'], [10, 6, '오래된 나룻배다. 이제는 바다 대신 가게를 지킨다.'], [1, 7, '찌와 바늘, 릴이 가지런히 놓여 있다.'], [2, 7, '찌와 바늘, 릴이 가지런히 놓여 있다.'], [0, 3, '미끼 통이다. 뚜껑 너머로 꿈틀거리는 소리가 난다.']].map(([x, y, text]) => ({ x, y, text })) }),
  after: S => {
    paint(S, 3.6, 4.5, 4, 4, rug(blend(SE, SK, 0.3), blend(RD, WD, 0.3), { edge: 2, fig: (x, y) => (Math.abs(x) % 12 < 2 || Math.abs(y) % 10 < 2 ? blend(SE, WH, 0.3)[5] : 0) }));
    // the back wall, west to east: the buoy, a window on the sea, the rods racked behind the counter, the bait shelf, the net
    hang(S, buoy, 0, 2, 28, { dx: 2 }); hang(S, window(18, 18, blend(WD, CR, 0.5), SK), 1, 2, 20, { n: 2, dx: 8 }); glow(S, 2.4, 3.3, 22, 14, SK[6], 0.22);
    hang(S, rods, 4, 2, 8, { n: 2, dx: 2 }); hang(S, shelf(2, DK, 9, ['red', 'lawn', 'sun', 'white', 'sky'], 2), 7, 2, 18, { n: 2, dx: -2 }); hang(S, lamp, 6, 2, 40, { dx: 6 }); S.lights.push([S.px(6) + 10, S.py(2) + 6, 34, 44, 0.3, 1]);
    hang(S, net, 9, 2, 30, { n: 2, dx: 6 });
    for (const [x, y] of cellsOf(s, 'v')) stand1(S, counterV(DK, blend(WD, CR, 0.4), BR), x, y); for (const [x, y, n] of runsOf(s, 'c')) stand1(S, counter(n, DK, blend(WD, CR, 0.4), BR), x, y, n); onTop(S, tillBody(pic(12, 10, p => till(p), 0)), S.px(8) + 2, S.py(3) + 6);
    stand1(S, barrel(WD), 0, 2); stand1(S, boxes(WD, 2), 1, 2); stand1(S, barrel(blend(WD, SE, 0.3)), 0, 3);
    stand1(S, tank, 11, 2, 2, { shade: 0.4 }); glow(S, 12, 3.2, 26, 12, SK[6], 0.24); S.lights.push([S.px(12), S.py(2) + 8, 14, 30, 0.3, 0]); S.fx.push(['bubble', S.px(11.6), S.py(2.6), 16, 0.5], ['bubble', S.px(12.4), S.py(2.6), 14, 0.4]);
    stand1(S, tackle, 1, 7, 2, { shade: 0.4 }); stand1(S, boat, 8, 6, 3, { shade: 0.5 });
    exitMat(S, s, blend(SE, ST, 0.3)); for (const [x, y] of [[9, 6], [2, 6]]) S.fx.push(['glint', S.px(x) + 8, S.py(y) + 4, 8, 0.4]);
  } });
void INK; void frame;
