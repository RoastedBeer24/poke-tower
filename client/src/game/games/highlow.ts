// 도감 하이로우: a Pokemon and one of its stats are shown; guess whether the next Pokemon's is higher or lower.
// Each right guess grows the pot; cash out any time, a wrong guess loses it. Equal = a free pass.
import { ORIGINAL_SPECIES as ALL_SPECIES, species } from '../dex';

export const HL_STAKE = 150;
export const HL_MULT = [1, 1.5, 2.2, 3.2, 4.5, 6.5, 9, 13, 18, 25, 40];
export const HL_MAX = HL_MULT.length - 1;
export type Stat = 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe' | 'bst';
export const STAT_KO: Record<Stat, string> = { hp: 'HP', atk: '공격', def: '방어', spa: '특수공격', spd: '특수방어', spe: '스피드', bst: '종족값 합계' };
export const STATS = Object.keys(STAT_KO) as Stat[];

const POOL = () => ALL_SPECIES.filter(id => !species(id).forme);
export function statOf(id: string, st: Stat): number {
  const b = species(id).baseStats;
  return st === 'bst' ? b.hp + b.atk + b.def + b.spa + b.spd + b.spe : b[st];
}
export const randomMon = (r: () => number = Math.random, not?: string) => {
  const pool = POOL();
  for (;;) { const id = pool[Math.floor(r() * pool.length)]!; if (id !== not) return id; }
};
export const randomStat = (r: () => number = Math.random) => STATS[Math.floor(r() * STATS.length)]!;
/** 'right' | 'wrong' | 'tie' for a guess. */
export function judge(a: number, b: number, guess: 'high' | 'low'): 'right' | 'wrong' | 'tie' {
  if (a === b) return 'tie';
  return (b > a) === (guess === 'high') ? 'right' : 'wrong';
}
export const hlPot = (streak: number) => Math.round(HL_STAKE * HL_MULT[Math.min(streak, HL_MAX)]!);
