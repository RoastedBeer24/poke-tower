// Faces that lie in one plane, one over the other, fight for the pixels as the camera moves (the picture flickers). `settle(V, atlas, from, n)` = the packer's last step: of two such faces the one drawn later is lifted off the
// other by a hair (LIFT a layer, along the way it faces), so that it lies on it for good. Only where both have a pixel and the pixels differ; two faces with the same corners never fight (equal depth: the later one wins).
// `fights(V, atlas, ...)` = the pairs, for the check: `node tools/pixtown/hd/fight.mjs [key ...]` reads the built files back and lists what still fights.
export const LIFT = 0.07, FLAT = 0.022;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** F = Float32Array, 11 a vertex, 4 vertices a quad (hd.ts STRIDE); tex(u, v) = a pixel of the atlas (0 = none). list = the quads to look at, tf = where each stands ([x, y, z, a] of an instance). */
export function fights(F, tex, list, { tf = null, only = null, near = null /* = only pairs with one of these (places in the list) */, quick = 0 /* one pixel is enough */, flat = FLAT } = {}) {
  const Q = [], bins = new Map(), P = (q, k) => { const o = (q * 4 + k) * 11; return [F[o], F[o + 1], F[o + 2]]; };
  list.forEach((q, i) => {
    let C = [0, 1, 2, 3].map(k => P(q, k)); const t = tf?.[i]; if (t) { const c = Math.cos(t[3] ?? 0), s = Math.sin(t[3] ?? 0); C = C.map(v => [v[0] * c - v[1] * s + t[0], v[0] * s + v[1] * c + t[1], v[2] + t[2]]); }
    const K = F[q * 44 + 9]; if (K > 0.5 && K < 1.5 || K > 2.5 && K < 5.7) return; /* cards that sway, smoke and the like have their own rules */
    let n = cross(sub(C[1], C[0]), sub(C[3], C[0])), l = Math.hypot(...n); if (l < 0.02) { n = cross(sub(C[2], C[1]), sub(C[3], C[2])); l = Math.hypot(...n); } if (l < 0.02) return; n = n.map(v => v / l);
    const d = dot(n, C[0]); if (Math.abs(dot(n, C[2]) - d) > 0.05 || Math.abs(dot(n, C[1]) - d) > 0.05 || Math.abs(dot(n, C[3]) - d) > 0.05) return; /* not flat */
    const ax = Math.abs(n[0]) > 0.6 ? 0 : Math.abs(n[1]) > 0.6 ? 1 : 2, sg = n[ax] < 0 ? -1 : 1, N = n.map(v => v * sg), D = d * sg, a = (ax + 1) % 3, b = (ax + 2) % 3;
    const u = C.map(v => [v[a], v[b]]), bx = [Math.min(...u.map(p => p[0])), Math.min(...u.map(p => p[1])), Math.max(...u.map(p => p[0])), Math.max(...u.map(p => p[1]))];
    const e = { q, i, C, N, D, u, bx, a, b, o: (q * 4) * 11 }; Q.push(e);
    const kn = N.map(v => Math.round(v * 50)); for (const dd of [0, 1]) { const key = `${kn}|${Math.floor(D / 0.5 + dd * 0.5)}|${dd}`; if (bx[2] - bx[0] > 400 || bx[3] - bx[1] > 400) { (bins.get(key + '|big') ?? bins.set(key + '|big', []).get(key + '|big')).push(e); continue; } for (let x = Math.floor(bx[0] / 32); x <= Math.floor(bx[2] / 32); x++) for (let y = Math.floor(bx[1] / 32); y <= Math.floor(bx[3] / 32); y++) { const k = `${key}|${x},${y}`; const l = bins.get(k); if (l) l.push(e); else bins.set(k, [e]); } } });
  const inside = (e, x, y) => { const u = e.u; let pos = 0, neg = 0; for (let k = 0; k < 4; k++) { const p = u[k], q = u[(k + 1) & 3], c = (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]); if (c > 1e-6) pos = 1; else if (c < -1e-6) neg = 1; } return !(pos && neg); };
  const texAt = (e, x, y) => { /* the two triangles 0 1 2, 0 2 3 */ for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) { const A = e.u[i], B = e.u[j], C = e.u[k], d = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(d) < 1e-9) continue; const s = ((x - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y - A[1])) / d, t = ((B[0] - A[0]) * (y - A[1]) - (x - A[0]) * (B[1] - A[1])) / d; if (s < -1e-4 || t < -1e-4 || s + t > 1.0002) continue; const f = (z, h) => F[(e.q * 4 + z) * 11 + h]; return tex(f(i, 3) * (1 - s - t) + f(j, 3) * s + f(k, 3) * t, f(i, 4) * (1 - s - t) + f(j, 4) * s + f(k, 4) * t); } return 0; };
  const same = (e, f) => { let n = 0; for (const p of e.C) for (const q of f.C) if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 1e-3) { n++; break; } return n === 4; };
  const seen = new Set(), out = [];
  for (const l of bins.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const e = l[i], f = l[j]; if (e.i === f.i || near && !near.has(e.i) && !near.has(f.i) || only && !only(e.i, f.i) || Math.abs(e.D - f.D) >= flat || dot(e.N, f.N) < 0.9995) continue; const x0 = Math.max(e.bx[0], f.bx[0]), x1 = Math.min(e.bx[2], f.bx[2]), y0 = Math.max(e.bx[1], f.bx[1]), y1 = Math.min(e.bx[3], f.bx[3]); if (x1 - x0 < 0.15 || y1 - y0 < 0.15) continue;
    const id = e.i < f.i ? e.i * 4194304 + f.i : f.i * 4194304 + e.i; if (seen.has(id)) continue; seen.add(id); if (Math.abs(dot(e.N, f.C[0]) - e.D) >= flat || same(e, f)) continue;
    const nx = Math.min(24, Math.max(3, Math.ceil(x1 - x0))), ny = Math.min(24, Math.max(3, Math.ceil(y1 - y0))); let hit = 0, tot = 0; for (let a = 0; a < nx && !(quick && hit); a++) for (let b = 0; b < ny; b++) { const x = x0 + (a + 0.5) * (x1 - x0) / nx, y = y0 + (b + 0.5) * (y1 - y0) / ny; if (!inside(e, x, y) || !inside(f, x, y)) continue; tot++; const p = texAt(e, x, y), q = texAt(f, x, y); if (p && q && p !== q) hit++; }
    if (hit) out.push([e.i < f.i ? e : f, e.i < f.i ? f : e, hit * (x1 - x0) * (y1 - y0) / (nx * ny)]); }
  return out;
}
/** lifts what fights, in place; list = the quads in the order they are drawn. Returns how many were lifted. */
export function settle(F, tex, list, near = null, lift = LIFT) {
  const up = new Map(), pairs = new Map(); for (const [e, f] of fights(F, tex, list, { near, quick: 1 })) { if (!pairs.has(f.i)) pairs.set(f.i, []); pairs.get(f.i).push(e.i); }
  for (const i of [...pairs.keys()].sort((a, b) => a - b)) up.set(i, 1 + Math.max(...pairs.get(i).map(j => up.get(j) ?? 0)));
  for (const [i, k] of up) { const q = list[i], o = q * 44; let n = [0, 1, 2].map(c => F[o + 5 + c]); const P = k => [F[o + k * 11], F[o + k * 11 + 1], F[o + k * 11 + 2]]; let g = cross(sub(P(1), P(0)), sub(P(3), P(0))); if (Math.hypot(...g) < 0.02) g = cross(sub(P(2), P(1)), sub(P(3), P(2))); const l = Math.hypot(...g); g = g.map(v => v / l); if (dot(g, n) < 0) g = g.map(v => -v); for (let v = 0; v < 4; v++) for (let c = 0; c < 3; c++) F[o + v * 11 + c] += g[c] * lift * Math.min(k, 6); }
  return new Set(up.keys());
}
/** the packer's last step: what fights inside each group and each model is lifted, then the standing models themselves (their places, `at`) off one another and off the ground's things, until nothing fights. */
export function settleAll(F, tex, groups, models) {
  let n = 0; const own = groups.flatMap(g => Array.from({ length: g.n }, (_, k) => g.from + k));
  for (const m of models) { const l = Array.from({ length: m.n }, (_, k) => m.from + k); let near = null; for (let i = 0; i < 8; i++) { near = settle(F, tex, l, near); n += near.size; if (!near.size) break; } }
  { let near = null; for (let i = 0; i < 8; i++) { near = settle(F, tex, own, near); n += near.size; if (!near.size) break; } }
  // standing models: each a hair off its place and none by the same (golden steps), so that their faces never share a plane but by the rarest chance
  const g = (i, k) => ((i * k) % 1) * 0.18 - 0.09, r3 = v => Math.round(v * 10000) / 10000; models.flatMap(m => m.at).forEach((t, i) => { t[0] = r3(Math.round(t[0] * 4) / 4 + g(i, 0.6180339)); t[1] = r3(Math.round(t[1] * 4) / 4 + g(i, 0.7548777)); t[2] = r3(Math.round(t[2] * 4) / 4 + 0.09 + g(i, 0.5698403)); });
  return n;
}
/** and for a file of many small bodies, each on its own (crops.mjs): at = name -> [first quad, quads] */
export function settleEach(F, tex, at) { let n = 0; for (const [from, k] of Object.values(at)) { const l = Array.from({ length: k }, (_, i) => from + i); let near = null; for (let i = 0; i < 8; i++) { near = settle(F, tex, l, near); n += near.size; if (!near.size) break; } } return n; }
/** the same for the plain drawing (pack.mjs): its corners are kept in eighths of a px, 16 bytes a corner (V from o on, n quads) */
export function settlePlain(V, o, n, tex) {
  const F = new Float32Array(n * 44); for (let i = 0; i < n * 4; i++) { const a = o + i * 16, g = k => V.readInt16LE(a + k) / 8; F.set([g(0), g(2), g(4), V.readUInt16LE(a + 6) / 8, V.readUInt16LE(a + 8) / 8, 0, 0.74, 0.67, V[a + 11], g(12), g(14)], i * 11); } for (let q = 0; q < n; q++) F[q * 44 + 9] = V[o + q * 64 + 11];
  const list = Array.from({ length: n }, (_, i) => i); let near = null, all = 0; for (let i = 0; i < 6; i++) { near = settle(F, tex, list, near, 0.2); all += near.size; if (!near.size) break; for (const q of near) for (let k = 0; k < 4; k++) for (let c = 0; c < 3; c++) { const v = Math.round(F[(q * 4 + k) * 11 + c] * 8); V.writeInt16LE(v, o + (q * 4 + k) * 16 + c * 2); F[(q * 4 + k) * 11 + c] = v / 8; } }
  return all;
}
/** a built file read back: { head, F, tex, list, tf } with every standing model written out where it stands */
export async function readBack(file) {
  const { readFileSync } = await import('fs'), { inflateSync } = await import('zlib'), { execFileSync } = await import('child_process');
  const b = inflateSync(readFileSync(file)), n = b.readUInt32LE(0), head = JSON.parse(b.subarray(4, 4 + n).toString()), o = 4 + n, vl = head.n * 4 * 44, F = new Float32Array(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + vl));
  const raw = execFileSync('python3', ['-I', '-c', 'import sys,io\nfrom PIL import Image\nsys.stdout.buffer.write(Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGBA").tobytes())'], { input: b.subarray(o + vl, o + vl + head.img), maxBuffer: 1 << 28 }), px = new Uint32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  const tex = (u, v) => { const c = px[Math.min(head.ah - 1, Math.max(0, Math.floor(v))) * head.aw + Math.min(head.aw - 1, Math.max(0, Math.floor(u)))]; return c >>> 24 > 127 ? c : 0; };
  const list = [], tf = [], what = []; for (const [i, g] of (head.groups ?? []).entries()) for (let q = g.from; q < g.from + g.n; q++) { list.push(q); tf.push(null); what.push('g' + i); } if (!head.groups && !head.at) for (let q = 0; q < head.n; q++) { list.push(q); tf.push(null); what.push('g'); }
  for (const [i, m] of (head.models ?? []).entries()) m.at.forEach((t, k) => { for (let q = m.from; q < m.from + m.n; q++) { list.push(q); tf.push(t); what.push(`m${i}.${k}`); } });
  return { head, F, tex, list, tf, what, img: b.subarray(o + vl, o + vl + head.img) };
}
if (process.argv[1]?.endsWith('fight.mjs')) {
  if (process.argv.includes('--plain')) { // the plain drawings as they lie there; a file that changed gets its new mark wherever the old one stands
    const fs = await import('fs'), { inflateSync, deflateSync } = await import('zlib'), { createHash } = await import('crypto'), { execFileSync } = await import('child_process'), P = new URL('../../../client/', import.meta.url).pathname, dir = P + 'public/scenes/', mark = b => createHash('sha1').update(b).digest('hex').slice(0, 8), marks = [];
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.bin'))) { const old = fs.readFileSync(dir + f), b = Buffer.from(inflateSync(old)), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n)), o = 4 + n + h.gw * h.gh * 4, io = o + h.n * 64, raw = execFileSync('python3', ['-I', '-c', 'import sys,io\nfrom PIL import Image\nsys.stdout.buffer.write(Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGBA").tobytes())'], { input: b.subarray(io, io + h.img), maxBuffer: 1 << 28 }), px = new Uint32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
      const k = settlePlain(b, o, h.n, (u, v) => { const c = px[Math.min(h.ah - 1, Math.max(0, Math.floor(v))) * h.aw + Math.min(h.aw - 1, Math.max(0, Math.floor(u)))]; return c >>> 24 > 127 ? c : 0; }); if (!k) continue; const bin = deflateSync(b, { level: 9 }); fs.writeFileSync(dir + f, bin); marks.push([f, mark(old), mark(bin)]); console.log(f, k); }
    for (const d of ['public/town/', 'public/region/asdal/', 'src/data/']) for (const j of fs.readdirSync(P + d).filter(j => j.endsWith('.json'))) { let t = fs.readFileSync(P + d + j, 'utf8'), n = 0; for (const [, a, b] of marks) if (t.includes(`"${a}"`)) { t = t.replaceAll(`"${a}"`, `"${b}"`); n++; } if (n) { fs.writeFileSync(P + d + j, t); console.log('marks:', d + j, n); } }
    process.exit(0); }
  const { readdirSync } = await import('fs'), dir = new URL('../../../client/public/scenes/hd/', import.meta.url).pathname, ask = process.argv.slice(2).filter(a => a[0] !== '-'), loud = process.argv.includes('-v'), fix = process.argv.includes('--fix'); let bad = 0;
  for (const f of readdirSync(dir).filter(f => f.endsWith('_2.bin') && (!ask.length || ask.some(a => f.startsWith(a)))).sort()) { const d = await readBack(dir + f); if (d.head.at && !fix) continue; if (fix) { const n = d.head.at ? settleEach(d.F, d.tex, d.head.at) : settleAll(d.F, d.tex, d.head.groups ?? [{ from: 0, n: d.head.n }], d.head.models ?? []); if (n) { const { deflateSync } = await import('zlib'), { writeFileSync } = await import('fs'); let j = JSON.stringify(d.head); while ((Buffer.byteLength(j) + 4) % 4) j += ' '; const J = Buffer.from(j), L = Buffer.alloc(4); L.writeUInt32LE(J.length); writeFileSync(dir + f, deflateSync(Buffer.concat([L, J, Buffer.from(d.F.buffer), d.img]), { level: 9 })); } console.log(`${f}: ${n} lifted`); if (!loud || d.head.at) continue; }
    const l = fights(d.F, d.tex, d.list, { tf: d.tf, flat: 0.003 }); let area = 0, inM = 0, mm = 0, mw = 0; for (const [a, b, s] of l) { area += s; const A = d.what[a.i], B = d.what[b.i]; if (A === B && A[0] === 'm') inM++; else if (A[0] === 'm' && B[0] === 'm') mm++; else if (A[0] === 'm' || B[0] === 'm') mw++; }
    if (l.length) bad++; if (l.length || loud) console.log(`${f}: ${l.length} pairs, ${Math.round(area)} px² (inside a model ${inM}, model on model ${mm}, model on the ground ${mw})`);
    if (loud) for (const [a, b, s] of l.sort((p, q) => q[2] - p[2]).slice(0, 25)) console.log('   ', Math.round(s), d.what[a.i], d.what[b.i], 'at', a.C[0].map(v => +v.toFixed(1)).join(','), 'n', a.N.map(v => +v.toFixed(2)).join(','), 'cell', Math.floor(a.C[0][0] / 16), Math.floor(a.C[0][1] / 16)); }
  console.log(bad ? `${bad} files with faces that fight` : 'nothing fights');
}
