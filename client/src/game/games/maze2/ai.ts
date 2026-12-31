// 시공의 미궁 2.0: what somebody nobody steers does: my own companions, and the wild ones by their nature (herds that graze, sleepers, those that defend their place, those that hunt). It sees what a player sees (whom, which attacks are coming) and gives the
// same `Input` a player's hands give.
import { CELL, STEP } from './land';
import { mv, type Mv } from './moves';
import { DT, REACH, wrap, type Input, type Mon, type World } from './world';
const none = (m: Mon): Input => ({ mx: 0, my: 0, ax: m.x + Math.cos(m.a) * 40, ay: m.y + Math.sin(m.a) * 40, tid: 0, press: -1, roll: false });
/** what my side has been told to do */
export type Order = 'free' | 'gather' | 'focus' | 'save';
export const orders: { k: Order; tid: number }[] = [{ k: 'free', tid: 0 }];
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
/** a way to somewhere: straight if one can, else along cells */
function towards(w: World, m: Mon, x: number, y: number, i: Input, stop = 4) {
  const d = Math.hypot(x - m.x, y - m.y); if (d <= stop) return; const L = w.land, clear = () => { if (m.gait.fly) return !L.hits(m.x, m.y, L.top * STEP + 4, x, y, L.top * STEP + 4); const n = Math.ceil(d / 6); let z = L.z(m.x, m.y); for (let k = 1; k <= n; k++) { const X = m.x + (x - m.x) * k / n, Y = m.y + (y - m.y) * k / n; if (!L.open(X, Y, z, m.gait)) return false; const q = L.z(X, Y); if (z - q > 8 && !L.rampAt(X, Y)) return false; z = q; } return true; };
  const A = m.ai; if (d < 150 && clear()) { A.path = []; i.mx = (x - m.x) / d; i.my = (y - m.y) / d; return; }
  if (!A.path.length && w.t > A.pt || Math.hypot(A.gx - x, A.gy - y) > 34 && w.t > A.pt) { A.path = L.way(m.x, m.y, x, y, m.gait) ?? []; A.pt = w.t + 0.5 + w.rnd() * 0.3; A.gx = x; A.gy = y; }
  while (A.path.length && Math.hypot(A.path[0]![0] - m.x, A.path[0]![1] - m.y) < 7) A.path.shift(); const p = A.path[0]; if (!p) { i.mx = (x - m.x) / d; i.my = (y - m.y) / d; return; } const e = Math.hypot(p[0] - m.x, p[1] - m.y) || 1; i.mx = (p[0] - m.x) / e; i.my = (p[1] - m.y) / e;
}
/** Is something about to strike where it stands? The way out, or null. */
export function danger(w: World, m: Mon): { x: number; y: number; soon: number } | null {
  let out: { x: number; y: number; soon: number } | null = null; const add = (x: number, y: number, soon: number) => { if (!out || soon < out.soon) out = { x, y, soon }; };
  for (const q of w.areas) { if (q.side === m.side && q.k !== 'fire') continue; const d = dist(q, m), left = q.tell - q.t; if (q.k === 'ring') continue; if (q.k === 'trap' && !w.grounded(m)) continue; if (d < q.r + m.r + 3) { const a = d > 1 ? Math.atan2(m.y - q.y, m.x - q.x) : w.rnd() * 6.28; add(Math.cos(a), Math.sin(a), Math.max(0, left)); } }
  for (const s of w.shots) { if (s.side === m.side) continue; if (s.arc) { if (dist(s.arc, m) < s.r + m.r + 3) { const a = Math.atan2(m.y - s.arc.y, m.x - s.arc.x + 0.01); add(Math.cos(a), Math.sin(a), s.arc.T - s.t); } continue; } const v = Math.hypot(s.vx, s.vy), c = s.vx / v, q = s.vy / v, X = m.x - s.x, Y = m.y - s.y, al = X * c + Y * q, off = -X * q + Y * c; if (al > 0 && al < 110 && Math.abs(off) < m.r + s.r + 4) add(-q * (off >= 0 ? 1 : -1), c * (off >= 0 ? 1 : -1), al / v); }
  for (const f of w.mons) { const A = f.act; if (!A || f.side === m.side || f.down) continue; const v = mv(A.id), left = A.load + A.wind - A.t; if (left < 0 || v.cat === 'z' && v.way !== 'curse') continue; const d = dist(f, m), a = Math.atan2(m.y - f.y, m.x - f.x), off = wrap(a - A.a); const side = off >= 0 ? 1 : -1, px = -Math.sin(A.a) * side, py = Math.cos(A.a) * side;
    if (v.way === 'blow' && d < f.r + REACH + v.r + m.r + 26 && Math.abs(off) < 1) add(Math.cos(a), Math.sin(a), left); if (v.way === 'rush' && d < v.reach + 20 && Math.abs(Math.sin(off)) * d < f.r + m.r + 6 && Math.cos(off) > 0) add(px, py, left + d / 330); if (v.way === 'ray' && d < v.reach && Math.abs(Math.sin(off)) * d < v.r + m.r + 5 && Math.cos(off) > 0) add(px, py, left); if (v.way === 'breath' && d < v.reach + m.r && Math.abs(off) < v.r + 0.15) add(d < v.reach * 0.6 ? px : Math.cos(a), d < v.reach * 0.6 ? py : Math.sin(a), left);
    if ((v.way === 'burst' || v.way === 'quake' || v.way === 'sound') && d < v.reach + m.r) add(Math.cos(a), Math.sin(a), left + (v.way === 'burst' ? 0 : d / 240)); }
  return out;
}
/** how far off one wants to stand to use it, and whether it would come through from here */
const span = (v: Mv, m: Mon, f: Mon) => ({ blow: m.r + f.r + REACH + 30, rush: v.reach * 0.85 + f.r, shot: v.reach * 0.8, lob: v.reach * 0.9, ray: v.reach * 0.85, breath: v.reach * 0.8, sound: v.reach * 0.75, quake: v.reach * 0.75, burst: v.reach * 0.8, fall: v.reach * 0.9, curse: v.reach * 0.85, self: 260, side: 260 }[v.way]);
/** what it is worth to use that now, about in shares of the foe's HP */
export function worth(w: World, m: Mon, i: number, f: Mon | null): number {
  const s = m.mv[i]!, v = mv(s.id); if (s.n < 1 || m.vol.taunt && v.cat === 'z') return 0; const d = f ? dist(m, f) : 999;
  if (v.cat !== 'z') {
    if (!f || f.hide) return 0; if (d > span(v, m, f)) return 0; if (Math.abs(f.z - m.z) > STEP * 1.1 && ['blow', 'rush', 'breath', 'quake', 'burst'].includes(v.way)) return 0; if (['shot', 'ray', 'breath', 'curse'].includes(v.way) && w.land.hits(m.x, m.y, m.z + m.h * 0.45, f.x, f.y, f.z + f.h * 0.5)) return 0; if (v.type === 'Ground' && !w.grounded(f)) return 0;
    const q = w.damage(v, m, f, false); let n = Math.min(1, q.n * (v.hits[0] + v.hits[1]) / 2 / Math.max(1, f.hp)) * (v.acc > 1 ? 1 : 0.6 + v.acc * 0.4); if (!q.eff) return 0; if (v.boom) n *= m.hp < m.max * 0.25 ? 1 : 0; if (v.load) n *= 0.7; if (v.tired) n *= q.n >= f.hp ? 1 : 0.55; if (v.recoil && m.hp < m.max * 0.3) n *= 0.5;
    if (['burst', 'quake', 'sound', 'breath', 'fall', 'lob'].includes(v.way)) n *= 1 + 0.35 * (w.mons.filter(o => o.side !== m.side && !o.down && o !== f && dist(o, f) < 40).length); if (v.way === 'quake') n *= 1 - 0.3 * w.mons.filter(o => o.side === m.side && o !== m && !o.down && w.grounded(o) && dist(o, m) < v.reach).length; if (v.ail && !f.ail) n += 0.12 * v.ail.p; if (v.flinch) n += 0.05; if (v.id === 'fakeout' || v.id === 'suckerpunch') n *= f.act ? 1.3 : 0.7; return n;
  }
  const hurt = 1 - m.hp / m.max, fight = w.fighting; if (!fight) return 0;
  if (v.heal) { const who = v.way === 'side' ? w.mons.filter(o => o.side === m.side && !o.down).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]! : m, h = 1 - who.hp / who.max; return h > 0.45 ? h : 0; } if (v.guard) { const q = danger(w, m); return q && q.soon < 0.3 ? 0.4 : 0; }
  if (v.ail || v.conf || v.id === 'leechseed' || v.id === 'yawn') { if (!f || d > span(v, m, f) || f.ail && v.ail || f.vol.conf && v.conf || f.vol.seed && v.id === 'leechseed') return 0; if (v.id === 'thunderwave' && f.types.some(t => t === 'Electric' || t === 'Ground')) return 0; if (v.flags.powder && f.types.includes('Grass')) return 0; if (v.ail?.st === 'brn' && f.types.includes('Fire')) return 0; return f.hp > f.max * 0.4 ? 0.3 : 0.05; }
  if (v.own && !v.wx) { const b = Object.entries(v.own.b).reduce((n, [k, q]) => n + Math.max(0, q!) * ((m.bst[k as 'atk'] ?? 0) >= 2 ? 0 : 1), 0); return hurt < 0.4 && d > 60 ? b * 0.14 : b * 0.05; } if (v.foe) return f && d < span(v, m, f) && (Object.keys(v.foe.b) as 'atk'[]).every(k => (f.bst[k] ?? 0) > -2) ? 0.16 : 0;
  if (v.wx) return w.wx?.k === v.wx ? 0 : 0.35; if (v.fd) return w.fd?.k === v.fd ? 0 : 0.3; if (v.wall) return w.walls.some(q => q.side === m.side && q.k === v.wall) ? 0 : 0.28; if (v.lay) return f && d < 150 && w.areas.filter(q => q.k === 'trap' && q.m === v.id && q.side === m.side).length < 2 ? 0.15 : 0; if (v.id === 'substitute') return !m.vol.sub && hurt < 0.4 ? 0.2 : 0; if (v.id === 'rest') return hurt > 0.65 ? 0.8 : 0; if (v.id === 'focusenergy') return m.vol.focus ? 0 : 0.12; return 0;
}
/** fights somebody: which move, from where, and out of the way of what comes */
function fight(w: World, m: Mon, f: Mon, i: Input, keen: number) {
  const A = m.ai, d = dist(m, f); i.ax = f.x; i.ay = f.y; i.tid = f.id;
  const q = danger(w, m); if (q && !m.act) { const see = A.skill * (m.side ? 0.85 : 1); if (q.soon < 0.26 && m.wait <= 0 && w.rnd() < see * DT * 9) { i.mx = q.x; i.my = q.y; i.roll = true; return; } if ((m.id * 7 + Math.floor(w.t * 1.7)) % 10 < see * 10) { const nx = m.x + q.x * 14, ny = m.y + q.y * 14; if (w.land.open(nx, ny, m.z, m.gait)) { i.mx = q.x; i.my = q.y; return; } } }
  if (m.act) { const v = mv(m.act.id); if (v.way !== 'blow' && v.way !== 'rush' && d < 50) { i.mx = (m.x - f.x) / d; i.my = (m.y - f.y) / d; } return; }
  A.think -= DT; if (A.think <= 0) { A.think = (0.16 + (1 - A.skill) * 0.5 + w.rnd() * 0.2) * (m.side ? 1.7 : 1) / keen; let best = 0.02, k = -1; for (let j = 0; j < m.mv.length; j++) { const n = worth(w, m, j, f) * (0.75 + w.rnd() * 0.5); if (n > best) { best = n; k = j; } } const o = m.side === 0 ? orders[0]! : null; if (k >= 0 && !(o?.k === 'save' && mv(m.mv[k]!.id).uses < 3 && best < 0.35)) { i.press = k; return; } }
  // where to stand: as near as the best move it has left asks for
  let want = 40, top = 0; for (const s of m.mv) { const v = mv(s.id); if (v.cat === 'z') continue; const e = w.damage(v, m, f, false).n * (s.n >= 1 ? 1 : 0.35); if (e > top) { top = e; want = span(v, m, f) * (v.way === 'blow' ? 0.5 : 0.78); } }
  const see = !w.land.hits(m.x, m.y, m.z + m.h * 0.5, f.x, f.y, f.z + f.h * 0.5), high = Math.abs(f.z - m.z) > STEP * 0.9; if (d > want || !see || high && want < 90) { towards(w, m, f.x, f.y, i, Math.min(want * 0.8, 12 + m.r + f.r)); } else if (d < want * 0.55 && want > 70) { const a = Math.atan2(m.y - f.y, m.x - f.x) + 0.5 * (m.id % 2 ? 1 : -1), x = m.x + Math.cos(a) * 16, y = m.y + Math.sin(a) * 16; if (w.land.open(x, y, m.z, m.gait) && w.land.z(x, y) > m.z - 12) { i.mx = Math.cos(a); i.my = Math.sin(a); } } else { const a = Math.atan2(f.y - m.y, f.x - m.x) + Math.PI / 2 * (Math.floor(w.t / 2.3 + m.id * 0.7) % 2 ? 1 : -1), x = m.x + Math.cos(a) * 14, y = m.y + Math.sin(a) * 14; if (w.land.open(x, y, m.z, m.gait) && w.land.z(x, y) > m.z - 12) { i.mx = Math.cos(a) * 0.55; i.my = Math.sin(a) * 0.55; } }
}
function ally(w: World, m: Mon): Input {
  const i = none(m), me = w.of(w.lead[0]!) ?? m, o = orders[0]!, d = dist(m, me), foes = w.mons.filter(f => f.side && !f.down && !f.hide && (f.ai.mood === 'fight' || o.k === 'focus' && o.tid === f.id));
  // somebody of ours lies there and nobody is near: help
  const lies = w.mons.find(q => q.side === 0 && q.down); if (lies && !foes.some(f => dist(f, lies) < 80) && !w.mons.some(q => q.side === 0 && !q.down && q !== m && dist(q, lies) < 26)) { towards(w, m, lies.x, lies.y, i, 18); return i; }
  if (o.k === 'gather' && d > 34) { towards(w, m, me.x, me.y, i, 26); const q = danger(w, m); if (q && q.soon < 0.25) { i.mx = q.x; i.my = q.y; i.roll = m.wait <= 0; } return i; }
  let f = o.k === 'focus' ? foes.find(q => q.id === o.tid) : undefined; if (!f) f = foes.filter(q => dist(q, me) < 260).sort((a, b) => dist(a, m) + a.hp / a.max * 40 - (a.id === m.ai.tid ? 30 : 0) - (dist(b, m) + b.hp / b.max * 40 - (b.id === m.ai.tid ? 30 : 0)))[0];
  if (f && d < 230) { m.ai.tid = f.id; fight(w, m, f, i, 1); return i; }
  // it comes along: beside and a little behind, each on its own side
  const n = w.mons.filter(q => q.side === 0 && !q.down && q !== me).indexOf(m), a = me.a + Math.PI + (n % 2 ? 0.75 : -0.75), x = me.x + Math.cos(a) * 30, y = me.y + Math.sin(a) * 30, L = w.land, ok = L.open(x, y, me.z, m.gait) && Math.abs(L.z(x, y) - L.z(me.x, me.y)) < 8; const gx = ok ? x : me.x, gy = ok ? y : me.y, e = Math.hypot(gx - m.x, gy - m.y); if (e > 16 || m.ai.path.length) { towards(w, m, gx, gy, i, ok ? 7 : 24); const k = Math.min(1, 0.35 + e / 60); i.mx *= k; i.my *= k; } return i;
}
export const NOTICE = 105;
function wild(w: World, m: Mon): Input {
  const i = none(m), A = m.ai, team = w.mons.filter(q => q.side === 0 && !q.down && !q.hide), near = team.sort((a, b) => dist(a, m) - dist(b, m))[0], herd = () => w.mons.filter(q => q.side && !q.down && q !== m && A.herd && q.ai.herd === A.herd);
  const rouse = (by: number) => { if (A.mood === 'fight' || A.mood === 'alert' || A.mood === 'flee') return; A.mood = A.temper === 'shy' ? 'flee' : 'alert'; A.t = w.t + (A.mood === 'flee' ? 5 : 0.7); A.tid = by; w.say('notice', m, A.mood); if (A.mood === 'alert') m.a = Math.atan2((w.of(by)?.y ?? m.y) - m.y, (w.of(by)?.x ?? m.x) - m.x); };
  if (w.t - m.hurtAt < 0.1) { if (m.ail === 'slp') return i; const was = A.mood; rouse(m.by); if (was !== 'fight') for (const q of herd()) if (dist(q, m) < 170 && q.ai.mood !== 'fight' && q.ai.mood !== 'alert') { q.ai.mood = q.ai.temper === 'shy' ? 'flee' : 'alert'; q.ai.t = w.t + 0.7 + w.rnd() * 0.5; q.ai.tid = m.by; w.say('notice', q, 'alert'); } }
  // who comes too near: seen later in the tall grass, and by a sleeper hardly at all
  if (near && ['calm', 'home', 'sleep'].includes(A.mood)) { const d = dist(near, m), hid = w.land.grass(near.x, near.y) && Math.hypot(near.vx, near.vy) < 70 ? 0.45 : 1, sees = Math.abs(wrap(Math.atan2(near.y - m.y, near.x - m.x) - m.a)) < 1.5 ? 1 : 0.6, r = NOTICE * hid * sees * (A.mood === 'sleep' ? 0.2 : 1); if ((A.temper === 'bold' && Math.hypot(near.x - A.hx, near.y - A.hy) < 115 || A.temper === 'hunter' || A.temper === 'shy' || A.temper === 'sleepy' && A.mood === 'sleep') && d < r && Math.abs(near.z - m.z) < STEP * 2.2) rouse(near.id); }
  switch (A.mood) {
    case 'alert': if (w.t > A.t) { A.mood = 'fight'; A.think = 0.2 + w.rnd() * 0.5; } return i;
    case 'fight': { let f = w.of(A.tid); if (m.vol.taunt || f && !f.down && !f.hide && w.rnd() > DT * 0.35) { /* stays with it */ } else { f = near ?? null; if (f) A.tid = f.id; } if (!f || f.down) { f = near ?? null; if (!f) { A.mood = 'home'; return i; } A.tid = f.id; } if (Math.hypot(m.x - A.hx, m.y - A.hy) > 330 || dist(f, m) > 300) { A.mood = 'home'; A.t = w.t + 12; A.path = []; return i; } fight(w, m, f, i, 1); return i; }
    case 'flee': { if (w.t > A.t || !near) { A.mood = 'home'; A.t = w.t + 8; return i; } const a = Math.atan2(m.y - near.y, m.x - near.x); for (const o of [0, 0.6, -0.6, 1.2, -1.2, 2, -2]) { const x = m.x + Math.cos(a + o) * 22, y = m.y + Math.sin(a + o) * 22; if (w.land.open(x, y, m.z, m.gait)) { i.mx = Math.cos(a + o); i.my = Math.sin(a + o); break; } } if (dist(near, m) < 34) { let b = 0.03, k = -1; m.mv.forEach((_, j) => { const n = worth(w, m, j, near); if (n > b) { b = n; k = j; } }); if (k >= 0 && w.rnd() < DT * 1.5) { i.ax = near.x; i.ay = near.y; i.tid = near.id; i.press = k; } } return i; }
    case 'home': m.hp = Math.min(m.max, m.hp + m.max * DT * 0.04); towards(w, m, A.hx, A.hy, i, 20); i.mx *= 0.7; i.my *= 0.7; if (Math.hypot(m.x - A.hx, m.y - A.hy) < 24 || w.t > A.t + 14) { A.mood = A.temper === 'sleepy' ? 'sleep' : 'calm'; A.path = []; } return i;
    case 'sleep': return i;
    default: { // grazing: a few steps, a stop; a herd keeps together
      if (w.t > A.t) { A.t = w.t + 2 + w.rnd() * 4.5; const r = m.gait.swim && w.land.water(A.hx, A.hy) ? 60 : 44; A.gx = m.x; A.gy = m.y; if (w.rnd() < 0.7) for (let n = 0; n < 8; n++) { const a = w.rnd() * 6.283, d = w.rnd() * r, x = A.hx + Math.cos(a) * d, y = A.hy + Math.sin(a) * d; if (w.land.open(x, y, m.z, m.gait) && Math.abs(w.land.z(x, y) - w.land.z(m.x, m.y)) < 8 && (!m.gait.swim || m.gait.fly || !w.land.water(A.hx, A.hy) || w.land.water(x, y))) { A.gx = x; A.gy = y; break; } } }
      const d = Math.hypot(A.gx - m.x, A.gy - m.y); if (d > 5) { i.mx = (A.gx - m.x) / d * 0.36; i.my = (A.gy - m.y) / d * 0.36; } return i; }
  }
}
export const think = (w: World, m: Mon): Input => (m.side === 0 ? ally(w, m) : wild(w, m));
export const cellOf = (x: number, y: number) => [Math.floor(x / CELL), Math.floor(y / CELL)] as const;
