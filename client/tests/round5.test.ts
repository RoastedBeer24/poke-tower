// 목장 생산물 · 도구 각인 · 수족관 연못 · 깊은 균열 · 보스 도전 기록 · 알림 설정 (the 2026-12 round).
import { describe, it, expect } from 'vitest';
import type { Meta } from '../src/game/types';
import { ENGRAVES, engrave, engraveBlock, forgeOf } from '../src/game/forge';
import { pondCandidates, togglePond, pondFish, POND_MAX } from '../src/game/home';
import { veinSkills } from '../src/game/mine';
import { digSkills } from '../src/game/dig';
import { riftOfHour, riftAt, nextRift, riftVeinOpen, RIFT_HOUR, RIFT_MS, isRare } from '../src/game/mine';
import { noteCatch, type FishEntry } from '../src/game/games/fishing';
import { bossPost, feedText, bossRec } from '../src/game/feed';
import { townNews, newsOn } from '../src/game/news';
import { checkFeedPost } from '../../server/src/feed';

const meta = (more: Partial<Meta> = {}): Meta => ({ tp: 100000, works: { forge: { ore: {}, xp: 0, goods: [], home: 1 }, flags: [] }, ...more } as unknown as Meta);

describe('도구 각인', () => {
  it('needs the private smithy, the tool, TP and bars, and replaces the old one', () => {
    const m = meta();
    expect(engraveBlock(m, 'p_tough')).toContain('곡괭이');
    (m.works!.flags as string[]).push('tool:pickaxe');
    expect(engraveBlock(m, 'p_tough')).toBe('주괴가 모자라요.');
    forgeOf(m).ore = { bar_iron: 4, bar_silver: 2, bar_gold: 1 };
    expect(engrave(m, 'p_tough')).toBe(true);
    expect(veinSkills(m).tough).toBe(1);
    expect(engrave(m, 'p_luck')).toBe(true);
    expect(forgeOf(m).engrave?.pickaxe).toBe('p_luck');
    expect(veinSkills(m).tough).toBe(0);
    expect(veinSkills(m).gold).toBe(1);
    expect(digSkills(m).relic).toBe(1);
    expect(m.tp).toBe(100000 - ENGRAVES.p_tough.tp - ENGRAVES.p_luck.tp);
  });
});

describe('수족관 연못', () => {
  it('only caught, non-boss kinds, up to POND_MAX', () => {
    const m = meta({ fishDex: { magikarp: { n: 1, best: 50, shiny: true }, goldeen: { n: 2, best: 30 }, boss_gyarados: { n: 1, best: 600 } } } as Partial<Meta>);
    expect(pondCandidates(m)).toContain('magikarp');
    expect(pondCandidates(m)).not.toContain('boss_gyarados');
    expect(togglePond(m, 'poliwag')).not.toBe('');
    expect(togglePond(m, 'magikarp')).toBe('');
    expect(pondFish(m)).toEqual([{ species: 'magikarp', shiny: true }]);
    expect(togglePond(m, 'magikarp')).toBe('');
    expect(pondFish(m)).toEqual([]);
    expect(POND_MAX).toBe(6);
  });
});

describe('깊은 균열', () => {
  it('opens some hours for 15 minutes, the same for everyone', () => {
    let open = 0;
    for (let w = 0; w < 1000; w++) {
      const r = riftOfHour(w);
      if (!r) continue;
      open++;
      expect(r.end - r.start).toBe(RIFT_MS);
      expect(r.start).toBeGreaterThanOrEqual(w * RIFT_HOUR);
      expect(r.end).toBeLessThanOrEqual((w + 1) * RIFT_HOUR);
      expect(riftAt(r.start + 1000)?.w).toBe(w);
      expect(riftAt(r.end)).toBeNull();
    }
    expect(open).toBeGreaterThan(300);
    expect(open).toBeLessThan(600);
    expect(isRare('ore_x0')).toBe(true);
  });
  it('a rift vein is open once per rift', () => {
    const r = nextRift(Date.now())!, m = meta();
    const t = r.start + 60_000;
    expect(riftVeinOpen(m, 'ore_x0', t)).toBe(true);
    (m.works as { mine?: { taken: Record<string, number> } }).mine = { taken: { ore_x0: t } };
    expect(riftVeinOpen(m, 'ore_x0', t + 1000)).toBe(false);
    expect(riftVeinOpen(m, 'ore_x1', t + 1000)).toBe(true);
    expect(riftVeinOpen(m, 'ore_x1', r.end + 1)).toBe(false);
  });
});

describe('보스 도전 기록', () => {
  it('keeps the fastest landing and shares records in the feed', () => {
    const dex: Record<string, FishEntry> = {};
    noteCatch(dex, 'boss_gyarados', 600, true, 40.2);
    noteCatch(dex, 'boss_gyarados', 580, true, 35.5);
    noteCatch(dex, 'boss_gyarados', 590, true, 50);
    expect(dex.boss_gyarados).toMatchObject({ n: 3, best: 600, fast: 35.5 });
    const p = bossPost('boss_gyarados', 600, 35.5);
    expect('error' in checkFeedPost(p.kind, p.data)).toBe(false);
    const e = { ...p, user: '친구', at: 0 };
    expect(bossRec(e)).toEqual({ id: 'boss_gyarados', cm: 600, secs: 35.5 });
    expect(feedText(e)).toContain('35.5초');
    expect(feedText({ ...e, data: { b: 'nothing', cm: 1, s: 1 } })).toBeNull();
  });
});

describe('알림 설정', () => {
  it('each kind can be switched off', () => {
    const m = meta();
    forgeOf(m).smelt = [{ id: 'a1', metal: 'iron', n: 3, at: 0, end: 1000 }];
    expect(newsOn(undefined, 'smelt')).toBe(true);
    expect(newsOn(undefined, 'rift')).toBe(false);
    townNews(m, { smelt: false, storm: false, pet: false, ripe: false, machine: false }, 5000);
    expect((m.inbox ?? []).some(i => i.id === 'note:smelt:a1')).toBe(false);
    expect(townNews(m, { storm: false }, 5000)).toBe(true);
    expect((m.inbox ?? []).some(i => i.id === 'note:smelt:a1')).toBe(true);
    expect(townNews(m, { storm: false }, 5000)).toBe(false);
  });
});
