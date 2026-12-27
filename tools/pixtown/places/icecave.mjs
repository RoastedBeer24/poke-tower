// 얼음 동굴: a cavern under the snowfield whose floor is one frozen lake. You come in on the south shore; two snowy bays lie east and west; far across the ice, under a frozen fall, a ledge holds the day's find.
// A step onto the ice slides on until a rock, the shore or a bare patch stops it: the rocks and patches are laid by a search (below) that keeps the ledge several slides away and never leaves you stranded.
import { blend, clamp, col, land, MAT, mix, N, nz, P, rand, step } from '../land.mjs'; import { Sketch } from '../design.mjs';
const IC = blend(col('ice'), col('sky'), 0.25), SN = blend(col('snow'), col('ice'), 0.2), RK = blend(col('slate'), col('ice'), 0.3), RK2 = blend(col('stone'), col('ice'), 0.35), V = blend(col('night'), col('coal'), 0.5), CR = blend(col('ice'), col('white'), 0.35);
const W = 40, H = 36, s = new Sketch(W, H, '#', { open: '.o~', wall: '#', deep: 1 }), cx = 20, cy = 18;
s.blob('~', cx, cy, 15.4, 11.6, { rough: 0.16, seed: 3 });
// the shores: the south bank you come in on, a bay west and east; the ledge in the north
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.at(x, y) === '~' && y >= 26) s.set(x, y, '.');
s.blob('.', 6.5, 21, 3.4, 4.6, { on: '~', seed: 4 }).blob('.', 33.5, 20, 3.4, 4.8, { on: '~', seed: 5 }).rect('.', 17, 29, 6, 5).rect('#', 0, 4, 40, 3, '~').rect('.', 18, 4, 4, 3).rect('~', 15, 7, 10, 1, '#.');
for (let x = 0; x < W; x++) { let top = H; for (let y = 0; y < H; y++) if (s.at(x, y) !== '#') { top = y; break; } for (let y = 0; y < Math.min(top, cy + 1); y++) s.z.set(x, y, 2); }
s.tidy(); s.way(19, 34, 'asdal/snowfield', 2, 'up').way(20, 34, 'asdal/snowfield', 3, 'up'); s.rect('.', 19, 33, 2, 2); s.spawn = { x: 19, y: 33 };
// ---- the sliding puzzle: rest cells and what one press does (ui/screens/Town.tsx slides by the same rule)
const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]], open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && '.o~'.includes(s.d[y][x]) && !s.solid.has(`${x},${y}`), ice = (x, y) => s.d[y][x] === '~', warp = (x, y) => s.warps.some(v => v.x === x && v.y === y);
const press = (x, y, [i, j]) => { if (!open(x + i, y + j)) return null; let n = 0; x += i; y += j; while (ice(x, y) && open(x + i, y + j) && !warp(x + i, y + j)) { x += i; y += j; n++; } return [x, y, n || ice(x, y) ? 1 : 0]; };
const solve = (from, to) => { const k = (x, y) => y * W + x, cost = new Map([[k(...from), 0]]), q = [from], next = new Map(); for (let h = 0; h < q.length; h++) { const [x, y] = q[h], c = cost.get(k(x, y)), out = []; for (const d of DIR) { const r = press(x, y, d); if (!r) continue; out.push(k(r[0], r[1])); const c2 = c + r[2]; if (!cost.has(k(r[0], r[1])) || cost.get(k(r[0], r[1])) > c2) { cost.set(k(r[0], r[1]), c2); q.push([r[0], r[1]]); } } next.set(k(x, y), out); }
  const back = new Map(); for (const [a, l] of next) for (const b of l) (back.get(b) ?? back.set(b, []).get(b)).push(a); const home = new Set([k(...from)]), st = [k(...from)]; while (st.length) for (const a of back.get(st.pop()) ?? []) if (!home.has(a)) { home.add(a); st.push(a); }
  let bare = 0, lost = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (open(x, y) && !ice(x, y) && !cost.has(k(x, y))) bare++; for (const a of cost.keys()) if (!home.has(a)) lost++; return { slides: cost.get(k(...to)) ?? -1, bare, lost }; };
