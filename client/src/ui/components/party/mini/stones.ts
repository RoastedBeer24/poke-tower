import { DEEP, STONES, topOf, stoneAt, type Stones } from '../../../../game/games/party/mini/stones';
import type { HdSky } from '../../../scene/hdSky';
import type { View } from '../stage';
const A = -46 * Math.PI / 180, E = 50 * Math.PI / 180;
/** the crater: a faint red dusk from above, the rest is the lava's own light */
const LIGHT: HdSky = { dir: [Math.sin(A) * Math.cos(E), Math.cos(A) * Math.cos(E), Math.sin(E)], sun: [1.15, 0.92, 0.76], sky: [0.27, 0.23, 0.32], gnd: [0.3, 0.13, 0.07], fog: [0.13, 0.04, 0.04], haze: 0.34, lamp: 1, night: 1, shaft: 0.03, bloom: 0.34, expo: 0.84, sat: 1.08, lift: [0.016, 0.006, 0.006], glow: 0.55, me: [0, 0] };
const LAVA = -DEEP - 1, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), size = (r: number) => (r > 24 ? 2 : r > 19 ? 1 : 0), hash = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return v - Math.floor(v); };
const view: View<Stones> = {
  stage: 'stones', light: () => LIGHT, cam: () => ({ x: 0, y: 7, w: 342, h: 306 }),
  draw: (d, s) => {
    STONES.forEach(([x, y, r], i) => { const gone = s.dn[i]!, h = topOf(s, i), v = s.lv[i]!, u = gone ? (gone < 0 ? 99 : s.n - gone) : 0; if (gone && u > 40) return; const z = gone ? -DEEP - u * 0.3 : h, heat = gone || v < 0.24 ? 2 : v < 0.52 ? 1 : 0, sh = !gone && v < 0.24 ? Math.sin(d.t * 46 + i) * 0.6 : 0; d.thing(`s${size(r)}_${i & 1}_${heat}`, x + sh, y, z + Math.sin(d.t * 1.1 + i * 2) * 0.25, { turn: i * 1.3, glow: heat === 2 ? 0.25 + Math.sin(d.t * 11) * 0.2 : 0 }); if (heat === 2 && !gone && s.n % 14 === i % 14 && d.frac < 0.6) d.burst('ember', x + (hash(s.n, i) - 0.5) * r * 1.8, y + r * 0.7, LAVA + 1, 0.5); });
    // bubbles that rise and burst in the lake
    for (let k = 0; k < 22; k++) { const T = d.t * 0.45 + k * 0.37, c = Math.floor(T), u = T - c, a = hash(c, k) * 6.283, R = 40 + hash(c + 9, k) * 128, x = Math.cos(a) * R * 1.12, y = Math.sin(a) * R * 0.84; if (stoneAt(x, y, 7) >= 0) continue; if (u < 0.8) d.thing('bub', x, y, LAVA - 3 + Math.min(1, u * 2.2) * 2.6, { k: 0.5 + u * (0.7 + hash(c, k + 40) * 0.7) }); }
    for (const [x, y] of [[-150, 40], [150, 40], [0, 128], [0, -124]] as const) d.lamp(x, y, 4, 120, 0.4 + Math.sin(d.t * 2.3 + x) * 0.06);
    s.g.forEach((g, k) => { const at = stoneAt(g.x, g.y), fl = at >= 0 ? topOf(s, at) : LAVA;
      if (g.out) { const u = (s.n + d.frac - g.out) / 60; if (u < 1.5) { const z = LAVA + 470 * u - 40 * u * u; d.poke(d.mons[k]!, g.x + Math.sin(k + 1) * 40 * u, g.y, z, 'hurt', 0.1, Math.PI / 2, { alpha: 1, flash: u < 0.12 ? '#ffb040' : undefined }); if (u < 1.1) d.flame('trail' + k, 'smoke', g.x + Math.sin(k + 1) * 40 * u, g.y - 1, z - 14, 1.6); } return; }
      const up = g.z - fl; if (up > 3) d.thing('spot', d.spot(k, g).x, d.spot(k, g).y, fl + 0.5, { k: clamp(1.05 - up / 130, 0.5, 1) }); d.guy(s, k, { floor: fl, ring: up < 6 });
      if (s.hp[k] === 1) d.flame('smo' + k, 'smoke', g.x + 3, g.y - 1, g.z + 15, 0.8); if (s.dv[k]) d.flame('dive' + k, 'charge', g.x, g.y + 1, g.z + 8, 0.5); });
  },
  on: (d, e, s, me) => { const [, k, a, b, c, i] = e as [number, string, number, number, number, number], g = s.g[a];
    if (k === 'hop' && g) { d.sound('hop', 0.5); d.burst('puff', g.x, g.y, g.z, 0.6); return true; } if (k === 'dive') { d.sound('swing', 0.7); return true; }
    if (k === 'stomp') { const h = topOf(s, i); d.sound('stomp'); d.burst('stomp', b, c, h + 1, 0.8); d.burst('dust', b, c, h, 1); if (a === me || Math.hypot(b - (s.g[me]?.x ?? 0), c - (s.g[me]?.y ?? 0)) < 50) d.shake(3); return true; }
    if (k === 'burn') { d.sound('sizzle'); d.sound('bighit', 0.6); d.burst('ember', b, c, LAVA + 2, 1.5); d.burst('hit', b, c, LAVA + 6, 1.1); d.burst('steam', b, c - 1, LAVA, 1); d.word(s.hp[a] ? '앗 뜨거!' : '으악!', b, c, 34, '#ffd27a', 19, 1.2); if (a === me) d.shake(5); return true; }
    if (k === 'gone') { const q = STONES[a]!; d.sound('sizzle', 0.7); d.burst('steam', q[0], q[1], LAVA, 1.2); d.burst('ember', q[0], q[1], LAVA + 1, 1.2); return true; } if (k === 'rise') { const q = STONES[a]!; d.sound('stone', 0.4); d.burst('ember', q[0], q[1], LAVA + 1, 0.9); return true; }
    if (k === 'doom') { const q = STONES[a]!; d.sound('rumble', 0.7); d.burst('dust', q[0], q[1], 0, 1.4); return true; } return; },
};
export default view;
