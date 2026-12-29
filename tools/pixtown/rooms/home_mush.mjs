// 버섯 재배장 (마이 하우스, game/mushroom.ts): a log house with no window. The oak logs lie on trestles in two ranks of four with room to walk round each, the first rank along the back wall (the
// first mushroom house uses that one), the second before it. The water butt with its sprayer stands in the north-west corner, the humidity dial and the vent's shutter are on the wall in the
// middle, jars of spores on the shelf in the north-east corner; a few small lamps, moss where it is wettest. The logs, what grows on them, the mist and the keepers are the game's
// (ui/home/farmRooms.ts).   node tools/pixtown/rooms/home_mush.mjs
import { blend, box, build, cellsOf, clamp, col, cyl, exitMat, flags, glow, hang, line, mix, nz, paint, pic, rand, room, runsOf, shelf, stand1, step } from '../indoor.mjs'; import { barrel } from '../props.mjs'; import { bits } from './farmbits.mjs'; import * as BODY from './homehd.mjs'; import { cask } from '../indoor.mjs'; const HD2 = process.env.HD === '2';
const K = col('coal')[0], BK = blend(col('bark'), col('earth'), 0.35), MO = blend(col('moss'), col('leaf'), 0.35), ST = blend(blend(col('stone'), col('bark'), 0.35), col('moss'), 0.18), WD = blend(col('wood'), col('bark'), 0.4), IR = col('iron'), WH = col('white'), CR = col('cream'), BR = col('brass'), SE = blend(col('sea'), col('sky'), 0.4);
const s = room([
  '##############',
  '##############',
  'bLL.LL..LL.LLs',
  '..............',
  '..............',
  '.LL.LL..LL.LL.',
  '..............',
  '..............',
  '######..######'], [[6, 8], [7, 8]], 'asdal/home_farm', 5);
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
/** the wall: round logs laid on one another, moss in the joints low down */
const logs = (u, v) => { u = Math.round(u); v = Math.round(v); if (v < 3) return BK[v === 0 ? 5 : 2]; const j = (v - 3) % 9, r = Math.floor((v - 3) / 9); if (j === 0) return v > 34 && nz(u, r * 9, 16, 5) > 0.5 ? MO[2] : BK[0]; if (v > 38 && nz(u * 1.4, v * 2, 12, 9) > 0.66) return MO[clamp(5 - (j >> 1), 2, 5)];
  return step(BK, 0.62 - Math.abs(j - 3) * 0.07 + (nz(u * 0.7 + r * 60, v * 3, 9, 4) - 0.5) * 0.16 - ((u + r * 23) % 58 === 0 ? 0.2 : 0)); };
const fl = flags(ST, { k: 0.42 }), floor = (x, y) => { const m = nz(x, y, 26, 8), c = fl(x, y); return m > 0.68 && c !== ST[1] ? mix(c, MO[3], nz(x, y, 7, 3) > 0.5 ? 0.45 : 0.25) : m > 0.6 && c === ST[1] ? MO[2] : c; };
const dial = pic(17, 17, p => { for (let j = 0; j < 17; j++) for (let i = 0; i < 17; i++) { const d = Math.hypot(i - 8, j - 8); if (d > 8.4) continue; const a = Math.atan2(j - 8, i - 8); p.set(i, j, d > 6.6 ? BR[i + j < 15 ? 6 : 2] : d > 4.6 && j < 11 ? (a < -2.2 || a > 2.6 ? col('sun')[5] : a < -0.9 ? col('lawn')[4] : SE[4]) : WH[6]); } line(p, 8, 9, 11, 4, col('red')[3]); p.set(8, 9, K); });
const vent = pic(20, 15, p => { box(p, 0, 0, 20, 15, (i, j) => (i < 2 || j < 2 || i > 17 || j > 12 ? WD[i === 0 || j === 0 ? 6 : i === 19 || j === 14 ? 1 : 3] : (j - 2) % 4 === 3 ? K : WD[(j - 2) % 4 === 0 ? 5 : 2])); line(p, 17, 14, 17, 14, IR[5]); });
const lamp = pic(9, 13, p => { box(p, 4, 0, 1, 3, () => IR[3]); box(p, 2, 3, 5, 2, (i, j) => IR[j ? 2 : 5]); box(p, 2, 5, 5, 6, (i) => (i === 0 || i === 4 ? IR[3] : BR[6])); box(p, 1, 11, 7, 2, (i, j) => IR[j ? 1 : 4]); });
const sprayer = pic(14, 14, p => { cyl(p, 5, 4, 13, 4, BR, { cap: 0.35 }); line(p, 8, 5, 13, 1, BR[3]); box(p, 11, 0, 3, 3, () => BR[5]); });
build('home_mush', s, { key: 'asdal/home_mush', title: '버섯 재배장', floorR: ST, wallR: BK, floor, wallF: logs, sky: [6, 8, 9],
  after: S => {
    // damp earth under both ranks of trestles
    for (const y of [2, 5]) for (const [x, w] of [[0, 6], [8, 6]]) paint(S, x, y, w, 1, (i, j, W, h) => { const e = Math.min(i, W - 1 - i, j + 3, h + 3 - j); return e < nz(i * 2, j * 2, 8, 6) * 6 ? 0 : step(blend(col('earth'), BK, 0.4), 0.3 + (nz(i * 3, j * 3, 8, 3) - 0.5) * 0.26 + (rand(i, j, 5) > 0.94 ? 0.2 : 0)); }, 0, y === 2 ? 4 : 3);
    // green-gold lamps: the only light there is
    for (const x of [3, 10]) { hang(S, BODY.own(lamp, BODY.lantern(IR), 0), x, 2, 32); S.lights.push([S.px(x) + 8, S.py(2) + 6, 34, 60, 0.4, 1]); if (!HD2) glow(S, x + 0.5, 3.4, 44, 20, BR[6], 0.15); }
    S.lights.push([S.px(7), S.py(6), 20, 70, 0.22, 0]);
    hang(S, BODY.own(dial, BODY.dialBody, 0), 6, 2, 22, { dx: -3 }); hang(S, BODY.own(vent, BODY.ventBody(WD), 0), 7, 2, 23, { dx: 6 });
    for (const [x, y] of cellsOf(s, 'b')) { stand1(S, cask(barrel(blend(WD, SE, 0.2)), blend(WD, SE, 0.2)), x, y); stand1(S, BODY.own(sprayer, BODY.sprayerBody, 0), x, y, 1, HD2 ? { dy: -1, z: 16.6, shade: 0 } : { dx: 3, dy: 1, z: 12, shade: 0 }); }
    for (const [x, y, n] of runsOf(s, 's')) stand1(S, shelf(n, WD, 6, ['pink', 'violet', 'orange', 'cream', 'white'], 3), x, y, n);
    exitMat(S, s, blend(MO, BK, 0.4)); } });
