// 어두운 해구: the deepest place of the game, down the dark cleft by the wreck (seafloor.mjs). The way in comes down a slope under the north wall; from there the trench drops southward in
// four ledges, the path turning back on itself from slope to slope, to the basin at the bottom where the day's find of the deep lies. Basalt spires stand where nobody walks, crystals glow,
// vents smoke. No light reaches it: the game shows only a circle round the player (game/seaLife.ts TRENCH_LIGHT), so the floor takes no moving light here. Nothing living as scenery.
import { blend, clamp, col, land, mix, N, nz, P, Pic, rand, step } from '../land.mjs'; import { Sketch } from '../design.mjs'; import { box } from '../kit.mjs'; import { Rng } from '../../legendplaces/lib.mjs';
const BS = blend(col('dusk'), col('deep'), 0.5), FL = blend(blend(col('dusk'), col('slate'), 0.5), col('frost'), 0.16), LN = blend(FL, col('frost'), 0.3), DK = blend(col('night'), col('coal'), 0.5), INK = mix(DK[0], col('coal')[0], 0.5),
  CY = col('neon'), VI = blend(col('violet'), col('ice'), 0.25), AQ = col('aqua'), VT = blend(col('coal'), col('rust'), 0.35), HOT = col('glow');
const W = 46, H = 50, s = new Sketch(W, H, '#', { open: '.,/:', keep: 'O' });
// the ledges, each a level lower than the one north of it; the walls on both sides and behind; the bottomless dark beyond the basin
s.z.rect(1, 0, 0, W, H); s.z.rect(2, 0, 0, W, 40); s.z.rect(3, 0, 0, W, 29); s.z.rect(4, 0, 0, W, 18); s.z.rect(5, 0, 0, W, 3); s.z.rect(7, 0, 0, W, 2); s.z.rect(7, 0, 0, 2, H); s.z.rect(7, W - 2, 0, 2, H); s.z.rect(0, 2, 47, W - 4, 3);
s.blob('.', 12, 10, 7.4, 3.8, { seed: 2 }).blob('.', 26, 11.6, 10.6, 3.2, { seed: 3 }).blob('.', 35, 12.4, 4.4, 2.6, { seed: 4 }).rect('.', 11, 7, 3, 3);
s.blob('.', 35, 20.6, 5, 2.4, { seed: 5 }).blob('.', 22, 21.8, 13, 3, { seed: 6 }).blob('.', 9.6, 22.6, 5.2, 3, { seed: 7 });
s.blob('.', 9.4, 31.4, 5, 2.4, { seed: 8 }).blob('.', 23, 32.8, 13, 3.1, { seed: 9 }).blob('.', 37, 33.6, 5, 3, { seed: 10 });
s.blob('.', 37, 42.4, 5, 2.2, { seed: 11 }).blob('.', 23, 43, 13.6, 3.2, { seed: 12 }).blob('.', 9.6, 43, 4.6, 2.6, { seed: 13 });
// the path and the slopes it takes
s.trail([[12, 2.6], [12, 5], [12, 7.6]], 20, 0).trail([[12, 7.6], [13, 10], [20, 11.4], [28, 11.6], [34, 12.4], [35, 13.6]], 20, 3).trail([[35, 17.6], [35, 20], [30, 21.4], [20, 21.8], [12, 22.4], [9, 24.6]], 20, 3)
  .trail([[9, 28.6], [9.4, 31], [16, 32.6], [26, 32.8], [34, 33.4], [37, 35.6]], 20, 3).trail([[37, 39.6], [37, 42], [30, 42.8], [20, 43], [12, 43], [10, 43]], 20, 3);
s.ramp(11, 3, 3, 4); s.ramp(34, 14, 3, 4); s.ramp(8, 25, 3, 4); s.ramp(36, 36, 3, 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const L = s.z.at(x, y); if (L >= 5 && s.at(x, y) !== '/') s.set(x, y, 'R'); else if (L === 0) s.set(x, y, 'O'); }
s.set(12, 2, '.');
// what stands on the ledges: crystals, vents, boulders (never on the path or by a slope)
const CRYSTALS = [[6, 9], [18, 8], [24, 9], [31, 9], [16, 13], [39, 20], [27, 19], [17, 24], [5, 21], [5, 31], [19, 30], [30, 30], [41, 32], [27, 35], [33, 44], [26, 41], [15, 45], [6, 42], [8, 45], [12, 41]], VENTS = [[22, 14], [29, 23], [13, 20], [21, 35], [40, 35], [29, 45], [18, 41]], ROCKS = [[9, 12], [28, 13], [38, 11], [24, 23], [33, 22], [14, 33], [32, 34], [22, 45], [40, 43]];
for (const [x, y] of CRYSTALS) s.set(x, y, 'c', '.'); for (const [x, y] of VENTS) s.set(x, y, 'v', '.'); for (const [x, y] of ROCKS) s.set(x, y, 'r', '.');
s.way(12, 2, 'asdal/seafloor', 0, 'down'); s.spawn = { x: 12, y: 3 }; s.spots = { deep: [9, 43] }; s.finish();
if (s.walk.join('').split('1').length - 1 < 260) throw new Error('the trench is too small');
if (process.argv.includes('--plan')) { console.log('     ' + Array.from({ length: W }, (_, i) => i % 10).join('')); s.text().split('\n').forEach((r, y) => console.log(String(y).padStart(3) + '  ' + r)); process.exit(0); }

