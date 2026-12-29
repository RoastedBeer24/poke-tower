// 축사 (마이 하우스, game/barn.ts): built for the Pokemon that give produce. Four bays along the back wall and four along the front, two cells each, parted by rails and deep in straw, open to the
// feeding way between them where the two long troughs stand; the hay and the ledger in the middle bay, the door opposite. The first barn uses the four at the back: the front bays then hold straw
// bales (the game puts them there, ui/home/farmRooms.ts, with the troughs, what the Pokemon left and the Pokemon themselves).   node tools/pixtown/rooms/home_barn.mjs
import { blend, box, build, cellsOf, clamp, col, daylight, exitMat, frame, hang, line, mix, nz, paint, pic, planksV, rand, room, stand1, step, window } from '../indoor.mjs'; import { bits } from './farmbits.mjs'; import * as H from './homehd.mjs'; const HD2 = process.env.HD === '2';
const WD = blend(col('wood'), col('bark'), 0.3), RD = blend(blend(col('red'), col('rust'), 0.5), col('bark'), 0.35), TB = blend(col('timber'), col('bark'), 0.3), HY = blend(col('sun'), col('sand'), 0.45), EA = blend(col('earth'), col('sand'), 0.35), CR = col('cream'), IR = col('iron'), WH = col('white'), K = col('coal')[0];
const s = room([
  '##############',
  '##############',
  '..r..rH.r..r..',
  '..r..rH.r..r..',
  '..............',
  '.TTTT....TTTT.',
  '..............',
  '..r..r..r..r..',
  '..r..r..r..r..',
  '######..######'], [[6, 9], [7, 9]], 'asdal/home_farm', 4);
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
/** trodden earth, straw blown over it */
const ground = (x, y) => { const v = nz(x, y, 18, 5), b = rand(x >> 2, y, 7) > 0.955 || rand(x, y >> 2, 9) > 0.975; return b ? HY[rand(x >> 2, y, 3) > 0.5 ? 5 : 3] : step(EA, 0.44 + (v - 0.5) * 0.22 + (nz(x * 3, y * 3, 6, 2) - 0.5) * 0.1); };
/** a bay's bed: straw laid thick, its edge uneven toward the way */
const bed = (seed, up) => (i, j, w, h) => { const e = up ? j : h - 1 - j, edge = 2 + nz(i * 3 + seed * 31, 5, 9, seed) * 5; if (e < edge || i < 1 || i >= w - 1) return 0; const a = Math.floor(nz(i + seed * 40, j, 14, 3) * 4), u = a & 1 ? i + j * 2 : i * 2 - j + 80, t = rand(Math.floor(u / 3), Math.floor((a & 1 ? j : i) / 7) + a * 9, seed); return e < edge + 1.5 ? HY[2] : HY[clamp(Math.round(2.2 + t * 3.6), 2, 6)]; };
/** one cell of a rail between two bays: two boards seen along their length, a post at its near end */
const rail = near => pic(5, near ? 22 : 24, p => { const h = p.h; box(p, 1, 0, 3, h - 12, (i, j) => WD[i === 0 ? 6 : i === 2 ? 2 : 5]); if (near) { box(p, 0, h - 21, 5, 21, (i, j) => (j < 2 ? WD[6] : WD[i === 0 ? 5 : i > 3 ? 1 : 3])); } else { box(p, 1, h - 12, 3, 12, (i, j) => WD[j % 6 < 2 ? 1 : i === 0 ? 4 : 2]); } });
const straw = (p, x0, y0, w, h, seed, pal = HY) => box(p, x0, y0, w, h, (i, j) => pal[clamp(Math.round(2.4 + rand(i + j * 2 >> 2, j, seed) * 3.2 - (j / h) * 1.2 + (j < 2 ? 0.8 : 0)), 1, 6)]);
/** a bale: bound with twine */
const bale = (w = 28, h = 16, seed = 1) => pic(w, h, p => { box(p, 0, 0, w, 5, (i, j) => HY[clamp(Math.round(4.6 + rand(i >> 2, j, seed) * 1.6 - (j === 4 ? 1 : 0)), 2, 6)]); straw(p, 0, 5, w, h - 5, seed); for (const x of [Math.round(w * 0.28), Math.round(w * 0.7)]) for (let j = 0; j < h; j++) p.set(x, j, RD[j < 5 ? 5 : 3]); box(p, 0, h - 1, w, 1, () => HY[1]); });
const fork = pic(9, 34, p => { line(p, 4, 9, 4, 33, WD[5]); for (const x of [1, 4, 7]) box(p, x, 0, 1, 7, (i, j) => IR[j < 2 ? 6 : 4]); box(p, 1, 7, 7, 1, () => IR[4]); box(p, 4, 8, 1, 2, () => IR[3]); });
/** the hay in the middle bay, forked up against the wall */
const heap = pic(15, 46, p => { p.put(fork, 5, 0); for (let j = 0; j < 46; j++) for (let i = 0; i < 15; i++) { const top = 18 + Math.abs(i - 6) * 0.7 + rand(i, 2, 4) * 2; if (j < top) continue; p.set(i, j, HY[clamp(Math.round(2 + rand((i * 2 + j) >> 2, (j - i) >> 1, 8) * 3.6 - (j / 46) * 1.4 + (j < top + 3 ? 1.2 : 0)), 1, 6)]); } });
const rack = seed => pic(26, 18, p => { straw(p, 2, 1, 22, 11, seed); box(p, 0, 4, 26, 2, (i, j) => WD[j ? 2 : 5]); box(p, 1, 13, 24, 3, (i, j) => WD[j === 0 ? 5 : j === 2 ? 1 : 3]); for (let x = 1; x < 26; x += 6) box(p, x, 4, 2, 11, i => WD[i ? 2 : 5]); });
const ledger = frame(16, 19, (i, j) => (j < 3 ? RD[4] : j % 3 === 1 && i > 1 && i < 13 - (j * 5) % 6 ? CR[2] : CR[6]), WD);
const lantern = pic(9, 14, p => { box(p, 3, 0, 3, 2, () => IR[3]); box(p, 1, 2, 7, 2, (i, j) => IR[j ? 2 : 5]); box(p, 1, 4, 7, 7, (i, j) => (i === 0 || i === 6 ? IR[3] : col('glow')?.[6 - (Math.abs(i - 3) >> 1)] ?? col('sun')[6])); box(p, 0, 11, 9, 2, (i, j) => IR[j ? 1 : 4]); });
build('home_barn', s, { key: 'asdal/home_barn', title: '축사', floorR: EA, wallR: RD, floor: ground, wallF: (u, v) => { u = Math.round(u); v = Math.round(v); if (v < 4) return TB[v === 0 ? 6 : v === 3 ? 1 : 3]; if (v === 30 || v === 31 || v === 32) return TB[v === 30 ? 5 : v === 32 ? 0 : 3]; if (v > 52) return TB[v === 53 ? 4 : 1]; return planksV(RD, 9, 0.5)(u, v); },
  after: S => {
    [0, 3, 9, 12].forEach((x, k) => { paint(S, x, 2, 2, 2, bed(k + 1, 0), 0, 2); paint(S, x, 7, 2, 2, bed(k + 7, 1), 0, -2); });
    // light through the two high windows, and the lanterns' on the beams
    for (const x of [1, 10, 13]) daylight(S, x, 4.4, 30, 16, col('sun')[6], 0.16);
    for (const [x, y] of [[3, 5], [11, 5], [7, 7.5]]) { S.lights.push([S.px(x), S.py(y), 34, 66, HD2 ? 0.17 : 0.42, 1]); }
    cellsOf(s, 'r').forEach(([x, y]) => stand1(S, H.own(rail(y === 3 || y === 8), H.railBit(WD, y === 3 || y === 8), 0), x, y, 1, { shade: 0.2 }));
    stand1(S, H.own(heap, H.hayHeap, 0), 6, 2, 1, { shade: 0 }); stand1(S, H.own(bale(15, 17, 9), m => H.baleOf(m, -7.4, 0, 0, 14.8, 12, 10, 9), 0), 6, 3, 1, { shade: 0.3 });
    for (const [x, k] of [[0, 1], [3, 2], [9, 3], [12, 4]]) { hang(S, H.own(rack(k), H.hayRack(WD, k), 0), x, 2, 11, { n: 2 }); if (k !== 2 && k !== 3) hang(S, window(14, 12, TB, col('sky'), { live: 1 }), x, 2, 36, { n: 2 }); else { hang(S, H.own(lantern, H.lantern(IR), 0), x, 2, 33, { n: 2 }); if (HD2) S.lights.push([S.px(x) + 16, S.py(2) + 8, 38, 52, 0.34, 1]); } }
    hang(S, ledger, 7, 2, 17, { dx: 2 });
    exitMat(S, s, blend(WD, HY, 0.3)); } });
