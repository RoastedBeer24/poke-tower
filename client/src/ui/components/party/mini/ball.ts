import { BALL, GOALS, LX, MOUTH, REST, type Soccer } from '../../../../game/games/party/mini/ball';
import { hdSky } from '../../../scene/hdSky';
import type { View } from '../stage';
const LIGHT = { ...hdSky(14.2, { glow: 0.3, shafts: 0.1 }), haze: 0.08 }, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), COL = ['#ff9a3c', '#2fc4b2'], NAME = ['주황 팀', '청록 팀'];
type Q = [number, number, number, number];
/** how the ball lies now: rolled on by the way it went since the last picture */
let roll: Q = [0, 0, 0, 1], px = 0, py = 0, pop = -9;
const turn = (x: number, y: number) => { const dx = x - px, dy = y - py, l = Math.hypot(dx, dy); px = x; py = y; if (l < 0.01 || l > 40) return; const a = l / BALL / 2, s = Math.sin(a), [bx, by, bz, bw] = roll, ax = -dy / l * s, ay = dx / l * s, w = Math.cos(a), q: Q = [w * bx + ax * bw + ay * bz, w * by + ay * bw - ax * bz, w * bz + ax * by - ay * bx, w * bw - ax * bx - ay * by], n = Math.hypot(...q); roll = q.map(v => v / n) as Q; };
const view: View<Soccer> = {
  stage: 'ball', calm: true, light: () => LIGHT, cam: s => { const p = innerWidth > innerHeight * 1.9; return { x: clamp(s.b.x * 0.12, -16, 16), y: p ? -10 : -24, w: p ? 500 : 446, h: 262 }; },
  draw: (d, s, me) => {
    const n = s.n + d.frac, f = d.frac / 60, b = s.b, x = b.x + b.vx * f, y = b.y + b.vy * f, z = Math.max(0, b.z + b.vz * f); turn(x, y); for (const k of [0, 1]) d.thing('fl' + k, k ? LX : -LX, -MOUTH - 2, 36, { turn: Math.sin(d.t * 1.7 + k * 2) * 0.13 });
    const own = s.tm[me] ?? 0, goal = own ? -1 : 1;
    d.mark(g => { s.g.forEach((q, k) => { const p = d.spot(k, q); g.globalAlpha = 0.5; g.fillStyle = COL[s.tm[k]!]!; g.beginPath(); g.ellipse(p.x, p.y, 15, 10, 0, 0, 7); g.fill(); if (s.hold[k]) { g.globalAlpha = 0.6; g.fillStyle = '#fff6c8'; g.beginPath(); g.ellipse(p.x, p.y, 20, 13.5, 0, 0, 7); g.ellipse(p.x, p.y, 16.5, 11, 0, 0, 7, true); g.fill('evenodd'); } });
      // where mine has to go, as the ball is put down
      if (!s.at && n < s.go + 110) { g.fillStyle = COL[own]!; for (let i = 0; i < 5; i++) { const u = (n / 60 + i * 0.2) % 1, a = LX - 100 + u * 90; g.globalAlpha = 0.6 * Math.sin(u * Math.PI); g.beginPath(); g.moveTo(goal * (a + 14), 0); g.lineTo(goal * a, -13); g.lineTo(goal * (a - 7), -13); g.lineTo(goal * (a + 7), 0); g.lineTo(goal * (a - 7), 13); g.lineTo(goal * a, 13); g.closePath(); g.fill(); } } g.globalAlpha = 1; });
    const u = d.t - pop, big = u < 0.22 ? 1 + Math.sin(u / 0.22 * Math.PI) * 0.1 : 1; d.shade(x, y, 19 - Math.min(8, z * 0.1), 10); d.thing('ball', x, y, z + BALL * big, { q: roll, k: big }); const v = Math.hypot(b.vx, b.vy); if (v > 115 && s.n % 3 === 0 && z < 4) d.burst('dust', x - b.vx * 0.1, y - b.vy * 0.1, 0, 0.6);
    d.guys(s, {});
  },
  on: (d, e, _s, me) => { const [, k, a, b, c] = e as [number, string, number, number, number];
    if (k === 'tackle') { d.sound('dash', a === me ? 0.6 : 0.3); d.burst('dust', b, c, 0, 0.7); return true; } if (k === 'roll') { d.sound('roll', 0.14 + a * 0.08); if (a > 1) d.burst('puff', b, c + 4, 0, 0.5); return true; }
    if (k === 'boot') { pop = d.t; d.sound('bump', 0.8); d.burst('hit', b, c, 14, 0.9); return true; } if (k === 'super') { pop = d.t; d.sound('bighit', 0.9); d.burst('bighit', b, c, 14, 1.1); d.burst('stomp', b, c, 0, 1); d.word('합체 슛!', b, c, 52, '#ffe14a', 24); d.shake(6); return true; }
    if (k === 'block') { pop = d.t; d.sound('shield', 0.8); d.burst('shield', b, c, 8, 0.8); d.word('막았다!', b, c, 40, '#fff', 17); return true; } if (k === 'run') { d.sound('hit', 0.6); d.burst('hit', b, c, 10, 0.8); return true; }
    if (k === 'wall') { d.sound('bump', clamp(a / 160, 0.15, 0.7)); d.burst('leaves', b + Math.sign(b) * (Math.abs(b) > 150 ? 14 : 0), c + Math.sign(c) * (Math.abs(c) > 60 ? 14 : 0), 10, clamp(a / 110, 0.4, 1.1)); return true; } if (k === 'thud') { d.sound('stomp', clamp(a / 260, 0.1, 0.6)); d.burst('puff', b, c, 0, clamp(a / 130, 0.4, 1.2)); return true; }
    if (k === 'spring') { pop = d.t; d.sound('rail', 0.8); d.sound('hop'); d.burst('stomp', a, b, 0, 1.2); d.burst('puffbig', a, b, 0, 1); d.word('튕!', a, b, 52, '#fff', 24); return true; }
    if (k === 'kick') { d.sound('whistle', 0.6); return true; } if (k === 'extra') { d.sound('whistle', 0.8); return true; }
    if (k === 'goal') { d.sound('whistle', 0.7); d.sound('cheer'); d.sound('ding', 0.8); d.shake(7); const w = a === 0 ? LX : -LX; for (const q of [-30, 0, 30]) d.burst('confetti', w, q, 34, 1.2); return true; } },
  over: (d, g, s) => {
    const n = s.n + d.frac, m = clamp(d.w / 30, 18, 32); for (const k of [0, 1]) { const p = d.at((k ? 29 : -29) * (d.h < 420 ? 1.35 : 1), -120, 39), hot = s.at && s.won === k ? 1 + 0.35 * Math.abs(Math.sin((n - s.at) / 9)) * Math.exp(-(n - s.at) / 70) : 1; d.text(g, String(s.sc[k]), p.x, Math.max(p.y, d.h * 0.19), m * 1.5 * hot, COL[k]!); }
    if (s.at && !s.end) { const u = n - s.at, a = clamp(Math.min(u / 5, (REST - u) / 14), 0, 1), q = s.by, own = q >= 0 && s.tm[q] !== s.won; g.globalAlpha = a; d.text(g, s.sc[s.won]! >= GOALS ? '골! 경기 끝!' : '골~!', d.w / 2, d.h * 0.4, m * 2.1 * (u < 9 ? 1.7 - u * 0.078 : 1), COL[s.won]!); if (q >= 0) d.text(g, own ? `${d.names[q]}의 자책골!` : `${NAME[s.won]} · ${d.names[q]}`, d.w / 2, d.h * 0.4 + m * 1.7, m * 0.8, '#fff'); g.globalAlpha = 1; }
    if (s.extra && n < s.extra + 100 && !s.at) { const u = n - s.extra; g.globalAlpha = clamp(Math.min(u / 6, (100 - u) / 14), 0, 1); d.text(g, '연장전! 다음 골이 이겨요', d.w / 2, d.h * 0.4, m * 1.15, '#ffe14a'); g.globalAlpha = 1; }
  },
};
export default view;
