// Compact learnsets for the game (client/src/data/gen/learnsets.json): per learnset id, the latest
// generation's level-up moves, plus egg moves and TM/tutor moves from any generation. This is all
// game/dex.ts needs, and it lets the build leave out @pkmn/sim's full learnset data (~5 MB).
// Run: node tools/build-learnsets.mjs
import { Dex } from '../client/node_modules/@pkmn/sim/build/esm/sim/index.mjs';
import { writeFileSync } from 'node:fs';

const out = {};
for (const [id, entry] of Object.entries(Dex.data.Learnsets)) {
  const ls = entry.learnset;
  if (!ls) continue;
  let g = 0;
  for (const src of Object.values(ls)) for (const x of src) if (x[1] === 'L') g = Math.max(g, +x[0]);
  const L = [], E = [], M = [];
  for (const [move, src] of Object.entries(ls)) {
    for (const x of src) if (x.startsWith(g + 'L')) L.push([+x.slice(2), move]);
    if (src.some(x => x[1] === 'E')) E.push(move);
    if (src.some(x => x[1] === 'M' || x[1] === 'T')) M.push(move);
  }
  out[id] = { L, E, M };
}
writeFileSync(new URL('../client/src/data/gen/learnsets.json', import.meta.url), JSON.stringify(out));
console.log(Object.keys(out).length, 'learnsets');
