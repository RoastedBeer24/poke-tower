// 깊은 갱도's 우두머리: the box Pokemon that came along (Lv.50 healed copies) against it alone, like a 우두머리 outdoors (alphaBattle.ts).
import type { Mon } from './types';
import type { ControllerConfig } from './battle/controller';
import { atLevel } from './facility/rules';
import { calcStats } from './mon';
import { wildMon } from './catch';
import { STRATA, type Stratum } from './shaft';

export function shaftBattle(team: Mon[], t: Stratum, seed: number): ControllerConfig {
  const b = STRATA[t], foe = atLevel(wildMon(`shaft${t}:${seed}`, b.boss, false, true), 50); foe.level = b.level; foe.hp = calcStats(foe).hp;
  return { canForfeit: true, p1: team.map(m => atLevel(m, 50)), p2: [foe], kind: 'wild', doubles: false, gimmicks: { mega: true, z: true, dmax: true, tera: true }, enemyGimmicks: false, ai: { p2: 4 } };
}
