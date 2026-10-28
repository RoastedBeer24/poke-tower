import { describe, expect, it } from 'vitest';
import { atRanch, toggle, visit, RANCH_MAX } from '../src/game/ranch';
import type { Meta } from '../src/game/types';

const mons = (n: number) => Array.from({ length: n }, (_, i) => ({ uid: `u${i}`, species: 'eevee', friendship: 70 }));
describe('포켓몬 목장', () => {
  it('only box Pokemon outside the party, up to the limit', () => {
    const meta = { storage: { mons: mons(20) }, asdal: {} } as unknown as Meta;
    expect(toggle(meta, 'u0')).toBe(false);
    for (let i = 6; i < 6 + RANCH_MAX; i++) expect(toggle(meta, `u${i}`)).toBe(true);
    expect(toggle(meta, 'u19')).toBe(false);
    expect(atRanch(meta).length).toBe(RANCH_MAX);
    expect(toggle(meta, 'u6')).toBe(true);
    expect(atRanch(meta).length).toBe(RANCH_MAX - 1);
  });
  it('friendship grows with time there, a gift at most once a day', () => {
    const meta = { storage: { mons: mons(8) }, asdal: {} } as unknown as Meta;
    toggle(meta, 'u7', 0);
    const r = visit(meta, 'u7', 10 * 3600_000);
    expect(r.gained).toBe(20);
    expect(visit(meta, 'u7', 10 * 3600_000 + 1000).gift).toBeNull();
    expect(visit(meta, 'u7', 100 * 3600_000).gained).toBe(48);
  });
});
