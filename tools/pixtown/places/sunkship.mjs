// 가라앉은 배: inside the wreck on the sea floor. You come in through the breach in its side (the south wall) into the hold: cargo against the walls, a fallen beam, the stump of the mast, the bilge
// showing where the boards are gone, sand that drifted in. Along the north side runs the deck above, its edge railed, its fallen boards the slope up: the gun deck with its ports in the east,
// the captain's cabin behind a bulkhead in the west (the day's find lies in its corner). Timber rises to the north only: nothing stands between the camera and a floor.
// Nothing living is put here as scenery (owner's call); what moves is the water: light playing on the sand at the breach and under the open hatch (`lit`), weed that bends, bubbles.
import { blend, clamp, col, land, MAT, mix, N, nz, P, Pic, rand, step } from '../land.mjs'; import { Sketch } from '../design.mjs'; import { box, line } from '../kit.mjs'; import { cyl } from '../../legendplaces/lib.mjs';
import { barrel, crate } from '../props.mjs'; import * as B from '../hd/body.mjs';
const WD = blend(col('timber'), col('navy'), 0.42), PL = blend(blend(col('wood'), col('sea'), 0.34), col('bone'), 0.12), PU = blend(PL, col('bone'), 0.22), DK = blend(col('navy'), col('night'), 0.6), INK = mix(DK[0], col('coal')[0], 0.5),
  V = blend(col('coal'), col('navy'), 0.5), SD = blend(blend(col('sand'), col('sea'), 0.42), col('sky'), 0.16), AL = blend(col('jade'), col('sea'), 0.4), IR = blend(col('iron'), col('navy'), 0.35), BR = blend(col('brass'), col('sea'), 0.22),
  CL = blend(col('cream'), col('sea'), 0.4), RD = blend(col('red'), col('navy'), 0.45), SKY = col('sky');
const W = 34, H = 24, s = new Sketch(W, H, '#', { open: '.:=/', keep: 'OH', wall: '#', deep: 1 });
s.z.rect(2, 2, 2, W - 4, 19);   // the hull round the rooms, one timber thick
const room = (x, y, w, h, c = '.', z = 0) => { s.rect(c, x, y, w, h); s.z.rect(z, x, y, w, h); };
const DECK = 9, CABIN = 15;   // the deck above's rim row; the bulkhead's column
room(3, 4, 28, DECK - 3, '=', 1); s.rect('#', CABIN, 4, 1, 4); s.z.rect(2, CABIN, 4, 1, 4);   // the deck above, the cabin's bulkhead (its doorway is the open end)
room(3, DECK + 1, 28, 11);                                                                   // the hold
const RAMP = [23, DECK + 1, 3, 4]; s.ramp(...RAMP); s.trail([[RAMP[0] + 1.5, DECK - 0.4], [RAMP[0] + 1.5, DECK + 5.2]], 24, 0);
// the bilge showing through, the sand that came in, the boards under the open hatch
s.blob('O', 7.6, 17, 2.3, 1.5, { on: '.', rough: 0.3, seed: 5 }).blob('O', 28.2, 16.4, 1.7, 1.5, { on: '.', rough: 0.3, seed: 8 });
s.blob(':', 17, 19.8, 3.4, 1.7, { on: '.', seed: 2 }).blob(':', 29, 19.6, 1.8, 1.2, { on: '.', seed: 3 }).blob(':', 4, 19.8, 1.6, 1.1, { on: '.', seed: 6 });
const HATCH = [18.6, 14.4];
// what stands where: kind, cell, cells wide
const STUFF = [['crate', 3, 10, 1], ['crate2', 4, 10, 1], ['crate', 3, 11, 1], ['barrel', 5, 10, 1], ['barrel', 6, 10, 1], ['beam', 10, 13, 3], ['mast', 14, 12, 1], ['crate2', 30, 10, 1], ['crate', 29, 10, 1], ['barrel', 30, 11, 1],
  ['anchor', 30, 19, 1], ['crate', 12, 20, 1], ['barrel', 21, 20, 1], ['crate2', 20, 10, 1],
  ['bunk', 3, 4, 2], ['cabinet', 5, 4, 1], ['shelf', 6, 4, 1], ['desk', 10, 6, 2], ['chest', 12, 4, 1],
  ['gun', 18, 4, 1], ['shot', 19, 4, 1], ['gun', 24, 4, 1], ['coil', 29, 4, 1], ['gun', 30, 4, 1], ['barrel', 30, 7, 1]];
