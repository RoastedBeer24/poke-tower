// 번개 들판: an old weather hill in a thunderstorm. Small bolts fall where it glows; now and then one great bolt strikes everywhere but round the lightning rods that are lit, and there are fewer of those each time.
// The knack: who stands just outside a bolt's ring is charged by it, and lets the charge go in one burst that throws everybody off a rod's plate.
import { apart, can, clamp, HZ, inDisc, knock, luck, move, pose, rnd, range, sec, seat, shove, tapA, tell, toward, walk, bump, type Base, type Input, type Mem, type MiniDef } from '../core';

export const R = 164, KY = 0.74, RODS: [number, number][] = [[0, 0], [-88, -44], [88, -44], [-76, 54], [76, 54]], PLATE = 29, HEARTS = 3;
/** a bolt to come: x, y, reach, seen from, strikes at */ export type Hit = [number, number, number, number, number];
export interface Bolt extends Base { b: Hit[]; nb: number; hp: number[]; /** unhurt until */ sf: number[]; /** charge 0-3 */ ch: number[]; cd: number[]; /** the great bolts so far; the next one: warned from, strikes at (0 = none under way), the rods that are lit */ w: number; wa: number; wb: number; ro: number[]; /** the last flash */ fl: number }
/** when each great bolt is announced (s), how many rods are lit */ export const WAVES: [number, number][] = [[7, 3], [17.5, 2], [28, 2], [37, 1], [45.5, 1], [53, 1]];
export const warnOf = (w: number) => sec([3.6, 3.4, 3.2, 3.2, 3, 2.8][w] ?? 2.8);
const hurt = (s: Bolt, k: number, x: number, y: number) => { const g = s.g[k]!; if (g.out || s.n < s.sf[k]!) return; s.hp[k]!--; s.sf[k] = s.n + sec(1.9); s.ch[k] = 0; tell(s, 'zap', k, g.x, g.y, s.hp[k]!); knock(s, g, g.x - x || 0.1, g.y - y, 60, 48, 110); if (s.hp[k]! <= 0) { g.out = s.n; g.vx = g.vy = 0; tell(s, 'out', k); } };
const def: MiniDef<Bolt> = {
  id: 'bolt', name: '번개 들판', kind: 'ffa', secs: 60, goal: '번개를 피해 끝까지 버티세요!',
  keys: { move: '걷기', a: '밀치기 (전기가 모였으면 방전!)' }, btn: { a: '밀치기' },
  tips: ['바닥이 빛나는 곳에 곧 번개가 떨어져요. 하트 세 개를 다 잃으면 탈락!', '종이 울리면 불 켜진 피뢰침 발판으로! 그 밖은 온통 번개예요. 발판은 갈수록 줄어들어요.', '번개 바로 옆에 서 있으면 몸에 전기가 모여요. 모아서 방전하면 발판 위의 상대를 한꺼번에 날려요!'],
  init: b => { const n = b.g.length, z = () => Array(n).fill(0) as number[], s: Bolt = { ...b, b: [], nb: sec(1.2), hp: Array(n).fill(HEARTS) as number[], sf: z(), ch: z(), cd: z(), w: 0, wa: 0, wb: 0, ro: [], fl: -999 }; seat(s, [{ x: -44, y: 30 }, { x: 44, y: 30 }, { x: -44, y: -30 }, { x: 44, y: -30 }]); return s; },
  step: (s, I) => {
    const t = s.n / HZ;
    s.g.forEach((g, k) => { if (g.out) return; const i = I[k]!; walk(s, g, i, { speed: 100, grip: 0.24 }); move(g); inDisc(g, R - 8, 0, 0, KY); for (const [x, y] of RODS) { const d = Math.hypot(g.x - x, g.y - y); if (d < 11 && g.z < 30) { const q = d || 1; g.x = x + (g.x - x || 0.1) / q * 11; g.y = y + (g.y - y) / q * 11; } }
      if (tapA(g, i) && can(s, g) && s.n >= s.cd[k]!) { const c = s.ch[k]!; if (c) { s.ch[k] = 0; s.cd[k] = s.n + sec(0.8); pose(s, g, 'charge', true); tell(s, 'burst', k, g.x, g.y, c); s.g.forEach((o, j) => { if (j === k || o.out || apart(g, o) > 34 + c * 9) return; knock(s, o, o.x - g.x, o.y - g.y, 215 + c * 38, 26 + c * 7, 60 + c * 20); }); } else { s.cd[k] = s.n + sec(0.65); shove(s, k, { reach: 25, v: 205, t: 17, foe: j => !s.g[j]!.out }); } } });
    bump(s, 8.5, 0.6);
    // the great bolt
    const W = WAVES[s.w]; if (!s.wb && W && s.n >= sec(W[0])) { const l = [0, 1, 2, 3, 4].filter(v => !(s.w > 2 && s.ro.length === 1 && s.ro[0] === v)); while (l.length > W[1]) l.splice(Math.floor(rnd(s) * l.length), 1); s.ro = l; s.wa = s.n; s.wb = s.n + warnOf(s.w); tell(s, 'bell', s.w); }
    if (s.wb && s.n >= s.wb) { s.fl = s.n; tell(s, 'great', s.w); s.g.forEach((g, k) => { if (!s.ro.some(r => Math.hypot(g.x - RODS[r]![0], g.y - RODS[r]![1]) < PLATE + 2)) hurt(s, k, 0, 0); }); s.wb = 0; s.wa = 0; s.w++; s.nb = s.n + sec(1.1); s.b = []; }
    // the small ones: wider, thicker, sooner with time; some look for who stands best
    if (!s.wb && s.n >= s.nb) { const live = s.g.flatMap((g, k) => (g.out ? [] : [k])), n = t < 16 ? 2 : t < 34 ? 3 : 4, rows = t > 14 && rnd(s) < 0.3, warn = sec(clamp(1.35 - t * 0.008, 0.85, 1.35)); s.nb = s.n + sec(clamp(1.5 - t * 0.012, 0.8, 1.5));
      const lay = (x: number, y: number, r: number, wait = 0) => { if (Math.hypot(x, y / KY) < R + 6) s.b.push([Math.round(x), Math.round(y), Math.round(r), s.n + wait, s.n + warn + wait]); };
      if (rows) { const a = rnd(s) * 6.2832, off = range(s, -50, 50); for (let i = -4; i <= 4; i++) lay(Math.cos(a) * i * 40 - Math.sin(a) * off, (Math.sin(a) * i * 40 + Math.cos(a) * off) * KY, 21, (i + 4) * 7); }
      else for (let i = 0; i < n; i++) { const g = i === 0 && live.length ? s.g[live[Math.floor(rnd(s) * live.length)]!]! : null, a = rnd(s) * 6.2832, q = Math.sqrt(rnd(s)) * R * 0.92; lay(g ? g.x + g.vx * 0.5 : Math.cos(a) * q, g ? g.y + g.vy * 0.5 : Math.sin(a) * q * KY, 21 + t * 0.22 + rnd(s) * 8, i * 9); } tell(s, 'glow'); }
    s.b = s.b.filter(([x, y, r, , at], i) => { if (s.n < at) return true; s.fl = Math.max(s.fl, s.n - 3); tell(s, 'bolt', x, y, r, i); s.g.forEach((g, k) => { if (g.out) return; const d = Math.hypot(g.x - x, g.y - y); if (d < r + 3) hurt(s, k, x, y); else if (d < r + 27 && s.n >= s.sf[k]! && s.ch[k]! < 3) { s.ch[k]!++; g.pt++; tell(s, 'static', k, g.x, g.y, s.ch[k]!); } }); return false; });
    s.g.forEach(g => { g.f = g.f || 0; }); const up = s.g.filter(g => !g.out); if (up.length <= 1) s.end = s.n;
  },
  after: s => s.g.forEach(g => { if (g.out) return; g.vx *= 0.85; g.vy *= 0.85; move(g); if (s.n >= g.st) pose(s, g, 'idle'); }),
  bot: (s, me, lv, m: Mem): Input => {
    const g = s.g[me]!, o: Input = { x: 0, y: 0, a: false, b: false }; if (g.out) return o; const foes = s.g.map((e, k) => ({ e, k })).filter(q => q.k !== me && !q.e.out), press = () => { o.a = !g.ba; };
    if (s.wb) { if (s.n < s.wa + (m.late ??= 0)) return o; if (m.wv !== s.w) { m.wv = s.w; m.late = [44, 26, 12][lv]! + luck(m) * 26; let q = 1e9; for (const r of s.ro) { const [x, y] = RODS[r]!, d = Math.hypot(g.x - x, g.y - y) + foes.filter(f => Math.hypot(f.e.x - x, f.e.y - y) < 60).length * 22 * lv + luck(m) * 30; if (d < q) { q = d; m.rod = r; } } m.sx = (luck(m) - 0.5) * 2.4; return o; }
      const [x, y] = RODS[m.rod ?? s.ro[0]!]!, d = Math.hypot(g.x - x, g.y - y), a = Math.atan2(g.y - y, g.x - x), left = s.wb - s.n; if (d < PLATE + 4) { const f = foes.filter(q => apart(g, q.e) < (s.ch[me] ? 34 + s.ch[me]! * 8 : 25) && Math.hypot(q.e.x - x, q.e.y - y) < PLATE + 8).sort((p, q) => apart(g, p.e) - apart(g, q.e))[0]; if (f && s.n >= s.cd[me]! && (left < [30, 60, 75][lv]! || luck(m) < 0.02) && left > 6 && luck(m) < [0.04, 0.12, 0.3][lv]!) { const t = toward(g, f.e.x, f.e.y, 1); o.x = t.x * 0.6; o.y = t.y * 0.6; press(); return o; }
        const rr = 15, b = a + 0.5 * Math.sign(m.sx || 1), t = toward(g, x + Math.cos(b) * rr, y + Math.sin(b) * rr, 3); o.x = t.x * 0.8; o.y = t.y * 0.8; return o; } const t = toward(g, x + Math.cos(a) * 16, y + Math.sin(a) * 16, 2); o.x = t.x; o.y = t.y; return o; }
    // away from what glows; a good one stays just outside its ring
    if (s.n >= (m.u ?? 0)) { m.u = s.n + [26, 13, 6][lv]!; let q = -1e9; for (let i = 0; i < 17; i++) { const a = i * 0.785, r = i === 0 ? 0 : i < 9 ? 26 : 54, x = g.x + Math.cos(a) * r, y = g.y + Math.sin(a) * r; if (Math.hypot(x, y / KY) > R - 14) continue; let p = -r * 0.12 - Math.hypot(x, y) * 0.05 + luck(m) * [26, 10, 3][lv]!; for (const [bx, by, br, from, at] of s.b) { if (s.n < from + [30, 16, 8][lv]!) continue; const d = Math.hypot(x - bx, y - by), u = at - s.n; if (d < br + 8) p -= 80; else if (d < br + 22 && lv === 2 && s.ch[me]! < 3 && u < 60) p += 12; } for (const f of foes) if (lv && Math.hypot(f.e.x - x, f.e.y - y) < 26) p -= 6; if (p > q) { q = p; m.x = x; m.y = y; } } }
    const t = toward(g, m.x ?? g.x, m.y ?? g.y, 4); o.x = t.x; o.y = t.y; const f = foes.find(q => apart(g, q.e) < 23); if (f && lv && !s.ch[me] && luck(m) < [0, 0.03, 0.05][lv]! && s.n >= s.cd[me]!) { const d = toward(g, f.e.x, f.e.y, 1); o.x = d.x; o.y = d.y; press(); } return o;
  },
  score: s => s.g.map((g, k) => (g.out ? g.out : 1e5 + s.hp[k]! * 1000 + Math.min(900, g.pt))), show: (s, me) => (s.g[me]!.out ? '탈락' : '♥'.repeat(Math.max(0, s.hp[me]!))),
  record: { of: (s, me) => Math.round((s.g[me]!.out || s.end || s.n) / 6) / 10, text: n => `${n.toFixed(1)}초` },
};
export default def;
