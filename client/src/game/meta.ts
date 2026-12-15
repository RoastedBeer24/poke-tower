import type { Meta, Run } from './types';
import { STARTER_COSTS, bst, isLegendary } from './dex';
import { ACHIEVEMENTS, tierTp, TIER_KO } from './achievements';
import { addInbox } from './inbox';
import { addTp } from './tp';

export function starterCost(id: string): number {
  if (STARTER_COSTS[id]) return STARTER_COSTS[id];
  const b = bst(id);
  if (isLegendary(id)) return 8;
  return Math.max(1, Math.min(7, Math.round((b - 250) / 60)));
}

/** What the removed 알기술 해금 cost (save migration v4 refunds it). */

/**
 * Ascension: each level adds one rule on top of all lower levels (Slay the Spire style).
 * `ascensionDef(n)` returns the combined effect of levels 0..n.
 */
export interface AscensionDef {
  level: number;
  desc: string; // the rule this level adds
  maxStarterCost: number | null;
  budget: number; // total starter cost allowed (PokeRogue uses 10)
  healAfterBattle: number; // fraction of max HP restored to the party after each battle
  eliteWeight: number; // map weight of elite nodes (base 10)
  trainerLevel: number; // extra levels for ordinary trainers
  gymLevel: number; // extra levels for gym leaders
  fewerCenters: boolean; // mid-map Pokemon Centers halved (the one before the boss stays)
  shopMult: number; // shop price multiplier
  eliteAlwaysHeld: boolean; // elite trainers' Pokemon always hold items
  topLevel: number; // extra levels for the Elite Four and champion
  rewardChoices: number; // item choices after trainer battles
  gymExtraMon: number; // extra Pokemon in gym leader teams
  moneyMult: number; // prize money multiplier
  npcLevel: number; // villain / rival NPCs: extra levels
  npcExtraMon: number; // villain / rival NPCs: extra Pokemon
  stageHeal: number; // fraction of HP restored between stages (1 = full)
  bossMaxEvs: boolean; // bosses start with a full 510 EV spread
  badLuck: number; // multiplier on the chance of good event outcomes
  trainerSkill: number; // minimum AI skill for every trainer (4 = predicts switches, scouts with Protect)
  finalBoss: boolean; // an extra boss after the champion
}

