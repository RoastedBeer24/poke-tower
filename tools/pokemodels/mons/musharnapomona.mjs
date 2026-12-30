// 몽얌나 포모나: its dreams burnt out: a sleeper of cooled lava, the crust cracked over what still glows inside, its dream mist turned to smoke and embers.
import { Mod, cells, cl, glow, hash, hex, hsv, lum, nz, petal, ramp, soft } from '../kit.mjs';
export const of = 'musharna', sprite = '518-pomona';
const ASH = '#6f6b6e #8c888a #a8a4a4 #c2bebc #dad6d2', ROCK = '#262327 #37333a #4a4549 #5e5859 #756e6c', LAVA = '#8f1f14 #cf3d18 #f56a1f #ff9a38 #ffcf6e', SMOKE = '#160f1f #251834 #37244b #4b3463 #65497e', PURP = '#3d1f6b #5a2f94 #7a48ba #9c6cd6', FIRE = '#b8281c #e4501f #ff8428 #ffb53c #ffe582';
export default function () { const m = new Mod('musharnapomona', of); const BODY = /^(torso|chest|head|head2|arm_|leg_)/;
  // underneath: molten
  m.each(BODY, (f, x, y, u, v, w, h, n, [r, g, b]) => { const [H] = hsv(r, g, b), L = lum(r, g, b); if (H > 300 || H < 40) return L > 0.2 && m.set(x, y, /^head2$/.test(n) && L < 0.33 ? hex('#3a3236') : soft(ASH, (L - 0.42) / 0.45)); m.set(x, y, glow(soft(LAVA, 0.35 + nz(x, y, 3, 3) * 0.6))); }); m.each(['muzzle', 'muzzle2', 'jaw'], (f, x, y, u, v, w, h, n, [r, g, b]) => m.set(x, y, soft(ASH, (lum(r, g, b) - 0.35) / 0.5)));
  m.each(/^(eye|pupil)/, (f, x, y, u, v, w, h, n, [r, g, b]) => { if (/open/.test(n) || /pupil/.test(n)) return; m.set(x, y, hex('#2a2226')); }); m.each(/pupil|open/, (f, x, y, u, v, w, h, n, [r, g, b]) => { const [H, S] = hsv(r, g, b); if (S > 0.4) m.set(x, y, glow(soft(LAVA, lum(r, g, b) * 1.4))); });
  // over it: crust, broken along the walls of its cells; the face and its hood of ash hold together
  const pale = ([r, g, b]) => { const [H] = hsv(r, g, b); return H > 300 || H < 40; };
  m.coat(BODY, 0.3, (P, f, C, n, u, v, w, h) => { const L = lum(...C), face = pale(C) && !/leg|arm/.test(n), [d, id] = cells(P, /leg|arm/.test(n) ? 5 : 7.5, 4), wide = Math.max(0, nz(P[0] + 30, P[1] + P[2] + 30, 7, 2) * 2.6 - 0.75) * 0.95, W = Math.min(wide, 0.8); if (face) return null;  const rim = !face && d < W + 0.7 ? -0.2 : 0; if (/leg|arm/.test(n) && pale(C)) return soft(ASH, (L - 0.3) / 0.5);
    // the old flower of sleep on its back, burnt in
    if (/^(torso|chest)$/.test(n) && f === 's') { const z = 13 - P[1], a = Math.atan2(P[0], z), r = Math.hypot(P[0], z), R = 5.4 + Math.cos(a * 5) * 1.9; if (r < R + 0.9) return r > R - 0.2 ? null : r < 1.4 ? glow(hex('#ffb84a')) : soft(PURP, 0.8 - r / R * 0.55 + (hash(u, v) - 0.5) * 0.1); }
    if (d < W) return null;
    return face ? soft(ASH, (L - 0.42) / 0.45 + (id - 0.5) * 0.06) : soft(ROCK, (L - 0.2) / 0.34 + rim + (id - 0.5) * 0.2); });
  // smoke for mist: a rope of puffs, thick and thin, embers turning in it
  const S = { cloud: [4, 4, 4], cloud2: [6, 7, 8], cloud3: [4, 5, 6], cloud4: [8, 13, 8], cloud5: [5, 7, 5], cloud6: [8, 12, 8], cloud7: [7, 8, 7], cloud8: [5, 8, 5], cloud9: [6, 8, 6], cloud10: [4, 5, 5] }; let k = 0; for (const [n, r] of Object.entries(S)) { const c = m.b(n).cubes[0], at = c.origin.map((v, i) => v + c.size[i] / 2); m.bare(n); k++; const ember = (x, y, z, q) => { const s = nz(x * 1.1 + 40 + k * 9, y * 0.8 + z * 0.9 + 40, 2.3, k); return s > 0.76 && q < 0.75 ? glow(soft(LAVA, 0.35 + (s - 0.76) * 3)) : undefined; }; m.ball(n, at, r, SMOKE, { k: 0.46, amp: 0.42, light: [0.1, 0.8, -0.4], seed: k, paint: ember }); if (r[0] >= 6) { const a = k * 2.2; m.ball(n, [at[0] + Math.sin(a) * r[0] * 0.42, at[1] + r[1] * 0.2, at[2] + Math.cos(a) * r[2] * 0.42], [4, 4, 4], SMOKE, { k: 0.56, amp: 0.35, seed: k + 20 }); } }
  // small flames where the crust is thinnest
  const flame = (n, parent, at, w, h, rot, s) => { m.bone(n, parent, at, rot); for (const t of [0, 90]) m.sheet(n, [at[0] - w / 2, at[1] - 1, at[2]], [w, h, 0], petal(FIRE, { seed: s, teeth: 1, bend: s % 2 ? 0.15 : -0.15 }), { rot: [0, t + 45, 0], piv: at }); m.sway(n, [7, 0, 7], 1, s * 60); };
  flame('flame1', 'chest', [7.6, 20, -3], 5, 8, [0, 0, -34], 1); flame('flame2', 'chest', [-7.6, 20, -3], 5, 8, [0, 0, 34], 2); flame('flame3', 'chest', [5, 21.6, 6], 4, 7, [22, 0, -14], 3); flame('flame4', 'chest', [-4.4, 21.6, 7], 4, 6, [26, 0, 16], 4); flame('flame5', 'torso', [6.5, 12, 7.6], 4, 6, [60, 0, -20], 5);
  return m; }
