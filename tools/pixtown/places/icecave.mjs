// 얼음 동굴, laid out for the low camera (2026-12: steps of one tile): a cavern under the snowfield whose floor is one frozen lake with straight shores. You come in on the south bank; two snowy bays lie east and west; far across the ice,
// behind a ridge of fallen ice and under a frozen fall, a ledge holds the day's find. A step onto the ice slides on until a rock, the shore or a bare patch stops it: the rocks and patches are laid by a search (below) that keeps the
// ledge several slides away and never leaves you stranded.
import { blend, clamp, col, land, MAT, mix, N, nz, rand, step } from '../land.mjs'; import { Sketch } from '../design.mjs'; import * as C from '../cave.mjs';
const IC = blend(col('ice'), col('sky'), 0.25), SN = blend(col('snow'), col('ice'), 0.2), RK = blend(col('slate'), col('ice'), 0.3), RK2 = blend(col('stone'), col('ice'), 0.35), CR = blend(col('ice'), col('white'), 0.35), DARK = mix(col('night')[0], 0xff000000, 0.72);
const W = 42, H = 37, s = new Sketch(W, H, '#', { open: '.o~', wall: '#', deep: 1, cave: 1 }), F = C.floor(s, 1); s.tile = true;
F('~', 6, 9, 30, 19, 4); F('.', 12, 26, 18, 5, 2); F('.', 19, 30, 4, 7); F('.', 3, 15, 6, 9, 1); F('.', 33, 14, 6, 9, 1); F('~', 15, 8, 12, 1); F('.', 19, 5, 4, 3);
s.way(20, 36, 'asdal/snowfield', 2, 'up').way(21, 36, 'asdal/snowfield', 3, 'up').way(19, 36, 'asdal/snowfield', 2, 'up').way(22, 36, 'asdal/snowfield', 3, 'up'); s.spawn = { x: 20, y: 35 };
// ---- the sliding puzzle: rest cells and what one press does (ui/screens/Town.tsx slides by the same rule)
const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]], open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && '.o~'.includes(s.d[y][x]) && !s.solid.has(`${x},${y}`), ice = (x, y) => s.d[y][x] === '~', warp = (x, y) => s.warps.some(v => v.x === x && v.y === y);
const press = (x, y, [i, j]) => { if (!open(x + i, y + j)) return null; let n = 0; x += i; y += j; while (ice(x, y) && open(x + i, y + j) && !warp(x + i, y + j)) { x += i; y += j; n++; } return [x, y, n || ice(x, y) ? 1 : 0]; };
const solve = (from, to) => { const k = (x, y) => y * W + x, cost = new Map([[k(...from), 0]]), q = [from], next = new Map(); for (let h = 0; h < q.length; h++) { const [x, y] = q[h], c = cost.get(k(x, y)), out = []; for (const d of DIR) { const r = press(x, y, d); if (!r) continue; out.push(k(r[0], r[1])); const c2 = c + r[2]; if (!cost.has(k(r[0], r[1])) || cost.get(k(r[0], r[1])) > c2) { cost.set(k(r[0], r[1]), c2); q.push([r[0], r[1]]); } } next.set(k(x, y), out); }
  const back = new Map(); for (const [a, l] of next) for (const b of l) (back.get(b) ?? back.set(b, []).get(b)).push(a); const home = new Set([k(...from)]), st = [k(...from)]; while (st.length) for (const a of back.get(st.pop()) ?? []) if (!home.has(a)) { home.add(a); st.push(a); }
  let bare = 0, lost = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (open(x, y) && !ice(x, y) && !cost.has(k(x, y))) bare++; for (const a of cost.keys()) if (!home.has(a)) lost++; return { slides: cost.get(k(...to)) ?? -1, bare, lost }; };
