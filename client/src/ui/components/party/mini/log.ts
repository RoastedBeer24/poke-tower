import { along, LEN, LONG, mir, STREAM, WANT, type Carry } from '../../../../game/games/party/mini/log';
import { hdSky } from '../../../scene/hdSky';
import { tallOf } from '../mons';
import type { View } from '../stage';
const LIGHT = { ...hdSky(15.2, { glow: 0.35, shafts: 0.12 }), haze: 0.08 }, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), COL = ['#ff9a3c', '#2fc4b2'];
type Q = [number, number, number, number];
/** a body lying along x, turned by a on the ground, its far end raised by b */
const lay = (a: number, b: number): Q => { const s = Math.sin(-b / 2), c = Math.cos(-b / 2), nx = -Math.sin(a) * s, ny = Math.cos(a) * s, S = Math.sin(a / 2), C = Math.cos(a / 2); return [nx * C + ny * S, ny * C - nx * S, c * S, c * C]; };
const grown = [-99, -99], view: View<Carry> = {
  stage: 'log', calm: true, light: () => LIGHT, cam: () => (innerWidth > innerHeight * 1.9 ? { x: 0, y: 2, w: 480, h: 262 } : { x: 0, y: -10, w: 456, h: 266 }),
  draw: (d, s, me) => {
    const n = s.n + d.frac, own = s.tm[me] ?? 0;
    d.mark(g => { s.g.forEach((q, k) => { if (s.wet[k]) return; const p = d.spot(k, q); g.globalAlpha = 0.45; g.fillStyle = COL[s.tm[k]!]!; g.beginPath(); g.ellipse(p.x, p.y, 13, 9, 0, 0, 7); g.fill(); });
      // where to go next: the free end of the log, or the lot
      const l = s.l[own]!, on = !s.next[own] && n > 0, mine = l.h.includes(me), up = l.h.every(v => v >= 0); if (on && !mine) for (const e of [0, 1]) if (l.h[e]! < 0) { const r = 12 + Math.sin(d.t * 5) * 1.6; g.globalAlpha = 0.6; g.fillStyle = '#ffe14a'; g.beginPath(); g.ellipse(l.x[e]!, l.y[e]!, r, r * 0.68, 0, 0, 7); g.ellipse(l.x[e]!, l.y[e]!, r - 2.6, (r - 2.6) * 0.68, 0, 0, 7, true); g.fill('evenodd'); }
      if (on && up) { const x = mir(own, -178), r = 20 + Math.sin(d.t * 5) * 2; g.globalAlpha = 0.55; g.fillStyle = '#ffe14a'; g.beginPath(); g.ellipse(x, -48, r, r * 0.68, 0, 0, 7); g.ellipse(x, -48, r - 3, (r - 3) * 0.68, 0, 0, 7, true); g.fill('evenodd'); } g.globalAlpha = 1; });
    { const l = s.l[own]!, z = 30 + Math.abs(Math.sin(d.t * 4)) * 6; if (!s.next[own] && n > 0 && !s.end) { if (l.h.every(v => v >= 0)) d.common('point', mir(own, -178), -48, z); else if (!l.h.includes(me)) { const q = s.g[me], f = [0, 1].filter(e => l.h[e]! < 0).sort((a, b) => (q ? Math.hypot(l.x[a]! - q.x, l.y[a]! - q.y) - Math.hypot(l.x[b]! - q.x, l.y[b]! - q.y) : 0))[0]; if (f !== undefined) d.common('point', l.x[f]!, l.y[f]!, z); } } }
    for (const t of [0, 1]) { const S = t ? 1 : -1, done = s.sc[t]!, u = clamp((d.t - grown[t]!) / 0.35, 0, 1), late = d.t - grown[t]! < 0.12 ? 1 : 0; d.thing('h' + Math.max(0, done - late) + t, S * 178, -98, 0, { kz: u < 1 ? 1 + Math.sin(u * Math.PI) * 0.14 : 1 }); d.thing('fl' + t, S * 211, -78, 0, { turn: Math.sin(d.t * 1.7 + t * 2) * 0.13 }); if (done >= 5) d.lamp(S * 178, -76, 14, 80, 0.5, 1);
      const rest = WANT - done - (s.next[t] ? 0 : 1); ([[111, 4.8], [101, 4.8], [106, 12.6], [121, 4.8]] as const).slice(0, Math.max(0, rest)).forEach(([y, z]) => d.thing('lg', S * 46, y, z));
      const l = s.l[t]!; if (s.next[t]) continue; const h = [0, 1].map(e => { const k = l.h[e]!; if (k < 0) return { x: l.x[e]!, y: l.y[e]!, z: 0 }; const p = d.spot(k, s.g[k]!); return { x: p.x, y: p.y, z: Math.min(34, tallOf(d.mons[k] ?? 'eevee')) * 0.5 }; }), both = l.h.every(v => v >= 0), w = both ? clamp(l.z / 11, 0, 1) : 1, born = clamp((n - l.at) / 14, 0, 1), bob = both ? Math.abs(Math.sin(d.t * (n < l.run ? 15 : 9))) * 1.6 : 0, r = l.li ? 4.3 : 4.8, za = r + h[0]!.z * w + bob, zb = r + h[1]!.z * w + bob, x = (h[0]!.x + h[1]!.x) / 2, y = (h[0]!.y + h[1]!.y) / 2, L = Math.hypot(h[1]!.x - h[0]!.x, h[1]!.y - h[0]!.y) || 1, jig = l.st > 2 || Math.abs(L - LONG) > 9 ? Math.sin(n * 1.6) * 0.9 : 0; d.thing(l.li ? 'li' : 'lg', x + jig, y, (za + zb) / 2 + (1 - born) * (1 - born) * 90, { q: lay(Math.atan2(h[1]!.y - h[0]!.y, h[1]!.x - h[0]!.x), Math.atan2(zb - za, L)) });
      if (both && n < l.run && s.n % 5 === 0) for (const p of h) d.burst('dust', p.x, p.y, 0, 0.6); }
    s.g.forEach((g, k) => { if (s.wet[k]) { const u = s.wet[k]! - n; if (u > 14) { d.poke(d.mons[k] ?? 'eevee', g.x, clamp(g.y, STREAM[0] + 8, STREAM[1] - 2), Math.sin(d.t * 9) * 1.2, 'hurt', d.t, g.f, { sink: 0.5, me: k === me }); if (s.n % 16 === 0) d.burst('ripple', g.x, g.y, 0, 0.7); } return; } d.guy(s, k, {}); });
  },
  on: (d, e, s, me) => { const [, k, a, b, c] = e as [number, string, number, number, number], my = (t: number) => (s.tm[me] === t ? 1 : 0.35);
    if (k === 'hold') { d.sound('step', my(s.tm[a]!) * 0.8); return true; } if (k === 'lift') { d.sound('item', my(s.tm[a]!) * 0.7); d.burst('puff', b, c, 0, 0.7); return true; } if (k === 'down') { d.sound('stomp', 0.4); return true; }
    if (k === 'yo') { const g = s.g[a]!; d.word('영차?', g.x, g.y, 46, '#fff', 14); if (s.tm[a] === s.tm[me]) d.sound('tick', 0.5); return true; } if (k === 'yo2') { const t = s.tm[a]!, l = s.l[t]!; d.word('영차!!', (l.x[0] + l.x[1]) / 2, (l.y[0] + l.y[1]) / 2, 52, COL[t]!, 21); d.sound('dash', my(t) * 0.7); d.burst('swirl', l.x[0], l.y[0], 0, 0.7); d.burst('swirl', l.x[1], l.y[1], 0, 0.7); return true; }
    if (k === 'drop') { d.sound('boom', my(a) * 0.6); d.burst('stomp', b, c, 0, 1); d.burst('puffbig', b, c, 0, 0.8); d.word('쿵!', b, c, 34, '#ffd0c0', 20); if (s.tm[me] === a) d.shake(5); return true; }
    if (k === 'in') { grown[a] = d.t; const x = a ? 178 : -178; d.sound('chop', my(a)); d.sound('ding', my(a) * 0.8); d.burst('puffbig', x - 14, -80, 6, 1); d.burst('puffbig', x + 14, -80, 6, 1); d.burst(b >= WANT ? 'confetti' : 'get', x, -72, 26, 1.2); d.word(b >= WANT ? '완성!' : `${b}개째!`, x * 0.96, -60, 30, COL[a]!, 21); if (b >= WANT) d.sound('cheer'); return true; }
    if (k === 'new') { const x = a ? 46 : -46; d.sound('pop', my(a) * 0.4); if (b) d.word('가벼운 자작나무!', x, 54, 30, '#fff6d8', 16); return true; } },
  over: (d, g, s, me) => {
    const n = s.n + d.frac; if (n < 0 || s.end) return; const t = s.tm[me] ?? 0, l = s.l[t]!, e = l.h.indexOf(me), q = s.g[me]; if (!q || s.next[t]) return;
    if (e >= 0 && l.h[1 - e]! < 0) { const p = d.at(q.x, q.y, 54); if (Math.floor(d.t * 2.5) % 3) d.text(g, '짝꿍을 기다려요', p.x, p.y, 13, '#ffe14a'); }
    else if (e >= 0) { const dd = Math.hypot(l.x[1] - l.x[0], l.y[1] - l.y[0]) - LONG; if (Math.abs(dd) > 7) { const p = d.at((l.x[0] + l.x[1]) / 2, (l.y[0] + l.y[1]) / 2, 50); d.text(g, dd > 0 ? '너무 멀어요!' : '너무 붙었어요!', p.x, p.y, 15, '#ff8a7a'); } }
    // both logs on one line: who is ahead
    const w = clamp(d.w * 0.2, 130, 220), x0 = d.w / 2 - w / 2, y = d.h - 18; g.fillStyle = '#1b1230cc'; g.beginPath(); g.roundRect(x0 - 12, y - 12, w + 24, 24, 12); g.fill(); for (const k of [0, 1]) { const m = s.l[k]!, u = s.next[k] ? 1 : clamp(along(mir(k, (m.x[0] + m.x[1]) / 2), (m.y[0] + m.y[1]) / 2).t / LEN, 0, 1), yy = y - 5 + k * 10; g.fillStyle = '#ffffff30'; g.fillRect(x0, yy - 2, w, 4); g.fillStyle = COL[k]!; const f = Math.min(1, (s.sc[k]! + (s.next[k] ? 0 : u)) / WANT); g.fillRect(x0, yy - 2, w * f, 4); g.beginPath(); g.arc(x0 + w * f, yy, 4.5, 0, 7); g.fill(); } g.fillStyle = '#ffffff60'; for (let i = 1; i < WANT; i++) g.fillRect(x0 + w * i / WANT - 0.5, y - 9, 1, 18);
  },
};
export default view;
