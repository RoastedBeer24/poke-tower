// 독개굴 포모나: a swamp frog whose venom boils: overgrown with moss where water settles on it, the sack under its chin a red-hot kettle.
import { Mod, glow, hash, hex, hsv, lum, mat, nz, ramp, soft } from '../kit.mjs';
export const of = 'toxicroak', sprite = '454-pomona';
const SKIN = '#2c1845 #3d2560 #53357c #6b4796 #845cb0 #a27cc9', MOSS = '#15231a #1f3524 #2c4a30 #3d6340 #547f4c #74a05e', HOT = '#8a1c14 #bb2f17 #e24a1a #fb6d22 #ff9a38 #ffc867', BELLY = '#8d87a0 #b3aec2 #d3d0de #ece9f3';
export default function () { const m = new Mod('toxicroakpomona', of);
  m.each('*', (f, x, y, u, v, w, h, n, [r, g, b]) => { const L = lum(r, g, b), [H, S] = hsv(r, g, b); if (/^(eye|pupil)_|lip|mouth/.test(n) && !(H > 180 && H < 230)) { if (H < 20 && S > 0.4) m.set(x, y, soft(HOT, (L - 0.2) / 0.5)); return; }
    if (H < 20 && S > 0.45) { const c = soft(HOT, (L - 0.2) / 0.62); return m.set(x, y, /stinger/.test(n) && L > 0.42 ? glow(c) : c); }
    if (S < 0.22 && L > 0.45) return m.set(x, y, soft(BELLY, (L - 0.5) / 0.45));
    if (L < 0.25) return m.set(x, y, soft(MOSS, 0.1 + (L - 0.08) * 2.6 + (nz(x, y, 2, 3) - 0.5) * 0.35));
    // moss where water would lie: faces that look at the sky, running down their sides
    const wet = /head_angle|torso3|shoulder|^leg_|arm_.*2|^hand|^foot|neck/.test(n) ? (f === 'u' ? 0.5 : f === 'd' ? 2 : 0.6 + v * 0.13) : 2, q = nz(x + 3, y + 7, 2.6, 5) * 0.75 + hash(x, y, 5) * 0.25; if (q > wet) return m.set(x, y, soft(MOSS, 0.35 + (L - 0.25) * 1.1 + (q - wet) * 0.9));
    m.set(x, y, soft(SKIN, (L - 0.2) / 0.5)); });
  for (const [b, at, w, h, r, s] of [['head_angle', [2.5, 38.3, 3], 5, 4, [0, 0, -8], 1], ['head_angle', [-2.5, 38.3, 1.5], 4, 3, [0, 0, 10], 2], ['torso3', [2.2, 28.6, 4.5], 4, 3, [20, 0, -10], 3], ['shoulder_left', [6, 26.2, 3.5], 5, 4, [0, 0, -14], 4], ['shoulder_right', [-6.5, 26.2, 3.5], 4, 3, [0, 0, 16], 5]]) m.tuft(b, at, w, h, MOSS, { rot: r, seed: s });
  // the crest: swept forward, then up, in three steps
  const skin = mat(SKIN, { k: 0.6, grain: 0.08 }); m.bare('horn2'); m.cube('horn2', [-1, 40.2, -4], [2, 4, 3], skin, { inf: 0.12 }); m.bone('horn3', 'horn2', [0, 43.4, -2.6], [-30, 0, 0]); m.cube('horn3', [-1, 42.6, -4], [2, 4, 3], (f, u, v, w, h) => (f === 'u' || v < 1 + (hash(u, 1) > 0.5 ? 1 : 0) ? ramp(MOSS, 0.55 - v * 0.1) : skin(f, u, v, w, h)), { inf: -0.12 }); m.bone('horn4', 'horn3', [0, 46.4, -2.6], [-14, 0, 0]); m.cube('horn4', [-0.5, 46, -3.8], [1, 3, 2], mat(MOSS, { k: 0.6 })); m.cube('horn4', [-0.5, 48.6, -3.2], [1, 2, 1], mat(MOSS, { k: 0.75 }), { inf: -0.1 });
  // the kettle: glows through where the skin is stretched thinnest, hung from a ring of its own hide
  m.bare('throat_sack'); m.ball('throat_sack', [0, 27.6, -7.4], [11, 11, 11], HOT, { light: [0.35, 0.8, -0.4], paint: (x, y, z, q) => { const c = ramp('#7a1812 #a42a16 #cc3f18 #ec5a1c #fb7826 #ff9a3c #ffc067', 0.36 + q * 0.56); return q > 0.1 ? glow(c) : c; } });
  // pores on the shoulders and along the back, where the pressure goes
  const vent = (f, u, v, w, h) => (f === 'u' ? glow(hex('#ff8a30')) : ramp(SKIN, 0.5 - v * 0.14)); for (const s of [-1, 1]) for (const [x, y, z, r] of [[2.4, 28.2, 6, 34], [2.6, 25, 8, 62]]) m.cube('torso3', [s * x - 1, y, z - 1], [2, 2, 2], vent, { rot: [r, 0, s * -10] });
  return m; }
