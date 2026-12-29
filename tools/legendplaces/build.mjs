// node tools/legendplaces/build.mjs [species,...] -> client/public/legend/places/<sp>.png (the ground, 640x480), <sp>_props.png, client/src/data/legendplaces.json
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { mkdirSync } from 'fs';
import { clamp, H, MAT, mix, nz, Pic, png, ramp, Rng, TAU, W, WIDE } from './lib.mjs';
import { PROPS } from './props.mjs';
import { C, PLACES as SOLO, ZONES } from './places.mjs';
import { MARK } from './marks.mjs';
const ROOT = new URL('../../client/', import.meta.url).pathname, OUT = ROOT + (WIDE > 1 ? 'public/raid/places/' : 'public/legend/places/'), JSON_ = ROOT + (WIDE > 1 ? 'src/data/raidplaces.json' : 'src/data/legendplaces.json'), PLACES = WIDE > 1 ? { ...SOLO, ...ZONES } : SOLO; mkdirSync(OUT, { recursive: true });
const SIZE = { groudon: [250, 168], kyogre: [256, 170], mewtwo: [246, 166] }, col = n => { if (!C[n]) throw new Error('no colour ' + n); return ramp(...C[n]); };
MAT.hexa = MAT.facet;
const sat = (c, k) => (0xff000000 | (clamp(((c >>> 16) & 255) * k, 0, 255) << 16) | (clamp(((c >>> 8) & 255) * k, 0, 255) << 8) | clamp((c & 255) * k, 0, 255)) >>> 0;
// where the second ground lies: > 0 = there, in rough pixels from its edge. u, v = -1..1 on the ground
const WHERE = {
  patch: (x, y, u, v, s) => (nz(x, y, 74, s) - 0.5) * 210, plaza: (x, y, u, v, s) => (0.6 - Math.hypot(u, v)) * 170 + (nz(x, y, 15, s) - 0.5) * 24, isle: (x, y, u, v, s) => (0.8 - Math.hypot(u, v)) * 170 + (nz(x, y, 38, s) - 0.5) * 110,
  path: (x, y, u, v, s) => 34 - Math.abs(y - Math.sin(x * 0.016 + s) * 34 - x * 0.1) + (nz(x, y, 13, s) - 0.5) * 20, cross: (x, y, u, v, s) => 30 - Math.min(Math.abs(x) * 0.9, Math.abs(y)) + (nz(x, y, 12, s) - 0.5) * 9,
  ring: (x, y, u, v, s) => (0.12 - Math.abs(Math.hypot(u, v) - 0.68)) * 170 + (nz(x, y, 14, s) - 0.5) * 8, rim: (x, y, u, v, s) => (Math.hypot(u, v) - 0.78) * 170 + (nz(x, y, 26, s) - 0.5) * 60, half: (x, y, u, v, s) => u * 60 + v * 130 - 18 + (nz(x, y, 40, s) - 0.5) * 70,
};
function ground(k, d, seed, rx, ry, spots, cut) {
  const pic = new Pic(W, H), [m, c] = d.g.split('.'), [q, where] = d.in.split(' '), [m2, c2] = q.split('.'), [mk, mc, ms] = ((q0) => [q0[0], q0[1], q0.slice(2).join('.')])(d.mark.split('.')), A = MAT[m](col(c), seed), B = MAT[m2](col(c2), seed + 7), dark = col(c)[1], edge = col(c2)[5], w = WHERE[where], mark = MARK[mk]?.(seed), mcol = col(mc); if (!mark) throw new Error(k + ' mark ' + mk); const str = +ms;
  const shade = new Float32Array(W * H).fill(1); for (const [n, x, y] of spots) { const r = cut[n][2] * 0.46; for (let j = -r * 0.5; j <= r * 0.5; j++) for (let i = -r; i <= r + 3; i++) if (((i - 2) / r) ** 2 + (j / (r * 0.42)) ** 2 < 1) { const a = Math.round(x + i + W / 2), b = Math.round(y - 1 + j + H / 2); if (a >= 0 && b >= 0 && a < W && b < H) shade[b * W + a] = 0.62; } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x - W / 2, Y = y - H / 2, u = X / rx, v = Y / ry, e = w(X, Y, u, v, seed); let o = e > 0 ? B(x, y) : A(x, y); if (e > 0 && e < 1.6) o = mix(o, edge, 0.5); else if (e <= 0 && e > -2.6) o = mix(o, dark, 0.6);
    const far = clamp((0.86 - Math.hypot(u, v)) * 5); if (far > 0) { const P = X / WIDE, Q = Y / 0.68 / WIDE, r = mark(P, Q), wear = nz(X, Y, 13, seed + 3) > 0.3; if (r * WIDE < 2.1 && wear) o = mix(o, mcol[4], str * 0.95 * far); else if (r * WIDE < 3.6 && wear) o = mix(o, mcol[1], str * 0.45 * far); else if (r * WIDE < 8 && (mk === 'crack' || str > 0.75)) o = mix(o, mcol[3], str * 0.2 * far); }
    const L = Math.hypot(u, v * 1.02) + (nz(X, Y, 46, seed + 9) - 0.5) * 0.3, k2 = L < 0.5 ? 1.05 : L < 0.8 ? 1 : L < 0.98 ? 0.92 : 0.84; pic.d[y * W + x] = sat(o, k2 * shade[y * W + x]);
  }
  let st = 3; for (;;) { const seen = new Set(), z = pic.d.map(c0 => { const f = s => Math.min(255, Math.round(((c0 >>> s) & 255) / st) * st); return (0xff000000 | (f(16) << 16) | (f(8) << 8) | f(0)) >>> 0; }); for (const c0 of z) seen.add(c0); if (seen.size <= 256) { pic.d = z; return pic; } st++; }
}
const info = existsSync(JSON_) ? JSON.parse(readFileSync(JSON_, 'utf8')) : {}, only = process.argv[2]?.split(','), [part, of] = (process.env.PART ?? '0/1').split('/').map(Number); const res = {};
Object.entries(PLACES).forEach(([k, d], n) => {
  if (only && !only.includes(k)) return; if (n % of !== part) return; const [rx, ry] = (SIZE[k] ?? [250, 168]).map(v => Math.round(v * WIDE)), r = new Rng(n + 40), names = d.p.split(' ').map(s => { const [a, c] = s.split(':'), [p, ...cs] = a.split('.'); if (!PROPS[p]) throw new Error('no picture ' + p); return [a, PROPS[p](...cs.map(col)).crop(), +c < 2 ? +c : Math.round(+c * WIDE)]; });
  const sheet = new Pic(names.reduce((s, q) => s + q[1].w, 0), Math.max(...names.map(q => q[1].h))), cut = {}; let x0 = 0; names.forEach(([, p], i) => { sheet.put(p, x0, 0); cut[String.fromCharCode(97 + i)] = [x0, 0, p.w, p.h]; x0 += p.w; });
  const spots = [], order = names.map((q, i) => [i, ...q]).sort((a, b) => b[2].w - a[2].w); for (const [i, , p, c] of order) for (let j = 0; j < c; j++) for (let t = 0; t < 260; t++) {
    const a = r.next() * TAU, s = Math.sin(a), low = s > 0.2, e = (low ? r.range(9, 16) : r.range(6, 22)) + p.w * 0.12, px = Math.cos(a) * (rx + e), py = s * (ry + e); if (low && p.h > 40 - s * 14 && !(Math.abs(Math.cos(a)) > 0.93)) continue; const cn = String.fromCharCode(97 + i);
    if (spots.every(q => Math.hypot(px - q[1], (py - q[2]) * 1.5) > (p.w + cut[q[0]][2]) * 0.42)) { spots.push([cn, Math.round(px), Math.round(py)]); break; }
  }
  writeFileSync(OUT + k + '.png', png(ground(k, d, n + 11, rx, ry, spots, cut))); writeFileSync(OUT + k + '_props.png', png(sheet));
  res[k] = { sea: d.sea, ...(d.air ? { air: d.air } : {}), cut, props: spots.sort((a, b) => a[2] - b[2]) };
});
if (process.env.PART) writeFileSync(process.env.OUTJ, JSON.stringify(res)); else writeFileSync(JSON_, JSON.stringify(Object.fromEntries(Object.keys(PLACES).filter(k => res[k] ?? info[k]).map(k => [k, res[k] ?? info[k]]))));
