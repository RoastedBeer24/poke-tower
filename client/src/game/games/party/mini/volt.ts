// 찌리리공 떠넘기기: a Voltorb gathers charge on whoever carries it (points), and bursts on him (points gone). A touch passes it on, whichever way it was meant: calm, everybody wants it; blinking fast, nobody does. Five Voltorb, one after another, so nobody waits.
// The knack: its blinking pays more the faster it is, so the best hands keep it to the very end and lunge at somebody then.
import { apart, can, clamp, hop, HZ, inDisc, knock, luck, move, pose, range, ring, sec, seat, tapA, tapB, tell, toward, walk, bump, type Base, type Input, type Mem, type MiniDef } from '../core';

export const RX = 152, KY = 0.78, ROUNDS = 5;
/** rubber posts: whoever runs into one flies off it (tools/pixtown/party/volt.mjs stands them there) */ export const POSTS: readonly [number, number][] = [[-80, -44], [80, -44], [-80, 46], [80, 46], [0, 2]];
export const POST_R = 11, NEAR = 19, BLAST = 44;
/** what it pays a second and how many ticks a blink takes, by how angry it is */ export const PAY = [2, 4, 8], BLINK = [36, 17, 7];
export interface Volt extends Base { /** which Voltorb it is (0-4) */ w: number; /** it falls until this tick */ dr: number; /** the tick it bursts */ bo: number; /** the tick its charge began */ t0: number; /** who carries it (-1 = it lies about) */ h: number; x: number; y: number; /** nobody can take it before; who gave it, and until when he can't have it back */ lk: number; gv: number; gu: number; /** lunging until; the next one is ready at */ ds: number[]; cd: number[]; /** burst: how often */ hit: number[] }
export const anger = (s: Volt) => { const u = (s.n - s.t0) / (s.bo - s.t0); return s.n < s.dr ? 0 : u < 0.42 ? 0 : u < 0.76 ? 1 : 2; };
const fresh = (s: Volt) => { s.dr = s.n + sec(1); s.t0 = s.dr; s.bo = s.dr + Math.round(range(s, sec(7.6), sec(12))); s.h = -1; s.x = range(s, -34, 34); s.y = range(s, -30, 34); s.gv = -1; if (Math.hypot(s.x, s.y) < 26) s.y = 34; tell(s, 'drop', s.w, s.x, s.y); };
const give = (s: Volt, to: number, from: number) => { s.h = to; s.gv = from; s.gu = s.n + sec(1.3); s.lk = s.n + sec(0.65); if (from >= 0) { const a = s.g[from]!, b = s.g[to]!; knock(s, a, a.x - b.x, a.y - b.y || 1, 120, 12, 80); s.ds[from] = 0; } tell(s, 'pass', to, s.g[to]!.x, s.g[to]!.y, from, anger(s)); };
const def: MiniDef<Volt> = {
  id: 'volt', name: '찌리리공 떠넘기기', kind: 'ffa', secs: 78, goal: '들고 있으면 점수! 터지기 전에 떠넘기세요!',
  keys: { move: '달리기', a: '돌진 (조금 먼 상대에게도 닿아요)', b: '뛰어넘기' }, btn: { a: '돌진', b: '뛰기' },
  tips: ['찌리리공을 이고 있는 동안 점수가 올라요. 몸이 닿으면 누구에게든 넘어가요.', '빠르게 깜빡일수록 점수도 빨리 오르지만 곧 터져요. 끝까지 버티다 막판에 돌진해서 떠넘겨 보세요!', '터지면 이고 있던 쪽은 14점, 가까이 있던 쪽은 5점을 잃어요. 마지막 찌리리공은 점수가 두 배예요.'],
  init: b => { const s: Volt = { ...b, w: 0, dr: 0, bo: 0, t0: 0, h: -1, x: 0, y: 0, lk: 0, gv: -1, gu: 0, ds: b.g.map(() => 0), cd: b.g.map(() => 0), hit: b.g.map(() => 0) }; seat(s, ring(s.g.length, 104, KY, Math.PI / 4)); return s; },
  step: (s, I) => {
    if (s.n === 1) fresh(s); const mad = anger(s), dbl = s.w === ROUNDS - 1 ? 2 : 1;
    s.g.forEach((g, k) => { const i = I[k]!, dash = s.n < s.ds[k]!, mine = s.h === k;
      if (tapA(g, i) && can(s, g) && s.n >= s.cd[k]! && !dash) { s.ds[k] = s.n + 15; s.cd[k] = s.n + sec(1.25); const l = Math.hypot(i.x, i.y), a = l > 0.2 ? Math.atan2(i.y, i.x) : g.f; g.f = a; g.vx = Math.cos(a) * 235; g.vy = Math.sin(a) * 235; g.vz = 70; g.z = Math.max(g.z, 0.6); pose(s, g, 'attack', true); tell(s, 'lunge', k, g.x, g.y, a); }
      else if (tapB(g, i)) hop(s, g, 205);
      if (dash) { g.vx *= 0.965; g.vy *= 0.965; } else walk(s, g, i, { speed: mine ? [100, 108, 122][mad]! : 104, grip: 0.24, air: 0.3 });
      if (move(g)) tell(s, 'land', k);
      for (const [x, y] of POSTS) { const dx = g.x - x, dy = g.y - y, d = Math.hypot(dx, dy) || 1; if (d >= POST_R + 7 || g.z > 20) continue; g.x = x + dx / d * (POST_R + 7); g.y = y + dy / d * (POST_R + 7); const v = -(g.vx * dx + g.vy * dy) / d; if (v > 45) { const o = Math.max(190, v * 1.1); g.vx = dx / d * o; g.vy = dy / d * o; g.st = Math.max(g.st, s.n + 9); s.ds[k] = 0; tell(s, 'boing', k, x, y); } }
      inDisc(g, RX, 0, 0, KY); });
    bump(s, 8.5, 0.7);
    // its hands: a touch moves it on
    if (s.n === s.dr && s.n < s.bo) { tell(s, 'thud', s.w, s.x, s.y); s.g.forEach(g => { if (apart(g, s) < 22 && g.z < 14) knock(s, g, g.x - s.x, g.y - s.y || 1, 90, 10, 60); }); s.lk = s.n + 8; }
    if (s.n >= s.dr && s.n >= s.lk && s.n < s.bo) { let to = -1, q = 1e9; const c = s.h >= 0 ? s.g[s.h]! : { x: s.x, y: s.y, z: 0 }; s.g.forEach((g, k) => { if (k === s.h || k === s.gv && s.n < s.gu || Math.abs(g.z - c.z) > 13) return; const d = apart(g, c), r = NEAR + (s.n < s.ds[k]! + 4 || s.h >= 0 && s.n < s.ds[s.h]! + 4 ? 7 : 0); if (d < r && d < q) { q = d; to = k; } }); if (to >= 0) give(s, to, s.h); }
    if (s.h >= 0) { const g = s.g[s.h]!; s.x = g.x; s.y = g.y; g.pt += PAY[mad]! * dbl / HZ; }
    // it bursts
    if (s.n === s.bo) { s.g.forEach((g, k) => { const d = apart(g, s), own = k === s.h; if (!own && d > BLAST) return; const n = own ? 14 : 5; g.pt = Math.max(0, g.pt - n); if (own) s.hit[k]!++; knock(s, g, g.x - s.x, own ? 1 : g.y - s.y, own ? 30 : 190, own ? sec(1.1) : 30, own ? 240 : 120); tell(s, 'lose', k, g.x, g.y, n); }); tell(s, 'burst', s.w, s.x, s.y); s.h = -1; s.w++; if (s.w >= ROUNDS) s.end = s.n; else s.dr = 0; }
    if (!s.end && s.n > s.bo && s.n === s.bo + sec(1.3)) fresh(s);
    s.g.forEach(g => { g.f = g.f || 0; }); if (s.n > s.bo && s.n < s.bo + sec(1.3)) s.dr = s.n + 1; // between two: nothing there
  },
  after: s => s.g.forEach(g => { g.vx *= 0.92; g.vy *= 0.92; move(g); inDisc(g, RX, 0, 0, KY); if (g.z <= 0 && s.n >= g.st) pose(s, g, 'idle'); }),
  bot: (s, me, lv, m: Mem): Input => {
    const g = s.g[me]!, o: Input = { x: 0, y: 0, a: false, b: false }, on = s.n >= s.dr && s.n < s.bo, mad = anger(s), mine = s.h === me; if (s.n > s.bo && s.n < s.bo + sec(1.3)) { const t = toward(g, Math.cos(me * 1.57 + 0.8) * 60, Math.sin(me * 1.57 + 0.8) * 40, 12); return { ...o, ...t }; }
    // how long it takes to see that it blinks faster now
    if (m.sw !== s.w * 3 + mad) { m.sw = s.w * 3 + mad; m.at = s.n + sec([0.85, 0.45, 0.2][lv]! * (0.6 + luck(m) * 0.8)); m.jx = luck(m); } const feel = s.n >= (m.at ?? 0) + (mine && lv === 2 ? 26 : 0) ? mad : Math.max(0, mad - 1); 
    const avoid = () => { for (const [x, y] of POSTS) { const dx = g.x - x, dy = g.y - y, d = Math.hypot(dx, dy); if (d < 32 && (o.x * dx + o.y * dy) < 0) { const c = o.x * -dy + o.y * dx > 0 ? 1 : -1, k = (32 - d) / 16; o.x += (-dy / d * c) * k; o.y += (dx / d * c) * k; } } const l = Math.hypot(o.x, o.y); if (l > 1) { o.x /= l; o.y /= l; } return o; };
    const from = (x: number, y: number) => { let a = Math.atan2(g.y - y, g.x - x), q = -1e9, best = a; const base = a; for (let i = 0; i < 12; i++) { a = base + i / 12 * 6.283; const X = g.x + Math.cos(a) * 46, Y = g.y + Math.sin(a) * 46, e = Math.hypot(X / RX, Y / (RX * KY)); const c = Math.hypot(X - x, Y - y) - Math.max(0, e - 0.8) * [60, 130, 190][lv]! + Math.cos(a - base) * 8; if (c > q) { q = c; best = a; } } o.x = Math.cos(best); o.y = Math.sin(best); };
    if (s.n < s.dr) { const t = toward(g, s.x + Math.cos(m.jx! * 6.3) * 28, s.y + Math.sin(m.jx! * 6.3) * 28, 6); o.x = t.x; o.y = t.y; return avoid(); } if (!on) return o;
    if (mine) { if (feel < 2) { let x = 0, y = 0, near = 1e9; s.g.forEach((e, k) => { if (k === me) return; const d = apart(g, e); near = Math.min(near, d); x += e.x / (d * d); y += e.y / (d * d); }); const w = s.g.reduce((a, e, k) => (k === me ? a : a + 1 / apart(g, e) ** 2), 0); from(x / w, y / w); if (lv > 0 && near < 27 && luck(m) < [0, 0.03, 0.09][lv]!) o.b = !g.bb; return avoid(); }
      let q = 1e9, e = s.g[(me + 1) % s.g.length]!; s.g.forEach((f, k) => { if (k === me || k === s.gv && s.n < s.gu) return; const d = apart(g, f) + (f.z > 8 ? 20 : 0); if (d < q) { q = d; e = f; } }); const l = [0, 0.12, 0.22][lv]!, t = toward(g, e.x + e.vx * l, e.y + e.vy * l, 2); o.x = t.x; o.y = t.y; if (q < [44, 54, 62][lv]! && luck(m) < [0.03, 0.08, 0.2][lv]!) o.a = !g.ba; return avoid(); }
    const c = s.h >= 0 ? s.g[s.h]! : s, d = apart(g, c); if (feel < 2) { const l = [0, 0.15, 0.28][lv]!, vx = 'vx' in c ? c.vx : 0, vy = 'vy' in c ? c.vy : 0, w = Math.sin(s.n / 40 + m.jx! * 6.3) * [26, 12, 6][lv]!, t = toward(g, c.x + vx * l + w, c.y + vy * l - w, 2); o.x = t.x; o.y = t.y; if (s.h >= 0 && d < 58 && d > 24 && luck(m) < [0.008, 0.025, 0.06][lv]!) o.a = !g.ba; return avoid(); }
    if (d < [52, 82, 110][lv]!) { from(c.x, c.y); if (lv > 0 && d < 34 && luck(m) < [0, 0.05, 0.14][lv]!) o.b = !g.bb; } else { const t = toward(g, -c.x * 0.7, -c.y * 0.7, 20); o.x = t.x * 0.6; o.y = t.y * 0.6; } return avoid();
  },
  score: s => s.g.map(g => Math.floor(g.pt)), show: (s, me) => `${Math.floor(s.g[me]!.pt)}`,
  record: { of: (s, me) => Math.floor(s.g[me]!.pt), text: n => `${n}점` },
};
void clamp;
export default def;
