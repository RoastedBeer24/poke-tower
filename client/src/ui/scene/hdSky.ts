// The light of the HD look (hd.ts) by the hour: where the sun or moon stands, its colour, the sky's own light, the haze, how strong lamps and shafts are. Colours are linear light, not screen colours.
export interface HdSky { dir: [number, number, number]; sun: [number, number, number]; sky: [number, number, number]; gnd: [number, number, number]; fog: [number, number, number]; haze: number; lamp: number; night: number; shaft: number; bloom: number; expo: number; sat: number; lift: [number, number, number] }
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
/** shafts = how much the place's air shows the light (a wood more than a square); dull = clouds, rain, snow (0-1) */
export function hdSky(h: number, { shafts = 1, dull = 0 }: { shafts?: number; dull?: number } = {}): HdSky {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1]![0] <= h) i++;
  const A = KEYS[i]!, B = KEYS[i + 1]!, t = Math.max(0, Math.min(1, (h - A[0]) / (B[0] - A[0]))), k = mix(A[5], B[5], t), day = h > 5.2 && h < 18.9;
  // the sun goes from the east by the south to the west, never lower than its shadows can be read; the moon stands in the south-east
  // (from the south itself every shadow would hide behind what throws it, so the sun crosses it quickly at noon)
  const side = Math.max(-1, Math.min(1, (h - 12.5) / 0.6)), az = (day ? side * (52 + 16 * Math.min(1, Math.abs(h - 12.5) / 5)) : -56) * Math.PI / 180, el = (day ? 23 + 20 * Math.sin(Math.PI * (h - 5.2) / 13.7) : 40) * Math.PI / 180, dir: V = [-Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)];
  // the change between the sun's light and the moon's: both faint, so the shadows never jump
  const turn = Math.min(1, Math.min(Math.abs(h - 5.2), Math.abs(h - 18.9)) / 0.5), g = (1 - dull * 0.82) * turn;
  return { dir, sun: mix(A[1], B[1], t).map(v => v * g) as V, sky: mix(A[2], B[2], t).map((v, j) => v * (1 + dull * (0.35 + j * 0.05))) as V, gnd: mix(A[3], B[3], t), fog: mix(A[4], B[4], t), haze: Math.min(0.8, k[0] + dull * 0.2), lamp: k[1], night: k[1], shaft: k[2] * shafts * (1 - dull * 0.6), bloom: 0.5, expo: k[3], sat: k[4] - dull * 0.12, lift: mix(A[6], B[6], t) };
}
/** ?hd=1 = the light alone, ?hd=2 = things as models too (0 = off) */
export const HD_LEVEL = (() => { try { return Math.max(0, Math.min(2, Number(new URLSearchParams(location.search).get('hd')) || 0)); } catch { return 0; } })();
export const HD_TILT = (() => { try { return Number(new URLSearchParams(location.search).get('tilt')) || (HD_LEVEL === 2 ? 37 : 42); } catch { return 42; } })();
/** the drawing's quality held by hand (`&hdq=0..2`; else Town.tsx lowers it by itself where frames come slowly), and `&fps=1` = a line that tells both */
export const HD_Q = (() => { try { const v = new URLSearchParams(location.search).get('hdq'); return v === null ? null : Math.max(0, Math.min(2, Number(v) || 0)); } catch { return null; } })();
export const HD_FPS = (() => { try { return new URLSearchParams(location.search).get('fps') === '1'; } catch { return false; } })();
