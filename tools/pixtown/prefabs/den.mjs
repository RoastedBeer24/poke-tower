// 레이드 존 (client/src/game/raid/dens.ts): a ring of standing stones round a low round floor, one drawing for each kind of country. The town stands it as a prefab (Town.tsx `Spot.prefab`) and, while a raid is open, a pillar of light on
// its floor with the shape of whoever waits in it (ui/scene/denLight.ts). Lot 5 x 4 cells (80 x 64 px); the way in is from the south, so the front is open.
//   node tools/pixtown/prefabs/den.mjs [theme ...]     (look at them: node tools/pixtown/hd/show.mjs, or in the game)
import { clamp, col, mix, nz, rand, step } from '../kit.mjs';
import { add, card, fill, kinds, pic, quad } from '../solids.mjs';
import { prefab, saveMarks } from '../prefab.mjs'; import { lump, Mesh } from '../hd/mesh.mjs'; import { thing } from '../shore.mjs';
const blend = (R, Q, k) => R.map((c, i) => mix(c, Q[i], k)), S = col('stone');
/** stone, what lies on its head, the runes' light (null = none), how rough, how flat-cut */
export const THEMES = {
  wood: { R: S, cap: col('moss'), glow: col('sky') }, shore: { R: blend(S, col('sand'), 0.55), cap: blend(col('sand'), S, 0.2), glow: col('aqua') }, rock: { R: blend(S, col('earth'), 0.3), cap: blend(S, col('earth'), 0.5), glow: col('gold') },
  sand: { R: blend(col('sand'), col('terra'), 0.35), cap: col('sand'), glow: col('gold') }, lava: { R: blend(S, col('coal'), 0.6), cap: col('coal'), glow: col('red') }, marsh: { R: blend(S, col('swamp'), 0.4), cap: col('moss'), glow: col('jade') }, snow: { R: blend(S, col('sky'), 0.3), cap: col('snow'), glow: col('sky') },
  sea: { R: blend(S, col('aqua'), 0.35), cap: blend(col('terra'), col('coal'), 0.1), glow: col('aqua') }, steel: { R: blend(col('iron'), S, 0.35), cap: col('coal'), glow: col('sun'), cut: 1 }, sky: { R: blend(S, col('snow'), 0.45), cap: col('gold'), glow: col('sky'), cut: 1 }, crystal: { R: blend(S, col('sky'), 0.2), cap: blend(col('sky'), col('snow'), 0.4), glow: col('jade') },
};
/** One standing stone, h px high: seven sides (four where it is cut), leaning a little, a cap of what lies on it, a rune in front. */
const stone = (T, h, seed) => thing(() => {
  const m = new Mesh(), n = T.cut ? 4 : 7, r0 = T.cut ? 6.4 : 6.2, turn = T.cut ? Math.PI / 4 : 0, W = 6, t = fill(n * W, 40, (i, j) => { const k = Math.floor(i / W), a = i % W, face = T.cut ? k === 0 : k === 0 || k === n - 1; const u = T.cut ? a - 2.5 : (k === 0 ? a : a - W);
    if (T.glow && face && j > 13 && j < 31) { const v = j - 22, d = Math.abs(u) + Math.abs(v) * 0.45; if ((d > 1.6 && d < 2.7) || (Math.abs(u) < 0.6 && Math.abs(v) < 1.2)) return T.glow[6]; }
    const v = nz(i * 2, j * 2, 13, seed); return j < 5 + nz(i * 5, 3, 9, seed) * (T.cut ? 1 : 9) ? step(T.cap, 0.56 + (rand(i, j, 3) - 0.5) * 0.3) : step(T.R, clamp(0.58 + (v - 0.5) * (T.cut ? 0.25 : 0.5) - (Math.abs(nz(i, j, 16, 7) - 0.5) < 0.02 ? 0.2 : 0), 0.05, 0.95)); });
  const G = [[r0 + 0.8, -1], [r0, h * 0.35], [r0 * 0.84, h * 0.74], [r0 * (T.cut ? 0.7 : 0.5), h * 0.95]], wob = (i, j) => (T.cut ? 1 : 1 + (rand(i % n, j, seed) - 0.5) * 0.24), lx = T.cut ? 0 : (rand(seed, 5, 2) - 0.5) * 0.14;
  const P = (i, j) => { const a = (i / n) * 6.2832 + turn, [r, z] = G[j]; return [Math.sin(a) * r * wob(i, j) + z * lx, Math.cos(a) * r * 0.74 * wob(i, j), z]; };
  for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) m.quad(t, P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j), { r: [i * W, 26 - j * 13, W, 13] });
  for (let i = 0; i < n; i++) m.tri(t, [h * lx, 0, h + (T.cut ? 2.4 : 0.6)], P(i + 1, 3), P(i, 3), [[W * 3, 3], [W * 3 + 3, 1], [W * 2 + 2, 1]]);
  if (!T.cut) for (const [x, y, s] of [[-7, 2, 2.6], [6, 3, 2.2]]) lump(m, x, y, 0.4, s, s * 0.8, s * 0.8, () => fill(6, 6, (i, j) => T.cap[((i + j) % 3) + 3]), { seed: s + seed, rough: 0.2, sub: 1, cut: -1 }); return m;
}, { tall: 1 });
/** Laid on the ground in pieces a tile big (one big flat quad sinks into the ground's smaller ones). */
const lay = (p, x, y, z) => { const id = add(p); for (let b = 0; b < p.h; b += 16) for (let a = 0; a < p.w; a += 16) quad(id, [x + a, y - p.h + b, z], [x + a + 16, y - p.h + b, z], [x + a + 16, y - p.h + b + 16, z], [x + a, y - p.h + b + 16, z], 1.04, [a, b, 16, 16]); };
const ring = [[40, -55, 25], [21, -50, 21], [59, -50, 21], [8, -36, 18], [72, -36, 18], [9, -17, 13], [71, -17, 13]], RX = 35, RY = 27;   // (the disc's half axes: ground px)
const den = T => S0 => {
  lay(pic(80, 64, p => { for (let j = 0; j < 64; j++) for (let i = 0; i < 80; i++) { const x = i - 39.5, y = (j - 33.5) * (RX / RY), d = Math.hypot(x, y), a = Math.atan2(y, x), e = RX + (T.cut ? 0 : (nz(i * 2, j * 2, 9, 4) - 0.5) * 5); if (d > e) continue;
    const band = d > 27 ? 3 : d > 14 ? 2 : 1, n = [0, 6, 12, 18][band], k = ((a / 6.2832 + 1) * n) % 1, seam = Math.min(k, 1 - k) * (6.2832 * d) / n < 0.8 || Math.abs(d - 27) < 0.8 || Math.abs(d - 14) < 0.7, c = Math.floor((a / 6.2832 + 1) * n) + band * 31;
    p.d[j * 80 + i] = Math.abs(d - 20.5) < 1.1 && k > 0.16 && k < 0.84 ? T.glow[5] : d > e - 1.6 ? T.R[2] : seam ? T.R[1] : step(T.R, 0.6 + (rand(c, 7, 3) - 0.5) * 0.24 + (rand(i, j, 5) - 0.5) * 0.08); } }), 0, 0, 0.5);
  ring.forEach(([x, y, h], i) => { const q = stone(T, h, i + 3)(); card(q, Math.round(x - q.w / 2), y, 0.5, 1); S0.shade(x + 4, y - 1, 8, 3.4, 0.8); });
  S0.lights.push([40, -28, 9, 30, 0.2, 0]);
};
void kinds;
if (process.argv[1]?.endsWith('den.mjs')) { const only = process.argv.slice(2), marks = {}; for (const [id, T] of Object.entries(THEMES)) if (!only.length || only.includes(id)) marks[`den_${id}`] = prefab(`den_${id}`, [5, 4], den(T), { over: 30, hd: 1, side: 10 }); saveMarks(marks); console.log(Object.keys(marks).join(' ')); }
