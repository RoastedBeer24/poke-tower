// The HD look's furniture: a drawn piece (a top strip over a front, as every piece of indoor.mjs is drawn) built up as a body out of its own picture, or out of boxes and round parts in its colours.
import { Mesh, clamp, col, fill, glow, lump, nz, part, rand, step, thick, LEAF } from './mesh.mjs';
const px = (p, i, j) => p.get(clamp(Math.round(i), 0, p.w - 1), clamp(Math.round(j), 0, p.h - 1));
/** a picture's body: tall = it may hide whoever stands behind */
export const own = (p, f, tall = p.h > 30 ? 1 : 0) => { p.mesh = () => { const m = new Mesh(); f(m, p); return m; }; p.meshTall = tall; return p; };
/** p = a top strip of t rows over a front: a box d deep, h high (as drawn, unless told). The one line round the picture (b = 1) is left out, its colours run on to the edge, so pieces side by side join. more(m, h, d) = what stands on it */
export const boxed = (p, t, d = 14, { b = 1, h: hh = 0, back = 0, tall, z = 0, more = null } = {}) => own(p, m => { const W = p.w, h0 = p.h - b * 2 - t, h = hh || h0, fx = i => clamp(i, b, p.w - b - 1), up = (i, j) => { for (let k = j; k < t; k++) { const c = px(p, i, b + k); if (c) return c; } return px(p, i, b + t); };
  const F = fill(W, h, (i, j) => px(p, fx(i), b + t + Math.floor((j + 0.5) / h * h0))), T = fill(W, d, (i, j) => up(fx(i), Math.floor((j + 0.5) / d * t))), E = x => fill(d, h, (i, j) => px(p, x, b + t + Math.floor((j + 0.5) / h * h0)));
  const e = E(p.w - b - 2), l = E(b + 1); m.box(-W / 2, back, z, W, d, h, (a, c, s) => (s === 't' ? T : s === 's' ? F : s === 'e' ? e : l), { n: 0 }); more?.(m, h + z, d); }, tall);
/** a piece whose whole picture is its front (a cooler, a hearth, a shelf on a wall): d deep, its sides and top in R */
export const faced = (p, d, R, tall = 0, b = 1) => own(p, m => { const w = p.w - b * 2, h = p.h - b * 2, F = part(p, b, b, w, h), M = mat(R, 0.56); m.box(-w / 2, 1, 0, w, d, h, (a, c, s) => (s === 's' ? F : M(a, c, s)), { n: 0 }); }, tall);
/** rows [y, n] of a picture as a front of its own, w wide */
export const rows = (p, y, n, x = 1, w = p.w - 2) => part(p, x, y + 1, w, n);
/** a machine one plays standing: a base, a sloping board of buttons, a head with its screen set back. Each part = [first row, rows] of the picture (without its line) */
export const upright = (p, { face, deck, base, head = null, w = 14, x = 0 }, R, tall = 0) => own(p, m => { const M = mat(R, 0.5), q = ([y, n]) => rows(p, y, n, 1 + x, w), hb = base[1], hf = face[1], B1 = q(base), D = q(deck), F = q(face), X = -w / 2, f = (G) => (a, c, s) => (s === 's' ? G : M(a, c, s));
  m.box(X, 0, 0, w, 13, hb, f(B1), { n: 0 }); m.quad(D, [X, -6, hb + 3.4], [X + w, -6, hb + 3.4], [X + w, 0.6, hb], [X, 0.6, hb]); for (const s of [-1, 1]) { const t = fill(4, 4, () => R[2]), a = [s * w / 2, -6, hb + 3.4], b = [s * w / 2, 0.6, hb], c = [s * w / 2, -6, hb]; m.tri(t, a, b, c, [[0, 0], [3, 3], [0, 3]], { n: [s, 0, 0] }); }
  m.box(X, -6, hb, w, 7, hf + 3, f(fill(w, hf + 3, (i, j) => (j < hf ? F.get(i, j) : R[1]))), { n: 0 }); if (head) { const H = q(head); m.box(X - 0.6, -4.4, hb + hf + 3, w + 1.2, 8.6, head[1], (a, c, s) => (s === 's' ? fill(a, c, (i, j) => H.get(clamp(i, 0, w - 1), j)) : mat(R, 0.72)(a, c, s)), { n: 0 }); } }, tall);
