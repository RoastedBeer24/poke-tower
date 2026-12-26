import { eun } from '../battle/josa';
// Team rules shared by every battle facility.
import type { Mon } from '../types';
import { species, isLegendary, koSpecies } from '../dex';
import { isRare } from '../passives';
import { calcStats, maxPP } from '../mon';

export type FacilityLevel = 50 | 100;

/** Restricted legendaries and mythicals may not enter. */
export function banned(id: string): boolean {
  const s = species(id);
  const tags = (s.tags ?? []) as string[];
  return tags.includes('Restricted Legendary') || tags.includes('Mythical') || (isLegendary(id) && !tags.includes('Sub-Legendary') && !tags.includes('Paradox'));
}
/** 600-BST lines, sub-legendaries, Ultra Beasts / Paradox and rare forms: at most one per team. */
export const limited = (id: string) => !banned(id) && isRare(id);

/** Restricted legendaries / mythicals by mode: none (the original facilities), one per team, or any number. */
export type LegendRule = 'none' | 'one' | 'free';
export const LEGEND_KO: Record<LegendRule, string> = { none: '초전설·환상 불가', one: '초전설·환상 1마리까지', free: '초전설·환상 제한 없음' };
/** The facilities: Tower / House / PWT follow the original games (none); 하나의 난관's Black mode allows one. */
export const facilityLegends = (id: string, mode?: 'black' | 'white'): LegendRule => (id === 'adversity' && mode === 'black' ? 'one' : 'none');
/** Whether a Pokemon may be picked at all under a rule. */
export const legendOk = (id: string, rule: LegendRule) => rule !== 'none' || !banned(id);
/** A rule's problem with a team, or null. */
export function legendProblem(mons: Mon[], rule: LegendRule): string | null {
  const bad = mons.filter(m => banned(m.species));
  if (rule === 'none' && bad.length) return `${eun(koSpecies(bad[0].species))} 데려갈 수 없어요 (초전설·환상).`;
  if (rule === 'one' && bad.length > 1) return '초전설·환상은 한 마리만 데려갈 수 있어요.';
  return null;
}

/** Why a team can't enter, or null when it can. */
export function teamProblem(mons: Mon[], size: number, legends: LegendRule = 'none'): string | null {
  if (mons.length !== size) return `포켓몬을 ${size}마리 골라 주세요.`;
  const lp = legendProblem(mons, legends);
  if (lp) return lp;
  if (mons.filter(m => limited(m.species)).length > 1) return '600족·준전설·희귀 포켓몬은 합쳐서 한 마리만 데려갈 수 있어요.';
  const base = mons.map(m => species(m.species).baseSpecies);
  if (new Set(base).size !== base.length) return '같은 포켓몬은 한 마리만 데려갈 수 있어요.';
  const items = mons.map(m => m.item).filter(Boolean);
  if (new Set(items).size !== items.length) return '같은 도구는 한 마리에게만 지닐 수 있어요.';
  return null;
}

/** A copy of the Pokemon at the facility level, fully healed. The original is never changed. */
export function atLevel(m: Mon, level: FacilityLevel): Mon {
  const c: Mon = structuredClone(m);
  c.level = level;
  c.hp = calcStats(c).hp;
  c.status = undefined;
  c.moves = c.moves.map(x => ({ id: x.id, pp: maxPP(x.id) }));
  return c;
}
export function healAll(team: Mon[]) {
  for (const m of team) {
    m.hp = calcStats(m).hp;
    m.status = undefined;
    m.moves = m.moves.map(x => ({ id: x.id, pp: maxPP(x.id) }));
  }
}