// --- the logs: a trestle (always), the log on it, what grows ---
const OAK = blend(col('bark'), col('stone'), 0.2), END = blend(col('sand'), col('wood'), 0.4), W = 30, H = 23, TOP = 9;   // TOP = the row the log's back lies on
const trestle = p => { for (const x of [3, 23]) { line(p, x, 18, x - 2, H - 1, WD[4]); line(p, x + 1, 18, x - 1, H - 1, WD[2]); line(p, x + 3, 18, x + 5, H - 1, WD[3]); box(p, x - 2, 18, 8, 2, (i, j) => WD[j ? 2 : 5]); } box(p, 8, 20, 15, 1, i => WD[i % 5 ? 3 : 2]); };
const log = p => { box(p, 0, TOP, W, 11, (i, j) => { if (i < 5) { const u = (i - 2.2) / 2.7, v = (j - 5) / 5.4, d = u * u + v * v; return d > 1 ? (i > 2 ? OAK[1] : 0) : d > 0.72 ? OAK[2] : END[d < 0.12 ? 3 : d > 0.36 && d < 0.5 ? 4 : 5]; } return j === 10 && (i > W - 3) ? 0 : step(OAK, 0.72 - j * 0.052 + (nz(i * 0.8, j * 4, 7, 3) - 0.5) * 0.24 - ((i * 7 + j * 3) % 23 === 0 ? 0.16 : 0)); });
  for (const [x, y] of [[9, TOP + 6], [17, TOP + 3], [24, TOP + 7]]) { box(p, x, y, 3, 2, (i, j) => MO[j ? 2 : 4]); } };
/** one mushroom standing on (x, y): cap w wide and h high, the stalk under it */
const shroom = (p, x, y, w, h, st, C, spot = null) => { box(p, x - (w > 6 ? 1 : 0), y - st, w > 6 ? 3 : 2, st, (i) => CR[i === 0 ? 6 : 3]); for (let j = 0; j < h; j++) { const r = (w / 2) * Math.sqrt(1 - ((h - 1 - j) / h) ** 2 * 0.92); for (let i = Math.round(-r); i < r; i++) p.set(x + i + 1, y - st - h + j, j === h - 1 ? C[1] : i < -r * 0.3 ? C[j ? 5 : 6] : i > r * 0.45 ? C[2] : C[4]); } if (spot && w > 5) { p.set(x - 1, y - st - h + 1, spot); p.set(x + 2, y - st - h + 2, spot); } };
const KIND = { mushroom: { C: blend(col('orange'), col('bark'), 0.45), at: [[8, 1, 6, 4, 2], [13, 0, 5, 3, 3], [16, 3, 5, 3, 1], [21, 1, 6, 4, 2], [26, 2, 5, 3, 2], [11, 5, 5, 3, 1], [23, 6, 5, 3, 1]] },
  bigmushroom: { C: blend(col('red'), col('bark'), 0.42), spot: CR[6], at: [[11, 1, 12, 7, 3], [21, 2, 14, 8, 3]] }, balm: { C: blend(col('pink'), col('violet'), 0.35), spot: WH[6], at: [[9, 1, 8, 5, 4], [16, 0, 11, 6, 5], [24, 2, 8, 5, 3]] } };
const all = { mush_rack: pic(W, H, trestle), mush_log: pic(W, H, p => { trestle(p); log(p); }) };
for (const [id, q] of Object.entries(KIND)) for (const st of [1, 2, 3]) for (const g of [0, 1]) all[`mush_${id}_${st}${g ? 's' : ''}`] = pic(W, H, p => { trestle(p); log(p); q.at.forEach(([x, y, w, h, t], k) => { if (st === 1) { if (k < 5) { box(p, x, TOP + 2 + y - 2, 2, 2, (i, j) => (j ? CR[4] : q.C[6])); if (w > 6) box(p, x + 4, TOP + 2 + y - 1, 2, 2, (i, j) => (j ? CR[4] : q.C[6])); } return; }
  const f = st === 2 ? 0.62 : 1; shroom(p, x, TOP + 2 + y, Math.max(3, Math.round(w * f)), Math.max(2, Math.round(h * f)), Math.max(1, Math.round(t * f)), q.C, st === 3 ? q.spot : null); });
  if (g) for (let k = 0; k < 14; k++) { const x = 6 + Math.floor(rand(k, 1, 3) * 23), y = TOP - 5 + Math.floor(rand(k, 2, 5) * 13); if (p.get(x, y) || k & 1) p.set(x, y, BR[k % 3 ? 6 : 5]); } });
bits(all);