// a ridge of fallen ice shuts the ledge off from the south: the only way in is along the channel behind it, where one block stops the slide under the ledge
for (let x = 16; x < 26; x++) s.set(x, 9, x % 3 === 1 ? 'c' : 'k'); s.set(22, 8, 'k');
const START = [20, 34], GOAL = [20, 6], lake = []; for (let y = 10; y < 26; y++) for (let x = 0; x < W; x++) if (s.d[y][x] === '~') lake.push([x, y]);
const keep = s.d.map(r => [...r]), lay = seed => { for (let y = 0; y < H; y++) s.d[y] = [...keep[y]]; const used = [], pick = (n, c, far) => { for (let i = 0, t = 0; i < n && t < 400; t++) { const [x, y] = lake[Math.floor(rand(seed, t, c.charCodeAt(0)) * lake.length)]; if (used.some(u => Math.abs(u[0] - x) + Math.abs(u[1] - y) < far)) continue; used.push([x, y]); s.d[y][x] = c; i++; } }; pick(5, 'o', 5); pick(17, 'k', 2); pick(4, 'c', 4); return solve(START, GOAL); };
// the layout in use (found by `node places/icecave.mjs --search`: the seeds whose ledge lies 8-14 slides away, with every bare patch in reach and no stop you can't get home from)
const SEED = 2956, ok = r => r.slides >= 8 && r.slides <= 14 && !r.bare && !r.lost;
if (process.argv.includes('--search')) { for (let seed = 1; seed < 60000; seed++) { const r = lay(seed); if (ok(r)) console.log(`seed ${seed}: ${r.slides} slides`); } process.exit(0); }
{ const r = lay(SEED); if (!ok(r)) throw new Error(`icecave: the layout of seed ${SEED} reads ${JSON.stringify(r)} now (the cavern changed?): run --search and pick another`); console.log(`ice puzzle: ${r.slides} slides to the ledge`); }
s.spots = { deep: [20, 6], shore: [20, 29], west: [5, 19], east: [36, 18] };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ('kc'.includes(s.d[y][x])) s.block(x, y); C.rock(s, { wall: '#' }); s.finish();
{ const r = solve(START, GOAL); if (!ok(r)) throw new Error(`icecave: after the walls were shut the puzzle reads ${JSON.stringify(r)}`); }
if (process.argv.includes('--plan')) { C.show(s); process.exit(0); }
const iceM = MAT.ice(IC, 4), snowM = MAT.snow(SN, 3);
// the lake: milky blue ice with long cracks and the scratches of whoever slid here; darker where it is deep
const lakeF = (x, y, d) => { const c = iceM(x, y), deep = clamp((d - 10) / 60, 0, 1), sc = Math.abs(((x * 0.9 + y * 0.35 + nz(x, y, 60, 4) * 26) % 37) - 18) < 0.6 && nz(x, y, 50, 9) > 0.56; return d < 2 ? IC[6] : sc ? IC[6] : mix(c, IC[2], deep * 0.3); };
const bareF = (g => (x, y, d) => { const c = mix(g(x, y), SN[5], 0.42); return nz(x, y, 14, 6) > 0.42 ? SN[6] : d < 2 ? RK[3] : c; })(MAT.cobble(RK, 5)), M = C.massMat(RK2, DARK, (g => (x, y) => mix(g(x, y), SN[4], 0.5))(C.slate(RK2, 4))), low = (a, b) => [1, 2, 3, 4].some(k => s.isOpen(a, b - k));
land('icecave', { sketch: s, title: '얼음 동굴', outdoor: false, seed: 31, thinOk: '~' /* the slides are the puzzle */, wet: '', fish: 0, cliff: { R: RK2, tex: { sy: 1.3, band: 0.5 }, skip: C.unseen(s) }, sky: [8, 12, 22], json: D => ({ gloom: 0.5, ice: D.rows(c => c === '~'), keep: D.rows((c, x, y) => y < 9) }),
  of: { '.': 'snow', '~': 'lake', o: 'bare', k: 'lake', c: 'lake', '#': 'rock', X: 'mass' },
  mat: { snow: { level: 2, R: SN, soft: 4, f: (x, y, d) => (d < 3 ? mix(snowM(x, y), IC[5], 0.5) : snowM(x, y)), rim: 0, face: RK2 }, bare: { level: 2, R: RK, hard: 1, f: bareF, rim: 0, face: RK }, lake: { level: 1.9, R: IC, soft: 3, f: lakeF, rim: 0, drop: { snow: 3, bare: 2 } }, ...M },
  put: {
    '.': (S, x, y, a, b, n, r) => { if (!S.D.isOpen(a, b)) return; const q = r.next(); if (q < 0.04) S.put(N.rock(blend(RK2, IC, 0.3), 9 + Math.floor(r.next() * 2) * 3, 7, b % 5, 'snow'), x + 2, y + 12, { shade: 0.3 }); },
    '~': (S, x, y, a, b, n, r) => { if (r.next() < 0.045) S.fx.push(['glint', x + 8, y + 8, 30]); },
    // the foot of the walls: snow-capped stones and ice where the floor ends without a face
    '#': (S, x, y, a, b, n, r) => { if (![[1, 0], [-1, 0], [0, -1]].some(([i, j]) => S.D.isOpen(a + i, b + j) && S.D.z.at(a + i, b + j) === S.D.z.at(a, b))) return; const q = r.next(); S.put(q < 0.24 ? C.prisms(CR, 15, low(a, b) ? 11 : 20, a * 3 + b, 4) : N.rock(blend(RK2, IC, 0.3), 17 + Math.floor(r.next() * 3) * 3, low(a, b) ? 8 : 12, 1 + ((a + b) % 5), 'snow'), x + r.range(-2, 1), y + 13); } },
  // the rocks and crystals of the puzzle stand by hand, each inside its own cell: what you see is exactly what stops you
  after: S => { for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { const c = S.D.at(a, b), x = S.px(a), y = S.py(b); if (c === 'k') { const p = N.rock(blend(RK2, IC, 0.45), 17 + ((a * 3 + b) % 3), 14 + ((a + b) % 2) * 2, 1 + ((a + b) % 5), 'snow'); S.put(p, x + 8 - p.w / 2, y + 14); } else if (c === 'c') { const p = C.prisms(CR, 17, 24 + ((a + b) % 3) * 3, a + b); S.put(p, x + 8 - p.w / 2, y + 14, { shade: 0.3 }); S.lights.push([x + 8, y + 12, 28 + 12, 36, 0.3, 0]); S.fx.push(['glint', x + 8, y + 2, 28 + 18]); } }
    S.lights.push([S.px(21), S.py(7), 28 + 14, 56, 0.14, 0], [S.px(21), S.py(35), 28 + 12, 56, 0.3, 0], [S.px(6), S.py(20), 28 + 10, 50, 0.24, 0], [S.px(36), S.py(19), 28 + 10, 50, 0.24, 0]); for (const x of [18, 20, 22]) S.fx.push(['glint', S.px(x), S.py(4) + 6, 28 + 34]); },
  solids: S => { C.icicles(S, CR); // the frozen fall behind the ledge: pillars of ice run together against the face
    for (let k = 0; k < 9; k++) { const x = S.px(19) + 4 + k * 7, r = 4.6 + rand(k, 3, 2) * 2.4, h = 84 - rand(k, 4, 2) * 10, m = new C.Mesh(), t = C.fillOf(28, 60, (i, j) => step(CR, clamp(0.72 + Math.sin(i * 0.9 + k) * 0.13 + (nz(i * 2, j * 0.4, 9, k) - 0.5) * 0.3 - j / 60 * 0.1, 0.1, 1))); m.lathe(t, 0, 0, [[r * 1.7, 0], [r * 1.1, 8], [r * 0.86, h * 0.5], [r * 1.15, h - 2], [r * 0.6, h + 2]], { n: 9 }); C.stand(m, x, S.py(5) + 3 - (k % 2) * 2, 28); } } });
void rand;
