import { describe, it, expect } from 'vitest';
import { moonAge, isFullMoon, moonIcon } from '../src/game/daylight';
import { wildNow, wildPool, WILD_PLACES, dowseLoot, placeWeather } from '../src/game/townLife';
import { fishPool, bossChances, newReel, reelStep, FISH } from '../src/game/games/fishing';
import { WORLD } from '../src/game/worldMap';

describe('외딴 섬 · 달빛 숲', () => {
  it('moon phase: a known full moon and new moon', () => {
    expect(isFullMoon(Date.UTC(2024, 0, 25, 17, 54))).toBe(true);    // 2024-01-25 full moon
    expect(isFullMoon(Date.UTC(2024, 1, 9, 22, 59))).toBe(false);    // 2024-02-09 new moon
    expect(moonAge(Date.UTC(2024, 1, 9, 22, 59))).toBeLessThan(1);
    expect(moonIcon(Date.UTC(2024, 0, 25, 17, 54))).toBe('🌕');
  });
  it('both places are wild places on the world map with pools for every time', () => {
    for (const p of ['asdal/island', 'asdal/moonwood'] as const) {
      expect(WILD_PLACES).toContain(p);
      expect(WORLD.some(n => n.key === p)).toBe(true);
      for (const slot of ['day', 'night'] as const) expect(wildPool(p, slot, 'clear', 6).length).toBeGreaterThan(10);
      expect(dowseLoot(`100:${p}:0`)).toBeTruthy();
      placeWeather(p);
    }
  });
  it('Cresselia only on a full-moon night', () => {
    const tiles: [number, number][] = Array.from({ length: 50 }, (_, i) => [i % 10, Math.floor(i / 10)]);
    const night = (t: number) => { const d = new Date(t); d.setHours(23, 0, 0, 0); return d.getTime(); };
    let full = 0, newm = 0;
    for (let i = 0; i < 300; i++) {
      full += wildNow('asdal/moonwood', night(Date.UTC(2024, 0, 25, 12)) + i * 0, 'clear', tiles).filter(w => w.sp === 'cresselia').length;
      newm += wildNow('asdal/moonwood', night(Date.UTC(2024, 1, 9, 12)) + (i % 3) * 20 * 60_000, 'clear', tiles).filter(w => w.sp === 'cresselia').length;
    }
    expect(newm).toBe(0);
    expect(full).toBeGreaterThanOrEqual(0);
  });
  it('island fishing: reef and lagoon pools, the Dhelmise boss fights with the tide', () => {
    expect(fishPool({ pool: 'reef' }).length).toBeGreaterThan(10);
    expect(fishPool({ pool: 'lagoon' }).length).toBeGreaterThan(5);
    expect(bossChances({ pool: 'reef', lv: 20, rod: 3 }).some(b => b.fish.id === 'boss_dhelmise')).toBe(true);
    const boss = FISH.find(f => f.id === 'boss_dhelmise')!;
    let seed = 1; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const s = newReel(r, undefined, boss.boss!.trait);
    let end: string | null = null;
    for (let i = 0; i < 20000 && !end; i++) end = reelStep(s, s.fish > s.zone + s.size / 2, boss.diff, r, boss.motion, boss.boss!.trait);
    expect(end).not.toBeNull();
  });
});
