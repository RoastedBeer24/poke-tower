// 포켓리프레: friendship only, a daily cap, nature tastes, hearts in the diary, the two ribbons.
import { describe, it, expect } from 'vitest';
import type { Meta } from '../src/game/types';
import { createMon } from '../src/game/mon';
import { homeOf, giveItem, haveGood } from '../src/game/home';
import { refresh, heartsOf, leftToday, REFRESH_DAY, tasteOf } from '../src/game/refresh';

const fresh = (): Meta => ({ tp: 0, works: { forge: { ore: {}, xp: 0, goods: [] }, flags: [] } } as unknown as Meta);

describe('포켓리프레', () => {
  it('petting raises friendship up to the daily cap', () => {
    const meta = fresh(), m = createMon('pikachu', { level: 50 });
    m.friendship = 70;
    for (let i = 0; i < 100; i++) refresh(meta, m, 'pet', undefined, 100);
    expect(m.friendship).toBe(70 + REFRESH_DAY);
    expect(leftToday(m, 100)).toBe(0);
    expect(leftToday(m, 101)).toBe(REFRESH_DAY);
    refresh(meta, m, 'pet', undefined, 101);
    expect(m.friendship).toBe(71 + REFRESH_DAY);
  });
  it('treats use the good and follow the nature', () => {
    const meta = fresh(), m = createMon('pikachu', { level: 50 });
    m.nature = 'adamant'; m.friendship = 70;   // likes spicy, dislikes dry
    expect(tasteOf(m, 'spicy')).toBe('liked');
    expect(tasteOf(m, 'dry')).toBe('disliked');
    expect(refresh(meta, m, 'treat', 'cheriberry', 5)).toBeNull();
    giveItem(homeOf(meta), 'good:cheriberry', 1); giveItem(homeOf(meta), 'good:chestoberry', 1);
    const a = refresh(meta, m, 'treat', 'cheriberry', 5)!, b = refresh(meta, m, 'treat', 'chestoberry', 5)!;
    expect(a.gain).toBeGreaterThan(b.gain);
    expect(haveGood(homeOf(meta), 'cheriberry')).toBe(0);
  });
  it('hearts are noted and ribbons given', () => {
    const meta = fresh(), m = createMon('eevee', { level: 50 });
    m.friendship = 198;
    refresh(meta, m, 'ball', undefined, 7);
    expect(heartsOf(m.friendship)).toBe(4);
    expect(m.ribbons).toContain('발자국리본');
    expect(m.diary?.some(e => e.k === 'refresh' && e.v === '4')).toBe(true);
    m.friendship = 254;
    refresh(meta, m, 'pet', undefined, 8);
    expect(m.friendship).toBe(255);
    expect(m.ribbons).toContain('절친리본');
  });
});
