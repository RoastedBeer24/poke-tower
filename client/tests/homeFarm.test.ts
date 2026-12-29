// The new farm's ground and buildings (docs/home-remake.md): tools/pixtown/places/homefarm.mjs writes the plan and the map, tools/pixtown/prefabs/homefarm.mjs the buildings the player puts in its yard.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import { inflateSync } from 'zlib';
import plan from '../src/data/farmplan.json';
import lots from '../src/data/farmlots.json';
import marks from '../src/data/prefabs.json';

const map = JSON.parse(readFileSync('public/region/asdal/home_farm.json', 'utf8')) as { walk: string[] };
const head = (f: string) => { const b = inflateSync(readFileSync(f)); return JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString()) as { n: number; lot?: [number, number]; shade?: number[][]; lights: number[][]; groups?: { n: number }[]; models?: unknown[]; spin?: { pic: string; n: number; w: number } }; };
const walk = (x: number, y: number) => map.walk[y]?.[x] === '1', work = (x: number, y: number) => plan.work[y]?.[x] === '1', LOTS = Object.entries(lots) as [string, { w: number; h: number; door: number | null }][];

describe('the new farm: its ground', () => {
  it('has eight zones of 6 x 4 that only workers enter', () => {
    expect(plan.zones).toHaveLength(8);
    for (const z of plan.zones) { expect([z.w, z.h]).toEqual([6, 4]); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { expect(work(z.x + i, z.y + j)).toBe(true); expect(walk(z.x + i, z.y + j)).toBe(false); } expect(walk(z.gate[0]!, z.gate[1]!)).toBe(false); expect(work(z.gate[0]!, z.gate[1]!)).toBe(true); }
  });
  it('lets a worker reach every zone, tree and rock from the yard', () => {
    const seen = new Set<string>(), q: [number, number][] = [plan.spawn as [number, number]]; seen.add(q[0]!.join());
    while (q.length) { const [x, y] = q.pop()!; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as [number, number][]) if (!seen.has(a + ',' + b) && (walk(a, b) || work(a, b))) { seen.add(a + ',' + b); q.push([a, b]); } }
    for (const z of plan.zones) expect(seen.has(z.x + ',' + z.y)).toBe(true);
    expect(plan.gather.trees).toHaveLength(6); expect(plan.gather.rocks).toHaveLength(4);
    for (const [x, y] of [...plan.gather.trees, ...plan.gather.rocks] as [number, number][]) expect([[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].some(p => seen.has(p.join())), x + ',' + y).toBe(true);
    expect(seen.has(plan.rest.bowl.join())).toBe(true);
  });
  it('keeps the first places of both stores inside the yard', () => {
    for (const [k, [x, y]] of [['hf_farm', plan.lots.farm], ['hf_ship', plan.lots.ship]] as [keyof typeof lots, [number, number]][]) for (let j = 0; j <= lots[k].h; j++) for (let i = 0; i < lots[k].w; i++) expect(plan.yard[y + j]?.[x + i], `${k} ${i},${j}`).toBe('1');
  });
});

describe('the new farm: its buildings', () => {
  it('has a drawing of each for both looks, made for its lot, and one under snow', () => {
    for (const [id, l] of LOTS) for (const k of [id, id + '_winter']) {
      expect((marks as Record<string, string>)[k], k).toMatch(/^[0-9a-f]{8}$/);
      const p = head(`public/scenes/prefab_${k}.bin`), hd = head(`public/scenes/hd/prefab_${k}_2.bin`);
      expect(p.lot, k).toEqual([l.w, l.h]); if (l.door !== null) expect(l.door).toBeLessThan(l.w);
      expect(hd.models, k).toEqual([]);   // a prefab's models lie in its own quads: the engine stands it whole
      expect(hd.groups!.reduce((a, g) => a + g.n, 0), k).toBe(hd.n);
      expect(p.lights.length, k).toBeLessThanOrEqual(1);   // 20 lamps a frame for the whole view
    }
  });
  it('the mill has its sails', () => {
    const s = head('public/scenes/prefab_hf_mill.bin').spin!, f = `public/town/chars/${s.pic}.png`; expect(existsSync(f)).toBe(true);
    const png = readFileSync(f); expect(png.readUInt32BE(16)).toBe(s.n * s.w); expect(png.readUInt32BE(20)).toBe(s.w);
  });
});
