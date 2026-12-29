// What the game puts into the farm buildings' rooms and changes with the save (ui/home/farmRooms.ts; its pictures: rooms/farmbits.mjs → chars/barn_* mush_* mill_*), as bodies for the HD look: a prefab of the same
// name each (public/scenes/hd/prefab_<name>_2.bin, its mark in data/prefabs.json). Town.tsx stands it wherever a spot has that picture on an HD map (`ROOM_BIT`); the plain look keeps the picture.
//   node tools/pixtown/prefabs/homebits.mjs [name ...]
import { readFileSync } from 'fs'; import { card, hdMore, hdOf, quads } from '../solids.mjs'; import { prefab, saveMarks } from '../prefab.mjs'; import { Mesh } from '../hd/mesh.mjs'; import { part } from '../hd/mesh.mjs';
import * as F from '../furniture.mjs'; import * as H from '../rooms/homehd.mjs'; import { blend, col } from '../indoor.mjs';
const meta = JSON.parse(readFileSync(new URL('../../../client/public/town/chars/chars.json', import.meta.url), 'utf8'));
const WD = blend(col('wood'), col('bark'), 0.3), OK = blend(col('timber'), col('bark'), 0.35), ST = blend(col('stone'), col('warm'), 0.3), W2 = blend(col('wood'), col('bark'), 0.25);
/** name: [cells wide, deep, body, the column of its own spot, more(S, w)] */
const ALL = { barn_trough_0: [4, 1, H.trough(WD, 0), 0], barn_trough_1: [4, 1, H.trough(WD, 1), 0], barn_trough_2: [4, 1, H.trough(WD, 2), 0], barn_bales: [2, 1, H.bales, 0], barn_milk: [1, 1, H.milkCan, 0], barn_egg: [1, 1, H.eggs, 0], barn_wool: [1, 1, H.woolOf, 0], barn_honey: [1, 1, H.honeyJar, 0],
  mush_rack: [2, 1, H.rack, 0], mush_log: [2, 1, H.oak, 0] };
for (const k of ['mushroom', 'bigmushroom', 'balm']) for (const st of [1, 2, 3]) for (const g of [0, 1]) ALL[`mush_${k}_${st}${g ? 's' : ''}`] = [2, 1, H.grown(k, st, g), 0];
for (const [id, k, on] of [['mill_works', 14, 1], ['mill_idle', 13, 0]]) ALL[id] = [5, 3, H.still(OK, ST, on), 2, w => { const t = new Mesh(), m = new Mesh(); H.turning(OK, W2, ST)(t); F.put(m, t, w * 8, 0); hdMore.push(...m.q.map(q => ({ ...q, k, f: [w * 8, H.AXY] }))); }];
const only = process.argv.slice(2), marks = {};
for (const [id, [w, h, f, anchor, more]] of Object.entries(ALL)) if (!only.length || only.includes(id)) marks[id] = prefab(id, [w, h], S => { const p = part(F.sprite(id), 0, 0, meta[id].w, meta[id].h); card(p, w * 8 - p.w / 2, 0, 0); quads.forEach((_, i) => hdOf.set(i, [])); const o = new Mesh(), m = new Mesh(); f(o); F.put(m, o, w * 8, -1, 0); hdMore.push(...m.q); more?.(w); void S; }, { over: 99, hd: 1, anchor, side: 8 });
saveMarks(marks);
