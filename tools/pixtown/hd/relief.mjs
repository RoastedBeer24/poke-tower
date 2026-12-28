// HD look: walls, roofs and round towers get real depth. A picture may carry `z` (kit.mjs `raise`): how many px each of its pixels stands out of its face (+) or lies back in it (-).
// relief() cuts the face into rectangles of one depth and closes every step between two depths with a strip of the nearer one's own edge, so a window lies in its wall and a sill throws a shadow.
/** p = the picture, r = its part on this face, C = the face's corners (top left, top right, bottom right, bottom left), n = outward -> [{ r, uv, c, n }] or null where all is flat */
export function relief(p, r, C, n) {
  if (!p.z) return null;
  const y0 = Math.round(r[1]), H = Math.round(r[3]), xs = [r[0]]; for (let x = Math.floor(r[0]) + 1; x < r[0] + r[2] - 1e-6; x++) xs.push(x); xs.push(r[0] + r[2]); const W = xs.length - 1, z = new Int8Array(W * H); let any = 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const v = p.z[(y0 + j) * p.w + Math.min(p.w - 1, Math.floor((xs[i] + xs[i + 1]) / 2))]; z[j * W + i] = v; if (v) any = 1; }
  if (!any) return null;
  const at = (x, y, d) => { const u = (x - r[0]) / r[2], v = (y - r[1]) / r[3]; return [0, 1, 2].map(k => (C[0][k] * (1 - u) + C[1][k] * u) * (1 - v) + (C[3][k] * (1 - u) + C[2][k] * u) * v + n[k] * d); }, out = [], done = new Uint8Array(W * H);
  const unit = (a, b) => { const v = a.map((c, k) => b[k] - c), l = Math.hypot(...v) || 1; return v.map(c => c / l); }, right = unit(C[0], C[1]), down = unit(C[0], C[3]), neg = v => v.map(c => -c);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { if (done[j * W + i]) continue; const d = z[j * W + i]; let w = 1, h = 1; while (i + w < W && !done[j * W + i + w] && z[j * W + i + w] === d) w++; grow: while (j + h < H) { for (let a = 0; a < w; a++) if (done[(j + h) * W + i + a] || z[(j + h) * W + i + a] !== d) break grow; h++; } for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) done[(j + b) * W + i + a] = 1;
    const X = xs[i], Y = y0 + j, E = xs[i + w], S = Y + h; out.push({ r: [X, Y, E - X, h], c: [at(X, Y, d), at(E, Y, d), at(E, S, d), at(X, S, d)], n }); }
  const get = (i, j) => (i < 0 || j < 0 || i >= W || j >= H ? 0 : z[j * W + i]);
  // the steps between columns (a = left of the line, b = right of it), then between rows; at the picture's own edge only what stands out is closed
  for (let i = 0; i <= W; i++) for (let j = 0; j < H;) { let a = get(i - 1, j), b = get(i, j); if (i === 0) b = Math.max(0, b); if (i === W) a = Math.max(0, a); if (a === b) { j++; continue; } let e = j + 1; const same = k => { let q = get(i - 1, k), s = get(i, k); if (i === 0) s = Math.max(0, s); if (i === W) q = Math.max(0, q); return q === a && s === b; }; while (e < H && same(e)) e++;
    const hi = Math.max(a, b), lo = Math.min(a, b), X = xs[i], t = a > b ? xs[i] - 0.5 : xs[i] + 0.5, Y = y0 + j, S = y0 + e, near = a > b ? hi : lo, far = a > b ? lo : hi; out.push({ uv: [[t, Y], [t, Y], [t, S], [t, S]], c: [at(X, Y, near), at(X, Y, far), at(X, S, far), at(X, S, near)], n: a > b ? right : neg(right) }); j = e; }
  for (let j = 0; j <= H; j++) for (let i = 0; i < W;) { let a = get(i, j - 1), b = get(i, j); if (j === 0) b = Math.max(0, b); if (j === H) a = Math.max(0, a); if (a === b) { i++; continue; } let e = i + 1; const same = k => { let q = get(k, j - 1), s = get(k, j); if (j === 0) s = Math.max(0, s); if (j === H) q = Math.max(0, q); return q === a && s === b; }; while (e < W && same(e)) e++;
    const hi = Math.max(a, b), lo = Math.min(a, b), Y = y0 + j, t = a > b ? Y - 0.5 : Y + 0.5, X = xs[i], E = xs[e], up = a > b ? hi : lo, dn = a > b ? lo : hi; out.push({ uv: [[X, t], [E, t], [E, t], [X, t]], c: [at(X, Y, up), at(E, Y, up), at(E, Y, dn), at(X, Y, dn)], n: a > b ? down : neg(down) }); i = e; }
  return out;
}
