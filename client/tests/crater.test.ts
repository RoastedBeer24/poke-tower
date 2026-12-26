import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { WILD, WILD_PLACES, PARADOX_SHARE, DOWSE_MAPS, dowseLoot, lootText, openTiles, wildNow, wildPool, wildTier, wildWeights, type DaySlot, type MapJson, type WildPlace } from '../src/game/townLife';
import { WORLD } from '../src/game/worldMap';
import { isParadox, ORIGINAL_SPECIES, species } from '../src/game/dex';
import { catchClass } from '../src/game/catch';
import CRATER from '../src/data/crater.json';

const FLOORS = ['asdal/crater_top', 'asdal/crater_mid', 'asdal/crater_low'] as const;
const load = (k: string) => { const m = JSON.parse(readFileSync(`public/region/${k}.json`, 'utf8')); return { ...m, w: m.walk[0].length, h: m.walk.length } as Omit<MapJson, 'warps'> & { warps: { x: number; y: number; to: string; id: number; dir: string }[]; pad: number }; };
const SLOTS: DaySlot[] = ['late', 'dawn', 'morning', 'day', 'evening', 'night'];

describe('대공동', () => {
  it('goes down from the ruins floor by floor, every way back too', () => {
    const chain = ['asdal/ruins', ...FLOORS];
    for (let i = 0; i + 1 < chain.length; i++) {
      const a = load(chain[i]!), b = load(chain[i + 1]!);
      const down = a.warps.find(w => w.to === chain[i + 1])!, up = b.warps.find(w => w.to === chain[i])!;
      expect(b.warps[down.id]).toBe(up);
      expect(a.warps[up.id]).toBe(down);
      for (const [m, w] of [[a, down], [b, up]] as const) {   // you step off a warp onto open ground
        const d = ({ up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as Record<string, number[]>)[w.dir]!;
        expect(m.walk[w.y + d[1]!]![w.x + d[0]!]).toBe('1');
      }
      expect(WORLD.find(n => n.key === chain[i])!.links).toContain(chain[i + 1]);
      expect(WORLD.find(n => n.key === chain[i + 1])!.links).toContain(chain[i]);
    }
    expect(new Set(WORLD.map(n => `${n.col},${n.row}`)).size).toBe(WORLD.length);
    const low = load('asdal/crater_low');
    for (const [x, y] of CRATER.crystals) expect(low.walk[y! + low.pad]![x! + low.pad]).toBe('0');
    expect(CRATER.crystals.length).toBeGreaterThan(60);
    for (const [x, y] of CRATER.glints) expect(CRATER.crystals.some(c => Math.abs(c[0]! - x!) <= 1 && c[1]! - y! >= 0 && c[1]! - y! <= 2), `${x},${y}`).toBe(true);
  });
  it('is the only home of Paradox Pokemon, 코라이돈 · 미라이돈 · 테라파고스', () => {
    const only = [...ORIGINAL_SPECIES.filter(isParadox), 'koraidon', 'miraidon', 'terapagos'];
    for (const sp of only) {
      const where = WILD.filter(w => w.sp === sp).flatMap(w => w.where);
      expect(where.length, sp).toBeGreaterThan(0);
      for (const p of where) expect(FLOORS as readonly WildPlace[], sp).toContain(p);
    }
    for (const sp of ['koraidon', 'miraidon', 'terapagos']) expect(catchClass(sp, 'asdal/crater_low')).toBe('legend');
  });
  it('shows ancient ones by day and future ones by night, 0.5 / 1.5 / 3% of the visitors', () => {
    for (const p of FLOORS) for (const slot of SLOTS) {
      const pool = wildPool(p, slot, 'clear', 7), ws = wildWeights(pool), tot = ws.reduce((a, b) => a + b, 0);
      expect(tot).toBeCloseTo(1, 5);
      const para = pool.map((w, i) => [w, ws[i]!] as const).filter(([w]) => isParadox(w.sp));
      expect(para.reduce((a, [, x]) => a + x, 0) / tot).toBeCloseTo(PARADOX_SHARE[p], 5);
      const night = ['evening', 'night', 'late'].includes(slot);
      for (const [w] of para) expect(w.sp.startsWith('iron'), `${w.sp} ${slot}`).toBe(night);
      expect(pool.filter(w => wildTier(w) === 'common').length).toBeGreaterThanOrEqual(8);
      if (p === 'asdal/crater_low') expect(pool.filter(w => w.legend).map(w => w.sp).sort()).toEqual(night ? ['miraidon', 'terapagos'] : ['koraidon', 'terapagos']);
    }
  });
  it('has visitors, hidden finds and pictures for everyone', () => {
    const follow = JSON.parse(readFileSync('public/town/follow/index.json', 'utf8')) as Record<string, unknown>;
    for (const p of FLOORS) {
      expect(WILD_PLACES).toContain(p); expect(DOWSE_MAPS).toContain(p);
      const tiles = openTiles(load(p));
      expect(tiles.length).toBeGreaterThan(200);
      expect(wildNow(p, 1_800_000_000_000, ['clear'], tiles, 1, 0, null, 5).length).toBeGreaterThan(0);
      for (let i = 0; i < 60; i++) expect(lootText(dowseLoot(`${i}:${p}:0`))).not.toMatch(/undefined|null/);
      for (const w of WILD.filter(x => x.where.includes(p))) { expect(species(w.sp).exists, w.sp).toBe(true); expect(follow[w.sp], w.sp).toBeTruthy(); }
    }
  });
});
