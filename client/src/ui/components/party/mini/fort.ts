import { FIELD, ICED, THAW, packed, reachOf, throwOf, type Fort } from '../../../../game/games/party/mini/fort';
import { hdSky } from '../../../scene/hdSky';
import type { View } from '../stage';
const LIGHT = { ...hdSky(10.4, { glow: 0.4, shafts: 0, dull: 0.1 }), haze: 0.1 }, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), COL = ['#ff9a3c', '#2fc4b2'], NAME = ['주황 진지', '청록 진지'];
const view: View<Fort> = {
  stage: 'fort', calm: true, light: () => LIGHT, cam: () => (innerWidth > innerHeight * 1.9 ? { x: 0, y: 6, w: 490, h: 262 } : { x: 0, y: -8, w: 446, h: 262 }),
  draw: (d, s, me) => {
    const n = s.n + d.frac; for (const k of [0, 1]) d.thing('fl' + k, k ? 208 : -208, -112, 46, { turn: Math.sin(d.t * 1.7 + k * 2) * 0.13 }); if (Math.floor(d.t * 3) % 4 === 0 && Math.floor(d.t * 60) % 20 === 0) d.burst('puffsnow', 24, -158, 60, 0.7);
    d.mark(g => { s.g.forEach((q, k) => { if (s.ic[k]) return; const p = d.spot(k, q); g.globalAlpha = 0.42; g.fillStyle = COL[s.tm[k]!]!; g.beginPath(); g.ellipse(p.x, p.y, 14, 9.5, 0, 0, 7); g.fill(); });
      // where the high ones come down: for everybody; where mine would: for me alone
      for (const b of s.bl) if (b.big) { const T = (b.vz + Math.sqrt(b.vz * b.vz + 500 * Math.max(0, b.z))) / 250, x = b.x + b.vx * T, y = b.y + b.vy * T; g.globalAlpha = 0.5; g.fillStyle = COL[s.tm[b.by]!]!; g.beginPath(); g.ellipse(x, y, 25, 17, 0, 0, 7); g.ellipse(x, y, Math.max(1, 25 * Math.min(0.92, T)), Math.max(1, 17 * Math.min(0.92, T)), 0, 0, 7, true); g.fill('evenodd'); }
      const q = s.g[me]; if (q && s.ch[me] && !s.ic[me]) { const p = packed(s, me, n), big = throwOf(p).big, r = Math.min(big ? reachOf(p) : 150 + p * 60, 290), o = d.spot(me, q), c = Math.cos(q.f), w = Math.sin(q.f); g.globalAlpha = 0.6; g.fillStyle = '#2a5a94'; for (let i = 18; i < r - (big ? 24 : 0); i += 11) { const x = o.x + c * i, y = o.y + w * i; if (x < FIELD[0] - 14 || x > FIELD[2] + 14) break; g.beginPath(); g.ellipse(x, y, big ? 1.8 : 2.4, big ? 1.4 : 1.9, 0, 0, 7); g.fill(); } if (big) { g.beginPath(); g.ellipse(o.x + c * r, o.y + w * r, 25, 17, 0, 0, 7); g.ellipse(o.x + c * r, o.y + w * r, 22, 14.5, 0, 0, 7, true); g.fill('evenodd'); } } g.globalAlpha = 1; });
    for (const [x, y, q, hp, , at] of s.wl) { const u = clamp((n - at) / 9, 0, 1); d.thing('w' + clamp(Math.ceil(hp), 1, 3), x, y, 0, { turn: q ? Math.PI / 2 : 0, kz: u * (1 + Math.sin(u * Math.PI) * 0.25) }); }
    for (const b of s.bl) { const f = d.frac / 60, z = Math.max(1, b.z + b.vz * f), x = b.x + b.vx * f, y = b.y + b.vy * f; d.shade(x, y, b.big ? 8 : 5, b.big ? 4.4 : 2.8); d.thing(b.big ? 'b1' : 'b0', x, y, z, { turn: b.id + d.t * 5 }); }
    s.g.forEach((g, k) => { const c = s.ic[k]!, p = d.spot(k, g); if (c) { const left = ICED - (n - c), jig = left < 60 || s.th[k]! > THAW * 0.6 ? Math.sin(n * 1.3) * 0.9 : 0, u = clamp((n - c) / 6, 0, 1); d.shade(p.x, p.y, 13, 7); d.poke(d.mons[k] ?? 'eevee', p.x + jig, p.y, p.z, 'hurt', 0.05, g.f, { flash: '#8fe0ff', me: k === d.me }); d.thing('ice', p.x + jig, p.y, 0, { kz: u * (1 + (1 - u) * 0.6) * (1 - 0.45 * clamp(s.th[k]! / THAW, 0, 1)), glow: 0.3 }); return; }
      d.guy(s, k, {}); if (s.ch[k]) { const q = packed(s, k, n), a = g.f; d.thing(q >= 0.5 ? 'b1' : 'b0', p.x + Math.cos(a) * 11, p.y + Math.sin(a) * 8 + 1, 9 + q * 4, { k: q >= 0.5 ? 0.75 + (q - 0.5) * 0.6 : 0.6 + q, turn: d.t * 6 }); } });
  },
  on: (d, e, s, me) => { const [, k, a, b, c, q, v] = e as [number, string, number, number, number, number, number];
    if (k === 'pack') { if (a === me) d.sound('snow', 0.4); return true; } if (k === 'throw') { d.sound('throw', a === me ? 0.8 : 0.45); const g = s.g[a]!; d.burst('puffsnow', g.x + Math.cos(g.f) * 10, g.y + Math.sin(g.f) * 8, 8, 0.4); return true; }
    if (k === 'burst') { d.burst('snowhit', b, c, q, v ? 1.35 : 0.75); if (v) d.burst('puffsnow', b, c, 0, 1.3); d.sound('snow', v ? 0.6 : 0.35); return true; }
    if (k === 'ice') { d.sound('freeze', a === me ? 1 : 0.7); d.burst('freeze', b, c, 6, 1); d.word('꽁꽁!', b, c, 34, '#c9f4ff', a === me ? 21 : 17); d.word('+1', s.g[q]!.x, s.g[q]!.y, 38, COL[s.tm[q]!]!, 18); if (a === me) d.shake(4); return true; }
    if (k === 'free') { d.sound('crack', 0.7); d.burst('shatter', b, c, 8, 0.9); if (q >= 0) d.word('고마워!', b, c, 34, '#fff', 14); return true; } if (k === 'warm') { const g = s.g[a]!; d.burst('steam', g.x, g.y - 2, 12, 0.6); if (a === me || b === me) d.sound('sizzle', 0.25); return true; }
    if (k === 'wall') { d.sound('stone', 0.6); d.burst('puffsnow', b, c, 0, 1); return true; } if (k === 'fall') { d.sound('snow', 0.6); d.burst('puffsnow', a, b, 0, 1.2); d.burst('snowhit', a, b, 8, 1); return true; }
    if (k === 'wipe') { d.sound('cheer', 0.7); d.sound('ding'); d.shake(3); return true; } if (k === 'anew') { d.sound('go', 0.6); return true; } },
  over: (d, g, s, me) => {
    const n = s.n + d.frac; if (n < 0 || s.end) return; const px = clamp(d.w / 30, 19, 32);
    s.g.forEach((q, k) => { if (!s.ic[k] || s.wipe) return; const p = d.at(q.x, q.y, 44), u = clamp(s.th[k]! / THAW, 0, 1), left = clamp(1 - (n - s.ic[k]!) / ICED, 0, 1), help = s.tm[k] === s.tm[me] && k !== me; g.lineCap = 'butt'; g.beginPath(); g.arc(p.x, p.y, 11, 0, 7); g.fillStyle = '#1b1230'; g.fill(); g.beginPath(); g.moveTo(p.x, p.y); g.arc(p.x, p.y, 8.5, -Math.PI / 2, -Math.PI / 2 + left * 6.283); g.fillStyle = '#8fdcff'; g.fill(); if (u > 0) { g.beginPath(); g.arc(p.x, p.y, 13, -Math.PI / 2, -Math.PI / 2 + u * 6.283); g.strokeStyle = '#1b1230'; g.lineWidth = 8; g.stroke(); g.strokeStyle = '#ffb03c'; g.lineWidth = 4; g.stroke(); } else if (help && Math.floor(d.t * 2.5) % 3) d.text(g, '녹여 줘요!', p.x, p.y - 22, 14, '#ffd84a'); });
    const y = d.h * 0.235; g.globalAlpha = 1; for (const k of [0, 1]) { const x = d.w / 2 + (k ? 1 : -1) * px * 1.9; d.text(g, String(s.sc[k]), x, y, px * 1.25, COL[k]!); } d.text(g, ':', d.w / 2, y - 2, px, '#fff');
    if (s.wipe) { const u = n - s.wipe; g.globalAlpha = clamp(Math.min(u / 6, (78 - u) / 12), 0, 1); d.text(g, `${NAME[1 - s.lost]} 완승! +2`, d.w / 2, d.h * 0.34, px * 1.15 * (u < 8 ? 1.5 - u / 16 : 1), COL[1 - s.lost]!); g.globalAlpha = 1; }
  },
};
export default view;
