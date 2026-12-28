// 배틀팩토리's rental screens (no UI here): what a rental is (its grade and what it is built to do), which three go well
// together and why, and what a swap does to the team's weaknesses. Everything is read off the Pokemon itself; one that is
// not from the factory's pool (a rental kept from an older streak) simply has no grade.
import type { Mon } from '../types';
import { Dex, TYPES, koSpecies, koType, species } from '../dex';
import { iga } from '../battle/josa';
import { factoryPool, powerOf, type Build, type Grade, type Role } from './factoryPool';

export const ROLES: Role[] = ['setup', 'attacker', 'allout', 'bulky'];
/** Short names of the builds, and what each means (the legend on the screen, the facility's guide). */
export const ROLE_KO: Record<Role, string> = { setup: '강화형', attacker: '공격형', allout: '총공격형', bulky: '버티기형' };
export const ROLE_DESC: Record<Role, string> = {
  setup: '능력을 올리는 기술로 힘을 키운 뒤 몰아쳐요.',
  attacker: '공격 기술 셋에 선제공격이나 보조 기술 하나를 섞었어요.',
  allout: '네 칸이 모두 공격 기술이에요.',
  bulky: 'HP를 회복하면서 오래 버티고 상대를 지치게 해요.',
};
export type Rank = Grade | 'X';
export const RANKS: Rank[] = ['C', 'B', 'A', 'S', 'X'];
export const RANK_KO: Record<Rank, string> = { C: 'C 기본', B: 'B 준수', A: 'A 우수', S: 'S 최상', X: '★ 특별' };
export const RANK_DESC = '종족값과 기술 구성을 함께 본 실력이에요. C → B → A → S 순으로 강하고, ★ 특별은 600족 · 준전설 · 희귀 포켓몬이에요. 연승이 쌓일수록 높은 등급이 나와요.';

export interface RentalInfo { rank: Rank; role: Role; cat: Build['cat']; q: number }
let BY: Map<string, RentalInfo> | null = null;
const keyOf = (sp: string, moves: string[]) => `${sp}|${[...moves].sort().join()}`;
export function rentalInfo(m: Pick<Mon, 'species' | 'moves'>): RentalInfo | null {
  if (!BY) {
    BY = new Map();
    for (const e of factoryPool()) for (const b of e.builds) BY.set(keyOf(b.species, b.moves), { rank: e.special ? 'X' : e.grade, role: b.role, cat: b.cat, q: b.q });
  }
  return BY.get(keyOf(m.species, m.moves.map(x => x.id))) ?? null;
}

// ---- Types: how a Pokemon takes each attacking type (its ability counted: a rental's is known) ----------------------
const IMMUNE: Record<string, string> = { levitate: 'Ground', sandspirit: 'Ground', eartheater: 'Ground', flashfire: 'Fire', wellbakedbody: 'Fire', waterabsorb: 'Water', stormdrain: 'Water',
  dryskin: 'Water', voltabsorb: 'Electric', lightningrod: 'Electric', motordrive: 'Electric', sapsipper: 'Grass' };
const HALF: Record<string, string[]> = { thickfat: ['Fire', 'Ice'], heatproof: ['Fire'], waterbubble: ['Fire'], purifyingsalt: ['Ghost'] };
type Def = Pick<Mon, 'species' | 'ability'>;
export function takes(m: Def, type: string): number {
  const types = species(m.species).types;
  if (IMMUNE[m.ability] === type || !Dex.getImmunity(type, types)) return 0;
  return 2 ** Dex.getEffectiveness(type, types) * (HALF[m.ability]?.includes(type) ? 0.5 : 1);
}
const weakTo = (team: Def[], type: string) => team.filter(m => takes(m, type) > 1).length;
/** Types that hit two or more of the team hard: a sweep waiting to happen. */
export const sharedWeak = (team: Def[]) => (TYPES as readonly string[]).filter(t => weakTo(team, t) >= 2);

/** What sending `out` away for `inn` does to the team's weaknesses: types that hit one Pokemon fewer / more, and the types
 *  that hit two or more before and after. */
export function swapChange(team: Def[], out: number, inn: Def) {
  const after = team.map((m, i) => (i === out ? inn : m));
  const better: string[] = [], worse: string[] = [];
  for (const t of TYPES as readonly string[]) { const a = weakTo(team, t), b = weakTo(after, t); if (b < a) better.push(t); else if (b > a) worse.push(t); }
  return { better, worse, before: sharedWeak(team), after: sharedWeak(after) };
}

// ---- The three that go well together --------------------------------------------------------------------------------
/** Types the team hits super effectively with an attack worth using. */
function reach(team: Mon[]): Set<string> {
  const out = new Set<string>();
  for (const m of team) for (const x of m.moves) {
    const mv = Dex.moves.get(x.id);
    if (mv.category === 'Status') continue;
    const p = powerOf(mv, species(m.species), m.ability);
    if (p.pow < 60) continue;
    for (const t of TYPES as readonly string[]) if (Dex.getImmunity(p.type, [t]) && Dex.getEffectiveness(p.type, t) > 0) out.add(t);
  }
  return out;
}
/** A simple rule: strong ones first (a grade is about 25 points of quality), minus every weakness two of them share (more
 *  when the third can't take it either), plus the types they can hit hard and a mix of builds and of physical / special. */
export function trioScore(team: Mon[]): number {
  const info = team.map(rentalInfo);
  let v = info.reduce((a, i) => a + (i ? i.q : 400) / 25, 0);
  for (const t of sharedWeak(team)) v -= team.some(m => takes(m, t) < 1) ? 0.8 : 1.6;
  v += reach(team).size * 0.2;
  if (new Set(info.map(i => i?.role)).size > 1) v += 0.5;
  if (new Set(info.map(i => i?.cat)).size > 1) v += 0.8;
  return v;
}
export interface Trio { idx: number[]; why: string }
/** The best three of the rentals and one line why (never chosen by itself: the screen only shows it). */
export function recommendTrio(offer: Mon[], n = 3): Trio | null {
  if (offer.length <= n || !offer.every(m => rentalInfo(m))) return null;
  let best: number[] = [], bestV = -Infinity;
  const pick = (from: number, idx: number[]) => {
    if (idx.length === n) { const v = trioScore(idx.map(i => offer[i])); if (v > bestV) { bestV = v; best = idx; } return; }
    for (let i = from; i < offer.length; i++) pick(i + 1, [...idx, i]);
  };
  pick(0, []);
  return { idx: best, why: whyTrio(best.map(i => offer[i])) };
}
function whyTrio(team: Mon[]): string {
  const shared = sharedWeak(team), out: string[] = [];
  if (!shared.length) out.push('둘 이상이 함께 약한 타입이 없고');
  else {
    // the shared weakness the third one takes best
    const [t, who] = shared.map(x => [x, team.find(m => takes(m, x) < 1)] as const).find(x => x[1]) ?? [];
    out.push(t && who ? `둘이 약한 ${koType(t)} 공격은 ${iga(koSpecies(who.species))} 받아 주고` : `겹치는 약점이 ${shared.length === 1 ? `${koType(shared[0])} 하나뿐이고` : `${shared.length}개로 적은 편이고`}`);
  }
  const cats = new Set(team.map(m => rentalInfo(m)?.cat));
  return `${out[0]}, ${cats.size > 1 ? '물리와 특수를 섞어 ' : ''}${reach(team).size}개 타입의 약점을 찌를 수 있어요.`;
}
