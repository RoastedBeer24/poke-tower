// 타워 대장간 (the 2026-12 remake: laid out round the work). You come in facing the anvil in the middle of the floor: 투발 장인 stands behind it and is spoken to across it, the quenching tub at
// its one side and the tool rack at the other. Behind him the fires along the back wall: the smelting furnace in the north-west corner, the small hearth in the wall, the great bellows forge
// filling the north-east with its coal beside it. The 의뢰 게시판 hangs on the back wall beside the window; along the front the work bench, the grindstone and barrels. Stone walls, a flagged
// floor, the fires its light. The people and what each thing says are written here (the region index is made from them).
import { blend, box, bricks, build, cellsOf, col, cyl, flags, frame, glow, hang, INK, line, mix, nz, paint, pic, room, runsOf, stand1, step, wallFace, window } from '../indoor.mjs'; import { barrel } from '../props.mjs';
const ST = blend(col('warm'), col('stone'), 0.4), DK = blend(col('coal'), col('warm'), 0.4), WD = blend(col('wood'), col('timber'), 0.4), IR = col('iron'), FI = col('orange'), GL = col('glow'), TR = blend(col('terra'), col('warm'), 0.3), SE = blend(col('sea'), col('stone'), 0.3), CR = col('cream');
const s = room([
  '#############',
  '#############',
  '#uu...h.___k#',
  '#.......FFFk#',
  '#.......FFF.#',
  '#....qax....#',
  '#...........#',
  '#...........#',
  '#wwww...g.kk#',
  '######.######'], [[6, 9]], 'mauville', 6);
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
const stone = (i, j, k = 0.56) => { const r = Math.floor(j / 6), o = (r & 1) * 5, a = (i + o) % 11; return a === 0 || j % 6 === 0 ? ST[1] : step(ST, k + (((r * 7 + Math.floor((i + o) / 11) * 13) % 5) - 2) * 0.035 + (j % 6 === 1 ? 0.06 : 0)); };
const ember = (i, j) => [FI[4], FI[5], GL[5], GL[6], FI[3]][(i * 3 + j * 5 + ((i * j) % 3)) % 5];
/** the great forge, three cells by two: a stone bed of coals, its hood rising behind, the bellows at its west side */
const forge = pic(46, 58, p => { box(p, 8, 0, 30, 20, (i, j) => (i < j * 0.3 - 2 || i > 31 - j * 0.3 ? 0 : step(DK, 0.5 - (i / 30) * 0.2 + (j % 5 === 0 ? -0.1 : 0)))); box(p, 4, 20, 38, 3, (i, j) => DK[j === 0 ? 5 : j === 2 ? 1 : 3]);          // the hood
  box(p, 0, 26, 46, 14, (i, j) => (j < 2 ? ST[6] : i < 2 || i > 43 || j > 11 ? stone(i, j, 0.62) : i < 5 || i > 40 || j < 4 || j > 9 ? DK[2] : ember(i, j))); box(p, 0, 40, 46, 18, (i, j) => stone(i, j + 3)); box(p, 0, 40, 46, 1, () => ST[1]);
  box(p, 17, 46, 12, 12, (i, j) => (Math.hypot(i - 5.5, j - 9) < 7 && j > 1 ? (j > 8 ? ember(i, j) : DK[1]) : 0)); for (const x of [10, 23, 36]) box(p, x, 23, 2, 3, () => IR[2]); });
/** the bellows beside the forge: a leather bag between two boards, its nozzle to the fire */
const bellows = pic(13, 16, p => { box(p, 1, 2, 11, 10, (i, j) => (j === 0 || j === 9 ? WD[5 - (j ? 3 : 0)] : j % 2 ? TR[3] : TR[5])); box(p, 5, 12, 3, 4, (i) => IR[i ? 2 : 5]); box(p, 0, 0, 13, 2, (i, j) => WD[j ? 3 : 6]); });
/** the smelting furnace, two cells wide: a round brick stack, its mouth glowing, the tap and the trough below */
const furnace = pic(30, 46, p => { cyl(p, 15, 6, 34, 13, TR, { cap: 0.26, top: 0.5 }); for (let j = 9; j < 34; j += 5) for (let i = 3; i < 27; i++) if (p.get(i, j)) p.set(i, j, TR[1]); box(p, 9, 2, 12, 4, (i, j) => (Math.abs(i - 5.5) < 5 - j * 0.4 ? ember(i, j) : 0));
  box(p, 10, 20, 10, 9, (i, j) => (Math.hypot(i - 4.5, j - 5) < 5 ? (j > 3 ? ember(i, j) : DK[1]) : 0)); box(p, 2, 36, 26, 4, (i, j) => ST[j === 0 ? 6 : j === 3 ? 1 : 4]); box(p, 6, 40, 18, 6, (i, j) => (j < 2 && i > 1 && i < 16 ? ember(i, j) : stone(i, j))); });
