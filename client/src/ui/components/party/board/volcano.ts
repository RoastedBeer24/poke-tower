import { BOARDS } from '../../../../game/games/party/boards';
import { hdSky } from '../../../scene/hdSky';
import type { BoardLook, Shown } from '../board';
// 불꽃산: the lower way glows through its cracks when the lava is about to come (`b.b.hot`), then the lava runs out of the lake over it and sinks back, and leaves a black crust.
const SUN = hdSky(17.9, { shafts: 0.8, dull: 0.15, glow: 0.8 }), LIGHT = { ...SUN, expo: SUN.expo * 1.02, me: [0, 0] as [number, number] }, S = BOARDS.volcano.spaces, LOW = S.filter(s => s.tag === 'low');
const FIRES: [number, number, number][] = [[-110, -28, 0.8], [-46, -56, 1], [24, -30, 0.9], [92, -52, 0.8], [130, -30, 0.7], [-60, -12, 0.6]], SMOKES: [number, number, number][] = [[30, 128, 9], [168, 104, 9], [166, -196, 40], [-96, -210, 42]], STEAMS: [number, number][] = [[-86, 121], [-62, 116], [-38, 121]];
const mem = new WeakMap<Shown, { ember: number; pop: number }>(), look: BoardLook = {
  light: () => LIGHT, mons: ['torkoal', 'slugma'],
  draw: (d, b) => {
    let m = mem.get(b); if (!m) mem.set(b, m = { ember: 0, pop: 0 }); const t = b.t, since = b.since('lava'), hot = !!b.b.hot, run = since < 1.95;
    if (hot) { const h = b.since('hot'), k = Math.min(1, h * 1.4), beat = 0.5 + 0.5 * Math.sin(t * 5); d.thing(h < 0.35 ? 'veins0' : 'veins1', 0, 0, 0.75, { glow: 0.05 + beat * 0.3 }); d.mark(g => { for (const s of LOW) { const r = g.createRadialGradient(s.x, s.y, 8, s.x, s.y, 34); r.addColorStop(0, `rgba(255,96,24,${(0.34 + beat * 0.3) * k})`); r.addColorStop(1, 'rgba(255,60,10,0)'); g.fillStyle = r; g.fillRect(s.x - 34, s.y - 34, 68, 68); } }); LOW.forEach((s, i) => { if (i % 3 === 1) d.lamp(s.x, s.y, 10, 62, (0.35 + beat * 0.3) * k, 1); }); if (t > m.ember) { m.ember = t + 0.28; const s = LOW[Math.floor(Math.random() * LOW.length)]!; d.burst(Math.random() < 0.6 ? 'ember' : 'puff', s.x + (Math.random() - 0.5) * 34, s.y + (Math.random() - 0.3) * 24, 2, 0.7); } }
    if (run) { const u = since < 0.65 ? since / 0.65 : since > 1.3 ? Math.max(0, 1 - (since - 1.3) / 0.6) : 1, k = Math.min(4, Math.floor(u * 5)); if (u > 0.02) d.thing('flood' + k, 0, 0, 1.4 + u * 5.4 + Math.sin(t * 9) * 0.3, { glow: 0 }); LOW.forEach((s, i) => { if (i % 2) d.lamp(s.x, s.y, 20, 90, 0.8 * u, 1); }); if (t > m.ember) { m.ember = t + 0.09; const s = LOW[Math.floor(Math.random() * LOW.length)]!; d.burst(Math.random() < 0.5 ? 'ember' : 'smoke', s.x + (Math.random() - 0.5) * 40, s.y + (Math.random() - 0.5) * 24, 7, 0.9); } }
    if (since > 1.2 && since < 12) d.thing('crust' + (since < 4 ? 0 : since < 8 ? 1 : 2), 0, 0, 0.72, { glow: since < 4 ? 0.5 : 0 });
    // the lake: slow bubbles that burst, flames here and there, light that breathes
    FIRES.forEach(([x, y, k], i) => { if ((t * 0.23 + i * 0.37) % 1 < 0.55) d.flame('fire' + i, 'flame', x, y, 0, k); const u = (t * 0.4 + i * 0.29) % 1, X = x + 24 * Math.sin(i * 7.1 + Math.floor(t * 0.4 + i * 0.29) * 2.3), Y = y + 9 * Math.cos(i * 3.3); if (u < 0.5) d.thing('bubble', X, Y, -1, { k: 0.2 + u * 1.7, glow: 0.5 }); }); d.lamp(0, -40, 26, 150, 0.42 + Math.sin(t * 1.7) * 0.06 + Math.sin(t * 4.3) * 0.03, 1);
    SMOKES.forEach(([x, y, z], i) => d.flame('smoke' + i, 'smoke', x, y, z, 0.8)); STEAMS.forEach(([x, y], i) => d.flame('steam' + i, 'steam', x, y, 4 + i, 0.8));
    d.poke('torkoal', -62, 131, 0, 'idle', t, Math.PI / 2, { sink: 3, k: 0.95 }); d.poke('slugma', 36 + Math.sin(t * 0.3) * 6, 104, 0, 'idle', t, Math.PI / 2 + Math.sin(t * 0.3), { k: 0.9 }); d.shade(36 + Math.sin(t * 0.3) * 6, 106, 6, 3);
  },
  on: (d, e) => { if (e[1] === 'hot') { d.sound('rumble', 0.9); d.shake(3); LOW.forEach((s, i) => { if (i % 3 === 0) d.burst('puffbig', s.x + 14, s.y + 8, 0, 0.8); }); } if (e[1] === 'lava') { d.sound('boom', 0.9); d.sound('sizzle', 0.8); d.shake(6); for (const x of [-90, -10, 70]) { d.burst('ember', x, -34, 8, 1.4); d.burst('puffbig', x, -30, 6, 0.8); } } },
};
export default look;
