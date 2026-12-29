import { COME, CROWD, ROUNDS, STUN, dance, heads, hint, waitOf, type Odd } from '../../../../game/games/party/mini/odd';
import { hdSky } from '../../../scene/hdSky';
import { SEAT } from '../look';
import type { Stage, View } from '../stage';
const LIGHT = { ...hdSky(15.6, { glow: 0.7, shafts: 0.2 }), haze: 0.1 }, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** the strings between the poles and what hangs from them (tools/pixtown/party/odd.mjs) */
const POLES = [[-196, -122], [-100, -176], [0, -184], [100, -176], [196, -122]] as const, LAMPS = POLES.slice(1).flatMap(([bx, by], k) => [0.125, 0.375, 0.625, 0.875].map(t => [POLES[k]![0] + (bx - POLES[k]![0]) * t, POLES[k]![1] + (by - POLES[k]![1]) * t, 71 - Math.sin(t * Math.PI) * 17] as const)), KIND = ['lred', 'lsun', 'lteal'];
let beat = 9;
const view: View<Odd> = {
  stage: 'odd', mons: [...CROWD], calm: true, light: () => LIGHT, cam: () => ({ x: 0, y: -16, w: 424, h: 240 }),
  draw: (d, s) => {
    beat += d.dt; const n = s.n + d.frac, t = n - s.at, kick = Math.max(0, 1 - beat * 5), on = !s.won && t > COME;
    d.thing('drum', 0, -132, 7, { k: 1 + kick * 0.09 }); d.thing('tom', -42, -136, 7, { kz: 1 - kick * 0.12 }); d.thing('tom', 42, -136, 7, { kz: 1 - kick * 0.12 });
    LAMPS.forEach(([x, y, z], k) => { const a = Math.sin(d.t * 1.7 + k * 1.3) * 0.07; d.thing(KIND[k % 3]!, x, y, z, { q: [0, Math.sin(a), 0, Math.cos(a)], glow: 0.25 + kick * 0.5 }); });
    // the lamp that closes in when nobody finds it
    const h = hint(s, n), O = dance(s, s.odd, n); if (h > 0 || s.won) d.mark(g => { const R = s.won ? 34 : 250 - 176 * h, a = (s.at * 7) % 6.28, ox = s.won ? O.x : O.x + Math.cos(a) * R * 0.5, oy = s.won ? O.y : O.y + Math.sin(a) * R * 0.32; g.save(); g.globalAlpha = s.won ? 0.42 : 0.46 * Math.min(1, h * 6); g.fillStyle = '#0c1c2c'; g.beginPath(); g.ellipse(0, -2, 141, 101, 0, 0, 6.29); g.ellipse(ox, oy, R, R * 0.74, 0, 0, 6.29, true); g.fill('evenodd'); g.restore(); });
    const N = heads(s); for (let i = 0; i < N; i++) { const p = dance(s, i, n), sp = CROWD[s.kd[i]!]!, me = i === s.odd, come = clamp((t - i * 1.1) / 16, 0, 1), rest = s.won && s.rd < ROUNDS - 1 ? clamp((s.n - s.won - 104 - i * 0.7) / 12, 0, 1) : 0, no = s.no[0] === i && n - s.no[1] < 40, x = p.x, y = p.y; if (come <= 0 || rest >= 1) continue;
      if (p.z > 1) d.shade(x, y, 9 * (1 - p.z / 60), 4 * (1 - p.z / 60)); d.poke(sp, x + (no ? Math.sin(n * 1.1) * 2.4 : 0), y, p.z + (1 - come) * 26 + rest * 20, no ? 'hurt' : p.an, p.t / 60, no ? p.f + Math.sin(n * 0.5) * 0.7 : p.f, { alpha: Math.min(come * 1.6, 1 - rest), flash: s.won && me && s.n - s.won < 7 ? '#fff' : undefined });
      if (s.won && me) d.lamp(x, y + 8, 30, 70, 0.8); }
    void on; s.g.forEach((_, k) => d.guy(s, k, { ring: true }));
    s.g.forEach(g => { if (n < g.st) d.shade(g.x, g.y, 11, 5); });
  },
  on: (d, e, s, me) => { const [, k, a, b] = e as [number, string, number, number];
    if (k === 'beat') { beat = 0; d.sound('tock', 0.16); return true; } if (k === 'dance') { d.sound('whistle', 0.5); return true; } if (k === 'round') { d.sound('roll', 0.5); return true; }
    if (k === 'found') { const p = dance(s, b, s.n), g = s.g[a]!; d.sound('right'); d.sound('ding', 0.6); d.burst('get', p.x, p.y, 16, 1.1); d.burst('getgreen', g.x, g.y, 14, 0.8); d.word(s.rd === ROUNDS - 1 ? '+2' : '+1', g.x, g.y, 34, SEAT[a % 4]!.c, 22, 1.4); d.word('찾았다!', p.x, p.y, 44, SEAT[a % 4]!.c, 20, 1.5); return true; }
    if (k === 'wrong') { const p = dance(s, b, s.n), g = s.g[a]!; d.sound('wrong', a === me ? 1 : 0.5); d.burst('bump', p.x, p.y, 16, 0.8); d.word('땡!', p.x, p.y, 36, SEAT[a % 4]!.c, a === me ? 20 : 15); d.burst('puff', g.x, g.y, 8, 0.6); if (a === me) d.shake(2); return true; }
    if (k === 'none') { const p = dance(s, a, s.n); d.sound('trap', 0.6); d.word('여기 있었어요!', p.x, p.y, 40, '#fff', 17, 1.7); return true; } },
  over: (d, g, s, me) => {
    const n = s.n, t = n - s.at, mid = d.w / 2, u = Math.min(1, d.w / 900);
    if (n > 46 && !s.end && t > 0 && t < COME + 46 && !s.won) { const q = d.at(0, -4, 0); g.globalAlpha = Math.min(1, t / 10, (COME + 46 - t) / 14); d.text(g, s.rd === ROUNDS - 1 ? '마지막 판! 2점' : `${s.rd + 1}번째 판`, mid, q.y - 16 * u, 34 * u, s.rd === ROUNDS - 1 ? '#ffd84a' : '#fff'); d.text(g, '다르게 움직이는 하나는?', mid, q.y + 18 * u, 19 * u); g.globalAlpha = 1; }
    if (n > 0 && !s.end) for (let i = 0; i < ROUNDS; i++) { const x = mid + (i - 2) * 17, y = d.h - 16; g.beginPath(); g.arc(x, y, i === ROUNDS - 1 ? 7 : 5, 0, 7); g.fillStyle = i < s.rd ? '#fff' : i === s.rd ? '#ffd84a' : 'rgba(255,255,255,.35)'; g.strokeStyle = '#1b1230'; g.lineWidth = 2.5; g.stroke(); g.fill(); }
    if (n < 0 || s.end) return; for (const k of [...s.g.keys()].filter(k => k !== me).concat(me)) pointer(d, g, s, k, k === me);
  },
};
/** a player's pointer: an arrow in its seat's colour with its mark; waiting after a mistake = grey, with the time left round it; so is one who is ahead, at the start of a round */
function pointer(d: Stage, g: CanvasRenderingContext2D, s: Odd, k: number, me: boolean) { const p = s.pp[k]!, a = d.at(p[0], p[1]), c = SEAT[k % 4]!, z = (me ? 1.25 : 0.95) * Math.max(0.8, Math.min(1.1, d.w / 900)), wait = waitOf(s, k), late = wait && !s.won ? s.at + COME + wait - s.n : 0, off = Math.max(s.g[k]!.st - s.n, late), all = off === late ? wait + COME : STUN; g.save(); g.translate(a.x, a.y); g.scale(z, z); g.globalAlpha = me ? 1 : 0.82; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 21); g.lineTo(5.4, 16.6); g.lineTo(9.2, 24.6); g.lineTo(13, 22.8); g.lineTo(9.4, 15); g.lineTo(16, 14.4); g.closePath(); g.strokeStyle = '#1b1230'; g.lineWidth = 5; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.fillStyle = off > 0 ? '#8d8d99' : c.c; g.fill();
  g.beginPath(); g.arc(22, 27, 7.5, 0, 7); g.fillStyle = off > 0 ? '#5c5c68' : c.d; g.strokeStyle = '#1b1230'; g.lineWidth = 3; g.stroke(); g.fill(); g.fillStyle = '#fff'; g.font = '700 9px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(c.mark, 22, 27.5); if (off > 0) { g.beginPath(); g.arc(22, 27, 9.5, -Math.PI / 2, -Math.PI / 2 + Math.min(1, off / all) * 6.283); g.strokeStyle = '#ff6b5c'; g.lineWidth = 3.4; g.stroke(); } g.restore(); }
export default view;
