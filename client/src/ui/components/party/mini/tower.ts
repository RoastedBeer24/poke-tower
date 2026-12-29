import { HANG, heightOf, high, lean, STONES, wide, type Tower } from '../../../../game/games/party/mini/tower';
import { hdSky } from '../../../scene/hdSky';
import { tallOf } from '../mons';
import type { Stage, View } from '../stage';
const LIGHT = hdSky(7.3, { glow: 0.4, shafts: 0.3 }), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), Z0 = 5;
const qy = (a: number): [number, number, number, number] => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
/** a stone k of size s, its foot at z, tilted by a */ const put = (d: Stage, k: number, s: number, x: number, y: number, z: number, a = 0) => d.thing('s' + k, x, y, z, { k: s, kz: 1, q: qy(a) });
const view: View<Tower> = {
  stage: 'tower', light: () => LIGHT, cam: s => { const h = heightOf(s.st), H = Z0 + h + (s.at === 3 ? 0 : HANG + 56); return { x: 0, y: 4, w: Math.max(236, 170 + H * 0.5), h: Math.max(124, H * 1.3 + 40), z: Math.max(14, H * 0.46 - 8) }; },
  draw: (d, s) => { const t = s.n + d.frac, fall = s.at === 3 ? (t - s.t0) / 60 : 0, L = (z: number) => lean(s, z, t); d.guys(s); d.shade(0, 2, 32, 15);
    let z = 0; const hit = s.at === 2 ? clamp(1 - (t - s.t0) / 16, 0, 1) : 0; s.st.forEach((o, i) => { const a = lean(s, 100, t) / 100, sq = i === s.st.length - 1 ? hit * 1.6 : 0;
      if (fall && i >= s.j) { // everything above the joint that gave way goes over to that side, one after another
        const u = Math.max(0, fall * 1.5 - (i - s.j) * 0.05), D = s.d, up = (i - s.j) * 0.35, x = o.x + D * (u * u * (34 + up * 34) + u * 9), fz = z + Math.max(0, up * 5) * u - 260 * u * u * u, gz = 0, down = fz <= gz, y = 3 + ((i % 3) - 1) * 13 * Math.min(1, u * 1.4) + 10 * Math.min(1, u); put(d, o.k, o.s, clamp(x, -120, 120), y, Z0 * (Math.abs(x) < 36 ? 1 : 0) + Math.max(gz, fz), down ? D * ((i * 37) % 11) * 0.03 : D * u * 1.9); } else put(d, o.k, o.s, o.x + L(z), 0, Z0 + z - sq, a); z += high(o); });
    // the stone to lay, hanging from its balloon; let go, the balloon flies off
    const bl = (x: number, zz: number) => { d.thing('sling', x, 0, zz); d.thing('rope', x, 0, zz + 13); d.thing('balloon', x + Math.sin(d.t * 1.6) * 0.8, 0, zz + 25); };
    if (s.at === 0) { const y = Z0 + s.z + Math.sin(d.t * 2.2) * 1.2, sw = s.dr ? 0 : Math.sin(d.t * 1.8) * 0.02; put(d, s.hold.k, s.hold.s, s.hx, 0, y, sw); bl(s.hx, y + STONES[s.hold.k]!.h - 1);
      // where it would come down: a faint shade on the top of the tower
      d.shade(s.hx, 1, wide(s.hold) * 0.8, 5); }
    else if (s.at === 1) put(d, s.hold.k, s.hold.s, s.hx, 0, Z0 + s.z); if (s.at > 0 && t - s.t0 < 70) { const u = (t - s.t0) / 60 + (s.at === 1 ? 0 : 0.3); bl(s.hx + u * 14, Z0 + heightOf(s.st) + HANG + 8 + u * 90); } },
  on: (d, e, s, me) => { const [, k, a, b, c, m] = e as [number, string, number, number, number, number]; if (k === 'turn') { if (a === me) d.sound('ding', 0.7); return true; } if (k === 'grab') { d.sound('switch', 0.5); return true; } if (k === 'drop') { d.sound('pop', 0.6); return true; }
    if (k === 'lay') { const z = Z0 + c; d.sound('stone'); d.sound('stomp', 0.5); d.burst('dust', b, 10, z, 0.7); d.shake(m < 4 ? 4 : 2); if (m <= 3) { d.sound('crack', 0.8); d.word('아슬아슬!', b, 0, z + 34, '#ffb08a', 26, 1.1); } else if (m >= 9) d.word('든든해요!', b, 0, z + 34, '#a8f49a', 22, 0.9); return true; }
    if (k === 'fall') { d.sound('rumble'); d.sound('crack'); d.shake(9); const z = Z0 + heightOf(s.st.slice(0, Math.max(0, b))); d.burst('puffbig', s.d * 16, 8, z, 1); d.word('와르르!', 0, 0, z + 34, '#ff9a8a', 38, 1.4); return true; } },
  over: (d, g, s, me) => { if (s.end) return; const t = s.n + d.frac, H = heightOf(s.st);
    // the worst joint: how firm it stands and to which side it wants to go
    if (s.st.length && s.at !== 3 && s.m < 0.62) { let z = 0; for (let i = 0; i < s.j; i++) z += high(s.st[i]!); const o = s.st[s.j]!, p = d.at(o.x + lean(s, z, t) + s.d * (wide(o) + 7), 6, Z0 + z + 3), red = s.m < 0.34, w = 9 + Math.sin(d.t * (red ? 16 : 8)) * 2; g.beginPath(); g.moveTo(p.x + s.d * w, p.y + 3); g.lineTo(p.x - s.d * 5, p.y - 8); g.lineTo(p.x - s.d * 5, p.y + 14); g.closePath(); g.fillStyle = red ? '#ff6a5a' : '#ffd35a'; g.strokeStyle = '#2a1a30'; g.lineWidth = 4; g.stroke(); g.fill(); }
    if (s.n < 0) return; const q = s.g[s.turn]!, p = d.at(q.x, q.y, tallOf(d.mons[s.turn] ?? 'eevee') + 14); if (s.at === 0) { const u = clamp(1 - (t - s.t0) / s.tl, 0, 1), mine = s.turn === me; g.lineCap = 'round'; g.strokeStyle = '#2a1a30'; g.lineWidth = 9; g.beginPath(); g.moveTo(p.x - 24, p.y); g.lineTo(p.x + 24, p.y); g.stroke(); g.strokeStyle = u < 0.3 ? '#ff6a5a' : '#ffd35a'; g.lineWidth = 5; g.beginPath(); g.moveTo(p.x - 24, p.y); g.lineTo(p.x - 24 + 48 * u, p.y); g.stroke(); g.lineCap = 'butt';
      if (mine && t - s.t0 < 110) d.text(g, s.key ? 'A로 놓아요' : '내 차례! 끌어서 놓아요', p.x < 120 ? 120 : Math.min(p.x, 5000), p.y - 24, 19, '#ffe27a');
      // a line straight down from the stone to the tower
      const a = d.at(s.hx, 0, Z0 + s.z - 2), b = d.at(s.hx, 0, Z0 + H + 1); g.setLineDash([5, 6]); g.lineDashOffset = -d.t * 14; g.strokeStyle = mine ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.45)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]); } if (s.at !== 3) { const o = STONES[s.next]!, W = g.canvas.width / (g.getTransform().a || 1), x = W - 74, y = 92; g.fillStyle = 'rgba(42,26,48,.82)'; g.beginPath(); g.roundRect(x - 42, y - 30, 84, 60, 12); g.fill(); g.font = '800 13px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('다음 돌', x, y - 17); g.beginPath(); g.ellipse(x, y + 9, o.w, o.h * 0.9, 0, 0, 6.2832); g.fillStyle = '#cfd4dc'; g.fill(); if (o.c) { g.save(); g.clip(); g.fillStyle = '#3a3440'; g.fillRect(o.c > 0 ? x + 3 : x - 40, y - 20, 37, 50); g.restore(); } } },
};
export default view;
