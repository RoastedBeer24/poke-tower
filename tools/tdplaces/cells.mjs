// Writes the cells of the tower defense's fields for the game: node tools/tdplaces/cells.mjs
import { writeFileSync } from 'node:fs';
import { MAPS } from './maps.mjs';
const out = new URL('../../client/src/data/tdmaps.json', import.meta.url);
writeFileSync(out, JSON.stringify(MAPS.map(({ id, ko, theme, floor, rows, routes }) => ({ id, ko, theme, floor, rows, routes }))) + '\n'); console.log('tdmaps.json', MAPS.length);
