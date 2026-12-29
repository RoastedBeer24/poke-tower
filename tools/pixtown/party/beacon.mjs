// 등대지기: a small bay at night: the lighthouse on its grassy head in the north, wet sand and rocks before it, a jetty with a boat at either side, the sea all round. Rules: client/src/game/games/party/mini/beacon.ts (LAMP, ROCKS, BOATS, CAMP).
import { clamp, col, fill, glow, lump, MAT, Mesh, mix, norm, nz, party, rand, slab, step, TREE, wood } from './lib.mjs';
import { reset } from '../solids.mjs'; import { collect } from '../hd/look.mjs'; import { barrel, boat, crates, drift, lighthouse, nets, traps } from '../shore.mjs'; import * as HILL from '../hill.mjs';
const LAMP = [0, -122], ROCKS = [[-42, -6, 13], [42, -6, 13], [0, 22, 15], [-94, -10, 14], [94, -10, 14], [-62, 46, 14], [62, 46, 14], [-130, 28, 13], [130, 28, 13], [-14, 76, 11], [100, 74, 10], [-100, 74, 10]], BOATS = [[-152, 84], [152, 84]], CAMP = [0, -52];
const take = (f, s = 1, dx = 0, dy = 0) => { reset(); const r = f(), q = r?.mesh ? r.mesh().q : collect(), m = new Mesh(); for (const t of q) m.q.push({ ...t, k: 0, w: undefined, r: t.r ?? [0, 0, t.p.w, t.p.h], c: t.c.map(c => [(c[0] + dx) * s, (c[1] + dy) * s, c[2] * s]) }); reset(); return m; };
const FLAT = { base: () => 0, feet: [], put() { }, lights: [], fx: [], ground: { get: () => 0, set() { }, d: [] } };
const SD = col('sand'), ST = col('slate'), WD = col('wood'), SN = col('stone'), GL = col('glow');
const sand = MAT.sand(SD, 3), grass = MAT.grass(col('lawn'), 5);
/** px of land from the water's edge: the bay's sand, wider in the middle */
const land = (x, y) => { const w = (nz(x + 700, y + 700, 38, 3) - 0.5) * 16; return Math.min(112 - y + w - Math.max(0, Math.abs(x) - 60) * 0.02, 196 - Math.abs(x) + w + Math.max(0, -y - 40) * 0.4); };
const head = (x, y) => Math.hypot(x * 0.62, (y + 132) * 1.35) - 58 + (nz(x + 90, y + 90, 26, 4) - 0.5) * 12;
const ground = (x, y) => { const d = land(x, y), h = head(x, y); if (h < 0 || y < -96 + (nz(x, 3, 30, 6) - 0.5) * 14) { const c = grass(x, y); return h > -5 && h < 0 && y > -96 ? mix(c, SD[3], 0.35) : c; }
  const v = sand(x, y); let c = mix(v, SD[3], 0.3); if (d < 26) c = mix(c, col('mud')[4], clamp((26 - d) / 26, 0, 1) * 0.6); const p = nz(x * 1.4, y * 1.4, 5, 9); if (d > 12 && p > 0.83) c = rand(x, y, 1) > 0.5 ? SN[4] : SN[5]; if (d > 3 && d < 6.5 && nz(x, y, 12, 5) > 0.35) c = mix(c, 0xfff0ece0, 0.4);
  // the path from the foot of the tower to the boats, trodden a little lighter
  const c0 = Math.hypot(x - CAMP[0], (y - CAMP[1]) * 1.2); if (c0 < 30) c = c0 > 27.4 ? WD[3] : Math.abs((y + 200) % 7 - 3.5) > 3 ? WD[2] : step(WD, 0.66 + ((Math.floor((y + 200) / 7) * 5) % 3 - 1) * 0.05); return c; };
