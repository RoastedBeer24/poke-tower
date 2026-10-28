import { describe, expect, it } from 'vitest';
import { CONSTELLATIONS, nightKey, sky, solved, tonight } from '../src/game/stars';

describe('별의 신전', () => {
  it('a night after midnight counts as the evening before', () => {
    expect(nightKey(new Date(2026, 9, 28, 2))).toBe(nightKey(new Date(2026, 9, 27, 21)));
    expect(tonight(new Date(2026, 9, 28, 2)).id).toBe(tonight(new Date(2026, 9, 27, 21)).id);
  });
  it('solving needs exactly the tablet lines, any order or direction', () => {
    const c = CONSTELLATIONS[0]!;
    expect(solved(c, c.edges.map(([a, b]) => [b, a] as [number, number]).reverse())).toBe(true);
    expect(solved(c, c.edges.slice(1))).toBe(false);
    expect(solved(c, [...c.edges, [0, 99]])).toBe(false);
  });
  it('the sky keeps the shape inside the frame', () => {
    for (const c of CONSTELLATIONS) for (let n = 0; n < 30; n++) {
      const { stars, filler } = sky(c, 20000 + n);
      for (const [x, y] of [...stars, ...filler]) { expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(100); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(70); }
      expect(c.edges.every(([a, b]) => a < c.stars.length && b < c.stars.length)).toBe(true);
    }
  });
});