// --- what changes: the troughs (empty, with a little feed, full), what each Pokemon leaves, the bales in the bays not opened yet ---
// low enough that whoever stands on the way behind it is seen (13 px)
const trough = full => pic(62, 13, p => { const D = mix(WD[0], K, 0.4); box(p, 0, 0, 62, 7, (i, j) => (i < 2 || i > 59 || j === 0 || j === 6 ? WD[j === 0 ? 6 : j === 6 ? 4 : 5] : D));
  if (full) box(p, 2, 1, 58, 5, (i, j) => { if (full === 1 && nz(i * 2, j * 5, 9, 4) < 0.62 - j * 0.09) return j === 0 ? mix(D, K, 0.4) : D; const u = rand(i >> 1, j, 6); return u > 0.9 ? col('lawn')[4] : HY[clamp(Math.round(2.6 + u * 3 - j * 0.12), 2, 6)]; });
  box(p, 0, 7, 62, 4, (i, j) => (i % 20 === 0 || i % 20 === 1 ? WD[i % 20 ? 1 : 4] : j === 0 ? WD[5] : j === 3 ? WD[1] : WD[3])); for (const x of [4, 29, 54]) box(p, x, 11, 4, 2, (i) => WD[i === 0 ? 4 : i === 3 ? 0 : 2]); });
