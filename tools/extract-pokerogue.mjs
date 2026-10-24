// Extracts starter costs and biome pools from a local PokeRogue checkout.
// Usage: node tools/extract-pokerogue.mjs <pokerogue-dir> <out.json>
import fs from 'node:fs';
import path from 'node:path';
const [dir, out] = process.argv.slice(2);
const toId = s => s.toLowerCase().replace(/_/g, '');
const costs = {};
const spDir = path.join(dir, 'src/data/balance/species');
for (const f of fs.readdirSync(spDir)) {
  const txt = fs.readFileSync(path.join(spDir, f), 'utf8');
  const re = /SpeciesData\[SpeciesId\.([A-Z0-9_]+)\] = \{([\s\S]*?)\n  \};/g;
  let m;
  while ((m = re.exec(txt))) {
    const c = /starterCost: (\d+)/.exec(m[2]);
    if (c) costs[toId(m[1])] = +c[1];
  }
}
const biomes = {};
const bDir = path.join(dir, 'src/data/balance/biomes');
const tiers = ['COMMON', 'UNCOMMON', 'RARE', 'SUPER_RARE', 'ULTRA_RARE', 'BOSS', 'BOSS_RARE', 'BOSS_SUPER_RARE', 'BOSS_ULTRA_RARE'];
for (const f of fs.readdirSync(bDir)) {
  const txt = fs.readFileSync(path.join(bDir, f), 'utf8');
  const pool = txt.split('const pokemonPool')[1]?.split('\n};')[0] ?? '';
  const name = f.replace('.ts', '');
  biomes[name] = {};
  const parts = pool.split(/\[BiomePoolTier\.([A-Z_]+)\]:/).slice(1);
  for (let i = 0; i < parts.length; i += 2) {
    const ids = [...new Set([...parts[i + 1].matchAll(/SpeciesId\.([A-Z0-9_]+)/g)].map(x => toId(x[1])))];
    biomes[name][parts[i]] = ids;
  }
}
fs.writeFileSync(out, JSON.stringify({ costs, biomes, tiers }));
console.log(Object.keys(costs).length, 'costs;', Object.keys(biomes).length, 'biomes');
