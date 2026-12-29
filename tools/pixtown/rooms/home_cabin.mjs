// 마이 하우스 · 오두막: one room of logs with nothing but its bed (owner's call), two curtained windows and a lantern. The floor and the wallpaper are the player's (rooms/house.mjs).
import { blend, col, hang, planksV, room, stand1 } from '../indoor.mjs'; import { bigBed, curtained, doorStep, house } from './house.mjs'; import { boards, pic, box } from '../indoor.mjs'; import * as H from './homehd.mjs'; import { windowLight } from './house.mjs';
const WD = blend(col('wood'), col('sand'), 0.2), TB = blend(col('timber'), col('wood'), 0.4), BR = col('brass'), GL = col('glow');
const s = room([
  '##########',
  '##########',
  '..........',
  'bb........',
  'bb........',
  '..........',
  '..........',
  '..........'], [[3, 7], [4, 7]], 'asdal/home_farm', 0);
if (process.argv.includes('--plan')) { console.log(s.text()); process.exit(0); }
const lantern = H.own(pic(8, 13, p => { box(p, 3, 0, 2, 2, () => BR[3]); box(p, 1, 2, 6, 2, (i, j) => BR[j ? 3 : 6]); box(p, 2, 4, 4, 6, (i, j) => GL[i === 0 || j === 0 ? 6 : 5]); box(p, 1, 10, 6, 2, (i, j) => BR[j ? 2 : 5]); }), H.lantern());
house('home_cabin', s, { title: '마이 하우스', floorR: WD, floor: boards(WD, { bw: 9, k: 0.6 }), wall: { paper: planksV(blend(WD, col('cream'), 0.2), 11, 0.6), dado: TB, trim: blend(WD, col('cream'), 0.35), split: 40 },
  after: S => {
    stand1(S, bigBed(TB, blend(col('sea'), col('sky'), 0.4)), 0, 4, 2, { shade: 0.4 });
    for (const x of [3, 6]) hang(S, curtained(20, 18, blend(WD, col('cream'), 0.4), blend(col('cream'), col('orange'), 0.25)), x, 2, 20);
    windowLight(S, 3, 2); windowLight(S, 6, 2);
    hang(S, lantern, 5, 2, 30, { dx: -3 }); S.lights.push([S.px(5), S.py(2) + 6, 30, 46, 0.3, 1]); S.fx.push(['glint', S.px(5), S.py(2), 34, 0.4]);
    doorStep(S, s);
  } });
