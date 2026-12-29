// 레이드: short ways to write a five-star boss down (five600.ts, fiveStarters.ts, fiveLiked.ts): its own attacks beside those of its moves (`m`), a great one of its own or one of the five (`big`).
import type { Fight } from '../../legend/engine';
import { atan2, type A } from '../../legend/kit';
import { act, common, great, kOf } from '../common';
import type { K, Run } from '../parts';
export { at, doubles, on } from '../parts';
export { atan2, cos, hypot, max, min, more, PI, rep, sin, TAU } from '../../legend/kit';
export type Own = [id: string, move: string, phases: string, weight: number, rest: number, run: Run];
export type Move = [move: string, phases?: string, over?: Partial<K>, how?: string];
/** Towards the trainer from a place. */
export const to = (g: Fight, x: number, y: number) => atan2(g.hero.y - y, g.hero.x - x);
/** `own` = attacks nobody else has; `moves` = the rest of what it knows; `last` = the great attack: [move, which of the five, its other element] or its own. */
export const top = (sp: string, o: Parameters<typeof common>[2], own: Own[], moves: Move[], last: [string, number, string] | [string, Run]) => common(sp, [
  ...own.map((a): A => a), ...moves.map(([m, ph = '012', over, how]): A => act(sp, m, m, ph, 9, 0.75, over, how)),
  ['great', last[0], '2', 0, 0, typeof last[1] === 'function' ? last[1] : great(last[1], kOf(sp, last[0]), last[2]!)] as A,
], o);
