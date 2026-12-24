// 우두머리 포켓몬 battle (game/catch.ts isAlpha, ui/screens/AlphaBattle.tsx): three box Pokemon as Lv.50 healed copies
// against the 우두머리 alone at Lv.ALPHA_LEVEL, a wild battle the player may run from.
import type { Mon } from './types';
import type { ControllerConfig } from './battle/controller';
import { atLevel } from './facility/rules';
import { calcStats } from './mon';
import { wildMon, ALPHA_LEVEL } from './catch';

export function alphaBattleConfig(team: Mon[], foe: { id: string; sp: string; shiny: boolean }): ControllerConfig {
  const p1 = team.map(m => atLevel(m, 50));
  const alpha = atLevel(wildMon(foe.id, foe.sp, foe.shiny, true), 50);
  alpha.level = ALPHA_LEVEL;
  alpha.hp = calcStats(alpha).hp;
  return {
    canForfeit: true, p1, p2: [alpha], kind: 'wild', doubles: false,
    gimmicks: { mega: true, z: true, dmax: true, tera: true }, enemyGimmicks: false,
    ai: { p2: 4 },
  };
}

/** 우두머리 with a friend (ui/multi/alphaMulti.ts): a doubles battle, two box Pokemon from each player (Lv.50 copies,
 *  host's first, guest's first, then the seconds) against the 우두머리 raised to ALPHA_MULTI_LEVEL and one of its herd
 *  (the same species, Lv.ALPHA_HERD_LEVEL; a doubles side can't fight one-handed in the simulator). Only the 우두머리 is caught. */
export const ALPHA_MULTI_LEVEL = 78, ALPHA_HERD_LEVEL = 58;
export function alphaMultiConfig(a: Mon[], b: Mon[], foe: { id: string; sp: string; shiny: boolean }): ControllerConfig {
  const ta = a.slice(0, 2).map(m => atLevel(m, 50)), tb = b.slice(0, 2).map(m => atLevel(m, 50));
  const lead = (m: Mon, lv: number) => { m.level = lv; m.hp = calcStats(m).hp; return m; };
  const alpha = lead(atLevel(wildMon(foe.id, foe.sp, foe.shiny, true), 50), ALPHA_MULTI_LEVEL);
  const herd = lead(atLevel(wildMon(`${foe.id}:herd`, foe.sp, false), 50), ALPHA_HERD_LEVEL);
  return {
    canForfeit: true, p1: [ta[0], tb[0], ta[1], tb[1]].filter(Boolean), p2: [alpha, herd], kind: 'wild', doubles: true,
    gimmicks: { mega: true, z: true, dmax: true, tera: true }, enemyGimmicks: false,
    ai: { p2: 4 },
  };
}