/** the small hearth in the back wall: an arch of stone, a low fire */
const hearth = pic(18, 26, p => { box(p, 0, 0, 18, 26, (i, j) => stone(i, j, 0.6)); for (let j = 6; j < 26; j++) for (let i = 3; i < 15; i++) if (j > 12 || Math.hypot(i - 8.5, j - 13) < 6.2) p.set(i, j, j > 20 ? ember(i, j) : j > 17 && (i + j) % 3 === 0 ? FI[4] : DK[0]); box(p, 0, 0, 18, 2, (i, j) => ST[j ? 4 : 6]); });
/** the anvil on its block */
const anvil = pic(16, 17, p => { box(p, 4, 9, 8, 8, (i, j) => (j === 0 ? WD[5] : WD[i < 2 ? 4 : i > 5 ? 1 : 3])); box(p, 0, 2, 16, 4, (i, j) => (i < 3 && j > 1 + i * 0.5 ? 0 : i > 12 && j > 2 ? 0 : IR[j === 0 ? 6 : j === 3 ? 2 : 4])); box(p, 5, 6, 6, 3, (i, j) => IR[j === 2 ? 4 : 3]); });
/** hammers and tongs standing in a rack */
const rack = pic(13, 22, p => { box(p, 0, 12, 13, 2, (i, j) => WD[j ? 2 : 5]); box(p, 0, 19, 13, 3, (i, j) => WD[j === 0 ? 5 : 2]); for (const x of [1, 11]) box(p, x, 12, 1, 8, () => WD[3]); for (const [x, k] of [[3, 0], [6, 1], [9, 0]]) { line(p, x, 19, x, 3, WD[4]); if (k) { p.set(x - 1, 2, IR[4]); p.set(x + 1, 2, IR[4]); p.set(x - 1, 1, IR[5]); p.set(x + 1, 1, IR[5]); } else box(p, x - 1, 0, 4, 3, (i, j) => IR[j === 0 ? 6 : 3]); } });
/** the work bench, four cells: orders weighted with a hammer, a vice, an unfinished blade, a lamp */
const bench = pic(62, 22, p => { box(p, 0, 0, 62, 9, (i, j) => step(WD, 0.8 - j * 0.03 - (j === 4 && i % 9 > 6 ? 0.1 : 0))); box(p, 0, 9, 62, 2, (i, j) => WD[j ? 1 : 3]); box(p, 0, 11, 62, 11, (i, j) => (i % 16 === 0 || i === 61 ? WD[0] : j > 8 ? WD[0] : j === 4 ? WD[1] : WD[2]));
  for (const [x, y] of [[4, 1], [8, 3], [6, 2]]) box(p, x, y, 8, 5, (i, j) => (i === 0 || j === 0 ? CR[6] : (j % 2 === 0 && i < 6) ? col('stone')[3] : CR[5])); box(p, 12, 3, 5, 2, () => IR[3]); box(p, 15, 2, 2, 4, () => WD[5]);
  box(p, 24, 1, 6, 6, (i, j) => IR[j === 0 ? 6 : i === 5 ? 1 : 3]); box(p, 25, 4, 9, 1, () => IR[5]); line(p, 37, 6, 53, 2, col('stone')[6]); line(p, 37, 7, 53, 3, col('stone')[4]); box(p, 34, 6, 4, 2, () => WD[5]); box(p, 56, 0, 4, 7, (i, j) => (j < 4 ? GL[i === 0 ? 6 : 5] : col('brass')[j === 4 ? 6 : 3])); });
