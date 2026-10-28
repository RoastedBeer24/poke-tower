import { describe, expect, it } from 'vitest';
import { skyTint } from '../src/game/daylight';

const at = (h: number, m = 0) => new Date(2026, 9, 28, h, m);

describe('dawn and dusk tint', () => {
  it('is clear by day and blue at night', () => {
    expect(skyTint(at(12)).a).toBe(0);
    expect(skyTint(at(12)).phase).toBe('day');
    expect(skyTint(at(2)).phase).toBe('night');
    expect(skyTint(at(23)).a).toBeGreaterThan(0.5);
  });
  it('is warm at dawn and dusk', () => {
    const dawn = skyTint(at(6)), dusk = skyTint(at(18));
    expect(dawn.phase).toBe('dawn');
    expect(dusk.phase).toBe('dusk');
    for (const s of [dawn, dusk]) { expect(s.r).toBeGreaterThan(s.b); expect(s.a).toBeGreaterThan(0.2); }
  });
  it('changes softly minute by minute', () => {
    let prev = skyTint(at(0));
    for (let m = 1; m < 24 * 60; m++) {
      const s = skyTint(at(Math.floor(m / 60), m % 60));
      expect(Math.abs(s.a - prev.a)).toBeLessThan(0.02);
      expect(Math.abs(s.r - prev.r) + Math.abs(s.g - prev.g) + Math.abs(s.b - prev.b)).toBeLessThan(12);
      prev = s;
    }
  });
});
