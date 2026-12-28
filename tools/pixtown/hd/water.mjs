// HD look: water as hd.ts draws it. The ground picture only holds how the bed shows (light where you can wade, dark where the way ends); the alpha of a texel tells the shader that it is water,
// how far the bank is (px) and whether it runs: 242 - 2 x distance - (running ? 1 : 0). Everything that moves (foam, ripples, light on the bed, streaks) is the shader's.
import { clamp, mix, nz, rand } from '../kit.mjs';
export const FAR = 28, code = (c, d, run) => ((c & 0xffffff) | ((242 - 2 * Math.min(FAR, Math.max(0, Math.round(d))) - (run ? 1 : 0)) << 24)) >>> 0;
/** wade(x, y) = 1 where people walk in, 0 where it is too deep; dist = px to the bank */
export const waterAt = (x, y, dist, R, { bed, wade = 1, run = 0 }) => {
  const e = dist + (nz(x, y, 12, 6) - 0.5) * 4, peb = rand(x >> 1, y >> 1, 9), k = clamp(wade, 0, 1); let c = e < 3 ? mix(R[5], bed, 0.62) : e < 7 ? mix(R[5], bed, 0.44) : e < 13 ? mix(R[5], bed, 0.28) : mix(R[4], bed, 0.2);
  if (peb > 0.965) c = mix(c, R[2], 0.35); else if (peb < 0.03) c = mix(c, R[6], 0.3); const n = nz(x, y, 26, 14), D = n > 0.62 ? mix(R[2], R[3], 0.5) : n < 0.36 ? mix(R[1], R[2], 0.45) : R[2];
  if (k < 1) { const by = [0, 0.5, 0.125, 0.625, 0.75, 0.25, 0.875, 0.375][(x & 3) + (y & 1) * 4], q = e < 3.5 ? 0.75 : k; c = q + (by - 0.5) * 0.3 > 0.72 ? c : q + (by - 0.5) * 0.3 > 0.3 ? mix(c, R[3], 0.6) : D; }
  return code(c, dist, run); };
/** the water that falls from a ledge, in two sheets that bow outward, and the white water at its foot. A, B = the ledge's two ends [x, y], na, nb = outward, zT / zB = from where to where */
export function fallSheet(p, A, B, na, nb, zT, zB) { const h = zT - zB, prof = [[-7, h + 0.35], [0.5, h + 0.2], [3, h - 2], [4.6, h * 0.72], [5.8, h * 0.4], [6.6, h * 0.16], [7, -0.6]], out = [], mid = [(A[0] + B[0]) / 2, zB];
  for (const [k, o] of [[6, 0], [6.4, 1.7]]) for (let i = k > 6.1 ? 1 : 0; i + 1 < prof.length; i++) { const P = (q, n, [d, z]) => [q[0] + n[0] * (d + o), q[1] + n[1] * (d + o), zB + z], a = prof[i], b = prof[i + 1], dz = b[1] - a[1], dd = b[0] - a[0], l = Math.hypot(dz, dd), N = n => [n[0] * -dz / l, n[1] * -dz / l, dd / l], v = t => clamp((h - t[1]) / h, 0, 1) * p.h; out.push({ p, uv: [[0, v(a)], [p.w, v(a)], [p.w, v(b)], [0, v(b)]], c: [P(A, na, a), P(B, nb, a), P(B, nb, b), P(A, na, b)], n: [N(na), N(nb), N(nb), N(na)], k, f: mid }); }
  return out; }
export const churn = (g, A, B, na, nb, z, reach = 20) => ({ p: g, uv: [[0.5, 0], [0.5, 0], [0.5, g.h], [0.5, g.h]], c: [[A, na, 4], [B, nb, 4], [B, nb, reach], [A, na, reach]].map(([q, n, d]) => [q[0] + n[0] * d, q[1] + n[1] * d, z]), n: Array(4).fill([0, 0, 1]), k: 9, f: [(A[0] + B[0]) / 2, z] });