for (const [, x, y, n] of STUFF) s.block(x, y, n, 1);
const BREACH = [16, 17]; for (const x of BREACH) s.way(x, 21, 'asdal/seafloor', 1, 'up'); s.rect(':', BREACH[0], 21, 2, 1); s.spawn = { x: BREACH[0], y: 20 };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.at(x, y) === '#' && (s.z.at(x, y) === 2 || (y === 21 && x >= 2 && x < W - 2))) s.set(x, y, 'H');   // the hull's own timber, cut through
s.spots = { chest: [14, 4] }; s.finish();
{ const open = s.walk.join('').split('1').length - 1; if (open < 240) throw new Error(`only ${open} cells to walk on`); const [cx, cy] = s.spots.chest; if (s.walk[cy][cx] !== '1') throw new Error('the find lies in a shut cell');
  for (const x of BREACH) if (s.walk[20][x] !== '1') throw new Error('the breach is shut'); }
if (process.argv.includes('--plan')) { console.log('     ' + Array.from({ length: W }, (_, i) => i % 10).join('')); s.text().split('\n').forEach((r, y) => console.log(String(y).padStart(3) + '  ' + r)); process.exit(0); }

// ---------------- the ship's own pictures
const HD = !!process.env.HD, pic = (w, h, f, o = INK) => { const p = new Pic(w, h); f(p); return o && !HD ? p.outline(o) : p; }, sea = (p, k = 0.3) => { const q = new Pic(p.w, p.h); for (let i = 0; i < p.d.length; i++) if (p.d[i]) q.d[i] = mix(p.d[i], DK[3], k); return q; };
/** a fallen deck beam: a squared timber lying east and west, its near end split */
const beam = pic(50, 13, p => { box(p, 1, 2, 47, 9, (i, j) => (j < 3 ? step(WD, 0.74 - j * 0.05 + (nz(i * 3, j, 12, 3) - 0.5) * 0.1) : j === 3 ? WD[2] : step(WD, 0.42 - (j - 4) * 0.04 + (nz(i * 2, j, 9, 5) - 0.5) * 0.12)));
  for (const x of [9, 23, 38]) box(p, x, 2, 2, 9, (i, j) => IR[j < 3 ? 4 : 2]); box(p, 44, 2, 4, 9, (i, j) => ((i + j) % 3 === 0 ? WD[1] : WD[5])); for (const [x, y] of [[15, 3], [30, 4], [41, 3]]) p.set(x, y, AL[4]); });
/** the mast's stump: a thick round timber broken off above its iron band */
const mast = pic(22, 32, p => { cyl(p, 11, 9, 28, 8, WD, { cap: 0.3, top: 0.3 }); box(p, 3, 17, 16, 3, (i, j) => IR[j === 0 ? 5 : i > 11 ? 1 : 3]); for (let i = 0; i < 16; i++) { const t = Math.round(3 + rand(i, 3, 7) * 5 - Math.abs(i - 8) * 0.3); for (let j = 0; j < t; j++) p.set(3 + i, 8 - j, WD[i < 5 ? 5 : i > 11 ? 2 : 3 + (j === t - 1 ? 2 : 0)]); } });
/** an anchor leaning in the corner: ring, stock, shank, two flukes */
const anchor = pic(22, 28, p => { line(p, 10, 6, 10, 23, IR[3], 2); line(p, 4, 9, 17, 9, WD[4], 1); line(p, 4, 10, 17, 10, WD[2], 1); for (let a = 0; a < 12; a++) { const t = a / 12 * 6.283; p.set(Math.round(10.5 + Math.cos(t) * 3), Math.round(3.5 + Math.sin(t) * 2.6), IR[a < 6 ? 2 : 5]); }
  for (let a = 0; a <= 10; a++) { const t = a / 10 * 3.1416, x = 10.5 - Math.cos(t) * 8.5, y = 20 + Math.sin(t) * 5.5; p.set(Math.round(x), Math.round(y), IR[a < 5 ? 4 : 2]); p.set(Math.round(x), Math.round(y) - 1, IR[a < 5 ? 5 : 3]); } for (const [x, d] of [[2, 1], [19, -1]]) { p.set(x, 18, IR[5]); p.set(x + d, 17, IR[5]); p.set(x, 17, IR[4]); p.set(x - d, 19, IR[3]); } });
