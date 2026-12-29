import { anger, BLAST, BLINK, POSTS, ROUNDS, type Volt } from '../../../../game/games/party/mini/volt';
import type { HdSky } from '../../../scene/hdSky';
import type { View } from '../stage';
const A = -38 * Math.PI / 180, E = 56 * Math.PI / 180, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** the hall at evening: warm light through the tall windows, the machines' own */
const LIGHT: HdSky = { dir: [Math.sin(A) * Math.cos(E), Math.cos(A) * Math.cos(E), Math.sin(E)], sun: [1.16, 0.98, 0.78], sky: [0.3, 0.35, 0.5], gnd: [0.2, 0.18, 0.2], fog: [0.12, 0.16, 0.26], haze: 0.24, lamp: 0.7, night: 1, shaft: 0.12, bloom: 0.26, expo: 0.82, sat: 1.12, lift: [0.008, 0.012, 0.022], glow: 0.7, me: [0, 0] };
const boing: number[] = POSTS.map(() => -9), COL = ['#fff2a8', '#ffb84a', '#ff6a5a'];
let last = '', gAt = 0;
const view: View<Volt> = {
  stage: 'volt', mons: ['voltorb'], light: () => LIGHT, cam: () => ({ x: 0, y: -6, w: 338, h: 284 }),
  draw: (d, s) => {
    POSTS.forEach(([x, y], i) => { const u = d.t - boing[i]!, q = u < 0.5 ? Math.sin(u * 26) * Math.exp(-u * 8) * 0.22 : 0; d.thing('post', x, y, 0, { k: 1 + q, kz: 1 - q, glow: u < 0.2 ? 0.5 : 0 }); });
    // sparks between the towers behind
    if (Math.sin(d.t * 0.9) > 0.72 && Math.floor(d.t * 9) !== Math.floor((d.t - d.dt) * 9)) { const x = [-32, 32, -206, 206][Math.floor(d.t * 7) % 4]!, side = Math.abs(x) > 100; d.burst('zap', x, side ? -110 : -180, side ? 58 : 70, 0.7); d.lamp(x, side ? -100 : -170, 70, 120, 0.9, 0); }
    const live = s.n >= s.dr && s.n < s.bo, falls = s.n < s.dr && s.dr - s.n > 1, mad = anger(s), P = BLINK[mad]!, u = (s.n + d.frac - s.t0) % P / P, lit = live && u < 0.45, c = COL[mad]!;
    if (falls) { const v = (s.dr - s.n - d.frac) / 60, z = 260 * v * v + 120 * v; d.shade(s.x, s.y, 11 - v * 6, 7 - v * 4); d.mark(g => { g.strokeStyle = 'rgba(255,240,160,.8)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(s.x, s.y, 14 + v * 26, (14 + v * 26) * 0.9, 0, 0, 7); g.stroke(); }); d.poke('voltorb', s.x, s.y, z, 'idle', d.t, Math.PI / 2, { k: 1 }); }
    if (live) { const h = s.h >= 0 ? s.g[s.h]! : null, p = h ? d.spot(s.h, h) : { x: s.x, y: s.y, z: 0 }, near = clamp(1 - (s.bo - s.n) / 40, 0, 1), big = 1 + (lit ? 0.07 : 0) + near * 0.3;
      // how far it will reach, once it is angry
      if (mad === 2) d.mark(g => { g.globalAlpha = lit ? 0.5 : 0.26; g.fillStyle = '#ff5a48'; g.beginPath(); g.arc(p.x, p.y, BLAST, 0, 7); g.fill(); g.globalAlpha = 0.9; g.strokeStyle = '#ffd2a0'; g.lineWidth = 1.5; g.setLineDash([6, 4]); g.beginPath(); g.arc(p.x, p.y, BLAST, 0, 7); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; });
      const z = h ? p.z + 19 + Math.sin(d.t * 9) * 0.8 : Math.abs(Math.sin(d.t * 5)) * 2; d.poke('voltorb', p.x, p.y + 0.6, z, 'idle', d.t, Math.PI / 2, { k: big, flash: lit ? (mad === 2 ? '#ff4030' : mad === 1 ? '#ffc030' : '#fff8c0') : undefined }); d.lamp(p.x, p.y + 6, z + 8, 50 + mad * 24, lit ? 0.95 : 0.25, mad ? 1 : 0); if (mad === 2 || (mad === 1 && Math.floor(d.t * 3) % 2 === 0)) d.flame('spk', 'sparks', p.x, p.y + 1, z + 6, 0.5 + mad * 0.18);
      const beat = `${s.w}:${Math.floor((s.n - s.t0) / P)}:${mad}`; if (beat !== last) { last = beat; d.sound(mad === 2 ? 'tock' : 'tick', 0.35 + mad * 0.25); if (h) { if (d.t - gAt > 0.5) { gAt = d.t; d.word('+' + (Math.max(1, Math.round([2, 4, 8][mad]! * 0.5)) * (s.w === ROUNDS - 1 ? 2 : 1)), p.x + 12, p.y, 34, c, 14 + mad * 2, 0.7); } } } }
    d.guys(s);
    s.g.forEach((g, k) => { if (s.n < s.ds[k]!) d.flame('lun' + k, 'wake', g.x, g.y + 1, g.z, 0.6); if (s.n > s.bo && s.n < s.bo + 100 && g.an === 'hurt' && s.n < g.st) d.flame('smk' + k, 'smoke', g.x, g.y - 1, g.z + 14, 1); });
  },
  over: (d, g, s) => { // how many are still to come: small lamps over the wall
    const a = d.at(0, -124, 12); for (let i = 0; i < ROUNDS; i++) { const x = a.x + (i - 2) * 22, done = i < s.w; g.fillStyle = '#1b1230'; g.beginPath(); g.arc(x, a.y, 8, 0, 7); g.fill(); g.fillStyle = done ? '#4a4664' : i === ROUNDS - 1 ? '#ffd23e' : '#ff6a5a'; g.beginPath(); g.arc(x, a.y, 5.5, 0, 7); g.fill(); if (i === ROUNDS - 1) d.text(g, '×2', x, a.y + 1, 10, done ? '#9a96b4' : '#fff'); } },
  on: (d, e, _s, me) => { const [, k, a, b, c, f, q] = e as [number, string, number, number, number, number, number];
    if (k === 'drop') { d.sound('throw', 0.7); if (a === ROUNDS - 1) d.word('마지막! 점수 두 배', 0, -20, 44, '#ffd23e', 26, 1.6); return true; } if (k === 'thud') { d.sound('stomp', 0.8); d.burst('stomp', b, c, 0, 0.8); d.shake(2); return true; }
    if (k === 'pass') { d.sound('pop'); d.sound('zap', 0.35); d.burst('zap', b, c, 16, 0.7); if (f >= 0) d.word(q === 2 ? '받아라!' : '내 거!', b, c, 44, COL[q] ?? '#fff', 15, 0.8); if (a === me && q === 2) d.shake(2.5); return true; }
    if (k === 'lunge') { d.sound('dash', 0.8); d.burst('puff', b, c, 0, 0.9); return true; } if (k === 'boing') { const i = POSTS.findIndex(p => Math.abs(p[0] - b) < 1 && Math.abs(p[1] - c) < 1); if (i >= 0) boing[i] = d.t; d.sound('bump', 0.8); d.burst('bump', b, c, 10, 0.9); return true; }
    if (k === 'lose') { d.word('-' + f, b, c, 30, '#ff8a7a', f > 9 ? 26 : 18, 1.3); if (a === me) d.shake(6); return true; } if (k === 'burst') { d.sound('boom'); d.burst('boom', b, c, 4, 1.05); d.burst('quake', b, c, 0, 1); d.burst('sparks', b, c, 12, 1.4); d.shake(5); return true; } return; },
};
export default view;
