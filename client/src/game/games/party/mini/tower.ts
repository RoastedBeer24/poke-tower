// 돌탑 쌓기: two by turns lay a stone on ONE tower: drag it over the tower and let go. Whoever makes it fall loses. Stones get narrower, the tower sways more the worse it stands, and the time to lay one gets shorter.
// The rule of balance: at every joint, the middle of the weight of everything above must lie over the part where the two stones touch. The knack: lay it to the side the tower leans AWAY from, or, when sure, leave the other one a tower that hardly stands.
import { clamp, luck, pick, pose, rnd, sec, tell, type Base, type Input, type Mem, type MiniDef } from '../core';

export const SIDE = 92, HANG = 30, BASE = 27;
/** kinds: what a stone is like. w = half as wide, h = how high, t = half the flat of its top and foot, c = how far its weight lies to one side */
export const STONES = [{ w: 27, h: 9, t: 25, c: 0 }, { w: 20, h: 12, t: 18, c: 0 }, { w: 16, h: 14, t: 10, c: 0 }, { w: 25, h: 11, t: 22, c: 9 }, { w: 25, h: 11, t: 22, c: -9 }, { w: 13, h: 17, t: 11, c: 0 }] as const;
/** a stone lying in the tower: its middle, its kind, its size */ export interface Stone { x: number; k: number; s: number }
export interface Tower extends Base { st: Stone[]; turn: number; hold: { k: number; s: number }; next: number; /** where the stone hangs, how high the falling one is */ hx: number; z: number; vz: number; /** 0 = hanging, 1 = falling, 2 = it lies, 3 = the tower falls */ at: number; t0: number; tl: number; /** dragging: where the finger and the stone were at its start */ dr: { p: number; h: number; n: number } | null; key: boolean; lp: number; /** how the tower stands: 1 = firm, 0 = falls; the worst joint and to which side */ m: number; j: number; d: number; lost: number }
export const wide = (o: { k: number; s: number }) => STONES[o.k]!.w * o.s, high = (o: { k: number }) => STONES[o.k]!.h, flat = (o: { k: number; s: number }) => STONES[o.k]!.t * o.s;
export const heightOf = (st: Stone[]) => st.reduce((n, o) => n + high(o), 0);
/** how the tower stands: the least room (px, below 0 = it falls) between the weight above a joint and that joint's edge; a high tower trembles, which eats some of it */
export function stand(st: Stone[]): { room: number; j: number; d: number } { let mass = 0, mx = 0, best = { room: 99, j: -1, d: 1 }; for (let i = st.length - 1; i >= 0; i--) { const o = st[i]!, q = STONES[o.k]!, m = q.w * o.s * q.h; mass += m; mx += m * (o.x + q.c * o.s); const c = mx / mass, u = st[i - 1], lo = Math.max(o.x - flat(o), u ? u.x - flat(u) : -BASE), hi = Math.min(o.x + flat(o), u ? u.x + flat(u) : BASE), room = lo > hi ? -9 : Math.min(c - lo, hi - c); if (room < best.room) best = { room, j: i, d: c > (lo + hi) / 2 ? 1 : -1 }; } best.room -= Math.max(0, st.length - 4) * 0.42; return best; }
/** how far a point at height z stands off its place now: the lean and the sway */
export const lean = (s: Tower, z: number, n = s.n) => { const bad = 1 - s.m; return s.st.length ? z * (s.d * bad * 0.035 + Math.sin(n * 0.052) * (0.006 + s.st.length * 0.0016 + bad * 0.05)) : 0; };
const drop = (s: Tower) => { s.at = 1; s.t0 = s.n; s.vz = 0; s.dr = null; tell(s, 'drop', s.turn); };
const draw = (s: Tower) => { const big = s.st.length < 2; return big ? pick(s, [0, 1]) : pick(s, [0, 1, 1, 2, 3, 4, 5]); };
const turnTo = (s: Tower, k: number) => { s.turn = k; s.at = 0; s.t0 = s.n; s.hold = { k: s.next, s: Math.max(0.55, 1 - s.st.length * 0.036) }; s.next = draw(s); s.hx = k ? 52 : -52; s.z = heightOf(s.st) + HANG; s.dr = null; s.tl = sec(Math.max(3.2, 7 - s.st.length * 0.3)); pose(s, s.g[k]!, 'charge', true); pose(s, s.g[1 - k]!, 'idle'); tell(s, 'turn', k); };
const def: MiniDef<Tower> = {
  id: 'tower', name: '돌탑 쌓기', kind: 'duel', secs: 70, goal: '번갈아 돌을 얹어요. 무너뜨리면 져요!', keys: { move: '돌 옮기기', a: '놓기', point: '돌을 끌어다 손을 떼면 놓아요' }, btn: { a: '놓기' },
  tips: ['돌을 끌어서 탑 위로 옮기고, 손을 떼면 떨어뜨려요.', '한쪽으로 기울면 반대쪽에 얹어 균형을 맞춰요. 무너뜨린 쪽이 져요!', '짙은 쪽이 무거운 돌도 있어요. 탑이 흔들리는 때를 맞춰서 놓으세요.'],
  init: b => { const s: Tower = { ...b, st: [], turn: 0, hold: { k: 0, s: 1 }, next: 0, hx: 0, z: 0, vz: 0, at: 0, t0: 0, tl: 0, dr: null, key: false, lp: 0, m: 1, j: -1, d: 1, lost: -1 }; s.next = draw(s); s.g.forEach((g, k) => { g.x = k ? SIDE : -SIDE; g.y = 18; g.f = k ? Math.PI : 0; }); turnTo(s, rnd(s) < 0.5 ? 0 : 1); return s; },
  step: (s, I) => { const k = s.turn, g = s.g[k]!, i = I[k]!, press = i.a && !g.ba; s.g.forEach((q, j) => { q.ba = I[j]!.a; });
    if (s.at === 0) {
      if (Math.abs(i.x) > 0.3) { s.key = true; s.hx += i.x * 1.5; s.dr = null; } else if (i.px !== undefined && Math.abs(i.px - s.lp) > 2) { s.key = false; } if (i.px !== undefined) s.lp = i.px;
      if (s.key || i.px === undefined) { if (press && s.n > s.t0 + 20) drop(s); }
      else if (i.a) { if (!s.dr) { s.dr = { p: i.px, h: s.hx, n: s.n }; tell(s, 'grab', k); } const to = s.dr.h + (i.px - s.dr.p), v = clamp(to - s.hx, -4.2, 4.2); s.hx += v; } else if (s.dr) { if (s.n > s.dr.n + 9) drop(s); s.dr = null; }
      s.hx = clamp(s.hx, -78, 78); if (s.at === 0 && s.n >= s.t0 + s.tl) drop(s);
    } else if (s.at === 1) { const H = heightOf(s.st); s.vz += 620 / 60; s.z -= s.vz / 60; if (s.z <= H) { s.z = H; const top = s.st[s.st.length - 1], x = s.hx - lean(s, H), o: Stone = { x: Math.round(x * 100) / 100, k: s.hold.k, s: s.hold.s }, reach = top ? flat(top) + wide(o) : BASE + wide(o); s.st.push(o); const r = Math.abs(x - (top ? top.x : 0)) > reach ? { room: -9, j: s.st.length - 1, d: x > (top ? top.x : 0) ? 1 : -1 } : stand(s.st); s.j = r.j; s.d = r.d; s.t0 = s.n; if (r.room < 0) { s.m = 0; s.at = 3; s.lost = k; tell(s, 'fall', k, r.j); s.g.forEach((q, j) => pose(s, q, j === k ? 'hurt' : 'hop', true)); } else { s.m = clamp(r.room / 13, 0, 1); s.at = 2; pose(s, g, 'idle'); g.pt++; tell(s, 'lay', k, o.x, H, Math.round(s.m * 10)); } } }
    else if (s.at === 2) { if (s.n >= s.t0 + 40) turnTo(s, 1 - k); }
    else if (s.n >= s.t0 + 62) { s.end = s.n; s.g.forEach((q, j) => pose(s, q, j === k ? 'hurt' : 'idle')); }
  },
  bot: (s, me, lv, m: Mem): Input => { const r: Input = { x: 0, y: 0, a: false, b: false, px: Math.round(m.p ?? 0), py: 30 }; if (s.at !== 0 || s.turn !== me) { m.go = 0; return r; }
    if (!m.go || m.st !== s.t0) { m.st = s.t0; m.go = s.n + 34 + Math.floor(luck(m) * 40); m.held = 0; const top = s.st[s.st.length - 1], c = top ? top.x : 0, l: [number, number][] = []; for (let x = c - 34; x <= c + 34; x += 1.5) { const q = stand([...s.st, { x, k: s.hold.k, s: s.hold.s }]).room; if (q > 0) l.push([x, q]); } const most = Math.max(0, ...l.map(q => q[1])), want = lv === 2 ? Math.max(4.6, most * 0.62) : lv === 1 ? most * 0.9 : most; let b = c, d = 1e9; for (const [x, q] of l) { const e = Math.abs(q - want) + Math.abs(x - c) * 0.01; if (e < d) { d = e; b = x; } } const g = luck(m) + luck(m) - 1; m.to = b + g * [12, 7.5, 4.6][lv]!; m.wait = 0; }
    if (s.n < m.go) return r; if (!m.held) { m.held = 1; m.p = me ? 60 : -60; m.p0 = m.p; m.h0 = s.hx; r.px = m.p; r.a = true; return r; }
    const v = (m.to! - m.h0!) + m.p0! - m.p!; m.p! += clamp(v, -2.6, 2.6); r.px = Math.round(m.p!); r.a = true; if (Math.abs(v) < 1) { m.wait!++; const H = heightOf(s.st), off = Math.abs(lean(s, H, s.n + 19)); if (m.wait! > 14 && (lv === 0 || off < 1.4 + (2 - lv) * 1.6 || m.wait! > 110) || s.n > s.t0 + s.tl - 14) r.a = false; } return r; },
  score: s => s.g.map((_, k) => (s.lost === k ? 0 : s.lost < 0 ? 0 : 1)), show: (s, me) => `${s.g[me]!.pt}개`,
};
export default def;
