import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { density, outbreak } from '../src/game/radio';
import type { Meta } from '../src/game/types';

const index = JSON.parse(readFileSync(new URL('../public/region/asdal/index.json', import.meta.url), 'utf8'));
describe('아스달 라디오', () => {
  it('names one outbreak a day, on an outdoor map with that species in its grass', () => {
    const seen = new Set<string>();
    for (let d = 0; d < 20; d++) {
      const o = outbreak(index, new Date(2026, 10, 1 + d, 12))!;
      expect(index[o.map].outdoor).toBe(true);
      expect(index[o.map].wild.some((w: { species: string }) => w.species === o.species)).toBe(true);
      expect(outbreak(index, new Date(2026, 10, 1 + d, 20))).toEqual(o);
      seen.add(o.map);
    }
    expect(seen.size).toBeGreaterThan(5);
  });
  it('march brings more, lullaby fewer', () => {
    expect(density({ asdal: { radio: 'march' } } as Meta)).toBeGreaterThan(1);
    expect(density({ asdal: { radio: 'lullaby' } } as Meta)).toBeLessThan(1);
    expect(density({ asdal: {} } as Meta)).toBe(1);
  });
});
