// When each pixelfx effect the 시공의 미궁 plays really happens: `hit` = its first strong flash (a spell's wind-up comes before it), `out` = when its body is over
// (smoke and embers go on after it). The game starts an effect a moment before `hit` and lets go of it at `out`. Written to client/src/data/mazefx.json.
//   node tools/movefx/fxtimes.mjs            (needs tools/movefx/pixelfx: build.mjs clones it)
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), px = path.join(here, 'pixelfx'), out = path.join(here, '../../client/src/data/mazefx.json');
const { createFrame, clearFrame, createFx } = await import(pathToFileURL(path.join(px, 'src/core/index.js')).href);
const LIST = [...new Set([...fs.readFileSync(path.join(here, 'fxlist.txt'), 'utf8').split(/\s+/).filter(Boolean), ...(fs.existsSync(path.join(here, 'own')) ? fs.readdirSync(path.join(here, 'own')).filter(c => c !== 'water').flatMap(c => fs.readdirSync(path.join(here, 'own', c)).filter(f => f.endsWith('.js') && !f.startsWith('_')).map(f => `${c}/${f.slice(0, -3)}`)) : [])])];
const res = {};
for (const id of LIST) {
  const mod = await import(pathToFileURL(path.join(px, 'src/fx', id + '.js')).href), M = mod.meta, [W, H] = M.size, [OX, OY] = M.origin, D = M.duration, fr = createFrame(W, H, -OX, -OY), fx = createFx(mod, { x: 0, y: 0 });
  const step = 1 / 60, n = Math.ceil(D / step), L = [], C = [], HX = [], HY = []; let box = [1e9, 1e9, -1e9, -1e9];
  for (let i = 0; i < n; i++) { clearFrame(fr); fx.draw(fr); let l = 0, c = 0, sx = 0, sy = 0; const lt = fr.light, co = fr.color; for (let k = 0; k < W * H; k++) { const a = lt[k] >>> 24; if (a) { l += a; sx += a * (k % W - OX); sy += a * (((k / W) | 0) - OY); } if (co[k]) { c++; const x = k % W - OX, y = ((k / W) | 0) - OY; if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x > box[2]) box[2] = x; if (y > box[3]) box[3] = y; } } L.push(l); C.push(c); HX.push(l ? sx / l : 0); HY.push(l ? sy / l : 0); fx.update(step); }
  const mL = Math.max(...L), mC = Math.max(...C); let hit = 0; if (!M.loop) { hit = L.findIndex(v => v >= mL * 0.6); if (hit < 0 || !mL) hit = C.findIndex(v => v >= mC * 0.5); hit = Math.max(0, hit) * step; }
  let end = n - 1; while (end > 0 && C[end] < mC * 0.22 && L[end] < mL * 0.12) end--;
  const hi = Math.min(n - 1, Math.round(hit / step) + 1); res[id] = { d: D, ...(M.loop ? { loop: 1 } : {}), hit: +hit.toFixed(2), out: +Math.min(D, (end + 1) * step).toFixed(2), box, hx: Math.round(HX[hi]), hy: Math.round(HY[hi]) };
}
fs.writeFileSync(out, JSON.stringify(res).replace(/\},/g, '},\n') + '\n'); for (const [k, v] of Object.entries(res)) console.log(k.padEnd(28), `d ${v.d}`.padEnd(8), v.loop ? 'loop'.padEnd(22) : `hit ${v.hit}  out ${v.out}`.padEnd(22), v.box.join(','), ' at', v.hx, v.hy);
