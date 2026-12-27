// node tools/mazeplaces/build.mjs [room,...] -> client/public/maze/<room>.png (pits are left clear: the scene draws what flows there), <zone>_props.png, client/src/data/mazerooms.json
// One field decides both the picture and what stops you: a cell of 4 px is 0 ground, 1 rock, 2 pit (shots fly over it), 3 something standing on the ground.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { clamp, MAT, mix, nz, Pic, png, ramp, rand, Rng, step } from '../legendplaces/lib.mjs';
import { PROPS } from '../legendplaces/props.mjs';
import { C } from '../legendplaces/places.mjs';
import { MARK } from '../legendplaces/marks.mjs';
import { C2, ROOMS, ZONES } from './rooms.mjs';
const ROOT = new URL('../../client/', import.meta.url).pathname, OUT = ROOT + 'public/maze/', JSON_ = ROOT + 'src/data/mazerooms.json', W = 960, H = 704, G = 4, GW = W / G, GH = H / G;
const col = n => { const c = C2[n] ?? C[n]; if (!c) throw new Error('no colour ' + n); return ramp(...c); };
const sat = (c, k) => (0xff000000 | (clamp(((c >>> 16) & 255) * k, 0, 255) << 16) | (clamp(((c >>> 8) & 255) * k, 0, 255) << 8) | clamp((c & 255) * k, 0, 255)) >>> 0;
MAT.rock = (R, s) => (x, y) => { const v = nz(x * 1.9, y * 0.5, 15, s), w = nz(x, y, 9, s + 4); return step(R, 0.34 + (v - 0.5) * 0.7 + (w > 0.62 ? 0.12 : 0) - (Math.abs(v - 0.5) < 0.02 ? 0.18 : 0), x, y, 0.3); };
MAT.brush = (R, s) => (x, y) => step(R, 0.2 + (nz(x * 2.4, y, 9, s) - 0.5) * 0.8, x, y, 0.4);
// ---- shapes: a signed distance, inside < 0
const seg = (x, y, a, b, c, d) => { const p = c - a, q = d - b, t = clamp(((x - a) * p + (y - b) * q) / (p * p + q * q)); return Math.hypot(x - a - p * t, y - b - q * t); };
function shape(t) { const [k, ...n] = t.split(/\s+/), [a, b, c, d, r] = n.map(Number);
  if (k === 'e') return (x, y) => { const u = (x - a) / c, v = (y - b) / d, l = Math.hypot(u, v); return l < 1e-6 ? -Math.min(c, d) : (l - 1) * l / Math.hypot(u / c, v / d); };
  if (k === 'b') return (x, y) => { const p = Math.abs(x - (a + c) / 2) - (c - a) / 2 + r, q = Math.abs(y - (b + d) / 2) - (d - b) / 2 + r; return Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0) - r; };
  if (k === 'c') return (x, y) => seg(x, y, a, b, c, d) - r / 2; throw new Error('shape ' + t); }
