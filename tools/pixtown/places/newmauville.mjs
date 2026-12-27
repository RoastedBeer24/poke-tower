// 뉴보라 발전소: the old water-power station under the dig, built on three shelves of a cavern. The ladder from the dig's shaft comes down the north wall onto the top shelf (the entrance hall,
// the intake to its west, the control room to its east); the middle shelf holds the parts store, the transformers and the workshop; the bottom one the generators, the lower hall and the switch room.
// The water comes out of a culvert in the north wall and runs down the plant in a channel, falling from shelf to shelf into the tailrace along the bottom. A shelf's rooms are joined along its front,
// by a railed gallery: over the channel on a steel bridge, round the end of a wall in the east; each of those six crossings is shut by an electric gate (green or blue), and two slopes from the
// top shelf and one from the middle one lead down. The gates and the pressed buttons are drawn by the game (client: game/newMauville.ts); what stands where is written from here:
// data/newmauville.json (gates, buttons, the colour out as you come in), data/spots.json (the two finds), the gates' own pictures in town/chars. The build checks that the finds can be reached,
// the generators' one only after a button, and that from every place, whichever colour is out, there is a way back to the ladder.
import { readFileSync, writeFileSync } from 'fs'; import { box, cyl, png } from '../../legendplaces/lib.mjs'; import { PROPS } from '../../legendplaces/props.mjs';
import { blend, clamp, col, land, MAT, mix, N, nz, P, Pic, rand, step, water } from '../land.mjs'; import { Sketch } from '../design.mjs'; import { sign } from '../cells.mjs'; import { barrel, crate } from '../props.mjs';
const CN = blend(col('grey'), col('stone'), 0.3), ST = col('steel'), IR = col('iron'), V = blend(col('coal'), col('navy'), 0.25), WT = blend(col('teal'), col('navy'), 0.5), YL = blend(col('yellow'), col('rust'), 0.3),
  GR = blend(col('lime'), col('volt'), 0.3), BL = col('sky'), LIT = { green: GR, blue: BL };
const W = 50, H = 42, s = new Sketch(W, H, '#', { wall: '#', open: '.=/H', keep: '~' });
// the three shelves: first row, last row (its rim), level, the gallery's first row
const SHELF = [[6, 14, 3, 12], [15, 25, 2, 23], [26, 35, 1, 33]], CH = 16, PIER = 32;
s.z.rect(1, 0, 0, W, H); s.z.rect(2, 0, 0, W, 26); s.z.rect(3, 0, 0, W, 15); s.z.rect(6, 0, 0, W, 6).rect(6, 0, 0, 2, H).rect(6, W - 2, 0, 2, H);
for (const [y0, y1, L, g] of SHELF) { s.rect('.', 2, y0, 46, y1 - y0 + 1); s.rect('=', 2, g, 46, 2); s.rect('~', CH, y0, 3, y1 - y0 + 1); s.deck(CH, g, 3, 2, 'x', { R: 'steel' });
  s.rect('W', PIER, y0, 3, g - y0); s.z.rect(L + 1, PIER, y0, 3, g - y0); s.block(PIER, y1, 3, 1); }   // the wall between the middle and the east rooms ends at the gallery
