// 마이 하우스's buildings in the tilted view: each is a drawing of its own (tools/pixtown/prefabs/farm.mjs) that the town stands on the lot the player chose.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import { inflateSync } from 'zlib';
import { BUILDINGS } from '../src/game/homeLots';
import marks from '../src/data/prefabs.json';

const headOf = (gfx: string) => { const b = inflateSync(readFileSync(`public/scenes/prefab_${gfx}.bin`)); return JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString()) as { lot: [number, number]; shade: number[][]; lights: number[][]; spin?: { pic: string; n: number; w: number } }; };

describe('farm buildings in the tilted view', () => {
  it('every building has a drawing, made for its lot', () => {
    for (const [id, b] of Object.entries(BUILDINGS)) {
      expect((marks as Record<string, string>)[b.gfx], id).toMatch(/^[0-9a-f]{8}$/);
      expect(existsSync(`public/scenes/prefab_${b.gfx}.bin`), id).toBe(true);
      expect(headOf(b.gfx).lot, id).toEqual([b.w, b.h]);
    }
  });
  it('no drawing is left without a building', () => {
    const used = new Set(Object.values(BUILDINGS).map(b => b.gfx));
    for (const k of Object.keys(marks)) expect(used.has(k), k).toBe(true);
  });
  it('shadows and lights stay by their building', () => {
    for (const b of Object.values(BUILDINGS)) { const h = headOf(b.gfx), W = b.w * 16, D = b.h * 16;
      for (const [x, y, rx, ry, k] of h.shade) { expect(x! - rx!, b.gfx).toBeGreaterThan(-8); expect(x! + rx!, b.gfx).toBeLessThan(W + 24); expect(y! + ry!, b.gfx).toBeLessThan(8); expect(y! - ry!, b.gfx).toBeGreaterThan(-D - 8); expect(k!).toBeGreaterThan(0.5); }
      for (const [x, y] of h.lights) { expect(x!, b.gfx).toBeGreaterThan(0); expect(x!, b.gfx).toBeLessThan(W); expect(y!, b.gfx).toBeLessThan(10); } }
  });
  it('the windmill has its sails', () => {
    const s = headOf('home_mill').spin!; expect(s).toBeTruthy();
    const png = readFileSync(`public/town/chars/${s.pic}.png`);
    expect(png.readUInt32BE(16)).toBe(s.n * s.w); expect(png.readUInt32BE(20)).toBe(s.w);
  });
});
