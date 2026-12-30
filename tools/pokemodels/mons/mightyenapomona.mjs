// 그라에나 포모나: a wolf of the polar light: ice grows out of its mane where the cold gathers, old signs glow on its coat.
import { Mod, glow, hash, hex, hsv, lum, mat, nz, ramp, soft } from '../kit.mjs';
export const of = 'mightyena', sprite = '262-pomona';
const FUR = '#7c97b3 #9db6cc #c2d4e2 #dfeaf2 #f5fafd', MANE = '#1d2a40 #2c3e58 #41597a #5b789a #7f9cba', ICE = '#5a86c8 #7fb4de #a6dcee #cdf2f8 #effdff #ffffff', RUNE = ['#8d3fe0', '#b06af6', '#d3a0ff'];
export default function () { const m = new Mod('mightyenapomona', of);
  m.each('*', (f, x, y, u, v, w, h, n, [r, g, b]) => { const L = lum(r, g, b), [H, S] = hsv(r, g, b); if (/^eye_/.test(n)) return m.set(x, y, S > 0.5 && L > 0.2 ? glow(hex(H > 25 ? '#ff9ef2' : '#e324c4')) : S < 0.2 && L < 0.25 ? hex('#2a0f33') : [r, g, b]);
    if (S > 0.5) return m.set(x, y, hex('#b9436b')); if (/toe|paw/.test(n)) return m.set(x, y, /toe/.test(n) ? soft(ICE, 0.45 + L * 0.6) : soft(FUR, 0.3 + L * 0.9));
    if (/^(head|jaw|eyelid)/.test(n)) return m.set(x, y, soft(FUR, 0.25 + (L - 0.15) * 1.5));
    if (L > 0.34) return m.set(x, y, soft(FUR, (L - 0.36) / 0.32)); let q = (L - 0.12) / 0.2; if (f === 'u' && /waist|chest|hip|tail|neck2/.test(n)) q += (nz(x, y, 3, 2) - 0.42) * 0.9; m.set(x, y, soft(MANE, q * 0.75 + 0.05)); });
  // signs on flanks and shoulders, one stroke wide
  const sign = (n, faces, P, ox, oy) => m.each([n], (f, x, y, u, v, w) => { if (!faces.includes(f)) return; const i = f === 'w' ? w - 1 - u : u; if ((P[v - oy] ?? '')[i - ox] === '#') m.set(x, y, glow(hex(RUNE[v - oy < 1 ? 2 : hash(x, y) > 0.7 ? 0 : 1]))); });
  for (const s of ['left', 'right']) { sign('arm_' + s, 'ew', ['.##.', '#..#', '#...', '.##.', '...#', '##.#'], 0, 1); sign('leg_' + s, 'ew', ['..#....', '.#.#...', '#...#.#', '.#.#..#', '..#..#.', '....#..'], 0, 1); } sign('head', 'n', ['...#...', '..###..', '...#...'], 0, 0); sign('chest', 'n', ['....#....', '...#.#...', '..#...#..', '...#.#...', '....#....'], 0, 3);
  // a longer, narrower muzzle
  const face = mat(FUR, { k: 0.72, grain: 0.06, fall: 0.2 }); const H = m.b('head').cubes[1]; m.b('head').cubes.splice(1, 1); void H; const nose = hex('#8e2f55'); m.cube('head', [-2, 22.2, -17.4], [4, 3, 4], face, { rot: [-3, 0, 0], piv: [0, 22.5, -14] }); m.cube('head', [-1.5, 22.2, -20], [3, 2, 3], (f, u, v, w, h) => ((f === 'n' && v === 0) || (f === 'u' && v === h - 1) ? nose : face(f, u, v, w, h)), { rot: [-3, 0, 0], piv: [0, 22.5, -14] }); m.bare('jaw', [0, 1, 2, 3]); m.cube('jaw', [-1.5, 21, -19], [3, 1, 5], mat(FUR, { k: 0.45, grain: 0.06 }), { rot: [4, 0, 0], piv: [0, 21.5, -14] });
  for (const s of [-1, 1]) { m.cube('head', [s * 1.1 - 0.5, 20.2, -19.4], [1, 3, 1], mat(ICE, { k: 0.8, fall: 0.5 }), { inf: -0.15, rot: [-3, 0, 0], piv: [0, 22.5, -14] }); m.cube('head', [s * 3 - 1.5, 21, -13.6], [3, 4, 5], mat(FUR, { k: 0.6, grain: 0.08 }), { rot: [0, s * -10, s * 12] }); }
  // ears: tall, cupped forward
  for (const [n, s] of [['ear_left', 1], ['ear_right', -1]]) { m.bare(n); const p = m.b(n).pivot, ear = (tip) => (f, u, v, w, h) => (f === 'n' && u > 0 && u < w - 1 && (tip ? v > 0 : v < h) ? ramp('#5b2f94 #7a45bd #9c64dc', tip ? 0.8 : 0.7 - v / h * 0.6) : f === 's' || (f === 'u' && !tip) ? ramp(MANE, 0.55 - v / h * 0.2) : ramp(FUR, 0.72)); const k = { rot: [-10, s * -22, s * 16], piv: p }; m.cube(n, [p[0] - 2 + s, p[1] - 0.5, p[2] - 0.5], [4, 4, 1], ear(0), k); m.cube(n, [p[0] - 1.5 + s, p[1] + 3.5, p[2] - 0.5], [3, 3, 1], ear(1), k); m.cube(n, [p[0] - 0.5 + s, p[1] + 6.5, p[2] - 0.5], [1, 2, 1], mat(FUR, { k: 0.75 }), { ...k, inf: -0.05 }); }
  // ice: a crown behind the neck, a ridge that grows smaller toward the hip, one more on the tail
  const ice = (b, at, L, w, r, s) => m.crystal(b, at, L, w, r, ICE, { seed: s, lit: 0 });
  ice('neck2', [0, 26.4, -7], 10, 3, [-8, 0, 4], 1); ice('neck2', [2.8, 25.6, -6.5], 7, 2, [-2, 0, 30], 2); ice('neck2', [-2.8, 25.6, -7], 8, 2, [-4, 0, -26], 3); ice('neck2', [1.4, 26, -9.6], 5, 2, [-20, 0, 14], 4);
  ice('chest', [-1.4, 21.2, -3.4], 11, 3, [12, 0, -12], 5); ice('chest', [2.6, 20.8, -2], 8, 3, [18, 0, 24], 6); ice('chest', [-4, 20.6, -1.5], 6, 2, [20, 0, -34], 7);
  ice('waist', [1.4, 20.2, 2], 9, 3, [22, 0, 10], 8); ice('waist', [-2.4, 20, 3.4], 6, 2, [26, 0, -24], 9); ice('hip', [0.8, 19, 8], 5, 2, [24, 0, 10], 10);
  ice('tail3', [2, 19.4, 23.5], 8, 3, [30, 0, 26], 11); ice('tail3', [-1.4, 19.8, 25.5], 10, 3, [46, 0, -16], 12); ice('tail3', [0.6, 18.4, 28], 7, 2, [76, 0, 6], 13);
  return m; }