s.rect('~', 2, 36, 46, 3); s.block(2, 35, 46, 1);   // the tailrace; the bottom shelf's edge is railed like the others
s.ramp(7, 11, 3, 4); s.ramp(40, 11, 3, 4); s.ramp(24, 22, 3, 4);
s.trail([[8, 7.4], [8, 10.4]], 24, 0).trail([[8, 15.2], [8, 22.4]], 24, 0).trail([[41, 7.4], [41, 10.4]], 24, 0).trail([[41, 15.2], [41, 22.4]], 24, 0).trail([[25, 16.4], [25, 21.4]], 24, 0).trail([[25, 26.2], [25, 32.4]], 24, 0);
// the gates (x, the gallery's first row: a gate stands on that row and the next) and the floor buttons
const BEAMS = { green: [[CH + 1, 12], [PIER + 1, 23], [PIER + 1, 33]], blue: [[PIER + 1, 12], [CH + 1, 23], [CH + 1, 33]] }, START = 'blue';
const BUTTONS = { green: [[44, 19], [4, 9], [29, 30]], blue: [[21, 18], [12, 19], [45, 9]] }, FIND = { core: [8, 28], spare: [3, 17] };
// what stands in the rooms, all of it against a room's back wall: kind, the cell under its middle, its row, cells wide
const STUFF = [['tank', 4, 6, 3], ['pump', 12, 6, 3], ['crate', 20, 6, 1], ['crate2', 21, 6, 1], ['pylon', 30, 6, 3], ['desk', 37, 6, 3], ['desk', 41, 6, 3], ['desk', 45, 6, 3],
  ['crate', 2, 15, 1], ['crate2', 3, 15, 1], ['crate', 4, 15, 1], ['barrel', 2, 16, 1], ['crate', 2, 17, 1], ['barrel', 13, 15, 1], ['barrel', 14, 15, 1], ['crate2', 15, 15, 1],
  ['coil', 21, 15, 3], ['trafo', 29, 15, 3], ['crate', 35, 15, 1], ['crate2', 36, 15, 1], ['barrel', 37, 15, 1], ['trafo', 46, 15, 3],
  ['dynamo', 5, 26, 3], ['dynamo', 11, 26, 3], ['coil', 20, 26, 3], ['coil', 30, 26, 3], ['gear', 37, 26, 3], ['gear', 41, 26, 3], ['gear', 45, 26, 3]];
for (const [, x, y, n] of STUFF) s.block(x - (n >> 1), y, n, 1);
s.way(25, 6, 'asdal/underground', 1, 'down'); s.spawn = { x: 25, y: 7 };
s.sign(27, 6, '뉴보라 발전소\n\n땅속 물길로 돌리던 옛 발전소.\n초록색과 파란색 전기 문은, 같은 색 바닥 버튼을 밟으면 꺼지고\n다른 색 문이 켜진다.\n사다리 위: 지하 발굴장');
s.spots = { core: FIND.core, spare: FIND.spare, dynamo: STUFF.filter(v => v[0] === 'dynamo').flatMap(([, x, y]) => [-1, 0, 1].map(i => [x + i, y, 'x'])) }; s.finish();
// the puzzle holds: every find is reached, the generators' only after a button, and nobody is ever shut in
{ const cells = c => new Set(Object.entries(BEAMS).filter(([k]) => k !== c).flatMap(([, v]) => v.flatMap(([x, y]) => [x + ',' + y, x + ',' + (y + 1)]))), LITS = { green: cells('green'), blue: cells('blue') };
  const btn = (x, y) => Object.keys(BUTTONS).find(c => BUTTONS[c].some(([a, b]) => a === x && b === y));
  for (const c of Object.keys(BEAMS)) { for (const [x, y] of BEAMS[c]) for (const d of [0, 1]) if (s.walk[y + d][x] !== '1' || s.walk[y - 1][x] === '1' || s.walk[y + 2][x] === '1') throw new Error(`the ${c} gate at ${x},${y} doesn't shut its crossing`); for (const [x, y] of BUTTONS[c]) if (s.walk[y][x] !== '1') throw new Error(`the ${c} button at ${x},${y} can't be stepped on`); }
  const next = k => { const [x, y, off] = k.split(','); return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => [+x + i, +y + j]).filter(([a, b]) => s.walk[b]?.[a] === '1' && !LITS[off].has(a + ',' + b)).map(([a, b]) => `${a},${b},${btn(a, b) ?? off}`); };
  const reach = (from, step = next) => { const seen = new Set([from]), q = [from]; for (const k of q) for (const n of step(k)) if (!seen.has(n)) { seen.add(n); q.push(n); } return seen; };
  const home = `${s.spawn.x},${s.spawn.y},`, all = reach(home + START), still = reach(home + START, k => next(k).filter(n => n.endsWith(START)));
  for (const [id, [x, y]] of Object.entries(FIND)) if (![...all].some(k => k.startsWith(`${x},${y},`))) throw new Error(`the find ${id} can't be reached`);
  if ([...still].some(k => k.startsWith(FIND.core + ','))) throw new Error('the generators are reached without a button');
  for (const k of all) if (![...reach(k)].some(n => n.startsWith(home))) throw new Error(`shut in at ${k}`);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.walk[y][x] === '1' && ![...all].some(k => k.startsWith(`${x},${y},`))) throw new Error(`nobody ever gets to ${x},${y}`); }
