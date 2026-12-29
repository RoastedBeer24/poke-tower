// 풍차 (마이 하우스, game/home.ts 'mill'): the inside of the round tower. The stones stand in the middle on their oak frame: the shaft comes down from the cap above, its great wheel turning the
// runner stone under the hopper, and the meal falls into the trough at the front; wheat in sacks along the west wall, flour bins and a sack scale along the east, a hoist's rope and hook, the
// stairs to the cap (roped off). The works turn by themselves (sprites of the game's, chars/mill_works.png and mill_idle.png).   node tools/pixtown/rooms/home_mill.mjs
import { blend, boards, box, build, clamp, col, daylight, exitMat, frame, hang, line, mix, nz, paint, pic, rand, room, runsOf, stand1, step, window } from '../indoor.mjs'; import { bits } from './farmbits.mjs'; import * as BODY from './homehd.mjs'; const HD2 = process.env.HD === '2';
const PL = blend(col('cream'), col('white'), 0.35), WD = blend(col('wood'), col('bark'), 0.25), OK = blend(col('timber'), col('bark'), 0.35), ST = blend(col('stone'), col('warm'), 0.3), IR = col('iron'), CR = blend(col('cream'), col('sand'), 0.2), HY = blend(col('sun'), col('sand'), 0.45), WH = col('white'), K = col('coal')[0], RP = blend(col('sand'), col('bark'), 0.25);
const s = room([
  '###########',
  '###########',
  'ww.MMMMMbbt',
  'w..MMMMM...',
  '...MMMMM...',
  'w.........c',
  '...........',
  '...........',
  '####...####'], [[4, 8], [5, 8], [6, 8]], 'asdal/home_farm', 6);
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
/** plastered stone: courses show where the plaster has gone, a beam's shadow at the top */
const wall = (u, v) => { u = Math.round(u); v = Math.round(v); if (v < 4) return OK[v === 0 ? 6 : v === 3 ? 0 : 3]; const r = Math.floor(v / 7), i = (u + (r & 1) * 8) % 17, bare = v > 44 || nz(u * 1.2, v * 1.6, 20, 7) > 0.68; if (bare) return i === 0 || v % 7 === 0 ? ST[1] : step(ST, 0.55 + (rand(r, Math.floor((u + (r & 1) * 8) / 17), 5) - 0.5) * 0.2 + (v % 7 === 1 ? 0.08 : 0)); return step(PL, 0.74 - v * 0.003 + (nz(u, v, 18, 4) - 0.5) * 0.12 - (v < 7 ? 0.16 : 0)); };
const deck = boards(WD, { bw: 9, len: 60, k: 0.5 }), dusty = (x, y) => { const d = nz(x, y, 24, 6); return d > 0.6 && y % 9 ? mix(deck(x, y), WH[6], Math.min(0.42, (d - 0.6) * 2.4)) : deck(x, y); };
const sack = (C, seed, mark = 0) => pic(14, 16, p => { for (let j = 0; j < 16; j++) for (let i = 0; i < 14; i++) { const u = (i - 6.5) / (j < 5 ? 3.4 + j * 0.7 : 7), v = (j - 9) / 7.2; if (j < 3 ? Math.abs(i - 6.5) > 3 - j * 0.6 : Math.abs(u) > 1 || (v > 0.8 && Math.abs(u) > 0.88)) continue; p.set(i, j, j === 3 ? RP[1] : j < 3 ? C[5 - (i > 7 ? 2 : 0)] : step(C, 0.76 - u * 0.17 - v * 0.13 + (nz(i * 4 + seed * 30, j * 4, 9, 2) - 0.5) * 0.16)); } if (mark) { line(p, 6, 8, 6, 12, HY[2]); for (const [x, y] of [[5, 8], [8, 8], [5, 10], [8, 10]]) p.set(x, y, HY[3]); } });
const sacks = (n, C, seed, mark) => pic(n * 15, 27, p => { for (let k = 0; k < n; k++) p.put(sack(C, seed + k, mark), k * 14, 11); if (n > 1) p.put(sack(C, seed + 9, mark), 8, 0); });
const bin = pic(30, 24, p => { box(p, 0, 0, 30, 9, (i, j) => (i < 2 || i > 27 || i === 14 || i === 15 || j === 0 || j === 8 ? OK[j === 0 ? 6 : 4] : WH[clamp(6 - (nz(i * 5, j * 5, 9, 3) > 0.62 ? 1 : 0) - (j < 2 ? 2 : 0), 2, 6)])); box(p, 0, 9, 30, 15, (i, j) => (i === 0 || i === 29 || i === 14 || i === 15 ? OK[i === 0 ? 5 : 1] : j % 5 === 4 ? OK[1] : OK[j % 5 === 0 ? 5 : 3])); line(p, 20, 3, 25, -2, WD[5]); });
const scale = pic(15, 25, p => { box(p, 6, 2, 3, 17, i => IR[i === 0 ? 6 : i === 2 ? 2 : 4]); box(p, 1, 3, 13, 2, (i, j) => IR[j ? 2 : 6]); box(p, 0, 9, 5, 2, (i, j) => col('brass')[j ? 2 : 6]); box(p, 10, 9, 5, 2, (i, j) => col('brass')[j ? 2 : 6]); line(p, 2, 5, 2, 8, IR[4]); line(p, 12, 5, 12, 8, IR[4]); box(p, 11, 6, 3, 3, () => IR[3]); box(p, 1, 19, 13, 6, (i, j) => (j === 0 ? OK[6] : j === 5 ? OK[1] : OK[3])); });
const hoist = pic(9, 40, p => { box(p, 2, 0, 5, 5, (i, j) => IR[(i === 0 || j === 0) ? 5 : 2]); line(p, 4, 5, 4, 32, RP[5]); for (let j = 6; j < 32; j += 3) p.set(4, j, RP[2]); box(p, 3, 32, 3, 2, () => IR[4]); for (const [x, y] of [[4, 34], [4, 35], [4, 36], [3, 37], [2, 37], [1, 36], [1, 35]]) p.set(x, y, IR[5]); });
const chest = pic(14, 18, p => { box(p, 0, 0, 14, 6, (i, j) => OK[j === 0 ? 6 : 5]); box(p, 0, 6, 14, 12, (i, j) => (j === 0 ? K : i === 0 || i === 13 ? IR[3] : j % 4 === 3 ? OK[1] : OK[3])); box(p, 6, 7, 3, 3, () => col('brass')[5]); });
const note = frame(16, 17, (i, j) => (j < 3 ? HY[4] : j % 3 === 1 && i > 1 && i < 12 - (j * 7) % 4 ? CR[2] : CR[6]), OK);
build('home_mill', s, { key: 'asdal/home_mill', title: '풍차 방앗간', floorR: WD, wallR: PL, floor: dusty, wallF: wall,
  after: S => {
    // the round of flour that has settled about the stones
    paint(S, 1.6, 2.6, 7.8, 3.8, (i, j, w, h, c) => { const d = Math.hypot((i - w / 2) / (w / 2), (j - h / 2) / (h / 2)); return d < 1 && nz(i * 2, j * 3, 10, 5) > 0.36 + d * 0.34 ? mix(c, WH[6], 0.34 * (1 - d * 0.6)) : 0; });
    for (const [x, rx] of [[1, 34], [8, 34]]) { hang(S, window(15, 17, OK, col('sky'), { live: 1 }), x, 2, 28, { dx: x === 1 ? -6 : 0 }); daylight(S, x + 0.5, 4.6, rx, 22, col('sun')[6], 0.22); }
    if (HD2) for (const x of [2, 9]) { hang(S, BODY.own(pic(9, 13, () => 0, 0), BODY.lantern(IR), 0), x, 2, 36, { dx: x === 2 ? 4 : -7 }); S.lights.push([S.px(x) + 8, S.py(2) + 10, 40, 72, 0.6, 1]); } else S.lights.push([S.px(5) + 8, S.py(5), 40, 90, 0.34, 0], [S.px(2), S.py(4), 24, 50, 0.2, 1], [S.px(9), S.py(4), 24, 50, 0.2, 1]);
    hang(S, note, 2, 2, 17, { dx: -2 }); hang(S, BODY.own(hoist, BODY.hoistBody, 0), 9, 2, 26, { dx: 8 });
    for (const [x, y, n] of runsOf(s, 'w')) stand1(S, BODY.own(sacks(n, CR, x + y, 1), m => { for (let k = 0; k < n; k++) BODY.put(m, BODY.sackOf(CR, 1.05, HY), (k - (n - 1) / 2) * 14, 0, 0); if (n > 1) BODY.put(m, BODY.sackOf(CR, 1, HY), 0.6, -4, 8.4); }, 0), x, y, n);
    for (const [x, y, n] of runsOf(s, 'b')) stand1(S, BODY.own(bin, BODY.flourBin(OK), 0), x, y, n);
    for (const [x, y] of runsOf(s, 't')) stand1(S, BODY.own(scale, BODY.scaleBody(OK), 0), x, y); for (const [x, y] of runsOf(s, 'c')) stand1(S, BODY.own(chest, BODY.chestBody(OK), 0), x, y);
    exitMat(S, s, blend(OK, CR, 0.4)); } });
