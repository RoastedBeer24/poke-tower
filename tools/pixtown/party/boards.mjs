// The boards' spaces: where each lies, what it is and where one goes on to. The stages (board_*.mjs) are drawn round these and the game reads them from client/src/data/partyboards.json, so picture and rules are one thing.
//   node tools/pixtown/party/boards.mjs        checks them and writes the JSON
// A way is laid through a few points and its spaces lie on it at even distances; its string says what they are, one letter a space:
//   . coin   - loss   i item   ! event   x duel   ? dare   S start          (a capital letter before it changes nothing; tags and shop places are given by number below)
import { writeFileSync } from 'fs';
const KIND = { '.': 'coin', '-': 'loss', i: 'item', '!': 'event', x: 'duel', '?': 'dare', S: 'start' };
const curve = (P, closed) => { const n = P.length, at = i => (closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]), out = []; for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; for (let k = 0; k < 24; k++) { const t = k / 24, f = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); out.push([f(0), f(1), f(2)]); } } out.push(closed ? out[0] : P[n - 1]); return out; };
const spread = (P, closed, n, ends) => { const c = curve(P.map(p => [p[0], p[1], p[2] ?? 0]), closed), L = [0]; for (let i = 1; i < c.length; i++) L.push(L[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1], (c[i][2] - c[i - 1][2]) * 0.6)); const T = L[L.length - 1], out = []; for (let k = 0; k < n; k++) { const want = closed ? T * k / n : ends ? T * k / (n - 1) : T * (k + 1) / (n + 1); let i = 1; while (i < L.length - 1 && L[i] < want) i++; const t = (want - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]); out.push([0, 1, 2].map(j => c[i - 1][j] + (c[i][j] - c[i - 1][j]) * t)); } return out; };
class Board {
  constructor(id) { this.id = id; this.s = []; this.gates = []; this.start = 0; }
  add([x, y, z], ch, tag) { const k = KIND[ch]; if (!k) throw new Error(`${this.id}: ${ch}?`); this.s.push({ x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2, ...(Math.abs(z) > 0.4 ? { z: Math.round(z) } : {}), k, to: [], ...(tag ? { tag } : {}) }); return this.s.length - 1; }
  /** a closed way; the first point is its first space */ ring(P, kinds) { const ids = spread(P, true, kinds.length).map((p, i) => this.add(p, kinds[i])); ids.forEach((a, i) => this.s[a].to.push(ids[(i + 1) % ids.length])); return ids; }
  /** an open one with spaces at both its ends */ line(P, kinds) { const ids = spread(P, false, kinds.length, true).map((p, i) => this.add(p, kinds[i])); ids.slice(1).forEach((b, i) => this.s[ids[i]].to.push(b)); return ids; }
  /** a way from one space to another through points; gate = its first step may be shut */ way(a, b, P, kinds, { tag, gate } = {}) { const q = i => [this.s[i].x, this.s[i].y, this.s[i].z ?? 0], ids = spread([q(a), ...P, q(b)], false, kinds.length).map((p, i) => this.add(p, kinds[i], tag)); const all = [a, ...ids, b]; all.slice(1).forEach((t, i) => this.s[all[i]].to.push(t)); if (gate !== undefined) this.gates.push([a, all[1], gate]); return ids; }
  tag(t, ...ids) { ids.forEach(i => { this.s[i].tag = t; }); return this; } shop(...ids) { ids.forEach(i => { this.s[i].shop = 1; }); return this; }
  near(i, l) { const a = this.s[i]; return l.reduce((b, j) => (Math.hypot(this.s[j].x - a.x, this.s[j].y - a.y) < Math.hypot(this.s[b].x - a.x, this.s[b].y - a.y) ? j : b), l[0]); }
}
export const BOARDS = {};
const make = (id, cam, f) => { const b = new Board(id); f(b); BOARDS[id] = { spaces: b.s, start: b.start, cam, gates: b.gates }; };

