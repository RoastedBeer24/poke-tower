// 거대해진 한 명: the paved square of a little village on a festival afternoon: the houses stand as high as the giant's head. Four plates of old stone in the pavement (the kit: asleep and awake) with a crystal beside each,
// off the ground one plays on. Rules: client/src/game/games/party/mini/giant.ts (PLATES, ROOM).
import { cells, col, fill, glow, lump, MAT, Mesh, mix, norm, nz, party, rand, slab, step, TREE } from './lib.mjs';
import { reset } from '../solids.mjs'; import { collect } from '../hd/look.mjs'; import * as HILL from '../hill.mjs'; import * as HOME from '../homes.mjs'; import { stall } from '../market.mjs'; import { barrel, crates } from '../shore.mjs';
export const PLATES = [[-96, -44], [96, -44], [-96, 58], [96, 58]], ROOM = [-132, -76, 132, 84];
/** the town's own houses and things as one body, their size changed, foot at 0,0 */
const FLAT = { base: () => 0, feet: [], put() { }, lights: [], fx: [], ground: { get: () => 0, set() { }, d: [] } };
export const take = (f, s = 1, dx = 0, dy = 0) => { reset(); const r = f(), q = r?.mesh ? r.mesh().q : collect(), m = new Mesh(); for (const t of q) m.q.push({ ...t, k: 0, w: undefined, r: t.r ?? [0, 0, t.p.w, t.p.h], c: t.c.map(c => [(c[0] + dx) * s, (c[1] + dy) * s, c[2] * s]) }); reset(); return m; };
const cards = new Map(), cardOf = p => { if (!cards.has(p)) { const m = new Mesh(), w = p.w / 2; m.quad(p, [-w, 0, p.h], [w, 0, p.h], [w, 0, 0], [-w, 0, 0], { n: norm([0, 0.6, 0.8]) }); cards.set(p, m); } return cards.get(p); };
const G = col('lawn'), S = col('stone'), P = col('pave'), WD = col('wood');
const grass = MAT.grass(G, 4), rowC = cells(200, 260, 11, 3, 1.1);
/** px inside the square's edge (rounded corners) */
const inside = (x, y) => { const a = 146, b = 92, r = 34, cx = Math.max(0, Math.abs(x) - (a - r)), cy = Math.max(0, Math.abs(y - 4) - (b - r)); return Math.min(a - Math.abs(x), b - Math.abs(y - 4), cx && cy ? r - Math.hypot(cx, cy) : 99); };
const ground = (x, y) => { const e = inside(x, y); if (e > 0) { const q = rowC(x, y * 1.0), k = q.b - q.a, R0 = Math.hypot(x, (y - 4) * 1.05); if (e < 9) { const a = Math.floor((Math.abs(x) > 112 && Math.abs(y - 4) < 60 ? y : x) / 13); return e < 1.2 || (Math.abs((Math.abs(x) > 112 && Math.abs(y - 4) < 60 ? y : x) % 13) < 1) ? S[2] : step(S, 0.56 + (rand(a, 3, 2) - 0.5) * 0.14 + (e > 7.6 ? -0.2 : 0)); }
    const ringed = Math.abs(R0 - 30) < 3 || Math.abs(R0 - 62) < 2.2; let c = k < 1.4 ? mix(P[3], S[3], 0.5) : step(P, 0.6 + ((q.i * 37) % 7 - 3) * 0.018 + (nz(x, y, 40, 3) - 0.5) * 0.16); if (ringed) c = mix(c, col('brickpv')[4], 0.5); else if (R0 < 27) c = mix(c, col('brickpv')[5], 0.2);
    for (const [px, py] of PLATES) { const d = Math.hypot(x - px, y - py); if (d < 26) c = d > 23.6 ? S[2] : d > 20 ? mix(S[4], P[4], 0.4) : S[2]; } return c; }
  if (e > -3) return mix(G[2], col('earth')[3], 0.4); const v = grass(x, y); return e > -9 && nz(x, y, 9, 3) > 0.5 ? mix(v, col('earth')[4], 0.3) : v; };
