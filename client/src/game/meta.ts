import type { Meta, Run } from './types';
import { STARTER_COSTS, bst, isLegendary } from './dex';

export function starterCost(id: string): number {
  if (STARTER_COSTS[id]) return STARTER_COSTS[id];
  const b = bst(id);
  if (isLegendary(id)) return 8;
  return Math.max(1, Math.min(7, Math.round((b - 250) / 60)));
}

export const eggMovePrice = (id: string) => starterCost(id) * 20;

/** Ascension levels. Only the baseline is defined for now; harder levels are set later. */
export interface AscensionDef {
  level: number;
  desc: string;
  maxStarterCost: number | null;
  budget: number; // total starter cost allowed (PokeRogue uses 10)
  healAfterBattle: number; // fraction of max HP restored to the party after each battle
}
export const ASCENSIONS: AscensionDef[] = [{ level: 0, desc: '기본 난이도', maxStarterCost: null, budget: 10, healAfterBattle: 0.1 }];
export const ascensionDef = (lv: number) => ASCENSIONS.find(a => a.level === lv) ?? ASCENSIONS[0];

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
  { id: 'egg-move', name: '유전의 힘', desc: '알기술을 처음으로 해금한다.', check: m => m.eggMoves.length >= 1 },
];

/** Returns newly earned achievement ids (and records them). */
export function checkAchievements(meta: Meta, run?: Run): string[] {
  const got: string[] = [];
  for (const a of ACHIEVEMENTS) {
    if (!meta.achievements.includes(a.id) && a.check(meta, run)) {
      meta.achievements.push(a.id);
      got.push(a.id);
    }
  }
  return got;
}

export const TITLES: Record<string, string> = Object.fromEntries(ACHIEVEMENTS.map(a => [a.id, a.name]));
