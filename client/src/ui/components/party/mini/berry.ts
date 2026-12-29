import { falling, HOME, MAX, skyZ, type Berry } from '../../../../game/games/party/mini/berry';
import { hdSky } from '../../../scene/hdSky';
import { tallOf } from '../mons';
import type { View } from '../stage';
const LIGHT = hdSky(14.6, { dull: 0, glow: 0.6 }), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), COL = ['#ff7a6a', '#8ab4ff', '#ffd23e'], pop = [0, 0, 0, 0], lean = [0, 0, 0, 0];
const view: View<Berry> = {
  stage: 'berry', light: () => LIGHT, cam: () => ({ x: 0, y: 8, w: 370, h: 318 }),
  draw: (d, s) => {
    { const a = d.t * 0.7; d.thing('sails', -118, -141, 66, { q: [0, Math.sin(a / 2), 0, Math.cos(a / 2)] }); }
    HOME.forEach(([x, y], k) => { if (k >= s.g.length) return; const u = d.t - pop[k]!, q = u < 0.3 ? Math.sin(u * 21) * (0.3 - u) * 0.35 : 0; d.thing('bask' + k, x, y, 0, { k: 1 + q, kz: 1 - q }); const n = s.in[k]!; if (n) d.thing('heap' + (n < 5 ? 1 : n < 13 ? 2 : n < 26 ? 3 : 4), x, y, n < 5 ? 0 : 1, { turn: k * 1.3, k: 1 + q }); });
    // where they will land
    d.mark(g => { for (const b of s.b) { if (!falling(s, b)) continue; const T = (b[7] - s.n - d.frac) / 60, u = clamp(1 - T / 1.2, 0, 1), nut = b[0] === 3; g.globalAlpha = 0.2 + u * 0.4; g.fillStyle = nut ? '#7a1420' : '#14301c'; g.beginPath(); g.arc(b[1], b[2], nut ? 5 + u * 11 : 3 + u * 5, 0, 7); g.fill(); if (nut) { g.globalAlpha = Math.floor(d.t * 10) & 1 ? 1 : 0.65; g.strokeStyle = '#ff5a48'; g.lineWidth = 2; g.beginPath(); g.arc(b[1], b[2], 17, 0, 7); g.stroke(); } else { g.globalAlpha = 0.35 + u * 0.55; g.strokeStyle = b[0] === 2 ? '#ffe27a' : '#ffffff'; g.lineWidth = b[0] === 2 ? 2 : 1.2; g.beginPath(); g.arc(b[1], b[2], 9 + T * 12, 0, 7); g.stroke(); } g.globalAlpha = 1; }
      const me = d.me, h = HOME[me], n = s.p[me]?.length ?? 0; if (h && n >= 3) { g.globalAlpha = 0.55 + Math.sin(d.t * 6) * 0.3; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(h[0], h[1], 34, 0, 7); g.stroke(); g.globalAlpha = 1; } });
    for (const b of s.b) { const f = d.frac / 60; if (falling(s, b)) { const z = skyZ(s, b, d.frac); if (z < 250) d.thing('b' + b[0], b[1], b[2], z, { turn: d.t * 3 + b[9] }); continue; } const old = s.n - b[7]; if (old > 330 && Math.floor(d.t * 9) & 1) continue; const mv = b[3] > 0; d.thing('b' + b[0], b[1] + b[4] * f, b[2] + b[5] * f, Math.max(0, b[3] + (mv ? b[6] * f : 0)), { turn: b[9] + (mv ? d.t * 8 : 0) }); if (mv) d.shade(b[1], b[2], 5, 3); if (b[0] === 2 && !mv && s.n % 40 === 0 && d.frac < 0.5) d.burst('getgreen', b[1], b[2], 6, 0.35); }
    d.guys(s);
    s.g.forEach((g, k) => { const l = s.p[k]!; lean[k]! += (clamp(-g.vx * 0.05, -5, 5) - lean[k]!) * Math.min(1, d.dt * 9); if (!l.length) return; const p = d.spot(k, g), top = p.z + tallOf(d.mons[k] ?? 'eevee') * 0.86; let z = top; l.forEach((q, i) => { const w = Math.sin(d.t * 7 + i * 0.7) * 0.25 * i * clamp(Math.hypot(g.vx, g.vy) / 60, 0.2, 1); d.thing('b' + q, p.x + lean[k]! * (i / MAX) * (1 + i * 0.12) * 1.6 + w, p.y + 0.4, z, { turn: i * 1.9, k: 0.92 }); z += q === 2 ? 9 : 7.6; }); if (s.n < s.ds[k]!) return; if (l.length === MAX && Math.floor(d.t * 2) & 1) d.flame('full' + k, 'sparks', p.x, p.y, z, 0.3); });
    s.g.forEach((g, k) => { if (s.n < s.ds[k]!) d.flame('dash' + k, 'wake', g.x, g.y + 1, 0, 0.7); });
  },
  on: (d, e, s, me) => { const [, k, a, b, c, v, q] = e as [number, string, number, number, number, number, number];
    if (k === 'catch') { if (v === me) d.sound('pop', 0.6); d.burst(q === 2 ? 'get' : 'getgreen', b, c, 16, q === 2 ? 0.8 : 0.45); return true; } if (k === 'plop') { d.burst('puff', b, c, 0, 0.5); return true; }
    if (k === 'in') { pop[a] = d.t; if (a === me) d.sound('ding', 0.75); else d.sound('ding', 0.25); d.burst('get', b, c, 14, 0.5 + v * 0.07); d.word('+' + v, b + (s.n % 5 - 2) * 5, c, 24 + (s.ch[a]! % 6) * 4, COL[q] ?? '#fff', 14 + Math.min(10, v * 1.4), 0.8); return true; }
    if (k === 'spill') { d.sound('pop'); d.burst('leaves', b, c, 16, 0.8); if (v >= 3) d.word('와르르!', b, c, 40, '#ffb0a0', 18, 0.9); return true; } if (k === 'nut') { d.sound('stomp', 0.7); d.burst('dust', b, c, 0, 0.9); d.burst('rocks', b, c, 2, 0.5); return true; }
    if (k === 'dash') { d.sound('dash', 0.7); d.burst('puff', b, c, 0, 0.8); return true; } if (k === 'throw') { d.sound('throw', 0.8); return true; } if (k === 'rain') { d.sound('fanfare', 0.7); d.word('열매 소나기!', 0, 0, 60, '#ffe27a', 32, 1.8); return true; } return; },
};
export default view;