// 타워 광장 축제: round the square, with a market in the middle: in from the south-west, out to the north or the east. One of the three openings has a stall in it.
make('plaza', [0, 6, 640, 470], b => {
  const r = b.ring([[-226, 128], [-262, 40], [-236, -76], [-150, -146], [-20, -160], [118, -150], [222, -86], [256, 24], [216, 126], [104, 166], [-30, 172], [-138, 168]], 'S.ii-.!.-.xi..i!-.?.i..-i!.x.i-.');
  const hub = b.add([4, 6, 0], '!'), a = b.way(r[29], hub, [[-92, 104], [-60, 48]], '.i-', { gate: 0 }); b.way(hub, r[10], [[18, -50], [10, -110]], '.x', { gate: 1 }); b.way(hub, r[18], [[80, 2], [168, 18]], '?.i', { gate: 2 }); void a; b.shop(r[4], r[8], r[13], r[17], r[22], r[26], hub); });
/** how high 불꽃산's ridge lies: up at the west side, along, down at the east side (the spaces of the upper way and the rock itself, board_volcano.mjs) */
export const ridge = (x, y) => { const u = Math.max(0, Math.min(1, x < 0 ? (64 - y) / 140 : (34 - y) / 130)); return 30 * u * u * (3 - 2 * u); };
// 불꽃산: one common stretch in the south; then low along the lava (coins) or high over the ridge; they meet again on the far side
make('volcano', [0, 0, 660, 480], b => {
  const c = b.line([[-10, 176], [-104, 180], [-196, 158], [-262, 96]], 'Si.i.!-'), d = b.line([[262, 60], [252, 132], [180, 178], [84, 182]], '.i?-.x');
  b.s[d[5]].to.push(c[0]); const up = b.way(c[6], d[0], [[-286, 0], [-250, -90], [-150, -150], [0, -166], [150, -146], [246, -76]], '-.i.!-x.i-?i!.'), low = b.way(c[6], d[0], [[-178, 44], [-96, 22], [-20, 62], [70, 70], [150, 24], [206, 16]], '..i..!..?.i', { tag: 'low' }); low.forEach(i => { b.s[i].to2 = b.near(i, up); }); up.forEach(i => { const z = Math.round(ridge(b.s[i].x, b.s[i].y)); if (z) b.s[i].z = z; });
  b.shop(c[3], up[2], up[6], up[10], low[4], low[8], d[2]); });
// 뉴보라 발전소: a ring with two short cuts and one parting where only one of two rooms is open; the buttons lie on the ring
make('plant', [0, 0, 640, 470], b => {
  const r = b.ring([[-244, 150], [-258, 40], [-246, -90], [-190, -154], [-60, -160], [70, -158], [196, -152], [252, -80], [258, 40], [240, 140], [150, 168], [0, 170], [-150, 168]], 'S.i.-!i.x-.i.!i?-.i..-!ix..i-.');
  const hub = b.add([44, 22, 0], 'i'); b.way(r[3], hub, [[-150, 2], [-60, 12]], '.?.-', { gate: 0 }); b.way(hub, r[19], [[140, 44], [200, 58]], '..-', {}); b.way(r[8], hub, [[-92, -116], [-34, -84], [30, -52]], '-.i', { gate: 1 }); b.way(hub, r[25], [[58, 80], [34, 130]], '.!.', {});
  b.tag('button', r[2], r[7], r[12], r[17], r[23], r[28]); b.shop(r[4], r[9], r[13], r[16], r[20], r[24], r[27]); });
// 얼어붙은 호수: the shore all round and two ways over the ice
make('lake', [0, 0, 650, 470], b => {
  const r = b.ring([[-90, 172], [-206, 150], [-268, 66], [-262, -46], [-190, -126], [-70, -162], [70, -164], [196, -128], [264, -40], [262, 72], [190, 152], [60, 178]], 'S.i-.!i.x.-i..!i-?.i.-.!xi.-.i.');
  const hub = b.add([28, 0, 0], '!', 'ice'), I = { tag: 'ice' }, ice = [...b.way(r[4], hub, [[-150, 16], [-60, -8]], '.i..?', I), ...b.way(hub, r[18], [[100, -6], [160, -24]], '.i.', I), ...b.way(r[27], hub, [[110, 116], [70, 60]], '.-.', I), ...b.way(hub, r[12], [[16, -60], [-20, -112]], 'x.', I), hub]; for (const i of ice) b.s[i].to2 = b.near(i, r); b.shop(r[3], r[8], r[13], r[17], r[22], r[25], r[30]); });
