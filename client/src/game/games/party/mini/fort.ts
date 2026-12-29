// 진지 눈싸움: two against two between two snow forts. Hold to pack a snowball, let go to throw: a short one flies flat and fast, a long one goes high and comes down with a splash, over any wall. Who is hit freezes until the partner touches the ice (or it melts). Both frozen = the
// side falls back and starts anew. The knack: flat balls stop at walls, high ones don't; and the frozen one is the bait: whoever comes to thaw is an easy mark.
import { bump, can, clamp, inBox, luck, move, pose, sec, seat, tapB, tell, toward, turnTo, walk, type Base, type Guy, type Input, type Mem, type MiniDef } from '../core';

export const FIELD = [-186, -96, 186, 104] as const, PACK = 14, FULL = 52, ICED = sec(7), THAW = 50, WALLW = 34, WALLD = 11, WALLH = 17, UP = 250;
/** boulders that stand there from the start: x, y, r (tools/pixtown/party/fort.mjs) */
export const STONES: readonly [number, number, number][] = [[0, -62, 15], [0, 66, 15], [-84, 4, 12], [84, 4, 12]];
export interface Ball { id: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; by: number; big: number }
/** x, y, how they stand (0 = across east-west shots, 1 = across north-south ones), blows left, side, built at, id */
export type Wall = [number, number, number, number, number, number, number];
export interface Fort extends Base { bl: Ball[]; wl: Wall[]; id: number; /** packing since (0 = not) */ ch: number[]; /** frozen since (0 = not), thawed so far */ ic: number[]; th: number[]; wc: number[]; cd: number[]; /** points of each side */ sc: [number, number]; /** all of a side frozen: when, which */ wipe: number; lost: number; hits: number[] }
const HOME = 138;
const spot = (s: Fort, k: number) => { const side = s.tm[k]!, i = s.tm.slice(0, k).filter(t => t === side).length; return { x: side ? HOME : -HOME, y: i ? 40 : -34 }; };
/** 0-1 how far a ball is packed */
export const packed = (s: Fort, k: number, n = s.n) => (s.ch[k] ? clamp((n - s.ch[k]! - 4) / FULL, 0, 1) : 0);
/** how a ball leaves for that packing: along the ground, upward, big? */
export const throwOf = (p: number) => (p < 0.5 ? { v: 215 + p * 110, up: 58 + p * 20, big: 0 } : { v: 118 + (p - 0.5) * 150, up: 168 + (p - 0.5) * 36, big: 1 });
/** where it comes down */
export const reachOf = (p: number) => { const t = throwOf(p), T = (t.up + Math.sqrt(t.up * t.up + 2 * UP * 12)) / UP; return t.v * T + 10; };
function wallAt(s: Fort, x: number, y: number, r: number) { return s.wl.findIndex(w => { const a = w[2] ? WALLW / 2 : WALLD / 2, b = w[2] ? WALLD / 2 : WALLW / 2; return Math.abs(x - w[0]) < a + r && Math.abs(y - w[1]) < b + r; }); }
function solid(s: Fort, g: Guy) { const r = 8; for (const [x, y, q] of STONES) { const dx = g.x - x, dy = g.y - y, d = Math.hypot(dx, dy) || 0.1; if (d < q + r) { g.x = x + dx / d * (q + r); g.y = y + dy / d * (q + r); } } for (const w of s.wl) { const a = (w[2] ? WALLW : WALLD) / 2 + r, b = (w[2] ? WALLD : WALLW) / 2 + r * 0.8, dx = g.x - w[0], dy = g.y - w[1]; if (Math.abs(dx) >= a || Math.abs(dy) >= b) continue; if (a - Math.abs(dx) < b - Math.abs(dy)) { g.x = w[0] + Math.sign(dx || 1) * a; g.vx = 0; } else { g.y = w[1] + Math.sign(dy || 1) * b; g.vy = 0; } } }
function ice(s: Fort, k: number, by: number) { if (s.ic[k] || s.wipe) return; const g = s.g[k]!; s.ic[k] = s.n; s.th[k] = 0; s.ch[k] = 0; g.st = s.n + ICED; g.vx *= 0.3; g.vy *= 0.3; s.sc[s.tm[by]!]!++; s.hits[by]!++; pose(s, g, 'hurt', true); tell(s, 'ice', k, g.x, g.y, by); if (s.g.every((_, i) => s.tm[i] !== s.tm[k] || s.ic[i])) { s.wipe = s.n; s.lost = s.tm[k]!; s.sc[1 - s.tm[k]!]! += 2; tell(s, 'wipe', s.tm[k]!); } }
function free(s: Fort, k: number, by: number) { const g = s.g[k]!; s.ic[k] = 0; g.st = s.n; g.vz = 90; pose(s, g, 'hop', true); s.cd[k] = s.n + 26; tell(s, 'free', k, g.x, g.y, by); }
const def: MiniDef<Fort> = {
  id: 'fort', name: '진지 눈싸움', kind: '2v2', secs: 64, goal: '눈덩이로 상대 편을 더 많이 얼리세요!',
  keys: { move: '걷기', a: '눌러서 눈 뭉치고 떼면 던지기', b: '눈벽 쌓기' }, btn: { a: '눈덩이', b: '눈벽' },
  tips: ['짧게 누르면 빠르고 낮게, 오래 누르면 높고 크게 날아가요.', '눈벽은 낮은 눈덩이를 막지만 높이 던진 눈덩이는 벽을 넘어가요!', '얼어 버린 짝꿍은 곁에 붙어 있으면 금방 녹아요.', '한 명 얼리면 1점, 둘 다 얼리면 2점 더!'],
  init: b => { const s: Fort = { ...b, bl: [], wl: [], id: 0, ch: b.g.map(() => 0), ic: b.g.map(() => 0), th: b.g.map(() => 0), wc: b.g.map(() => 0), cd: b.g.map(() => 0), sc: [0, 0], wipe: 0, lost: 0, hits: b.g.map(() => 0) }; seat(s, s.g.map((_, k) => spot(s, k))); s.g.forEach((g, k) => (g.f = s.tm[k] ? Math.PI : 0)); return s; },
  step: (s, I) => {
    if (s.wipe && s.n >= s.wipe + 78) { s.wipe = 0; s.bl = []; s.wl = []; s.g.forEach((g, k) => { const p = spot(s, k); s.ic[k] = 0; s.ch[k] = 0; s.cd[k] = s.n + 30; s.wc[k] = 0; Object.assign(g, { ...p, z: 40, vx: 0, vy: 0, vz: 0, st: s.n + 14, f: s.tm[k] ? Math.PI : 0 }); }); tell(s, 'anew'); }
    s.g.forEach((g, k) => { const i = I[k]!;
      if (s.ic[k]) { g.vx *= 0.93; g.vy *= 0.93; move(g); inBox(g, ...FIELD); solid(s, g); const h = s.wipe ? -1 : s.g.findIndex((o, j) => j !== k && s.tm[j] === s.tm[k] && !s.ic[j] && Math.hypot(o.x - g.x, o.y - g.y) < 25); s.th[k] = h >= 0 ? s.th[k]! + 1 : Math.max(0, s.th[k]! - 0.5); if (h >= 0 && s.n % 16 === 0) tell(s, 'warm', k, h); if (!s.wipe && (s.th[k]! >= THAW || s.n >= s.ic[k]! + ICED)) free(s, k, h); return; }
      const on = can(s, g) && s.n >= s.cd[k]! && !s.wipe; if (on && i.a && !s.ch[k]) { s.ch[k] = s.n; tell(s, 'pack', k); }
      walk(s, g, i, { speed: s.ch[k] ? 52 : 96, grip: 0.24 }); move(g); inBox(g, ...FIELD); solid(s, g); if (s.ch[k] && s.n - s.ch[k]! > 6 && g.an !== 'charge') pose(s, g, 'charge');
      if (s.ch[k] && !i.a && s.n - s.ch[k]! >= PACK) { const p = packed(s, k), t = throwOf(p), a = aim(s, k, p); g.f = a; s.ch[k] = 0; s.cd[k] = s.n + 15; pose(s, g, 'attack', true); s.bl.push({ id: s.id++, x: g.x + Math.cos(a) * 9, y: g.y + Math.sin(a) * 9, z: 12, vx: Math.cos(a) * t.v, vy: Math.sin(a) * t.v, vz: t.up, by: k, big: t.big }); tell(s, 'throw', k, t.big); }
      if (on && !s.ch[k] && tapB(g, i) && s.n >= s.wc[k]!) { const q = Math.abs(Math.cos(g.f)) < 0.7 ? 1 : 0, x = clamp(Math.round(g.x + (q ? 0 : Math.sign(Math.cos(g.f)) * 19)), FIELD[0] + 6, FIELD[2] - 6), y = clamp(Math.round(g.y + (q ? Math.sign(Math.sin(g.f)) * 18 : 0)), FIELD[1] + 6, FIELD[3] - 6); if (STONES.every(([a, b, r]) => Math.hypot(a - x, b - y) > r + 12) && s.g.every((o, j) => j === k || Math.abs(o.x - x) > 15 || Math.abs(o.y - y) > 22)) { const own = s.wl.filter(w => w[4] === s.tm[k]); if (own.length >= 3) { const w = own[0]!; s.wl.splice(s.wl.indexOf(w), 1); tell(s, 'fall', w[0], w[1]); } s.wl.push([x, y, q, 3, s.tm[k]!, s.n, s.id++]); s.wc[k] = s.n + sec(2.6); g.st = s.n + 12; pose(s, g, 'attack', true); tell(s, 'wall', k, x, y); } }
    });
    bump(s, 9, 0.5); s.g.forEach(g => (g.f ||= 0));
    for (const b of [...s.bl]) { const px = b.x, py = b.y; b.vz -= UP / 60; b.x += b.vx / 60; b.y += b.vy / 60; b.z += b.vz / 60; let gone = b.z <= 0 || Math.abs(b.x) > 230 || Math.abs(b.y) > 150;
      if (!gone && b.z < WALLH) { const w = wallAt(s, b.x, b.y, 2); if (w >= 0) { gone = true; s.wl[w]![3] -= b.big ? 2 : 1; if (s.wl[w]![3] <= 0) { tell(s, 'fall', s.wl[w]![0], s.wl[w]![1]); s.wl.splice(w, 1); } } if (STONES.some(([x, y, r]) => Math.hypot(b.x - x, b.y - y) < r)) gone = true; }
      const foe = (k: number) => s.tm[k] !== s.tm[b.by] && !s.ic[k]; let hit = false; if (!hit) s.g.forEach((g, k) => { if (hit || !foe(k) || Math.abs(b.z - g.z - 9) > 15) return; const dx = b.x - px, dy = b.y - py, l = dx * dx + dy * dy || 1, u = clamp(((g.x - px) * dx + (g.y - py) * dy) / l, 0, 1); if (Math.hypot(px + dx * u - g.x, py + dy * u - g.y) < (b.big ? 14 : 11.5)) { hit = true; ice(s, k, b.by); } });
      if (gone || hit) { if (b.big && (gone || hit)) s.g.forEach((g, k) => { if (foe(k) && Math.hypot(g.x - b.x, g.y - b.y) < 25 && g.z < 16) ice(s, k, b.by); }); tell(s, 'burst', b.id, b.x, b.y, Math.max(0, b.z), b.big); s.bl.splice(s.bl.indexOf(b), 1); } }
    for (const w of [...s.wl]) if (s.n > w[5] + sec(15)) { tell(s, 'fall', w[0], w[1]); s.wl.splice(s.wl.indexOf(w), 1); }
  },
  after: s => { s.g.forEach((g, k) => { g.vx *= 0.85; g.vy *= 0.85; if (s.ic[k] && s.n > s.end + 40) s.ic[k] = 0; move(g); }); s.bl = []; },
  bot: (s, me, lv, m: Mem): Input => {
    const g = s.g[me]!, o: Input = { x: 0, y: 0, a: false, b: false }; if (s.ic[me] || s.wipe) return o; const side = s.tm[me]!, F = side ? -1 : 1, pal = s.g.findIndex((_, k) => k !== me && s.tm[k] === side), foes = s.g.map((q, k) => ({ q, k, d: Math.hypot(q.x - g.x, q.y - g.y) })).filter(v => s.tm[v.k] !== side && !s.ic[v.k]).sort((a, b) => a.d - b.d);
    // out of the way of what comes
    if (s.n >= (m.dt ?? 0)) { m.dx = 0; m.dy = 0; for (const b of s.bl) { if (s.tm[b.by] === side || m['b' + b.id]) continue; const v = Math.hypot(b.vx, b.vy), T = b.big ? (b.vz + Math.sqrt(b.vz * b.vz + 2 * UP * Math.max(0, b.z))) / UP : ((g.x - b.x) * b.vx + (g.y - b.y) * b.vy) / (v * v); if (T < 0 || T > 1.1) continue; const cx = b.x + b.vx * T, cy = b.y + b.vy * T; if (Math.hypot(cx - g.x, cy - g.y) > (b.big ? 32 : 17)) continue; m['b' + b.id] = 1; if (luck(m) > [0.28, 0.5, 0.74][lv]!) continue; const s1 = (g.x - cx) * -b.vy + (g.y - cy) * b.vx > 0 ? 1 : -1; m.dx = -b.vy / v * s1; m.dy = b.vx / v * s1; if (Math.abs(g.y + m.dy * 30) > 96) { m.dx = -m.dx; m.dy = -m.dy; } m.dt = s.n + 20; break; } }
    if (s.n < (m.dt ?? 0) && (m.dx || m.dy)) { o.x = m.dx!; o.y = m.dy!; o.a = !!s.ch[me]; return o; }
    // the frozen partner first, unless somebody waits for just that
    const p = pal >= 0 ? s.g[pal]! : null; if (p && s.ic[pal] && s.ic[pal]! + ICED - s.n > 90 && s.n > s.ic[pal]! + [80, 45, 20][lv]!) { const d = toward(g, p.x, p.y, 15); o.x = d.x; o.y = d.y; around(s, g, o); return o; }
    const f = foes[0]; if (!f) { const d = toward(g, -F * 60, 0, 20); return { ...o, x: d.x, y: d.y }; }
    if (m.t === undefined || s.n > m.t) { m.t = s.n + 50 + luck(m) * 60; m.oy = (luck(m) - 0.5) * 150; m.od = 95 + luck(m) * 60; m.big = luck(m) < 0.35 ? 1 : 0; m.f = foes[Math.floor(luck(m) * foes.length)]!.k; if (luck(m) < [0.1, 0.22, 0.34][lv]! && f.d < 190 && f.d > 70) m.w = 1; }
    const T = foes.find(v => v.k === m.f) ?? f; const wx = clamp(T.q.x - F * m.od!, -176, 176), wy = clamp(T.q.y * 0.4 + m.oy! * 0.6, -88, 96), d = toward(g, wx, wy, 12); o.x = d.x; o.y = d.y; around(s, g, o);
    if (m.w && !s.ch[me] && s.n >= s.wc[me]!) { const a = Math.atan2(T.q.y - g.y, T.q.x - g.x); o.x = Math.cos(a); o.y = Math.sin(a); if (Math.abs(turnTo(0, a - g.f, 9)) < 0.5) { o.b = true; m.w = 0; } return o; }
    // pack, turn to it, let go at the right moment
    if (!s.ch[me]) { if (s.n >= s.cd[me]! && T.d < 225 && s.n > (m.wait ?? 0)) { const block = s.wl.some(w => w[4] !== side && between(g, T.q, w[0], w[1], 17)) || STONES.some(([x, y, r]) => between(g, T.q, x, y, r)); m.go = block || T.d > 178 || (m.big && T.d > 100) ? clamp(solve(T.d) + (luck(m) - 0.5) * [0.34, 0.18, 0.08][lv]!, 0.5, 1) : 0.2 + luck(m) * 0.1; o.a = true; } return o; }
    o.a = packed(s, me) < m.go!; const lead = (m.go! < 0.5 ? T.d / 240 : 1.25) * [0.2, 0.55, 0.85][lv]!, a = Math.atan2(T.q.y + T.q.vy * lead - g.y, T.q.x + T.q.vx * lead - g.x) + (luck(m) - 0.5) * [0.4, 0.2, 0.08][lv]!; if (packed(s, me) > m.go! - 0.16) { o.x = Math.cos(a) * 0.7; o.y = Math.sin(a) * 0.7; } if (!o.a) m.wait = s.n + [70, 34, 10][lv]! * (0.6 + luck(m)); return o;
  },
  score: s => s.g.map((_, k) => s.sc[s.tm[k]!]!),
  show: (s, k) => `${s.sc[s.tm[k]!]!}점`,
};
const between = (a: { x: number; y: number }, b: { x: number; y: number }, x: number, y: number, r: number) => { const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1, u = ((x - a.x) * dx + (y - a.y) * dy) / l; return u > 0.05 && u < 0.95 && Math.hypot(a.x + dx * u - x, a.y + dy * u - y) < r; };
/** the packing whose high throw comes down that far away */
const solve = (d: number) => { let b = 0.5, q = 999; for (let p = 0.5; p <= 1; p += 0.05) { const e = Math.abs(reachOf(p) - d); if (e < q) { q = e; b = p; } } return b; };
/** a hand's throw is helped a little: toward a foe close to where it points */
function aim(s: Fort, k: number, p: number) { const g = s.g[k]!; let a = g.f, q = 0.34; s.g.forEach((o, i) => { if (s.tm[i] === s.tm[k] || s.ic[i]) return; const d = Math.hypot(o.x - g.x, o.y - g.y), T = p < 0.5 ? d / 250 : 1.3, w = Math.atan2(o.y + o.vy * T * 0.4 - g.y, o.x + o.vx * T * 0.4 - g.x), e = Math.abs(turnTo(0, w - g.f, 9)); if (e < q && d < 260) { q = e; a = w; } }); return a; }
function around(s: Fort, g: Guy, o: Input) { const near: [number, number, number][] = [...STONES, ...s.wl.map(w => [w[0], w[1], 17] as [number, number, number])]; for (const [x, y, r] of near) { const dx = x - g.x, dy = y - g.y, d = Math.hypot(dx, dy) || 1; if (d > r + 20 || dx * o.x + dy * o.y <= 0) continue; const c = Math.sign(o.x * -dy + o.y * dx || 1); o.x = o.x * 0.3 - dy / d * c; o.y = o.y * 0.3 + dx / d * c; } const l = Math.max(1, Math.hypot(o.x, o.y)); o.x /= l; o.y /= l; }

export default def;
