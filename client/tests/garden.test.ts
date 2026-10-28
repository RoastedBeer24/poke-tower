import { describe, expect, it } from 'vitest';
import { STAGE_MS, harvest, mutationOf, plant, plotGfx, stageOf, water, yieldOf, MUTATIONS, PLOTS } from '../src/game/garden';
import { BERRIES } from '../src/game/asdalBag';
import { FLAVOR } from '../src/game/contest';
import type { Meta } from '../src/game/types';

describe('공중정원 텃밭', () => {
  it('grows in four stages; water once a stage for more berries', () => {
    const meta = { asdal: { bag: { cheriberry: 1 } } } as unknown as Meta;
    expect(plant(meta, 'gd_1', 'cheri', 0)).toBe(true);
    expect(meta.asdal!.bag!.cheriberry).toBeUndefined();
    const p = meta.asdal!.garden!.gd_1!;
    for (let s = 0; s < 4; s++) { expect(stageOf(p, s * STAGE_MS + 1)).toBe(s); expect(water(p, s * STAGE_MS + 1)).toBe(true); expect(water(p, s * STAGE_MS + 2)).toBe(false); }
    expect(yieldOf(p)).toBe(6);
    expect(plotGfx(p, 4 * STAGE_MS)).toBe('berry_cheri');
  });
  it('a pair side by side can cross; the child is in the bag', () => {
    let crossed = 0;
    for (let t = 0; t < 200; t++) {
      const meta = { asdal: { bag: { cheriberry: 1, chestoberry: 1 } } } as unknown as Meta;
      plant(meta, 'gd_1', 'cheri', t * 1000); plant(meta, 'gd_2', 'chesto', t * 7777);
      if (mutationOf(meta, 'gd_1')) crossed++;
      meta.asdal!.garden!.gd_1!.at = -5 * STAGE_MS;
      const r = harvest(meta, 'gd_1')!;
      if (r.extra) expect(meta.asdal!.bag!.razzberry).toBe(1);
    }
    expect(crossed).toBeGreaterThan(40); expect(crossed).toBeLessThan(110);
  });
  it('every berry in play has a name and flavours, and plots are neighbours', () => {
    for (const [a, b, c] of MUTATIONS) for (const k of [a, b, c]) { expect(BERRIES.some(x => x.kind === k)).toBe(true); expect(FLAVOR[`${k}berry`]).toBeTruthy(); }
    expect(PLOTS.length).toBe(6);
  });
});
