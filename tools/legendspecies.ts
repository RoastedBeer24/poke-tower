// The species list tools/legend.py reads (which Pokemon can be brought to a boss fight): cd client && npx vite-node ../tools/legendspecies.ts
import { writeFileSync } from 'fs';
import { ALL_SPECIES, Dex } from '../client/src/game/dex';
const all = new Set((ALL_SPECIES as (string | { id: string })[]).map(x => (typeof x === 'string' ? x : x.id)));
const l = Dex.species.all().filter(s => s.num > 0 && s.num < 1026).map(s => ({ id: s.id, num: s.num, base: s.baseSpecies, forme: s.forme, evo: !!s.evos?.length, mega: !!s.isMega, all: all.has(s.id) }));
writeFileSync(new URL('./town/cache/pmd/species.json', import.meta.url), JSON.stringify(l)); console.log(l.length);
