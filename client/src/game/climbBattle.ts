// The controller config of a climb battle (solo: ui/screens/RunScreen.tsx; co-op doubles: ui/multi/coop.ts). Both
// screens build it again after a reload with the save of the battle in progress, so it depends on the run alone.
import type { Run } from './types';
import type { BattleContent } from './run';
import type { ControllerConfig, ControllerSave } from './battle/controller';
import { lastLine } from './battle/lines';
import * as A from './augments/run';

export function climbBattle(run: Run, battle: BattleContent, opts: { coop?: boolean; resume?: ControllerSave } = {}): ControllerConfig {
  const enemy = battle.wild ? [battle.wild, ...(opts.coop && battle.wild2 ? [battle.wild2] : [])] : battle.trainer!.team;
  const t = battle.trainer;
  return {
    p1: run.party,
    p2: enemy,
    kind: battle.wild ? 'wild' : 'trainer',
    doubles: opts.coop ? true : battle.doubles,
    gimmicks: run.options.gimmicks,
    enemyGimmicks: battle.kind === 'boss' || battle.kind === 'npc' || !!t?.augments?.some(k => k.startsWith('e21')),
    ai: { p2: t?.skill ?? 1 },
    aiStyle: { p2: t?.style },
    trainers: t
      ? { p2: opts.coop
        ? { name: t.name, title: t.title, sprite: t.sprite, augments: t.augments }
        : { name: t.name, title: t.title, sprite: t.sprite, augments: t.augments, boss: battle.kind === 'boss', last: battle.kind === 'boss' && run.stage >= 10 && /챔피언/.test(t.title) ? lastLine(t.name) : undefined } }
      : undefined,
    augments: A.augMode(run) ? { p1: A.partySets(run, run.party), p2: A.enemySets(t?.augments, enemy) } : undefined,
    catchMult: A.catchMult(run),
    resume: opts.resume,
  };
}
