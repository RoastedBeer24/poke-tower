// 농장 포켓몬의 일손 (owner's picks H1-H3, 2026-12): what each farm Pokemon does by its types and its ability. Pure tables and
// counts; game/home.ts reads them (growth, watering, picking, the 가공기...), ui/home/farmWork.ts plays them on the farm and
// ui/components/HomeMenu.tsx lists them. No import from home.ts here (home.ts imports this file).
//
// Every type has a job; a dual type does both. At most JOB_CAP Pokemon count for one job, the closest friends first.
import type { Mon } from './types';
import { species, koSpecies } from './dex';

export type JobType = 'Water' | 'Grass' | 'Fire' | 'Electric' | 'Ice' | 'Fighting' | 'Poison' | 'Ground' | 'Flying' | 'Psychic' | 'Bug' | 'Rock' | 'Ghost' | 'Dragon' | 'Dark' | 'Steel' | 'Fairy' | 'Normal';
export const JOB_CAP = 3;
export interface Job { ko: string; name: string; icon: string; /** what `n` of them do now */ what: (n: number) => string }
const pct = (x: number) => `${Math.round(x * 100)}%`;
/** Each type's job (numbers per Pokemon; home.ts applies them). */
export const JOB = {
  water: 3, waterFriend: 2, grass: 0.1, fire: 0.1, electric: 0.1, ice: 0.15, weeds: 2, compost: 0.25, soil: 0.25, fly: 0.04,
  pick: 3, bugMutate: 0.05, ghost: 0.12, dragonGold: 0.04, dark: 0.07, steelFee: 0.05, fairySilver: 0.04, fairyGold: 0.015,
} as const;
export const JOBS: Record<JobType, Job> = {
  Water: { ko: '물', name: '물 주기', icon: '💧', what: n => `한 시간에 마른 밭 ${Math.floor(JOB.water * n)}칸에 물을 줘요 (친한 포켓몬은 ${JOB.waterFriend}칸 더)` },
  Grass: { ko: '풀', name: '작물 돌보기', icon: '🌿', what: n => `작물이 ${pct(JOB.grass * n)} 빨리 자라요` },
  Fire: { ko: '불꽃', name: '가공기 불 지피기', icon: '🔥', what: n => `가공기가 ${pct(JOB.fire * n)} 빨리 끝나요` },
  Electric: { ko: '전기', name: '제련로 돌리기', icon: '⚡', what: n => `사설 대장간의 제련로가 ${pct(JOB.electric * n)} 빨리 끝나요` },
  Ice: { ko: '얼음', name: '숙성통 식히기', icon: '❄', what: n => `숙성통이 ${pct(JOB.ice * n)} 빨리 익어요` },
  Fighting: { ko: '격투', name: '잡초 치우기', icon: '🥊', what: n => `한 시간에 잡초 ${Math.floor(JOB.weeds * n)}포기를 치워요` },
  Poison: { ko: '독', name: '퇴비 발효', icon: '🧪', what: n => `퇴비통에서 비료가 하나 더 나올 확률 ${pct(JOB.compost * n)}` },
  Ground: { ko: '땅', name: '흙 고르기', icon: '🟤', what: n => `준 물이 다음 단계까지 갈 확률 ${pct(JOB.soil * n)}` },
  Flying: { ko: '비행', name: '짐 나르기', icon: '🪽', what: n => `펠리퍼 택배 값이 ${pct(JOB.fly * n)} 올라요` },
  Psychic: { ko: '에스퍼', name: '자동 수확', icon: '🔮', what: n => `한 시간에 익은 작물 ${Math.floor(JOB.pick * n)}칸을 거둬 창고에 넣어요` },
  Bug: { ko: '벌레', name: '꽃가루 옮기기', icon: '🐝', what: n => `양봉통 ${Math.floor(n)}개에서 꿀이 하나씩 더 나오고, 열매 변이 확률이 ${Math.round(JOB.bugMutate * n * 100)}%p 올라요` },
  Rock: { ko: '바위', name: '돌 캐기', icon: '🪨', what: () => '하루 한 번 말을 걸면 석탄이나 구리를 줘요' },
  Ghost: { ko: '고스트', name: '밤 농사', icon: '👻', what: n => `밤(20~5시)에 작물이 ${pct(JOB.ghost * n)} 빨리 자라요` },
  Dragon: { ko: '드래곤', name: '귀한 작물의 기운', icon: '🐉', what: n => `귀한 작물의 금별 확률이 ${Math.round(JOB.dragonGold * n * 100)}%p 올라요` },
  Dark: { ko: '악', name: '밤 순찰', icon: '🌙', what: n => `밭 서리꾼이 올 확률이 ${Math.round(JOB.dark * n * 100)}%p 줄어요` },
  Steel: { ko: '강철', name: '도구 손보기', icon: '⚙', what: n => `도구 강화 수수료가 ${pct(JOB.steelFee * n)} 줄고, 하루 한 번 철을 줘요` },
  Fairy: { ko: '페어리', name: '반짝이는 가루', icon: '✨', what: n => `모든 작물의 은별 확률이 ${Math.round(JOB.fairySilver * n * 100)}%p, 금별 확률이 ${(JOB.fairyGold * n * 100).toFixed(1)}%p 올라요` },
  Normal: { ko: '노말', name: '줍기', icon: '🐾', what: () => '하루 한 번 말을 걸면 씨앗이나 비료를 주워 와요' },
};
export const JOB_TYPES = Object.keys(JOBS) as JobType[];

