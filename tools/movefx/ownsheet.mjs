// A compact look at this game's own pixelfx effects (tools/movefx/own): one row per effect (id or id:{json options}), up to N frames, cropped round the origin
// and zoomed, a dotted 16x20 box where a body stands, for scale. Copy the effect into the clone first (vendor.mjs does it).
//   node tools/movefx/ownsheet.mjs out.png [--box x0,y0,x1,y1] [--n 10] [--zoom 2] id[:options] ...
import { pathToFileURL, fileURLToPath } from 'url'; import path from 'path'; import fs from 'fs';
const PX = path.join(path.dirname(fileURLToPath(import.meta.url)), 'pixelfx');
const { loadEffect, renderFrames, canvas, upscale } = await import(pathToFileURL(path.join(PX, 'tools/lib/fxlib.mjs')).href);
const args = process.argv.slice(2), out = args.shift(); let box = [-14, -30, 70, 20], N = 10, Z = 2; const ids = [];
while (args.length) { const a = args.shift(); if (a === '--box') box = args.shift().split(',').map(Number); else if (a === '--n') N = +args.shift(); else if (a === '--zoom') Z = +args.shift(); else ids.push(a); }
const [bx0, by0, bx1, by1] = box, cw = bx1 - bx0, ch = by1 - by0, pad = 4, label = 14, img = canvas(pad + N * (cw * Z + pad), ids.length * (ch * Z + label + pad) + pad, [24, 26, 30, 255]);
let row = 0;
for (const spec of ids) {
  const i = spec.indexOf(':'), id = i < 0 ? spec : spec.slice(0, i), options = i < 0 ? {} : JSON.parse(spec.slice(i + 1)), fx = await loadEffect(id), r = renderFrames(fx, { options, bg: process.env.BG || 'ground' });
  const [OX, OY] = fx.meta.origin, n = r.frames.length, pick = n <= N ? [...Array(n).keys()] : Array.from({ length: N }, (_, k) => Math.round((k * (n - 1)) / (N - 1)));
  const y = pad + row * (ch * Z + label + pad); img.text(`${spec.slice(0, 60)}  ${fx.meta.duration}S`, pad, y, 2, [200, 200, 210]);
  pick.forEach((fi, j) => { const f = r.frames[fi], crop = new Uint8ClampedArray(cw * ch * 4);
    for (let yy = 0; yy < ch; yy++) for (let xx = 0; xx < cw; xx++) { const sx = OX + bx0 + xx, sy = OY + by0 + yy; if (sx < 0 || sy < 0 || sx >= r.w || sy >= r.h) { crop.set([40, 20, 20, 255], (yy * cw + xx) * 4); continue; } const s = (sy * r.w + sx) * 4; crop.set(f.color.subarray(s, s + 4), (yy * cw + xx) * 4); }
    // the body: a 16 px wide ghost box round the origin, so sizes can be judged
    img.paste(upscale(crop, cw, ch, Z), cw * Z, ch * Z, pad + j * (cw * Z + pad), y + label);
    const gx = pad + j * (cw * Z + pad) + (-bx0 - 8) * Z, gy = y + label + (-by0 - 10) * Z; for (let k = 0; k < 16 * Z; k += 2) { img.rect(gx + k, gy, 1, 1, [255, 255, 255, 255]); img.rect(gx + k, gy + 20 * Z, 1, 1, [255, 255, 255, 255]); } for (let k = 0; k < 20 * Z; k += 2) { img.rect(gx, gy + k, 1, 1, [255, 255, 255, 255]); img.rect(gx + 16 * Z, gy + k, 1, 1, [255, 255, 255, 255]); }
  }); row++;
}
fs.writeFileSync(out, img.png()); console.log(out, img.w, img.h);