const keep = s.rows((c, x, y) => Object.values(BEAMS).flat().some(([a, b]) => a === x && (b === y || b + 1 === y)) || Object.values(BUTTONS).flat().some(([a, b]) => a === x && b === y));
// ---------------- the plant's own pictures
const pic = (w, h, f) => { const p = new Pic(w, h); f(p); return p; };
const ladder = pic(13, 88, p => { for (let j = 0; j < 88; j++) { for (const i of [0, 1, 11, 12]) p.set(i, j, ST[i === 0 || i === 11 ? 5 : 2]); if (j % 6 === 3) for (let i = 2; i < 11; i++) p.set(i, j, ST[5]); else if (j % 6 === 4) for (let i = 2; i < 11; i++) p.set(i, j, ST[1]); } });
/** a gate's post: a short steel bollard under a lamp of the gate's colour (the arc leaps from lamp to lamp) */
const post = R => pic(9, 18, p => { box(p, 2, 6, 5, 9, i => ST[i === 0 ? 5 : i < 3 ? 4 : 2]); box(p, 1, 14, 7, 4, (i, j) => IR[j === 0 ? 5 : i > 4 ? 1 : 3]); box(p, 1, 0, 7, 6, (i, j) => (j === 0 || j === 5 || i === 0 || i === 6 ? IR[2] : R[i < 3 && j < 3 ? 6 : 5])); }).outline(IR[0]);
/** a generator: a broad drum on its bed, the exciter on top */
const dynamo = q => pic(50, 46, p => { cyl(p, 25, 38, 43, 23, IR, { cap: 0.26 }); cyl(p, 25, 21, 38, 19, YL, { cap: 0.28, top: 0.74 }); p.shade((x, y) => { const u = (x - 25) / 19; return Math.abs(u) < 1 && y > 26 && y < 30 + Math.sqrt(1 - u * u) * 5 && y > 25 + Math.sqrt(1 - u * u) * 5 ? IR[u < -0.3 ? 4 : 2] : 0; });
  for (let k = -3; k <= 3; k++) { const u = k / 3.4, x = Math.round(25 + u * 18), y = Math.round(34 + Math.sqrt(1 - u * u) * 5); p.set(x, y, IR[5]); p.set(x, y + 1, IR[1]); } cyl(p, 25, 9, 20, 8, ST, { cap: 0.3 }); box(p, 22, 3, 6, 5, (i, j) => (j === 0 ? IR[4] : (q + i) % 3 ? IR[2] : GR[5])); }).outline(IR[0]);
/** a transformer: a finned tank under three insulators */
const trafo = pic(40, 42, p => { box(p, 3, 14, 34, 26, (i, j) => (j === 0 ? ST[5] : j > 22 ? ST[1] : i % 4 === 0 ? ST[1] : step(ST, 0.5 - i * 0.008 + (j < 3 ? 0.14 : 0)))); box(p, 1, 38, 38, 3, (i, j) => IR[j ? 1 : 4]); box(p, 14, 20, 12, 8, (i, j) => (i === 0 || j === 0 || i === 11 || j === 7 ? IR[1] : (i + j) % 4 < 2 ? YL[4] : IR[1]));
  for (const x of [8, 20, 32]) { for (let k = 0; k < 4; k++) box(p, x - 3 + (k === 3 ? 1 : 0), 11 - k * 3, 6 - (k === 3 ? 2 : 0), 2, i => CN[i < 2 ? 6 : 4]); box(p, x - 1, 0, 2, 3, () => ST[5]); } }).outline(IR[0]);
