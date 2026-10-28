import { describe, expect, it } from 'vitest';
import { GOODS, TOWNS, buyPrice, caravanTown, robbed, sellPrice } from '../src/game/caravan';
import type { Meta } from '../src/game/types';

describe('사막 대상단', () => {
  it('goes round the towns one a day', () => {
    const seen = new Set<string>();
    for (let d = 0; d < TOWNS.length; d++) seen.add(caravanTown(new Date(2026, 10, 1 + d, 12)).key);
    expect(seen.size).toBe(TOWNS.length);
  });
  it('a carried good always sells for more where it is wanted than it cost where it is made', () => {
    for (let d = 0; d < 30; d++) {
      const now = new Date(2026, 10, 1 + d, 12), t = caravanTown(now);
      for (const id of t.makes) for (const u of TOWNS.filter(x => x.wants.includes(id))) expect(sellPrice(u.key, id, now)).toBeGreaterThan(buyPrice(id, now) * 1.5);
      for (const g of GOODS) expect(sellPrice(t.key, g.id, now)).toBeLessThan(buyPrice(g.id, now));
    }
  });
  it('every good is made somewhere and wanted somewhere', () => {
    for (const g of GOODS) { expect(TOWNS.some(t => t.makes.includes(g.id))).toBe(true); expect(TOWNS.some(t => t.wants.includes(g.id))).toBe(true); }
  });
  it('a bandit takes half the load', () => {
    const meta = { asdal: { cargo: { silk: 3, dates: 1 } } } as unknown as Meta;
    expect(robbed(meta)).toBe(3);
    expect(meta.asdal!.cargo).toEqual({ silk: 1 });
  });
});