/** the grindstone in its frame, a crank on its axle */
const grind = pic(15, 19, p => { for (let j = 0; j < 14; j++) for (let i = 0; i < 14; i++) { const d = Math.hypot(i - 6.5, j - 6.5); if (d < 7) p.set(i, j, d < 1.5 ? IR[2] : step(col('stone'), 0.5 + (i - j) * 0.02 + (nz(i * 3, j * 3, 5, 2) - 0.5) * 0.14 - (d > 6 ? 0.14 : 0))); } box(p, 1, 12, 2, 7, () => WD[3]); box(p, 11, 12, 2, 7, () => WD[2]); box(p, 0, 16, 14, 2, (i, j) => WD[j ? 1 : 4]); line(p, 7, 7, 13, 4, IR[5]); });
/** the quenching tub: staves and hoops, dark water */
const tub = pic(15, 15, p => { cyl(p, 7.5, 5, 13, 7, WD, { cap: 0.34, top: 0.34 }); for (let j = 0; j < 7; j++) for (let i = 0; i < 15; i++) if (((i - 7) / 6) ** 2 + ((j - 4) / 2.6) ** 2 < 1) p.set(i, j, step(SE, 0.44 + ((i + j) % 4 === 0 ? 0.16 : 0))); for (let i = 1; i < 14; i++) { if (p.get(i, 8)) p.set(i, 8, IR[4]); if (p.get(i, 12)) p.set(i, 12, IR[3]); } });
/** a bin of coal */
const coal = pic(14, 17, p => { box(p, 0, 6, 14, 11, (i, j) => (j === 0 ? WD[5] : i % 5 === 0 ? WD[1] : WD[3])); for (let i = 1; i < 13; i++) { const h = Math.round(3 + Math.sin(i * 0.9) * 1.5 + (i % 3)); for (let j = 0; j < h; j++) p.set(i, 6 - j, DK[(i + j) % 3 === 0 ? 4 : 1]); } });
const horse_ = () => pic(9, 10, p => { for (let j = 0; j < 10; j++) for (let i = 0; i < 9; i++) { const d = Math.hypot(i - 4, (j - 4) * 0.9); if (d < 4.6 && d > 2.6 && j < 8) p.set(i, j, IR[i < 4 ? 5 : 3]); } });
void horse_;
const blades = (i, j, w, h) => { if (i % 7 === 3 && j > 1 && j < h - 5) return col('stone')[j < 4 ? 6 : 5]; if (i % 7 > 0 && i % 7 < 6 && j === h - 6) return col('brass')[5]; if (i % 7 === 3 && j >= h - 5 && j < h - 2) return WD[3]; return blend(WD, DK, 0.5)[2]; };
const npcs = [{ id: 'smith', x: 6, y: 4, gfx: 'man_5', name: '투발 장인', text: '…', story: true, face: 'down' },
  { id: 'cd_smithwife', x: 3, y: 6, gfx: 'woman_4', name: '대장장이 아내', text: '우리 집 양반은 하루 종일 망치질이야. 타워에 도전하는 트레이너들이 지닌 물건을 많이 주문하거든.\n\n광석은 대장간 앞 남쪽 길 끝에서 내려가는 지하 발굴장에서 캐 와. 곡괭이만 있으면 누구든 캘 수 있어.', wander: 1 }];
const signs = [[6, 2, '작은 화덕이다. 집게와 정을 달구는 데 쓴다.'], [1, 2, '용광로다. 광석을 녹여 쇳물을 받아 낸다.'], [2, 2, '용광로다. 광석을 녹여 쇳물을 받아 낸다.'], [8, 4, '커다란 풀무 화로다. 불이 꺼진 적이 없다고 한다.'], [9, 4, '커다란 풀무 화로다. 불이 꺼진 적이 없다고 한다.'], [10, 4, '커다란 풀무 화로다. 불이 꺼진 적이 없다고 한다.'],
  [4, 1, '공용 의뢰 게시판이다. 주문서가 빼곡하게 붙어 있다. 투발 장인에게 말을 걸면 의뢰를 맡을 수 있다.'], [5, 1, '공용 의뢰 게시판이다. 주문서가 빼곡하게 붙어 있다. 투발 장인에게 말을 걸면 의뢰를 맡을 수 있다.'], [7, 5, '망치와 집게가 가지런히 꽂혀 있다. 손잡이마다 손때가 묻어 반들거린다.'],
  [1, 8, '작업대다. 만들다 만 칼날과 주문서가 놓여 있다.'], [2, 8, '작업대다. 만들다 만 칼날과 주문서가 놓여 있다.'], [8, 8, '숫돌이다. 손잡이를 돌리며 날을 세운다.'], [5, 5, '담금질 물통이다. 달군 쇠를 넣으면 김이 확 오른다.']].map(([x, y, text]) => ({ x, y, text }));
