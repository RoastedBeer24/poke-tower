// The light of the HD look (hd.ts) by the hour: where the sun or moon stands, its colour, the sky's own light, the haze, how strong lamps and shafts are. Colours are linear light, not screen colours.
export interface HdSky { dir: [number, number, number]; sun: [number, number, number]; sky: [number, number, number]; gnd: [number, number, number]; fog: [number, number, number]; haze: number; lamp: number; night: number; shaft: number; bloom: number; expo: number; sat: number; lift: [number, number, number]; /** how strong lamps are, apart from how dark it is */ glow?: number; /** the light that goes with the player: how far, how bright (none given = the small one of the night) */ me?: [number, number] }
type V = [number, number, number];
/** hour: sun, sky from above, light from below, haze colour, [haze, lamps, shafts, exposure, saturation], lift of the darks */
const KEYS: [number, V, V, V, V, [number, number, number, number, number], V][] = [
  [0, [0.16, 0.25, 0.52], [0.075, 0.115, 0.27], [0.03, 0.04, 0.1], [0.02, 0.035, 0.11], [0.42, 1, 0.28, 1.12, 1.06], [0.006, 0.012, 0.04]],
  [4.4, [0.16, 0.25, 0.52], [0.075, 0.115, 0.27], [0.03, 0.04, 0.1], [0.02, 0.035, 0.11], [0.42, 1, 0.28, 1.12, 1.06], [0.006, 0.012, 0.04]],
  [5.6, [0.95, 0.42, 0.34], [0.22, 0.2, 0.36], [0.12, 0.09, 0.12], [0.42, 0.25, 0.32], [0.45, 0.75, 0.5, 1.02, 1.08], [0.03, 0.01, 0.035]],
  [7.2, [1.5, 0.96, 0.54], [0.21, 0.25, 0.37], [0.13, 0.11, 0.1], [0.5, 0.42, 0.36], [0.4, 0.1, 0.4, 0.94, 1.12], [0.014, 0.008, 0.012]],
  [9.5, [1.42, 1.2, 0.84], [0.2, 0.26, 0.38], [0.13, 0.13, 0.1], [0.34, 0.46, 0.54], [0.3, 0, 0.2, 0.94, 1.12], [0, 0.003, 0.01]],
  [14.5, [1.42, 1.18, 0.81], [0.2, 0.26, 0.38], [0.13, 0.13, 0.1], [0.34, 0.46, 0.54], [0.3, 0, 0.18, 0.94, 1.12], [0, 0.003, 0.01]],
  [16.8, [1.62, 0.95, 0.43], [0.2, 0.22, 0.34], [0.14, 0.11, 0.09], [0.6, 0.4, 0.26], [0.4, 0.15, 0.36, 0.95, 1.12], [0.014, 0.007, 0.012]],
  [18.2, [1.75, 0.6, 0.22], [0.24, 0.21, 0.36], [0.14, 0.09, 0.1], [0.6, 0.27, 0.2], [0.45, 0.8, 0.42, 1.0, 1.12], [0.035, 0.008, 0.035]],
  [19.4, [0.16, 0.25, 0.52], [0.085, 0.12, 0.28], [0.035, 0.04, 0.1], [0.03, 0.04, 0.13], [0.42, 1, 0.28, 1.12, 1.06], [0.008, 0.01, 0.045]],
  [24, [0.16, 0.25, 0.52], [0.075, 0.115, 0.27], [0.03, 0.04, 0.1], [0.02, 0.035, 0.11], [0.42, 1, 0.28, 1.12, 1.06], [0.006, 0.012, 0.04]],
];
const mix = <A extends number[]>(a: A, b: A, t: number) => a.map((v, i) => v + (b[i]! - v) * t) as A;
/** shafts = how much the place's air shows the light (a wood more than a square); dull = clouds, rain, snow (0-1); glow = its lamps' strength (less where many stand close together: the farm) */
export function hdSky(h: number, { shafts = 1, dull = 0, glow = 1 }: { shafts?: number; dull?: number; glow?: number } = {}): HdSky {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1]![0] <= h) i++;
  const A = KEYS[i]!, B = KEYS[i + 1]!, t = Math.max(0, Math.min(1, (h - A[0]) / (B[0] - A[0]))), k = mix(A[5], B[5], t), day = h > 5.2 && h < 18.9;
  // the sun goes from the east by the south to the west, never lower than its shadows can be read; the moon stands in the south-east
  // (from the south itself every shadow would hide behind what throws it, so the sun crosses it quickly at noon)
  const side = Math.max(-1, Math.min(1, (h - 12.5) / 0.6)), az = (day ? side * (52 + 16 * Math.min(1, Math.abs(h - 12.5) / 5)) : -56) * Math.PI / 180, el = (day ? 23 + 20 * Math.sin(Math.PI * (h - 5.2) / 13.7) : 40) * Math.PI / 180, dir: V = [-Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)];
  // the change between the sun's light and the moon's: both faint, so the shadows never jump
  const turn = Math.min(1, Math.min(Math.abs(h - 5.2), Math.abs(h - 18.9)) / 0.5), g = (1 - dull * 0.82) * turn;
  return { dir, sun: mix(A[1], B[1], t).map(v => v * g) as V, sky: mix(A[2], B[2], t).map((v, j) => v * (1 + dull * (0.35 + j * 0.05))) as V, gnd: mix(A[3], B[3], t), fog: mix(A[4], B[4], t), haze: Math.min(0.8, k[0] + dull * 0.2), lamp: k[1], glow, night: k[1], shaft: k[2] * shafts * (1 - dull * 0.6), bloom: 0.5, expo: k[3], sat: k[4] - dull * 0.12, lift: mix(A[6], B[6], t) };
}
/** Places without a sky of their own: caves, ruins, halls, the sea floor. One soft light falls from the upper left so that every body keeps a lit side and a shadow; the rest is lamps, crystals, fire and what the player carries.
 *  key: that light, light from above, light from below, the air's colour, [haze, shafts, exposure, saturation], lift of the darks, the player's own light [reach, strength] */
