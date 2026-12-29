import { mid, ringZ, skyOf, stormZ, type Rings } from '../../../../game/games/party/mini/rings';
import { hdSky } from '../../../scene/hdSky';
import { SEAT } from '../look';
import type { View } from '../stage';
const LIGHT = { ...hdSky(10.6, { dull: 0.18, glow: 0.45 }), expo: 0.9, bloom: 0.28 }, frac = (v: number) => v - Math.floor(v), h = (i: number, k: number) => frac(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);
/** the ring's colour by its worth */ const COL: Record<number, string> = { 1: '#7fb4ff', 2: '#c8f26a', 3: '#ffb054', 4: '#ffd83a', 5: '#ff8ad8' };
const view: View<Rings> = {
  stage: 'rings', light: () => LIGHT, calm: true, cam: s => ({ x: mid(Math.min(s.n, s.end || s.n)) + 66, y: -34, z: 76, w: 352, h: 206 }),
  draw: (d, s, me) => {
    const c = skyOf(s.k), n = s.n + d.frac, m = mid(Math.min(n, s.end || n)), tick = (hz: number, k = 0) => Math.floor(d.t * hz + k) !== Math.floor((d.t - d.dt) * hz + k);
    c.rings.forEach((o, i) => { if (Math.abs(o[0] - m) > 400) return; const z = ringZ(o, n), took = parseInt(s.t[i]!, 36), mine = (took >> me) & 1;
      d.thing(mine ? 'done' + o[2] : 'ring' + o[3], o[0], 0, z, { turn: -0.5 + Math.sin(d.t * 1.3 + i) * 0.06, k: 1, glow: mine ? 0 : 0.12 + 0.12 * Math.sin(d.t * 4 + i) }); if (!mine && o[0] > m - 180) d.shade(o[0], 0, o[2] * 0.9, 6);
      if (o[6]) { d.thing('puff', o[0] + 9, 9, z - 8 + Math.sin(d.t * 1.1 + i) * 1.2, { k: 0.86 }); d.thing('puff', o[0] - 12, -9, z + 5 + Math.sin(d.t * 0.9 + i) * 1.2, { k: 0.8 }); } });
    c.storms.forEach((o, i) => { if (Math.abs(o[0] - m) > 340) return; const z = stormZ(o, n); d.thing('storm', o[0], 0, z, { k: 1.05 + Math.sin(d.t * 5 + i) * 0.02, glow: Math.sin(d.t * 9 + i * 3) > 0.93 ? 0.55 : 0 }); if (tick(1.6, i * 0.37)) d.burst('zap', o[0] + (h(Math.floor(d.t * 1.6), i) - 0.5) * 30, 8, z - 10, 0.45); });
    for (let i = 0; i < 6; i++) { const w = 1100, X = m - 300 + (((i * 197 + 40 - m * 0.0) % w) + w) % w; if (Math.abs(X - m - 60) < 270) d.thing('puff', X, 74, -34, { k: 1.3 }); }
    s.g.forEach((g, k) => { const p = d.spot(k, g), hurt = s.n < g.st, dash = s.n < s.ds[k]!, bob = Math.sin(d.t * 3.2 + k * 1.7) * 1.3, a = (hurt ? Math.sin(d.t * 26) * 0.22 : g.f) / 2; d.thing('mount' + k, p.x, p.y, p.z + bob - 1, { q: [0, Math.sin(a), 0, Math.cos(a)], k: dash ? 1.08 : 1 });
      const on = { ...s, g: s.g.map(e => (e === g ? { ...e, z: g.z + bob + 1, vz: 0, f: 0 } : e)) } as Rings; d.guy(on, k, { floor: g.z + bob + 1, ring: false, shadow: false, alpha: s.n < s.sf[k]! && !hurt && Math.floor(s.n / 5) & 1 ? 0.55 : 1 }); d.shade(p.x, p.y, 11, 5);
      if (tick(dash ? 26 : 7, k * 0.3)) d.burst('puff', p.x - 14, p.y, p.z - 6, dash ? 0.75 : 0.32); });
  },
  over: (d, g, s, me) => {
    const c = skyOf(s.k), n = s.n + d.frac, m = mid(n);
    // the wind that runs past
    g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const v = 1.3 + h(i, 3) * 1.6, x = m + 330 - (((i * 67 + d.t * 150 * v) % 520) + 520) % 520, z = 4 + h(i, 5) * 168, a = d.at(x, 0, z), b = d.at(x + 16 * v, 0, z); g.globalAlpha = 0.2 + h(i, 6) * 0.25; g.strokeStyle = '#ffffff'; g.lineWidth = d.zoom ? 2 : 2; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
    // whoever rides in another's wind: streams between the two
    s.wk.forEach((w, k) => { if (!w) return; const p = s.g[k]!, q = s.g[w - 1]!; for (let i = 0; i < 6; i++) { const u = frac(d.t * 2.4 + i / 6), L = Math.max(10, q.x - p.x - 30), X = q.x - 16 - u * L, Z = p.z + (q.z - p.z) * (1 - u) + 4 + ((i % 3) - 1) * 8 + Math.sin(u * 7 + i) * 2, a = d.at(X, 0, Z), b = d.at(X - 13, 0, Z); g.globalAlpha = Math.sin(u * Math.PI) * (k === me ? 0.95 : 0.5); g.strokeStyle = k === me ? '#d8fff0' : '#ffffff'; g.lineWidth = k === me ? 3.5 : 2; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); } }); g.globalAlpha = 1;
    // what a ring still pays, and a glint where a small one hides
    c.rings.forEach((o, i) => { const dx = o[0] - m; if (dx < -200 || dx > 260) return; const took = parseInt(s.t[i]!, 36); if ((took >> me) & 1 || o[0] < s.g[me]!.x - 12) return; const z = ringZ(o, n), a = d.at(o[0], 0, z + o[2] + 9), p = took ? Math.ceil(o[3] / 2.5) : o[3]; if (o[3] > 1) d.text(g, `+${p}`, a.x, a.y, Math.min(20, d.w * 0.026), took ? '#dfe6f4' : COL[o[3]]!);
      if (o[6]) for (let k = 0; k < 3; k++) { const u = frac(d.t * 0.9 + k / 3 + i * 0.21), q = d.at(o[0] + Math.cos(k * 2.1 + i) * 15, 0, z + Math.sin(k * 2.1 + i) * 14), r = Math.sin(u * Math.PI) * Math.min(11, d.w * 0.012); g.fillStyle = '#fff4ff'; g.beginPath(); for (let e = 0; e < 8; e++) { const A = e / 8 * 6.2832, R = e & 1 ? r * 0.25 : r; g.lineTo(q.x + Math.cos(A) * R, q.y + Math.sin(A) * R); } g.fill(); } });
    // the dash comes back: a small arc under one's own cloud
    const p = s.g[me]!, u = Math.min(1, 1 - (s.cd[me]! - n) / 90), a = d.at(p.x, p.y, p.z - 13), W = Math.min(46, d.w * 0.05); if (s.n >= 0 && !s.end) { g.fillStyle = '#1b1230'; g.beginPath(); g.roundRect(a.x - W / 2 - 2, a.y - 4, W + 4, 9, 4.5); g.fill(); g.fillStyle = u >= 1 ? '#ffd24a' : '#8fd8f0'; g.beginPath(); g.roundRect(a.x - W / 2, a.y - 2, Math.max(4, W * Math.max(0, u)), 5, 2.5); g.fill(); }
    const v = (s.n - (s.lim * 0.86)) / 60; if (v >= 0 && v < 1.8 && !s.end) d.text(g, '황금 고리가 쏟아져요!', d.w / 2, d.h * 0.24, Math.min(32, d.w * 0.04), '#ffd83a');
  },
  on: (d, e, s, me) => { const [, k, a, b, c, p, first] = e as [number, string, number, number, number, number, number], mine = a === me;
    if (k === 'ring') { d.sound(p >= 3 && first ? 'coins' : 'coin', mine ? 1 : 0.3); d.burst(p >= 4 ? 'getrose' : first ? 'get' : 'getblue', b, 4, c, mine ? 1.1 : 0.8); d.word(`+${p}`, b, 0, c + 14, SEAT[a]!.c, mine ? 24 : 17, 1); return true; }
    if (k === 'gust') { d.sound('dash', mine ? 1 : 0.4); d.burst('swirl', b - 8, 3, c, 0.8); return true; } if (k === 'wake') { if (mine) d.sound('wind', 0.4); return true; } if (k === 'zap') { d.sound('zap', mine ? 1 : 0.5); d.burst('zap', b, 5, c, 1.1); if (p) d.word(`-${p}`, b, 0, c + 24, '#ff8a8a', mine ? 24 : 17); if (mine) d.shake(3); return true; }
    if (k === 'push') { d.sound('hit', mine ? 1 : 0.5); d.burst('hit', b, 5, c + 6, 0.9); if (mine) d.shake(2.5); return true; } if (k === 'boing') { d.sound('bump', 0.4); d.burst('puff', b, 5, c, 0.5); return true; } void s; return; },
};
export default view;
