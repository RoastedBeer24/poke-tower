// Shallow water and the plaza's pond: what a follower makes of it, and where it can be met.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { EMO, petLines, petWater, waterMood } from '../src/game/followerTalk';
import { fxPlaceOf } from '../src/ui/fxPlace';

describe('a follower by the water', () => {
  it('goes by its types: Water first, then who fears it', () => {
    expect(waterMood('squirtle')).toBe('love'); expect(waterMood('swampert')).toBe('love'); expect(waterMood('volcanion')).toBe('love');
    expect(waterMood('charizard')).toBe('dread'); expect(waterMood('geodude')).toBe('dread'); expect(waterMood('sandshrew')).toBe('dread');
    expect(waterMood('pikachu')).toBe('careful'); expect(waterMood('bulbasaur')).toBe('drink'); expect(waterMood('eevee')).toBe('look');
    expect(petWater('squirtle')).toEqual({ e: EMO.music, play: true }); expect(petWater('charmander')).toEqual({ e: EMO.sad, play: false });
  });
  it('talks of the water there and nowhere else', () => {
    const at = { phase: 'day', weather: null } as const;
    const away = petLines('charmander', '파이리', at).map(l => l.t), by = petLines('charmander', '파이리', { ...at, water: true }).map(l => l.t);
    expect(by.length).toBeGreaterThan(0); expect(by.filter(t => away.includes(t))).toEqual([]);
    for (const t of by) expect(t).toMatch(/^파이리가 .*\.$/);
  });
  it('has water to walk beside on the plaza, the only map it walks on, and none to wade in', () => {
    const m = JSON.parse(readFileSync('public/town/mauville.json', 'utf8')) as { walk: string[]; water: string[]; shallow?: string[] };
    let n = 0; m.walk.forEach((r, y) => [...r].forEach((c, x) => { if (c === '1' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => m.water[y + b!]?.[x + a!] === '1')) n++; }));
    expect(n).toBeGreaterThan(20); expect(m.shallow?.some(r => r.includes('1')) ?? false).toBe(false);
  });
  it('the splash stands before the wader, its ring lies on the water', () => { for (const k of ['wade', 'wade_in']) { expect(fxPlaceOf(k, 0)).toBe('stand'); expect(fxPlaceOf(k, 1)).toBe('ground'); } });
  it('the wading sheets are drawn in the map\'s own pixels and carry no light (a drawn map has nothing under its ground marks)', () => {
    const ix = JSON.parse(readFileSync('public/minifx/fx/index.json', 'utf8')) as Record<string, { layers: { scale: number; w: number }[] }>;
    for (const k of ['wade', 'wade_in']) for (const l of ix[k]!.layers) { expect(l.scale).toBe(1); expect(l.w).toBeLessThan(60); }
  });
});