/** 특성 활용 (H3): what an ability does on the farm. */
export interface FarmAbility { ko: string; what: string }
export const FARM_ABILITIES: Record<string, FarmAbility> = {
  drizzle: { ko: '잔비', what: '사흘에 한 번 농장에 비를 불러요' },
  drought: { ko: '가뭄', what: '제철이 아닌 작물도 15% 빨리 자라요' },
  snowwarning: { ko: '눈퍼뜨리기', what: '겨울 작물의 별 확률이 올라요' },
  gluttony: { ko: '먹보', what: '가끔 창고의 작물을 하나 먹는 대신 친밀도가 크게 올라요' },
  cheekpouch: { ko: '볼주머니', what: '간식을 주면 친밀도가 두 배로 올라요' },
  harvest: { ko: '수확', what: '작물을 거둘 때 가끔 하나 더 열려요' },
  ripen: { ko: '숙성', what: '나무열매를 거둘 때 자주 하나 더 열려요' },
  flamebody: { ko: '불꽃몸', what: '추운 날에는 다른 포켓몬이 곁에 모여 친해져요' },
  effectspore: { ko: '포자', what: '버섯이 15% 빨리 자라요' },
  waterabsorb: { ko: '저수', what: '비 오는 날 신이 나서 친밀도가 올라요' },
  truant: { ko: '게으름', what: '하루 일하고 하루 쉬어요. 일하는 날에는 두 마리 몫을 해요' },
  earlybird: { ko: '일찍기상', what: '새벽 5시에 먼저 일어나 마른 밭 4칸에 물을 줘요' },
  insomnia: { ko: '불면', what: '밤새 깨어 있어 서리꾼이 올 확률이 10%p 줄어요' },
  vitalspirit: { ko: '의기양양', what: '밤새 깨어 있어 서리꾼이 올 확률이 10%p 줄어요' },
  healer: { ko: '치유의마음', what: '매일 다른 농장 포켓몬의 친밀도를 조금씩 올려요' },
  prankster: { ko: '짓궂은마음', what: '가끔 장난을 쳐요. 무슨 장난인지는 농장 일지에 적혀요' },
};
export const DRIZZLE_DAYS = 3;

export interface Who { uid: string; name: string; sp: string }
/** The farm's team on a day: how many count for each job (weights: a Truant one is 2 or 0), who they are, and the abilities. */
export interface FarmTeam { n: Partial<Record<JobType, number>>; who: Partial<Record<JobType, Who[]>>; ab: Partial<Record<string, Who[]>>; /** Water ones that water more */ friends: number }
export const petName = (m: Pick<Mon, 'nickname' | 'species'>) => m.nickname || koSpecies(m.species);
export const FRIEND_AT = 200;
/** `extra(uid)` = a bonus weight on top of 1 (a full bowl, a 단짝 beside it: game/farmLife.ts). */
export function farmTeamOf(pets: Mon[], day: number, extra: (m: Mon) => number = () => 0): FarmTeam {
  const t: FarmTeam = { n: {}, who: {}, ab: {}, friends: 0 };
  const list = [...pets].sort((a, b) => (b.friendship ?? 70) - (a.friendship ?? 70));
  for (const m of list) {
    const w: Who = { uid: m.uid, name: petName(m), sp: m.species };
    if (FARM_ABILITIES[m.ability]) (t.ab[m.ability] ??= []).push(w);
    const weight = m.ability === 'truant' ? (day % 2 ? 0 : 2) : 1;
    if (!weight) continue;
    for (const ty of species(m.species).types as JobType[]) {
      if (!JOBS[ty]) continue;
      const who = (t.who[ty] ??= []);
      if (who.length >= JOB_CAP) continue;
      who.push(w);
      t.n[ty] = Math.min(JOB_CAP * 1.2, (t.n[ty] ?? 0) + weight + extra(m));
      if (ty === 'Water' && (m.friendship ?? 70) >= FRIEND_AT) t.friends++;
    }
  }
  return t;
}
export const jobN = (t: FarmTeam, ty: JobType) => t.n[ty] ?? 0;
export const hasAb = (t: FarmTeam, a: string) => !!t.ab[a]?.length;

/** Awake at night (and dozing by day): Ghost / Dark types, night birds and bats, the sleepless abilities. */
const NIGHT_KINDS = new Set(['hoothoot', 'noctowl', 'noctowlpomona', 'zubat', 'golbat', 'crobat', 'woobat', 'swoobat', 'noibat', 'noivern', 'clefairy', 'clefable', 'cleffa', 'lunatone', 'venonat', 'venomoth', 'volbeat', 'illumise']);
export const nocturnal = (sp: string, ability = '') => NIGHT_KINDS.has(sp) || ability === 'insomnia' || ability === 'vitalspirit' || species(sp).types.some(t => t === 'Ghost' || t === 'Dark');