const pic = (w, h, f, o = INK) => { const p = new Pic(w, h); f(p); return o ? p.outline(o) : p; };
// a basalt spire: a column of flat-sided stone that narrows to a broken top, lighter on its left faces
const spire = (R, w, h, q = 1) => pic(w + 4, h + 3, p => { const r = new Rng(q * 43 + w + h * 3), n = Math.max(1, Math.round(w / 9)); for (let i = 0; i < n; i++) { const cx = 2 + (i + 0.5) / n * w + r.range(-1, 1), hh = h * (i === (q % n) ? 1 : r.range(0.5, 0.86)), half = w / n * 0.62;
  for (let j = 0; j < hh; j++) { const u = j / hh, wd = half * (1 - 0.5 * u * u) + (nz(q * 30 + i * 7, j * 4, 10, 3) - 0.5) * 1.6, y = h + 1 - j; for (let x = Math.round(cx - wd); x <= Math.round(cx + wd); x++) { const t = (x - cx) / wd, band = Math.floor((j + i * 3) / 9) % 2; p.set(x, y, step(R, clamp(0.5 - t * 0.3 + (band ? 0.05 : -0.04) + (j > hh - 3 ? 0.18 : 0) - (j < 3 ? 0.12 : 0), 0.05, 0.95))); } if ((j + i * 3) % 9 === 0 && j > 2) for (let x = Math.round(cx - wd) + 1; x < Math.round(cx + wd); x++) p.set(x, y, R[1]); } } });
// a vent: a knobbly chimney of dark stone, its mouth lit from within
const vent = (w, h, q = 1) => pic(w + 2, h + 2, p => { for (let j = 0; j < h; j++) { const u = j / h, half = w / 2 * (1 - 0.56 * u) + Math.sin(j * 1.3 + q) * 1.2, y = h - j; for (let x = Math.round(w / 2 + 1 - half); x <= Math.round(w / 2 + 1 + half); x++) { const t = (x - (w / 2 + 1)) / half; p.set(x, y, step(VT, clamp(0.46 - t * 0.28 + (rand(x >> 1, j >> 1, q) - 0.5) * 0.22 + (u > 0.8 ? 0.1 : 0), 0.05, 0.9))); } } for (let x = -2; x <= 2; x++) { p.set(Math.round(w / 2 + 1 + x), 1, HOT[Math.abs(x) < 2 ? 4 : 2]); p.set(Math.round(w / 2 + 1 + x), 2, HOT[Math.abs(x) < 2 ? 2 : 1]); } });
const silt = (R, q) => (x, y, d) => { const v = nz(x, y, 34, q), f = nz(x, y, 7, q + 3); return d < 4 ? R[1] : step(R, clamp(0.4 + (v - 0.5) * 0.36 + (f - 0.5) * 0.12, 0.08, 0.8)); };
const stone = (x, y, d) => step(BS, clamp(0.34 + (nz(x, y, 18, 2) - 0.5) * 0.4 + (nz(x, y, 5, 7) - 0.5) * 0.14 - (d < 5 ? 0.12 : 0), 0.04, 0.8));
const wallTex = (u, v) => { const q = nz(u, v * 1.4, 20, 3), col6 = Math.floor(u / 13), t = v % 28; if (t < 2) return BS[t ? 3 : 4]; if (u % 13 === 0) return BS[0]; const c = step(BS, clamp(0.3 + (q - 0.5) * 0.3 + (rand(col6, 3, 5) - 0.5) * 0.16 - t / 160, 0.03, 0.7)); return nz(u, v, 26, 8) > 0.7 ? mix(c, CY[2], 0.3) : c; };
const glowOn = (S, cx, cy, rx, ry, c, k) => { for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) { const d = Math.hypot(x / rx, y / ry); if (d < 1) { const i = (cy + y) * S.W + cx + x; S.ground.d[i] = mix(S.ground.d[i], c, (1 - d) * (1 - d) * k); } } };