const kit = {};
/** a plate of old stone, a drop cut into it: dark while it sleeps, light in its lines when it is awake */
const plate = on => slab(19, 3, (x, y, d) => { const a = Math.atan2(y, x), r = d * 19, spoke = Math.abs(((a / 6.2832 * 8 + 8) % 1) - 0.5) < 0.09 && r > 8 && r < 14, line = Math.abs(r - 15.4) < 0.9 || Math.abs(r - 6.6) < 0.9 || spoke || r < 2.6; const b = step(S, 0.62 + (nz(x + 50, y + 50, 9, 4) - 0.5) * 0.24 - (r > 17.6 ? -0.14 : 0)); return line ? (on ? glow(0xfffff0a0) : S[1]) : on ? mix(b, 0xfff8e8b0, 0.42) : b; }, (i, j) => S[j ? 2 : 3], { n: 24, under: 1, z: 3 });
kit.plate = () => plate(0); kit.plateon = () => plate(1);
/** the crystal that tells from afar */
const crystal = on => { const m = new Mesh(); m.lathe(fill(28, 10, (i, j) => step(S, 0.5 + (j < 2 ? 0.2 : 0) + (rand(i >> 2, j >> 2, 3) - 0.5) * 0.14)), 0, 0, [[9, 0], [8.4, 5], [6, 6.4], [5.6, 11]], { n: 8, smooth: 0, cap: fill(12, 12, () => S[4]) }); const C = on ? [0xfff0d060, 0xfffff0a8, 0xffffffe8] : [0xff705848, 0xff8c7460, 0xffa89080]; const face = k => fill(8, 24, (i, j) => { const c = i + j < 9 ? C[2] : i > 5 ? C[0] : C[1]; return on ? glow(c) : c; }); m.lathe(face(0), 0, 0, [[0.4, 13], [5.2, 21], [4.6, 32], [0.3, 41]], { n: 6, smooth: 0 }); return m; };
kit.crystal = () => crystal(0); kit.crystalon = () => crystal(1);
kit.shard = () => { const m = new Mesh(); m.lathe(fill(6, 8, () => glow(0xfffff0b0)), 0, 0, [[0.2, -5], [2.6, 0], [0.2, 5]], { n: 4, smooth: 0 }); return m; };
kit.chip = () => { const m = new Mesh(); lump(m, 0, 0, 0, 3, 2.6, 2.2, () => fill(8, 8, (i, j) => P[3 + (rand(i, j, 1) > 0.6 ? 1 : 0)]), { seed: 4, rough: 0.35, sub: 0 }); return m; };
if (process.argv[1]?.endsWith('giant.mjs')) party('giant', { view: [-290, -250, 290, 200], sky: [96, 120, 96], haze: [196, 180, 150], kit,
  build: S0 => {
    S0.ground(-370, -340, 370, 260, ground);
    // the houses: a row behind the square, a few at its sides
    const Hs = { a: take(() => HOME.row3(0, 0, 0, 64), 0.86, -32), b: take(() => HOME.row2(0, 0, 0, 48), 0.86, -24), c: take(() => HILL.cottage(FLAT, 0, 0), 0.9, -32), d: take(() => HOME.row5(0, 0, 0, 48), 0.86, -24), f: take(() => HOME.florist(0, 0, 0, 64), 0.86, -32), s1: take(() => stall('garden', 0, 0, 0), 0.72, -32), s2: take(() => stall('ore', 0, 0, 0), 0.72, -32), w: take(() => HILL.windmill(0), 1.05), sh: take(() => HILL.shelter(FLAT, 0, 0), 0.8, -28) };
    for (const [n, x, y] of [['c', -168, -106], ['a', -98, -108], ['b', -36, -108], ['f', 32, -106], ['d', 96, -108], ['c', 162, -108], ['w', 232, -96], ['s1', -192, -8], ['s2', 194, -4], ['sh', -226, 74], ['c', 236, 76]]) S0.put(Hs[n], x, y);
    // woods beyond, low things before
    const T = [['leaf', 42, 53], ['lime', 36, 45]], tree = i => { const t = T[Math.floor(rand(i, 5, 9) * 2)]; return TREE.crown(t[0], t[1], t[2], 1); }; let n = 0;
    for (let x = -330; x <= 340; x += 38) for (const y of [-172, -200, -226]) { const X = x + (rand(x, y, 1) - 0.5) * 20 + (y % 60 ? 17 : 0), Y = y + (rand(x, y, 2) - 0.5) * 12; S0.put(y < -180 ? TREE.fir(n % 3 ? 'pinegr' : 'jade', 34, 62 + (n++ % 2) * 8, 1) : tree(n++), X, Y); }
    for (const [x, y] of [[-262, -70], [-276, -20], [-258, 30], [-286, 90], [276, -40], [262, 20], [290, 80], [-300, 150], [300, 146]]) S0.put(tree(n++), x, y);
    for (const [x, y, w] of [[-206, -72, 22], [-150, 112, 18], [206, -66, 22], [158, 112, 18], [-204, 40, 20], [204, 38, 20], [-60, 118, 20], [66, 120, 20], [4, 124, 18]]) S0.put(TREE.bush('leaf', w, 11, 1 + n++ % 3, { berry: n % 2 ? 'pink' : 'sun' }), x, y);
    for (let k = 0; k < 44; k++) { const x = -260 + rand(k, 1, 7) * 520, y = 108 + rand(k, 2, 7) * 60; const f = HILL.blooms(['pink', 'white', 'sun', 'lilac'][k % 4], k % 3, 1 + k % 3); S0.put(cardOf(f), x, y); }
    const br = take(() => barrel()), cr = take(() => crates(2)); S0.put(br, -154, -84); S0.put(br, -166, -80); S0.put(cr, 152, -82);
    // strings of little flags between poles, north of the square
    const pole = new Mesh(); pole.lathe(fill(8, 50, (i, j) => (Math.floor(j / 6) % 2 ? col('white')[6] : col('red')[4])), 0, 0, [[1.5, 0], [1.3, 52]], { n: 6 }); lump(pole, 0, 0, 53.5, 2.4, 2.4, 2.4, () => fill(6, 6, () => col('gold')[5]), { rough: 0, sub: 0 });
    const X = [-150, -75, 0, 75, 150]; for (const x of X) S0.put(pole, x, -88); const C = ['red', 'sun', 'sky', 'lime', 'pink'].map(c => col(c)); const F = C.map(c => fill(8, 9, (i, j) => (Math.abs(i - 3.5) > 4 - j * 0.46 ? 0 : j === 0 ? c[5] : c[4]))), rope = fill(4, 1, () => S[5]);
    for (let k = 0; k + 1 < X.length; k++) { const m = new Mesh(), sag = t => 51 - Math.sin(t * Math.PI) * 12, w = X[k + 1] - X[k]; for (let i = 0; i < 9; i++) { const a = i / 9, b = (i + 1) / 9; m.quad(rope, [a * w, 0, sag(a) + 0.6], [b * w, 0, sag(b) + 0.6], [b * w, 0, sag(b) - 0.4], [a * w, 0, sag(a) - 0.4], { n: [0, 1, 0.3] }); const x = (i + 0.5) / 9 * w, z = sag((i + 0.5) / 9); m.quad(F[(i + k) % 5], [x - 3.6, 0.5, z], [x + 3.6, 0.5, z], [x + 3.6, 1.4, z - 8.4], [x - 3.6, 1.4, z - 8.4], { n: [0, 1, 0.25] }); } S0.put(m, X[k], -88); }
    for (const [x, y] of [[-150, -44], [150, -44], [-150, 58], [150, 58]]) S0.light(x * 1.02, y, 26, 50, 0.25, 0);
  },
  show: S0 => { PLATES.forEach(([x, y], i) => { S0.thing(i % 3 ? 'plate' : 'plateon', x, y); S0.thing(i % 3 ? 'crystal' : 'crystalon', x + Math.sign(x) * 45, y - 4); }); } });