// a ridge of fallen ice shuts the ledge off from the south: the only way in is along the channel behind it, where one block stops the slide under the ledge
for (let x = 16; x < 24; x++) s.set(x, 8, x % 3 === 1 ? 'c' : 'k'); s.set(21, 7, 'k');
const START = [19, 32], GOAL = [20, 5], lake = []; for (let y = 9; y < 26; y++) for (let x = 0; x < W; x++) if (s.d[y][x] === '~') lake.push([x, y]);
const keep = s.d.map(r => [...r]), lay = seed => { for (let y = 0; y < H; y++) s.d[y] = [...keep[y]]; const used = [], pick = (n, c, far) => { for (let i = 0, t = 0; i < n && t < 400; t++) { const [x, y] = lake[Math.floor(rand(seed, t, c.charCodeAt(0)) * lake.length)]; if (used.some(u => Math.abs(u[0] - x) + Math.abs(u[1] - y) < far)) continue; used.push([x, y]); s.d[y][x] = c; i++; } }; pick(5, 'o', 5); pick(17, 'k', 2); pick(4, 'c', 4); return solve(START, GOAL); };
// the layout in use (found by `node places/icecave.mjs --search`: the seeds whose ledge lies 8-14 slides away, with every bare patch in reach and no stop you can't get home from)
const SEED = 18989, ok = r => r.slides >= 8 && r.slides <= 14 && !r.bare && !r.lost;
if (process.argv.includes('--search')) { for (let seed = 1; seed < 60000; seed++) { const r = lay(seed); if (ok(r)) console.log(`seed ${seed}: ${r.slides} slides`); } process.exit(0); }
{ const r = lay(SEED); if (!ok(r)) throw new Error(`icecave: the layout of seed ${SEED} reads ${JSON.stringify(r)} now (the cavern changed?): run --search and pick another`); console.log(`ice puzzle: ${r.slides} slides to the ledge`); }
s.spots = { deep: [20, 5], shore: [19, 30], west: [6, 21], east: [33, 20] }; s.finish();
{ const r = solve(START, GOAL); if (!ok(r)) throw new Error(`icecave: after the walls were shut the puzzle reads ${JSON.stringify(r)}`); }
const [ML, MT] = [11, 13], iceM = MAT.ice(IC, 4), snowM = MAT.snow(SN, 3);
// the lake: milky blue ice with long cracks and the scratches of whoever slid here; darker where it is deep
const lakeF = (x, y, d) => { const c = iceM(x, y), deep = clamp((d - 10) / 60, 0, 1), sc = Math.abs(((x * 0.9 + y * 0.35 + nz(x, y, 60, 4) * 26) % 37) - 18) < 0.6 && nz(x, y, 50, 9) > 0.56; return d < 2 ? IC[6] : sc ? IC[6] : mix(c, IC[2], deep * 0.3); };
const bareF = (g => (x, y, d) => { const c = mix(g(x, y), SN[5], 0.42); return nz(x, y, 14, 6) > 0.42 ? SN[6] : d < 2 ? RK[3] : c; })(MAT.cobble(RK, 5)), dark = (x, y) => step(V, 0.12 + nz(x, y, 60, 3) * 0.08);
if (process.argv.includes('--plan')) console.log(s.text()); else land('icecave', { sketch: s, title: '얼음 동굴', outdoor: false, seed: 31, wet: '', fish: 0, cliff: { R: RK2, tex: { sy: 1.3, band: 0.5 } }, sky: [8, 12, 22], json: D => ({ gloom: 0.5, ice: D.rows(c => c === '~'), keep: D.rows((c, x, y) => y < 8) }),
  of: { '.': 'snow', '~': 'lake', o: 'bare', k: 'lake', c: 'lake', '#': 'dark' },
  mat: { snow: { level: 2, R: SN, soft: 6, f: (x, y, d) => (d < 3 ? mix(snowM(x, y), IC[5], 0.5) : snowM(x, y)), rim: 0, face: RK2 }, bare: { level: 2, R: RK, hard: 1, f: bareF, rim: 0, face: RK }, lake: { level: 1.9, R: IC, soft: 5, f: lakeF, rim: 0, drop: { snow: 3, bare: 2, dark: 0 } }, dark: { level: 2.2, R: V, f: dark, rim: 0, hard: 1, face: V } },
  put: {
    '.': (S, x, y, a, b, n, r) => { const q = r.next(); if (q < 0.05) S.put(N.rock(blend(RK2, IC, 0.3), 9 + Math.floor(r.next() * 2) * 3, 7, b % 5, 'snow'), x + 2, y + 12, { shade: 0.3 }); else if (q < 0.075) S.put(P.crystal(CR, 9, 11, a + b), x + 2, y + 12, { shade: 0 }); },
    '~': (S, x, y, a, b, n, r) => { if (r.next() < 0.045) S.fx.push(['glint', x + 8, y + 8, 2]); },
    '#': (S, x, y, a, b, n, r) => { if (S.D.z.at(a, b) === 0 && S.D.at(a, b - 1) !== '#' && r.next() < 0.3) S.put(P.crystal(CR, 14, 16 + Math.floor(r.next() * 3) * 4, a * 7 + b), x, y + 9, { shade: 0.2 }); } },
  // the rocks and crystals of the puzzle stand by hand, each inside its own cell: what you see is exactly what stops you
  after: S => { for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { const c = S.D.at(a, b), x = S.px(a), y = S.py(b); if (c === 'k') { const p = N.rock(blend(RK2, IC, 0.45), 17 + ((a * 3 + b) % 3) * 2, 15 + ((a + b) % 2) * 3, 1 + ((a + b) % 5), 'snow'); S.put(p, x + 8 - p.w / 2, y + 14); } else if (c === 'c') { const p = P.crystal(CR, 17, 26 + ((a + b) % 3) * 5, a + b); S.put(p, x + 8 - p.w / 2, y + 14, { shade: 0.3 }); S.lights.push([x + 8, y + 2, 14, 40, 0.5, 0]); S.fx.push(['glint', x + 8, y + 2, 18]); } }
    for (const [x, w] of [[14, 20], [25, 22], [12, 16], [27, 14]]) S.put(P.crystal(CR, w, 30, x), S.px(x) - 2, S.py(4) + 6, { shade: 0.3 }); S.lights.push([S.px(20), S.py(5), 20, 80, 0.5, 0], [S.px(19) + 16, S.py(33), 8, 70, 0.45, 0]); for (const x of [18, 20, 22]) S.fx.push(['glint', S.px(x), S.py(3) + 6, 34]); } });
void mix; void rand;
