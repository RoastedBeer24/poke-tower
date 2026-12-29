// 하늘 고리: everybody on a little cloud of his own, over a sea of clouds, to the east; seen from the side: left and right, up and down. Rings come: the first through gets all of it, whoever follows about half.
// The knack: behind somebody one is carried by his wind, and from there a dash (A) goes past him just before the ring; and the small rings that glint inside clouds are worth the most.
import { can, clamp, HZ, luck, pose, sec, tapA, tell, type Base, type Input, type Mem, type MiniDef } from '../core';

export const V = 112, TOP = 158, LOW = 12, BACK = 84, AHEAD = 118, SECS = 55;
/** [x, height, inner size, worth, how far it goes up and down, its beat, hidden in a cloud] */ export type Ring = [number, number, number, number, number, number, number];
/** a thundercloud: x, height, how far it moves, its beat */ export type Storm = [number, number, number, number];
export interface Sky { rings: Ring[]; storms: Storm[] }
export interface Rings extends Base { k: number; /** the last ring one went through holds one back until */ dr: number[]; /** who went through each ring, a digit each: bits of the seats (one character a ring, base 36) */ t: string; pts: number[]; ds: number[]; cd: number[]; sf: number[]; wk: number[] }
let made: { k: number; c: Sky } | null = null;
export function skyOf(k: number): Sky { if (made?.k === k) return made.c; let r = k; const f = () => { r = (r + 0x6d2b79f5) | 0; let t = Math.imul(r ^ (r >>> 15), 1 | r); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, rings: Ring[] = [], storms: Storm[] = [], R = Math.round, end = V * (SECS - 2.5);
  let x = 260, was = 80; while (x < end) { const q = f(), u = x / end, z = clamp(was + (f() - 0.5) * 120, 36, 134); was = z;
    if (u > 0.86) { rings.push([R(x), R(z), 17, 4, 16, R(f() * 300), 0]); x += 96; } // the last stretch: gold all the way
    else if (q < 0.3) { const d = f() < 0.5 ? -1 : 1, n = 3 + R(f()); for (let i = 0; i < n; i++) rings.push([R(x + i * 62), R(clamp(z + d * Math.sin(i / 2) * 30, 30, 138)), 23, 1, 0, 0, 0]); x += n * 62 + 40; }
    else if (q < 0.58) { const up = z > 84, a = up ? 118 + f() * 20 : 34 + f() * 14, b = up ? 40 + f() * 26 : 104 + f() * 30; rings.push([R(x), R(b), 23, 1, 0, 0, 0], [R(x + 16), R(a), 13, 5, 0, 0, 1]); x += 120; }
    else if (q < 0.8) { rings.push([R(x), R(z), 18, 2, 26, R(f() * 300), 0]); x += 92; }
    else if (u > 0.1) { const c = clamp(z, 58, 112); storms.push([R(x), R(c + 45), 0, 0], [R(x + 6), R(c - 45), 0, 0]); rings.push([R(x), R(c), 17, 3, 0, 0, 0]); x += 122; if (f() < 0.6) { storms.push([R(x), 84, 48, R(f() * 300)]); x += 100; } } else x += 50; }
  return (made = { k, c: { rings, storms } }).c; }
export const ringZ = (o: Ring, n: number) => o[1] + (o[4] ? Math.sin((n + o[5]) / 34) * o[4] : 0), stormZ = (o: Storm, n: number) => o[1] + (o[2] ? Math.sin((n + o[3]) / 46) * o[2] : 0);
/** where the picture's middle is */ export const mid = (n: number) => Math.max(0, n) * V / HZ;
/** who lies well behind the best: every ring is worth a point more to them, and they fly a little faster */ export const trails = (s: Rings) => { const top = Math.max(...s.pts), last = Math.min(...s.pts); return s.pts.map(p => top >= 8 && (p <= top * 0.7 || (p === last && p <= top - 5))); };
const def: MiniDef<Rings> = {
  id: 'rings', name: '하늘 고리', kind: 'ffa', secs: SECS, goal: '구름을 타고 고리를 많이 통과하세요!',
  keys: { move: '위아래로 날기, 앞뒤로 서두르기', a: '바람 돌진 (앞지르고 밀어내요)' }, btn: { a: '돌진' },
  tips: ['고리를 맨 먼저 통과하면 점수를 모두, 뒤따르면 절반쯤 받아요.', '구름 속에서 반짝이는 작은 고리는 5점! 먹구름에 닿으면 2점을 잃어요.', '앞사람 바로 뒤에서는 바람을 타서 빨라져요. 고리 바로 앞에서 돌진해 앞질러 보세요!', '많이 뒤처지면 순풍이 불어요. 조금 빨라지고 고리마다 1점을 더 받아요.'],
  init: b => { const n = b.g.length, z = () => Array(n).fill(0) as number[], s: Rings = { ...b, k: (b.r ^ 0x2f6e2b1) | 0, dr: z(), t: '', pts: z(), ds: z(), cd: z(), sf: z(), wk: z() }; s.t = '0'.repeat(skyOf(s.k).rings.length); s.g.forEach((g, i) => { g.x = -40; g.y = (i - (n - 1) / 2) * 5; g.z = 40 + (n - 1 - i) * 28; g.f = 0; }); return s; },
  step: (s, I) => {
    const c = skyOf(s.k), m = mid(s.n), got = [...s.t].map(v => parseInt(v, 36)), low = trails(s); let changed = false; const was: number[] = [], N = s.g.length;
    s.g.forEach((g, k) => { const i = I[k]!, hurt = s.n < g.st, x0 = g.x; if (tapA(g, i) && can(s, g) && s.n >= s.cd[k]!) { s.ds[k] = s.n + 23; s.cd[k] = s.n + sec(1.5); g.vx = V + 250; pose(s, g, 'attack', true); tell(s, 'gust', k, g.x, g.z); }
      let w = 0; if (!hurt) s.g.forEach((o, j) => { const dx = o.x - g.x; if (j !== k && dx > 14 && dx < 96 && Math.abs(o.z - g.z) < 15) w = j + 1; }); if (w && !s.wk[k]) tell(s, 'wake', k, g.x, g.z); s.wk[k] = w;
      const dash = s.n < s.ds[k]!; if (dash) g.vx *= 0.978; else g.vx += (V + (hurt ? -70 : Math.max(-1, i.x - Math.abs(i.y) * 0.28) * 96 + (w ? 62 : 0) + (low[k] ? 24 : 0) - (s.n < s.dr[k]! ? 74 : 0)) - Math.max(0, g.x - m) * 1.15 - g.vx) * 0.12; g.vz += ((hurt ? -46 : -i.y * 118) - g.vz) * (dash ? 0.07 : 0.17); g.x += g.vx / HZ; g.z = clamp(g.z + g.vz / HZ, LOW, TOP); if (g.z <= LOW || g.z >= TOP) g.vz *= 0.5; g.x = clamp(g.x, m - BACK, m + AHEAD); g.f = hurt ? 0 : -g.vz * 0.004; if (!hurt && s.n > g.a0 + 24) pose(s, g, 'idle');
was[k] = x0;
      if (s.n >= s.sf[k]!) for (const o of c.storms) if (Math.abs(o[0] - g.x) < 40 && Math.hypot(o[0] - g.x, (stormZ(o, s.n) - g.z - 9) * 1.15) < 25) { g.st = s.n + 40; s.sf[k] = s.n + sec(1.9); s.ds[k] = 0; const p = Math.min(2, s.pts[k]!); s.pts[k]! -= p; pose(s, g, 'hurt', true); g.vx = V - 120; tell(s, 'zap', k, g.x, g.z, p); break; } });
    // through a ring: the one further on is the first; it holds him back a little
    c.rings.forEach((o, r) => { if (Math.abs(o[0] - m) > 220) return; const z = ringZ(o, s.n), l = s.g.flatMap((g, k) => (was[k]! < o[0] && g.x >= o[0] && !((got[r]! >> k) & 1) && Math.abs(g.z + 9 - z) < o[2] - 1 ? [k] : [])).sort((a, b) => s.g[b]!.x - s.g[a]!.x || ((a + r) % N) - ((b + r) % N)); for (const k of l) { const first = !got[r], p = (first ? o[3] : Math.ceil(o[3] / 2.5)) + (low[k] ? 1 : 0); got[r]! |= 1 << k; changed = true; s.pts[k]! += p; if (first) s.dr[k] = s.n + 24; tell(s, 'ring', k, o[0], z, p, first ? 1 : 0); } });
    for (let a = 0; a < s.g.length; a++) for (let b = a + 1; b < s.g.length; b++) { const p = s.g[a]!, q = s.g[b]!, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1; if (d > 21) continue; const l = (21 - d) / 2 / d; p.x -= dx * l; q.x += dx * l; p.z = clamp(p.z - dz * l, LOW, TOP); q.z = clamp(q.z + dz * l, LOW, TOP); const A = s.n < s.ds[a]!, B = s.n < s.ds[b]!; if (A !== B) { const o = A ? q : p, w = A ? b : a, up = (A ? dz : -dz) >= 0 ? 1 : -1; if (s.n >= s.sf[w]!) { o.vz = up * 175; o.vx = V - 60; o.st = s.n + 20; s.sf[w] = s.n + sec(1.6); pose(s, o, 'hurt', true); tell(s, 'push', w, o.x, o.z); } } else if (d < 16 && s.n % 40 === a) tell(s, 'boing', a, (p.x + q.x) / 2, (p.z + q.z) / 2); }
    s.g.forEach((g, k) => { g.f = g.f || 0; g.vz = g.vz || 0; g.pt = s.pts[k]!; }); if (changed) s.t = got.map(v => v.toString(36)).join('');
  },
  after: s => { const m = mid(s.end || s.n) + 66, n = s.g.length; s.g.forEach((g, k) => { g.vx += (clamp((m + (k - (n - 1) / 2) * 52 - g.x) * 1.8, -150, 150) - g.vx) * 0.09; g.vz += (clamp((84 + ((k & 1) * 2 - 1) * 8 - g.z) * 1.8, -90, 90) - g.vz) * 0.09; g.x += g.vx / HZ; g.z = clamp(g.z + g.vz / HZ, LOW, TOP); g.f = 0; }); },
  bot: (s, me, lv, m: Mem): Input => {
    const g = s.g[me]!, o: Input = { x: 0, y: 0, a: false, b: false }, c = skyOf(s.k); if (s.n >= (m.u ?? 0)) { m.u = s.n + [21, 18, 8][lv]!; let q = -1e9; m.ri = -1;
      c.rings.forEach((r, i) => { const dx = r[0] - g.x; if (dx < 6 || dx > [185, 210, 260][lv]! || (parseInt(s.t[i]!, 36) >> me) & 1) return; if (r[6] && lv === 0 && luck(m) < 0.25) return; const T = dx / (V + 50), z = ringZ(r, s.n + T * HZ * [0.4, 0.7, 1][lv]!) - 9, need = Math.abs(z - g.z) / 112, first = s.t[i] === '0' && !s.g.some((e, k) => k !== me && e.x > g.x + 12 && Math.abs(e.z - z) < 30), v = (first ? r[3] : Math.ceil(r[3] / 2.5)) * (lv ? 1 : 0.9) - Math.max(0, need - T) * 14 - T * 1.1 + luck(m) * [2, 1.2, 0.3][lv]!; if (v > q) { q = v; m.ri = i; } }); m.off = (luck(m) - 0.5) * [16, 13, 4][lv]!; }
    const r = c.rings[m.ri ?? -1]; if (r) { const dx = r[0] - g.x, T = Math.max(0, dx) / Math.max(60, g.vx), z = ringZ(r, s.n + T * HZ * [0.5, 0.8, 1][lv]!) - 9 + m.off!, d = z - g.z - g.vz * 0.05, late = Math.abs(z - g.z) / 118 > T; o.y = clamp(-d / 9, -1, 1); o.x = late ? -1 : lv === 0 ? 0.7 : 1; const rival = s.g.some((e, k) => k !== me && e.x > g.x - 6 && e.x < g.x + 60 && Math.abs(e.z - g.z) < 24); if (lv && dx < 85 && dx > 12 && Math.abs(d) < 9 && rival && s.n >= s.cd[me]! && luck(m) < [0, 0.05, 0.3][lv]!) o.a = !g.ba; } else o.y = clamp((g.z - 84) / 40, -0.5, 0.5);
    for (const w of c.storms) { const dx = w[0] - g.x; if (dx < -14 || dx > [58, 74, 110][lv]!) continue; const z = stormZ(w, s.n + Math.max(0, dx) / V * HZ * (lv ? 1 : 0)) - 9, d = g.z - z; if (Math.abs(d) < 31) { o.y = d >= 0 ? -1 : 1; if (Math.abs(d) < 20 && dx > 20) o.x = -1; o.a = false; } } return o;
  },
  score: s => [...s.pts], show: (s, me) => `${s.pts[me]}점`,
  record: { of: (s, me) => s.pts[me]!, text: n => `${n}점` },
};
export default def;
