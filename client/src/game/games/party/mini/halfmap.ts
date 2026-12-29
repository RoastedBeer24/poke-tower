// 반쪽 지도: a pond of stepping stones a side, only some of them bear weight. One of the pair floats over it on a little cloud and sees which (the view shows it on that one's screen alone); the other walks and sees nothing. All the guide can do is put up signs on stones: an arrow (it points
// the way the guide flies) or a cross, three at a time, and they fade. Over the pond = a flag and a new way; halfway through the two change places. The knack: fly the way ahead of the partner and turn before pressing at each corner; the walker trusts the arrows and runs.
import { can, clamp, inBox, luck, mixed, move, pose, range, sec, seat, tapA, tapB, tell, walk, type Base, type Input, type Mem, type MiniDef } from '../core';

/** the stones: columns, rows, their size, the middle of a side's field, the first row's north edge */
export const COLS = 5, ROWS = 6, TW = 33, TD = 28, MID = 104, TOP = -66, SOUTH = TOP + ROWS * TD, LAST = sec(7), SIGNS = 3, HALF = sec(35), PAUSE = 130, UP = 34;
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
/** a sign: on which stone, which way (4 = a cross), since */
export type Sign = [number, number, number];
export interface Way { /** the stones that hold, from the south bank to the north one */ p: number[]; /** how many of them were trodden */ on: number; /** stones that went down */ hole: number[]; mk: Sign[]; fl: number; n: number; at: number }
export interface Map2 extends Base { w: [Way, Way]; /** who guides on each side */ gd: [number, number]; /** each one falling / arriving since */ dn: number[]; up: number[]; /** the stone about to give way: which, since */ cr: [[number, number], [number, number]]; ask: number[]; sw: number }
export const cx = (t: number) => (t ? MID : -MID);
export const stoneAt = (t: number, x: number, y: number) => { const c = Math.floor((x - cx(t)) / TW + COLS / 2), r = Math.floor((y - TOP) / TD); return c < 0 || c >= COLS || r < 0 || r >= ROWS ? -1 : r * COLS + c; };
export const midOf = (t: number, i: number): [number, number] => [cx(t) + ((i % COLS) - (COLS - 1) / 2) * TW, TOP + (Math.floor(i / COLS) + 0.5) * TD];
/** a way of exactly `len` stones that never runs beside itself */
function lay(s: Map2, len: number): number[] { for (let k = 0; k < 400; k++) { let c = Math.floor(range(s, 0, COLS)); const p: number[] = []; for (let r = ROWS - 1; r >= 0; r--) { p.push(r * COLS + c); if (r === 0) break; if (p.length > 1 || r === ROWS - 1) { const to = r % 2 === (len % 2 ? 1 : 0) || k > 200 ? Math.floor(range(s, 0, COLS)) : c; while (c !== to) { c += Math.sign(to - c); p.push(r * COLS + c); } } } if (p.length === len) return p; } return [27, 22, 17, 12, 7, 2]; }
const LENS = [8, 9, 10, 11, 10, 12, 11, 12, 10, 12];
const fresh = (s: Map2, t: number) => { const w = s.w[t]!; w.p = lay(s, LENS[w.n % LENS.length]!); w.n++; w.on = 0; w.hole = []; w.mk = []; w.at = s.n; };
const start = (s: Map2, k: number) => { const t = s.tm[k]!, g = s.g[k]!, guide = s.gd[t] === k; Object.assign(g, guide ? { x: cx(t), y: SOUTH - 20, z: UP } : { x: cx(t), y: SOUTH + 13, z: 0 }, { vx: 0, vy: 0, vz: 0, f: -Math.PI / 2, st: s.n }); s.dn[k] = 0; s.up[k] = 0; };
const def: MiniDef<Map2> = {
  id: 'halfmap', name: '반쪽 지도', kind: '2v2', secs: 74, goal: '짝꿍의 신호를 믿고 숨은 징검다리를 건너세요!',
  keys: { move: '걷기 · 구름 타고 날기', a: '안내: 화살표 / 탐험: 뛰기', b: '안내: ✕ 표 / 탐험: 어디? 묻기' }, btn: { a: '화살표·뛰기', b: '✕·어디?' }, btnOf: (s, me) => (s.gd[s.tm[me]!] === me ? { a: '화살표', b: '✕' } : { a: '뛰기', b: '어디?' }),
  tips: ['안내하는 쪽만 튼튼한 돌이 보여요. 말 대신 표식으로 알려 주세요!', '화살표는 구름이 날던 쪽을 가리켜요. 모퉁이에서는 방향부터 바꾸고 누르세요.', '표식은 한 번에 3개까지, 조금 지나면 사라져요.', '절반이 지나면 역할을 바꿔요!'],
  init: b => { const s: Map2 = { ...b, w: [0, 1].map(() => ({ p: [], on: 0, hole: [], mk: [], fl: 0, n: 0, at: 0 })) as unknown as [Way, Way], gd: [0, 0], dn: b.g.map(() => 0), up: b.g.map(() => 0), cr: [[-1, 0], [-1, 0]], ask: b.g.map(() => -999), sw: 0 }; for (const t of [0, 1]) { s.gd[t] = mixed(s, s.g.map((_, k) => k).filter(k => s.tm[k] === t))[0]!; fresh(s, t); s.w[t]!.at = -99; } seat(s, s.g.map(() => ({ x: 0, y: 0 }))); s.g.forEach((_, k) => start(s, k)); return s; },
  step: (s, I) => {
    if (s.n === HALF) { s.sw = s.n; for (const t of [0, 1]) { s.gd[t] = s.g.findIndex((_, k) => s.tm[k] === t && k !== s.gd[t]); s.cr[t] = [-1, 0]; s.w[t]!.mk = []; } tell(s, 'swap'); }
    if (s.sw && s.n === s.sw + 50) { for (const t of [0, 1]) fresh(s, t); s.g.forEach((_, k) => start(s, k)); } const hold = s.sw && s.n < s.sw + PAUSE;
    for (const t of [0, 1]) { const w = s.w[t]!; w.mk = w.mk.filter(m => s.n - m[2] < LAST); }
    s.g.forEach((g, k) => { const t = s.tm[k]!, w = s.w[t]!, i = hold ? { x: 0, y: 0, a: false, b: false } : I[k]!, guide = s.gd[t] === k; if (hold && s.n < s.sw + 50) { g.vx *= 0.8; g.vy *= 0.8; return; }
      if (guide) { walk(s, g, i, { speed: 158, grip: 0.16 }); g.x += g.vx / 60; g.y += g.vy / 60; g.z = UP; g.vz = 0; inBox(g, cx(t) - COLS * TW / 2 + 6, TOP + 6, cx(t) + COLS * TW / 2 - 6, SOUTH - 6); const A = tapA(g, i), B = tapB(g, i), c = stoneAt(t, g.x, g.y); if ((A || B) && c >= 0 && !hold) { const a = i.x || i.y ? Math.atan2(i.y, i.x) : g.f, d = B ? 4 : ((Math.round(a / (Math.PI / 2)) % 4) + 4) % 4; w.mk = w.mk.filter(m => m[0] !== c); if (w.mk.length >= SIGNS) w.mk.shift(); w.mk.push([c, d, s.n]); pose(s, g, 'attack', true); const [x, y] = midOf(t, c); tell(s, 'sign', k, d, x, y); } return; }
      if (s.dn[k]) { if (s.n >= s.dn[k]! + 52) { start(s, k); g.x = clamp(g.x, cx(t) - 70, cx(t) + 70); g.z = 40; } return; } if (s.up[k]) { g.vx *= 0.85; g.vy *= 0.85; move(g); if (s.n >= s.up[k]! + 46) { fresh(s, t); start(s, k); g.z = 50; tell(s, 'again', t); } return; }
      const ok = can(s, g) && !hold; walk(s, g, i, { speed: 96, grip: 0.3 }); if (ok && tapA(g, i) && g.z <= 0.5) { g.vz = 118; pose(s, g, 'hop', true); tell(s, 'hop', k); } if (ok && tapB(g, i) && s.n - s.ask[k]! > 50) { s.ask[k] = s.n; tell(s, 'ask', k); }
      if (move(g)) tell(s, 'land', k); inBox(g, cx(t) - COLS * TW / 2 + 5, TOP - 22, cx(t) + COLS * TW / 2 - 5, SOUTH + 20); const c = stoneAt(t, g.x, g.y); if (g.z > 0.5) return;
      if (c < 0) { s.cr[t] = [-1, 0]; if (g.y < TOP - 3) { w.fl++; w.on = w.p.length; s.up[k] = s.n; w.mk = []; pose(s, g, 'hop', true); g.vz = 100; tell(s, 'flag', k, w.fl, g.x, g.y); } return; }
      const at = w.p.indexOf(c); if (at >= 0) { s.cr[t] = [-1, 0]; if (at === w.on) { w.on++; const [x, y] = midOf(t, c); tell(s, 'ok', k, c, x, y); } else if (at > w.on) w.on = at + 1; return; }
      if (w.hole.includes(c)) { s.dn[k] = s.n; } else { if (s.cr[t]![0] !== c) { s.cr[t] = [c, s.n]; tell(s, 'crack', t, c, ...midOf(t, c)); } if (s.n - s.cr[t]![1] > 13) { s.dn[k] = s.n; w.hole.push(c); if (w.hole.length > 5) w.hole.shift(); s.cr[t] = [-1, 0]; } } if (s.dn[k]) { g.vx = g.vy = 0; pose(s, g, 'hurt', true); tell(s, 'splash', k, g.x, g.y); } });
    s.g.forEach(g => (g.f ||= 0));
  },
  after: s => { s.g.forEach((g, k) => { g.vx *= 0.85; g.vy *= 0.85; if (s.gd[s.tm[k]!] !== k) move(g); }); },
  bot: (s, me, lv, m: Mem): Input => {
    const g = s.g[me]!, t = s.tm[me]!, w = s.w[t]!, o: Input = { x: 0, y: 0, a: false, b: false }, pal = s.g.findIndex((_, k) => k !== me && s.tm[k] === t), P = pal >= 0 ? s.g[pal]! : null; if ((s.sw && s.n < s.sw + PAUSE) || s.dn[me] || s.up[me]) return o;
    const to = (x: number, y: number, near = 3) => { const dx = x - g.x, dy = y - g.y, d = Math.hypot(dx, dy); if (d < near) return true; o.x = dx / d * Math.min(1, d / 9); o.y = dy / d * Math.min(1, d / 9); return false; };
    if (s.gd[t] === me) { // flies the way ahead of the partner, a sign on each stone in turn
      if (s.n < w.at + [60, 36, 16][lv]!) return o; if (s.n < (m.w ?? 0)) return o; const c = P ? stoneAt(t, P.x, P.y) : -1, now = c >= 0 ? w.p.indexOf(c) : -1, base = now >= 0 ? now : 0; let i = -1; for (let j = base; j < Math.min(w.p.length, base + [2, 3, 3][lv]!); j++) if (!w.mk.some(q => q[0] === w.p[j] && s.n - q[2] < LAST - 60)) { i = j; break; } if (i < 0) { const q = w.p[Math.min(w.p.length - 1, base + 2)]!; to(...midOf(t, q), 10); return o; }
      const q = w.p[i]!, [x, y] = midOf(t, q), nx = w.p[i + 1], d = nx === undefined ? 3 : nx === q + 1 ? 0 : nx === q - 1 ? 2 : 3; if (!to(x, y, 9)) return o; let e = d; if (m.q !== q * 100 + w.n) { m.q = q * 100 + w.n; m.bad = luck(m) < [0.07, 0.03, 0][lv]! ? 1 : 0; } if (m.bad) e = d === 3 ? (luck(m) < 0.5 ? 0 : 2) : 3; o.x = DIRS[e]![0] * 0.5; o.y = DIRS[e]![1] * 0.5; if (!g.ba) { o.a = true; m.w = s.n + [30, 16, 5][lv]! * (0.6 + luck(m) * 0.8); } return o; }
    // walks: an arrow under one's feet says where next, a sign beside one is a stone that holds; without any one waits, asks, and in the end tries one's luck
    if (s.n < w.at + 30) return o; if (g.y < TOP + 2) return { ...o, y: -1 }; const c = stoneAt(t, g.x, g.y), key = c + 40 * w.n; if (m.c !== key) { m.c = key; m.at = s.n; m.go = -1; } if (m.go === undefined) m.go = -1;
    const crosses = w.mk.filter(q => q[1] === 4).map(q => q[0]), bad = (i: number) => w.hole.includes(i) || crosses.includes(i), age = [20, 11, 4][lv]!, seen = w.mk.filter(q => s.n - q[2] > age && q[1] < 4), known = w.p.slice(0, w.on);
    if (m.go! < 0) { if (c < 0) { const r = ROWS - 1, first = known[0] ?? seen.filter(q => Math.floor(q[0] / COLS) === r).sort((a, b) => a[2] - b[2])[0]?.[0]; if (first !== undefined) m.go = first; else if (s.n - m.at! > [340, 260, 200][lv]!) { const q = [...Array(COLS).keys()].map(i => r * COLS + i).filter(i => !bad(i)); m.go = q[Math.floor(luck(m) * q.length)] ?? r * COLS; } }
      else { const nb = (d: number) => { const x = (c % COLS) + DIRS[d]![0], y = Math.floor(c / COLS) + DIRS[d]![1]; return x < 0 || x >= COLS || y >= ROWS ? -1 : y < 0 ? 99 : y * COLS + x; }, i = known.indexOf(c), sign = seen.find(q => q[0] === c), next = i >= 0 && i + 1 < known.length ? known[i + 1]! : -1; if (next >= 0) m.go = next; else if (sign) { const q = nb(sign[1]); if (q >= 0 && !bad(q)) m.go = q; } if (m.go! < 0) { const q = [0, 1, 2, 3].map(nb).find(v => v >= 0 && v < 99 && !known.includes(v) && !bad(v) && seen.some(a => a[0] === v)); if (q !== undefined) m.go = q; } if (m.go! < 0 && s.n - m.at! > [300, 220, 160][lv]!) { const q = [3, 0, 2].map(nb).filter(v => v >= 0 && !known.includes(v) && !bad(v)); m.go = q[Math.floor(luck(m) * q.length)] ?? -1; } } }
    if (m.go! >= 0) { const [x, y] = m.go === 99 ? [c >= 0 ? midOf(t, c)[0] : g.x, TOP - 14] : midOf(t, m.go!); const [ax, ay] = c >= 0 ? midOf(t, c) : [x, g.y]; if (c >= 0 && Math.abs(x - ax) > 5 && Math.abs(g.y - ay) > 7) to(g.x, ay); else if (c >= 0 && Math.abs(x - ax) <= 5 && Math.abs(g.x - ax) > 7) to(ax, g.y); else if (c < 0 && Math.abs(g.x - x) > 7) to(x, Math.max(g.y, SOUTH + 8)); else to(x, y, 1); if (crosses.includes(m.go!)) m.go = -1; }
    else { const [x, y] = c >= 0 ? midOf(t, c) : [cx(t), SOUTH + 12]; to(x, y, 6); if (s.n - m.at! > 100 && s.n - s.ask[me]! > 130) o.b = true; } return o;
  },
  score: s => s.g.map((_, k) => { const w = s.w[s.tm[k]!]!; return w.fl + (w.on >= w.p.length ? 0 : w.on / w.p.length * 0.9) - w.at * 1e-6; }),
  show: (s, k) => `${s.w[s.tm[k]!]!.fl}개`,
};
export default def;
