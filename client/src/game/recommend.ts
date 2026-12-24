// 추천 파티 (box screen 「추천 파티」): parties of 3 or 6 built from the box alone, no network. Three styles: the strongest
// (base stats, how far it is trained, its moves), the best type balance (few shared weaknesses, wide attacking cover)
// and the ones used most. Every party keeps the facilities' / PvP's rules (teamProblem with one restricted legendary).
import type { Mon } from './types';
import { Dex, species, moveType, TYPES } from './dex';
import { teamProblem } from './facility/rules';
import { spUsed } from './storage';

export type RecStyle = 'power' | 'balance' | 'used';
export interface RecParty { style: RecStyle; name: string; why: string; uids: string[]; score: number }
export const REC_STYLES: [RecStyle, string, string][] = [
  ['power', '최강 전력', '종족값 · 육성 정도 · 기술 위력이 가장 높은 조합'],
  ['balance', '상성 보완', '약점이 겹치지 않고 여러 타입을 공격할 수 있는 조합'],
  ['used', '자주 함께한', '배틀에 가장 많이 나간 포켓몬 중심 (승률 반영)'],
];

const bst = (m: Mon) => Object.values(species(m.species).baseStats).reduce((a, b) => a + b, 0);
const damaging = (m: Mon) => m.moves.map(x => Dex.moves.get(x.id)).filter(mv => mv.exists && mv.category !== 'Status');
/** One Pokemon's strength by itself: base stats, stat points spread, an item, its best attack and level. */
export function monPower(m: Mon): number {
  const best = Math.max(0, ...damaging(m).map(mv => (mv.basePower || 60) * (species(m.species).types.includes(moveType(mv.id)) ? 1.5 : 1)));
  return bst(m) + spUsed(m) * 1.5 + (m.item ? 25 : 0) + Math.min(best, 180) * 0.4 + (m.level - 50) * 0.5 + (m.moves.length < 4 ? -30 : 0);
}
const attackTypes = (m: Mon) => new Set(damaging(m).map(mv => moveType(mv.id)));
const weakTo = (m: Mon) => TYPES.filter(t => Dex.getImmunity(t, species(m.species).types) && Dex.getEffectiveness(t, species(m.species).types) > 0);
const resists = (m: Mon, t: string) => !Dex.getImmunity(t, species(m.species).types) || Dex.getEffectiveness(t, species(m.species).types) < 0;

/** How well a party fits together: types hit super effectively, and weaknesses nobody covers. */
export function balanceScore(team: Mon[]): number {
  const cover = new Set<string>();
  for (const m of team) for (const at of attackTypes(m)) for (const def of TYPES) if (Dex.getEffectiveness(at, [def]) > 0) cover.add(def);
  let shared = 0, holes = 0;
  for (const t of TYPES) {
    const w = team.filter(m => weakTo(m).includes(t)).length;
    if (w >= 2) shared += w - 1;
    if (w > 0 && !team.some(m => resists(m, t))) holes++;
  }
  return cover.size * 20 - shared * 25 - holes * 30;
}
const usedScore = (m: Mon) => (m.rec?.battles ?? 0) * 3 + (m.rec?.wins ?? 0) * 2;

/** The best party of `size` in a style; null when the box can't make one. */
export function recommend(mons: Mon[], size: number, style: RecStyle): RecParty | null {
  const pool = mons.filter(m => m.trialDay === undefined && m.moves.length > 0);
  const score = (team: Mon[]) => {
    const p = team.reduce((a, m) => a + monPower(m), 0);
    if (style === 'power') return p;
    if (style === 'balance') return p * 0.35 + balanceScore(team) * 1.6;
    return team.reduce((a, m) => a + usedScore(m), 0) * 4 + p * 0.25 + balanceScore(team) * 0.3;
  };
  const ok = (team: Mon[]) => !teamProblem(team, team.length, 'one');
  // greedy, best next member each step, from each of the 5 best starts; keep the best result
  const starts = [...pool].sort((a, b) => score([b]) - score([a])).slice(0, 5);
  let best: Mon[] | null = null;
  for (const first of starts) {
    const team = [first];
    while (team.length < size) {
      let pick: Mon | null = null, top = -Infinity;
      for (const m of pool) {
        if (team.includes(m)) continue;
        const t = [...team, m];
        if (!ok(t)) continue;
        const s = score(t);
        if (s > top) { top = s; pick = m; }
      }
      if (!pick) break;
      team.push(pick);
    }
    if (team.length === size && (!best || score(team) > score(best))) best = team;
  }
  if (!best) return null;
  const [, name, why] = REC_STYLES.find(s => s[0] === style)!;
  return { style, name, why, uids: best.map(m => m.uid), score: Math.round(score(best)) };
}

/** All three styles for a size (the same party twice is shown once). */
export function recommendAll(mons: Mon[], size: number): RecParty[] {
  const out: RecParty[] = [];
  for (const [s] of REC_STYLES) {
    const r = recommend(mons, size, s);
    if (r && !out.some(o => [...o.uids].sort().join() === [...r.uids].sort().join())) out.push(r);
  }
  return out;
}
