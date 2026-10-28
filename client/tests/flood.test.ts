import { describe, expect, it } from 'vitest';
import { daysLeft, flooded, seasonal } from '../src/game/flood';

describe('하피 강', () => {
  it('floods one week in two, turning on Mondays', () => {
    const sun = new Date(2026, 10, 1, 12), mon = new Date(2026, 10, 2, 12), nextMon = new Date(2026, 10, 9, 12);
    expect(flooded(sun)).not.toBe(flooded(mon));
    expect(flooded(mon)).not.toBe(flooded(nextMon));
    expect(daysLeft(mon)).toBe(7);
    expect(daysLeft(sun)).toBe(1);
  });
  it('swaps only the river', () => {
    const d = [new Date(2026, 10, 2), new Date(2026, 10, 9)].find(x => flooded(x))!;
    expect(seasonal('asdal/river', d)).toBe('asdal/river_flood');
    expect(seasonal('asdal/route6', d)).toBe('asdal/route6');
  });
});
