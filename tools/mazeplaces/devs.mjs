// node tools/mazeplaces/devs.mjs -> client/public/maze/devs.png + client/src/data/mazedevs.json: what stands where a room device is (the props of the rooms, in the device's own colours).
// A device without a picture is only what it lays on the ground (a pool, a field).
import { writeFileSync } from 'fs';
import { Pic, png, ramp } from '../legendplaces/lib.mjs';
import { PROPS } from '../legendplaces/props.mjs';
import { C } from '../legendplaces/places.mjs';
import { C2 } from './rooms.mjs';
const ROOT = new URL('../../client/', import.meta.url).pathname, col = n => { const c = C2[n] ?? C[n]; if (!c) throw new Error('no colour ' + n); return ramp(...c); };
// Never a prop in the colours its zone's rooms already use (rooms.mjs ZONES): a device must not pass for scenery.
export const DEVS = { spore: 'mushroom.poison.cream', thorn: 'vine.olive.blood', rockfall: 'stones.clay', crystal: 'crystal.gold', vent: 'brazier.gold.lava', well: 'monolith.night.neon', icicle: 'icicles.lilac', rod: 'pylon.gold.sky', gust: 'coil.steel.sky', obelisk: 'monolith.coal.gold', wispfire: 'brazier.bone.ice', grasp: 'statue.coal.blood', geyser: 'shell.gold' };
const pics = Object.entries(DEVS).map(([k, n]) => { const [p, ...cs] = n.split('.'); return [k, PROPS[p](...cs.map(col)).crop()]; });
const sheet = new Pic(pics.reduce((s, [, p]) => s + p.w + 1, 0), Math.max(...pics.map(([, p]) => p.h))), cut = {}; let x = 0;
for (const [k, p] of pics) { sheet.put(p, x, 0); cut[k] = [x, p.w, p.h]; x += p.w + 1; }
writeFileSync(ROOT + 'public/maze/devs.png', png(sheet)); writeFileSync(ROOT + 'src/data/mazedevs.json', JSON.stringify(cut));
console.log(Object.entries(cut).map(([k, v]) => `${k} ${v[1]}x${v[2]}`).join(', '));