/** a ship's gun on its truck, run out at its port: seen from behind and above, the barrel lying between the cheeks and pointing away, its round breech toward us */
const gun = pic(24, 27, p => { box(p, 3, 15, 18, 8, (i, j) => (j === 0 ? WD[6] : j > 5 ? WD[1] : step(WD, 0.58 - j * 0.04))); for (const x of [3, 17]) box(p, x, 9, 4, 7, (i, j) => (j === 0 ? WD[6] : WD[i === 0 ? 5 : i === 3 ? 1 : 3]));
  for (let j = 0; j < 17; j++) { const half = 3 + j * 0.12; for (let x = Math.round(12 - half); x <= Math.round(11 + half); x++) { const u = (x - 11.5) / half; p.set(x, 1 + j, IR[u < -0.5 ? 5 : u < 0.2 ? 4 : u < 0.7 ? 2 : 1]); } } box(p, 8, 1, 8, 2, (i, j) => IR[j ? 2 : 6]); box(p, 7, 9, 10, 1, () => IR[1]);
  for (let j = -4; j <= 4; j++) for (let i = -5; i <= 4; i++) if (i * i * 0.8 + j * j <= 18) p.set(12 + i, 17 + j, IR[i + j < -3 ? 5 : i + j > 3 ? 1 : 3]); for (const x of [11, 12]) { p.set(x, 20, IR[5]); p.set(x, 21, IR[2]); }
  for (const cx of [4, 20]) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (i * i + j * j <= 5) p.set(cx + i, 23 + j, i === 0 && j === 0 ? IR[4] : WD[j < 0 ? 3 : 1]); });
/** round shot stacked in its rack */
const shot = pic(18, 14, p => { box(p, 1, 10, 16, 3, (i, j) => WD[j === 0 ? 5 : 2]); for (const [cx, cy] of [[4, 8], [9, 8], [14, 8], [6.5, 4.5], [11.5, 4.5]]) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (i * i + j * j <= 5) p.set(Math.round(cx + i), Math.round(cy + j), IR[i + j < -1 ? 5 : i + j > 1 ? 1 : 3]); });
/** a coil of rope */
const coil = pic(19, 12, p => { for (let k = 0; k < 4; k++) for (let a = 0; a < 40; a++) { const t = a / 40 * 6.283, rx = 8 - k * 1.7, ry = 4.4 - k * 0.9; p.set(Math.round(9 + Math.cos(t) * rx), Math.round(7 - k * 1.1 + Math.sin(t) * ry), CL[(a + k * 3) % 4 === 0 ? 2 : t > 3.4 && t < 6 ? 5 : 3]); } });
/** the captain's bunk: a boxed bed against the wall, its bedding gone grey-green */
const bunk = pic(34, 22, p => { box(p, 1, 4, 32, 16, (i, j) => (j === 0 ? WD[6] : i < 2 || i > 29 ? WD[2] : j > 12 ? step(WD, 0.4 - (j - 12) * 0.04) : CL[(i * 3 + j) % 11 === 0 ? 2 : j < 3 ? 5 : 3 + (i < 9 ? 1 : 0)])); box(p, 3, 6, 8, 5, (i, j) => CL[j === 0 || i === 0 ? 6 : 5]); box(p, 1, 0, 3, 20, (i, j) => WD[i === 0 ? 5 : 2]); box(p, 30, 0, 3, 20, (i, j) => WD[i === 0 ? 4 : 1]);
  for (const [x, y] of [[14, 9], [22, 7], [27, 11]]) p.set(x, y, AL[4]); });
