// Dex milestone rewards: per-region completion (25/50/75/100%) and shiny dex tiers. Claimed by hand on
// the dex screen; claimed ids are kept in meta.dexClaims ("kanto:50", "shiny:10").
import type { Meta, RegionId } from './types';
import { addTp } from './tp';
import { REGION_DEX, species } from './dex';
import { REGION_IDS, REGIONS } from './regions';

export const REGION_STEPS = [25, 50, 75, 100] as const;
export const REGION_BP: Record<number, number> = { 25: 200, 50: 400, 75: 800, 100: 1500 };
export const SHINY_STEPS = [1, 10, 30, 100] as const;
export const SHINY_BP: Record<number, number> = { 1: 100, 10: 300, 30: 800, 100: 2000 };

const caughtNums = (meta: Meta) => new Set(meta.caught.map(id => species(id).num));

export function regionProgress(meta: Meta, region: RegionId): { have: number; total: number } {
  const nums = [...new Set(REGION_DEX[region] ?? [])];
  const caught = caughtNums(meta);
  return { have: nums.filter(n => caught.has(n)).length, total: nums.length };
}
export const shinyCount = (meta: Meta) => new Set((meta.shinyDex ?? []).map(id => species(id).num)).size;

export interface DexReward { id: string; label: string; bp: number; reached: boolean; claimed: boolean }

export function dexRewards(meta: Meta): { regions: { region: RegionId; have: number; total: number; steps: DexReward[] }[]; shiny: { have: number; steps: DexReward[] } } {
  const claimed = new Set(meta.dexClaims ?? []);
  const regions = REGION_IDS.map(region => {
    const { have, total } = regionProgress(meta, region);
    const steps = REGION_STEPS.map(p => {
      const id = `${region}:${p}`;
      return { id, label: p === 100 ? `${REGIONS[region].name} 도감 완성 · 패시브 -25%` : p === 50 ? '50% · 패시브 -10%' : `${p}%`, bp: REGION_BP[p], reached: total > 0 && have >= Math.ceil((total * p) / 100), claimed: claimed.has(id) };
    });
    return { region, have, total, steps };
  });
  const have = shinyCount(meta);
  const steps = SHINY_STEPS.map(n => ({ id: `shiny:${n}`, label: `이로치 ${n}종`, bp: SHINY_BP[n], reached: have >= n, claimed: claimed.has(`shiny:${n}`) }));
  return { regions, shiny: { have, steps } };
}

/** Claim one reached reward; returns the TP given (0 if not claimable). */
export function claimDexReward(meta: Meta, id: string): number {
  const all = dexRewards(meta);
  const r = [...all.regions.flatMap(x => x.steps), ...all.shiny.steps].find(x => x.id === id);
  if (!r || !r.reached || r.claimed) return 0;
  meta.dexClaims = [...(meta.dexClaims ?? []), id];
  addTp(meta, r.bp, 'dex');
  return r.bp;
}
