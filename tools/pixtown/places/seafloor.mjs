// 해저, laid out for the low camera (2026-12: steps of one tile): the sea bed between 물빛 해변 and 외딴 섬. It lies in shelves that step down southward: the shallows (the bay under the beach's jetty, a coral garden), the middle shelf (a kelp
// forest in the west, open sand, the field of currents in the east), the low shelf (the bay under the island, the basin the wreck lies in) and, down a slope into the dark, the trench.
// Kelp, sea grass, coral and sponges are the reef itself; nothing living is put here as scenery (owner's call: the Pokemon that visit are the life), and the light plays over the whole
// floor (land.mjs `under`). The currents (FLOW: a step into one carries you on until still water) are the rule game/seaLife.ts `ride` plays; this script checks them the same way.
import { blend, clamp, col, land, MAT, mix, N, nz, P, Pic, rand, step } from '../land.mjs'; import { Sketch } from '../design.mjs'; import { grassCell } from '../cells.mjs';
import { box, line, lumps } from '../kit.mjs'; import { Rng } from '../../legendplaces/lib.mjs'; import { block, card, face, fill, quad } from '../solids.mjs'; import * as C from '../cave.mjs';
const SD = blend(blend(col('sand'), col('sea'), 0.42), col('sky'), 0.16), SH = blend(col('sand'), col('sky'), 0.3), LO = blend(SD, col('navy'), 0.3), PA = blend(SH, col('bone'), 0.3), RK = blend(blend(col('stone'), col('sand'), 0.25), col('sea'), 0.4), WL = blend(col('slate'), col('navy'), 0.5), DK = blend(col('navy'), col('night'), 0.6),
  HH = 26, SWEPT = blend(col('bone'), col('sky'), 0.4), KE = blend(col('olive'), col('pinegr'), 0.45), K2 = blend(col('jade'), col('teal'), 0.5), AL = blend(col('jade'), col('sea'), 0.4), WD = blend(blend(col('timber'), col('wood'), 0.3), col('sea'), 0.24), INK = mix(DK[0], col('coal')[0], 0.5);
