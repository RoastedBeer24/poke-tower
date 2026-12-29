// 마이 하우스 · 단층집 (home_1f) and the ground floor of the 2층집 (`node rooms/home_1f.mjs up` → home_1f2, whose wall has the stairs): the kitchen along the back wall (the 포켓몬 카페 /
// 요리 / 가공기 are reached across its range, cell 3,1), a sideboard and a television that part it from the low table with its four cushions. Floor and wallpaper are the player's (rooms/house.mjs).
import { blend, boards, box, clock, col, counter, frame, hang, mix, pic, plant, room, rug, stand1, step } from '../indoor.mjs'; import { curtained, cushion, doorStep, HD2, house, laid, stairs, windowLight } from './house.mjs'; import * as H from './homehd.mjs'; import { B, onTop } from '../indoor.mjs';
const UP = process.argv.includes('up'), WD = blend(col('wood'), col('sand'), 0.3), TB = blend(col('timber'), col('wood'), 0.45), CR = col('cream'), WH = col('white'), IR = col('iron'), ST = col('stone'), BR = col('brass'), SK = col('sky'), RD = col('red'), INK = 0xff241c1a;
const s = room([
  '###########',
  '###########',
  UP ? 'fssoo..#.##' : 'fssoo..####',
  '...........',
  '..ddv......',
  '...........',
  '...tt......',
  '...tt......',
  '...........'], [[8, 8], [9, 8]], 'asdal/home_farm', 0, 2, UP ? q => q.way(8, 2, 'asdal/home_2f', 0, 'down') : null);
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
// the kitchen
const fridge = pic(14, 40, p => { box(p, 0, 0, 14, 5, (i, j) => WH[j === 0 ? 6 : 5]); box(p, 0, 5, 14, 35, (i, j) => (i === 0 ? WH[6] : i === 13 ? ST[3] : j === 13 || j === 14 ? ST[j === 13 ? 2 : 6] : j > 32 ? ST[3] : step(blend(WH, SK, 0.12), 0.82 - j * 0.004))); box(p, 10, 8, 2, 4, () => IR[4]); box(p, 10, 17, 2, 7, () => IR[4]); });
const sink = (() => { const p = counter(2, blend(CR, WD, 0.35), blend(ST, WH, 0.4)); box(p, 5, 2, 12, 5, (i, j) => (i === 0 || j === 0 ? IR[2] : i === 11 || j === 4 ? IR[6] : IR[3])); box(p, 10, 0, 2, 3, () => IR[6]); box(p, 8, 0, 4, 1, () => IR[5]); box(p, 21, 2, 6, 4, (i, j) => (j === 0 ? WH[6] : CR[4 + (i & 1)])); return p; })();
const range = (() => { const p = counter(2, blend(IR, WD, 0.25), blend(IR, ST, 0.5)); for (const x of [4, 17]) box(p, x, 2, 9, 5, (i, j) => ((i === 0 || i === 8) && (j === 0 || j === 4) ? 0 : (i + j) % 3 === 0 ? IR[1] : IR[2])); box(p, 4, 13, 22, 10, (i, j) => (i === 0 || j === 0 ? IR[5] : i === 21 || j === 9 ? IR[1] : j === 2 ? BR[5] : mix(IR[1], RD[4], j > 4 && i > 3 && i < 18 ? 0.25 : 0))); return p; })();
const pot = pic(10, 8, p => { box(p, 0, 2, 10, 6, (i, j) => ((i === 0 || i === 9) && j === 5 ? 0 : IR[i < 2 ? 6 : i > 7 ? 2 : 4])); box(p, 1, 1, 8, 1, () => IR[6]); box(p, 4, 0, 2, 1, () => IR[2]); });
const kettle = pic(8, 8, p => { box(p, 1, 2, 6, 6, (i, j) => ((i === 0 || i === 5) && (j === 0 || j === 5) ? 0 : BR[i < 2 ? 6 : i > 3 ? 3 : 5])); box(p, 2, 0, 4, 2, (i, j) => (j ? BR[4] : IR[2])); box(p, 7, 3, 1, 2, () => BR[4]); });
const pans = pic(28, 12, p => { box(p, 0, 0, 28, 2, (i, j) => TB[j ? 2 : 5]); for (const [x, r, C] of [[4, 4, IR], [13, 3, BR], [22, 4, IR]]) { box(p, x, 2, 1, 2, () => IR[2]); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.hypot(i, j) <= r) p.set(x + i, 7 + j, C[Math.hypot(i, j) > r - 1 ? 2 : i + j < 0 ? 5 : 4]); } });
const jars = pic(26, 11, p => { box(p, 0, 8, 26, 3, (i, j) => TB[j === 0 ? 6 : j === 2 ? 1 : 4]); [['rose', 1], ['leaf', 7], ['gold', 13], ['plum', 19]].forEach(([c, x], k) => { const C = col(c); box(p, x, k % 2 ? 2 : 1, 5, k % 2 ? 6 : 7, (i, j) => (j === 0 ? TB[3] : i === 0 ? mix(C[6], 0xffffffff, 0.4) : C[i === 4 ? 3 : 5])); }); });
// the room
const board = (() => { const p = counter(2, WD, blend(WD, CR, 0.3)); for (const x of [3, 16]) box(p, x, 12, 11, 12, (i, j) => (i === 0 || j === 0 ? WD[6] : i === 10 || j === 11 ? WD[1] : i === 5 ? WD[2] : WD[4])); for (const x of [7, 22]) p.set(x, 18, BR[6]); return p; })();
const telly = pic(14, 25, p => { box(p, 0, 0, 14, 13, (i, j) => (i === 0 || j === 0 ? IR[5] : i === 13 || j === 12 ? IR[1] : i < 2 || j < 2 || i > 11 || j > 10 ? IR[3] : mix(SK[3], SK[6], ((i + j * 2) % 13) / 18 + (j < 5 ? 0.25 : 0)))); box(p, 5, 13, 4, 1, () => IR[2]); box(p, 0, 14, 14, 11, (i, j) => (j === 0 ? WD[6] : j < 4 ? step(WD, 0.8 - j * 0.04) : j === 4 ? WD[1] : i === 0 || i === 13 ? WD[2] : WD[4])); p.set(7, 21, BR[6]); });
const lowTable = pic(30, 29, p => { box(p, 0, 0, 30, 22, (i, j) => (i < 1 || j < 1 || i > 28 || j > 20 ? TB[i === 0 || j === 0 ? 6 : 3] : Math.abs(i - 14.5) < 5 ? step(blend(RD, CR, 0.45), 0.6 + ((j % 5) === 2 ? 0.12 : 0)) : step(TB, 0.7 - j * 0.006 + ((i * 3 + j) % 11 === 0 ? -0.08 : 0)))); box(p, 0, 22, 30, 2, (i, j) => TB[j ? 1 : 2]); for (const x of [1, 26]) box(p, x, 24, 3, 5, (i, j) => TB[i === 0 ? 4 : i === 2 ? 1 : 3]);
  box(p, 12, 8, 6, 5, (i, j) => ((i === 0 || i === 5) && (j === 0 || j === 4) ? 0 : WH[i < 2 ? 6 : 5])); box(p, 18, 9, 2, 2, () => WH[5]); box(p, 14, 7, 2, 1, () => SK[4]); for (const [x, y] of [[6, 5], [22, 5], [6, 15], [22, 15]]) box(p, x, y, 3, 3, (i, j) => (i === 1 && j === 1 ? blend(col('leaf'), CR, 0.3)[4] : WH[5 + (i + j < 2 ? 1 : 0)])); });
