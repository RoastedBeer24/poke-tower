// The pixelfx effects the 시공의 미궁 plays live (owner's call, 2026-12: move shapes and effects come from pixelfx only):
// copies the ones named in fxlist.txt, and this game's own ones (tools/movefx/own/<category>/<name>.js, written the pixelfx way:
// docs/AUTHORING.md, rendered and checked with pixelfx's tools), into client/src/vendor/pixelfx/fx, then measures when each one hits (fxtimes.mjs).
//   node tools/movefx/vendor.mjs      (needs tools/movefx/pixelfx: build.mjs clones it)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { execFileSync } from 'child_process';
const here = path.dirname(fileURLToPath(import.meta.url)), px = path.join(here, 'pixelfx/src/fx'), own = path.join(here, 'own'), to = path.join(here, '../../client/src/vendor/pixelfx/fx');
const put = (from, id) => { const f = path.join(to, id + '.js'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.copyFileSync(from, f); };
const list = fs.readFileSync(path.join(here, 'fxlist.txt'), 'utf8').split(/\s+/).filter(Boolean), cats = new Set();
const help = []; // own files starting with _ are shared helpers, not effects: copied, never listed
if (fs.existsSync(own)) for (const c of fs.readdirSync(own).filter(c => c !== 'water')) /* the town's own (build.mjs draws it into a sheet) */ for (const f of fs.readdirSync(path.join(own, c)).filter(f => f.endsWith('.js'))) { fs.mkdirSync(path.join(px, c), { recursive: true }); fs.copyFileSync(path.join(own, c, f), path.join(px, c, f)); (f.startsWith('_') ? help : list).push(`${c}/${f.slice(0, -3)}`); } // into the clone too, for its render / check tools
fs.rmSync(to, { recursive: true, force: true }); // everything in there comes from this script
for (const id of new Set(list)) { put(path.join(px, id + '.js'), id); cats.add(id.split('/')[0]); }
for (const c of cats) if (fs.existsSync(path.join(px, c, '_lib.js'))) put(path.join(px, c, '_lib.js'), `${c}/_lib`); /* a category of this game's own may have none */ for (const id of help) put(path.join(px, id + '.js'), id);
console.log(`${new Set(list).size} effects of ${cats.size} categories`); execFileSync('node', [path.join(here, 'fxtimes.mjs')], { stdio: ['ignore', 'ignore', 'inherit'] });
