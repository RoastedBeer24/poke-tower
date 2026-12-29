import { CREAK, RINGS, type Ice } from '../../../../game/games/party/mini/ice';
import { hdSky } from '../../../scene/hdSky';
import type { View } from '../stage';
const LIGHT = hdSky(11.5, { dull: 0.12, glow: 0.5 }), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const view: View<Ice> = {
  stage: 'ice', light: () => LIGHT, cam: s => { const r = RINGS.reduce((m, q, i) => (s.fl[i]!.some(v => !v || s.n < v + CREAK) ? q[1] : m), 26); return { x: 0, y: -4, w: Math.max(190, r * 2 + 70), h: Math.max(170, r * 2 + 40) }; },
  draw: (d, s) => {
    RINGS.forEach(([, , n], r) => { for (let k = 0; k < n; k++) { const at = s.fl[r]![k]!, u = at ? s.n + d.frac - at : 0, sink = u - CREAK, a = (k + 0.5) / n * Math.PI * 2; if (sink > 70) continue;
      const crack = !at ? 0 : u < CREAK * 0.4 ? 1 : 2, jig = at && sink < 0 ? Math.sin(u * 1.1) * 0.5 * clamp(u / CREAK, 0.2, 1) : 0, tip = sink > 0 ? (sink / 60) ** 1.5 * 0.45 : 0, q = tip / 2; d.thing(`f${r}_${k}_${crack}`, jig, 0, sink > 0 ? -((sink / 60) ** 2) * 16 : Math.sin(d.t * 1.3 + r + k) * 0.25 * (r / 4), { q: [-Math.sin(a) * Math.sin(q), Math.cos(a) * Math.sin(q), 0, Math.cos(q)] }); } });
    s.g.forEach((g, k) => { if (g.out) return; d.guy(s, k, {}); const c = s.ch[k]!; if (c && s.n >= g.st) { const p = clamp((s.n - c) / 57, 0, 1), o = d.spot(k, g); d.mark(q => { q.save(); q.translate(o.x, o.y); q.rotate(g.f); q.globalAlpha = 0.85; q.fillStyle = p >= 1 ? '#ff8a3c' : '#ffffff'; for (let i = 0; i < 3; i++) { const x = 15 + i * (5 + p * 9); q.beginPath(); q.moveTo(x, -5); q.lineTo(x + 5, 0); q.lineTo(x, 5); q.lineTo(x + 2, 0); q.closePath(); if (p * 3 > i) q.fill(); } q.restore(); }); if (p >= 1 && Math.floor(d.t * 12) % 3 === 0) d.burst('puffsnow', o.x - Math.cos(g.f) * 8, o.y - Math.sin(g.f) * 8, 0, 0.5); } if (s.n < s.ds[k]!) d.flame('dash' + k, 'wake', g.x, g.y + 2, 0, 0.8); });
  },
  on: (d, e, s, me) => { const [, k, a, b, c, p] = e as [number, string, number, number, number, number]; const mid = (r: number, i: number) => { const [r0, r1, n] = RINGS[r]!, t = (i + 0.5) / n * Math.PI * 2, R = (r0 + r1) / 2; return [Math.cos(t) * R, Math.sin(t) * R] as const; };
    if (k === 'crack') { d.sound('crack', 0.7); const [x, y] = mid(a, b); d.burst('frost', x, y, 2, 0.8); return true; } if (k === 'sink') { d.sound('splash', 0.7); const [x, y] = mid(a, b); d.burst('bigsplash', x, y, -6, 0.9); return true; }
    if (k === 'dash') { d.sound('dash'); d.burst('puffsnow', b, c, 0, 1); return true; } if (k === 'charge') { if (a === me) d.sound('charge', 0.6); return true; }
    if (k === 'hit') { d.sound(p > 0.7 ? 'bighit' : 'hit'); d.burst(p > 0.7 ? 'bighit' : 'hit', b, c, 10, 0.8 + (p || 0) * 0.5); if (a === me || (p || 0) > 0.8) d.shake(3.5); void s; return true; } },
};
export default view;
