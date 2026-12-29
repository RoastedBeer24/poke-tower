import { BOARDS } from '../../../../game/games/party/boards';
import { dimSky } from '../../../scene/hdSky';
import type { BoardLook, Shown } from '../board';
// 뉴보라 발전소: a beam between two posts shuts the short cut whose colour is on (`b.b.on`: 0 blue in the west, 1 green in the north); the switch plates under the button spaces, the heart of the plant and the posts show that colour.
const DIM = dimSky('asdal/newmauville', 12)!, LIGHT = { ...DIM, sun: [0.6, 0.54, 0.46] as [number, number, number], sky: [0.2, 0.24, 0.32] as [number, number, number], gnd: [0.1, 0.1, 0.12] as [number, number, number], haze: 0.16, shaft: 0.35, bloom: 0.26, expo: 1, me: [0, 0] as [number, number] };
const S = BOARDS.plant.spaces, BUTTONS = S.map((s, i) => ({ ...s, i })).filter(s => s.tag === 'button'), GATES = (BOARDS.plant.gates ?? []).map(([a, b, k]) => { const A = S[a]!, C = S[b]!, L = Math.hypot(C.x - A.x, C.y - A.y); const v = k ? 0.6 : 0.5; return { k, x: A.x + (C.x - A.x) * v, y: A.y + (C.y - A.y) * v, n: [-(C.y - A.y) / L, (C.x - A.x) / L] as const }; });
const HEART: [number, number] = [151, -52], JARS: [number, number][] = [[92, -78], [206, -70], [222, -14], [84, -20]], VENTS: [number, number, number][] = [[-206, 60, 2], [-178, -48, 34], [-350, 40, 30], [400, 60, 40]];
const mem = new WeakMap<Shown, { a: number; w: number; t: number; was: number; now: number; zap: number }>();
const look: BoardLook = {
  light: () => LIGHT, mons: ['magnemite', 'voltorb', 'electrike', 'pichu'],
  draw: (d, b) => {
    const on = Number(b.b.on ?? 0), t = b.t, since = b.since('beam'); let m = mem.get(b); if (!m) mem.set(b, m = { a: 0, w: 1.2, t, was: on, now: on, zap: 0 }); if (m.now !== on) { m.was = m.now; m.now = on; }
    const dt = Math.min(0.1, Math.max(0, t - m.t)); m.t = t; m.w += ((since < 1.4 ? 7 : 1.3) - m.w) * Math.min(1, dt * 3); m.a += m.w * dt; const flick = since < 0.45 && Math.floor(since * 18) % 2 === 0;
    d.thing('heart' + (flick ? 1 - on : on), HEART[0], HEART[1], 0, { glow: 0.04 + Math.sin(t * 3) * 0.04 + (since < 1 ? 0.3 * (1 - since) : 0) }); d.thing('rotor', HEART[0], HEART[1], 44.6, { turn: m.a }); d.lamp(HEART[0], HEART[1] + 18, 30, 120, 0.3 + Math.sin(t * 3) * 0.04, 0); d.thing('fan', 150, 108, -9, { turn: t * 2.4 });
    for (const g of GATES) { const lit = g.k === on && !(since < 0.3), turn = Math.atan2(g.n[1], g.n[0]); for (const s of [-1, 1]) d.thing(`post${g.k}${lit ? 1 : 0}`, g.x + g.n[0] * 25 * s, g.y + g.n[1] * 25 * s, 0); if (lit) { const u = Math.min(1, (since - 0.3) / 0.25); d.thing(`beam${g.k}${Math.floor(t * 14) % 3}`, g.x, g.y, 0, { turn, kz: u, glow: 0.1 + 0.1 * Math.sin(t * 40) }); d.lamp(g.x, g.y, 14, 60, 0.3, 0); d.mark(c => { const q = c.createRadialGradient(g.x, g.y, 2, g.x, g.y, 34); q.addColorStop(0, g.k ? 'rgba(90,255,130,.5)' : 'rgba(90,200,255,.5)'); q.addColorStop(1, 'rgba(80,200,255,0)'); c.fillStyle = q; c.fillRect(g.x - 34, g.y - 34, 68, 68); }); } }
    for (const s of BUTTONS) d.thing('plate' + on, s.x, s.y, 0.6, { glow: 0.05 + 0.08 * Math.sin(t * 2.6 + s.i) });
    // sparks between the jars now and then, steam from the pipes, those who live here
    if (t > m.zap) { m.zap = t + 1.4 + Math.random() * 2.2; const j = JARS[Math.floor(Math.random() * JARS.length)]!; d.burst('zap', j[0], j[1] + 2, 28, 0.6); d.burst('sparks', j[0], j[1] + 2, 26, 0.7); }
    VENTS.forEach(([x, y, z], i) => { if ((t * 0.12 + i * 0.31) % 1 < 0.4) d.flame('steam' + i, 'steam', x, y, z, 0.7); });
    const mx = 24 + Math.sin(t * 0.35) * 40, my = -112 + Math.sin(t * 0.7) * 6; d.poke('magnemite', mx, my, 16 + Math.sin(t * 2) * 3, 'idle', t, Math.PI / 2, { k: 0.9 }); d.shade(mx, my, 5, 2.5); d.poke('voltorb', -118, 40 + 2, 0, 'idle', t, Math.PI / 2, { k: 0.85 }); d.shade(-118, 42, 6, 3); d.poke('electrike', 100, 142, 0, 'idle', t + 1, Math.PI / 2, { k: 0.9 }); d.shade(100, 142, 6, 3); d.poke('pichu', 214, 118, 0, 'idle', t + 2, Math.PI / 2, { k: 0.9 }); d.shade(214, 118, 5, 2.5);
  },
  on: (d, e, b) => { if (e[1] !== 'beam') return; const on = Number(e[2]), who = b.b.on; void who; d.sound('zap', 0.9); d.sound('charge', 0.6); d.shake(3.5); for (const s of BUTTONS) d.burst('sparks', s.x + 18, s.y + 6, 4, 0.7); for (const g of GATES) for (const s of [-1, 1]) d.burst(g.k === on ? 'zap' : 'puff', g.x + g.n[0] * 25 * s, g.y + g.n[1] * 25 * s + 1, 22, g.k === on ? 1 : 0.7); d.burst('bolt', HEART[0], HEART[1] + 12, 40, 0.9); },
};
export default look;
