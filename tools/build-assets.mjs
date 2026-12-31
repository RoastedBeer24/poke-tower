// Maps game ids to PokeRogue asset file names (sprites, items, trainers, arenas).
// Input: tools/.cache/pr-assets.txt = `git ls-tree -r --name-only HEAD` of pokerogue-assets filtered to images/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(root, '../client/package.json'));
const { Dex } = require('@pkmn/sim');
const files = fs.readFileSync(path.join(root, '.cache/pr-assets.txt'), 'utf8').trim().split('\n');
const set = dir => new Set(files.filter(f => f.startsWith(dir)).map(f => f.slice(dir.length)).filter(f => !f.includes('/')).map(f => f.replace(/\.(png|json)$/, '')));

const mons = set('images/pokemon/');
const back = set('images/pokemon/back/');
const shiny = set('images/pokemon/shiny/');
const female = set('images/pokemon/female/');
const REGION = { Alola: 2000, Galar: 4000, Hisui: 6000, Paldea: 8000 };
const FORM = { Gmax: 'gigantamax', 'Mega-X': 'mega-x', 'Mega-Y': 'mega-y', 'Mega-Z': 'mega-z' };

const pokemon = {};
// Default forms PokeRogue files under a suffix, and form names that differ from Showdown's.
const DEFAULT_FORM = { arceus: '493-normal', deerling: '585-spring', sawsbuck: '586-spring', flabebe: '669-red', floette: '670-red', florges: '671-red',
  vivillon: '666-meadow', xerneas: '716-neutral', mimikyu: '778-disguised', mimikyutotem: '778-disguised', palafin: '964-zero', ogerpon: '1017-teal-mask',
  basculin: '550-red-striped', shellos: '422-west', gastrodon: '423-west', squawkabilly: '931-green-plumage', eiscuenoice: '875-no-ice',
  // Showdown's "Minior" is the red Core (how the box shows it); the shell is the battle-only Minior-Meteor, which PokeRogue
  // draws per colour (774-<colour>-meteor: ui/assets.ts fieldKey picks the Pokemon's own colour on the field).
  minior: '774-red', miniormeteor: '774-red-meteor',
  sawsbucksummer: '586-summer', sawsbuckautumn: '586-autumn', sawsbuckwinter: '586-winter', oricoriopompom: '741-pompom', oricoriopau: '741-pau',
  // Ogerpon's masks are files named "-mask" (Showdown's forme names lack it), the Tera ones "-mask-tera".
  ogerpontealtera: '1017-teal-mask-tera', ogerponwellspring: '1017-wellspring-mask', ogerponwellspringtera: '1017-wellspring-mask-tera',
  ogerponhearthflame: '1017-hearthflame-mask', ogerponhearthflametera: '1017-hearthflame-mask-tera', ogerponcornerstone: '1017-cornerstone-mask',
  ogerponcornerstonetera: '1017-cornerstone-mask-tera' };
const misses = [];
for (const s of Dex.species.all()) {
  if (s.num <= 0 || s.num > 1025) continue;
  let id = s.num;
  let forme = s.forme || '';
  for (const [r, off] of Object.entries(REGION)) {
    if (forme.startsWith(r)) {
      id = off + s.num;
      forme = forme.slice(r.length).replace(/^-/, '');
    }
  }
  const suffix = FORM[forme] ?? forme.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const cands = [suffix ? `${id}-${suffix}` : `${id}`, `${id}`, `${s.num}`];
  // Species whose default form has its own suffix in PokeRogue (e.g. 412-plant).
  const firstForm = [...mons].filter(k => k.startsWith(`${s.num}-`)).sort()[0];
  const key = DEFAULT_FORM[s.id] ?? cands.find(k => mons.has(k)) ?? firstForm;
  if (key) {
    if (key !== String(s.num)) pokemon[s.id] = key;
  } else misses.push(s.id);

}

const atlas = JSON.parse(fs.readFileSync(path.join(root, '.cache/items-atlas.json'), 'utf8')).textures[0].frames.map(f => f.filename);
const itemFiles = new Set([...set('images/items/'), ...atlas]);
const snake = n => n.toLowerCase().replace(/é/g, 'e').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const items = {};
const itemMiss = [];
for (const it of Dex.items.all()) {
  const f = snake(it.name);
  if (itemFiles.has(f)) {
    if (f !== it.id) items[it.id] = f;
  } else itemMiss.push(it.id);
}
Object.assign(items, {
  pokeball: 'ball:pb', greatball: 'ball:gb', ultraball: 'ball:ub', masterball: 'ball:mb',
  mint: 'mint_neutral', terashard: 'stellar_tera_shard', linkingcord: 'linking_cord', abilitypatch: itemFiles.has('ability_patch') ? 'ability_patch' : 'ability_capsule',
  fullheal: 'full_heal', fullrestore: 'full_restore',
});
for (const f of itemFiles) if (/^[a-z0-9]+$/.test(f) && !items[f]) items[f] = f;

const trainers = [...set('images/trainer/')].filter(t => files.includes(`images/trainer/${t}.json`));
const arenas = [...set('images/arenas/')].filter(a => a.endsWith('_bg')).map(a => a.slice(0, -3));

const out = { pokemon, noBack: [...mons].filter(k => !back.has(k)), noShiny: [...mons].filter(k => !shiny.has(k)), female: [...female], items, itemFiles: [...itemFiles], trainers, arenas };
fs.writeFileSync(path.join(root, '../client/src/data/gen/assets.json'), JSON.stringify(out));
console.log('form keys', Object.keys(pokemon).length, 'species misses', misses.length, misses.slice(0, 40).join(' '));
console.log('item misses (sample)', itemMiss.length, itemMiss.filter(i => !Dex.items.get(i).isNonstandard).slice(0, 40).join(' '));
