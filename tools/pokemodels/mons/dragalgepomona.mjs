// 드래캄 포모나: driftwood that burns without being used up: its poison washed out by clear water, heat took its place.
import { Mod, cl, glow, hash, hex, hsv, lum, nz, petal, ramp, soft } from '../kit.mjs';
export const of = 'dragalge', sprite = '691-pomona';
const WOOD = '#1d1012 #321a1a #4d2a27 #6b3d36 #8b5647 #a8705a', EMBER = '#3a1416 #6d1a1c #b02c1e #ec5a20 #ff9630 #ffd061', CORE = '#5c1418 #a3281c #e2521e #ff8c2c #ffbe48 #ffe596', CREST = '#6b1526 #9c2030 #cc3340 #ea5448 #ff8a4c', FIRE = '#b02a20 #e4501f #ff8428 #ffb53c #ffe07a';
export default function () { const m = new Mod('dragalgepomona', of);
  m.each('*', (f, x, y, u, v, w, h, n, [r, g, b]) => { const L = lum(r, g, b), [H, S] = hsv(r, g, b);
    if (/^(eyes|opened|closed|left_|right_)/.test(n) && /open|eye/.test(n) && !/ear|fin|flip|att/.test(n)) return m.set(x, y, H < 20 && S > 0.5 && r > 90 ? glow(hex(r > 150 ? '#ffe04a' : '#ffa62a')) : soft(WOOD, L * 0.6));
    if (H > 80 && H < 170) return m.set(x, y, glow(soft(FIRE, (L - 0.28) / 0.3)));
    if (H > 300) { const c = soft(CREST, (L - 0.3) / 0.28); return m.set(x, y, L > 0.5 ? glow(soft(CREST, 0.8 + (L - 0.5))) : c); }
    if (H > 240 && H <= 300) { // where its poison was, the fire shows between bars of char
      const q = (L - 0.3) / 0.34, rim = Math.min(u, w - 1 - u) === 0 && w > 2, bar = nz(x, y, 3.2, 8) + (rim ? 0.22 : 0) > 0.63; if (bar) return m.set(x, y, soft(WOOD, 0.3 + q * 0.4)); const c = soft(CORE, 0.14 + q * 0.62); return m.set(x, y, q > 0.3 ? glow(c) : c); }
    if (/fin_flip|_fin$|^tail2?$/.test(n)) { const q = cl((L - 0.16) / 0.24), c = soft(EMBER, q * 0.95 + (hash(x, y) - 0.5) * 0.12); return m.set(x, y, q > 0.5 ? glow(c) : c); }
    m.set(x, y, soft(WOOD, (L - 0.1) / 0.3)); });
  // the crest burns: tongues between and behind its leaves, each on a bone of its own
  const tongue = (name, parent, at, w, h, rot, o, sway) => { m.bone(name, parent, at, rot); m.sheet(name, [at[0] - w / 2, at[1] - 0.5, at[2]], [w, h, 0], petal(FIRE, o)); m.sway(name, sway, 0.5, o.seed * 70); };
  tongue('flame_mid', 'hair', [0, 31.6, -3], 8, 15, [-48, 0, 0], { seed: 1, teeth: 1 }, [7, 0, 4]); for (const s of [-1, 1]) { const k = s > 0 ? 'l' : 'r'; tongue('flame_up_' + k, 'hair', [s * 1.2, 31.6, -4.5], 6, 13, [-24, s * 16, s * -26], { seed: 2, bend: s * 0.25, teeth: 1 }, [6, 0, 6]); tongue('flame_low_' + k, 'hair', [s * 1.4, 31.4, -2], 8, 16, [-62, s * 10, s * -42], { seed: 3, bend: s * -0.2, teeth: 1 }, [6, 0, 5]); }
  // the leaves of its limbs and tail end in flame, two sheets crossed so that it has a body from every side
  for (const [n, w, h, y] of [['left_fin_flip', 10, 15, 3], ['right_fin_flip', 10, 15, 3], ['tail2', 11, 14, 2]]) { const c = m.b(n).cubes[0], top = c.origin[1] + c.size[1], mz = c.origin[2] + c.size[2] / 2, x = c.origin[0], P = petal(FIRE, { seed: w + h, teeth: 1 }); m.sheet(n, [x + 0.12, top - y - 3, mz - w / 2], [0, h, w], P, { rot: c.rotation, piv: c.pivot }); m.sheet(n, [x - (w - 2) / 2, top - y - 3, mz], [w - 2, h, 0], P, { rot: c.rotation, piv: c.pivot }); }
  return m; }
