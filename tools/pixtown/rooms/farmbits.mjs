// What stands in the farm buildings' rooms and changes with the save (the barn's trough and produce, the mushroom logs, the mill's works): sprites of the game's own spots (ui/home/farmRooms.ts),
// drawn here with the rooms' own hand. bits({ name: pic | { pics: [frames], loop: ms } }) → client/public/town/chars/<name>.png + its size in chars.json.
import { readFileSync, writeFileSync } from 'fs'; import { png } from '../../legendplaces/lib.mjs'; import { Pic } from '../indoor.mjs';
const OUT = new URL('../../../client/public/town/chars/', import.meta.url).pathname;
export const bits = all => { const meta = JSON.parse(readFileSync(OUT + 'chars.json', 'utf8'));
  for (const [name, v] of Object.entries(all)) { const l = v.pics ?? [v], w = l[0].w + (l[0].w & 1), h = l[0].h, q = new Pic(w * l.length, h); l.forEach((p, k) => { for (let y = 0; y < h; y++) for (let x = 0; x < p.w; x++) q.d[y * q.w + k * w + x] = p.d[y * p.w + x]; });
    writeFileSync(`${OUT}${name}.png`, png(q)); meta[name] = { w, h, frames: l.length, ...(v.loop ? { loop: v.loop } : {}) }; }
  writeFileSync(OUT + 'chars.json', JSON.stringify(meta).replace(/":/g, '": ').replace(/,"/g, ', "')); console.log('sprites:', Object.keys(all).join(' ')); };
