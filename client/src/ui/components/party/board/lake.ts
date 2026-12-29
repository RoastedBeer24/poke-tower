import { BOARDS } from '../../../../game/games/party/boards';
import { hdSky } from '../../../scene/hdSky';
import type { BoardLook, Shown } from '../board';
// 얼어붙은 호수: the ice round a space gives a little with everybody who stands on it (`b.b.crack[i]` 0-3: fine lines, a net of them, dark water between the plates); when it breaks there is a hole with floes in it, which freezes over again.
const SUN = hdSky(16.9, { shafts: 0.9, glow: 0.7 }), LIGHT = { ...SUN, sun: [1.2, 0.95, 0.74] as [number, number, number], sky: [0.25, 0.35, 0.62] as [number, number, number], gnd: [0.14, 0.17, 0.22] as [number, number, number], fog: [0.6, 0.62, 0.78] as [number, number, number], haze: 0.3, expo: 0.9, bloom: 0.3, me: [0, 0] as [number, number] }, S = BOARDS.lake.spaces, ICE = S.map((s, i) => ({ ...s, i })).filter(s => s.tag === 'ice');
interface Mem { lv: number[]; at: number[]; hole: { i: number; t: number }[]; flake: number }
const mem = new WeakMap<Shown, Mem>(), tip = (ax: number, ay: number): [number, number, number, number] => { const l = Math.hypot(ax, ay, 1); return [ax / l, ay / l, 0, 1 / l]; };
const look: BoardLook = {
  light: () => LIGHT, mons: ['spheal', 'swinub', 'snorunt', 'delibird'],
  draw: (d, b) => {
    const t = b.t, C = (b.b.crack as number[] | undefined) ?? []; let m = mem.get(b); if (!m) mem.set(b, m = { lv: S.map((_, i) => C[i] ?? 0), at: S.map(() => -9), hole: [], flake: 0 });
    for (const s of ICE) { const k = C[s.i] ?? 0; if (k !== m.lv[s.i]) { if (k > (m.lv[s.i] ?? 0)) m.at[s.i] = t; m.lv[s.i] = k; } if (!k) continue; const u = t - (m.at[s.i] ?? -9), jump = u < 0.3 ? 0.7 + u : 1, trem = k === 3 ? Math.sin(t * 23 + s.i) * 0.5 : 0; d.thing('crack' + Math.min(3, k), s.x + trem, s.y, 0.5 + (s.i % 3) * 0.35, { k: jump }); if (k === 3) { const p = 0.5 + 0.5 * Math.sin(t * 4.4); d.mark(g => { g.strokeStyle = `rgba(20,60,130,${0.25 + p * 0.45})`; g.lineWidth = 2; g.beginPath(); g.ellipse(s.x, s.y, 45 + p * 3, 45 + p * 3, 0, 0, 7); g.stroke(); }); } }
    m.hole = m.hole.filter(h => t - h.t < 3.4); for (const h of m.hole) { const s = S[h.i]!, u = t - h.t; if (u < 1.5) { d.thing('hole', s.x, s.y, 5.4, { k: Math.min(1, 0.4 + u * 4) * (u > 1.1 ? 1 - (u - 1.1) * 0.6 : 1) }); for (let q = 0; q < 6; q++) { const a = q * 1.05 + 0.3, r = 27 + Math.min(10, u * 26), up = Math.max(0, Math.sin(Math.min(1, u * 2.2) * Math.PI)) * 13; d.thing('floe' + (q % 3), s.x + Math.cos(a) * r, s.y + Math.sin(a) * r * 0.9, 8 + up + Math.sin(t * 5 + q) * 0.8, { turn: a, q: tip(Math.sin(t * 4 + q) * 0.12 + up * 0.03, Math.cos(t * 3.4 + q) * 0.12), k: u > 1.1 ? Math.max(0.1, 1 - (u - 1.1) * 2.4) : 1 }); } } if (u > 1.05) d.thing('skin', s.x, s.y, u < 2.4 ? 6.2 : 6.2 - (u - 2.4) * 6, { k: Math.min(1, (u - 1.05) * 3) }); }
    // flakes on the wind, the fire by the shore, smoke from the chimney
    if (t > m.flake) { m.flake = t + 1.1; const x = -260 + Math.random() * 520, y = -120 + Math.random() * 240; d.burst('puffsnow', x, y, 3, 0.6); } d.flame('camp', 'flame', 262, 212, 3, 1.3); d.lamp(262, 214, 16, 80, 0.7 + Math.sin(t * 9) * 0.06, 1); d.flame('chimney', 'smoke', -112, -222, 78, 0.8);
    // those who live here
    const rx = -96 + Math.sin(t * 0.4) * 52, ry = 72 + Math.sin(t * 0.8) * 10; d.poke('spheal', rx, ry, 0, 'walk', t, Math.cos(t * 0.4) > 0 ? 0 : Math.PI, { k: 0.95 }); d.shade(rx, ry, 7, 3.5); d.poke('swinub', 232, 212, 0, 'idle', t, 0.3, { k: 0.9 }); d.shade(232, 212, 6, 3); d.poke('snorunt', 290, 206, 0, 'idle', t + 1, Math.PI - 0.4, { k: 0.95 }); d.shade(290, 206, 6, 3); d.poke('delibird', -170, -188, 0, 'idle', t + 2, Math.PI / 2, { k: 0.95 }); d.shade(-170, -188, 6, 3);
  },
  on: (d, e, b) => { const m = mem.get(b); if (e[1] === 'crack') { const s = S[Number(e[2])]; if (!s) return; const k = Number(e[3]); d.sound('crack', 0.45 + k * 0.18); d.burst('snowhit', s.x, s.y + 12, 3, 0.5 + k * 0.15); if (k === 3) d.shake(2); } if (e[1] === 'broke') { const i = Number(e[3]), s = S[i]; if (!s) return; m?.hole.push({ i, t: b.t }); d.sound('crack', 1); d.sound('splash', 0.9); d.shake(6); d.burst('bigsplash', s.x, s.y, 5, 1.1); d.burst('shatter', s.x, s.y + 8, 8, 1.1); d.burst('ripple', s.x, s.y, 6, 1.2); } },
};
export default look;
