import { BOARDS } from '../../../../game/games/party/boards';
import { hdSky } from '../../../scene/hdSky';
import type { BoardLook, Shown } from '../board';
import type { Stage } from '../stage';
// 타워 광장 축제: late in the afternoon, the lanterns are on. A flower cart shuts one of the three openings (`b.b.shut`) and rolls through the middle to the next.
const SUN = hdSky(17.4, { shafts: 0.6, glow: 0.55 }), LIGHT = { ...SUN, expo: SUN.expo * 0.98, bloom: SUN.bloom * 0.7, me: [0, 0] as [number, number] }, S = BOARDS.plaza.spaces, GATES = BOARDS.plaza.gates, HUB = S[GATES[1]![0]]!, TAU = Math.PI * 2;
/** where the cart stands in an opening, out of the way in an open one's own lantern */
const at = (g: number) => { const [a, b] = GATES.find(q => q[2] === g)!, p = S[a]!, q = S[b]!; return { x: p.x * 0.45 + q.x * 0.55, y: p.y * 0.45 + q.y * 0.55 }; };
interface Mem { shut: number; from: number; t0: number; puff: number; put: boolean }
const mem = new WeakMap<Shown, Mem>(), ROLL = 1.15, ease = (u: number) => u * u * (3 - 2 * u);
const BALLOONS: [string, number, number, number][] = [['balloona', -92, 38, 62], ['balloonb', -84, 34, 56], ['balloonc', -196, 48, 60], ['balloond', -188, 44, 54], ['balloona', 326, 2, 58], ['balloonc', -322, 2, 58]];
const GUESTS: [string, number, number, number][] = [['jigglypuff', -186, 62, -Math.PI / 2], ['pachirisu', -112, 62, -Math.PI / 2], ['marill', 150, -20, -Math.PI / 2.4], ['togepi', 108, -16, -Math.PI / 2], ['teddiursa', -120, -20, -Math.PI / 2], ['eevee', 346, 24, -Math.PI / 2]];
const look: BoardLook = {
  light: () => LIGHT, mons: GUESTS.map(g => g[0]),
  draw: (d, b) => {
    const shut = b.b.shut as number; let m = mem.get(b); if (!m) mem.set(b, m = { shut, from: shut, t0: -9, puff: 0, put: true }); if (m.shut !== shut) { m.from = m.shut; m.shut = shut; m.t0 = b.since('gate') < 1 ? b.t - b.since('gate') : -9; m.put = m.t0 < 0; }
    const u = Math.min(1, (b.t - m.t0) / ROLL), k = ease(u), p = at(m.from), q = at(shut), g = u < 1 ? { x: (1 - k) ** 2 * p.x + 2 * k * (1 - k) * HUB.x + k * k * q.x, y: (1 - k) ** 2 * p.y + 2 * k * (1 - k) * (HUB.y + 14) + k * k * q.y } : q, far = Math.hypot(q.x - p.x, q.y - p.y) * 1.2, way = q.x < p.x ? -1 : 1, roll = u < 1 ? k * far / 6 * way : 0, z = u < 1 ? 5 * Math.min(1, u * 8, (1 - u) * 8) + Math.abs(Math.sin(b.t * 22)) * 1.2 : 0;
    d.thing('cart', g.x, g.y, z); for (const x of [-8, 8]) d.thing('wheel', g.x + x, g.y + 7.6, z + 6, { q: [0, Math.sin(roll / 2), 0, Math.cos(roll / 2)] }); if (u >= 1) { const s = Math.min(1, (b.t - m.t0 - ROLL) * 6); d.thing('shut', g.x, g.y + 9, 9, { k: 0.5 + s * 0.5 + Math.sin(b.t * 2.6) * 0.03, glow: 0.3 }); }
    if (u < 1 && b.t > m.puff) { m.puff = b.t + 0.11; d.burst('dust', g.x - way * 14, g.y + 5, 1, 0.6); } if (u >= 1 && !m.put) { m.put = true; d.sound('stomp', 0.7); d.burst('puffbig', g.x, g.y + 4, 0, 0.8); d.shake(1.6); }
    for (const [, , i] of GATES) if (i !== shut) { const o = at(i), a = GATES.find(w => w[2] === i)!, f = S[a[0]]!, t = S[a[1]]!, turn = Math.atan2(t.y - f.y, t.x - f.x), s = (b.t * 0.9 + i * 0.3) % 1; d.common('arrow', o.x + Math.cos(turn) * (s * 8 - 4), o.y + Math.sin(turn) * (s * 8 - 4), 1.6, { turn, k: 0.62, glow: 0.45 }); }
    BALLOONS.forEach(([n, x, y, h], i) => { const w = Math.sin(b.t * 1.1 + i * 1.7) * 0.12; d.thing(n, x + w * 14, y, h + Math.sin(b.t * 1.6 + i) * 1.2, { q: [0, Math.sin(w / 2), 0, Math.cos(w / 2)] }); });
    // one gets away now and then
    { const T = 17, i = Math.floor(b.t / T), v = b.t % T; if (v < 12) d.thing(['balloona', 'balloonb', 'balloonc', 'balloond'][i % 4]!, -112 + (i * 97) % 260 + Math.sin(v * 1.3) * 7 + v * 5, 20, 60 + v * 17, {}); }
    for (const [sp, x, y, f] of GUESTS) guest(d, b, sp, x, y, f);
  },
  on: (d, e) => { if (e[1] === 'gate') { d.sound('cart', 0.9); d.sound('ding', 0.4); } },
};
/** the festival's guests: they look at the stalls, now and then one hops or looks round */
function guest(d: Stage, b: Shown, sp: string, x: number, y: number, f: number) { const s = x * 0.37 + y, t = (b.t + s * 3) % 7.5, hop = t < 0.9, joy = b.since('ribbon') < 2.4; d.shade(x, y, 7, 3.4); d.poke(sp, x, y, joy || hop ? Math.abs(Math.sin((joy ? b.t * 7 : t / 0.45 * Math.PI))) * 6 : 0, 'idle', b.t + s, joy ? Math.PI / 2 : t > 5.6 ? f + Math.sin(s) * 1.4 : f, { k: 0.94 }); }
void TAU; export default look;
