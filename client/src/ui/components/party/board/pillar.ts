import { BOARDS } from '../../../../game/games/party/boards';
import { hdSky } from '../../../scene/hdSky';
import type { BoardLook } from '../board';
// 하늘기둥: a morning over the clouds. Clouds drift past below, wind plays round the spaces where something happens, at the top the ribbon turns in the light of its shrine.
type V3 = [number, number, number]; const SUN = hdSky(11.4, { shafts: 0.6 }), LIGHT = { ...SUN, sun: [1.3, 1.08, 0.82] as V3, sky: [0.22, 0.29, 0.44] as V3, fog: [0.62, 0.62, 0.76] as V3, haze: 0.24, expo: 0.88, bloom: 0.26, me: [0, 0] as [number, number] };
const S = BOARDS.pillar.spaces, WINDS = S.filter(s => s.k === 'event'), TOP = S.find(s => s.tag === 'top')!, CLOUDS: [number, number, number, number, number][] = [[260, -52, 7, 0, 0.9], [330, -40, 5, 300, 1.2], [-250, -30, 4, 120, 0.8], [-330, -20, 3, 520, 1], [150, -70, 6, 700, 0.8]];
const look: BoardLook = {
  light: () => LIGHT, mons: ['swablu', 'natu', 'jumpluff', 'togetic', 'altaria'],
  draw: (d, b) => {
    const t = b.t; for (const [y, z, v, o, k] of CLOUDS) { const x = ((o + t * v) % 1100) - 550; if (y > 200 || y < 0 || Math.abs(x) > 330) d.thing(k > 0.95 ? 'cloud1' : 'cloud0', x, y, z, { k }); }
    WINDS.forEach((s, i) => { for (const [o, h] of [[0, 9], [0.5, 22]] as const) { const u = (t * 0.42 + i * 0.29 + o) % 1; if (u < 0.86) d.thing('wisp', s.x - 34 + u * 72, s.y + 12 - h * 0.4, (s.z ?? 0) + h + Math.sin(u * 6) * 3, { k: Math.min(1, Math.min(u, 0.86 - u) * 7) * 0.8, glow: 0.1 }); } });
    d.thing('sun', 0, -176, 173 + Math.sin(t * 1.2) * 1.2, { turn: Math.sin(t * 0.6) * 0.5, glow: 0.1 + Math.sin(t * 2) * 0.06 }); d.lamp(0, -160, 184, 90, 0.45 + Math.sin(t * 2) * 0.05, 1); d.common('ribbon', TOP.x, TOP.y - 18, (TOP.z ?? 0) + 24 + Math.sin(t * 1.8) * 2, { turn: Math.sin(t * 0.9) * 0.5, k: 1.1, glow: 0.2 });
    // those who live here
    const fly = (sp: string, x: number, y: number, z: number, rx: number, ry: number, w: number, o: number) => { const a = t * w + o; d.poke(sp, x + Math.cos(a) * rx, y + Math.sin(a) * ry, z + Math.sin(t * 2 + o) * 5, 'walk', t, Math.atan2(Math.cos(a) * ry * w, -Math.sin(a) * rx * w), { k: 0.95 }); };
    fly('swablu', -40, -80, 150, 120, 8, 0.24, 0); fly('altaria', -300, -20, 40, 40, 60, 0.3, 2); fly('jumpluff', 262, 10, 60, 24, 40, 0.35, 4); d.poke('natu', -30, 124, 0, 'idle', t, Math.PI / 2, { k: 0.95 }); d.shade(-30, 124, 5, 2.5); d.poke('togetic', 34, -160, 154, 'idle', t + 1, Math.PI / 2, { k: 0.95 });
  },
  on: (d, e) => { if (e[1] !== 'put' || e[4] !== 'wind') return; /* a gust sweeps the terraces and sets somebody down further back */ const to = S[Number(e[3])]; for (const s of WINDS) d.burst('swirl', s.x, s.y, (s.z ?? 0) + 4, 0.8); if (to) d.burst('puff', to.x, to.y, (to.z ?? 0) + 2, 0.7); },
};
export default look;
