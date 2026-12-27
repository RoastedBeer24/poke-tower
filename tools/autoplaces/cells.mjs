// Writes the cells of 오토배틀's fields for the game: node tools/autoplaces/cells.mjs
import { writeFileSync } from 'node:fs';
import { MAPS } from './maps.mjs';
const out = new URL('../../client/src/data/automaps.json', import.meta.url);
writeFileSync(out, JSON.stringify(MAPS.map(({ id, ko, theme, rows, routes }) => ({ id, ko, theme, rows, routes }))) + '\n'); console.log('automaps.json', MAPS.length);