/** a cabinet of drawers with brass pulls */
const cabinet = pic(18, 30, p => { box(p, 1, 1, 16, 28, (i, j) => (j === 0 ? WD[6] : i === 0 ? WD[5] : i === 15 ? WD[1] : j % 7 === 0 ? WD[1] : step(WD, 0.56 - j * 0.006 + (i < 3 ? 0.08 : 0)))); for (let k = 0; k < 4; k++) { p.set(8, 4 + k * 7, BR[5]); p.set(9, 4 + k * 7, BR[3]); } });
/** shelves of bottles and rolled charts */
const shelf = pic(18, 30, p => { box(p, 1, 1, 16, 28, (i, j) => (i === 0 || i === 15 ? WD[i ? 1 : 5] : j === 0 ? WD[6] : j % 9 === 8 ? WD[4] : j % 9 === 0 ? WD[1] : V[1])); for (let k = 0; k < 3; k++) for (let n = 0; n < 4; n++) { const x = 2 + n * 3.5 | 0, h = 3 + ((n * 5 + k * 3) % 4), R = [AL, CL, BR, RD][(n + k * 2) % 4]; if ((n + k) % 5 === 4) continue; box(p, x, 1 + k * 9 + 8 - h, 2, h, (i, j) => R[j === 0 ? 6 : i ? 2 : 4]); } });
/** the captain's desk: a broad table, a chart weighted with a brass sextant-box, an inkwell */
const desk = pic(36, 22, p => { box(p, 1, 3, 34, 9, (i, j) => (j === 0 ? WD[6] : j > 6 ? WD[2] : step(PL, 0.6 - i * 0.004 + (nz(i * 3, j * 2, 14, 4) - 0.5) * 0.1))); box(p, 2, 12, 32, 5, (i, j) => (i < 2 || i > 29 ? WD[3] : j === 0 ? WD[1] : V[1])); for (const x of [2, 31]) box(p, x, 12, 3, 9, (i, j) => WD[i === 0 ? 5 : i === 2 ? 1 : 3]);
  box(p, 9, 4, 13, 6, (i, j) => (i === 0 || j === 0 || i === 12 || j === 5 ? CL[2] : (i * 5 + j * 3) % 7 === 0 ? RD[3] : CL[5])); box(p, 25, 4, 5, 4, (i, j) => BR[j === 0 ? 6 : i > 3 ? 1 : 4]); box(p, 5, 5, 2, 3, (i, j) => (j ? V[1] : IR[5])); });
