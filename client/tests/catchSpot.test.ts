// The catch screen in the round (owner's call 2026-12-31): a clear place to stand on every map, and a picture that shows a thrown ball exactly where the rules have it.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { clearSpot, clutter, standSpot, type SpotMap } from '../src/game/catchSpot';
import { CX, CY, REST_X, REST_Y, ballAt, launchAt } from '../src/game/catchThrow';
import { Stage3d, rowsOf, unitsOf, worldK } from '../src/ui/components/catch/stage3d';
import { DEN_AT } from '../src/game/raid/dens';

const load = (k: string): SpotMap => { const a = `public/region/${k}.json`, b = `public/town/${k}.json`; return JSON.parse(readFileSync(existsSync(a) ? a : b, 'utf8')); };
const flat = { z: () => 0 };
describe('where a catch is staged', () => {
  it('every place with wild Pokemon or a den has open ground for the largest and the smallest', () => {
    for (const k of Object.keys(DEN_AT)) { const m = load(k); for (const u of [54, 148]) { const rows = rowsOf(u); expect(rows).toBeLessThanOrEqual(12); const s = standSpot(m, flat, null, 3, rows); expect(s, k).not.toBeNull(); expect(clearSpot(m, flat, s!.x, s!.y, 99, rows)).toBe(true); } }
  });
  it('takes the nearest clear cell, and nothing that rises before the eye', () => {
    const m: SpotMap = { w: 30, h: 30, walk: Array.from({ length: 30 }, () => '1'.repeat(30)) }; expect(standSpot(m, flat, { x: 12, y: 9 })).toEqual({ x: 12, y: 9 });
    const up = clutter(30, 30, () => 0, f => f(12 * 16 + 2, 11 * 16 + 2, 12 * 16 + 12, 11 * 16 + 12, 20)); expect(up(12, 11)).toBe(20); expect(clearSpot(m, { ...flat, up }, 12, 9)).toBe(false); const s = standSpot(m, { ...flat, up }, { x: 12, y: 9 })!; expect(s).not.toEqual({ x: 12, y: 9 }); expect(clearSpot(m, { ...flat, up }, s.x, s.y)).toBe(true);
    expect(clearSpot(m, { z: (_x, y) => (y > 13 ? 40 : 0) }, 12, 9)).toBe(false); expect(clearSpot({ ...m, flow: Array.from({ length: 30 }, () => '>'.repeat(30)) }, flat, 12, 9)).toBe(false);
  });
});
describe('the picture and the rules', () => {
  const stage = (metres: number, HU: number, oy: number) => { const units = unitsOf(metres), w1 = worldK(units), s = Object.create(Stage3d.prototype); Object.assign(s, { units, high: units, w1, far: w1 * 320 * 1.4, feet: CY + units / 2, X: 400, Y: 300, floor: 12, HU, oy }); s.at = { x: 0, up: s.aim, far: 1, tilt: 13 }; return s as Stage3d; };
  it('a point of the stage is seen where the rules have it, at any depth, size and screen', () => {
    for (const [HU, oy] of [[320, 0], [367, 20]] as const) for (const m of [0.1, 1, 8.8]) { const s = stage(m, HU, oy); for (const z of [0, 0.4, 1, 1.6]) for (const [x, y] of [[CX, CY], [REST_X, REST_Y], [20, 60], [160, 300]]) { const q = s.see(s.world(x!, y!, z)); expect(q.x).toBeCloseTo(x!, 4); expect(q.y).toBeCloseTo(y!, 4); expect(q.k).toBeCloseTo(2 / (1 + z), 4); } }
  });
  it('a ball thrown at the middle meets the body', () => {
    const s = stage(1, 320, 0), t = launchAt(CX, CY, 0.5), p = ballAt(t, 1e5), w = s.world(CX, CY, 1), h = s.heart; expect(p).toBeTruthy(); expect(Math.hypot(w.x - h.x, w.y - h.y, w.z - h.z)).toBeLessThan(6);
  });
  it('a mouse is small, a sea serpent fills the stage', () => { expect(unitsOf(0.1)).toBeLessThan(60); expect(unitsOf(0.4)).toBeGreaterThan(60); expect(unitsOf(6.5)).toBeGreaterThan(130); expect(unitsOf(20)).toBeLessThanOrEqual(138); });
});