/** switchgear: a row of cabinets with their lamps */
const gear = q => pic(42, 40, p => { for (let k = 0; k < 3; k++) { const x = 1 + k * 13.4 | 0; box(p, x, 2, 13, 36, (i, j) => (j === 0 ? ST[5] : i === 0 ? ST[4] : i === 12 ? ST[1] : j > 32 ? ST[1] : step(ST, 0.46 - j * 0.003))); box(p, x + 2, 6, 9, 8, (i, j) => (i === 0 || j === 0 ? IR[1] : IR[2 + ((i * 3 + j * 5 + q + k) % 7 === 0 ? 2 : 0)])); for (let n = 0; n < 3; n++) p.set(x + 3 + n * 3, 17, [GR[5], YL[5], col('red')[4]][(n + q + k) % 3]); box(p, x + 3, 21, 7, 1, () => IR[1]); box(p, x + 5, 25, 3, 5, (i, j) => (j === 0 ? ST[6] : IR[3])); } }).outline(IR[0]);
/** a desk of the control room: a sloping board of dials under a screen */
const desk = q => pic(40, 34, p => { box(p, 2, 14, 36, 18, (i, j) => (j === 0 ? ST[6] : j < 6 ? step(ST, 0.62 - i * 0.004) : j > 15 ? ST[1] : ST[i > 31 ? 2 : 3])); for (let n = 0; n < 7; n++) p.set(5 + n * 5, 17, [GR[5], col('red')[4], YL[5], BL[5]][(n + q) % 4]); for (let n = 0; n < 5; n++) box(p, 6 + n * 6, 23, 3, 3, (i, j) => IR[i + j === 0 ? 5 : 2]);
  box(p, 8, 1, 24, 13, (i, j) => (i === 0 || j === 0 || i === 23 || j === 12 ? IR[1] : (Math.round(Math.sin((i + q * 5) * 0.55) * 3 + 6) === j ? col('aqua')[6] : j % 4 === 0 || i % 6 === 0 ? col('aqua')[1] : col('aqua')[0]))); }).outline(IR[0]);