/** the 의뢰 게시판: a board of pinned orders, some with a wax seal */
const orders = (i, j, w, h) => { const a = Math.floor(i / 8), b = Math.floor(j / 9), u = i % 8, v = j % 9, o = (a * 3 + b * 5) % 4; if (u > 0 && u < 7 && v > o % 2 && v < 8) return v === (o % 2) + 1 && u === 3 ? [col('red'), col('sky'), col('sun'), col('lawn')][o][5] : v > 2 && v % 2 === 1 && u > 1 && u < 6 ? col('stone')[3] : o === 2 && v === 6 && u === 5 ? col('red')[4] : CR[o === 1 ? 5 : 6]; return blend(WD, TR, 0.3)[3]; };
build('smithy', s, { key: 'asdal/smithy', title: '타워 대장간', floorR: ST, wallR: ST, floor: flags(blend(ST, DK, 0.25), { k: 0.56 }), wallF: wallFace({ paper: bricks(blend(ST, TR, 0.25), 0.56), dado: blend(ST, DK, 0.3), trim: ST, split: 44, top: 2 }),
  json: () => ({ gloom: 0.28, npcs, signs }),
  after: S => {
    // the fires' light on the flags
    glow(S, 7.5, 4.6, 44, 26, FI[5], 0.2); glow(S, 2.4, 3.4, 26, 16, FI[5], 0.18); glow(S, 6.5, 3.1, 16, 10, FI[5], 0.14);
    stand1(S, forge, 8, 4, 3, { shade: 0.5 }); S.put(bellows, S.px(8) - 1, S.py(4) + 16, { shade: 0, thin: 1, auto: false }); hang(S, hearth, 6, 2, 0); stand1(S, furnace, 1, 2, 2, { shade: 0.5 });
    stand1(S, anvil, 6, 5, 1, { dy: -1 }); stand1(S, rack, 7, 5); stand1(S, tub, 5, 5); for (const [x, y] of cellsOf(s, 'k')) stand1(S, y < 4 ? coal : barrel(WD), x, y);
    for (const [x, y, n] of runsOf(s, 'w')) stand1(S, bench, x, y, n); stand1(S, grind, 8, 8);
    // a worn ring in the flags round the anvil, where the smith has walked for years
    paint(S, 4.4, 3.9, 4.2, 2.9, (i, j, w, h) => { const d = Math.hypot((i - w / 2 + 0.5) / (w / 2), (j - h / 2 + 0.5) / (h / 2)); return d < 1 && d > 0.82 && (i * 7 + j * 13) % 11 < 2 ? blend(ST, DK, 0.5)[3] : 0; });
    // on the back wall: a small window, the 의뢰 게시판 under its lamp, finished blades
    hang(S, window(14, 14, WD, col('sky'), { bars: 1 }), 3, 2, 24); glow(S, 3.5, 3.1, 16, 10, col('sky')[6], 0.14); hang(S, frame(32, 27, orders, WD), 4, 2, 12, { n: 2 }); S.lights.push([S.px(5), S.py(2) + 6, 40, 30, 0.3, 1]);
    hang(S, frame(13, 20, blades, WD), 7, 2, 18, { dx: 1 });
    // the way out: a worn stone step in the south wall
    paint(S, 6, 9, 1, 1, (i, j) => (j < 12 ? step(ST, 0.66 - j * 0.02 - (i === 0 || i === 15 ? 0.2 : 0)) : 0)); glow(S, 6.5, 9.4, 18, 16, col('sky')[6], 0.3); S.lights.push([S.px(6) + 8, S.py(9) + 8, 4, 36, 0.3, 0]);
    // fire: flames in the forge, the furnace's mouth and the hearth; sparks over the coals; steam off the tub
    for (const [x, y, z, k] of [[8.7, 3.7, 20, 1], [9.6, 3.6, 20, 1.1], [10.3, 3.7, 20, 0.9], [2, 1.5, 34, 0.8], [6.5, 2.4, 4, 0.7]]) S.fx.push(['flame', S.px(x), S.py(y), z, k]);
    S.fx.push(['spark', S.px(9.5), S.py(3.6), 26, 0.8], ['spark', S.px(2), S.py(1.8), 30, 0.5], ['steam', S.px(5.5), S.py(5.4), 12, 0.5], ['smoke', S.px(9.5), S.py(2.6), 50, 0.4], ['spark', S.px(6.5), S.py(5.3), 12, 0.4]);
    S.lights.push([S.px(9.5), S.py(4), 22, 78, 0.6, 1], [S.px(2), S.py(2.6), 20, 50, 0.44, 1], [S.px(6.5), S.py(2.8), 8, 34, 0.36, 1], [S.px(3), S.py(8), 14, 26, 0.24, 1]);
  } });
void INK; void mix;