const BASE: AscensionDef = {
  level: 0, desc: '기본 난이도', maxStarterCost: null, budget: 10, healAfterBattle: 0.1, eliteWeight: 10, trainerLevel: 0, gymLevel: 0,
  fewerCenters: false, shopMult: 1, eliteAlwaysHeld: false, topLevel: 0, rewardChoices: 3, gymExtraMon: 0, moneyMult: 1, npcLevel: 0,
  npcExtraMon: 0, stageHeal: 1, bossMaxEvs: false, badLuck: 1, trainerSkill: 0, finalBoss: false,
};
const STEPS: [string, Partial<AscensionDef>][] = [
  ['엘리트 칸이 늘어난다', { eliteWeight: 16 }],
  ['일반 트레이너 레벨 +1', { trainerLevel: 1 }],
  ['전투 후 회복 10% → 5%', { healAfterBattle: 0.05 }],
  ['관장 레벨 +2', { gymLevel: 2 }],
  ['맵 중간의 포켓몬센터가 절반으로 (보스 직전 센터는 유지)', { fewerCenters: true }],
  ['스타팅 코스트 10 → 9', { budget: 9 }],
  ['상점 가격 +25%', { shopMult: 1.25 }],
  ['엘리트 트레이너의 포켓몬이 반드시 도구를 지닌다', { eliteAlwaysHeld: true }],
  ['사천왕·챔피언 레벨 +3', { topLevel: 3 }],
  ['전투 후 회복 없음', { healAfterBattle: 0 }],
  ['보상 선택지 3개 → 2개', { rewardChoices: 2 }],
  ['관장 파티 +1마리', { gymExtraMon: 1 }],
  ['트레이너 상금 −25%', { moneyMult: 0.75 }],
  ['스타팅 코스트 9 → 8', { budget: 8 }],
  ['악의 조직·라이벌 NPC 레벨 +2, 파티 +1마리', { npcLevel: 2, npcExtraMon: 1 }],
  ['스테이지를 넘어갈 때 HP 50%만 회복', { stageHeal: 0.5 }],
  ['관장·사천왕·챔피언의 노력치가 처음부터 510', { bossMaxEvs: true }],
  ['이벤트에서 나쁜 결과가 나올 확률 증가', { badLuck: 0.75 }],
  ['모든 트레이너가 수를 읽는다 (교체 예측, 방어로 간보기, 마무리)', { trainerSkill: 4 }],
  ['챔피언 뒤에 전설의 포켓몬을 거느린 최종 보스', { finalBoss: true }],
];
export const MAX_ASCENSION = STEPS.length;
export const ASCENSIONS: AscensionDef[] = [BASE];
for (let i = 0; i < STEPS.length; i++) ASCENSIONS.push({ ...ASCENSIONS[i], ...STEPS[i][1], level: i + 1, desc: STEPS[i][0] });
export const ascensionDef = (lv: number) => ASCENSIONS[Math.max(0, Math.min(MAX_ASCENSION, lv | 0))];
/** TP multiplier for a run at this ascension (+10% per level). */
export const ascensionBp = (lv: number) => 1 + lv * 0.1;
/** Shiny rate once ascension 20 has been cleared. */
export const SHINY_AFTER_A20 = 0.02;

export { ACHIEVEMENTS, type AchievementDef } from './achievements';

/** Who hears of newly earned achievements (the UI's unlock effect and friend feed, ui/achieveFx.ts); none in tests. */
const achListeners = new Set<(ids: string[]) => void>();
export function onAchievements(f: (ids: string[]) => void): () => void {
  achListeners.add(f);
  return () => { achListeners.delete(f); };
}

/** Returns newly earned achievement ids (and records them, with a notice in the 알림함). */
export function checkAchievements(meta: Meta, run?: Run): string[] {
  const got: string[] = [];
  meta.achievements ??= [];
  meta.caught ??= [];
  meta.eggMoves ??= [];
  for (const a of ACHIEVEMENTS) {
    if (!meta.achievements.includes(a.id) && a.check(meta, run)) {
      meta.achievements.push(a.id);
      got.push(a.id);
      const tp = tierTp(a);
      if (tp) addTp(meta, tp, 'ach');
      addInbox(meta, 'ach', `업적 달성: 「${a.name}」${a.tier ? ` (${TIER_KO[a.tier]})` : ''}`, tp, Date.now(), a.id);
    }
  }
  if (got.length) for (const f of achListeners) f(got);
  return got;
}
/** Achievements that would be earned now (read only: call checkAchievements inside updateSlot when this is not empty). */
export const pendingAchievements = (meta: Meta, run?: Run): string[] =>
  ACHIEVEMENTS.filter(a => !(meta.achievements ?? []).includes(a.id) && a.check(meta, run)).map(a => a.id);
/** "업적 달성: 「A」 (+500 TP)" for a toast. */
export function achievementText(ids: string[]): string {
  const tp = ids.reduce((n, id) => { const a = ACHIEVEMENTS.find(x => x.id === id); return n + (a ? tierTp(a) : 0); }, 0);
  const names = ids.slice(0, 3).map(id => `「${TITLES[id]}」`).join(' ');
  const more = ids.length > 3 ? ` 외 ${ids.length - 3}개` : '';
  return `업적 달성: ${names}${more}${tp ? ` (+${tp.toLocaleString()} TP)` : ''}`;
}

export const TITLES: Record<string, string> = Object.fromEntries(ACHIEVEMENTS.map(a => [a.id, a.name]));
