import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fxFoot, fxOn, fxPlaceOf } from '../src/ui/fxPlace';

const PUB = join(__dirname, '../public'), SRC = join(__dirname, '../src');
interface Layer { img?: string; light?: string; w: number; h: number; n: number; cols: number; rows: number; pivot: [number, number]; under?: boolean }
type Index = Record<string, { layers: Layer[] }>;
const read = (dir: string): Index => JSON.parse(readFileSync(join(PUB, dir, 'index.json'), 'utf8'));
const SETS = ['minifx/fx', 'forge/fx', 'movefx'];

describe('effect sheets (pixelfx)', () => {
  it('every layer has its pictures and its pivot inside them', () => {
    for (const dir of SETS) for (const [id, e] of Object.entries(read(dir))) for (const l of e.layers) {
      for (const f of [l.img, l.light]) if (f) expect(existsSync(join(PUB, dir, f)), `${dir}/${f}`).toBe(true);
      expect(l.img ?? l.light, id).toBeTruthy(); expect(l.cols * l.rows, id).toBeGreaterThanOrEqual(l.n);
      expect(l.pivot[1], `${dir} ${id}`).toBeLessThanOrEqual(l.h + 40);
    }
  });
  it('no picture is left behind without an effect', () => {
    for (const dir of SETS) {
      const used = new Set(Object.values(read(dir)).flatMap(e => e.layers.flatMap(l => [l.img, l.light])));
      expect(readdirSync(join(PUB, dir)).filter(f => f.endsWith('.png') && !used.has(f)), dir).toEqual([]);
    }
  });
  it('every MiniFx id is built', () => {
    const src = readFileSync(join(SRC, 'ui/miniFx.ts'), 'utf8').match(/export type MiniFx = ([^;]+);/)![1]!;
    const ids = [...src.matchAll(/'([a-z_0-9]+)'/g)].map(m => m[1]!), built = read('minifx/fx');
    expect(ids.length).toBeGreaterThan(40); expect(ids.filter(i => !built[i])).toEqual([]); expect(Object.keys(built).filter(i => !ids.includes(i))).toEqual([]);
  });
});

describe('where town effects are drawn', () => {
  it('ripples lie under whoever stands in the water', () => {
    expect(fxPlaceOf('spa_ripple')).toBe('ground'); expect(fxPlaceOf('sea_dive', 1)).toBe('ground'); expect(fxPlaceOf('sea_dive', 0)).toBe('stand');
    expect(fxPlaceOf('farm_soil')).toBe('stand'); expect(fxPlaceOf('shiny')).toBe('over');
  });
  it('a burst sits on the body, a splash at the feet', () => {
    expect(fxFoot('stand', 35, 72)).toBeLessThan(fxFoot('stand', 62, 74));
    expect(fxOn({ h: 72, pivot: [0, 35] }, 100, 40)).toBe(80); expect(fxOn({ h: 74, pivot: [0, 62] }, 100, 40)).toBe(99);
  });
  it("the hot spring's own steam is drawn by the town, over nobody's sheet", () => {
    const m = JSON.parse(readFileSync(join(PUB, 'region/asdal/volcano.json'), 'utf8'));
    expect(m.steam.length).toBeGreaterThan(0); expect(existsSync(join(PUB, 'town/fx_steam.png'))).toBe(true);
    expect(read('minifx/fx')['spa_steam']).toBeUndefined();
  });
  it('battle effects lying on the ground go behind the Pokemon', () => {
    const m = read('movefx'); expect(Object.values(m).flatMap(e => e.layers).filter(l => l.under).length).toBeGreaterThan(2);
  });
});
