// 탑의 고대 층 (N6): once 아스달's chapter 4 is done (the gate was sealed, `ch4`), a solo climb does not end at the
// champion: the sealed floors above open. Stage 11 is 에테메난키, the Babylonian stair (기원단's officers and
// 마르두크 at the top); stage 12 is 신들의 문, held by 우제트 (세크메트, then 라 at the gate).
// The floors use the late biomes and the usual trainers at their level; the bosses are the story's own.
import type { Rng } from './rng';
import type { Run, RunOptions } from './types';
import type { BossDef } from './regions';
import { ascensionDef } from './meta';
import { bossExtras, bossLevel, makeBossTeam, type TrainerData } from './trainers';

export const LAST_STAGE = 10, ANCIENT_LAST = 12;
export const lastStage = (run: Run) => (run.options.ancient ? ANCIENT_LAST : LAST_STAGE);
export const isAncient = (stage: number) => stage > LAST_STAGE;

export const ANCIENT_FLOORS: Record<number, { name: string; note: string; bosses: BossDef[] }> = {
  11: {
    name: '에테메난키 층', note: '하늘과 땅을 잇는 바빌론의 계단. 벽마다 쐐기 문자와 별자리가 새겨져 있다.',
    bosses: [
      { name: '네르갈', title: '기원단 간부', type: 'Dark', sprite: 'proton', team: ['crobat', 'weezing', 'skuntank', 'honchkrow', 'drapion', 'kingambit'] },
      { name: '마르두크', title: '기원단 두목', type: 'Ground', sprite: 'giovanni', team: ['nidoking', 'rhyperior', 'garchomp', 'tyranitar', 'hippowdon', 'hydreigon'] },
    ],
  },
  12: {
    name: '신들의 문', note: '탑의 꼭대기. 봉인된 문 앞에 우제트가 기다리고 있다.',
    bosses: [
      { name: '세크메트', title: '우제트', type: 'Dark', sprite: 'karen', team: ['umbreon', 'houndoom', 'weavile', 'tyranitar', 'absol', 'hydreigon'] },
      { name: '라', title: '우제트 수장', type: 'Dragon', sprite: 'lance', team: ['dragonite', 'charizard', 'salamence', 'aerodactyl', 'gyarados', 'kingdra'] },
    ],
  },
};

/** The boss fight of an ancient stage: the first boss, then the rest in a row. */
export function ancientBosses(rng: Rng, stage: number, opts: RunOptions): TrainerData[] {
  const f = ANCIENT_FLOORS[stage]!;
  const top = ascensionDef(opts.ascension).topLevel;
  return f.bosses.map((def, i) => {
    const level = Math.min(100, bossLevel(stage, opts.ascension) + i * 2 + top);
    return { name: def.name, title: def.title, sprite: def.sprite, team: makeBossTeam(rng, def, level, 6, opts), boss: true, ...bossExtras(opts, level * 500, 4) };
  });
}
