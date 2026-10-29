import type { Battle } from '@pkmn/sim';
import type { ControllerConfig } from './battle/controller';
import { once } from './battle/once';

// Field weather in 아스달: each road rolls its weather every six hours from its table (index.json `weather`, set in
// tools/region/maps/*.py). Some wild Pokemon come out only in one weather, and a battle there starts in it.
export type Weather = 'rain' | 'fog' | 'snow' | 'sand';

export const WEATHER_KO: Record<Weather, string> = { rain: '비', fog: '안개', snow: '눈', sand: '모래바람' };
/** "When" in the 아스달 도감's habitats. */
export const WEATHER_WHEN: Record<Weather, string> = { rain: '비 올 때', fog: '안개 낄 때', snow: '눈 올 때', sand: '모래바람 불 때' };
/** The battle weather a field weather starts (fog has none since gen 5). */
export const BATTLE_WEATHER: Record<Weather, string | null> = { rain: 'raindance', fog: null, snow: 'snowscape', sand: 'sandstorm' };

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) % 100; };

/** The weather of a map now: the same for everyone in the same six hours. */
export function weatherOf(table: [Weather, number][] | undefined, key: string, at = new Date()): Weather | null {
  if (!table?.length) return null;
  let roll = hash(`${key}:${at.getFullYear()}-${at.getMonth()}-${at.getDate()}:${Math.floor(at.getHours() / 6)}`);
  for (const [w, pct] of table) { if (roll < pct) return w; roll -= pct; }
  return null;
}

/** A battle on a road in rain / snow / sandstorm starts in that weather, for good (like the field's own). */
export function fieldWeather(w: Weather | null | undefined): ControllerConfig['install'] {
  const id = w && BATTLE_WEATHER[w];
  if (!id) return undefined;
  return battle => {
    (battle as unknown as { onEvent: (ev: string, t: unknown, p: number, f: (this: Battle, p: unknown) => void) => void }).onEvent('SwitchIn', battle.format, -20, function (this: Battle, p) {
      if (!once(this, 'fieldWeather')) return; // (marked in the battle: a resumed one does not set it again)
      this.field.setWeather(id, p as never);
      if (this.field.weatherState) this.field.weatherState.duration = 0;
    });
  };
}