const kit = {};
/** a box to carry */
kit.box = () => { const m = new Mesh(), t = (w, h) => fill(w, h, (i, j) => { const e = Math.min(i, j, w - 1 - i, h - 1 - j); return e < 1 ? WD[2] : e < 2.4 ? WD[5] : j % 4 === 0 ? WD[3] : WD[4]; }); m.box(-6, 5, 0, 12, 10, 9, (w, h) => t(w, h)); m.box(-6.3, 1.2, -0.2, 12.6, 2.4, 9.5, (w, h) => fill(w, h, () => col('red')[4])); return m; };
kit.flare = () => { const m = new Mesh(); m.lathe(fill(8, 8, () => glow(0xffffffe0)), 0, 0, [[0.2, -5], [4, -2], [4, 2], [0.2, 5]], { n: 8 }); return m; };
if (process.argv[1]?.endsWith('beacon.mjs')) party('beacon', { view: [-300, -260, 300, 190], sky: [22, 30, 56], haze: [34, 46, 78], kit,
  build: S => {
    const dry = (x, y) => land(x, y) > 0; S.water(-380, -330, 380, 250, { dry, R: col('deep'), bed: SD[3], wade: (x, y) => clamp((land(x, y) + 34) / 34, 0.04, 0.9), under: ground, z: 0 });
    S.put(take(() => lighthouse(0, 0, 0), 0.8), 0, -128); 
    // the dais the keeper stands on
    S.put(slab(17, 14, (x, y, d) => (d > 0.9 ? SN[5] : step(SN, 0.55 + (nz(x + 40, y + 40, 8, 2) - 0.5) * 0.3)), (i, j) => step(SN, (j % 7 === 0 || (i + (Math.floor(j / 7) % 2) * 6) % 12 === 0 ? 0.2 : 0.45)), { n: 20, under: 0, z: 14 }), 0, -90);
    ROCKS.forEach(([x, y, r], i) => { const w = Math.round(r * 2.1); S.put(TREE.rock(i % 3 ? 'stone' : 'grey', w, Math.round(r * 1.75), 1 + i % 3), x, y + r * 0.5, 0, { turn: 0 }); S.put(TREE.rock('stone', 10, 7, 1), x + r * 0.95 * (i % 2 ? 1 : -1), y + r * 0.55); });
    // jetties and boats
    const jetty = new Mesh(); for (let k = 0; k < 9; k++) jetty.box(-13, -8 + k * 7 + 6.4, 2.2, 26, 6.4, 2, wood(WD, 0.55 + (k * 5 % 3) * 0.06, 'x')); for (const [x, y] of [[-12, 4], [12, 4], [-12, 26], [12, 26], [-12, 50], [12, 50]]) jetty.box(x - 1.8, y + 1.8, -12, 3.6, 3.6, 22, wood(WD, 0.4, 'y'));
    const lamp = new Mesh(); lamp.lathe(fill(8, 26, () => WD[2]), 0, 0, [[1.4, 0], [1.2, 26]], { n: 6 }); lamp.lathe(fill(16, 8, (i, j) => (j < 1 || i % 4 === 0 ? WD[2] : glow(GL[6]))), 0, 0, [[2, 25], [3.6, 27], [3.4, 32], [0.6, 35]], { n: 8 });
    BOATS.forEach(([x, y], k) => { S.put(jetty, x, y + 14); S.put(boat(k ? 'aqua' : 'red', 1, 58).mesh(), x + (k ? 44 : -44), y + 46, -2); S.put(lamp, x + (k ? -17 : 17), y + 20); S.light(x + (k ? -17 : 17), y + 24, 30, 52, 0.4, 1); });
    // the camp: boxes under the lamp's foot; nets and barrels at the sides
    const box = kit.box(); for (const [x, y, z] of [[-30, -72, 0], [-17, -74, 0], [-24, -73, 9], [30, -72, 0], [18, -75, 0]]) S.put(box, x, y, z);
    const br = take(() => barrel()), nt = take(() => nets()), tr = take(() => traps()), cr = take(() => crates(2)), dr = take(() => drift()), sh = take(() => HILL.shelter(FLAT, 0, 0), 0.85, -28), ct = take(() => HILL.cottage(FLAT, 0, 0), 0.95, -32);
    S.put(ct, -120, -92); S.light(-112, -84, 18, 40, 0.25, 1); S.put(sh, 122, -86); S.put(br, -82, -84); S.put(br, -74, -80); S.put(nt, -168, -62); S.put(tr, 166, -58); S.put(cr, 86, -80); S.put(dr, -30, 100); S.put(dr, 56, 98, 0, { turn: 0.5 }); S.put(TREE.rock('stone', 17, 12, 2), 184, -20); S.put(TREE.rock('stone', 22, 16, 1), -186, -4);
    for (const [x, y, s] of [[30, 134, 1], [-60, 140, 2], [96, 150, 1], [-250, 30, 1], [246, -10, 2], [-236, -60, 2], [232, 70, 1]]) S.put(TREE.rock('stone', 22, 16, s), x, y, -5);
    let n = 0; for (let x = -190; x <= 190; x += 27) { if (Math.abs(x) < 44) continue; const X = x + (rand(x, 1, 1) - 0.5) * 12; S.put(TREE.fir('pinegr', 30, 58 + (n % 3) * 8, 1), X, -122 - rand(x, 2, 1) * 14); S.put(TREE.fir('pinegr', 34, 66, 1), X + 13, -150 - rand(x, 3, 1) * 12); n++; }
    for (const [x, y] of [[-54, -104], [54, -104], [-150, -98], [160, -100], [70, -96]]) S.put(TREE.bush('leaf', 18, 11, 1), x, y);
  },
  show: S => { S.thing('box', 0, -40); S.thing('flare', 0, 0, 40); } });