// --- the works (n pictures a turn of one cog): the frame and the bed stone stand still, the wheel's cogs, the runner's furrows and the shaft go round ---
const N = 8, W = 78, H = 84, cx = 39, ell = (p, x, y, rx, ry, f) => { for (let j = -Math.ceil(ry); j <= ry; j++) for (let i = -Math.ceil(rx); i <= rx; i++) { const d = Math.hypot(i / rx, j / ry); if (d <= 1) { const c = f(i, j, d, Math.atan2(j / ry, i / rx)); if (c) p.set(x + i, y + j, c); } } };
const works = (t, meal) => pic(W, H, p => {
  // the oak frame: two posts at the back carry the beam the great wheel hangs under
  for (const x of [5, W - 11]) box(p, x, 12, 6, H - 22, i => OK[i === 0 ? 5 : i > 4 ? 1 : 3]); box(p, 2, 6, W - 4, 7, (i, j) => (j === 0 ? OK[6] : j === 6 ? OK[1] : OK[i % 13 === 0 ? 2 : 4]));
  // the shaft down to the stones, its banding climbing as it turns
  box(p, cx - 3, 0, 7, 52, (i, j) => ((j + Math.round((t / N) * 9) + i) % 9 === 0 ? IR[i < 3 ? 5 : 3] : OK[i === 0 ? 5 : i < 3 ? 6 : i > 5 ? 1 : 3]));
  // the great wheel: a rim of cogs, eight spokes
  const wy = 25, turn = (t / N) * (Math.PI * 2 / 24); for (let k = 0; k < 24; k++) { const a = k * Math.PI * 2 / 24 + turn, x = cx + Math.cos(a) * 28, y = wy + Math.sin(a) * 9.4; box(p, Math.round(x) - 1, Math.round(y) - (Math.sin(a) > 0 ? 0 : 2), 3, Math.sin(a) > 0 ? 6 : 4, (i, j) => WD[j === 0 ? 6 : i === 2 ? 1 : Math.sin(a) > 0 ? 4 : 2]); }
  ell(p, cx, wy + 3, 27, 9, (i, j, d) => (d > 0.78 && j > 0 ? OK[1] : 0)); ell(p, cx, wy, 27, 9, (i, j, d, a) => { if (d > 0.76) return d > 0.93 ? OK[2] : OK[a < 0 ? 5 : 4]; const q = (((a - turn) % (Math.PI / 4)) + Math.PI / 4) % (Math.PI / 4), wd = 0.1 / Math.max(0.2, d); return Math.min(q, Math.PI / 4 - q) < wd ? OK[a < 0 ? 4 : 5] : 0; });
  box(p, cx - 4, wy - 5, 9, 9, (i, j) => (j === 0 ? IR[6] : IR[i < 3 ? 5 : i > 6 ? 1 : 3])); box(p, cx - 3, 0, 7, wy - 5, (i, j) => ((j + Math.round((t / N) * 9) + i) % 9 === 0 ? IR[i < 3 ? 5 : 3] : OK[i === 0 ? 5 : i < 3 ? 6 : i > 5 ? 1 : 3]));
  // the hopper and its shoe, over the runner stone; grain in it
  box(p, cx + 7, 41, 20, 10, (i, j) => { const e = Math.floor(j * 0.7); return i < e || i > 19 - e ? 0 : j < 2 ? (i < 2 || i > 17 ? OK[6] : meal ? HY[4 + ((i + j) & 1)] : OK[1]) : i === e ? OK[6] : i > 17 - e ? OK[1] : OK[j % 3 === 2 ? 2 : 4]; }); line(p, cx + 10, 51, cx + 5, 54, OK[5]);
  // the runner stone (turning) on the bed stone (still)
  const sy = 57, st = (t / N) * (Math.PI * 2 / 8); box(p, cx - 27, sy, 55, 6, (i, j) => { const u = Math.abs(i - 27) / 27; return j + 0 > 6 * 1 ? 0 : step(ST, 0.6 - u * 0.2 - (i > 40 ? 0.14 : 0) - (((i + Math.round((t / N) * 7)) % 7 === 0) ? 0.1 : 0)); });
  ell(p, cx, sy + 6, 27, 9, (i, j) => (j > 0 ? step(ST, 0.5 - (i > 12 ? 0.16 : 0)) : 0)); ell(p, cx, sy, 27, 9, (i, j, d, a) => { if (d > 0.94) return ST[a < 0 ? 5 : 3]; if (d < 0.17) return K; const q = (((a - st + d * 0.5) % (Math.PI / 4)) + Math.PI / 4) % (Math.PI / 4); return q < 0.09 / Math.max(0.25, d) ? ST[2] : step(ST, 0.78 - (i / 27) * 0.08); });
  box(p, cx - 3, 36, 7, sy - 35, (i, j) => ((j + Math.round((t / N) * 9) + i) % 9 === 0 ? IR[i < 3 ? 5 : 3] : OK[i === 0 ? 5 : i < 3 ? 6 : i > 5 ? 1 : 3])); box(p, cx - 6, sy - 3, 13, 3, (i, j) => IR[j === 0 ? 6 : 3]);
  // the oak tub round the stones, its hoop, and the spout with the meal running into the trough
  box(p, cx - 30, sy + 9, 61, 15, (i, j) => { const u = (i - 30) / 30.5, lift = Math.round((1 - Math.sqrt(1 - Math.min(1, u * u))) * 9); if (j < -lift + 0 || j > 14 - lift) return 0; return j + lift === 9 || j + lift === 10 ? IR[i > 44 ? 2 : 4] : i % 7 === 0 ? OK[1] : step(OK, 0.62 - Math.abs(u) * 0.22 - (u > 0.4 ? 0.1 : 0)); });
  box(p, cx - 30, sy + 1, 61, 9, (i, j) => { const u = (i - 30) / 30.5, y = j - 9 + 9 * Math.sqrt(Math.max(0, 1 - u * u)); return Math.abs(u) > 0.9 && y > -4 ? OK[u < 0 ? 5 : 2] : 0; });
  box(p, cx - 4, sy + 13, 9, 3, (i, j) => OK[j === 0 ? 6 : 4]); if (meal) box(p, cx - 2, sy + 16, 5, 5, (i, j) => ((i * 3 + j + t) % 4 === 0 ? 0 : WH[(j + t) & 1 ? 6 : 5])); box(p, cx - 10, sy + 20, 21, 6, (i, j) => (j < 2 ? (i < 1 || i > 19 ? OK[6] : meal ? WH[6 - (i % 5 === 2 ? 1 : 0)] : OK[j ? 2 : 1]) : OK[j === 5 ? 1 : i % 6 === 0 ? 2 : 4])); });
// grinding (a batch of 밀가루 is in the 가공기): grain in the hopper, meal in the trough; else they only turn with the wind
bits({ mill_works: { pics: Array.from({ length: N }, (_, t) => works(t, 1)), loop: 110 }, mill_idle: { pics: Array.from({ length: N }, (_, t) => works(t, 0)), loop: 190 } });