const parse = s => s.split(',').map(q => { q = q.trim(); const m = q[0] === '-' || q[0] === '~' ? q[0] : '+'; return { m, f: shape(m === '+' ? q : q.slice(1).trim()) }; });
const things = s => (s ? s.split(',').map(q => { const [n, x, y] = q.trim().split(/\s+/); return [n, +x, +y]; }) : []);
function field(room, z, seed) { // per pixel: how deep in the ground (< 0), and which side of it one is on otherwise
  const L = parse(room.s), wob = z.wob, D = new Float32Array(W * H), K = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let g = 1e9, k = 1; const n = (nz(x, y, 44, seed) - 0.5) * wob + (nz(x, y, 13, seed + 5) - 0.5) * wob * 0.28; for (const { m, f } of L) { const d = f(x, y) + (m === '+' ? n : n * 0.45); if (m === '+') { if (d < g) g = d; if (g < 0) k = 0; } else if (-d > g) { g = -d; if (g >= 0) k = m === '-' ? 1 : 2; } } D[y * W + x] = g; K[y * W + x] = g < 0 ? 0 : k; }
  // the rim of the picture is always rock
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < 24 || y < 60 || x >= W - 24 || y >= H - 24) { K[y * W + x] = 1; D[y * W + x] = Math.max(D[y * W + x], 1); }
  return { D, K };
}
/** The grid, cleaned: only what one can walk to from the way in. */
function grid(K, obs, id) {
  const g = new Uint8Array(GW * GH); for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const n = [0, 0, 0]; for (let b = 0; b < G; b++) for (let a = 0; a < G; a++) n[K[(j * G + b) * W + i * G + a]]++; g[j * GW + i] = n[0] >= 8 ? 0 : n[2] > n[1] ? 2 : 1; }
  let sx = GW >> 1, sy = GH - 1; { const col = i => { for (let j = GH - 1; j > 0; j--) if (g[j * GW + i] === 0 && g[(j - 6) * GW + i] === 0) return j; return -1; }; let best = -1; for (const d of [0, -4, 4, -10, 10, -18, 18]) { const j = col((GW >> 1) + d); if (j > best + 3) { best = j; sx = (GW >> 1) + d; } } sy = best - 7; }
  for (const [, x, y, r] of obs) for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) if (((i + 0.5) * G - x) ** 2 + (((j + 0.5) * G - y) * 1.5) ** 2 < r * r && g[j * GW + i] === 0) g[j * GW + i] = 3;
  const wide = (i, j) => { for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (g[(j + b) * GW + i + a] !== 0) return false; return true; }; // room for a body of 9 px
  const seen = new Uint8Array(GW * GH), q = [sy * GW + sx]; if (!wide(sx, sy)) throw new Error(id + ': the way in is shut'); seen[q[0]] = 1; for (let n = 0; n < q.length; n++) { const i = q[n] % GW, j = (q[n] / GW) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = (j + b) * GW + i + a; if (!seen[m] && wide(i + a, j + b)) { seen[m] = 1; q.push(m); } } }
  let open = 0, lost = 0; const near = (i, j) => { for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (seen[(j + b) * GW + i + a]) return true; return false; };
  for (let j = 3; j < GH - 3; j++) for (let i = 3; i < GW - 3; i++) if (g[j * GW + i] === 0) { open++; if (!near(i, j)) { lost++; g[j * GW + i] = 1; } }
  if (lost / open > 0.04) throw new Error(`${id}: ${lost} of ${open} cells can't be reached`);
  const doors = []; for (const u of [0.32, 0.5, 0.68]) { let b = null; for (let d = -14; d <= 14; d++) { const i = Math.round(GW * u) + d; let j = 12; while (j < GH && !(seen[j * GW + i] && seen[(j + 2) * GW + i])) j++; const c = j * 1.2 + Math.abs(d) * 0.35; if (j < GH * 0.62 && (!b || c < b.c)) b = { c, x: i * G + 2, y: j * G + 10 }; } if (!b) throw new Error(id + ': no place for a door'); doors.push([b.x, b.y]); }
  if (doors.some((d, i) => i && d[0] - doors[i - 1][0] < 96)) throw new Error(id + ': doors too close ' + JSON.stringify(doors));
  return { g, start: [sx * G + 2, sy * G + 2], doors, open };
}
const rle = g => { const o = []; for (let i = 0; i < g.length;) { let n = 1; while (i + n < g.length && g[i + n] === g[i] && n < 64) n++; o.push((g[i] << 6) | (n - 1)); i += n; } return Buffer.from(o).toString('base64'); };
const quant = pic => { let st = 3; for (;;) { const seen = new Set(), z = pic.d.map(c => { if (!c) return 0; const f = s => Math.min(255, Math.round(((c >>> s) & 255) / st) * st); return (0xff000000 | (f(16) << 16) | (f(8) << 8) | f(0)) >>> 0; }); for (const c of z) seen.add(c); if (seen.size <= 256) { pic.d = z; return pic; } st++; } };