const pump = pic(44, 46, p => { cyl(p, 15, 22, 40, 12, ST, { cap: 0.3 }); cyl(p, 15, 12, 22, 5, IR, { cap: 0.3 }); box(p, 22, 28, 20, 6, (i, j) => step(IR, 0.7 - j * 0.09)); cyl(p, 36, 30, 41, 6, IR, { cap: 0.3 }); for (let a = 0; a < 16; a++) { const t = a / 16 * 6.283; p.set(Math.round(15 + Math.cos(t) * 7), Math.round(7 + Math.sin(t) * 3.4), col('red')[a % 4 ? 4 : 5]); } box(p, 9, 7, 13, 1, () => col('red')[3]); box(p, 14, 6, 2, 6, () => IR[4]); }).outline(IR[0]);
const MADE = { tank: () => PROPS.tank(IR, ST), pylon: () => PROPS.pylon(IR, CN), coil: q => PROPS.coil(IR, blend(col('rust'), col('orange'), 0.4 + (q % 2) * 0.1)), trafo: () => trafo, dynamo, gear, desk, pump: () => pump, crate: () => crate(14, 13, 's'), crate2: () => crate(15, 15, 's'), barrel: () => barrel() };
// ---------------- the ground and the walls
const slab = MAT.slab(CN, 5, 40), plate = MAT.plate(ST, 3, 24), stain = (x, y) => (nz(x, y, 46, 12) > 0.66 ? -0.07 : 0) + (nz(x, y, 9, 4) - 0.5) * 0.05;
const floor = (x, y, d) => { const c = slab(x, y), k = stain(x, y); return d < 2 ? CN[2] : k < -0.04 ? mix(c, CN[1], 0.3) : c; };
const walkway = (x, y, d) => (d < 1.5 ? IR[2] : d < 3 ? YL[(Math.floor((x + y) / 4) & 1) ? 4 : 1] : plate(x, y));   // the galleries: steel plates inside a warning stripe
const worn = (x, y, d) => mix(floor(x, y, 9), CN[5], 0.34 * clamp((d - 1) / 5, 0, 1));
const dark = (x, y) => step(V, 0.12 + nz(x, y, 60, 3) * 0.08), top = (x, y, d) => (d < 2 ? CN[5] : step(CN, 0.34 + (nz(x, y, 24, 7) - 0.5) * 0.1));
// the walls: poured concrete in panels under a lit coping, a pipe along them, rust running down from its brackets
const wall = (u, v) => { const a = ((u % 44) + 44) % 44, b = ((u % 88) + 88) % 88; if (v < 2) return CN[6 - v]; if (v >= 8 && v <= 12) return b < 3 ? IR[v === 8 ? 5 : 2] : step(blend(col('rust'), IR, 0.5), 0.86 - (v - 8) * 0.15); if (v === 13) return CN[1];
  if (v > 13 && b < 3 && v < 30 + rand(Math.floor(u / 88), 2, 5) * 30) return mix(CN[3], col('rust')[3], 0.5); if (a < 1) return CN[1]; return step(CN, 0.47 + (a < 2 ? 0.1 : 0) + (nz(u, v, 30, 3) - 0.5) * 0.12 - Math.min(v, 60) * 0.0022 - (v % 22 === 21 ? 0.1 : 0)); };
// the gates' pictures and the pressed button, in the plant's look (the game draws them: ui/screens/TownLobby.tsx)
const CHARS = new URL('../../../client/public/town/chars/', import.meta.url).pathname;
const BW = 14, BH = 14, bolt = R => { const n = 4, p = new Pic(BW * n, BH); for (let f = 0; f < n; f++) { let x = 6.5; for (let y = 0; y < BH; y++) { x = y === 0 || y === BH - 1 ? 6.5 : clamp(x + (rand(y, f, 7) - 0.5) * 4.4 + (6.5 - x) * 0.25, 3.5, 9.5); const X = f * BW + Math.round(x);
  for (let i = -3; i <= 3; i++) { const a = Math.abs(i); if (a === 3 && rand(y, f * 7 + i, 9) > 0.5) continue; p.set(X + i, y, a === 0 ? 0xffffffff : a === 1 ? R[6] : a === 2 ? R[4] : R[3]); } if (rand(y, f, 11) > 0.8) p.set(f * BW + 1 + Math.floor(rand(y, f, 13) * 12), y, R[6]); } } return p; };
