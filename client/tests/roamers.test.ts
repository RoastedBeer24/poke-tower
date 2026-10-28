import { describe, expect, it } from 'vitest';
import { roamersNow, ROAMERS } from '../src/game/roamers';
import { measure } from '../src/game/fishRecord';
import { shinyOdds, addCatch, BASE_SHINY } from '../src/game/asdalLuck';
import type { Meta } from '../src/game/types';

describe('떠도는 세 마리', () => {
  it('appear after 3장, move with the hour, and leave once caught', () => {
    expect(roamersNow([])).toEqual([]);
    const now = roamersNow(['ch3'], () => null, 0);
    expect(now.map(r => r.species)).toEqual(ROAMERS.map(r => r.species));
    for (const r of now) expect(ROAMERS.find(x => x.species === r.species)!.maps).toContain(r.map);
    expect(roamersNow(['ch3', 'roam:raikou'], () => null, 0).map(r => r.species)).not.toContain('raikou');
    // Suicune goes where it rains.
    const wet = roamersNow(['ch3'], m => (m === 'asdal/route8' ? 'rain' : null), 0).find(r => r.species === 'suicune');
    expect(wet?.map).toBe('asdal/route8');
  });
});

describe('들판의 운', () => {
  it('a catch chain and the charm raise shiny odds', () => {
    const meta = { asdal: { flags: [] } } as unknown as Meta;
    expect(shinyOdds(meta, 'magikarp')).toBe(BASE_SHINY);
    for (let i = 0; i < 10; i++) addCatch(meta, 'magikarp');
    expect(shinyOdds(meta, 'magikarp')).toBe(BASE_SHINY * 2);
    expect(shinyOdds(meta, 'goldeen')).toBe(BASE_SHINY);
    addCatch(meta, 'goldeen');
    expect(meta.asdal!.chain).toEqual({ species: 'goldeen', n: 1 });
    meta.asdal!.flags = ['charm'];
    expect(shinyOdds(meta, 'goldeen')).toBe(BASE_SHINY * 3);
  });
  it('measures a catch near its species size', () => {
    const s = measure('gyarados', () => 0.5);
    expect(s.cm).toBeGreaterThan(500);
    expect(s.cm).toBeLessThan(800);
  });
});
