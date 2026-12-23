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
