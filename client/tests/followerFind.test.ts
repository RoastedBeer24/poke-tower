// 동행 포켓몬 줍기: the find matches the ability, waits its time, survives a reload (seeded) and pays once.
import { describe, it, expect } from 'vitest';
import type { Meta } from '../src/game/types';
import { findKindOf, findMinutes, findReady, rollFind, takeFind, findText } from '../src/game/followerFind';
import { ballCount } from '../src/game/catch';
import { homeOf, haveGood } from '../src/game/home';

const fresh = (): Meta => ({ tp: 0, works: { forge: { ore: {}, xp: 0, goods: [] }, flags: [] } } as unknown as Meta);

describe('동행 포켓몬 줍기', () => {
  it('abilities pick their kind', () => {
    expect(findKindOf('pickup')).toBe('pickup');
    expect(findKindOf('ballfetch')).toBe('balls');
    expect(findKindOf('honeygather')).toBe('honey');
    expect(findKindOf('harvest')).toBe('berry');
    expect(findKindOf('overgrow')).toBe('any');
    expect(findMinutes('compoundeyes')).toBeLessThan(findMinutes('overgrow'));
  });
  it('Ball Fetch brings balls, Honey Gather honey', () => {
    for (let i = 0; i < 50; i++) {
      expect(rollFind('ballfetch', i).kind).toBe('ball');
      const h = rollFind('honeygather', i);
      expect(h.kind === 'good' && h.key === 'honey').toBe(true);
      expect(findText(rollFind('pickup', i)).length).toBeGreaterThan(0);
    }
  });
  it('waits its time, pays once, same roll for the same moment', () => {
    const m = fresh(), t0 = 1_800_000_000_000;
    expect(findReady(m, 'ballfetch', t0)).toBe(true);
    const f = takeFind(m, 'ballfetch', t0)!;
    expect(f.kind).toBe('ball');
    expect(ballCount(m, (f as { key: 'poke' }).key)).toBeGreaterThan(0);
    expect(takeFind(m, 'ballfetch', t0 + 60_000)).toBeNull();
    const later = t0 + findMinutes('ballfetch') * 60_000;
    const a = structuredClone(m), b = structuredClone(m);
    expect(takeFind(a, 'ballfetch', later)).toEqual(takeFind(b, 'ballfetch', later + 5_000));
    const m2 = fresh();
    takeFind(m2, 'honeygather', t0);
    expect(haveGood(homeOf(m2), 'honey')).toBeGreaterThan(0);
  });
});