const padPic = (R, down) => (i, j) => { const e = i === 0 || j === 0 || i === 11 || j === 9, r = Math.hypot(i - 5.5, (j - 4.2) * 1.25); return e ? IR[1] : down ? (j === 1 || i === 1 ? IR[1] : r < 2.7 && r > 1.5 ? ST[1] : ST[2]) : j === 8 ? R[1] : j === 1 || i === 1 ? R[6] : r < 2.7 && r > 1.5 ? R[2] : R[4]; };
const writeChars = () => { const meta = JSON.parse(readFileSync(CHARS + 'chars.json', 'utf8')); for (const [c, R] of Object.entries(LIT)) { writeFileSync(`${CHARS}nm_beam_${c}.png`, png(bolt(R))); meta[`nm_beam_${c}`] = { w: BW, h: BH, frames: 4, loop: 80 }; }
  writeFileSync(CHARS + 'nm_button.png', png(pic(16, 16, p => box(p, 2, 3, 12, 10, padPic(ST, 1))))); meta.nm_button = { w: 16, h: 16, frames: 1 }; writeFileSync(CHARS + 'chars.json', JSON.stringify(meta).replace(/":/g, '": ').replace(/,"/g, ', "'));
  writeFileSync(new URL('../../../client/src/data/newmauville.json', import.meta.url), JSON.stringify({ beams: BEAMS, buttons: BUTTONS, start: START })); };
if (process.argv.includes('--plan')) { const ru = '   ' + Array.from({ length: W }, (_, i) => i % 10).join(''), mark = {}; for (const [c, v] of Object.entries(BEAMS)) for (const [x, y] of v) mark[x + ',' + y] = mark[x + ',' + (y + 1)] = c[0].toUpperCase(); for (const [c, v] of Object.entries(BUTTONS)) for (const [x, y] of v) mark[x + ',' + y] = c[0]; for (const p of Object.values(FIND)) mark[p + ''] = '*';
  console.log(ru); s.d.forEach((r, y) => console.log(String(y).padStart(2) + ' ' + r.map((c, x) => mark[x + ',' + y] ?? (s.walk[y][x] === '1' ? (c === '.' ? ' ' : c) : c === '#' || c === 'W' ? String(s.z.at(x, y)) : c === '.' || c === '=' ? 'x' : c)).join(''))); console.log(ru); }
else { writeChars(); land('newmauville', { sketch: s, title: '뉴보라 발전소', outdoor: false, seed: 61, wet: '~', fish: 0, round: 3, rough: 0.04, soft: 2, cliff: { R: CN, f: wall }, sky: [10, 11, 15], json: () => ({ gloom: 0.52, keep }),
  of: { '.': 'floor', s: 'floor', '/': 'floor', '=': 'walk', H: 'walk', '#': 'dark', W: 'cap', '~': 'race' },
  mat: { floor: { level: 2, R: CN, f: floor, rim: 0, hard: 1, face: CN, drop: { race: 3 } }, walk: { level: 2.05, R: ST, f: walkway, rim: 0, hard: 1, face: CN, drop: { race: 3 } }, path: { level: 2.02, R: CN, f: worn, rim: 0, soft: 5, face: CN },
    dark: { level: 2.2, R: V, f: (x, y, d) => (d < 9 && d > 0 ? top(x, y, d) : dark(x, y)), rim: 0, hard: 1, face: CN }, cap: { level: 2.15, R: CN, f: top, rim: 0, hard: 1, face: CN }, race: { level: 0, wet: 1, alone: 1, R: WT, soft: 2, f: water(WT, { shallow: 3, deep: 9, bed: IR[3] }) } },
  put: { s: sign,
    '.': (S, x, y, a, b, n, r) => { if (r.next() < 0.02) S.put(N.rock(CN, 6, 5, b % 5), x + 3, y + 12, { shade: 0.3 }); },
    '~': (S, x, y, a, b, n, r) => { const q = r.next(); if (q < 0.07) S.fx.push(['glint', x + 8, y + 8, S.zb(x + 8, y + 8) + 1]); } },
  after: S => { const at = (x, y) => [S.px(x) + 8, S.py(y)], z3 = 3 * 28;
    // the culvert the water comes out of, and the ladder up to the dig
    { const g = P.gate(58, 46, CN); S.put(g, S.px(CH) + 24 - g.w / 2, S.py(6) + 2, { shade: 0, tall: 1, z: z3, thin: 1 }); S.put(ladder, S.px(25) + 2, S.py(6) + 3, { shade: 0, tall: 1, z: z3, thin: 1 }); S.lights.push([S.px(25) + 8, S.py(7), z3 + 30, 70, 0.5, 0]); }
    for (const [k, x, y] of STUFF) { const p = MADE[k](x + y), [cx, py] = at(x, y); S.put(p, cx - p.w / 2, py + 14, { shade: 0.4 });
      if (k === 'coil') { S.fx.push(['spark', cx, py + 4, S.zb(cx, py + 8) + 38, 0.8]); S.lights.push([cx, py + 8, S.zb(cx, py + 8) + 30, 46, 0.42, 0]); }
      if (k === 'dynamo') { S.fx.push(['spark', cx + 6, py + 4, S.zb(cx, py + 8) + 34, 0.6]); S.lights.push([cx, py + 12, S.zb(cx, py + 8) + 22, 60, 0.5, 1]); }
      if (k === 'desk') S.lights.push([cx, py + 10, S.zb(cx, py + 8) + 24, 44, 0.42, 0]); if (k === 'gear') S.lights.push([cx, py + 12, S.zb(cx, py + 8) + 18, 40, 0.34, 1]); if (k === 'pump' || k === 'tank') S.fx.push(['steam', cx + 6, py + 2, S.zb(cx, py + 8) + 44, 0.7]); }
    // every gate's two posts, lamps of its colour; the buttons in the floor
    for (const [c, v] of Object.entries(BEAMS)) for (const [x, y] of v) { const p = post(LIT[c]), cx = S.px(x) + 8; S.put(p, cx - 4, S.py(y) + 3, { shade: 0.2, thin: 1 }); S.put(p, cx - 4, S.py(y + 2) + (x === CH + 1 ? -1 : 2), { shade: 0.2, thin: 1 }); }
    for (const [c, v] of Object.entries(BUTTONS)) for (const [x, y] of v) { const f = padPic(LIT[c], 0), x0 = S.px(x) + 2, y0 = S.py(y) + 3; for (let j = 0; j < 10; j++) for (let i = 0; i < 12; i++) S.ground.d[(y0 + j) * S.W + x0 + i] = f(i, j); }
    // the slopes: ribbed against slipping, a warning line down each side
    for (const q of s.ramps) for (let y = S.py(q.y) - 2; y < S.py(q.y + q.n) + 2; y++) for (let x = S.px(q.x); x < S.px(q.x + q.w); x++) { const i = y * S.W + x, e = x - S.px(q.x); if (e === 1 || e === q.w * 16 - 2) S.ground.d[i] = YL[(y >> 2) & 1 ? 4 : 1]; else if (e > 3 && e < q.w * 16 - 4 && y % 4 === 0) S.ground.d[i] = mix(S.ground.d[i], CN[1], 0.5); else if (e > 3 && e < q.w * 16 - 4 && y % 4 === 1) S.ground.d[i] = mix(S.ground.d[i], CN[6], 0.3); }
    // railings along the shelves' rims, open at the slopes; lamps on the walls
    const RAIL = [[14, [[2, 4], [11, 5], [19, 13], [35, 4], [44, 4]]], [25, [[2, 14], [19, 4], [28, 4], [35, 13]]], [35, [[2, 14], [19, 13], [35, 13]]]];
    for (const [row, runs] of RAIL) for (const [x, n] of runs) S.put(P.rail(n * 16, ST, 0, 16), S.px(x), S.py(row) + 12, { shade: 0, thin: 1 });
    for (const [x, y, L, k] of [[9, 6, 3, 1], [22, 6, 3, 1], [40, 6, 3, 0], [8, 15, 2, 1], [25, 15, 2, 0], [41, 15, 2, 1], [8, 26, 1, 1], [25, 26, 1, 1], [41, 26, 1, 0], [17, 21, 2, 0], [17, 31, 1, 0], [33, 13, 3, 1], [33, 24, 2, 1], [33, 34, 1, 1]]) S.lights.push([S.px(x) + 8, S.py(y) + 10, L * 28 + 20, 76, 0.5, k]); },
}); }
void rand; void mix;
