// 모래 유적 보물찾기: a buried court in a sandstorm, one sees only what is near. Treasures lie under the sand; big ones take long to dig and their dust shows through the storm, so others come. The knack: now and then the wind drops for a moment and
// everything glints: whoever keeps two or three of those places in mind goes straight to them; else follow fresh footprints.
import { apart, bump, can, clamp, inBox, luck, move, pose, range, rnd, sec, seat, shove, tapB, tell, toward, walk, type Base, type Guy, type Input, type Mem, type MiniDef } from '../core';

/** what stands there (tools/pixtown/party/ruins.mjs builds the same): stumps of columns and boulders (x, y, r), low walls (x0, y0, x1, y1) */
export const STUMPS: readonly [number, number, number][] = [[-128, -84, 10], [128, -84, 10], [-46, -118, 10], [46, -118, 10], [-128, 92, 10], [128, 92, 10], [-46, 126, 10], [46, 126, 10], [-176, 6, 13], [176, 6, 13]];
export const WALLS: readonly [number, number, number, number][] = [[-106, -36, -64, -25], [64, -36, 106, -25], [-106, 34, -64, 45], [64, 34, 106, 45], [-15, -80, 15, -69], [-15, 80, 15, 91]];
export const BOX = [-190, -146, 190, 156] as const, SIGHT = 74, KING = { x: 0, y: 4 };
/** kinds: small, big, the king's; how many ticks of digging (of all who dig, together), what it is worth to whoever dug most, and to who helped */
export const NEED = [32, 150, 540] as const, WORTH = [1, 3, 5] as const, HELP = [0, 1, 2] as const;
const OPEN = sec(1.5), FULL = 8, DIGR = 17;
/** id, x, y, kind, then how long each seat has dug there */
export type Gem = number[];
export interface Ruins extends Base { gm: Gem[]; id: number; /** when the next one is buried */ nx: number; /** when the wind drops */ ll: number[]; /** footprints, seat by seat: x, y, tick / 4, ... */ tr: number[][]; /** holes left behind: x, y, tick */ ho: number[]; /** what each last found: kind, tick */ got: [number, number][]; /** can shove again from; digs in vain since */ cd: number[]; dg: number[]; king: number }
/** 0 = the storm, 1 = still air */
export const calm = (s: Ruins, n = s.n) => { for (const t of s.ll) { const u = n - t; if (u >= -14 && u < OPEN + 24) return clamp(Math.min((u + 14) / 14, (OPEN + 24 - u) / 24), 0, 1); } return 0; };
const int = (v: number) => Math.round(v) + 0; // never -0: a state goes through JSON
const free = (x: number, y: number, r: number) => STUMPS.every(([a, b, q]) => Math.hypot(x - a, y - b) > q + r) && WALLS.every(([a, b, c, d]) => x < a - r || x > c + r || y < b - r || y > d + r);
function bury(s: Ruins, kind: number) { let x = 0, y = 0; for (let i = 0; i < 40; i++) { x = int(range(s, BOX[0] + 16, BOX[2] - 16)); y = int(range(s, BOX[1] + 20, BOX[3] - 14)); if (free(x, y, 13) && Math.hypot(x - KING.x, y - KING.y) > 44 && s.gm.every(g => Math.hypot(g[1]! - x, g[2]! - y) > 58) && s.g.every(g => apart(g, { x, y }) > 52)) break; } s.gm.push([s.id++, x, y, kind, ...s.g.map(() => 0)]); }
function solid(g: Guy, r = 8) { for (const [x, y, q] of STUMPS) { const dx = g.x - x, dy = g.y - y, d = Math.hypot(dx, dy) || 0.01, m = q + r; if (d < m) { g.x = x + dx / d * m; g.y = y + dy / d * m; const v = (g.vx * dx + g.vy * dy) / d; if (v < 0) { g.vx -= dx / d * v; g.vy -= dy / d * v; } } } for (const [a, b, c, d] of WALLS) { const x0 = a - r, x1 = c + r, y0 = b - r * 0.7, y1 = d + r * 0.7; if (g.x <= x0 || g.x >= x1 || g.y <= y0 || g.y >= y1) continue; const l = [g.x - x0, x1 - g.x, g.y - y0, y1 - g.y], m = Math.min(...l), i = l.indexOf(m); if (i === 0) { g.x = x0; g.vx = Math.min(0, g.vx); } else if (i === 1) { g.x = x1; g.vx = Math.max(0, g.vx); } else if (i === 2) { g.y = y0; g.vy = Math.min(0, g.vy); } else { g.y = y1; g.vy = Math.max(0, g.vy); } } }
export const gemAt = (s: Ruins, g: Guy): Gem | null => { let b: Gem | null = null, q = 99; for (const m of s.gm) { const d = Math.hypot(m[1]! - g.x, m[2]! - g.y); if (d < (m[3] === 2 ? 30 : DIGR) && d < q) { q = d; b = m; } } return b; };
export const dug = (m: Gem) => m.slice(4).reduce((a, v) => a + v, 0);
const def: MiniDef<Ruins> = {
  id: 'ruins', name: '모래 유적 보물찾기', kind: 'ffa', secs: 62, goal: '모래에 묻힌 보물을 가장 많이 파내세요!',
  keys: { move: '걷기', a: '누르고 있으면 땅 파기', b: '밀치기' }, btn: { a: '파기', b: '밀치기' },
  tips: ['모래바람 때문에 가까운 곳만 보여요. 반짝이는 자리에서 파 보세요.', '가끔 바람이 멎으면 모든 보물이 반짝여요. 그때 자리를 외워 두세요!', '큰 보물은 3점이지만 오래 걸리고 먼지가 멀리서도 보여요. 함께 파면 거든 쪽도 1점!', '끝나기 전에 한가운데에서 왕의 보물(5점)이 솟아나요.'],
  init: b => { const s: Ruins = { ...b, gm: [], id: 0, nx: 0, ll: [], tr: b.g.map(() => []), ho: [], got: b.g.map(() => [0, -999]), cd: b.g.map(() => 0), dg: b.g.map(() => 0), king: b.lim - sec(17) }; seat(s, [{ x: -84, y: -62 }, { x: 84, y: 68 }, { x: 84, y: -62 }, { x: -84, y: 68 }]); let t = sec(5.5); while (t < s.king - sec(3)) { s.ll.push(Math.round(t)); t += sec(range(s, 9, 11)); } for (let i = 0; i < FULL; i++) bury(s, i % 3 === 0 ? 1 : 0); return s; },
  step: (s, I) => {
    if (s.gm.filter(m => m[3] !== 2).length < FULL && s.n >= s.nx) { bury(s, s.gm.filter(m => m[3] === 1).length < 3 && rnd(s) < 0.6 ? 1 : 0); s.nx = s.n + sec(1.3); }
    for (const t of s.ll) if (s.n === t) tell(s, 'calm'); else if (s.n === t + OPEN) tell(s, 'storm');
    if (s.n === s.king - sec(3)) tell(s, 'soon'); if (s.n === s.king) { s.gm.push([s.id++, KING.x, KING.y, 2, ...s.g.map(() => 0)]); tell(s, 'king'); }
    while (s.ho.length > 36) s.ho.splice(0, 3);
    s.g.forEach((g, k) => {
      const i = I[k]!, on = can(s, g), m = on && i.a ? gemAt(s, g) : null, dig = on && i.a;
      if (on && tapB(g, i) && s.n >= s.cd[k]!) { s.cd[k] = s.n + 54; const hit = shove(s, k, { v: 215, t: 22, foe: () => true, reach: 22 }); g.st = s.n + (hit.length ? 6 : 14); g.vx = Math.cos(g.f) * 90; g.vy = Math.sin(g.f) * 90; }
      walk(s, g, dig ? { ...i, x: i.x * 0.12, y: i.y * 0.12 } : i, { speed: 98, grip: 0.24 });
      if (dig) { if ((s.n - g.a0 > 17 && s.n >= g.st) || g.an === 'walk' || g.an === 'idle') pose(s, g, 'attack', true); const f = s.n % 13 === k * 3; if (f) tell(s, 'dig', k, g.x, g.y, m ? m[3]! : -1);
        if (m) { s.dg[k] = 0; m[4 + k]!++; if (dug(m) >= NEED[m[3]!]!) take(s, m); } else { s.dg[k]!++; if (s.dg[k]! === 34) { s.ho.push(int(g.x), int(g.y), s.n); tell(s, 'none', k, g.x, g.y); g.st = s.n + 10; s.dg[k] = 0; } } } else s.dg[k] = 0;
      move(g); solid(g); inBox(g, BOX[0], BOX[1], BOX[2], BOX[3]);
      const t = s.tr[k]!, l = t.length; if (!l || Math.hypot(t[l - 3]! - g.x, t[l - 2]! - g.y) > 13) t.push(int(g.x), int(g.y), s.n >> 2); while (t.length && t[2]! < (s.n >> 2) - 135) t.splice(0, 3); if (t.length > 180) t.splice(0, 3);
    });
    bump(s, 9, 0.5);
  },
  after: s => s.g.forEach(g => { g.vx *= 0.85; g.vy *= 0.85; move(g); if (s.n > s.end + 30) pose(s, g, 'idle'); }),
  bot: (s, me, lv, m: Mem): Input => {
    const g = s.g[me]!, o: Input = { x: 0, y: 0, a: false, b: false }; if (!can(s, g)) return o;
    // what it knows: what is near now, and what it kept from the last still moment (a weak one hardly anything)
    const open = calm(s) > 0.7; for (const t of s.gm) { const id = 'k' + t[0]; if (m[id]) continue; const d = Math.hypot(t[1]! - g.x, t[2]! - g.y); if (t[3] === 2 || d < SIGHT * 0.82 || (open && m['l' + t[0]] === undefined && (m['l' + t[0]] = luck(m)) < [0.06, 0.2, 0.5][lv]!)) m[id] = 1; else if (dug(t) > 0 && t[3]! > 0 && lv > 0 && d < 190) m[id] = 1; }
    if (m.thinkAt === undefined || s.n >= m.thinkAt || !s.gm.some(t => t[0] === m.go)) { m.thinkAt = s.n + [50, 30, 16][lv]! + luck(m) * 14; let best = -1, q = lv > 1 ? 0.0085 : 0.007; for (const t of s.gm) if (m['k' + t[0]]) { const d = Math.hypot(t[1]! - g.x, t[2]! - g.y), mine = t[4 + me]!, all = dug(t), rest = (NEED[t[3]!]! - all) / 98 * 60, far = all - mine > NEED[t[3]!]! * 0.5, v = (far ? HELP[t[3]!]! : WORTH[t[3]!]!) / (d + rest * (t[3] === 2 ? 0.12 : 0.55) + 26) * (0.8 + luck(m) * 0.4); if (v > q) { q = v; best = t[0]!; } } m.go = best; }
    const t = s.gm.find(q => q[0] === m.go); let tx: number, ty: number;
    if (t) { tx = t[1]!; ty = t[2]!; const d = Math.hypot(tx - g.x, ty - g.y); if (d < (t[3] === 2 ? 20 : 8) || (d < 14 && g.an === 'attack')) { o.a = true;
      if (t[3]! > 0 && s.n >= s.cd[me]! && luck(m) < [0.004, 0.012, 0.045][lv]!) { let e = -1; s.g.forEach((q, k) => { if (k !== me && apart(q, g) < 27 && (e < 0 || t[4 + k]! > t[4 + e]! || (t[4 + k] === t[4 + e] && luck(m) < 0.5))) e = k; }); if (e >= 0) { const q = s.g[e]!, a = Math.atan2(q.y - g.y, q.x - g.x); o.x = Math.cos(a); o.y = Math.sin(a); o.a = false; if (Math.abs(Math.atan2(Math.sin(a - g.f), Math.cos(a - g.f))) < 0.6) o.b = true; } } return o; } }
    else { // no idea: from corner to corner, or after somebody's fresh footprints
      if (m.wx === undefined || Math.hypot(m.wx - g.x, m.wy! - g.y) < 26 || s.n > (m.wt ?? 0)) { m.wt = s.n + sec(4); const e = Math.floor(luck(m) * s.g.length), p = s.tr[e]!; if (e !== me && p.length > 6 && luck(m) < 0.35 && Math.hypot(p.at(-3)! - g.x, p.at(-2)! - g.y) < 150) { m.wx = p.at(-3)!; m.wy = p.at(-2)!; } else { m.wx = BOX[0] + 30 + luck(m) * (BOX[2] - BOX[0] - 60); m.wy = BOX[1] + 30 + luck(m) * (BOX[3] - BOX[1] - 60); } } tx = m.wx; ty = m.wy!; }
    const d = toward(g, tx, ty, 3); let x = d.x, y = d.y; // round what stands in the way
    const near: [number, number, number][] = [...STUMPS, ...WALLS.map(([a, b, c, e]) => [clamp(g.x, a, c), clamp(g.y, b, e), 3] as [number, number, number])]; for (const [a, b, r] of near) { const dx = a - g.x, dy = b - g.y, q = Math.hypot(dx, dy) || 1; if (q > r + 24 || dx * x + dy * y <= 0) continue; const w = WALLS.find(v => clamp(g.x, v[0], v[2]) === a && clamp(g.y, v[1], v[3]) === b), sx = w ? (Math.abs(dy) > Math.abs(dx) ? (tx > (w[0] + w[2]) / 2 ? 1 : -1) : 0) : -dy / q * Math.sign(x * -dy + y * dx || 1), sy = w ? (Math.abs(dy) > Math.abs(dx) ? 0 : ty > (w[1] + w[3]) / 2 ? 1 : -1) : dx / q * Math.sign(x * -dy + y * dx || 1); x = x * 0.25 + sx; y = y * 0.25 + sy; }
    const l = Math.max(1, Math.hypot(x, y)); o.x = x / l; o.y = y / l; return o;
  },
  score: s => s.g.map((g, k) => g.pt + s.gm.reduce((a, m) => a + Math.min(0.02, m[4 + k]! / 9999), 0)),
  show: (s, k) => `${s.g[k]!.pt}점`,
  record: { of: (s, k) => s.g[k]!.pt, text: n => `${n}점` },
};
/** it is out: the one who dug most has it, those who helped a share */
function take(s: Ruins, m: Gem) { const p = m.slice(4), top = p.indexOf(Math.max(...p)), kind = m[3]!, all = dug(m); s.gm.splice(s.gm.indexOf(m), 1); s.ho.push(m[1]!, m[2]!, s.n); p.forEach((v, k) => { const w = k === top ? WORTH[kind]! : v >= all * 0.16 ? HELP[kind]! : 0; if (!w) return; s.g[k]!.pt += w; if (k === top) { s.got[k] = [kind, s.n]; pose(s, s.g[k]!, 'hop', true); } tell(s, k === top ? 'found' : 'help', k, w, kind, m[1]!, m[2]!); }); }

export default def;