land('trench', { sketch: s, title: '어두운 해구', seed: 83, fish: 0, cliff: { R: BS, f: wallTex, move: 0 }, sky: [3, 5, 14], haze: [8, 14, 40, 0.5], json: () => ({ under: true }),
  of: { '.': 'silt', ',': 'silt', c: 'silt', v: 'silt', r: 'silt', '/': 'silt', '#': 'rubble', R: 'rock', O: 'pit' },
  mat: { silt: { level: 2, R: FL, f: silt(FL, 3), rim: 0, face: BS }, path: { level: 2.1, R: LN, f: silt(LN, 5), rim: 0, soft: 7, face: BS }, rubble: { level: 1.9, R: BS, f: (g => (x, y, d) => (nz(x, y, 9, 5) > 0.62 ? BS[1] : g(x, y, d)))(silt(blend(FL, BS, 0.6), 7)), rim: 0, soft: 6, face: BS },
    rock: { level: 2.4, R: BS, f: stone, rim: 0, hard: 1, face: BS }, pit: { level: 1, R: DK, f: (x, y, d) => (d < 6 ? BS[1] : d < 16 ? DK[1] : DK[0]), rim: 0, soft: 5, face: DK } },
  // crystals, vents and boulders stand in a shut cell of their own: auto: false = stood by hand, so they never give way
  put: { c: (S, x, y, a, b) => { const q = 1 + Math.floor(rand(a, b, 3) * 5), R = [CY, VI, AQ][(a + b) % 3], p = P.crystal(R, 15 + (q % 3) * 2, 20 + (q % 4) * 5, q); S.put(p, x + 8 - p.w / 2, y + 14, { shade: 0.4, auto: false }); S.fx.push(['glint', x + 8, y + 2, 12, 0.8]); S.lights.push([x + 8, y + 10, S.zb(x + 8, y + 8) + p.h * 0.5, 44, 0.5, 0]); },
    v: (S, x, y, a, b) => { const q = 1 + Math.floor(rand(a, b, 5) * 4), h = 20 + q * 3, p = vent(15 + (q % 2) * 3, h, q); S.put(p, x + 8 - p.w / 2, y + 14, { shade: 0.5, auto: false }); S.fx.push(['smoke', x + 8, y + 10, h + 2, 0.8]); S.fx.push(['bubble', x + 8, y + 12, h, 0.7]); S.lights.push([x + 8, y + 10, S.zb(x + 8, y + 8) + h, 30, 0.42, 1]); },
    r: (S, x, y, a, b, n, r) => { const p = N.rock(BS, 19 + Math.floor(r.next() * 3) * 2, 15 + Math.floor(r.next() * 2) * 3, 1 + Math.floor(r.next() * 5)); S.put(p, x + 8 - p.w / 2, y + 14, { shade: 0.5, auto: false }); },
    '.': (S, x, y, a, b, n, r) => { const q = r.next(); if (q < 0.045) S.put(N.rock(BS, 7 + Math.floor(q * 300) % 3 * 2, 5, 1 + (a % 5)), x + 3, y + 12, { shade: 0.3 }); else if (q < 0.058) S.put(P.crystal([CY, VI][a % 2], 7, 8, 1 + (b % 4)), x + 3, y + 12, { shade: 0.2 }); } },
  wood: { on: '#', gap: 22, sizes: [1, 0.7, 0.45], hide: 8, kinds: [{ w: 22, h: 56, n: 2, trunk: 0.04, pic: (w, h, q) => spire(BS, w, h, q) }, { w: 15, h: 40, n: 1.5, trunk: 0.04, pic: (w, h, q) => spire(blend(BS, FL, 0.3), w, h, q) }, { w: 16, h: 30, n: 0.6, trunk: 0.04, pic: (w, h, q) => P.crystal([CY, VI, AQ][q % 3], w, h, q) }],
    bush: (r, north) => (r.next() < 0.22 ? P.crystal([CY, VI, AQ][Math.floor(r.next() * 3)], 9, north ? 9 : 13, 1 + Math.floor(r.next() * 4)) : N.rock(BS, 11 + Math.floor(r.next() * 3) * 3, north ? 8 : 11, 1 + Math.floor(r.next() * 5))) },
  after: S => {
    // the glow the crystals and the vents throw on the silt round them; where the day's find lies, a ring of pale light
    for (const [a, b] of CRYSTALS) if (s.at(a, b) === 'c') glowOn(S, S.px(a) + 8, S.py(b) + 12, 30, 19, [CY, VI, AQ][(a + b) % 3][4], 0.5);
    for (const [a, b] of VENTS) if (s.at(a, b) === 'v') glowOn(S, S.px(a) + 8, S.py(b) + 12, 20, 12, HOT[2], 0.42);
    const [fa, fb] = s.spots.deep; glowOn(S, S.px(fa) + 8, S.py(fb) + 9, 26, 16, CY[5], 0.5); S.fx.push(['glint', S.px(fa) + 8, S.py(fb) + 8, undefined, 1.2]); S.lights.push([S.px(fa) + 8, S.py(fb) + 8, S.zb(S.px(fa) + 8, S.py(fb) + 8) + 6, 46, 0.5, 0]);
    // the way up: an opening in the wall behind the slope, the paler water of the sea bed beyond it
    const m = P.caveMouth(BS, 96, 62, 34, null, blend(col('deep'), col('sea'), 0.4)); S.put(m, S.px(12) + 8 - m.w / 2, S.py(2) + 4, { shade: 0, tall: 1, z: 5 * 28 }); S.lights.push([S.px(12) + 8, S.py(2) + 6, 5 * 28 + 18, 64, 0.6, 0]);
  },
}); void box;
