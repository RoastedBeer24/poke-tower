import { describe, expect, it } from 'vitest';
import { BattleController } from '../src/game/battle/controller';
import { createMon } from '../src/game/mon';
import { fieldWeather, weatherOf } from '../src/game/weather';

describe('field weather', () => {
  it('rolls the same weather for a map within six hours, and roughly as often as its table says', () => {
    const at = new Date(2026, 9, 27, 13);
    expect(weatherOf([['rain', 40]], 'asdal/route5', at)).toBe(weatherOf([['rain', 40]], 'asdal/route5', new Date(2026, 9, 27, 17)));
    let rain = 0;
    for (let d = 0; d < 400; d++) if (weatherOf([['rain', 40]], 'asdal/route5', new Date(2026, 0, 1 + Math.floor(d / 4), (d % 4) * 6)) === 'rain') rain++;
    expect(rain / 400).toBeGreaterThan(0.3);
    expect(rain / 400).toBeLessThan(0.5);
    expect(weatherOf(undefined, 'asdal/route1', at)).toBeNull();
  });
  it('a battle in the rain starts in rain that does not stop', () => {
    const p1 = [createMon('snorlax', { level: 50, moves: ['splash'] })];
    const p2 = [createMon('snorlax', { level: 50, moves: ['splash'] })];
    const ctl = new BattleController({ p1, p2, kind: 'wild', gimmicks: {}, ai: { p1: 1, p2: 1 }, install: fieldWeather('rain') } as never);
    ctl.start();
    const sim = ctl.s.battle;
    expect(sim.field.weather).toBe('raindance');
    for (let t = 0; t < 8 && !ctl.done; t++) { ctl.choose('p1', 0, { kind: 'move', slot: 0 }); }
    expect(sim.field.weather).toBe('raindance');
  });
  it('fog has no battle weather', () => {
    expect(fieldWeather('fog')).toBeUndefined();
  });
});
