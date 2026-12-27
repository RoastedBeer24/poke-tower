// 오토배틀: who can be bought. The Pokemon, their 포지션 / 세부 포지션 and 기술 are the shared battle's (game/games/front roster.ts):
// nothing of that is kept twice. What that roster has no word for is kept here, by species: the shop grade (and with it the price
// and how much stronger a dearer Pokemon is), the 표식 of the second branch of 유대, and how a game draws its pool.
// A Pokemon added to the shared roster is in this game at once.
import { bst, species } from '../../dex';
import type { Rng } from '../../rng';
import { MON_LIST, MONS, POS, POS_KO, SUBS, type K, type Mon, type Pos } from '../front';

export type Grade = 1 | 2 | 3 | 4 | 5 | 6;
export type { Pos };
export const POS_IDS: Pos[] = POS;
export const posName = (p: Pos) => POS_KO[p];
/** What each 포지션 does on this field, in a line (the shop card's small print is the 세부 포지션's own). */
export const POS_DOES: Record<Pos, string> = {
  vanguard: '길 위에서 먼저 맞서는 가벼운 앞줄', guard: '길 위에서 적을 붙잡고 때리는 주력', defender: '길을 틀어막는 방패', sniper: '언덕 위에서 멀리 쏘는 사수',
  caster: '언덕 위에서 특수 공격을 퍼붓는 술사', medic: '언덕 위에서 아군을 치료', supporter: '적을 늦추고 아군을 북돋움', specialist: '밀고 당기고 덫을 놓는 재주꾼',
};
export type Mark = 'pickup' | 'luck' | 'grit' | 'copy' | 'loner';
export const MARK: Record<Mark, { name: string }> = { pickup: { name: '줍기' }, luck: { name: '행운' }, grit: { name: '끈기' }, copy: { name: '변신' }, loner: { name: '외톨이' } };
/** 표식 by species (the shared roster's row). Rows the roster does not have yet wait here for it. */
export const MARKS: Record<string, Mark[]> = {
  snorlax: ['pickup'], persian: ['pickup'], linoone: ['pickup'], ursaring: ['pickup'], donphan: ['pickup'], gholdengo: ['pickup'], ambipom: ['pickup'],
  blissey: ['luck'], absol: ['luck', 'loner'], togekiss: ['luck'], honchkrow: ['luck'], clefable: ['luck'],
  steelix: ['grit'], forretress: ['grit'], aggron: ['grit'], golem: ['grit'], skarmory: ['grit'], heracross: ['grit'], bastiodon: ['grit'], garganacl: ['grit'], gigalith: ['grit'],
  ditto: ['copy'], mimikyu: ['loner'], lapras: ['loner'], zoroark: ['loner'], rotom: ['loner'],
};
/** A row of the shared roster as this game sees it. */
export interface Line { id: string; base: string; top: string; grade: Grade; pos: Pos; sub: string; mon: Mon }
/** A grade set by hand (else by where the Pokemon stands among the others by base stat total: GRADE_SHARE). */
const GRADE_FIX: Record<string, Grade> = {};
/** How the roster is shared out over the six grades, weakest first. */
const GRADE_SHARE = [0.2, 0.2, 0.2, 0.16, 0.14, 0.1];
function grades(): Map<string, Grade> {
  const order = [...MON_LIST].sort((a, b) => bst(a.id) - bst(b.id) || (a.id < b.id ? -1 : 1)), out = new Map<string, Grade>(); let i = 0, acc = 0;
  GRADE_SHARE.forEach((s, g) => { acc += s; const end = g === 5 ? order.length : Math.round(acc * order.length); for (; i < end; i++) out.set(order[i]!.id, (g + 1) as Grade); });
  for (const [id, g] of Object.entries(GRADE_FIX)) if (out.has(id)) out.set(id, g);
  return out;
}
const GR = grades();
export const LINES: Line[] = MON_LIST.map(m => ({ id: m.id, base: m.stages[0], top: m.stages[2], grade: GR.get(m.id)!, pos: SUBS[m.sub]!.pos, sub: m.sub, mon: m }));
const BY = new Map(LINES.map(l => [l.id, l]));
export const lineOf = (id: string): Line => BY.get(id)!;
export const isLine = (id: unknown): id is string => typeof id === 'string' && BY.has(id);
/** The 승급 step the shared battle knows a Pokemon by: bought = 0 (two 기술), promoted = 2 (all four, its last form). */
export const stepOfUp = (up: boolean): 0 | 2 => (up ? 2 : 0);
/** The species shown. */
export const formOf = (id: string, up: boolean) => MONS[id]!.stages[stepOfUp(up)];
/** A line's types are its last form's from the start (a team's 유대 don't change by 승급). */
export const typesOf = (id: string): string[] => species(lineOf(id).top).types as string[];
export const marksOf = (id: string): Mark[] => MARKS[id] ?? [];
/** How much a dearer Pokemon's HP and attack are above a grade 1 one's (added to what the battle gives everybody). */
export const GRADE_K = [0, 0, 0.12, 0.26, 0.42, 0.62, 0.85];
export const gradeK = (id: string): K => { const g = GRADE_K[lineOf(id).grade]!; return g ? { hp: g, atk: g, def: g * 0.5 } : {}; };

/** Cards of one Pokemon in a game, by grade (a promoted one holds three). */
export const COPIES = [0, 9, 9, 9, 6, 6, 3];
/** A game's pool holds at most this many kinds; a type is in play only if the roster has this many kinds of it. */
export const POOL_MAX = 54, TYPE_KINDS = 3;
/** The types a game may draw from (enough kinds of each in the roster) and how many it draws. */
export const playable = (): string[] => { const n: Record<string, number> = {}; for (const l of LINES) for (const t of typesOf(l.id)) n[t] = (n[t] ?? 0) + 1; return Object.keys(n).filter(t => n[t]! >= TYPE_KINDS).sort(); };
export const typesInPlay = (eligible = playable().length) => Math.max(4, Math.min(12, Math.round(eligible * 0.75)));
/** The steps of a 타입 유대 in a game: three and six, as soon as the game has kinds enough for that; with fewer, two and four (or two and three). */
export const stepsFor = (kinds: number): [number, number] => (kinds >= 7 ? [3, 6] : kinds >= 4 ? [2, 4] : [2, 3]);
/** This game's Pokemon: every one has a type in play. With more than POOL_MAX to choose from, the ones of the types that have fewest are taken first. */
export function drawPool(types: string[], rng: Rng): string[] {
  const live = new Set(types), ok = LINES.filter(l => typesOf(l.id).some(t => live.has(t)));
  if (ok.length <= POOL_MAX) return ok.map(l => l.id);
  const n: Record<string, number> = Object.fromEntries(types.map(t => [t, 0])), out: string[] = [], left = rng.shuffle([...ok]);
  while (out.length < POOL_MAX && left.length) {
    let best = 0, score = -1e9; left.forEach((l, i) => { const s = typesOf(l.id).reduce((a, t) => a + (live.has(t) ? 1 / (1 + n[t]!) : 0), 0) + rng.next() * 0.3; if (s > score) { score = s; best = i; } });
    const l = left.splice(best, 1)[0]!; out.push(l.id); for (const t of typesOf(l.id)) if (live.has(t)) n[t]!++;
  }
  return LINES.filter(l => out.includes(l.id)).map(l => l.id);
}