const sheets = {}; for (const [k, z] of Object.entries(ZONES)) {
  const names = [...new Set([...z.deco.split(' '), ...z.high.split(' '), ...z.low.split(' '), ...Object.values(ROOMS).filter(r => r.z === k).flatMap(r => things(r.o).map(q => q[0]))])], pics = names.map(n => { const [p, ...cs] = n.split('.'); if (!PROPS[p]) throw new Error('no picture ' + p); return PROPS[p](...cs.map(col)).crop(); });
  const sheet = new Pic(pics.reduce((s, p) => s + p.w, 0), Math.max(...pics.map(p => p.h))), cut = {}; let x0 = 0; names.forEach((n, i) => { sheet.put(pics[i], x0, 0); cut[n] = [x0, pics[i].w, pics[i].h, i]; x0 += pics[i].w; }); sheets[k] = { names, sheet, cut };
}
function build(id, seed) {
  const room = ROOMS[id], z = ZONES[room.z], { D, K } = field(room, z, seed), r = new Rng(seed + 40), S = sheets[room.z], obs = things(room.o).map(([n, x, y]) => [n, x, y, Math.max(9, S.cut[n][1] * 0.36)]);
  const { g, start, doors, open } = grid(K, obs, id), at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 1 : g[((y / G) | 0) * GW + ((x / G) | 0)]);
  for (let i = 0; i < W * H; i++) { const c = at(i % W, (i / W) | 0); if (K[i] === 0 && c === 1) K[i] = 1; } // what nobody can reach is rock
  const [m, c] = z.g.split('.'), [q, wh, wn] = z.i.split(' '), [m2, c2] = q.split('.'), [top, face] = z.wall.split(' ').map(s => s.split('.')), [tp, fc] = [MAT[top[0]](col(top[1]), seed + 3), MAT[face[0]](col(face[1]), seed + 6)], TR = col(top[1]), FR = col(face[1]), A = MAT[m](col(c), seed), B = MAT[m2](col(c2), seed + 7), dark = col(c)[1], edge = col(c2)[5], h = z.h;
  const mk = room.mark?.split('.'), mark = mk && MARK[mk[0]](seed), mcol = mk && col(mk[1]), str = mk ? +mk.slice(2).join('.') : 0, cx = 480, cy = room.k === 'rest' ? 370 : 380;
  // small things: on the ground by the walls, and what stands on the rock all round
  const spots = [], shade = new Float32Array(W * H).fill(1), free = (x, y, w) => spots.every(s => Math.hypot(s[1] - x, (s[2] - y) * 1.5) > (w + S.cut[s[0]][1]) * (s[3] ? 0.3 : 0.5)) && obs.every(o => Math.hypot(o[1] - x, (o[2] - y) * 1.4) > w * 0.5 + o[3] + 8);
  const deco = z.deco.split(' '), high = z.high.split(' '), low = z.low.split(' ');
  for (let t = 0; t < 900 && spots.length < (room.k === 'boss' ? 22 : 30); t++) { const x = r.range(40, W - 40), y = r.range(80, H - 40), d = D[((y | 0) * W + x) | 0], n = r.pick ? r.pick(deco) : deco[(r.next() * deco.length) | 0]; if (at(x, y) !== 0 || d > -7 || d < -44 - (r.next() < 0.12 ? 60 : 0) || doors.some(q => Math.hypot(q[0] - x, q[1] - y) < 44) || Math.hypot(start[0] - x, start[1] - y) < 40) continue; if (free(x, y, S.cut[n][1])) spots.push([n, x | 0, y | 0]); }
  const outer = []; for (let y = 56; y < H + 30; y += 5) for (let x = 6; x < W; x += 5) if ((y >= H || K[y * W + x] === 1) && (y >= H - 24 || D[Math.min(H - 1, y) * W + x] > 4)) outer.push([x, y]);
  for (let i = outer.length - 1; i > 0; i--) { const j = (r.next() * (i + 1)) | 0; [outer[i], outer[j]] = [outer[j], outer[i]]; }
  let left = Math.round(outer.length * 0.028 * z.thick) + 14;
  for (const [x, y] of outer) { if (left <= 0) break; const d = D[Math.min(H - 1, y) * W + x], south = (() => { for (let k = 8; k < 96; k += 8) if (at(x, y - k) === 0 || at(x, y - k) === 2) return k; return 0; })(), l = south ? low : high, n = l[(r.next() * l.length) | 0], [, w, ph] = S.cut[n]; if (south && ph > south + 7) continue; if (d > 150 && r.next() < 0.6) continue; if (z.near && (d > z.near || d < 9)) continue;
    // never over the ground at its sides, nor on a cliff's face
    if ([-w * 0.42, 0, w * 0.42].some(a => [0, h * 0.8].some(b => at(x + a, y + b) !== 1 && y + b < H)) || doors.some(p => Math.abs(p[0] - x) < 34 + w / 2 && y < p[1] + 4 && y > p[1] - 90)) continue; if (!free(x, y, w * (z.gap ?? 1))) continue; spots.push([n, x, y, 1]); left--; }
  for (const [n, x, y] of [...spots, ...obs]) { const R = S.cut[n][1] * 0.46; for (let j = -R * 0.5; j <= R * 0.5; j++) for (let i = -R; i <= R + 3; i++) if (((i - 2) / R) ** 2 + (j / (R * 0.42)) ** 2 < 1) { const a = Math.round(x + i), b = Math.round(y - 1 + j); if (a >= 0 && b >= 0 && a < W && b < H) shade[b * W + a] = 0.62; } }
  const pic = new Pic(W, H), solid = (x, y) => y < 0 || (y < H && x >= 0 && x < W && K[y * W + x] === 1), pit = (x, y) => y >= 0 && y < H && x >= 0 && x < W && K[y * W + x] === 2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, k = K[i]; let o;
    if (k === 2) { // what the ground's edge shows above the liquid
      let u = 0; for (let n = 1; n <= 12; n++) if (!pit(x, y - n)) { u = n; break; } if (!u) continue; o = u < 2 ? mix(col(c)[5], FR[4], 0.4) : sat(fc(x, y), u < 9 ? 0.92 - u * 0.04 : 0.5);
    } else if (k === 1) {
      let u = 0; for (let n = 1; n <= h; n++) if (!solid(x, y + n)) { u = n; break; }
      if (u) { const v = 1 - u / h, lipR = !solid(x + 1, y) || !solid(x - 1, y); o = sat(fc(x, y), 1.12 - v * 0.62 - (u < 3 ? 0.18 : 0)); if (u >= h - 1) o = FR[5]; else if (u >= h - 3) o = mix(o, FR[4], 0.6); if (lipR) o = mix(o, FR[1], 0.55); }
      else { const d = D[i]; o = tp(x, y); if (!solid(x, y - 1) || !solid(x - 1, y) || !solid(x + 1, y)) o = TR[1]; else if (!solid(x, y - 2) || !solid(x - 2, y) || !solid(x + 2, y)) o = mix(o, TR[5], 0.45); o = sat(o, clamp(1.02 - d / 190, 0.42, 1)); }
    } else {
      const d = D[i], n1 = nz(x, y, 60, seed + 8), w = wh === 'patch' ? (n1 - 0.5) * 190 : wh === 'inner' ? -d - +wn + (nz(x, y, 22, seed + 2) - 0.5) * 60 : d + +wn + (nz(x, y, 18, seed + 2) - 0.5) * 12; o = w > 0 ? B(x, y) : A(x, y); if (w > 0 && w < 1.6) o = mix(o, edge, 0.5); else if (w <= 0 && w > -2.6) o = mix(o, dark, 0.6);
      if (mark) { const P = (x - cx) * (room.k === 'rest' ? 1.4 : 1), Q = ((y - cy) / 0.68) * (room.k === 'rest' ? 1.4 : 1), far = clamp((0.9 - Math.hypot(P / 250, Q / 247)) * 5), e = far > 0 ? mark(P, Q) : 99, wear = nz(x, y, 13, seed + 3) > 0.3; if (far > 0) { if (e < 2.1 && wear) o = mix(o, mcol[4], str * 0.95 * far); else if (e < 3.6 && wear) o = mix(o, mcol[1], str * 0.45 * far); } }
      // the rock's shadow, and a darker foot all round
      let s = 1; for (let n = 1; n <= 9; n++) if (solid(x, y - n) || solid(x - (n >> 1), y - n)) { s = 0.6 + n * 0.035; break; } if (s === 1 && d > -10) s = 0.86 + (-d) * 0.014; const L = Math.hypot((x - 480) / 420, (y - 380) / 300) + (nz(x, y, 60, seed + 9) - 0.5) * 0.3; o = sat(o, s * (L < 0.5 ? 1.05 : L < 0.85 ? 1 : 0.93)); if (pit(x, y + 1) || pit(x + 1, y) || pit(x - 1, y)) o = mix(o, col(c)[6], 0.35);
    }
    pic.d[i] = sat(o, shade[i]);
  }
  writeFileSync(OUT + id + '.png', png(quant(pic)));
  const P = [...spots.map(s => [S.cut[s[0]][3], s[1], s[2]]), ...obs.map(o => [S.cut[o[0]][3], o[1], o[2]])].sort((a, b) => a[2] - b[2]);
  return { zone: room.z, kind: room.k, start, doors, open, grid: rle(g), props: P.flat() };
}
if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
const old = existsSync(JSON_) ? JSON.parse(readFileSync(JSON_, 'utf8')) : { rooms: {} }, only = process.argv[2]?.split(','), [part, of] = (process.env.PART ?? '0/1').split('/').map(Number), res = {};
Object.keys(ROOMS).forEach((k, n) => { if ((only && !only.includes(k)) || n % of !== part) return; res[k] = build(k, n + 11); });
if (process.env.PART) writeFileSync(process.env.OUTJ, JSON.stringify(res));
else { const J = process.env.PARTS ? Object.assign({}, ...process.env.PARTS.split(' ').map(f => JSON.parse(readFileSync(f, 'utf8')))) : res;
  for (const [k, s] of Object.entries(sheets)) writeFileSync(OUT + k + '_props.png', png(quant(s.sheet)));
  writeFileSync(JSON_, JSON.stringify({ w: W, h: H, cell: G, zones: Object.fromEntries(Object.entries(sheets).map(([k, s]) => [k, { sea: ZONES[k].sea, cut: s.names.map(n => s.cut[n].slice(0, 3)) }])), rooms: Object.fromEntries(Object.keys(ROOMS).filter(k => J[k] ?? old.rooms[k]).map(k => [k, J[k] ?? old.rooms[k]])) })); }
