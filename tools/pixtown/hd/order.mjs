// What of a standing model can be seen at all: the camera looks down at one tilt, but a model stands turned any way, so each is looked at from all round (12 ways, two heights). Faces nobody ever sees (more than half of a
// tree's leaves lie inside its crown) are left out of the file; the rest are put in order, the most seen first, so that a prefix of a model is the model drawn lightly: `low` = how many faces make up 88% of what is seen
// (hd.ts draws only those, a little larger, for shadows and on light settings). packHd calls `order`; `node tools/pixtown/hd/order.mjs [key ...]` does it to built files that have not had it yet.
const S = 1.6, R = 360, AZ = 12, EL = [30, 45].map(a => a * Math.PI / 180), CO = Math.cos(37 * Math.PI / 180), SHARE = 0.88;
const memo = new Map();
/** how many pixels of each face are seen, all views together */
export function seenOf(F, tex, from, n) {
  const cnt = new Float64Array(n), zb = new Float32Array(R * R), id = new Int32Array(R * R), P = [[], [], [], []];
  let x0 = 1e9, x1 = -1e9, zt = 0; for (let i = from * 4; i < (from + n) * 4; i++) { const r = Math.hypot(F[i * 11], F[i * 11 + 1]); x0 = Math.min(x0, -r); x1 = Math.max(x1, r); zt = Math.max(zt, F[i * 11 + 2] / CO); } const s = Math.min(S, (R - 8) / Math.max(x1 - x0, zt + (x1 - x0) * 0.75 + 4));
  for (const el of EL) for (let az = 0; az < AZ; az++) { const a = (az + (el === EL[0] ? 0.5 : 0)) / AZ * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), si = Math.sin(el), co = Math.cos(el); zb.fill(-1e9); id.fill(-1);
    for (let q = 0; q < n; q++) { for (let i = 0; i < 4; i++) { const p = ((from + q) * 4 + i) * 11, x = F[p] * c - F[p + 1] * sn, y = F[p] * sn + F[p + 1] * c, z = F[p + 2] / CO, o = P[i]; o[0] = x * s + R / 2; o[1] = R - 4 - x1 * 0.75 * s + (y * si - z * co) * s; o[2] = y * co + z * si; o[3] = F[p + 3]; o[4] = F[p + 4]; }
      for (let t = 0; t < 2; t++) { const A = P[0], B = P[1 + t], C = P[2 + t], D = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(D) < 1e-6) continue;
        const ya = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))), yb = Math.min(R - 1, Math.max(A[1], B[1], C[1])), xa = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]))), xb = Math.min(R - 1, Math.max(A[0], B[0], C[0]));
        for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) { const v = ((x - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y - A[1])) / D, w = ((B[0] - A[0]) * (y - A[1]) - (x - A[0]) * (B[1] - A[1])) / D, u = 1 - v - w; if (u < 0 || v < 0 || w < 0) continue; const z = A[2] * u + B[2] * v + C[2] * w, i = y * R + x; if (z <= zb[i] || !tex(A[3] * u + B[3] * v + C[3] * w, A[4] * u + B[4] * v + C[4] * w)) continue; zb[i] = z; id[i] = q; } } }
    for (const q of id) if (q >= 0) cnt[q]++; }
  return cnt;
}
/** F = the file's corners, models = its head's; returns the shorter F (the models' `from`, `n`, `low` are set to it) */
export function order(F, tex, models) {
  if (!models.length || models[0].low) return F; const base = Math.min(...models.map(m => m.from)), keep = [];
  for (const m of [...models].sort((a, b) => a.from - b.from)) { const key = `${m.n}|${Buffer.from(F.buffer, F.byteOffset + m.from * 176, Math.min(m.n, 400) * 176).toString('base64')}`; let k = memo.get(key);
    if (!k) { const c = seenOf(F, tex, m.from, m.n), l = Array.from({ length: m.n }, (_, i) => i).filter(i => c[i] > 0 || m.n < 12).sort((a, b) => c[b] - c[a]), all = l.reduce((s, i) => s + c[i], 0); let s = 0, low = l.length; for (let i = 0; i < l.length; i++) { s += c[l[i]]; if (s >= all * SHARE) { low = i + 1; break; } } memo.set(key, k = { l, low }); }
    const from = base + keep.length; for (const i of k.l) keep.push(m.from + i); m.from = from; m.n = k.l.length; m.low = k.low; }
  const out = new Float32Array((base + keep.length) * 44); out.set(F.subarray(0, base * 44)); keep.forEach((q, i) => out.set(F.subarray(q * 44, q * 44 + 44), (base + i) * 44)); return out;
}
if (process.argv[1]?.endsWith('order.mjs')) {
  const { readBack } = await import('./fight.mjs'), { readdirSync, writeFileSync } = await import('fs'), { deflateSync } = await import('zlib'), dir = new URL('../../../client/public/scenes/hd/', import.meta.url).pathname, ask = process.argv.slice(2);
  const [part, of] = (process.env.PART ?? '0/1').split('/').map(Number); let was = 0, now = 0;
  for (const [i, f] of readdirSync(dir).filter(f => f.endsWith('_2.bin') && (!ask.length || ask.some(a => f.startsWith(a)))).sort().entries()) { if (i % of !== part) continue; const d = await readBack(dir + f), h = d.head; if (!h.models?.length || h.models[0].low) continue; const n = h.n, G = Math.max(0, ...h.groups.map(g => g.from + g.n)); if (G > Math.min(...h.models.map(m => m.from))) throw new Error(f + ': groups after models');
    const F = order(d.F, d.tex, h.models); h.n = F.length / 44; let j = JSON.stringify(h); while ((Buffer.byteLength(j) + 4) % 4) j += ' '; const J = Buffer.from(j), L = Buffer.alloc(4); L.writeUInt32LE(J.length); writeFileSync(dir + f, deflateSync(Buffer.concat([L, J, Buffer.from(F.buffer), d.img]), { level: 9 })); was += n; now += h.n; console.log(f, n, '->', h.n); }
  console.log('faces', was, '->', now);
}