const SHAFT: Room[] = [   // 깊은 갱도, a stratum each: dark, the lamp in one's hand does the most
  [[0.26, 0.2, 0.14], [0.12, 0.1, 0.11], [0.07, 0.05, 0.035], [0.04, 0.028, 0.022], [0.42, 0.05, 1.16, 1.1], [0.011, 0.006, 0.006], [62, 0.72]],
  [[0.26, 0.36, 0.52], [0.13, 0.19, 0.29], [0.07, 0.1, 0.16], [0.06, 0.12, 0.2], [0.42, 0.1, 1.12, 1.08], [0.005, 0.011, 0.022], [60, 0.62]],
  [[0.3, 0.17, 0.11], [0.14, 0.09, 0.09], [0.13, 0.05, 0.02], [0.09, 0.03, 0.015], [0.44, 0.05, 1.16, 1.12], [0.016, 0.005, 0.004], [58, 0.6]],
  [[0.24, 0.27, 0.48], [0.12, 0.13, 0.27], [0.07, 0.07, 0.16], [0.045, 0.05, 0.14], [0.42, 0.09, 1.16, 1.14], [0.009, 0.01, 0.03], [60, 0.62]],
];
const DIM: Record<string, Room> = {
  ...Object.fromEntries(SHAFT.flatMap((r, t) => [0, 1, 2, 3, 4, 5, 6].map(m => [`asdal/shaft_${t + 1}${m}`, r]))),
  'asdal/underground': [[0.34, 0.27, 0.2], [0.17, 0.15, 0.16], [0.09, 0.07, 0.05], [0.05, 0.035, 0.03], [0.4, 0.06, 1.14, 1.1], [0.012, 0.007, 0.008], [44, 0.42]],
  'asdal/ruins': [[0.4, 0.3, 0.18], [0.18, 0.15, 0.13], [0.1, 0.07, 0.045], [0.07, 0.045, 0.025], [0.42, 0.1, 1.12, 1.1], [0.014, 0.008, 0.005], [42, 0.3], 0.5],
  'asdal/icecave': [[0.42, 0.56, 0.78], [0.19, 0.28, 0.42], [0.1, 0.15, 0.24], [0.1, 0.19, 0.32], [0.42, 0.14, 1.06, 1.08], [0.006, 0.014, 0.028], [34, 0.2]],
  'asdal/crater_low': [[0.3, 0.34, 0.56], [0.14, 0.16, 0.3], [0.08, 0.09, 0.18], [0.05, 0.07, 0.17], [0.44, 0.12, 1.14, 1.12], [0.01, 0.012, 0.034], [38, 0.24]],
  'asdal/newmauville': [[0.32, 0.36, 0.44], [0.15, 0.17, 0.22], [0.07, 0.08, 0.1], [0.035, 0.05, 0.075], [0.4, 0.05, 1.12, 1.1], [0.006, 0.01, 0.018], [36, 0.24]],
  'asdal/seafloor': [[0.5, 0.86, 0.95], [0.12, 0.27, 0.42], [0.05, 0.13, 0.22], [0.05, 0.24, 0.4], [0.6, 0.5, 1.04, 1.1], [0.002, 0.016, 0.034], [0, 0]],
  'asdal/trench': [[0.05, 0.1, 0.17], [0.028, 0.055, 0.1], [0.014, 0.03, 0.06], [0.004, 0.016, 0.04], [0.5, 0.05, 1.16, 1.1], [0.001, 0.006, 0.018], [70, 0.85]],
  'asdal/sunkship': [[0.26, 0.44, 0.48], [0.1, 0.19, 0.26], [0.05, 0.1, 0.13], [0.03, 0.12, 0.18], [0.5, 0.2, 1.12, 1.08], [0.003, 0.012, 0.022], [38, 0.3]],
  // the insides of buildings: a clear light from the upper left, the lamps and screens beside it
  towerlobby: [[0.86, 0.74, 0.54], [0.34, 0.33, 0.38], [0.2, 0.17, 0.15], [0.06, 0.05, 0.06], [0, 0, 0.98, 1.08], [0.006, 0.005, 0.01], [0, 0], 0.5],
  mart: [[0.84, 0.8, 0.7], [0.38, 0.42, 0.48], [0.2, 0.21, 0.22], [0.05, 0.06, 0.07], [0, 0, 0.92, 1.08], [0.004, 0.006, 0.01], [0, 0], 0.45],
  house1: [[0.82, 0.76, 0.62], [0.35, 0.38, 0.42], [0.19, 0.19, 0.18], [0.05, 0.06, 0.07], [0, 0, 0.96, 1.08], [0.004, 0.006, 0.01], [0, 0], 0.5],
  bikeshop: [[0.9, 0.78, 0.58], [0.35, 0.35, 0.38], [0.2, 0.18, 0.15], [0.06, 0.05, 0.05], [0, 0, 0.96, 1.08], [0.006, 0.005, 0.008], [0, 0], 0.5],
  corner: [[0.5, 0.42, 0.42], [0.24, 0.22, 0.34], [0.14, 0.11, 0.15], [0.05, 0.035, 0.07], [0, 0, 1.08, 1.14], [0.01, 0.006, 0.02], [0, 0], 0.8],
  'asdal/smithy': [[0.56, 0.42, 0.28], [0.24, 0.2, 0.2], [0.15, 0.1, 0.07], [0.07, 0.04, 0.025], [0, 0, 1.08, 1.1], [0.014, 0.007, 0.006], [0, 0], 0.9],
  'asdal/fishhouse': [[0.86, 0.72, 0.5], [0.34, 0.34, 0.38], [0.19, 0.16, 0.13], [0.06, 0.05, 0.05], [0, 0, 0.98, 1.1], [0.008, 0.006, 0.008], [0, 0], 0.55],
};
type Room = [V, V, V, V, [number, number, number, number], V, [number, number], number?];
/** 마이 하우스's rooms have real windows: a day light and a night light, one going over into the other with the sun (the lamps count for more the darker it is) */
const HOME: Record<string, [Room, Room]> = (() => {
  const house: [Room, Room] = [[[0.98, 0.84, 0.6], [0.36, 0.37, 0.42], [0.2, 0.18, 0.15], [0.06, 0.05, 0.05], [0, 0, 0.96, 1.1], [0.006, 0.005, 0.008], [0, 0], 0.3], [[0.16, 0.2, 0.34], [0.11, 0.13, 0.25], [0.07, 0.065, 0.1], [0.03, 0.03, 0.06], [0, 0, 1.12, 1.08], [0.008, 0.008, 0.024], [40, 0.16], 0.95]];
  const green: [Room, Room] = [[[1.2, 1.06, 0.78], [0.36, 0.43, 0.46], [0.2, 0.22, 0.16], [0.05, 0.07, 0.06], [0, 0, 0.93, 1.12], [0.003, 0.008, 0.006], [0, 0], 0.2], [[0.2, 0.3, 0.5], [0.1, 0.15, 0.27], [0.05, 0.075, 0.1], [0.02, 0.035, 0.06], [0, 0, 1.12, 1.08], [0.005, 0.011, 0.024], [40, 0.18], 0.9]];
  const barn: [Room, Room] = [[[0.84, 0.66, 0.42], [0.29, 0.27, 0.27], [0.18, 0.14, 0.1], [0.06, 0.04, 0.03], [0, 0, 1.02, 1.1], [0.01, 0.006, 0.005], [0, 0], 0.4], [[0.15, 0.17, 0.27], [0.1, 0.1, 0.17], [0.065, 0.055, 0.07], [0.03, 0.025, 0.04], [0, 0, 1.14, 1.1], [0.01, 0.007, 0.014], [40, 0.16], 1]];
  const mush: [Room, Room] = [[[0.36, 0.42, 0.32], [0.18, 0.23, 0.21], [0.1, 0.12, 0.09], [0.04, 0.06, 0.05], [0, 0, 1.12, 1.12], [0.007, 0.012, 0.01], [36, 0.12], 0.8], [[0.2, 0.26, 0.26], [0.12, 0.16, 0.18], [0.07, 0.085, 0.08], [0.03, 0.045, 0.05], [0, 0, 1.16, 1.12], [0.006, 0.012, 0.014], [38, 0.16], 1]];
  const mill: [Room, Room] = [[[0.96, 0.8, 0.56], [0.34, 0.33, 0.36], [0.2, 0.17, 0.13], [0.06, 0.05, 0.04], [0, 0, 0.98, 1.08], [0.008, 0.006, 0.006], [0, 0], 0.3], house[1]];
  return { 'asdal/home_cabin': house, 'asdal/home_1f': house, 'asdal/home_1f2': house, 'asdal/home_2f': house, 'asdal/home_green': green, 'asdal/home_barn': barn, 'asdal/home_mush': mush, 'asdal/home_mill': mill };
})();
/** how much of the night is in the windows (0-1): the same hours as outside */
const darkAt = (h: number) => Math.max(0, Math.min(1, h < 12 ? (7 - h) / 1.8 : (h - 17.4) / 2));
export function dimSky(key: string, h: number): HdSky | null {
  const own = HOME[key];
  if (own) {
    const t = darkAt(h), [A, B] = own, az = -26 * Math.PI / 180, el = 64 * Math.PI / 180, v = (i: 0 | 1 | 2 | 3 | 5) => mix(A[i], B[i], t);
    return { dir: [Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)], sun: v(0), sky: v(1), gnd: v(2), fog: v(3), haze: 0, lamp: 1, night: t, shaft: 0, bloom: 0.5, expo: A[4][2] + (B[4][2] - A[4][2]) * t, sat: A[4][3] + (B[4][3] - A[4][3]) * t, lift: v(5), me: mix(A[6], B[6], t), glow: (A[7] ?? 0.4) + ((B[7] ?? 1) - (A[7] ?? 0.4)) * t };
  }
  const q = DIM[key]; if (!q) return null; const room = q[4][0] === 0 /* the inside of a building: its walls throw short shadows */, az = (room ? -26 : -46) * Math.PI / 180, el = (room ? 66 : 52) * Math.PI / 180, day = key === 'asdal/seafloor' ? 0.3 + 0.7 * Math.max(0, Math.min(1, (h < 12.5 ? h - 5 : 19.5 - h) / 2)) : 1, k = (v: V) => v.map(a => a * day) as V, dark = 1 - day;
  return { dir: [Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)], sun: k(q[0]), sky: k(q[1]), gnd: k(q[2]), fog: k(q[3]), haze: q[4][0], lamp: 1, night: 1, shaft: q[4][1], bloom: 0.5, expo: q[4][2] + dark * 0.2, sat: q[4][3], lift: q[5], me: dark > 0.3 ? [38, 0.3] : q[6], glow: q[7] ?? 0.85 };
}
/** 2 = light and things as models (the game's look), `?hd=1` = the light alone, `?hd=0` = off */
export const HD_LEVEL = (() => { try { const v = new URLSearchParams(location.search).get('hd'); return v === null ? 2 : Math.max(0, Math.min(2, Number(v) || 0)); } catch { return 0; } })();
export const HD_TILT = (() => { try { return Number(new URLSearchParams(location.search).get('tilt')) || (HD_LEVEL === 2 ? 37 : 42); } catch { return 42; } })();
/** the drawing's quality held by hand (`&hdq=0..3`; else ui/gfx.ts), and `&fps=1` = a line that tells both */
export const HD_Q = (() => { try { const v = new URLSearchParams(location.search).get('hdq'); return v === null ? null : Math.max(0, Math.min(3, Number(v) || 0)); } catch { return null; } })();
export const HD_FPS = (() => { try { return new URLSearchParams(location.search).get('fps') === '1'; } catch { return false; } })();