const CORAL = ['rose', 'orange', 'violet', 'pink', 'sun', 'lilac'].map(n => blend(col(n), col('sky'), 0.16));
const W = 64, H = 62, s = new Sketch(W, H, '#', { open: '.,"/:=', keep: 'O' }); s.tile = true;
// ---- how deep it lies: the shallows (4), the middle shelf (3), the low shelf (2), the deep beyond the south edge (1); the reef wall behind them (6)
s.z.rect(1, 0, 0, W, H).rect(2, 0, 0, W, 53).rect(3, 0, 0, W, 34).rect(4, 0, 0, 38, 19).rect(6, 0, 0, W, 5);
// ---- the bay under the beach and the coral garden; the kelp forest, the open sand, the sand under the currents; the bay under the island and the wreck's basin
s.room('.', 3, 6, 14, 12, 2).room('.', 20, 7, 16, 11, 2).rect('.', 16, 12, 5, 4); s.room('.', 4, 23, 17, 10, 2).room('.', 24, 23, 14, 10, 2).rect('.', 20, 26, 5, 4).room('.', 42, 23, 18, 10, 1).rect('.', 37, 26, 6, 4);
s.room('.', 19, 38, 20, 14, 2).room('.', 41, 38, 20, 14, 2).rect('.', 37, 43, 6, 5);
// ---- the field of currents (the rows of FLOW from its corner; '.' still water, the letters = where it carries you)
const FX = 41, FY = 6, FLOW = `
##...............##
#.<<<^^^<<<<vvvvv.#
..<<<..^<<<<vvvvv..
..<<<..^<<<..vvvv..
..^^^..^^vv..vvvv..
..^^^^^^^vv..vvvv..
..^..^^^^vvv<<<<<..
..^..^^^^vvv<<<<<..
..^^^^^^^vvv<<<<<..
..^^^^^^^vvv<<<<<..
..^^^<<<<<<...>>>..
..vvv...<<<...>>>..
..vvv...<<<<>>>>>..
..vvv<<<<<<>>>>>>..
..vvv<<<<<<>>>>>>..
..vvv<<<<<<>>>>>>..
#.................#
##...............##`.trim().split('\n');
FLOW.forEach((r, j) => [...r].forEach((c, i) => s.set(FX + i, FY + j, c === '#' ? '#' : '.')));
const flowAt = (x, y) => { const c = FLOW[y - FY]?.[x - FX]; return c && '<>^v'.includes(c) ? c : '.'; }, flow = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => flowAt(x, y)).join(''));
// ---- lanes of smooth sand, and the slopes from shelf to shelf
s.road([[9, 9], [9, 13], [31, 13], [31, 18]]).road([[13, 13], [13, 18]]).road([[13, 23], [13, 27], [57, 27], [57, 33]]).road([[31, 23], [31, 27]]).road([[28, 27], [28, 33]]).road([[28, 38], [28, 45], [57, 45]]).road([[57, 38], [57, 52]]).road([[47, 43], [47, 45]]);
s.ramp(13, 19, 2).ramp(31, 19, 2).ramp(28, 34, 2).ramp(57, 34, 2).ramp(57, 53, 2);
s.rect(':', 56, 57, 4, 3);
// ---- kelp stands in the forest (lanes between them), sea grass in beds, coral heads and boulders in groups: [x, y, how many, along x or y]
s.rect('#', 7, 25, 3, 2).rect('#', 16, 24, 3, 2).rect('#', 7, 29, 3, 2).rect('#', 16, 30, 3, 1);
s.room('"', 4, 13, 5, 4, 1, '.').room('"', 21, 15, 6, 2, 0, '.').room('"', 25, 30, 3, 3, 0, '.').room('"', 33, 30, 4, 3, 1, '.').room('"', 44, 30, 7, 3, 1, '.').room('"', 21, 41, 5, 4, 1, '.').room('"', 31, 48, 6, 3, 1, '.').room('"', 43, 48, 8, 3, 1, '.').room('"', 10, 23, 3, 2, 0, '.');
const CORAL_RUNS = [[5, 6, 3, 'x'], [12, 6, 3, 'x'], [22, 7, 3, 'x'], [30, 7, 4, 'x'], [35, 9, 3, 'y'], [26, 10, 3, 'x'], [35, 14, 2, 'y'], [24, 17, 4, 'x'], [26, 23, 4, 'x'], [35, 23, 2, 'x'], [22, 38, 3, 'x'], [33, 38, 4, 'x'], [19, 46, 4, 'y'], [60, 41, 4, 'y'], [51, 49, 3, 'x'], [22, 50, 4, 'x']], ROCK_RUNS = [[3, 9, 2, 'y'], [16, 17, 1, 'x'], [4, 26, 2, 'y'], [47, 23, 2, 'x'], [58, 24, 1, 'x'], [42, 31, 2, 'y'], [37, 50, 1, 'x'], [42, 51, 2, 'x'], [59, 50, 1, 'x']];
for (const [L, c] of [[CORAL_RUNS, 'c'], [ROCK_RUNS, 'r']]) for (const [x, y, n, k] of L) for (let i = 0; i < n; i++) s.set(x + (k === 'x' ? i : 0), y + (k === 'y' ? i : 0), c, '.');
for (let x = 2; x < 38; x++) if (s.at(x, 6) !== '.' && s.at(x, 6) !== 'c' && rand(x, 5, 3) < 0.4) s.set(x, 5, 'c');
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const L = s.z.at(x, y); if (L === 6) s.set(x, y, 'R'); else if (L === 1 && s.at(x, y) !== ':' && s.at(x, y) !== '/') s.set(x, y, 'O'); }
// the wreck: its hull lies east and west on the basin's floor; the breach in its side is the way in; kelp behind it: nobody walks hidden by the hull
const HULL = [43, 40, 9, 3], BREACH = [47, 42]; s.rect('#', HULL[0] - 2, 38, HULL[2] + 5, 2).rect('.', HULL[0] - 1, HULL[1], HULL[2] + 3, HULL[3] + 1, '#"cr').rect('#', HULL[0] - 2, HULL[1], 2, HULL[3]).set(HULL[0] - 1, HULL[1] + 2, 'c').block(...HULL).block(HULL[0] + HULL[2], HULL[1], 2, 3); s.solid.delete(BREACH.join()); s.free.add(BREACH.join()); s.hand.add(BREACH.join());
const UP = { upBeach: [9, 9], upIsland: [28, 41] }, FIND = { reef: [46, 9], eddy: [53, 9] };
for (const [x, y] of Object.values(UP)) s.rect('.', x - 1, y - 1, 4, 4, '"cr#');
s.way(57, 59, 'asdal/trench', 0, 'up').way(BREACH[0], BREACH[1], 'asdal/sunkship', 0, 'down').way(58, 59, 'asdal/trench', 0, 'up'); s.spawn = { x: UP.upBeach[0], y: UP.upBeach[1] + 1 };
s.spots = { ...UP, ...FIND }; s.finish();
// ---- the currents, checked as the game plays them: every ride ends in still water, both finds can be reached and left, nothing is cut off
{ const free = (x, y) => s.walk[y]?.[x] === '1', D = { '<': [-1, 0], '>': [1, 0], '^': [0, -1], v: [0, 1] };
  const ride = (x, y) => { for (let n = 0; n < 200; n++) { const d = D[flowAt(x, y)]; if (!d || !free(x + d[0], y + d[1])) break; x += d[0]; y += d[1]; } return [x, y]; };
  const next = ([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => [x + i, y + j]).filter(p => free(...p)).map(p => ride(...p));
  const reach = from => { const seen = new Set([from.join()]), q = [from]; while (q.length) for (const n of next(q.pop())) if (!seen.has(n.join())) { seen.add(n.join()); q.push(n); } return seen; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (flowAt(x, y) !== '.' && !free(x, y)) throw new Error(`a current over shut ground at ${x},${y}`);
  const all = reach(UP.upBeach); for (const p of all) { const [x, y] = p.split(',').map(Number); if (flowAt(x, y) !== '.') throw new Error(`a ride ends in a current at ${p}`); }
  for (const [n, p] of Object.entries({ ...FIND, ...UP })) { if (!all.has(p.join())) throw new Error(`${n} can't be reached`); if (!reach(p).has(UP.upBeach.join())) throw new Error(`no way back from ${n}`); }
  for (const [x, y] of Object.values(UP)) if (!free(x, y) || !free(x, y + 1) || flowAt(x, y + 1) !== '.') throw new Error('no room under a light');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (free(x, y) && flowAt(x, y) === '.' && !all.has(`${x},${y}`)) throw new Error(`${x},${y} is cut off by the currents`); }
if (process.argv.includes('--plan')) { console.log('     ' + Array.from({ length: W }, (_, i) => i % 10).join('')); s.text().split('\n').forEach((r, y) => console.log(String(y).padStart(3) + '  ' + [...r].map((c, x) => (flowAt(x, y) !== '.' ? flowAt(x, y) : c)).join(''))); process.exit(0); }

// ---------------- what grows: kelp (it sways), coral heads, sponges
const HD = !!process.env.HD, pic = (w, h, f, o = INK) => { const p = new Pic(w, h); f(p); return o && !HD ? p.outline(o) : p; };   // the HD look has its own light: no drawn outlines there
const kelp = (R, w, h, seed = 1) => { const p = new Pic(w + 12, h + 4), r = new Rng(seed * 61 + w * 7 + h), n = Math.max(2, Math.round(w / 4.4)), mid = i => 1 - Math.abs((n > 1 ? i / (n - 1) : 0.5) - 0.5) * 2;
  for (const i of [...Array(n).keys()].sort((a, b) => mid(a) - mid(b))) {   // the outer ribbons first, the middle ones over them
    const m = mid(i), tall = Math.round(h * (0.52 + 0.48 * m) * r.range(0.86, 1)), bx = 6 + (n > 1 ? i / (n - 1) : 0.5) * (w - 1), ph = r.range(0, 6.28), amp = r.range(1.5, 2.9), sh = i % 3;
    for (let k = 0; k <= tall; k++) { const u = k / tall, wd = u > 0.94 ? 1 : u > 0.82 || u < 0.07 ? 2 : m > 0.45 ? 4 : 3, cx = bx + Math.sin(u * 5.2 + ph) * amp * (0.2 + u), y = h + 2 - k, x0 = Math.round(cx - wd / 2);
      for (let q = 0; q < wd; q++) p.set(x0 + q, y, R[q === 0 ? (sh ? 4 : 5) : q === wd - 1 && wd > 2 ? 1 + (sh & 1) : 2 + (sh & 1) + (q === 1 ? 1 : 0)]);
      if (wd >= 3 && (k + i * 3) % 9 === 4) p.set(x0 + wd - 2, y, R[1]); } }
  const q = (HD ? p : p.outline(mix(R[0], INK, 0.5))).crop(); q.mv = 3; return q; };
const dome = (p, cx, by, rx, ry, R, tex) => { for (let y = Math.floor(by - ry); y <= by; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const u = (x + 0.5 - cx) / rx, v = (by - y - 0.5) / ry; if (u * u + v * v > 1 || v < 0) continue; p.set(x, y, step(R, clamp(0.5 - u * 0.22 + v * 0.3 + (tex ? tex(x, y, u, v) : 0), 0.05, 0.97))); } };
const brain = (R, w, h, q = 1) => pic(w + 2, h + 2, p => dome(p, w / 2 + 1, h + 1, w / 2, h, R, (x, y) => (Math.sin(x * 1.25 + Math.sin(y * 1.05 + q) * 2.3 + q) > 0.5 ? -0.24 : 0.05)));
const stag = (R, w, h, q = 1) => pic(w + 2, h + 2, p => { const r = new Rng(q * 37 + w), grow = (x, y, a, len, th, d) => { const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len; line(p, x, y, ex, ey, R[Math.min(6, 2 + d)], th); if (th > 1) line(p, x + th - 1, y, ex + th - 1, ey, R[1 + d], 1); if (d > 3 || len < 3) { p.set(Math.round(ex), Math.round(ey), R[6]); return; } for (const t of [-1, 1]) grow(ex, ey, a + t * r.range(0.35, 0.7), len * r.range(0.6, 0.8), Math.max(1, th - 1), d + 1); };
  for (const [x, a] of [[w * 0.3, -1.9], [w * 0.55, -1.5], [w * 0.75, -1.15]]) grow(x + 1, h, a + r.range(-0.1, 0.1), h * 0.36, 3, 0); });
const fan = (R, w, h, q = 1) => { const p = pic(w + 2, h + 2, p => { const cx = w / 2 + 1, by = h + 1; line(p, cx - 1, by, cx - 1, by - 4, R[2], 2); for (let a = -1.3; a <= 1.31; a += 0.2) { const L = (h - 4) * (0.82 + rand(Math.round(a * 10), q, 3) * 0.18); for (let t = 0; t < L; t++) { const x = cx + Math.sin(a) * t * (w / 2 / (h - 4)), y = by - 4 - Math.cos(a) * t; p.set(Math.round(x), Math.round(y), R[t > L - 2 ? 6 : a < 0 ? 5 : 4]); } }
  for (const k of [0.42, 0.66, 0.86]) for (let a = -1.3; a <= 1.3; a += 0.045) { const t = (h - 4) * k; p.set(Math.round(cx + Math.sin(a) * t * (w / 2 / (h - 4))), Math.round(by - 4 - Math.cos(a) * t), R[3]); } }); p.mv = 3; return p; };
const tubes = (R, n, h, q = 1) => pic(n * 6 + 3, h + 3, p => { for (let i = 0; i < n; i++) { const x = 1 + i * 6 + (i % 2), t = Math.round(h * (0.55 + rand(i, q, 5) * 0.45)), y = h + 2 - t; box(p, x, y, 5, t, a => R[a === 0 ? 5 : a < 3 ? 4 : a < 4 ? 3 : 2]); box(p, x, y, 5, 1, R[6]); box(p, x + 1, y + 1, 3, 1, R[1]); } });
const table = (R, w, q = 1) => pic(w + 2, 14, p => { box(p, w / 2 - 1, 6, 4, 8, a => R[a < 2 ? 3 : 1]); for (let y = 0; y < 7; y++) for (let x = 0; x < w; x++) { const u = (x + 0.5 - w / 2) / (w / 2), v = (y - 3) / 3.4; if (u * u + v * v < 1) p.set(x + 1, y, v > 0.35 ? R[1] : step(R, 0.62 - u * 0.2 - v * 0.12 + (rand(x >> 1, y, q) - 0.5) * 0.16)); } });
const body = (p, f, tall = 0) => { p.mesh = () => { const m = new C.Mesh(); f(m); return m; }; p.meshTall = tall; return p; }, skin = (R, w, h, f) => C.fillOf(w, h, (i, j) => step(R, clamp(f(i, j), 0.05, 0.97)));
const BRAIN = brain, TUBES = tubes, TABLE = table;
const solid = { brain: (R, w, h, q) => body(BRAIN(R, w, h, q), m => m.lathe(skin(R, 36, 16, (i, j) => 0.62 - j * 0.012 + (Math.sin(i * 1.05 + Math.sin(j * 1.05 + q) * 2.3 + q) > 0.5 ? -0.24 : 0.06)), 0, 0, [0, 0.3, 0.55, 0.78, 0.94, 1].map(t => [Math.max(0.2, w / 2 * Math.sqrt(1 - t * t)), h * t]), { n: 10 })),
  tubes: (R, n, h, q) => body(TUBES(R, n, h, q), m => { for (let i = 0; i < n; i++) { const t = h * (0.55 + rand(i, q, 5) * 0.45); m.lathe(skin(R, 16, 16, (a, j) => (j < 2 ? 0.95 : j < 3 ? 0.3 : 0.66 - j * 0.014)), (i - (n - 1) / 2) * 6, (i % 2) * 3 - 1, [[2.2, 0], [2.8, t - 1.5], [2.9, t], [1.6, t], [1.4, t - 3]], { n: 7 }); } }, h > 20 ? 1 : 0),
  table: (R, w, q) => body(TABLE(R, w, q), m => m.lathe(skin(R, 32, 14, (i, j) => (j < 6 ? 0.76 + (rand(i >> 1, j, q) - 0.5) * 0.2 : j < 8 ? 0.4 : 0.26)), 0, 0, [[3, 0], [2, 6], [w / 2, 10], [w / 2, 12], [0.2, 13]], { n: 12 })) };
const coral = (a, b) => { const k = Math.floor(rand(a, b, 7) * 5), R = CORAL[Math.floor(rand(a, b, 9) * CORAL.length)], q = 1 + Math.floor(rand(a, b, 11) * 5); return k === 0 ? solid.brain(R, 18 + (q % 3) * 2, 12 + (q % 2) * 2, q) : k === 1 ? stag(R, 21, 20 + (q % 3) * 2, q) : k === 2 ? fan(R, 19 + (q % 2) * 3, 20 + (q % 3) * 2, q) : k === 3 ? solid.tubes(R, 2 + (q % 2), 15 + (q % 2) * 4, q) : solid.table(R, 19 + (q % 3), q); };   // no wider than a cell and a half: each stands in a cell of its own
const small = (r, x, y) => { const k = Math.floor(r.next() * 4), R = CORAL[Math.floor(r.next() * CORAL.length)], q = 1 + Math.floor(r.next() * 5); return k === 0 ? solid.brain(R, 11, 7, q) : k === 1 ? fan(R, 12, 13, q) : k === 2 ? solid.tubes(R, 2, 9, q) : N.rock(WL, 12, 9, q, 'jade'); };

// ---------------- the floor
const ripple = (R, q) => { const g = MAT.sand(R, q); return (x, y, d) => { const c = g(x, y), v = nz(x, y, 70, q + 2); return d < 4 ? mix(c, R[2], 0.3) : v > 0.62 ? mix(c, R[6], 0.3) : v < 0.36 ? mix(c, R[2], 0.22) : c; }; };
const lane = (g => (x, y, d) => (d < 3 ? mix(g(x, y), PA[3], 0.3) : rand(x, y, 5) > 0.985 ? PA[3] : g(x, y)))((x, y) => step(PA, 0.66 + (nz(x, y, 22, 3) - 0.5) * 0.24));
const reef = (g => (x, y, d) => { const v = nz(x, y, 26, 4); return v > 0.58 ? mix(g(x, y), AL[3], 0.5) : v < 0.4 ? mix(g(x, y), RK[3], 0.4) : g(x, y); })(MAT.sand(LO, 5));
const stone = (x, y, d) => step(WL, 0.5 + (nz(x, y, 16, 2) - 0.5) * 0.5 + (nz(x, y, 5, 7) - 0.5) * 0.16 - (d < 5 ? 0.14 : 0));
const pit = (x, y, d) => { const e = d + (nz(x, y, 14, 3) - 0.5) * 8; return e < 5 ? RK[2] : e < 12 ? DK[3] : e < 24 ? DK[2] : e < 40 ? DK[1] : DK[0]; };
const wallTex = (u, v, L) => { const R = L >= 5 ? WL : L <= 2 ? blend(RK, DK, 0.45) : RK, q = nz(u, v * 1.5, 22, 3), b = nz(u * 0.5, v, 9, 6), t = v % 28; if (t < 2) return R[t ? 5 : 6]; const c = step(R, clamp(0.5 + (q - 0.5) * 0.44 + (b - 0.5) * 0.2 - t / 110, 0.06, 0.9)); return nz(u, v, 30, 9) > 0.66 && t > 8 ? mix(c, AL[3], 0.4) : c; };
const lvl = (hi, mid, lo) => (a, b) => { const L = s.z.at(a, b); return L >= 4 ? hi : L === 3 ? mid : lo; };

land('seafloor', { sketch: s, title: '해저', seed: 71, under: 1, rimPiece: (r, by) => (r.next() < 0.3 ? kelp(K2, 12, by ? 9 : 14, 1 + Math.floor(r.next() * 5)) : r.next() < 0.34 && !by ? small(r) : N.rock(WL, by ? 13 : 12 + Math.floor(r.next() * 3) * 3, by ? 8 : 8 + Math.floor(r.next() * 2) * 3, 1 + Math.floor(r.next() * 4), 'jade')), tall: '"', wet: '', fish: 0, cliff: { R: RK, f: wallTex }, sky: [9, 30, 60], haze: [22, 74, 116, 0.56], json: () => ({ under: true, flow }),
  of: { '.': lvl('shoal', 'sand', 'low'), ',': lvl('shoal', 'sand', 'low'), '"': lvl('shoal', 'sand', 'low'), c: lvl('shoal', 'sand', 'low'), r: lvl('shoal', 'sand', 'low'), '/': 'path', '=': 'path', '#': 'reef', R: 'rock', O: 'pit', ':': 'pit' },
  mat: { shoal: { level: 2, R: SH, f: ripple(SH, 3), rim: 0, face: RK }, sand: { level: 2, R: SD, f: ripple(SD, 4), rim: 0, face: RK }, low: { level: 2, R: LO, f: ripple(LO, 6), rim: 0, face: RK }, path: { level: 2.1, R: PA, f: lane, rim: 0, soft: 7, face: RK },
    reef: { level: 1.9, R: LO, f: reef, rim: 0, soft: 6, face: RK }, rock: { level: 2.4, R: WL, f: stone, rim: 0, hard: 1, face: WL }, pit: { level: 1, dark: 1, R: DK, f: pit, rim: 0, soft: 5, face: DK, dim: 1 } },
  put: { '"': grassCell(['jade', 'teal', 'pinegr'], 13, 13), c: (S, x, y, a, b) => { const p = coral(a, b); S.put(p, x + 8 - p.w / 2, y + 14, { shade: 0.5, auto: false }); },   // auto: false = stood by hand: its cell is shut, so it may never give way
    r: (S, x, y, a, b, n, r) => { const p = N.rock(WL, 19 + Math.floor(r.next() * 3) * 2, 15 + Math.floor(r.next() * 2) * 3, 1 + Math.floor(r.next() * 5), 'jade'); S.put(p, x + 8 - p.w / 2, y + 14, { shade: 0.5, auto: false }); },
    '.': (S, x, y, a, b, n, r) => { if (flowAt(a, b) !== '.') return; const q = r.next(); if (q < 0.022) S.put(N.shell(q < 0.012 ? 'cream' : 'pink'), x + 4, y + 11, { shade: 0.3 }); else if (q < 0.05) S.put(N.rock(WL, 8 + Math.floor(q * 200) % 3 * 2, 6, 1 + (a % 5)), x + 3, y + 12, { shade: 0.3 }); else if (q < 0.062) S.fx.push(['bubble', x + 8, y + 8, undefined, 0.6]); } },
  wood: { on: '#', gap: 20, sizes: [1, 0.72, 0.5], hide: 1, kinds: [{ w: 20, h: 66, n: 2.5, trunk: 0.04, pic: (w, h, q) => kelp(KE, w, h, q) }, { w: 16, h: 54, n: 1.5, trunk: 0.04, pic: (w, h, q) => kelp(K2, w, h, q) }],
    bush: (r, north) => { const q = r.next(); return q < 0.5 ? kelp(q < 0.3 ? KE : K2, 13, north ? 16 : 24 + Math.floor(r.next() * 3) * 6, 1 + Math.floor(r.next() * 5)) : q < 0.72 ? small(r) : N.rock(WL, 13 + Math.floor(r.next() * 3) * 3, north ? 8 : 12, 1 + Math.floor(r.next() * 4), 'jade'); } },
  after: S => {
    // the currents: the sand they sweep is bare and pale, combed the way they run
    for (let b = FY; b < FY + FLOW.length; b++) for (let a = FX; a < FX + 19; a++) { const c = flowAt(a, b); if (c === '.') continue; const hor = c === '<' || c === '>', X = S.px(a), Y = S.py(b);
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const x = X + i, y = Y + j, k = y * S.W + x, lane = hor ? y : x, along = hor ? x : y, edge = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([u, v]) => flowAt(a + u, b + v) === '.' && (u ? (u < 0 ? i < 2 : i > 13) : (v < 0 ? j < 2 : j > 13)));
        const v = nz(hor ? x * 0.16 : x, hor ? y : y * 0.16, 4, 9), c0 = S.ground.d[k]; void lane; void along; S.ground.d[k] = edge ? mix(c0, SWEPT[5], 0.22) : v > 0.66 ? mix(c0, SWEPT[6], 0.62) : v < 0.33 ? mix(c0, SWEPT[2], 0.4) : mix(c0, SWEPT[5], 0.42); } }
    // where the light comes down: paler sand in a ring of ripples
    for (const [a, b] of Object.values(UP)) { const cx = S.px(a) + 8, cy = S.py(b) + 9; for (let y = -22; y <= 22; y++) for (let x = -34; x <= 34; x++) { const d = Math.hypot(x / 34, y / 22); if (d < 1) { const i = (cy + y) * S.W + cx + x; S.ground.d[i] = mix(S.ground.d[i], 0xffffffff, (1 - d) * 0.34 + (Math.abs(d - 0.62) < 0.05 ? 0.12 : 0)); } } S.fx.push(['glint', cx, cy, undefined, 1.4]); }
    // weed on the wreck, timbers fallen from it
    const hx = S.px(HULL[0]), hy = S.py(HULL[1] + HULL[3]), z = S.zb(hx + 40, hy + 8);
    for (const [dx, dy, h, q] of [[60, -30, 18, 3], [112, -26, 24, 4], [84, -8, 14, 5]]) S.put(kelp(q % 2 ? KE : K2, 9, h, q), hx + dx, hy + dy, { shade: 0, z: z + HH, thin: 1 });
    for (const [a, b, w] of [[43.4, 43.6, 20], [50.4, 43.8, 15], [54.2, 41.6, 12]]) S.put(timber(w, a * 7 % 5), S.px(a), S.py(b) + 12, { shade: 0.3, thin: 1 });
    S.fx.push(['bubble', S.px(BREACH[0]) + 8, S.py(BREACH[1]) + 12, undefined, 0.9]);
  },
  solids: S => {
    S.feet.push([S.px(HULL[0]), S.py(HULL[1]), S.px(HULL[0] + HULL[2] + 2), S.py(HULL[1] + HULL[3]) - 1]);
    // the wreck: a hull of long strakes lying east and west, its stern castle to the west, the bow's point to the east, the breach in its side
    const x = S.px(HULL[0]) + 2, y = S.py(HULL[1] + HULL[3]) - 2, z = S.base(x + 40, y + 8) - 2, w = HULL[2] * 16 - 6, d = HULL[3] * 16 - 8, h = HH, bx = S.px(BREACH[0]) + 8 - x, BOW = 18;
    const strake = (i, v0, off = 0) => { const row = Math.floor(v0 / 5), q = v0 % 5, id = rand(row, Math.floor((i + off + row * 17) / 44), 4), alg = nz(i + off, v0 * 2, 16, 6);
      if (q === 0 || (i + off + row * 17) % 44 === 0) return WD[1]; if (v0 >= 14 && v0 <= 16) return WD[q === 1 ? 3 : 2]; if (alg > 0.62 - (v0 < 8 ? 0.1 : 0)) return mix(WD[3], AL[3], 0.6); return step(WD, 0.56 + (id - 0.5) * 0.22 - (v0 < 5 ? 0.16 : 0) + (q === 4 ? 0.06 : 0)); };
    const side = (a, b, off = 0, hole = -99) => fill(a, b, (i, j) => { const v0 = b - 1 - j; if (j < 2) return WD[j ? 3 : 6];
      const u = (i - hole) / 12, t = v0 / 21, e = Math.hypot(u, Math.max(0, t - 0.15)) + (nz(i * 3, j * 3, 7, 5) - 0.5) * 0.34; if (e < 0.84) return Math.abs(u) < 0.62 && (i - hole + 40) % 7 === 0 && t > 0.3 ? WD[1] : INK; if (e < 1) return WD[v0 % 5 < 2 ? 1 : 2];
      if (v0 >= 17 && v0 <= 21 && (i + off + 13) % 30 < 5 && Math.abs(i - hole) > 20) return v0 === 21 || v0 === 17 || (i + off + 13) % 30 === 0 || (i + off + 13) % 30 === 4 ? WD[1] : INK; return strake(i, v0, off); });
    const deck = (a, b, q = 3) => fill(a, b, (i, j) => { if (j === 0 || j === b - 1 || i === 0 || i === a - 1) return WD[2]; const row = Math.floor(j / 5), id = rand(row, Math.floor((i + row * 19) / 38), q); if (j % 5 === 4 || (i + row * 19) % 38 === 0) return WD[2]; if (rand(row, Math.floor((i + row * 19) / 38), q + 4) < 0.07) return INK; return nz(i, j, 13, q + 5) > 0.68 ? mix(WD[4], AL[3], 0.5) : step(WD, 0.7 + (id - 0.5) * 0.2); });
    block(x, y, z, w, d, h, (a, b, f) => (f === 't' ? (dk => fill(a, b, (i, j) => { const hx0 = Math.round(a * 0.52), in1 = Math.abs(i - hx0) < 11 && Math.abs(j - b / 2) < 7; return in1 ? (Math.abs(i - hx0) > 8 || Math.abs(j - b / 2) > 4 ? WD[1] : (i + j) % 4 === 0 ? WD[1] : INK) : dk.get(i, j); }))(deck(a, b)) : f === 's' ? side(a, b, 0, bx) : side(a, b, 60)));
    S.shade(x + w / 2 + 8, y + 3, w * 0.6, 9, 0.7);
    // the stern castle, its windows and what is left of its rail
    const cw = 40, ch = 15; block(x, y - 3, z + h, cw, d - 6, ch, (a, b, f) => (f === 't' ? deck(a, b, 6) : fill(a, b, (i, j) => { const v0 = b - 1 - j; if (j < 2) return WD[j ? 3 : 6]; if (f === 's' && v0 >= 4 && v0 <= 10 && i % 13 >= 4 && i % 13 <= 9) return v0 === 4 || v0 === 10 || i % 13 === 4 || i % 13 === 9 ? WD[1] : (i % 13 === 6 || v0 === 7 ? WD[2] : INK); return strake(i, v0 + 25, f === 's' ? 9 : 31); })));
    face(rail(cw, 3), x, y - 3, z + h + ch); face(rail(w - cw - 30, 5), x + cw + 4, y, z + h);
    // the bow: its side runs in to a point, a deck between, the bowsprit beyond
    const tip = [x + w + BOW, y - d / 2], L = Math.round(Math.hypot(BOW, d / 2)); quad(side(L, h, 140), [x + w, y, z + h], [...tip, z + h], [...tip, z], [x + w, y, z], 0.8); quad(deck(BOW, d, 8), [x + w, y - d, z + h], [...tip, z + h], [...tip, z + h], [x + w, y, z + h], 1.04);
    face(pic2(13, 9, p => { for (let i = 0; i < 13; i++) { const j = 7 - Math.round(i * 0.46); box(p, i, j, 1, 2, WD[i % 2 ? 4 : 2]); } }), tip[0] - 3, tip[1], z + h - 4);
    // what is left of the masts: the main one snapped and leaning, a stump forward
    card(pic2(20, 44, p => { for (let j = 0; j < 44; j++) { const X = 3 + Math.round((1 - j / 44) * 7); box(p, X, j, 4, 1, a => WD[a === 0 ? 5 : a < 3 ? 3 : 1]); } for (let i = 0; i < 16; i++) box(p, 2 + i, 12 - Math.round(i * 0.2), 1, 2, WD[i % 3 ? 3 : 2]); for (let j = 13; j < 24; j++) p.set(15 - (j % 2), j, WD[5]); box(p, 9, 0, 5, 2, WD[2]); }), x + w * 0.5, y - d / 2 - 4, z + h);
    card(pic2(7, 13, p => { box(p, 1, 2, 4, 11, a => WD[a === 0 ? 5 : a < 3 ? 3 : 1]); box(p, 0, 0, 2, 3, WD[3]); box(p, 3, 1, 2, 2, WD[2]); }), x + w * 0.8, y - d / 2 - 2, z + h);
  },
}); void P;
function rail(w, q) { return pic2(w, 7, p => { for (let i = 0; i < w; i++) { const gone = rand(Math.floor(i / 11), q, 7) < 0.3; if (i % 6 === 0) box(p, i, gone ? 4 : 0, 2, gone ? 3 : 7, a => WD[a ? 2 : 4]); if (!gone) box(p, i, 0, 1, 2, WD[i % 2 ? 5 : 4]); } }); }
function timber(w, q) { return pic2(w, 6, p => { for (let i = 0; i < w; i++) { const j = Math.round(i * (q % 2 ? 0.14 : -0.14)) + 2; box(p, i, j, 1, 3, a => (i % 9 === 8 ? WD[1] : WD[[5, 3, 1][a]])); } }); }
function pic2(w, h, f) { const p = new Pic(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); f(p); return p.outline(INK); }
