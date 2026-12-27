// What a piece of furniture may stand on in 마이 하우스's rooms: each room's walk rows as the game knows them, written to
// client/src/data/homerooms.json. game/home.ts `normalizeHome` reads it: a room drawn anew may shut a cell (the 2층 bed
// takes both its cells now), and whatever a player had put there goes back unplaced when the save is loaded.
// Run after the rooms are built (rooms/house.sh does); tests/homeRooms.test.ts fails if it is stale.
import { readFileSync, writeFileSync } from 'node:fs';
const ROOMS = ['home_cabin', 'home_1f', 'home_1f2', 'home_2f', 'home_green'];
const out = {};
for (const r of ROOMS) out[`asdal/${r}`] = JSON.parse(readFileSync(new URL(`../../../client/public/region/asdal/${r}.json`, import.meta.url))).walk;
writeFileSync(new URL('../../../client/src/data/homerooms.json', import.meta.url), JSON.stringify(out));
console.log(`homerooms.json: ${ROOMS.length} rooms`);
