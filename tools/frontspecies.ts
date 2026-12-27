// The species the 전선 games show (every stage of the roster, every foe): `cd client && npx vite-node ../tools/frontspecies.ts` → tools/front_species.json, read by tools/front.py.
import { writeFileSync } from 'node:fs';
import { species } from '../client/src/game/dex';
import { rosterSpecies } from '../client/src/game/games/front/roster';
import { FOE_LIST } from '../client/src/game/games/front/foes';
const ids = [...new Set([...rosterSpecies(), ...FOE_LIST.map(f => f.sp)])].sort();
writeFileSync(new URL('./front_species.json', import.meta.url), JSON.stringify(Object.fromEntries(ids.map(id => [id, species(id).num]))));
console.log(ids.length, 'species');
