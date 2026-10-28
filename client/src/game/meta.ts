import type { Meta, Run } from './types';
import { STARTER_COSTS, bst, isLegendary } from './dex';
import { REGION_IDS, REGIONS } from './regions';

export function starterCost(id: string): number {
  if (STARTER_COSTS[id]) return STARTER_COSTS[id];
  const b = bst(id);
  if (isLegendary(id)) return 8;
  return Math.max(1, Math.min(7, Math.round((b - 250) / 60)));
}

/** What the removed 알기술 해금 cost (save migration v4 refunds it). */
export const eggMovePrice = (id: string) => starterCost(id) * 20;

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
/** BP multiplier for a run at this ascension (+10% per level). */
export const ascensionBp = (lv: number) => 1 + lv * 0.1;
/** Shiny rate once ascension 20 has been cleared. */
export const SHINY_AFTER_A20 = 0.02;

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  check: (meta: Meta, run?: Run) => boolean;
}
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-badge', name: '첫 배지', desc: '첫 번째 체육관 관장을 이긴다.', check: (m, r) => m.bestStage >= 2 || (r?.stage ?? 0) >= 2 },
  { id: 'half', name: '탑의 중턱', desc: '5스테이지에 도달한다.', check: (m, r) => m.bestStage >= 5 || (r?.stage ?? 0) >= 5 },
  { id: 'elite', name: '사천왕의 문', desc: '9스테이지에 도달한다.', check: (m, r) => m.bestStage >= 9 || (r?.stage ?? 0) >= 9 },
  { id: 'champion', name: '챔피언', desc: '탑을 정복한다.', check: m => m.clears >= 1 },
  { id: 'champion-5', name: '전설의 트레이너', desc: '탑을 5번 정복한다.', check: m => m.clears >= 5 },
  { id: 'dex-10', name: '도감 초보', desc: '포켓몬 10종을 잡는다.', check: m => m.caught.length >= 10 },
  { id: 'dex-50', name: '도감 수집가', desc: '포켓몬 50종을 잡는다.', check: m => m.caught.length >= 50 },
  { id: 'dex-150', name: '도감 박사', desc: '포켓몬 150종을 잡는다.', check: m => m.caught.length >= 150 },
  { id: 'dex-500', name: '포켓몬 마스터', desc: '포켓몬 500종을 잡는다.', check: m => m.caught.length >= 500 },
  { id: 'full-party', name: '든든한 동료들', desc: '한 판에서 파티 6마리를 채운다.', check: (_m, r) => (r?.party.length ?? 0) >= 6 },
  { id: 'rich', name: '부자', desc: '한 판에서 돈 50,000원을 모은다.', check: (_m, r) => (r?.money ?? 0) >= 50000 },
  { id: 'nuzlocke', name: '단 한 번의 기회', desc: '영구 사망 규칙으로 5스테이지에 도달한다.', check: (_m, r) => !!r && r.options.faint === 'permadeath' && r.stage >= 5 },
  { id: 'solo', name: '단짝', desc: '파티 1마리로 3스테이지에 도달한다.', check: (_m, r) => !!r && r.party.length === 1 && r.stage >= 3 },
  { id: 'shiny', name: '반짝반짝', desc: '색이 다른 포켓몬을 동료로 만든다.', check: (_m, r) => !!r?.party.some(p => p.shiny) },
  { id: 'asc-5', name: '도전자', desc: '승천 5를 정복한다.', check: m => (m.ascensionCleared ?? -1) >= 5 },
  { id: 'asc-10', name: '등반가', desc: '승천 10을 정복한다.', check: m => (m.ascensionCleared ?? -1) >= 10 },
  { id: 'asc-15', name: '탑의 지배자', desc: '승천 15를 정복한다.', check: m => (m.ascensionCleared ?? -1) >= 15 },
  { id: 'asc-20', name: '천상의 트레이너', desc: '승천 20을 정복한다. (이로치 확률 2%)', check: m => (m.ascensionCleared ?? -1) >= 20 },
  { id: 'egg-move', name: '유전의 힘', desc: '키우미집에서 알을 부화시킨다.', check: m => (m.storage?.mons ?? []).some(x => !!x.rec?.from?.includes('알')) },
  // Dex milestones (claimed on the dex screen).
  ...REGION_IDS.map(r => ({ id: `dex-${r}`, name: `${REGIONS[r].name} 박사`, desc: `${REGIONS[r].name} 도감 완성 보상을 받는다.`, check: (m: Meta) => (m.dexClaims ?? []).includes(`${r}:100`) })),
  { id: 'shiny-10', name: '빛의 수집가', desc: '이로치 도감 10종 보상을 받는다.', check: m => (m.dexClaims ?? []).includes('shiny:10') },
  // Battle facilities.
  ...([['tower', '배틀타워', '타워'], ['house', '배틀하우스', '하우스'], ['factory', '배틀팩토리', '팩토리'], ['roulette', '배틀룰렛', '룰렛']] as const).flatMap(([id, ko, short]) => [
    { id: `sym-${id}-s`, name: `${short}의 도전자`, desc: `${ko}에서 은 상징을 받는다.`, check: (m: Meta) => [50, 100].some(l => m.facilities?.[`${id}:${l}`]?.silver) },
    { id: `sym-${id}-g`, name: `${short}의 정점`, desc: `${ko}에서 금 상징을 받는다.`, check: (m: Meta) => [50, 100].some(l => m.facilities?.[`${id}:${l}`]?.gold) },
  ]),
  { id: 'adv-30', name: '난관 돌파자', desc: '하나의 난관에서 30층에 도달한다.', check: m => [50, 100].some(l => (m.facilities?.[`adversity:${l}`]?.floor ?? 0) >= 30) },
  { id: 'pwt-1', name: '월드 챔피언', desc: '포켓몬 월드 토너먼트에서 우승한다.', check: m => [50, 100].some(l => (m.facilities?.[`pwt:${l}`]?.titles ?? 0) >= 1) },
  { id: 'pwt-10', name: '전설의 챔피언', desc: '포켓몬 월드 토너먼트에서 10번 우승한다.', check: m => [50, 100].reduce((n, l) => n + (m.facilities?.[`pwt:${l}`]?.titles ?? 0), 0) >= 10 },
  { id: 'luck-1', name: '행운의 주인공', desc: '완전 운빨 대전에서 우승한다.', check: m => [50, 100].some(l => (m.facilities?.[`luck:${l}`]?.titles ?? 0) >= 1) },
  // Game Corner.
  { id: 'stock-100', name: '개미 투자자', desc: '포켓 증권에서 누적 수익 10,000원을 낸다.', check: m => (m.corner?.profit ?? 0) >= 10000 },
  { id: 'stock-1000', name: '증권가의 큰손', desc: '포켓 증권에서 누적 수익 100,000원을 낸다.', check: m => (m.corner?.profit ?? 0) >= 100000 },
  { id: 'slots-100', name: '게임코너 단골', desc: '슬롯머신을 100번 돌린다.', check: m => (m.corner?.spins ?? 0) >= 100 },
  { id: 'jackpot', name: '잭팟!', desc: '슬롯머신에서 7 7 7을 맞춘다.', check: m => (m.corner?.jackpots ?? 0) >= 1 },
  { id: 'shiny-100', name: '빛의 주인', desc: '이로치 도감 100종 보상을 받는다.', check: m => (m.dexClaims ?? []).includes('shiny:100') },
];

/** Returns newly earned achievement ids (and records them). */
export function checkAchievements(meta: Meta, run?: Run): string[] {
  const got: string[] = [];
  meta.achievements ??= [];
  meta.caught ??= [];
  meta.eggMoves ??= [];
  for (const a of ACHIEVEMENTS) {
    if (!meta.achievements.includes(a.id) && a.check(meta, run)) {
      meta.achievements.push(a.id);
      got.push(a.id);
    }
  }
  return got;
}

export const TITLES: Record<string, string> = Object.fromEntries(ACHIEVEMENTS.map(a => [a.id, a.name]));