/** a sea chest, its lid ajar */
const chest = pic(18, 15, p => { box(p, 1, 6, 16, 8, (i, j) => (j === 0 ? WD[1] : i === 0 ? WD[5] : i === 15 ? WD[1] : i % 5 === 2 ? IR[3] : step(WD, 0.58 - j * 0.03))); box(p, 1, 1, 16, 5, (i, j) => (j === 0 ? WD[6] : i % 5 === 2 ? IR[4] : step(WD, 0.72 - j * 0.04))); box(p, 8, 7, 2, 3, (i, j) => BR[j ? 3 : 6]); });
/** a gun port: a square of open water in the hull, its lid hanging */
const port = pic(15, 13, p => { box(p, 0, 0, 15, 13, (i, j) => (i === 0 || j === 0 || i === 14 || j === 12 ? WD[i === 0 || j === 0 ? 1 : 5] : mix(SKY[3 + (j < 4 ? 2 : j < 8 ? 1 : 0)], DK[4], 0.35 + (i + j * 2) % 5 * 0.02))); }, 0);
/** a stanchion of the rail along the deck's edge, and the rail between two of them */
const rail = n => B.own(pic(n * 16, 13, p => { box(p, 0, 2, n * 16, 2, (i, j) => (j ? WD[2] : WD[6])); box(p, 0, 7, n * 16, 1, () => WD[3]); for (let x = 1; x < n * 16; x += 8) box(p, x, 0, 2, 13, (i, j) => (j === 0 ? WD[6] : WD[i ? 2 : 5])); }, 0), m => { const L = n * 16; m.box(-L / 2, 1, 11, L, 2.6, 1.8, B.mat(WD, 0.72)); m.box(-L / 2, 0.6, 5, L, 1.4, 1.2, B.mat(WD, 0.5)); for (let x = 1; x < L; x += 8) m.box(-L / 2 + x, 0.7, 0, x % 32 === 1 ? 2.6 : 1.6, 1.8, x % 32 === 1 ? 14.4 : 11, B.mat(WD, 0.6)); }, 0);
/** the broken ends of the hull's boards beside the breach */
const stub = (h, q) => pic(8, h + 1, p => { for (let i = 0; i < 6; i += 3) { const t = h - Math.round(rand(i, q, 3) * 4); box(p, i + 1, h - t, 3, t + 1, (a, b) => (b === 0 ? WD[4] : WD[a === 0 ? 3 : a === 2 ? 0 : 2])); } });
const weed = (w, h, q) => { const p = pic(w + 2, h + 2, p => { for (let i = 0; i < w; i += 2) { const t = Math.round(h * (0.5 + rand(i, q, 3) * 0.5)); for (let k = 0; k < t; k++) p.set(1 + i + Math.round(Math.sin(k * 0.6 + i + q) * 1.1), h - k, AL[k > t - 2 ? 6 : 3 + ((i >> 1) & 1)]); } }, mix(AL[0], INK, 0.5)); p.mv = 4; return p; };
// ---- the HD look: the same pieces as bodies (hd/body.mjs)
const wood = B.mat(WD, 0.6), iron = B.mat(IR, 0.56), planks = (R, k = 0.6) => (w, h, s) => fillB(w, h, (i, j) => step(R, k + (s === 't' ? 0.1 : 0) - (j % 5 === 4 ? 0.2 : 0) + (rand(Math.floor(i / 9), Math.floor(j / 5), 3) - 0.5) * 0.14)), fillB = B.fill;
const crateB = (w, h) => p => B.own(p, m => m.box(-w / 2, 0, 0, w, w - 1, h, (a, b) => fillB(a, b, (i, j) => { const e = Math.min(i, j, a - 1 - i, b - 1 - j); return e < 2 ? WD[e ? 4 : 5] : Math.abs(i / a - j / b) < 0.12 ? WD[5] : WD[j % 4 === 3 ? 1 : 3]; })), 0);
const bodies = { crate: crateB(14, 12), crate2: crateB(15, 15), barrel: p => B.own(p, m => B.cask(m, 0, -7, WD, IR), 0),
  beam: p => B.own(p, m => { m.box(-23.5, -2, 0, 47, 10, 9, planks(WD, 0.54)); for (const x of [-15, 0, 14]) m.box(x, -1.6, 0, 2.6, 10.8, 9.5, iron); m.box(23, -4, 2, 3, 3, 3, wood); m.box(23, -8, 5, 2, 3, 3, wood); }, 0),
  mast: p => B.own(p, m => { m.lathe(fillB(56, 30, (i, j) => step(WD, 0.56 + (i % 5 === 0 ? -0.18 : 0) + (nz(i, j, 7, 3) - 0.5) * 0.2)), 0, -8, [[8, 0], [7.4, 22]], { n: 12, cap: fillB(15, 15, (i, j) => WD[Math.round(Math.hypot(i - 7, j - 7)) % 2 ? 3 : 5]) }); for (const z of [3, 14]) m.lathe(fillB(40, 3, (i, j) => IR[j ? 3 : 5]), 0, -8, [[8.4, z], [8.3, z + 3]], { n: 12 }); for (let i = 0; i < 7; i++) { const a = i * 0.9; m.box(Math.cos(a) * 5 - 1.4, -8 + Math.sin(a) * 5 + 1, 21, 2.6, 2.4, 3 + rand(i, 2, 3) * 8, wood); } }, 0),
  anchor: p => B.slab(p, 3), bunk: p => B.own(p, m => { m.box(-16, 0, 0, 32, 14, 8, planks(WD, 0.5)); m.box(-14, -1, 8, 28, 12, 2.4, B.cloth(CL, 0.62)); m.box(-13, -2.6, 10.4, 7, 9, 1.8, B.cloth(CL, 0.86)); for (const x of [-16.6, 14.4]) m.box(x, 0.6, 0, 2.4, 15, 15, wood); }, 0),
  cabinet: p => B.faced(p, 11, WD, 0, HD ? 0 : 1), shelf: p => B.faced(p, 9, WD, 0, HD ? 0 : 1),
  desk: p => B.own(p, m => { m.box(-17, 0, 10, 34, 14, 2.4, B.mat(PL, 0.62)); m.box(-16, -1, 5, 32, 12, 5, planks(WD, 0.44)); B.legs(m, 32, 12, 6, wood, 3); m.box(-8, -3, 12.4, 14, 8, 0.5, (a, b, s) => fillB(a, b, (i, j) => (s !== 't' ? CL[4] : (i * 5 + j * 3) % 7 === 0 ? RD[3] : CL[5]))); m.box(9, -4, 12.4, 5, 5, 3.4, B.mat(BR, 0.6)); B.drum(m, -12, -6, 12.4, 15.4, 1.4, iron, IR, 7); }, 0),
  chest: p => B.own(p, m => { const f = (a, b, s) => fillB(a, b, (i, j) => (s !== 'e' && s !== 'w' && i % 5 === 2 ? IR[4] : j === 0 ? WD[6] : step(WD, 0.56 - j * 0.02))); m.box(-8, 0, 0, 16, 11, 7, f); m.box(-8, -0.6, 8, 16, 10.4, 3, f); m.box(-6.6, -2, 11, 13.2, 7.6, 1.8, f); m.box(-1.4, 0.8, 5.4, 2.8, 1, 3.4, B.mat(BR, 0.7)); }, 0),
  gun: p => B.own(p, m => { m.box(-8, 0, 3, 16, 17, 2.6, wood); for (const x of [-8, 5]) m.box(x, -1, 5.6, 3, 15, 4.4, planks(WD, 0.6)); for (const x of [-9.4, 7.4]) for (const y of [-3.4, -14]) B.wheel(m, x + 1, y, 3, 3, 2, fillB(18, 2, () => WD[1]), fillB(6, 6, (i, j) => (Math.hypot(i - 2.5, j - 2.5) < 1 ? IR[5] : WD[3])), 0, 9); const g = new B.Mesh(); g.lathe(fillB(30, 24, (i, j) => IR[j < 2 || j === 8 || j === 17 ? 5 : i % 7 === 0 ? 4 : 3]), 0, 0, [[1, -2.4], [2.2, -1.6], [2, -0.6], [4.4, 0], [4.4, 6], [3.4, 20], [4, 22]], { n: 10 }); for (const o of g.q) m.q.push({ ...o, c: o.c.map(([a, b, c]) => [a, -c + 1, b + 10.4]), n: o.n.map(([a, b, c]) => [a, -c, b]) }); }, 0),
  shot: p => B.own(p, m => { m.box(-8, 0, 0, 16, 9, 2, wood); for (const [x, y, z] of [[-4.6, -2.6, 4], [0, -2.6, 4], [4.6, -2.6, 4], [-4.6, -7, 4], [0, -7, 4], [4.6, -7, 4], [-2.3, -4.8, 7.6], [2.3, -4.8, 7.6]]) B.lump(m, x, y, z, 2.4, 2.4, 2.4, () => fillB(6, 6, (i, j) => IR[j < 2 ? 5 : 3]), { rough: 0, sub: 1, smooth: 1 }); }, 0),
  coil: p => B.own(p, m => { for (let k = 0; k < 3; k++) m.lathe(fillB(48, 3, (i, j) => CL[(i + j) % 4 === 0 ? 2 : 4]), 0, -7, [[7.4 - k * 1.6, k * 2.2], [8 - k * 1.6, k * 2.2 + 1.2], [7.4 - k * 1.6, k * 2.2 + 2.4], [4 - k, k * 2.2 + 2.2]], { n: 14, cap: k === 2 ? fillB(6, 6, () => WD[1]) : null }); }, 0) };
