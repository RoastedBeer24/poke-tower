// 떠도는 세 마리 (A8): Raikou, Entei and Suicune roam 아스달's outdoor maps once 3장 is over, moving every hour.
// Everyone sees them in the same place (the hour decides). Suicune likes rain: it goes where it is raining.
// Met, each one runs after a few turns; caught, it is gone for good (flag `roam:<species>`).
import { weatherOf, type Weather } from './weather';

export const ROAMERS: { species: string; name: string; maps: string[] }[] = [
  { species: 'raikou', name: '라이코', maps: ['asdal/route1', 'asdal/route2', 'asdal/route3', 'asdal/route5', 'asdal/route6', 'asdal/forest'] },
  { species: 'entei', name: '앤테이', maps: ['asdal/route2', 'asdal/route5', 'asdal/route6', 'asdal/gamagol', 'asdal/abydos', 'asdal/forest'] },
  { species: 'suicune', name: '스이쿤', maps: ['asdal/route3', 'asdal/route4', 'asdal/route7', 'asdal/route8', 'asdal/route9', 'asdal/route5'] },
];
export const ROAM_LEVEL = 50;
export const ROAM_TURNS = 3;

const hash = (s: string) => [...s].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** Where each roamer is this hour (only those not yet caught, once 3장 is over). */
export function roamersNow(flags: string[], weatherFor: (map: string) => Weather | null = () => null, now = Date.now()): { species: string; name: string; map: string }[] {
  if (!flags.includes('ch3')) return [];
  const hour = Math.floor(now / 3_600_000);
  return ROAMERS.filter(r => !flags.includes(`roam:${r.species}`)).map(r => {
    const rainy = r.species === 'suicune' ? r.maps.filter(m => weatherFor(m) === 'rain') : [];
    const pool = rainy.length ? rainy : r.maps;
    return { species: r.species, name: r.name, map: pool[hash(`${r.species}:${hour}`) % pool.length] };
  });
}

/** The weather of a map, for roamersNow (from the region index). */
export const indexWeather = (index: Record<string, { weather?: [Weather, number][] }> | null) => (map: string) => (index?.[map] ? weatherOf(index[map].weather, map) : null);
