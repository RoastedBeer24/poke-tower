import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { newWall, strike, done, treasures, finished, collect, sellTreasures, crackCols, FINDS, DIG_W, DIG_H, WALL, type ObjMeta } from '../src/game/dig';
import type { Meta } from '../src/game/types';

const sheet = JSON.parse(readFileSync(new URL('../public/dig/dig.json', import.meta.url), 'utf8')) as { objects: Record<string, ObjMeta> };
const seeded = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);

describe('지하대동굴 digging (Platinum rules)', () => {
  it('every find has its pictures', () => {
    for (const f of FINDS) for (const img of f.imgs) expect(sheet.objects[img], img).toBeTruthy();
  });

  it('walls fit the grid, nothing overlaps, 2-4 treasures (3 and no rocks on the first dig)', () => {
    for (let s = 1; s < 300; s++) {
      const w = newWall(sheet.objects, seeded(s), s === 1);
      const n = treasures(w).length;
      if (s === 1) { expect(n).toBe(3); expect(w.objs.some(o => o.rock)).toBe(false); } else { expect(n).toBeGreaterThanOrEqual(2); expect(n).toBeLessThanOrEqual(4); }
      expect(w.objs.length).toBeLessThanOrEqual(8);
      const taken = new Set<string>();
      for (const o of w.objs) {
        expect(o.x + o.w).toBeLessThanOrEqual(DIG_W); expect(o.y + o.h).toBeLessThanOrEqual(DIG_H);
        o.shape.forEach((row, yy) => [...row].forEach((c, xx) => { if (c === '1') { const k = `${o.x + xx},${o.y + yy}`; expect(taken.has(k)).toBe(false); taken.add(k); } }));
      }
      for (const row of w.dirt) for (const l of row) expect([2, 4, 6]).toContain(l);
    }
  });

  it('the hammer cracks the wall twice as fast; the crack meter fills as it weakens', () => {
    const a = newWall(sheet.objects, seeded(7)), b = newWall(sheet.objects, seeded(7));
    strike(a, 6, 5, 'hammer'); strike(b, 6, 5, 'pick');
    expect(WALL - a.wall).toBe(8); expect(WALL - b.wall).toBe(4);
    expect(crackCols(WALL)).toBe(0); expect(crackCols(0)).toBe(25);
  });

  it('melting spheres gives ores; the trader takes spheres', async () => {
    const { melt, paySpheres } = await import('../src/game/dig');
    const meta = { asdal: { dig: { spheres: { red: 3, green: 2 } } } } as unknown as Meta;
    expect(melt(meta, 'red', 2)).toBe(2);
    expect(meta.asdal!.forge!.ore.copper).toBe(2);
    expect(melt(meta, 'green', 5)).toBe(4);
    expect(paySpheres(meta, { red: 2 })).toBe(false);
    expect(paySpheres(meta, { red: 1 })).toBe(true);
  });
  it('digging everything out banks ores in the smithy, fossils for the museum, treasures for sale', () => {
    let got = 0;
    for (let s = 1; s < 200; s++) {
      const w = newWall(sheet.objects, seeded(s));
      // Pick at every treasure cell until it is bare (rocks left alone).
      for (const o of treasures(w)) o.shape.forEach((row, yy) => [...row].forEach((c, xx) => { while (c === '1' && w.dirt[o.y + yy][o.x + xx] > 0 && w.wall > 0) strike(w, o.x + xx, o.y + yy, 'pick'); }));
      expect(finished(w)).toBe(true);
      const meta = { asdal: {} } as Meta;
      const lines = collect(meta, done(w).map(o => o.id));
      expect(lines.length).toBe(done(w).length);
      got += done(w).length;
      const ores = Object.values(meta.asdal!.forge?.ore ?? {}).reduce((x, y) => x + (y ?? 0), 0);
      const kept = Object.values(meta.asdal!.dig?.fossils ?? {}).length + Object.values(meta.asdal!.dig?.treasure ?? {}).length + Object.values(meta.asdal!.dig?.spheres ?? {}).reduce((x, y) => x + (y ?? 0), 0);
      expect(ores + kept).toBeGreaterThan(0);
      const before = meta.asdal!.money ?? 0;
      const paid = sellTreasures(meta);
      expect(meta.asdal!.money).toBe(before + paid);
    }
    expect(got).toBeGreaterThan(300);   // careful picking gets most treasures out
  });
});