B.slab(port, 1.6); const body = (k, p) => bodies[k](p);
const MADE = { crate: () => sea(crate(15, 14, 's')), crate2: () => sea(crate(16, 17, 's')), barrel: () => sea(barrel(WD), 0.16), beam: () => beam, mast: () => mast, anchor: () => anchor, bunk: () => bunk, cabinet: () => cabinet, shelf: () => shelf, desk: () => desk, chest: () => chest, gun: () => gun, shot: () => shot, coil: () => coil };
// ---------------- the floors and the walls
// boards running the ship's length: staggered butts, a nail at each end, here and there one gone soft; weed and silt in patches
const boards = (R, q, bw = 6, len = 46) => (x, y) => { const row = Math.floor(y / bw), v = ((y % bw) + bw) % bw, o = row * 19, i = Math.floor((x + o) / len), a = (((x + o) % len) + len) % len, id = rand(row, i, q);
  if (v === bw - 1 || a === 0) return R[1]; if (rand(row, i, q + 4) < 0.035) return mix(R[1], INK, 0.4); if ((a === 2 || a === len - 2) && v === 2) return R[1]; return step(R, 0.55 + (id - 0.5) * 0.24 + (v === 0 ? 0.07 : 0) + (nz(x, y * 3, 30, q) - 0.5) * 0.1); };
