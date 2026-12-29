// 마이 하우스 · 2층: the bedroom. Along the back wall the desk with the box terminal and a notebook, the television with its game console, a clock, a window; the bed, a rug; the stairs down in a
// slot of the wall. The bed takes its two cells (3,… the old map let one walk through its head: owner's rule, what is drawn and what stops you agree). Floor and wallpaper are the player's.
import { bed, blend, boards, box, clock, col, frame, hang, mix, pic, room, rug, stand1, step } from '../indoor.mjs'; import { curtained, house, laid, stairs, windowLight } from './house.mjs'; import * as H from './homehd.mjs';
const WD = blend(col('wood'), col('sand'), 0.3), TB = blend(col('timber'), col('wood'), 0.45), CR = col('cream'), WH = col('white'), IR = col('iron'), BR = col('brass'), SK = col('sky'), RD = col('red'), GL = col('glow');
const s = room([
  '#########',
  '#######.#',
  '.........',
  '.........',
  '.b.......',
  '.b.......',
  '.........',
  '.........'], [], '', 0, 2, q => { q.way(7, 1, 'asdal/home_1f2', 2, 'down'); q.spawn = { x: 7, y: 2 }; });
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
// the desk: the box terminal on the left, a notebook and a lamp on the right
const desk = pic(30, 32, p => { box(p, 0, 12, 30, 7, (i, j) => step(WD, 0.84 - j * 0.03 - (i % 9 === 0 ? 0.06 : 0))); box(p, 0, 19, 30, 1, () => WD[1]); box(p, 0, 20, 30, 12, (i, j) => (i < 2 || i > 27 ? WD[3] : i > 16 && i < 27 ? (j === 0 || j === 6 ? WD[1] : i === 21 && (j === 3 || j === 9) ? BR[6] : WD[4]) : mix(0xff000000 | 0x1a1412, WD[1], 0.5)));
  box(p, 2, 0, 12, 10, (i, j) => (i === 0 || j === 0 ? IR[6] : i === 11 || j === 9 ? IR[2] : i < 2 || j < 2 || i > 9 || j > 7 ? IR[4] : mix(SK[2], col('teal')[5], (j + (i >> 1)) % 4 === 0 ? 0.7 : 0.25))); box(p, 6, 10, 4, 2, () => IR[3]); box(p, 3, 14, 10, 3, (i, j) => IR[(i + j) & 1 ? 5 : 3]);
  box(p, 18, 13, 7, 5, (i, j) => (i === 3 ? RD[3] : j === 0 ? WH[6] : (j & 1) ? WH[5] : SK[5])); box(p, 26, 4, 3, 2, () => GL[6]); box(p, 25, 6, 5, 3, (i, j) => GL[j ? 4 : 5]); box(p, 27, 9, 1, 4, () => BR[3]); box(p, 26, 13, 3, 1, () => BR[4]); });
// the television cabinet: the console and its pad on the left, the television on the right
const tvset = pic(30, 30, p => { box(p, 0, 14, 30, 6, (i, j) => step(TB, 0.8 - j * 0.03)); box(p, 0, 20, 30, 1, () => TB[1]); box(p, 0, 21, 30, 9, (i, j) => (i === 0 || i === 29 || i === 14 ? TB[2] : j === 0 || j === 8 ? TB[2] : TB[4])); for (const x of [7, 22]) p.set(x, 25, BR[6]);
  box(p, 15, 0, 14, 13, (i, j) => (i === 0 || j === 0 ? IR[5] : i === 13 || j === 12 ? IR[1] : i < 2 || j < 2 || i > 11 || j > 10 ? IR[3] : mix(col('grape')[3], SK[6], ((i * 2 + j) % 11) / 16 + (j < 4 ? 0.3 : 0)))); box(p, 20, 13, 4, 1, () => IR[2]);
  box(p, 3, 9, 8, 6, (i, j) => (i === 0 || j === 0 ? WH[6] : i === 7 || j === 5 ? IR[3] : j === 2 ? IR[2] : blend(WH, IR, 0.3)[5])); p.set(9, 12, col('lawn')[6]); box(p, 5, 16, 5, 3, (i, j) => ((i === 0 || i === 4) && j === 2 ? 0 : IR[j === 0 ? 5 : 3])); p.set(6, 17, RD[5]); p.set(8, 17, SK[6]); for (let i = 0; i < 3; i++) p.set(8 + i, 15, IR[1]); });
const poster = frame(12, 16, (i, j, w, h) => { const d = Math.hypot(i - w / 2, j - h * 0.42); return d < 3.2 ? col('gold')[5] : j > h * 0.7 ? col('navy')[3 + ((i >> 1) & 1)] : mix(col('grape')[3], col('orange')[5], j / h); }, TB);
H.own(desk, H.deskTop(WD), 0); H.own(tvset, H.tvSet(TB), 0);   // (the HD look's bodies)
house('home_2f', s, { title: '마이 하우스 2층', floorR: WD, floor: boards(WD, { bw: 8, k: 0.62 }), wall: { paper: (u, v) => step(blend(CR, SK, 0.18), 0.8 - v * 0.002 - (u % 18 === 0 ? 0.05 : 0)), dado: blend(WD, CR, 0.25), trim: blend(CR, WD, 0.25) },
  json: () => ({ npcs: [], signs: [{ x: 0, y: 1, text: 'PC다. 외부 박스의 포켓몬은 X 메뉴의 "포켓몬"에서 볼 수 있다.' }, { x: 1, y: 1, text: '공책이다. 탑에 대한 꿈 이야기가 적혀 있다.' }, { x: 5, y: 1, text: '벽시계가 째깍째깍 가고 있다.' }, { x: 3, y: 1, text: '게임기다! 오늘은 그만하자.' }] }),
  after: S => {
    hang(S, desk, 0, 2, 0, { n: 2 }); S.lights.push([S.px(1) + 12, S.py(2), 22, 34, 0.3, 1]); S.fx.push(['glint', S.px(0) + 8, S.py(2), 26, 0.3]);
    hang(S, poster, 2, 2, 28); hang(S, tvset, 3, 2, 0, { n: 2 }); S.lights.push([S.px(4) + 6, S.py(2) + 8, 18, 28, 0.22, 0]);
    hang(S, clock(), 5, 2, 36); hang(S, curtained(14, 18, blend(WD, CR, 0.4), blend(CR, SK, 0.4)), 6, 2, 24); windowLight(S, 6, 2, 1, 0.6); hang(S, frame(12, 10, (i, j, w, h) => (j > h * 0.55 ? col('sea')[4 + ((i + j) & 1)] : mix(SK[5], 0xffffffff, j < 2 ? 0.4 : 0)), TB), 8, 2, 30);
    stairs(S, 7, 1, TB, blend(RD, col('plum'), 0.3), 1);
    stand1(S, bed(TB, WH, blend(col('orange'), CR, 0.35)), 1, 5, 1, { shade: 0.4 });
    laid(S, 4, 3.3, 3.6, 3.1, rug(blend(SK, col('sea'), 0.4), blend(col('navy'), SK, 0.4), { fig: (x, y) => (Math.abs(Math.abs(x) + Math.abs(y) * 1.4 - 14) < 1 ? WH[5] : 0) }));
  } });
