import { describe, it, expect } from 'vitest';
import { dexRewards, claimDexReward } from '../src/game/dexRewards';
import { checkAchievements } from '../src/game/meta';
import { REGION_DEX, ALL_SPECIES, species } from '../src/game/dex';
import type { Meta } from '../src/game/types';

const meta = (caught: string[], shinyDex: string[] = []): Meta => ({ seen: [], caught, starters: [], eggMoves: [], tp: 0, achievements: [], clears: 0, bestStage: 1, dexRewards: 0, shinyDex });

describe('dex rewards', () => {
  it('region milestones are claimable once and the 100% one gives a title', () => {
    const nums = new Set(REGION_DEX.kanto);
    const all = ALL_SPECIES.filter(id => nums.has(species(id).num));
    const m = meta(all);
    const kanto = dexRewards(m).regions.find(r => r.region === 'kanto')!;
    expect(kanto.have).toBe(kanto.total);
    expect(kanto.steps.every(s => s.reached)).toBe(true);
    expect(claimDexReward(m, 'kanto:100')).toBe(1500);
    expect(claimDexReward(m, 'kanto:100')).toBe(0);
    expect(checkAchievements(m)).toContain('dex-kanto');
    expect(claimDexReward(meta([]), 'johto:25')).toBe(0);
  });
  it('shiny tiers', () => {
    const m = meta([], ['pikachu']);
    expect(claimDexReward(m, 'shiny:1')).toBe(100);
    expect(claimDexReward(m, 'shiny:10')).toBe(0);
  });
});
