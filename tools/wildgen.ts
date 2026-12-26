// Fills client/src/data/wildmore.json: every original Pokemon that game/townLife.ts's hand-written WILD table leaves out,
// placed where its kind lives in the main games (by its types; ghosts and dark ones at night), so every Pokemon can be met
// somewhere outdoors (owner's call, 2026-12). Base forms are ordinary, evolved / strong ones rare, legendaries `legend`.
// Run from client/: npx vite-node ../tools/wildgen.ts   (re-run after changing WILD's hand-written groups)
import { readFileSync, writeFileSync } from 'node:fs';
import { ORIGINAL_SPECIES, species, isLegendary, isParadox, bst } from '../client/src/game/dex';
import { WILD, type WildDef, type WildPlace } from '../client/src/game/townLife';
import MORE from '../client/src/data/wildmore.json';

const P: WildPlace = 'mauville', B: WildPlace = 'asdal/beach', M: WildPlace = 'asdal/underground';
const F: WildPlace = 'asdal/forest', D: WildPlace = 'asdal/desert', V: WildPlace = 'asdal/volcano';
const SW: WildPlace = 'asdal/swamp', R: WildPlace = 'asdal/ruins', S: WildPlace = 'asdal/skypillar', SN: WildPlace = 'asdal/snowfield', IC: WildPlace = 'asdal/icecave';
const FH: WildPlace = 'asdal/flowerhill', SF: WildPlace = 'asdal/seafloor', TR: WildPlace = 'asdal/trench', NM: WildPlace = 'asdal/newmauville';
const follow = JSON.parse(readFileSync('public/town/follow/index.json', 'utf8')) as Record<string, unknown>;
const more = new Set(MORE as unknown[]);
/** 대공동's lists don't count as placed by hand (its ordinary Pokemon keep their other homes), except what lives only there (owner's call). */
const crater = (w: WildDef) => w.where.every(p => p.startsWith('asdal/crater'));
const ONLY_CRATER = new Set(['koraidon', 'miraidon', 'terapagos']);
const hand = new Set(WILD.filter(w => !more.has(w) && (!crater(w) || isParadox(w.sp) || ONLY_CRATER.has(w.sp))).map(w => w.sp));

/** Where a type lives (Emerald's routes and their likes in later games). */
const HOME: Record<string, WildPlace[]> = {
  Water: [B], Ice: [SN, IC, M], Fire: [V], Rock: [D, M, R], Ground: [D], Steel: [M, NM, R], Fighting: [V, M], Dragon: [S, V, D],
  Grass: [F, FH], Bug: [F, FH], Poison: [SW, F], Fairy: [FH, F, P], Normal: [P, F], Flying: [P, F, S], Electric: [NM, P], Psychic: [R, P, F],
  Ghost: [R, F, V, P], Dark: [F, P],
};
/** Marsh dwellers: water Pokemon that are also ground / poison / grass / bug (Route 120, the Great Marsh). */
const MARSH = ['Ground', 'Poison', 'Grass', 'Bug'];
/** Sea Pokemon that also live on the sea floor (해저), and the deep ones of them in the trench. */
const SEA = new Set('blastoise tentacruel seel dewgong gyarados vaporeon omastar kabutops octillery carvanha sharpedo milotic empoleon lumineon basculin carracosta jellicent barbaracle clawitzer primarina golisopod dracovish arctovish basculegion wugtrio veluza dondozo dragalge'.split(' '));
const DEEP = new Set('omastar kabutops octillery sharpedo jellicent carracosta barbaracle dracovish basculegion veluza dondozo malamar'.split(' '));
const NIGHT = ['evening', 'night', 'late'] as const;
const WINTER = [12, 1, 2];

const out: WildDef[] = [];
for (const id of ORIGINAL_SPECIES) {
  const s = species(id);
  if (hand.has(id) || !follow[id] || s.battleOnly) continue;
  const types = s.types as string[];
  // a Normal or Flying first type says little (Normal/Flying birds, Normal/Water ...): the second one decides then
  const main = (types[0] === 'Normal' || types[0] === 'Flying') && types[1] && types[1] !== 'Flying' ? types[1] : types[0];
  const where = [...new Set([...(HOME[main] ?? [P]), ...(types[1] && types[1] !== main && HOME[types[1]] ? [HOME[types[1]][0]] : []),
    ...(types.includes('Water') && types.some(t => MARSH.includes(t)) ? [SW] : []),
    ...(SEA.has(id) ? [SF] : []), ...(DEEP.has(id) ? [TR] : [])])];
  const w: WildDef = { sp: id, where };
  if (types.includes('Ghost') || (types.includes('Dark') && !types.includes('Water'))) w.when = [...NIGHT];
  if (isLegendary(id)) w.legend = true;
  else if (s.prevo || bst(id) >= 500) w.rare = true;
  out.push(w);
  // ice Pokemon live on the snowfield / in the cave all year and come out onto the plaza in winter
  if (main === 'Ice' && !types.includes('Water')) out.push({ ...w, where: [P], months: WINTER });
}
writeFileSync('src/data/wildmore.json', '[\n' + out.map(w => JSON.stringify(w)).join(',\n') + '\n]\n');
const byPlace: Record<string, number> = {};
for (const w of out) for (const p of w.where) byPlace[p] = (byPlace[p] ?? 0) + 1;
console.log(out.length, 'more kinds;', hand.size, 'by hand;', byPlace);
