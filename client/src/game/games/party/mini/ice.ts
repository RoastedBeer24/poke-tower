// 녹는 빙판: everybody on a round sheet of ice that breaks from the rim inwards; body blows push the others into the lake. The knack: a long charge flies far, so it wins big and loses big (a miss carries oneself off).
import { apart, can, clamp, hop, knock, luck, move, pick, pose, ring, rnd, sec, seat, tapB, tell, toward, turnTo, walk, bump, type Base, type Input, type Mem, type MiniDef } from '../core';

/** rings of floes from the middle out: inner and outer radius, how many (tools/pixtown/party/ice.mjs draws the same) */
export const RINGS: readonly [number, number, number][] = [[0, 26, 1], [26, 50, 6], [50, 74, 9], [74, 98, 12], [98, 122, 15]];
/** how long a floe creaks before it goes down */ export const CREAK = sec(1.7);
const FULL = sec(0.95), DASH = 26;
export interface Ice extends Base { /** each floe: 0 = whole, else the tick it began to crack */ fl: number[][]; /** each one's charge: the tick it began (0 = none) */ ch: number[]; /** its blow goes on until, and how strong it is (0-1) */ ds: number[]; pw: number[]; /** the next floe breaks */ nx: number }
export const floeAt = (x: number, y: number): [number, number] | null => { const r = Math.hypot(x, y), i = RINGS.findIndex(q => r < q[1]); if (i < 0) return null; const n = RINGS[i]![2]; return [i, Math.min(n - 1, Math.floor(((Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * n))]; };
export const holds = (s: Ice, x: number, y: number, later = 0) => { const f = floeAt(x, y); if (!f) return false; const at = s.fl[f[0]]![f[1]]!; return !at || s.n + later < at + CREAK; };
const alive = (s: Ice) => s.g.filter(g => !g.out).length;
const def: MiniDef<Ice> = {
  id: 'ice', name: '녹는 빙판', kind: 'ffa', secs: 60, goal: '빙판 밖으로 밀어내고 마지막까지 남으세요!',
  keys: { move: '걷기 (얼음이라 미끄러워요)', a: '누르고 있다가 떼면 몸통박치기', b: '뛰기' }, btn: { a: '박치기', b: '뛰기' },
  tips: ['얼음은 가장자리부터 금이 가고 곧 가라앉아요. 삐걱거리면 바로 떠나세요.', '오래 모을수록 몸통박치기가 세져요. 하지만 빗나가면 내가 멀리 미끄러져요.', '금 간 얼음 사이는 뛰어서 건널 수 있어요.'],
  init: (b, o) => { const s: Ice = { ...b, fl: RINGS.map(r => Array(r[2]).fill(0) as number[]), ch: [], ds: [], pw: [], nx: sec(6) }; s.ch = s.g.map(() => 0); s.ds = s.g.map(() => 0); s.pw = s.g.map(() => 0); void o; seat(s, ring(s.g.length, 66, 1, -Math.PI / 4)); return s; },
  step: (s, I) => {
    // the ice: a ring at a time from the rim, one floe after another, faster towards the end
    if (s.n >= s.nx) { const r = [4, 3, 2, 1].find(i => s.fl[i]!.some(v => !v)); if (r) { const k = pick(s, s.fl[r]!.flatMap((v, i) => (v ? [] : [i]))); s.fl[r]![k] = s.n; tell(s, 'crack', r, k); s.nx = s.n + Math.round(sec(1.02) * clamp(1.15 - s.n / s.lim * 0.75, 0.4, 1.15) * (0.7 + rnd(s) * 0.6)); } }
    s.fl.forEach((l, r) => l.forEach((v, k) => { if (v && s.n === v + CREAK) tell(s, 'sink', r, k); }));
    s.g.forEach((g, k) => { if (g.out) return; const i = I[k]!, on = can(s, g), dash = s.n < s.ds[k]!;
      if (on && !dash) { if (i.a && g.z < 0.5) { if (!s.ch[k]) { s.ch[k] = s.n; tell(s, 'charge', k); } } else if (s.ch[k]) { const p = clamp((s.n - s.ch[k]!) / FULL, 0.18, 1); s.ch[k] = 0; s.ds[k] = s.n + DASH; s.pw[k] = p; const v = 110 + p * 175; g.vx = Math.cos(g.f) * v; g.vy = Math.sin(g.f) * v; pose(s, g, 'attack', true); tell(s, 'dash', k, g.x, g.y, g.f, p); } if (tapB(g, i) && !s.ch[k]) hop(s, g, 175); } else if (!on) s.ch[k] = 0;
      if (!dash) { walk(s, g, s.ch[k] ? { ...i, x: i.x * 0.3, y: i.y * 0.3 } : i, { speed: 96, grip: 0.085 }); if (s.ch[k] && on) { pose(s, g, 'charge'); if (Math.hypot(i.x, i.y) > 0.1) g.f = Math.atan2(i.y, i.x); } } else { g.vx *= 0.972; g.vy *= 0.972; }
      if (dash) s.g.forEach((o, j) => { if (j === k || o.out || Math.abs(o.z - g.z) > 14 || apart(g, o) > 21 || s.n >= s.ds[k]!) return; const p = s.pw[k]!; knock(s, o, o.x - g.x + g.vx * 0.12, o.y - g.y + g.vy * 0.12, 120 + p * 170, 12 + Math.round(p * 16)); s.ch[j] = 0; s.ds[j] = 0; g.vx *= 0.16; g.vy *= 0.16; s.ds[k] = 0; tell(s, 'hit', j, o.x, o.y, p, k); });
      const down = move(g, { floor: g.z > -1 && holds(s, g.x, g.y) ? 0 : -60 }); if (down && g.z === 0) tell(s, 'land', k); if (g.z < -10) { g.out = s.n; g.vx = g.vy = 0; tell(s, 'splash', k, g.x, g.y); tell(s, 'out', k); }
    });
    bump(s, 9, 0.9); if (alive(s) <= 1) s.end = s.n;
  },
  after: s => s.g.forEach(g => { if (!g.out) { g.vx *= 0.9; g.vy *= 0.9; move(g); if (Math.hypot(g.vx, g.vy) < 8) pose(s, g, 'idle'); } }),
  bot: (s, me, lv, m: Mem): Input => {
    const g = s.g[me]!, o: Input = { x: 0, y: 0, a: false, b: false }; if (g.out) return o; const look = [0.42, 0.62, 0.8][lv]!, fx = g.x + g.vx * look, fy = g.y + g.vy * look, late = [20, 45, 70][lv]!;
    // first of all: solid ice under me and where I slide to
    const bad = !holds(s, g.x, g.y, late) || !holds(s, fx, fy, late); if (bad) { let best = { x: 0, y: 0 }, q = 1e9; for (let r = 0; r < 5; r++) for (let a = 0; a < 12; a++) { const R = r * 22, x = Math.cos(a / 12 * 6.283) * R, y = Math.sin(a / 12 * 6.283) * R; if (!holds(s, x, y, 100) || !holds(s, x * 1.12, y * 1.12, 60)) continue; const c = apart({ x: fx, y: fy }, { x, y }) + R * 0.5; if (c < q) { q = c; best = { x, y }; } } const t = toward({ x: g.x + g.vx * 0.3, y: g.y + g.vy * 0.3 }, best.x, best.y, 6); o.x = t.x; o.y = t.y; const gap = !holds(s, g.x + Math.cos(g.f) * 9, g.y + Math.sin(g.f) * 9, 4) && Math.hypot(g.vx, g.vy) > 30; o.b = gap && luck(m) < [0.03, 0.12, 0.4][lv]!; return o; }
    // whom to push: near, and with little ice behind them
    if (!(m.t! >= 0) || s.g[m.t!]!.out || s.n > (m.u ?? 0)) { let w = -1, q = 1e9; s.g.forEach((e, k) => { if (k === me || e.out) return; const c = apart(g, e) - Math.hypot(e.x, e.y) * 0.35 + luck(m) * [80, 40, 20][lv]!; if (c < q) { q = c; w = k; } }); m.t = w; m.u = s.n + 60 + luck(m) * 90; m.go = s.n + luck(m) * [80, 45, 20][lv]!; }
    const e = s.g[m.t!]; if (!e) return o; const lead = [0, 0.18, 0.3][lv]!, X = e.x + e.vx * lead, Y = e.y + e.vy * lead, d = Math.hypot(X - g.x, Y - g.y), a = Math.atan2(Y - g.y, X - g.x), rim = RINGS.reduce((m, q, i) => (s.fl[i]!.filter(v => !v).length > q[2] * 0.4 ? q[1] : m), 26), beyond = Math.hypot(g.x + Math.cos(a) * (d + 46), g.y + Math.sin(a) * (d + 46)) < rim, risky = Math.hypot(g.x + Math.cos(a) * 80, g.y + Math.sin(a) * 80) > rim + 6;
    if (s.ch[me]) { const want = clamp((d - 14) / 78, 0.2, 1) * (beyond ? 1 : 0.62); const p = (s.n - s.ch[me]!) / FULL; o.x = Math.cos(a) * 0.6; o.y = Math.sin(a) * 0.6; o.a = !(p >= want && Math.abs(turnTo(0, g.f - a, 9)) < 0.35) && p < 1.6; return o; }
    if (d < [58, 74, 88][lv]! && s.n > (m.go ?? 0) && Math.hypot(g.vx, g.vy) < 90 && !(risky && lv > 0 && d > 40)) { o.x = Math.cos(a); o.y = Math.sin(a); o.a = true; m.go = s.n + sec([1.6, 1.0, 0.6][lv]!) + luck(m) * 50; return o; }
    const side = d < 46 ? -0.5 : 1, t = toward(g, X - Math.cos(a) * 52, Y - Math.sin(a) * 52, 8), c = toward(g, 0, 0, 30), wob = luck(m) * 0.4 - 0.2; o.x = clamp(t.x * 0.8 * Math.abs(side) + c.x * 0.45 + wob, -1, 1); o.y = clamp(t.y * 0.8 * Math.abs(side) + c.y * 0.45 + wob, -1, 1); return o;
  },
  score: s => s.g.map(g => (g.out ? g.out : s.lim + 1)),
  record: { of: (s, me) => Math.round((s.g[me]!.out || s.end || s.n) / 6) / 10, text: n => `${n.toFixed(1)}초 버팀` },
};
export default def;