const holdB = boards(PL, 3), deckB = boards(PU, 7, 5, 40), grime = (c, x, y) => { const g = nz(x, y, 44, 9), f = nz(x, y, 9, 4); return g > 0.62 ? mix(c, AL[f > 0.5 ? 3 : 2], Math.min(0.5, (g - 0.62) * 3)) : g < 0.3 ? mix(c, SD[3], Math.min(0.34, (0.3 - g) * 2)) : c; };
const floor = (x, y, d) => { const c = grime(holdB(x, y), x, y); return d < 1.5 ? mix(c, WD[1], 0.55) : c; }, upper = (x, y) => grime(deckB(x, y), x + 300, y + 90);
const sand = (g => (x, y, d) => (d < 3 ? mix(g(x, y), SD[2], 0.5) : g(x, y)))(MAT.sand(SD, 4));
// the hull's own timber, seen from above where the walls are cut: a pale edge, then strakes going dark
const timber = (x, y, d) => { const row = Math.floor(y / 6); return d < 2 ? WD[5] : y % 6 === 0 || (x + row * 17) % 40 === 0 ? WD[1] : step(WD, 0.34 + (rand(row, Math.floor((x + row * 17) / 40), 3) - 0.5) * 0.14 - Math.min(d, 9) * 0.012 + (nz(x, y, 12, 6) - 0.5) * 0.06); }, dark = (x, y) => step(V, 0.1 + nz(x, y, 90, 3) * 0.03);
// the bilge: the boards' broken ends, then the frames lying across in the dark water, silt between them
const bilge = (x, y, d) => { const rib = ((x % 22) + 22) % 22; return d < 2 ? WD[1] : d < 6 ? ((x + (y >> 1)) % 5 === 0 ? INK : step(WD, 0.3 - d * 0.03)) : rib < 4 ? step(WD, 0.22 - rib * 0.02 + (nz(x, y, 10, 5) - 0.5) * 0.08) : mix(V[0], SD[2], 0.16 + nz(x, y, 22, 6) * 0.3); };
// the walls. Above the deck: the hull's side from within, strakes over frames, weed creeping down from the top. Under the deck: its beam, then the dark of the hold going on beneath, a post now and then
const hull = (u, v, L) => { const a = ((u % 30) + 30) % 30;
  if (L < 2) { const t = v - 28; return t < 2 ? PU[t ? 3 : 6] : t < 6 ? step(WD, 0.5 - (t - 2) * 0.07) : t === 6 ? INK : a < 4 ? step(WD, 0.34 - a * 0.04 - t * 0.004) : step(V, 0.2 - t * 0.004 + (nz(u, v, 18, 4) - 0.5) * 0.06); }
  if (v < 2) return WD[6 - v]; const row = Math.floor(v / 6), b = ((v % 6) + 6) % 6, id = rand(row, Math.floor((u + row * 23) / 52), 5); if (a < 5) return step(WD, 0.6 - a * 0.05 - (b === 5 ? 0.1 : 0));
  let c = b === 5 || (u + row * 23) % 52 === 0 ? WD[1] : step(WD, 0.4 + (id - 0.5) * 0.16 - v * 0.003); if (nz(u, v * 2, 16, 8) > 0.72 - Math.max(0, 10 - v) * 0.02) c = mix(c, AL[3], 0.5); return c; };
