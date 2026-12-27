// 포모나의 모습 out in the wild (owner's call, 2026-12): every form lives somewhere, can be seen, found and caught.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REGION_FORM_IDS } from '../src/game/battle/custom';
import { canCatch, wildMon } from '../src/game/catch';
import { dexCount, noteOwned } from '../src/game/charm';
import { koSpecies } from '../src/game/dex';
import { hasBoss } from '../src/game/legend/list';
import { whereIs } from '../src/game/monFinder';
import { WILD, wildNow, wildPool, wildTier, wildWeights, type WildPlace } from '../src/game/townLife';

describe('포모나 in the wild', () => {
  it('every form has a place, a picture and a way to be caught', () => {
    for (const id of REGION_FORM_IDS) {
      const defs = WILD.filter(w => w.sp === id); expect(defs.length, id).toBeGreaterThan(0); expect(existsSync(`public/town/follow/${id}.png`), id).toBe(true);
      expect(wildTier(defs[0]!), id).toBe(id === 'lucariopomona' ? 'legend' : 'rare'); expect(canCatch(id), id).toBe(true); expect(hasBoss(id)).toBe(id === 'lucariopomona');
      const m = wildMon(`wild:${id}:${defs[0]!.where[0]}:0:12345`, id, false); expect(m.species, id).toBe(id); expect(m.moves.length, id).toBeGreaterThan(0);
      expect(whereIs(id).wild.map(x => JSON.stringify(x)).join(), koSpecies(id)).toContain(defs[0]!.where[0]);
      const meta = { caught: [] as string[], seen: [] as string[] } as never; noteOwned(meta, m); expect(dexCount(meta)).toBe(0);   // fills no dex number
    }
  });
  it('they come by, but seldom', () => {
    for (const [p, slot, wx, id] of [['asdal/moonwood', 'night', 'clear', 'musharnapomona'], ['asdal/snowfield', 'night', 'snow', 'mightyenapomona'], ['mauville', 'day', 'clear', 'swannapomona'], ['asdal/swamp', 'day', 'clear', 'toxicroakpomona'], ['asdal/icecave', 'day', 'clear', 'auroruspomona']] as [WildPlace, 'night' | 'day', 'clear' | 'snow', string][]) {
      const pool = wildPool(p, slot, wx, 12), w = wildWeights(pool), i = pool.findIndex(x => x.sp === id), all = w.reduce((a, b) => a + b, 0); expect(i, id).toBeGreaterThanOrEqual(0);
      const share = w[i]! / all; if (process.env.SHOW) console.log(id, p, (share * 100).toFixed(2) + '%', pool.length); expect(share, id).toBeGreaterThan(0.0005); expect(share, id).toBeLessThan(0.02);
    }
    expect(wildNow('asdal/swamp', Date.now(), 'clear', Array.from({ length: 300 }, (_, i) => [i % 20, Math.floor(i / 20)]))).toBeTruthy();
  });
});
