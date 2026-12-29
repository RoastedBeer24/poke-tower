// 레이드: what each of the four did, and what it is worth: the balls to throw (6-12, by the score) and how much likelier a catch is (1-2 times, by the share of the damage alone; owner's rules).
import type { Raid, RaidCrew } from './fight';

export const BALLS_MIN = 6, BALLS_MAX = 12;
export interface Deed { /** 0-100 */ score: number; balls: number; /** 1-2 */ luck: number; /** share of all the damage (0-1) */ dmg: number; shell: number; helped: number; dodges: number; downs: number; stood: number; parts: [string, number, number][] }
const cap = (v: number, m = 1) => Math.max(0, Math.min(m, v));
/** The five parts of a score: their weight, when they are full. */
export function deedOf(g: Raid, c: RaidCrew): Deed {
  const all = g.crew.reduce((s, q) => s + q.dealt, 0) || 1, cracks = g.crew.reduce((s, q) => s + q.cracked, 0), n = g.crew.length, dmg = c.dealt / all, shell = cracks > 0 ? c.cracked / cracks : 0, stood = g.t > 0 ? cap(c.stood / Math.max(1, g.t - 2.2)) : 0;
  const parts: [string, number, number][] = [
    ['준 피해', Math.round(45 * cap(dmg * n / 1.6)), 45], ['깬 방벽', Math.round(15 * cap(shell * n / 1.6)), 15], ['응원', Math.round(15 * cap(c.helped / 2.5)), 15],
    ['피한 공격', Math.round(10 * cap(c.dodges / 12)), 10], ['쓰러지지 않고 버틴 시간', Math.round(15 * cap(stood * (1 - 0.12 * c.downs))), 15]];
  const score = parts.reduce((s, p) => s + p[1], 0);
  return { score, balls: BALLS_MIN + Math.round((BALLS_MAX - BALLS_MIN) * cap(score / 90)), luck: cap(dmg * n, 2) < 1 ? 1 : cap(dmg * n, 2), dmg, shell, helped: c.helped, dodges: c.dodges, downs: c.downs, stood, parts };
}
