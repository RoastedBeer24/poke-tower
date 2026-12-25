// 날씨 예보 · 일정 (the phone's app, 2026-12): every weather in this game is a pure function of the day / hour, so the coming
// days can be told exactly: the farm / plaza rain, snow and storm days, each outdoor place's own weather, the moon (달빛 숲's
// Cresselia on a full moon) and the mine's 깊은 균열 times.
import { weatherOfDay, stormOfDay, seasonOfDay, SEASON_KO, DAY, type Season } from './home';
import { placeWeather, type PlaceWx } from './townLife';
import { moonAge, isFullMoon, moonIcon } from './daylight';
import { riftOfHour } from './mine';

export interface DayCast {
  day: number;
  /** local midnight of the day */
  t: number;
  weather: 'rain' | 'snow' | 'storm' | 'clear';
  season: Season;
  moon: string;
  fullMoon: boolean;
  /** the outdoor places' own weather that day (only those that differ from the town's) */
  places: { place: string; name: string; wx: PlaceWx; when: string }[];
}
const PLACES: [string, string, number, string][] = [
  ['asdal/forest', '초록 숲길', 8, '아침'], ['asdal/swamp', '안개 늪지', 8, '아침'], ['asdal/desert', '모래바람 사막', 13, '낮'],
  ['asdal/volcano', '불꽃산 기슭', 13, '낮'], ['asdal/snowfield', '은빛 설원', 13, '낮'], ['asdal/island', '외딴 섬', 13, '낮'],
  ['asdal/moonwood', '달빛 숲', 23, '밤'], ['asdal/flowerhill', '꽃밭 언덕', 8, '아침'],
];
export const WX_KO: Record<PlaceWx | 'storm' | 'clear', string> = { rain: '비', snow: '눈', storm: '폭풍우', clear: '맑음', sand: '모래바람', fog: '안개', heat: '불볕더위' };
export const WX_ICON: Record<PlaceWx | 'storm' | 'clear', string> = { rain: '🌧️', snow: '❄️', storm: '⛈️', clear: '☀️', sand: '🌪️', fog: '🌫️', heat: '🔥' };
/** Local midnight of day number d. */
export function dayStart(d: number): number {
  const guess = d * DAY;
  return guess + new Date(guess).getTimezoneOffset() * 60000;
}
export function forecast(now = Date.now(), n = 7, today?: number): DayCast[] {
  const d0 = today ?? Math.floor((now - new Date(now).getTimezoneOffset() * 60000) / DAY);
  const out: DayCast[] = [];
  for (let i = 0; i < n; i++) {
    const d = d0 + i, t = dayStart(d), w = weatherOfDay(d), noon = t + 12 * 3600_000;
    const town = w ?? null;
    const places: DayCast['places'] = [];
    for (const [place, name, h, when] of PLACES) {
      const wx = placeWeather(place, t + h * 3600_000);
      if (wx && wx !== town) places.push({ place, name, wx, when });
    }
    out.push({ day: d, t, weather: stormOfDay(d) ? 'storm' : w ?? 'clear', season: seasonOfDay(d), moon: moonIcon(noon + 9 * 3600_000), fullMoon: isFullMoon(noon + 9 * 3600_000), places });
  }
  return out;
}
export const seasonKo = (s: Season) => SEASON_KO[s];
/** The 깊은 균열 openings in the next `hours` hours. */
export function riftsAhead(now = Date.now(), hours = 24): { start: number; end: number }[] {
  const H = 3600_000, out: { start: number; end: number }[] = [];
  for (let w = Math.floor(now / H); w <= Math.floor(now / H) + hours; w++) { const r = riftOfHour(w); if (r && r.end > now) out.push({ start: r.start, end: r.end }); }
  return out;
}
/** Days until the next full moon (0 = tonight). */
export function daysToFullMoon(now = Date.now()): number {
  for (let i = 0; i < 31; i++) if (isFullMoon(now + i * DAY)) return i;
  return Math.round((29.53 / 2 - moonAge(now) + 29.53) % 29.53);
}