const shut = pic(14, 30, p => { box(p, 0, 0, 14, 30, (i, j) => (i < 2 || i > 11 || j < 2 ? TB[i === 0 || j === 0 ? 6 : 3] : mix(0xff1a1412, TB[1], 0.35 + (i % 4 === 1 ? 0.2 : 0)))); for (let j = 3; j < 29; j++) for (const k of [0, 1]) { const x = Math.round(2 + (k ? 25 - (j - 3) : j - 3) * (9 / 25)); for (const d of [0, 1]) p.set(x + d, j, WD[d ? 4 : 6]); } for (const [x, y] of [[3, 4], [10, 4], [3, 27], [10, 27], [6, 15]]) p.set(x, y, IR[2]); });
const lamp = pic(8, 10, p => { box(p, 1, 0, 6, 6, (i, j) => (j === 0 ? CR[6] : col('glow')[i === 0 || i === 5 ? 4 : 6])); box(p, 3, 6, 2, 2, () => BR[4]); box(p, 2, 8, 4, 2, () => BR[3]); });
// ---- the HD look: the same pieces as bodies (homehd.mjs)
B.boxed(fridge, 5, 13, { more: m => { H.bx(m, 2.6, 1.4, 23, 1.4, 1.4, 5, IR, 0.7); H.bx(m, 2.6, 1.4, 10, 1.4, 1.4, 8, IR, 0.7); } }); B.boxed(sink, 8, 11, { h: 10, more: H.tap }); B.boxed(range, 8, 11, { h: 10, more: H.burners }); B.boxed(board, 8, 12, { h: 10 });
H.own(pot, H.potOn(IR), 0); H.own(kettle, H.kettle(BR), 0); H.own(pans, H.pansOn(TB), 0); H.own(jars, H.jarsOn(TB), 0); H.own(telly, H.tellyStand(WD), 0); H.own(lowTable, H.lowTable(TB, blend(RD, CR, 0.35)), 0); H.own(shut, H.boarded(TB, WD), 0); H.own(lamp, H.sconce, 0);
/** something on a counter: h = its height as a body */
const set = (S, p, X, Y, lift, h, dy = -3) => (HD2 ? onTop(S, p, X, Y + dy - 5, h) : S.put(p, X, Y, { lift, shade: 0, auto: false }));
house(UP ? 'home_1f2' : 'home_1f', s, { title: '마이 하우스', floorR: WD, floor: boards(WD, { bw: 8, k: 0.62 }), wall: { paper: (u, v) => step(blend(CR, WH, 0.35), 0.8 - v * 0.002 - (u % 18 === 0 ? 0.05 : 0)), dado: blend(WD, CR, 0.25), trim: blend(CR, WD, 0.25) },
  json: () => ({ npcs: [], signs: UP ? [] : [{ x: 8, y: 2, text: '위층은 아직 없다. 집을 2층으로 늘리면 올라갈 수 있다.' }] }),
  after: S => {
    stand1(S, fridge, 0, 2); stand1(S, sink, 1, 2, 2); stand1(S, range, 3, 2, 2);
    set(S, pot, S.px(3) + 3, S.py(2) + 16, 17, 11.4); set(S, kettle, S.px(4) + 5, S.py(2) + 16, 17, 11.4); S.fx.push(['steam', S.px(3) + 8, S.py(2) + 8, 26, 0.5]);
    hang(S, jars, 1, 2, 38, { n: 2 }); hang(S, pans, 3, 2, 38, { n: 2 }); hang(S, curtained(26, 18, blend(WD, CR, 0.4), blend(CR, col('leaf'), 0.3)), 5, 2, 24, { n: 2 }); windowLight(S, 5, 2, 2, 0.6);
    // the wall that comes forward on the east side: the stairs (or the boarded doorway where they will be), a picture, a clock, a lamp
    if (UP) stairs(S, 8, 2, TB, blend(RD, col('plum'), 0.3)); else hang(S, shut, 8, 3, 0);
    hang(S, frame(18, 14, (i, j, w, h) => (j > h * 0.62 ? col('lawn')[4 + ((i + j) & 1)] : j > h * 0.45 && Math.abs(i - w * 0.6) < (j - h * 0.3) ? ST[4] : mix(SK[5], 0xffffffff, j < 3 ? 0.3 : 0)), TB), 10, 3, 26, { dx: -4 }); hang(S, clock(), 9, 3, 40, { dx: 4 }); hang(S, lamp, 7, 3, 34); S.lights.push([S.px(7) + 8, S.py(3) + 6, 34, 50, 0.32, 1]);
    // the middle of the room
    stand1(S, board, 2, 4, 2); set(S, plant('leaf', col('terra'), 3, 12, 10), S.px(2) + 3, S.py(4) + 15, 15, 10, -1); set(S, H.own(pic(9, 5, p => { box(p, 0, 0, 9, 5, (i, j) => [RD, col('sea'), col('gold')][Math.min(2, j >> 1)][j % 2 ? 3 : 5]); }), H.bookPile, 0), S.px(3) + 4, S.py(4) + 15, 15, 10);
    stand1(S, telly, 4, 4); S.lights.push([S.px(4) + 8, S.py(4) + 22, 14, 26, 0.22, 0]); S.fx.push(['glint', S.px(4) + 5, S.py(4) + 12, 20, 0.3]);
    laid(S, 1.6, 5.55, 4.8, 2.8, rug(blend(col('sea'), CR, 0.35), blend(col('navy'), col('sea'), 0.5)));
    for (const [x, y] of [[2, 6], [2, 7], [5, 6], [5, 7]]) laid(S, x, y, 0.75, 0.6, cushion(col(y === 6 ? 'gold' : 'rose')), x === 2 ? 3 : 1, 3);
    stand1(S, lowTable, 3, 7, 2, { shade: 0.3 });
    laid(S, 8, 8.15, 2, 0.7, rug(blend(col('orange'), CR, 0.3), blend(col('rust'), col('orange'), 0.5), { edge: 1 }));
    doorStep(S, s);
  } });