const milk = pic(12, 17, p => { box(p, 3, 0, 6, 2, (i, j) => IR[j ? 4 : 6]); box(p, 4, 2, 4, 2, i => IR[i < 1 ? 6 : 3]); for (let j = 4; j < 17; j++) { const r = j < 7 ? 2.6 + (j - 4) * 0.9 : 5; for (let i = 0; i < 12; i++) { const u = (i - 5.5) / r; if (Math.abs(u) <= 1.05) p.set(i, j, j === 16 ? IR[1] : j === 8 || j === 14 ? IR[2] : u < -0.55 ? IR[6] : u < 0.2 ? IR[5] : u < 0.7 ? IR[4] : IR[2]); } } box(p, 0, 7, 1, 4, () => IR[3]); box(p, 11, 7, 1, 4, () => IR[1]); });
const basket = f => pic(15, 14, p => { f(p); box(p, 0, 6, 15, 8, (i, j) => { const e = j > 5 ? 1 : 0; return i < e || i > 14 - e ? 0 : j < 2 ? WD[(i + j) % 3 ? 5 : 3] : WD[(i >> 1) + (j >> 1) & 1 ? 4 : 2]; }); });
const egg = basket(p => { for (const [x, y] of [[3, 3], [9, 3], [6, 1]]) box(p, x - 2, y - 1, 6, 7, (i, j) => (((i === 0 || i === 5) && (j < 2 || j > 5)) || (j === 0 && (i < 2 || i > 3)) ? 0 : i < 2 && j < 4 ? WH[6] : CR[j > 4 ? 4 : 6])); });
const wool = basket(p => { for (const [x, y, r] of [[4, 5, 4], [10, 5, 4], [7, 3, 4]]) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j < r * r + 1 && y + j >= 0) p.set(x + i, y + j, WH[(i + j < -2) ? 6 : (i * 3 + j * 5 + 40) % 7 === 0 ? 3 : i + j > 3 ? 3 : 5]); });
const honey = pic(12, 14, p => { const G = blend(col('orange'), col('sun'), 0.5); box(p, 2, 0, 8, 3, (i, j) => (j === 2 ? WD[2] : CR[j ? 4 : 6])); box(p, 1, 3, 10, 11, (i, j) => (((i === 0 || i === 9) && (j === 0 || j === 10)) ? 0 : i === 1 && j > 1 && j < 8 ? G[6] : i > 7 ? G[2] : j < 2 ? G[5] : G[4])); box(p, 3, 7, 6, 4, (i, j) => (j === 0 || j === 3 ? CR[4] : CR[6])); });
bits({ barn_trough_0: trough(0), barn_trough_1: trough(1), barn_trough_2: trough(2), barn_bales: bale(28, 17, 3), barn_milk: milk, barn_egg: egg, barn_wool: wool, barn_honey: honey });
