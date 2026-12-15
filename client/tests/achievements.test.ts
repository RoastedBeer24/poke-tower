import { describe, it, expect } from 'vitest';
import { ACHIEVEMENTS, ACH_CATS, OLD_IDS, TIER_TP, groupOf } from '../src/game/achievements';
import { TITLES, checkAchievements, pendingAchievements, achievementText } from '../src/game/meta';
import { noteStat, statOf, statSum } from '../src/game/stats';
import { startPlay, payOut, BIG_WIN } from '../src/game/games/common';
import { CARD_FRAMES, cardFrame, frameOpen } from '../src/game/cardThemes';
import { mergeSaves } from '../src/game/saveSync';
import type { Meta, SaveSlot } from '../src/game/types';
import { LEVEL_NAME } from '../src/game/forge';

const fresh = (): Meta => ({ seen: [], caught: [], starters: [], eggMoves: [], tp: 0, achievements: [], clears: 0, bestStage: 1, dexRewards: 0 });

describe('achievements', () => {
  it('ids are unique, every one has a title and a category', () => {
    const ids = ACHIEVEMENTS.map(a => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    const cats = new Set(ACH_CATS.map(c => c[0]));
    for (const a of ACHIEVEMENTS) {
      expect(TITLES[a.id], a.id).toBe(a.name);
      expect(a.name.length).toBeGreaterThan(0);
      expect(cats.has(a.cat!), a.id).toBe(true);
    }
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(60);
  });
  it('old ids are still there (players hold them as titles)', () => {
    for (const id of OLD_IDS) expect(TITLES[id], id).toBeTruthy();
    for (const id of ['egg-move', 'rich', 'stock-100', 'stock-1000', 'sym-tower-g', 'luck-1']) expect(TITLES[id]).toBeTruthy();
  });
  it('no text mentions removed content as if it were still there', () => {
    for (const a of ACHIEVEMENTS) {
      if (a.legacy) continue;
      expect(a.desc, a.id).not.toMatch(/키우미집|알을 부화/);
      if (a.cat === 'stocks') expect(a.desc, a.id).not.toMatch(/원/);
    }
  });
  it('tiers are ordered: increasing goals, tiers 1..n, rising TP', () => {
    const groups = new Set(ACHIEVEMENTS.filter(a => a.group).map(a => a.group!));
    expect(groups.size).toBeGreaterThan(15);
    for (const g of groups) {
      const t = groupOf(g);
      expect(t.length, g).toBeGreaterThanOrEqual(2);
      t.forEach((a, i) => expect(a.tier, a.id).toBe(i + 1));
      const goals = t.map(a => a.progress!(fresh())[1]);
      for (let i = 1; i < goals.length; i++) expect(goals[i]!, g).toBeGreaterThan(goals[i - 1]!);
    }
    for (let i = 2; i < TIER_TP.length; i++) expect(TIER_TP[i]!).toBeGreaterThan(TIER_TP[i - 1]!);
  });
  it('a fresh save earns nothing; progress stays within its goal', () => {
    const m = fresh();
    expect(pendingAchievements(m)).toEqual([]);
    for (const a of ACHIEVEMENTS) if (a.progress) { const [c, g] = a.progress(m); expect(c).toBeLessThanOrEqual(g); expect(c).toBeGreaterThanOrEqual(0); }
  });
  it('a busy save: earned ones show full progress, never more than the goal; tiers pay TP once', () => {
    const m = fresh();
    m.clears = 25; m.bestStage = 11; m.ascensionCleared = 20;
    m.pvp = { wins: 60, losses: 3 };
    m.fishDex = { magikarp: { n: 250, best: 90, shiny: true } };
    m.works = { dig: { count: 300 }, mine: { veins: 300 }, forge: { ore: {}, xp: 500, goods: [] } };
    m.corner = { spins: 3000, jackpots: 1, profit: 200000 };
    for (let i = 0; i < 120; i++) noteStat(m, 'clear:picross');
    noteStat(m, 'quiz', 2000);
    noteStat(m, 'forge', 250);
    const got = checkAchievements(m);
    for (const id of ['champion-20', 'pvp-50', 'fish-200', 'fish-shiny', 'dig-200', 'vein-200', 'smith-10', 'picross-50', 'quiz-1000', 'stock-1000', 'jackpot', 'corner-2000']) expect(got, id).toContain(id);
    expect(got).not.toContain('picross-200');
    for (const a of ACHIEVEMENTS) if (a.progress && m.achievements.includes(a.id)) { const [c, g] = a.progress(m); expect(c, a.id).toBe(g); }
    const tp = m.tp;
    expect(tp).toBeGreaterThan(0);
    expect(checkAchievements(m)).toEqual([]);
    expect(m.tp).toBe(tp);
    expect(achievementText(['champion'])).toBe('업적 달성: 「챔피언」 (+200 TP)');
    expect(achievementText(['jackpot'])).toBe('업적 달성: 「잭팟!」');
    expect(achievementText(['jackpot', 'champion', 'half', 'elite'])).toBe('업적 달성: 「잭팟!」 「챔피언」 「탑의 중턱」 외 1개 (+2,200 TP)');
  });
  it('smith ranks named in the texts are the smithy\'s own', () => {
    for (const a of groupOf('smith')) expect(a.desc).toContain(`「${LEVEL_NAME[a.progress!(fresh())[1] - 1]}」`);
  });
  it('climb achievements still read the climb in progress', () => {
    const m = fresh();
    expect(checkAchievements(m, { stage: 5, party: [], options: {} } as never)).toEqual(expect.arrayContaining(['first-badge', 'half']));
  });
});

describe('stats', () => {
  it('counts, sums and merges by adding both devices', () => {
    const m = fresh();
    noteStat(m, 'play:race'); noteStat(m, 'play:race', 2); noteStat(m, 'play:wheel');
    expect(statOf(m, 'play:race')).toBe(3);
    expect(statSum(m, 'play:')).toBe(4);
    expect(statOf(m, 'nope')).toBe(0);
    const slot = (meta: Meta): SaveSlot => ({ slot: 0, character: { name: 'a', avatar: 'x' } as never, meta, updatedAt: 1 });
    const base = structuredClone(m), a = structuredClone(m), b = structuredClone(m);
    noteStat(a, 'quiz', 5); noteStat(b, 'quiz', 7);
    const r = mergeSaves(slot(base), slot(a), slot(b));
    expect(r.slot.meta.stats?.quiz).toBe(12);
  });
  it('Game Corner rounds and big wins are counted', () => {
    const m = fresh();
    m.tp = 100000;
    startPlay(m, 'race', 100);
    payOut(m, 'race', BIG_WIN);
    expect(statOf(m, 'play:race')).toBe(1);
    expect(statOf(m, 'bigwin')).toBe(0); // 4,900 won: the stake coming back doesn't count
    startPlay(m, 'race', 100);
    payOut(m, 'race', BIG_WIN + 100);
    expect(statOf(m, 'bigwin')).toBe(1);
  });
});

describe('card frames', () => {
  it('unique ids, the first ones free, locked ones say what they need', () => {
    expect(new Set(CARD_FRAMES.map(f => f.id)).size).toBe(CARD_FRAMES.length);
    expect(cardFrame('nope').id).toBe('none');
    const m = fresh();
    expect(frameOpen(m, cardFrame('none'))).toBe(true);
    for (const f of CARD_FRAMES) if (f.ok) { expect(f.need, f.id).toBeTruthy(); expect(frameOpen(m, f), f.id).toBe(false); }
    m.achievements = ['champion'];
    expect(frameOpen(m, cardFrame('crown'))).toBe(true);
    for (const f of CARD_FRAMES) if (f.need?.startsWith('업적 「')) expect(f.need, f.id).not.toContain('「' + f.id);
  });
});
