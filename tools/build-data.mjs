// Builds client/src/data/gen/*.json from PokeAPI CSVs and PokeRogue balance data.
// CSVs are cached in tools/.cache (download: see CSV_URL). PokeRogue data: tools/extract-pokerogue.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(root, '../client/package.json'));
const { Dex } = require('@pkmn/sim');
const CACHE = path.join(root, '.cache');
const CSV_URL = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/';
const OUT = path.join(root, '../client/src/data/gen');
const KO = 3;

async function csv(name) {
  const file = path.join(CACHE, name + '.csv');
  if (!fs.existsSync(file)) {
    const res = await fetch(CSV_URL + name + '.csv');
    fs.writeFileSync(file, await res.text());
  }
  // Quoted cells may contain commas and newlines (flavor text).
  const rows = [[]]; let cur = '', q = false;
  for (const ch of fs.readFileSync(file, 'utf8').trim()) {
    if (ch === '"') q = !q;
    else if (ch === ',' && !q) { rows.at(-1).push(cur); cur = ''; }
    else if (ch === '\n' && !q) { rows.at(-1).push(cur.replace(/\r$/, '')); cur = ''; rows.push([]); }
    else cur += ch;
  }
  rows.at(-1).push(cur);
  const [keys, ...body] = rows;
  return body.map(cells => Object.fromEntries(keys.map((k, i) => [k, cells[i]])));
}
const sid = s => s.replace(/[^a-z0-9]/g, '');

async function names(table, nameTable, idKey) {
  const ids = Object.fromEntries((await csv(table)).map(r => [r.id, sid(r.identifier)]));
  const out = {};
  for (const r of await csv(nameTable)) if (+r.local_language_id === KO && ids[r[idKey]]) out[ids[r[idKey]]] = r.name.trim(); // PokeAPI has " 스텔라"
  return out;
}

const ko = {
  species: {},
  moves: await names('moves', 'move_names', 'move_id'),
  abilities: await names('abilities', 'ability_names', 'ability_id'),
  items: await names('items', 'item_names', 'item_id'),
  natures: await names('natures', 'nature_names', 'nature_id'),
  types: await names('types', 'type_names', 'type_id'),
  itemDesc: {},
};
for (const r of await csv('pokemon_species_names')) if (+r.local_language_id === KO) ko.species[r.pokemon_species_id] = r.name;

const species = {};
const baseExp = {};
for (const r of await csv('pokemon')) if (r.is_default === '1') baseExp[r.species_id] = +r.base_experience || 60;
for (const r of await csv('pokemon_species')) {
  species[r.id] = {
    growth: +r.growth_rate_id, catchRate: +r.capture_rate, baseExp: baseExp[r.id] ?? 60,
    legendary: r.is_legendary === '1', mythical: r.is_mythical === '1', gen: +r.generation_id,
  };
}
// Showdown forme id -> PokeAPI pokemon id (sprite file names)
const sprites = {};
for (const r of await csv('pokemon')) {
  if (r.is_default === '1') continue;
  const s = Dex.species.get(sid(r.identifier));
  if (s.exists) sprites[s.id] = +r.id;
}
const exp = {};
for (const r of await csv('experience')) (exp[r.growth_rate_id] ??= [])[+r.level] = +r.experience;

const dexIds = { kanto: [2], johto: [3], hoenn: [4], sinnoh: [5], unova: [8], kalos: [12, 13, 14], alola: [16], galar: [27, 28, 29], paldea: [31, 32, 33] };
const regionDex = {};
const entries = await csv('pokemon_dex_numbers');
for (const [region, ids] of Object.entries(dexIds)) {
  regionDex[region] = [...new Set(entries.filter(e => ids.includes(+e.pokedex_id)).map(e => +e.species_id))].sort((a, b) => a - b);
}

// PokeRogue ids -> Showdown ids
const pr = JSON.parse(fs.readFileSync(path.join(CACHE, 'pokerogue.json'), 'utf8'));
const prefixes = ['alola', 'galar', 'hisui', 'paldea', 'bloodmoon'];
const misses = new Set();
function fix(id) {
  if (Dex.species.get(id).exists) return Dex.species.get(id).id;
  for (const p of prefixes) if (id.startsWith(p)) {
    const s = Dex.species.get(id.slice(p.length) + p);
    if (s.exists) return s.id;
  }
  const special = { paldeataurosaqua: 'taurospaldeaaqua', bloodmoonursaluna: 'ursalunabloodmoon', eternalfloette: 'floetteeternal' };
  if (special[id] && Dex.species.get(special[id]).exists) return special[id];
  misses.add(id);
  return null;
}
const costs = {};
for (const [k, v] of Object.entries(pr.costs)) { const f = fix(k); if (f) costs[f] = v; }
const biomes = {};
for (const [b, tiers] of Object.entries(pr.biomes)) {
  biomes[b] = {};
  for (const [t, ids] of Object.entries(tiers)) biomes[b][t] = ids.map(fix).filter(Boolean);
}
if (misses.size) console.warn('unmapped:', [...misses].join(' '));

fs.mkdirSync(OUT, { recursive: true });
async function flavor(table, ftable, idKey, out) {
  const ids = Object.fromEntries((await csv(table)).map(r => [r.id, sid(r.identifier)]));
  const best = {};
  for (const r of await csv(ftable)) {
    const k = ids[r[idKey]];
    const lang = +(r.language_id ?? r.local_language_id);
    // Scarlet/Violet list moves it dropped as "사용할 수 없는 기술입니다..." (unusable): they work here, so an older game's text.
    if (lang !== KO || !k || +r.version_group_id < (best[k] ?? 0) || /사용할 수 없는/.test(r.flavor_text)) continue;
    best[k] = +r.version_group_id;
    out[k] = r.flavor_text.replace(/\s*\n\s*/g, ' ').trim();
  }
}
ko.moveDesc = {};
ko.abilityDesc = {};
await flavor('items', 'item_flavor_text', 'item_id', ko.itemDesc);
await flavor('moves', 'move_flavor_text', 'move_id', ko.moveDesc);
await flavor('abilities', 'ability_flavor_text', 'ability_id', ko.abilityDesc);
fs.writeFileSync(path.join(OUT, 'ko.json'), JSON.stringify(ko));
fs.writeFileSync(path.join(OUT, 'species.json'), JSON.stringify({ species, exp, regionDex, costs, sprites }));
fs.writeFileSync(path.join(OUT, 'biomes.json'), JSON.stringify(biomes));
console.log('species', Object.keys(ko.species).length, 'moves', Object.keys(ko.moves).length, 'items', Object.keys(ko.items).length, 'costs', Object.keys(costs).length);
