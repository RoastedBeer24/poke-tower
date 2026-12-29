// 가라앉는 징검돌: stepping stones over a lake of lava. A stone sinks as long as somebody stands on it and with every landing, comes up again slowly and never quite as high as before. Three hearts: the lava throws one
// high up, the last time out of the crater. The knack: a dive onto another's stone presses it far down and throws him up, while one springs off it oneself.
import { apart, can, clamp, HZ, knock, luck, pick, pose, sec, seat, shove, tapA, tapB, tell, toward, walk, bump, type Base, type Input, type Mem, type MiniDef } from '../core';

/** the stones: place, radius (tools/pixtown/party/stones.mjs has them in the sizes 18, 21, 26) */
export const STONES: readonly [number, number, number][] = [[-62, -92, 18], [2, -96, 21], [64, -90, 18], [-94, -47, 21], [-32, -48, 18], [31, -47, 18], [95, -46, 21], [-126, 0, 18], [-64, 2, 21], [0, 0, 26], [64, -1, 21], [126, 2, 18], [-95, 47, 21], [-32, 48, 18], [31, 49, 18], [94, 47, 21], [-63, 93, 18], [0, 96, 21], [62, 92, 18]];
/** how deep a stone goes till the lava runs over it */ export const DEEP = 11;
const RIM = STONES.flatMap(([x, y], i) => (Math.hypot(x, y * 1.15) > 90 ? [i] : [])), HOT = -DEEP - 1.5, STUN = sec(0.75);
export interface Stones extends Base { /** how high each stands: 1 = dry, 0 = under */ lv: number[]; /** how high it can come again */ cap: number[]; /** the tick it went under (0 = it is up); -1 = for good */ dn: number[]; hp: number[]; /** safe from another burn until */ sf: number[]; /** diving */ dv: number[]; /** the next push is ready at */ cd: number[] }
export const stoneAt = (x: number, y: number, more = 2) => { for (let i = 0; i < STONES.length; i++) { const q = STONES[i]!; if (Math.hypot(x - q[0], y - q[1]) < q[2] + more) return i; } return -1; };
export const topOf = (s: Stones, i: number) => (s.dn[i] ? -DEEP - 8 : (s.lv[i]! - 1) * DEEP);
const pace = (s: Stones) => 1 + clamp((s.n / s.lim - 0.1) * 1.75, 0, 1.6);
const def: MiniDef<Stones> = {
  id: 'stones', name: '가라앉는 징검돌', kind: 'ffa', secs: 65, goal: '용암에 빠지지 말고 마지막까지 버티세요!',
  keys: { move: '걷기', a: '밀치기 (공중에서는 내려찍기)', b: '뛰기' }, btn: { a: '밀치기', b: '뛰기' },
  tips: ['징검돌은 밟고 있으면 가라앉고, 비워 두면 천천히 떠올라요. 붉게 달아오르면 곧 잠겨요.', '상대가 서 있는 돌에 뛰어올라 공중에서 A로 내려찍으면 돌이 푹 꺼지고 상대가 튀어 올라요. 나는 튕겨 올라 바로 옆 돌로 피할 수 있어요!', '용암에 닿으면 하트를 하나 잃고 높이 튀어 올라요. 떨어지기 전에 돌 위로 돌아가세요.'],
  init: b => { const n = STONES.length, k = b.g.length, s: Stones = { ...b, lv: Array(n).fill(1), cap: Array(n).fill(1), dn: Array(n).fill(0), hp: Array(k).fill(3), sf: Array(k).fill(0), dv: Array(k).fill(0), cd: Array(k).fill(0) }; seat(s, k > 2 ? [3, 6, 15, 12].map(i => ({ x: STONES[i]![0], y: STONES[i]![1] })) : [8, 10].map(i => ({ x: STONES[i]![0], y: STONES[i]![1] }))); return s; },
  step: (s, I) => {
    const P = pace(s), on = Array(STONES.length).fill(0) as number[];
    s.g.forEach((g, k) => { if (g.out) return; const i = I[k]!, at = stoneAt(g.x, g.y), h = at >= 0 ? topOf(s, at) : -60, up = g.z > h + 0.6 || g.vz > 0 || g.z < h - 5, ok = can(s, g);
      if (ok && !up && tapB(g, i)) { g.vz = 196; tell(s, 'hop', k); if (at >= 0) s.lv[at]! -= 0.03; }
      else if (ok && up && tapA(g, i) && g.z > h + 5 && !s.dv[k]) { s.dv[k] = 1; g.vx *= 0.25; g.vy *= 0.25; g.vz = Math.max(g.vz * 0.3, 40); pose(s, g, 'swing', true); tell(s, 'dive', k); }
      else if (ok && !up && tapA(g, i) && s.n >= s.cd[k]!) { s.cd[k] = s.n + sec(0.75); shove(s, k, { reach: 23, v: 172, t: 15 }); }
      if (s.dv[k]) { g.vx *= 0.96; g.vy *= 0.96; g.vz -= 1500 / HZ; } else walk(s, g, i, { speed: 98, grip: up ? 0.09 : 0.26, air: 1 });
      g.x += g.vx / HZ; g.y += g.vy / HZ; const was = g.z; g.vz -= 620 / HZ; g.z += g.vz / HZ; const b = stoneAt(g.x, g.y), H = b >= 0 ? topOf(s, b) : -60;
      if (b >= 0 && g.vz <= 0 && g.z <= H + 0.05 && was >= H - 5) { const v = g.vz; g.z = H; g.vz = 0; on[b]!++; if (s.dv[k]) { s.dv[k] = 0; s.lv[b]! -= 0.36; g.vz = 158; pose(s, g, 'hop', true); tell(s, 'stomp', k, g.x, g.y, b); s.g.forEach((o, j) => { if (j === k || o.out || stoneAt(o.x, o.y) !== b || Math.abs(o.z - H) > 7) return; knock(s, o, o.x - g.x, o.y - g.y, 62, 20, 150); tell(s, 'hit', j, o.x, o.y); }); } else if (v < -90) { s.lv[b]! -= 0.12 * Math.sqrt(P); tell(s, 'land', k); } }
      if (g.z < HOT && s.n >= s.sf[k]!) { s.hp[k]!--; s.dv[k] = 0; if (s.hp[k]! > 0) { g.z = HOT; g.vz = 330; g.vx *= 0.3; g.vy *= 0.3; g.st = s.n + 6; s.sf[k] = s.n + STUN; pose(s, g, 'hurt', true); tell(s, 'burn', k, g.x, g.y); } else { g.out = s.n; g.z = HOT; g.vx = g.vy = g.vz = 0; tell(s, 'burn', k, g.x, g.y); tell(s, 'out', k); } }
    });
    // the stones: down under a weight, up without
    s.lv.forEach((v, i) => { if (s.dn[i]! < 0) return; if (s.dn[i]) { if (s.n - s.dn[i]! > sec(3.4)) { s.dn[i] = 0; s.lv[i] = 0.02; tell(s, 'rise', i); } return; } let q = v; if (on[i]) q -= 0.27 * P * (1 + (on[i]! - 1) * 0.6) / HZ; else q = Math.min(s.cap[i]!, q + 0.13 / HZ);
      if (q < v) s.cap[i] = Math.max(0.42, s.cap[i]! - (v - q) * 0.16 * P); s.lv[i] = q; if (q <= 0) { s.lv[i] = 0; s.dn[i] = s.n; tell(s, 'gone', i); if (s.n > s.lim * 0.42 && RIM.includes(i) || s.n > s.lim * 0.72) s.dn[i] = -1; } });
    // late on the rim's stones go down by themselves, one after another
    if (s.n > s.lim * 0.5 && s.n % sec(2) === 0) { const l = RIM.filter(i => !s.dn[i] && s.lv[i]! > 0.3); if (l.length) { const i = pick(s, l); s.cap[i] = 0; s.lv[i] = 0.3; tell(s, 'doom', i); } }
    s.lv.forEach((v, i) => { if (!s.dn[i] && s.cap[i] === 0 && !on[i]) s.lv[i] = v - 0.24 / HZ; });
    bump(s, 8.5, 0.6); if (s.g.filter(g => !g.out).length <= 1) s.end = s.n; s.g.forEach(g => { g.f = g.f || 0; });
  },
  after: s => s.g.forEach(g => { if (g.out) return; let b = stoneAt(g.x, g.y, -4); if (b < 0 || s.dn[b]) { b = -1; let q = 1e9; STONES.forEach((p, i) => { const c = apart(g, { x: p[0], y: p[1] }) - (s.dn[i] ? 0 : 400); if (c < q) { q = c; b = i; } }); const p = STONES[b]!, d = apart(g, { x: p[0], y: p[1] }) || 1; g.vx = (p[0] - g.x) / d * 110; g.vy = (p[1] - g.y) / d * 110; if (g.z < 4) { g.z = Math.max(g.z, -DEEP); g.vz = 190; } } else { g.vx *= 0.82; g.vy *= 0.82; }
    const at = stoneAt(g.x, g.y), H = at >= 0 && !s.dn[at] ? topOf(s, at) : -DEEP; g.x += g.vx / HZ; g.y += g.vy / HZ; g.vz -= 620 / HZ; g.z += g.vz / HZ; if (g.z <= H) { g.z = H; g.vz = 0; pose(s, g, 'idle'); } }),
  bot: (s, me, lv, m: Mem): Input => {
    const g = s.g[me]!, o: Input = { x: 0, y: 0, a: false, b: false }; if (g.out) return o; const at = stoneAt(g.x, g.y), h = at >= 0 ? topOf(s, at) : -60, up = g.z > h + 1.5 || at < 0, good = (i: number) => (s.dn[i] ? -9 : s.lv[i]!) - (s.cap[i] === 0 ? 0.8 : 0);
    const foes = (i: number) => s.g.filter((e, k) => k !== me && !e.out && stoneAt(e.x, e.y) === i).length;
    // in the air: over the stone aimed at, or the best one in reach; a dive onto somebody
    if (up) { let t = m.t ?? -1; if (t < 0 || s.dn[t] || t === m.d && g.vz > 60 || apart(g, { x: STONES[t]![0], y: STONES[t]![1] }) > 78) { let q = -1e9; STONES.forEach((p, i) => { const c = good(i) * 40 - (good(i) < 0.4 ? 30 : 0) - Math.max(0, apart(g, { x: p[0], y: p[1] }) - 24) * 1.2 - (i === m.d ? 60 : 0); if (c > q) { q = c; t = i; } }); m.t = t; } const p = STONES[t]!, d = toward(g, p[0], p[1], 5); o.x = d.x; o.y = d.y; if (g.vz < 60 && g.z > h + 8 && at === t && at >= 0 && foes(at) && lv > 0 && s.lv[at]! > [0, 0.45, 0.56][lv]! && luck(m) < [0, 0.04, 0.22][lv]!) { o.a = true; m.d = at; } else if (g.vz > 60 && at !== m.d) m.d = -1; m.w = s.n + [26, 13, 4][lv]! + luck(m) * [45, 25, 8][lv]!; return o; }
    // somebody close with little stone behind him
    const near = s.g.findIndex((e, k) => k !== me && !e.out && Math.abs(e.z - g.z) < 10 && apart(g, e) < 28); if (near >= 0 && s.n >= s.cd[me]! && luck(m) < [0.02, 0.05, 0.14][lv]!) { const e = s.g[near]!; o.x = (e.x - g.x) / 20; o.y = (e.y - g.y) / 20; if (Math.abs(Math.atan2(Math.sin(g.f - Math.atan2(o.y, o.x)), Math.cos(g.f - Math.atan2(o.y, o.x)))) < 0.7) o.a = true; return o; }
    // when to go, and where: a high stone near by, one with nobody on it (or, a good one's game, one with somebody on it)
    const stay = [0.36, 0.44, 0.58][lv]!, want = good(at) < stay || foes(at) > 0 && lv > 0 || (m.w ?? 0) + 150 < s.n; if (m.go !== 1 && want && s.n > (m.w ?? 0)) { let q = -1e9, t = at; STONES.forEach((p, i) => { if (i === at) return; const d = Math.hypot(p[0] - STONES[at]![0], p[1] - STONES[at]![1]); if (d > 80 || good(i) < 0.15) return; const f = foes(i), hunt = lv === 2 && f === 1 && s.lv[i]! > 0.62 ? 30 : 0; const c = good(i) * 60 - d * 0.35 - Math.hypot(p[0], p[1]) * 0.14 * (s.n / s.lim) - (hunt ? -hunt : f * 26) + luck(m) * [34, 18, 8][lv]!; if (c > q) { q = c; t = i; } }); m.t = t; m.go = t === at ? 0 : 1; }
    if (m.go === 1 && (m.t ?? -1) >= 0 && m.t !== at) { const p = STONES[m.t!]!, a = Math.atan2(p[1] - g.y, p[0] - g.x); o.x = Math.cos(a); o.y = Math.sin(a); if (stoneAt(g.x + Math.cos(a) * [7, 9, 11][lv]!, g.y + Math.sin(a) * [7, 9, 11][lv]!) !== at || Math.hypot(g.vx, g.vy) > 70 && luck(m) < 0.02) o.b = !g.bb; if (s.dn[m.t!]) m.go = 0; return o; }
    m.go = 0; m.d = -1; if (at >= 0) { const d = toward(g, STONES[at]![0], STONES[at]![1], 5); o.x = d.x * 0.7; o.y = d.y * 0.7; } return o;
  },
  score: s => s.g.map((g, k) => (g.out ? g.out : s.lim + s.hp[k]!)), show: (s, me) => '♥'.repeat(Math.max(0, s.hp[me]!)),
  record: { of: (s, me) => Math.round((s.g[me]!.out || s.end || s.n) / 6) / 10, text: n => `${n.toFixed(1)}초 버팀` },
};
export default def;