/** a wheel or stone standing on edge, its axle along x (dir 0) or towards us (1): its middle at (x, y, z), r wide, t thick; cap = its side's picture */
export const wheel = (m, x, y, z, r, t, rim, cap, dir = 1, n = 14) => { const w = new Mesh(); w.lathe(rim, 0, 0, [[r, -t / 2], [r, t / 2]], { n, cap }); w.lathe(rim, 0, 0, [[r, -t / 2], [r, t / 2]], { n, cap }); for (const o of w.q) m.q.push({ ...o, c: o.c.map(([a, b, c]) => (dir ? [a + x, c + y, z - b] : [c + x, a + y, z - b])), n: o.n.map(([a, b, c]) => (dir ? [a, c, -b] : [c, a, -b])) }); return m; };
/** a barrel or tub of staves; lid = the ramp of its top */
export const cask = (m, x, y, R, I, { r = 7, h = 16.5, belly = 1, lid = R } = {}) => { const t = fill(44, 18, (i, j) => (j === 3 || j === 13 ? I[4] : j === 4 || j === 14 ? I[2] : step(R, 0.56 + (rand(i >> 2, 1, 3) - 0.5) * 0.18 - (i % 4 === 0 ? 0.2 : 0) + (rand(i, j, 5) - 0.5) * 0.08))), k = belly ? 0.79 : 1; m.lathe(t, x, y, [[r * k, 0], [r * (belly ? 0.96 : 1), h * 0.3], [r, h * 0.52], [r * (belly ? 0.96 : 1), h * 0.73], [r * (belly ? 0.8 : 1), h]], { n: 12, cap: fill(13, 13, (i, j) => { const d = Math.hypot(i - 6, j - 6); return d > 5 ? R[6] : lid === R ? R[i % 4 === 0 ? 2 : 4] : step(lid, 0.5 + ((i + j * 2) % 7 === 0 ? 0.14 : 0)); }) }); return m; };
/** a flat thing with some thickness */
export const slab = (p, d = 3) => { p.thick = d; return p; };
/** plain stuff in a ramp for the parts of a piece */
export const mat = (R, k = 0.62, q = 1) => (w, h, s) => fill(w, h, (i, j) => step(R, clamp(k + (s === 't' ? 0.12 : 0) + (j === 0 ? 0.12 : j === h - 1 ? -0.14 : 0) + (nz(i * 2, j * 2, 9, q) - 0.5) * 0.12, 0.03, 0.97)));
/** woven stuff: soft, a seam along its edges */
export const cloth = (R, k = 0.62) => (w, h, s) => fill(w, h, (i, j) => step(R, clamp(k + (s === 't' ? 0.1 : 0) + (((i + j) & 1) ? 0.02 : -0.02) - (i === 0 || i === w - 1 ? 0.12 : 0) + (j === 0 ? 0.1 : j === h - 1 ? -0.16 : 0), 0.03, 0.97)));
export { Mesh, clamp, col, fill, glow, lump, nz, part, rand, step, thick, LEAF };
/** legs under a piece w wide, d deep, h high */
export const legs = (m, w, d, h, M, r = 2, y0 = 0) => { for (const x of [-w / 2 + 1, w / 2 - 1 - r]) for (const y of [y0 - 1, y0 - d + 1 + r]) m.box(x, y, 0, r, r, h, M, { top: 0 }); return m; };
/** a cylinder: r wide, from z0 to z1, its side in R, its top f(d) or a plain cap */
export const drum = (m, x, y, z0, z1, r, M, capR = null, n = 10, r1 = r) => m.lathe(M(Math.round(r * 6), Math.max(2, Math.round(z1 - z0)), 's'), x, y, [[r, z0], [r1, z1]], { n, cap: capR ? fill(Math.ceil(r1 * 2), Math.ceil(r1 * 2), (i, j) => step(capR, 0.74 - (Math.hypot(i + 0.5 - r1, j + 0.5 - r1) > r1 - 1.2 ? -0.14 : 0))) : null });
/** leaves: a clump of lumps in the colours of L */
export const leaves = (m, list, L, seed = 1) => { for (const [i, [x, y, z, r, rz]] of list.entries()) { const t = fill(24, 24, (a, b) => step(L, clamp(0.56 + (nz(a * 3, b * 3, 7, seed + i) - 0.5) * 0.7 - b / 90, 0.08, 0.95))); lump(m, x, y, z, r, r, rz ?? r, () => t, { seed: seed + i, rough: 0.16, sub: 1, k: LEAF, smooth: 1 }); } return m; };