// 해저: a ring; the current runs along its west and its east side and through the trench in the middle
make('sea', [0, 0, 650, 470], b => {
  const r = b.ring([[-20, 174], [-140, 166], [-240, 120], [-270, 20], [-236, -88], [-140, -148], [0, -140], [130, -156], [236, -100], [266, 10], [234, 116], [120, 168]], 'S.i.-.i!.x-.i.i!.?.-i.ix.-i!.i-');
  const t = b.way(r[13], r[29], [[-40, -84], [-64, 0], [-20, 80], [40, 124]], '.i.!..'), u = b.way(t[2], r[22], [[60, -10], [160, 10]], '?.i.'); b.tag('flow', r[5], r[6], r[7], r[8], r[9], r[20], r[21], r[22], r[23], r[24], ...t.slice(1, 5), ...u.slice(1, 3)); b.shop(r[3], r[11], r[14], r[17], r[26], t[5], r[7]); });
// 하늘기둥: from the foot up to the top over the clouds; at the top one is given a ribbon and is back at the foot
make('pillar', [0, -40, 640, 520], b => {
  const m = b.line([[-236, 176, 0], [-120, 182, 0], [20, 178, 0], [150, 176, 4], [238, 146, 20], [226, 92, 44], [110, 76, 56], [0, 78, 60], [-120, 70, 68], [-222, 40, 88], [-206, -14, 112], [-96, -28, 122], [20, -30, 126], [140, -44, 134], [190, -92, 158], [110, -124, 178], [0, -136, 190]], 'S.i.-i!.?i.-.!xii.-.!i?.-i.!i.');
  b.tag('top', m[m.length - 1]); b.s[m[m.length - 1]].to.push(m[0]); b.way(m[4], m[12], [[-20, 146, 14], [30, 122, 34]], '!-', {}); b.way(m[15], m[24], [[-150, 4, 104], [-40, 14, 120], [60, 4, 124]], '!.-!', {}); b.shop(m[3], m[8], m[11], m[16], m[20], m[23]); });

// where the shop stands beside its space: out of everybody's way, best behind it
const clear = (S, x, y) => { let b = 1e9; for (const s of S) for (const t of s.to) { const q = S[t], dx = q.x - s.x, dy = q.y - s.y, L = Math.hypot(dx, dy) || 1; if (L > 120) continue; const u = Math.max(0, Math.min(1, ((x - s.x) * dx + (y - s.y) * dy) / L / L)); b = Math.min(b, Math.hypot(x - s.x - dx * u, y - s.y - dy * u)); } return b; };
for (const B of Object.values(BOARDS)) for (const s of B.spaces) if (s.shop) { let best = null, v = -1e9; for (let k = 0; k < 16; k++) { const a = k / 16 * 6.2832, x = s.x + Math.cos(a) * 36, y = s.y + Math.sin(a) * 34, w = Math.min(36, clear(B.spaces, x, y)) - Math.sin(a) * 7; if (w > v) { v = w; best = [Math.round(x), Math.round(y)]; } } s.at = best; }

const isMain = process.argv[1]?.endsWith('boards.mjs');
for (const [id, B] of Object.entries(BOARDS)) { const S = B.spaces; let bad = 0; S.forEach((s, i) => { S.forEach((t, j) => { if (j <= i) return; const d = Math.hypot(s.x - t.x, s.y - t.y, ((s.z ?? 0) - (t.z ?? 0)) * 1.3); if (d < 30) { bad++; if (isMain) console.log(`  ${id}: ${i} and ${j} lie ${d.toFixed(0)} px apart`); } }); if (!s.to.length) throw new Error(`${id}: ${i} leads nowhere`); });
  const seen = new Set([B.start]), q = [B.start]; while (q.length) for (const t of S[q.shift()].to) if (!seen.has(t)) { seen.add(t); q.push(t); } if (seen.size !== S.length) throw new Error(`${id}: ${S.length - seen.size} spaces nobody comes to`);
  if (isMain) { const n = {}; S.forEach(s => { n[s.k] = (n[s.k] ?? 0) + 1; }); console.log(id, S.length, JSON.stringify(n), 'shops', S.filter(s => s.shop).length, bad ? `TOO NEAR ${bad}` : ''); } }
if (isMain) { writeFileSync(new URL('../../../client/src/data/partyboards.json', import.meta.url), JSON.stringify(BOARDS)); }