const [RX, RY, RW, RN] = RAMP;
land('sunkship', { sketch: s, title: '가라앉은 배', outdoor: false, seed: 47, wet: '', fish: 0, round: 1, rough: 0, soft: 1, cliff: { R: WD, f: hull, move: 0 }, bank: [0, 0], sky: [2, 5, 8], json: () => ({ under: true, gloom: 0.5 }),
  of: { '.': 'floor', '/': 'floor', ':': 'sand', '=': 'upper', '#': 'dark', H: 'timber', O: 'bilge' },
  mat: { floor: { level: 2, R: PL, f: floor, rim: 0, hard: 1, face: WD, drop: { bilge: 3 }, lit: 1 }, upper: { level: 2.02, R: PU, f: upper, rim: 0, hard: 1, face: WD }, path: { level: 2.03, R: PU, f: upper, rim: 0, soft: 3, face: WD, lit: 1 },
    sand: { level: 2.06, R: SD, f: sand, rim: 0, soft: 7, lit: 1 }, timber: { level: 2.2, R: WD, f: timber, rim: 0, hard: 1, face: WD }, dark: { level: 2.3, R: V, f: dark, rim: 0, hard: 1, face: WD },
    bilge: { level: 0, R: V, f: bilge, rim: 0, soft: 4 } },
  put: { '.': (S, x, y, a, b, n, r) => { const q = r.next(); if (q < 0.05) S.put(weed(5 + (a % 2) * 2, 6 + (b % 3), a + b), x + 3, y + 13, { shade: 0 }); else if (q < 0.062) S.fx.push(['bubble', x + 8, y + 8, 2, 0.6]); },
    ':': (S, x, y, a, b, n, r) => { const q = r.next(); if (q < 0.2) S.put(weed(7, 8 + (a % 3), a * 3 + b), x + 2, y + 13, { shade: 0 }); else if (q < 0.3) S.put(N.rock(SD, 7, 5, 1 + (a % 5)), x + 4, y + 12, { shade: 0.3 }); },
    '=': (S, x, y, a, b, n, r) => { if (r.next() < 0.03) S.put(weed(5, 6, a + b * 2), x + 4, y + 13, { shade: 0 }); } },
  after: S => { const z1 = 28;
    for (const [k, x, y, n] of STUFF) { const p = body(k, MADE[k]()), cx = S.px(x) + n * 8; S.put(p, cx - p.w / 2, S.py(y) + 14, { shade: k === 'beam' || k === 'coil' ? 0.3 : 0.42, rimOk: 1 }); }
    // the rail along the deck's edge, gone only where the boards fell (the slope)
    for (const [x, n] of [[3, 19], [27, 4]]) S.put(rail(n), S.px(x), S.py(DECK) + 12, { shade: 0, thin: 1, rimOk: 1 });
    // the gun ports in the hull's side, the light they let in; the same over the cabin's bunk and desk
    for (const x of [18, 24, 30, 9, 11]) { S.put(port, S.px(x) + 1, S.py(4) + 2, { shade: 0, tall: 1, z: z1 + 9, thin: 1 }); S.lights.push([S.px(x) + 8, S.py(5) + 2, z1 + 4, 32, 0.3, 0]); }
    // the slope: the fallen boards lie along it, their ends ragged against the hold's floor
    for (let y = S.py(RY) - 3; y < S.py(RY + RN) + 9; y++) for (let x = S.px(RX) - 8; x < S.px(RX + RW) + 8; x++) { const e = x - S.px(RX) + 8, b = Math.floor(e / 6), end = S.py(RY + RN) + 4 + Math.round(rand(b, 2, 9) * 4); if (y > end) continue;
      S.ground.d[y * S.W + x] = e % 6 === 5 || y === end ? WD[1] : (y + b * 13) % 31 === 0 ? PU[2] : step(PU, 0.5 + (rand(b, 1, 4) - 0.5) * 0.2 + (e % 6 === 0 ? 0.08 : 0)); }
    S.put(stub(11, 1), S.px(BREACH[0]) - 9, S.py(21) + 11, { shade: 0.2 }); S.put(stub(9, 2), S.px(BREACH[1]) + 17, S.py(21) + 11, { shade: 0.2 });
    // the light that falls through the open hatch lies on the boards
    { const cx = S.px(HATCH[0]) + 8, cy = S.py(HATCH[1]) + 8; for (let y = -30; y <= 30; y++) for (let x = -48; x <= 48; x++) { const d = Math.hypot(x / 48, y / 30) + (nz(cx + x, cy + y, 14, 5) - 0.5) * 0.2; if (d < 1) { const i = (cy + y) * S.W + cx + x; S.ground.d[i] = mix(S.ground.d[i], SKY[5], (1 - d) * 0.3); } } }
    // light: at the breach, under the hatch, a little from the bilge's water; bubbles rising from the breach and the bilges
    S.lights.push([S.px(17), S.py(21), 6, 84, 0.6, 0], [S.px(HATCH[0]) + 8, S.py(HATCH[1]) + 8, 30, 70, 0.36, 0], [S.px(7) + 8, S.py(17), 0, 36, 0.24, 0], [S.px(28), S.py(16) + 8, 0, 32, 0.24, 0]);
    for (const [x, y, k] of [[16.4, 20.6, 1], [18, 20.2, 0.8], [7.4, 17, 0.8], [28.2, 16.4, 0.7], [19, 14, 0.6], [4, 7, 0.5], [22, 6, 0.5]]) S.fx.push(['bubble', S.px(x), S.py(y), 2, k]); } });
void P; void line;
