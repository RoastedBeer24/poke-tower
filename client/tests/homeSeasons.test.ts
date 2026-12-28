import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import FARM from '../src/data/farmground.json';
import { seasonOfDay } from '../src/game/home';

const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
const M = JSON.parse(readFileSync('public/region/asdal/home.json', 'utf8')) as { walk: string[]; scenes: Record<string, string> };
const head = (se: string) => { const b = inflateSync(readFileSync(`public/scenes/asdal_home_${se}.bin`)); return JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString()) as { view: number[]; gw: number; gh: number }; };
describe('the farm through the year', () => {
  it('has one drawing a season on the same cells', () => {
    expect(Object.keys(M.scenes).sort()).toEqual([...SEASONS].sort());
    expect(new Set(Object.values(M.scenes)).size).toBe(4);
    const v = head('spring');
    for (const se of SEASONS) { const h = head(se); expect([h.view, h.gw, h.gh], se).toEqual([v.view, v.gw, v.gh]); expect(statSync(`public/scenes/asdal_home_${se}.bin`).size, se).toBeLessThan(420_000); }
    expect(existsSync('public/scenes/asdal_home.bin')).toBe(false);   // only the season's own is ever fetched
    FARM.rows.forEach((r, y) => [...r].forEach((c, x) => { expect(M.walk[y]![x], `${x},${y}`).toBe(c === '#' ? '0' : '1'); }));
  });
  it('has the flowers and weeds the sickle cuts in every season', () => {
    for (const se of SEASONS) for (const f of ['farm_flower0', 'farm_flower1', 'farm_flower2', 'farm_flower3', 'farm_weed']) expect(existsSync(`public/town/chars/${f}_${se}.png`), f + se).toBe(true);
  });
  it('goes by the real month', () => {
    const day = (m: number) => Date.UTC(2026, m - 1, 15) / 86400_000;
    expect([1, 4, 7, 10, 12].map(m => seasonOfDay(day(m)))).toEqual(['winter', 'spring', 'summer', 'autumn', 'winter']);
  });
});
