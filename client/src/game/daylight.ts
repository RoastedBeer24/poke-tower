// The sky over outdoor maps by the real clock: clear by day, rosy at dawn (5-7 o'clock), golden then violet at dusk
// (17-19), deep blue at night, each blending into the next minute by minute instead of switching on the hour.
// The town lays this colour over the map (multiply; a plain see-through layer in 가벼운 모드).

export interface Sky { r: number; g: number; b: number; a: number; phase: 'dawn' | 'day' | 'dusk' | 'night' }

/** [hour, r, g, b, alpha] keyframes; between two the colour and alpha slide linearly. */
const KEYS: [number, number, number, number, number][] = [
  [0, 32, 48, 128, 0.68],
  [4.5, 32, 48, 128, 0.68],
  [5.5, 200, 150, 210, 0.42],   // first light: violet turning pink
  [6.3, 255, 190, 205, 0.32],   // sunrise
  [7.2, 255, 220, 200, 0],      // full day
  [16.6, 255, 200, 140, 0],
  [17.4, 255, 170, 90, 0.3],    // golden hour
  [18.3, 225, 115, 140, 0.45],  // sunset
  [19.3, 32, 48, 128, 0.68],    // night
  [24, 32, 48, 128, 0.68],
];

export function skyTint(now = new Date()): Sky {
  const h = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
  const [h0, r0, g0, b0, a0] = KEYS[i], [h1, r1, g1, b1, a1] = KEYS[i + 1];
  const t = h1 > h0 ? Math.min(1, Math.max(0, (h - h0) / (h1 - h0))) : 0;
  const mix = (x: number, y: number) => x + (y - x) * t;
  const phase = h >= 4.5 && h < 7.2 ? 'dawn' : h >= 7.2 && h < 16.6 ? 'day' : h >= 16.6 && h < 19.3 ? 'dusk' : 'night';
  return { r: Math.round(mix(r0, r1)), g: Math.round(mix(g0, g1)), b: Math.round(mix(b0, b1)), a: Math.round(mix(a0, a1) * 1000) / 1000, phase };
}

/** The CSS colour; `lite` (가벼운 모드) is for a plain overlay instead of multiply, so it stays lighter. */
export const skyCss = (s: Sky, lite = false) => `rgba(${s.r},${s.g},${s.b},${lite ? Math.round(s.a * 0.55 * 1000) / 1000 : s.a})`;

/** Night by the town's sky (19:18 - 4:30): the 포모나 forms' stone evolutions happen only then (bag.ts). */
export const isNight = (now = new Date()) => skyTint(now).phase === 'night';

// 달빛 숲's full moon (game/townLife.ts): the moon's age in days from a known new moon (2000-01-06 18:14 UTC), the mean
// synodic month. A full moon = an age within a day of the middle of the month (about 2 days of every 29.5).
const SYNODIC = 29.530588853, NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
export const moonAge = (t = Date.now()) => (((t - NEW_MOON) / 86_400_000) % SYNODIC + SYNODIC) % SYNODIC;
export const isFullMoon = (t = Date.now()) => Math.abs(moonAge(t) - SYNODIC / 2) <= 1;
/** 🌑🌒🌓🌔🌕🌖🌗🌘 for the age. */
export const moonIcon = (t = Date.now()) => ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'][Math.floor(((moonAge(t) / SYNODIC) * 8 + 0.5)) % 8];
