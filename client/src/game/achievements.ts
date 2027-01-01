// 업적 (achievements) across all content. Each one is also a 칭호 (title: `TITLES[id]` in meta.ts) and a free card
// background (cardThemes.ts). Many come in tiers (동/은/금, some up to 백금): one `group`, `tier` 1..n, each a goal on the same
// `progress` value; a tier pays a little TP when earned (`TIER_TP`, meta.ts checkAchievements). Ids are kept forever (players
// hold them as titles); content that is gone keeps its achievement as `legacy` (shown only to those who have it).
// Progress reads existing records where they exist and `game/stats.ts` counters for the rest.
import { LEGEND_BOSSES, bossGroup } from './legend/list';
import { raidWins } from './raid/wins';
import type { Meta, Mon, Run } from './types';
import { REGION_IDS, REGIONS } from './regions';
import { statOf } from './stats';
import { GAMES, GAME_IDS, type GameId, PARTY_OPEN, TCG_OPEN } from './games/common';
import { levelOf } from './forgeLevel';
import { FISH } from './games/fishing';
import { clearedSongs, threeWays } from './games/rhythmRecords';
import { eul } from './battle/josa';
import { profLevel } from './skills';
const NORMAL_FISH = FISH.filter(f => !f.boss), BOSS_FISH = FISH.filter(f => f.boss && f.id !== 'boss_kyogre');
/** 찌리리공 골프: par by course (data/golf.json; a test compares them: the holes stay out of this file's bundle). */
export const GOLF_PAR: Record<string, number> = { park: 36, trail: 38, master: 38 };
/** Farm level from xp (game/skills.ts; home.ts's imports stay out of this file). */
const farmLvOf = (m: Meta) => (profLevel('farm', m.farm?.xp ?? 0));

export type AchCat = 'climb' | 'facility' | 'growth' | 'dex' | 'works' | 'home' | 'corner' | 'machine' | 'stocks';
export const ACH_CATS: [AchCat, string, string][] = [
  ['climb', '탑 등반', '🗼'], ['facility', '배틀 시설', '🏟'], ['growth', '대전 · 육성', '⚔'], ['dex', '도감 · 수집', '📕'],
  ['works', '부업', '⚒'], ['home', '마이 하우스', '🏡'], ['corner', '게임코너', '🎰'], ['machine', '게임기', '🎮'], ['stocks', '포켓 증권', '📈'],
];
export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  check: (meta: Meta, run?: Run) => boolean;
  cat?: AchCat;
  icon?: string;
  /** tiered achievements: the group's id and this one's tier (1 = 동) */
  group?: string;
  tier?: number;
  /** [now, goal] (now never above goal) */
  progress?: (meta: Meta) => [number, number];
  /** can't be earned any more (removed content): shown only to those who hold it */
  legacy?: boolean;
}
export const TIER_KO = ['', '동', '은', '금', '백금'];
export const TIER_COLOR = ['#8892a8', '#c07a3a', '#b8c4d4', '#f0c040', '#8fe0f0'];
/** TP paid when a tier is earned (by tier). */
export const TIER_TP = [0, 200, 500, 1500, 3000];
export const tierTp = (a: AchievementDef) => (a.tier ? TIER_TP[a.tier] ?? 0 : 0);

const clamp = (v: number, goal: number): [number, number] => [Math.max(0, Math.min(v, goal)), goal];
/** A single achievement with a numeric goal. */
function goal(id: string, name: string, desc: string, cat: AchCat, icon: string, value: (m: Meta) => number, n: number): AchievementDef {
  return { id, name, desc, cat, icon, check: m => value(m) >= n, progress: m => clamp(value(m), n) };
}
/** One tier group: `tiers` = [id, goal, name, desc], lowest first. `runValue` also lets a climb in progress count. */
function tiered(group: string, cat: AchCat, icon: string, value: (m: Meta) => number, tiers: [string, number, string, string][], runValue?: (r: Run) => number): AchievementDef[] {
  return tiers.map(([id, n, name, desc], i) => ({
    id, name, desc, cat, icon, group, tier: i + 1,
    check: (m: Meta, r?: Run) => value(m) >= n || (!!r && !!runValue && runValue(r) >= n),
    progress: (m: Meta) => clamp(value(m), n),
  }));
}

const allMons = (m: Meta): Mon[] => [...(m.storage?.mons ?? []), ...(m.storage?.ranch ?? [])].filter(x => x.trialDay === undefined);
const facSum = (m: Meta, k: 'total' | 'titles', id?: string) => Object.entries(m.facilities ?? {}).reduce((a, [key, r]) => (!id || key.split(':')[0] === id ? a + (r[k] ?? 0) : a), 0);
const facMax = (m: Meta, ids: string[], k: 'best' | 'floor') => Math.max(0, ...Object.entries(m.facilities ?? {}).filter(([key]) => ids.includes(key.split(':')[0]!)).map(([, r]) => r[k] ?? 0));
const fishCaught = (m: Meta) => Object.values(m.fishDex ?? {}).reduce((a, e) => a + e.n, 0);
const scouted = (m: Meta) => Math.max(statOf(m, 'scout'), allMons(m).filter(x => x.rec?.from === '스카우트').length);
/** Different bosses beaten (of one group of the boss list). */
const legendsBeaten = (m: Meta, group?: string) => LEGEND_BOSSES.filter(k => m.legend?.[k]?.n && (!group || bossGroup(k) === group)).length;
const CORNER_GAMES = GAME_IDS.filter(id => !GAMES[id].machine && id !== 'fishing');
const cornerRounds = (m: Meta) => CORNER_GAMES.filter(id => id !== 'cafe').reduce((a, id) => a + statOf(m, `play:${id}`), 0) + (m.corner?.spins ?? 0);
/** Every Game Corner table / arcade game: 50 rounds = 단골. */
const GAME_REGULAR = 50;
const SYM: [string, string, string][] = [['tower', '배틀타워', '타워'], ['house', '배틀하우스', '하우스'], ['factory', '배틀팩토리', '팩토리'], ['roulette', '배틀룰렛', '룰렛']];

export const ACHIEVEMENTS: AchievementDef[] = [
  // ---- 탑 등반
  ...tiered('stage', 'climb', '🗼', m => m.bestStage, [
    ['first-badge', 2, '첫 배지', '첫 번째 체육관 관장을 이긴다.'],
    ['half', 5, '탑의 중턱', '5스테이지에 도달한다.'],
    ['elite', 9, '사천왕의 문', '9스테이지에 도달한다.'],
  ], r => r.stage),
  ...tiered('champion', 'climb', '👑', m => m.clears, [
    ['champion', 1, '챔피언', '탑을 정복한다.'],
    ['champion-5', 5, '전설의 트레이너', '탑을 5번 정복한다.'],
    ['champion-20', 20, '탑의 수호자', '탑을 20번 정복한다.'],
  ]),
  ...tiered('asc', 'climb', '⛰', m => (m.ascensionCleared ?? -1), [
    ['asc-5', 5, '도전자', '승천 5를 정복한다.'],
    ['asc-10', 10, '등반가', '승천 10을 정복한다.'],
    ['asc-15', 15, '탑의 지배자', '승천 15를 정복한다.'],
    ['asc-20', 20, '천상의 트레이너', '승천 20을 정복한다. (이로치 확률 2%)'],
  ]),
  ...tiered('climbs', 'climb', '🧗', m => Math.max(statOf(m, 'climbRuns'), m.history?.length ?? 0), [
    ['climb-10', 10, '등반 입문', '탑 등반을 10번 마친다.'],
    ['climb-50', 50, '단골 등반가', '탑 등반을 50번 마친다.'],
    ['climb-200', 200, '탑에 사는 사람', '탑 등반을 200번 마친다.'],
  ]),
  { id: 'full-party', name: '든든한 동료들', desc: '한 번의 등반에서 파티 6마리를 채운다.', cat: 'climb', icon: '👥', check: (_m, r) => (r?.party.length ?? 0) >= 6 },
  { id: 'rich', name: '부자', desc: '한 번의 등반에서 상금 50,000원을 모은다.', cat: 'climb', icon: '💰', check: (_m, r) => (r?.money ?? 0) >= 50000 },
  { id: 'nuzlocke', name: '단 한 번의 기회', desc: '영구 사망 규칙으로 5스테이지에 도달한다.', cat: 'climb', icon: '💀', check: (_m, r) => !!r && r.options.faint === 'permadeath' && r.stage >= 5 },
  { id: 'solo', name: '단짝', desc: '파티 1마리로 3스테이지에 도달한다.', cat: 'climb', icon: '🤝', check: (_m, r) => !!r && r.party.length === 1 && r.stage >= 3 },
  { id: 'shiny', name: '반짝반짝', desc: '등반 중 색이 다른 포켓몬을 동료로 만든다.', cat: 'climb', icon: '✨', check: (_m, r) => !!r?.party.some(p => p.shiny) },

  // ---- 배틀 시설
  ...SYM.flatMap(([id, ko, short]) => [
    { id: `sym-${id}-s`, name: `${short}의 도전자`, desc: `${ko}에서 은 상징을 받는다.`, cat: 'facility' as const, icon: '🥈', check: (m: Meta) => [50, 100].some(l => m.facilities?.[`${id}:${l}`]?.silver) },
    { id: `sym-${id}-g`, name: `${short}의 정점`, desc: `${ko}에서 금 상징을 받는다.`, cat: 'facility' as const, icon: '🥇', check: (m: Meta) => [50, 100].some(l => m.facilities?.[`${id}:${l}`]?.gold) },
  ]),
  ...tiered('facwins', 'facility', '🏟', m => facSum(m, 'total'), [
    ['fac-50', 50, '시설 단골', '배틀 시설에서 모두 50번 이긴다.'],
    ['fac-300', 300, '프론티어 베테랑', '배틀 시설에서 모두 300번 이긴다.'],
    ['fac-1000', 1000, '프론티어의 주인', '배틀 시설에서 모두 1,000번 이긴다.'],
  ]),
  ...tiered('streak', 'facility', '🔥', m => facMax(m, ['tower', 'house', 'factory', 'roulette'], 'best'), [
    ['streak-20', 20, '연승 행진', '배틀타워·하우스·팩토리·룰렛 중 한 곳에서 20연승한다.'],
    ['streak-50', 50, '불패의 기세', '배틀타워·하우스·팩토리·룰렛 중 한 곳에서 50연승한다.'],
    ['streak-100', 100, '백연승의 전설', '배틀타워·하우스·팩토리·룰렛 중 한 곳에서 100연승한다.'],
  ]),
  ...tiered('adversity', 'facility', '🌑', m => facMax(m, ['adversity'], 'floor'), [
    ['adv-10', 10, '난관 입문', '하나의 난관에서 10층에 도달한다.'],
    ['adv-30', 30, '난관 돌파자', '하나의 난관에서 30층에 도달한다.'],
    ['adv-60', 60, '난관의 끝을 본 자', '하나의 난관에서 60층에 도달한다.'],
  ]),
  ...tiered('pwt', 'facility', '🌏', m => facSum(m, 'titles', 'pwt'), [
    ['pwt-1', 1, '월드 챔피언', '포켓몬 월드 토너먼트에서 우승한다.'],
    ['pwt-10', 10, '전설의 챔피언', '포켓몬 월드 토너먼트에서 10번 우승한다.'],
  ]),
  ...tiered('luck', 'facility', '🎲', m => facSum(m, 'titles', 'luck'), [
    ['luck-1', 1, '행운의 주인공', '완전 운빨 대전에서 우승한다.'],
    ['luck-10', 10, '운명의 지배자', '완전 운빨 대전에서 10번 우승한다.'],
  ]),
  goal('luckach-10', '행운 수집가', '완전 운빨 대전 업적을 10개 달성한다.', 'facility', '🍀', m => m.luckAch?.got.length ?? 0, 10),

  // ---- 대전 · 육성
  ...tiered('pvp', 'growth', '⚔', m => m.pvp?.wins ?? 0, [
    ['pvp-1', 1, '실전 데뷔', 'PvP 배틀에서 이긴다.'],
    ['pvp-10', 10, '대전의 강자', 'PvP 배틀에서 10번 이긴다.'],
    ['pvp-50', 50, '라이벌 사냥꾼', 'PvP 배틀에서 50번 이긴다.'],
  ]),
  ...tiered('partner', 'growth', '💪', m => Math.max(0, ...allMons(m).map(x => x.rec?.wins ?? 0)), [
    ['partner-10', 10, '믿음직한 파트너', '포켓몬 한 마리가 배틀 시설·PvP에서 10번 이긴다.'],
    ['partner-100', 100, '역전의 콤비', '포켓몬 한 마리가 배틀 시설·PvP에서 100번 이긴다.'],
    ['partner-300', 300, '전설의 콤비', '포켓몬 한 마리가 배틀 시설·PvP에서 300번 이긴다.'],
  ]),
  goal('ribbon-50', '리본 애호가', '박스와 목장 포켓몬의 리본을 모두 50개 모은다.', 'growth', '🎀', m => allMons(m).reduce((a, x) => a + (x.ribbons?.length ?? 0), 0), 50),
  ...tiered('box', 'growth', '📦', m => allMons(m).length, [
    ['box-30', 30, '박스 관리인', '박스와 목장에 포켓몬 30마리를 모은다.'],
    ['box-100', 100, '목장 주인', '박스와 목장에 포켓몬 100마리를 모은다.'],
  ]),
  goal('trained-6', '육성의 달인', '능력 포인트 66개를 다 쓴 포켓몬 6마리를 키운다.', 'growth', '🏋', m => allMons(m).filter(x => (x.spBought ?? 0) >= 66).length, 6),

  // ---- 도감 · 수집
  ...tiered('dex', 'dex', '📕', m => m.caught.length, [
    ['dex-10', 10, '도감 초보', '포켓몬 10종을 잡는다.'],
    ['dex-50', 50, '도감 수집가', '포켓몬 50종을 잡는다.'],
    ['dex-150', 150, '도감 박사', '포켓몬 150종을 잡는다.'],
    ['dex-500', 500, '포켓몬 마스터', '포켓몬 500종을 잡는다.'],
  ]),
  // Dex milestones (claimed on the dex screen).
  ...REGION_IDS.map(r => ({ id: `dex-${r}`, name: `${REGIONS[r].name} 박사`, desc: `${REGIONS[r].name} 도감 완성 보상을 받는다.`, cat: 'dex' as const, icon: '🗺', check: (m: Meta) => (m.dexClaims ?? []).includes(`${r}:100`) })),
  { id: 'shiny-10', name: '빛의 수집가', desc: '이로치 도감 10종 보상을 받는다.', cat: 'dex', icon: '✨', check: m => (m.dexClaims ?? []).includes('shiny:10'), progress: m => clamp(m.shinyDex?.length ?? 0, 10) },
  { id: 'shiny-100', name: '빛의 주인', desc: '이로치 도감 100종 보상을 받는다.', cat: 'dex', icon: '🌟', check: m => (m.dexClaims ?? []).includes('shiny:100'), progress: m => clamp(m.shinyDex?.length ?? 0, 100) },
  ...tiered('odd', 'dex', '🤪', m => Object.keys(m.oddDex ?? {}).length, [
    ['odd-5', 5, '수상한 조합', '기묘한 조합 도감에 5개를 기록한다.'],
    ['odd-20', 20, '조합 연구가', '기묘한 조합 도감에 20개를 기록한다.'],
    ['odd-50', 50, '기묘함의 대가', '기묘한 조합 도감에 50개를 기록한다.'],
  ]),
  { id: 'egg-move', name: '유전의 힘', desc: '키우미집에서 알을 부화시켰다. (지금은 얻을 수 없는 업적)', cat: 'dex', icon: '🥚', legacy: true, check: m => (m.storage?.mons ?? []).some(x => !!x.rec?.from?.includes('알')) },

  // ---- 부업: 스카우트, 대장간, 지하 발굴장, 낚시터, 퀴즈
  ...tiered('scout', 'works', '📝', scouted, [
    ['scout-1', 1, '첫 영입', '스카우트에서 포켓몬을 영입한다.'],
    ['scout-10', 10, '스카우터', '스카우트에서 포켓몬 10마리를 영입한다.'],
    ['scout-50', 50, '명스카우터', '스카우트에서 포켓몬 50마리를 영입한다.'],
  ]),
  goal('scout-shiny', '빛나는 영입', '스카우트에서 색이 다른 포켓몬을 영입한다.', 'works', '🌟', m => Math.max(statOf(m, 'scoutShiny'), allMons(m).filter(x => x.shiny && x.rec?.from === '스카우트').length), 1),
  // 화산 온천 (game/spa.ts)
  goal('spa-10', '온천 애호가', '불꽃산 온천에 포켓몬을 10번 데려간다.', 'growth', '♨', m => statOf(m, 'spa'), 10),
  // 해저 (game/seaLife.ts)
  goal('dive-1', '첫 잠수', '물빛 해변이나 외딴 섬에서 바닷속으로 잠수한다.', 'dex', '🤿', m => statOf(m, 'dive'), 1),
  goal('dive-find', '바닷속 보물 사냥꾼', '해저 · 해구 · 가라앉은 배의 보물을 30개 찾는다.', 'dex', '🐚', m => statOf(m, 'seafind'), 30),
  // 야생 포획 (game/catch.ts)
  ...tiered('catch', 'dex', '🎯', m => Math.max(statOf(m, 'catch'), allMons(m).filter(x => x.rec?.from === '야생 포획').length), [
    ['catch-1', 1, '첫 포획', '광장 · 해변 · 발굴장에 찾아온 포켓몬을 잡는다.'],
    ['catch-10', 10, '야외 포획꾼', '야외에서 포켓몬 10마리를 잡는다.'],
    ['catch-50', 50, '포획 명인', '야외에서 포켓몬 50마리를 잡는다.'],
  ]),
  // 레이드 (game/raid/reward.ts)
  ...tiered('raid', 'dex', '🔮', raidWins, [
    ['raid-1', 1, '첫 레이드', '레이드 존에서 이긴다.'],
    ['raid-25', 25, '든든한 동료', '레이드에서 25번 이긴다.'],
    ['raid-100', 100, '레이드의 기둥', '레이드에서 100번 이긴다.'],
  ]),
  ...tiered('raidKinds', 'dex', '📖', m => Object.keys(m.raid?.won ?? {}).length, [
    ['raid-kinds-20', 20, '빛기둥 순례자', '서로 다른 포켓몬 20종의 레이드에서 이긴다.'],
    ['raid-kinds-100', 100, '선돌이 기억하는 이름', '서로 다른 포켓몬 100종의 레이드에서 이긴다.'],
    ['raid-kinds-300', 300, '모든 빛기둥 너머로', '서로 다른 포켓몬 300종의 레이드에서 이긴다.'],
  ]),
  goal('raid-hard', '강적을 넘어서', '강적 레이드에서 20번 이긴다.', 'dex', '🔥', m => m.raid?.by?.h ?? 0, 20),
  goal('raid-6', '여섯 개의 별', '6성 레이드에서 이긴다.', 'dex', '🌟', m => m.raid?.by?.['6'] ?? 0, 1),
  goal('raid-7', '일곱 개의 별', '7성 레이드에서 이긴다.', 'dex', '🌠', m => m.raid?.by?.['7'] ?? 0, 1),
  goal('raid-friend', '함께라면', '다른 플레이어와 함께한 레이드에서 10번 이긴다.', 'dex', '🤝', m => m.raid?.by?.on ?? 0, 10),
  goal('legend-1', '전설에 맞선 자', '전설 보스전에서 이긴다.', 'dex', '🌋', m => statOf(m, 'legend'), 1),
  goal('legend-clean', '한 번도 닿지 않았다', '전설 보스전에서 한 번도 맞지 않고 이긴다.', 'dex', '🌋', m => statOf(m, 'legendClean'), 1),
  goal('legend-3', '대지, 바다, 그리고 최강', '그란돈, 가이오가, 뮤츠의 보스전에서 모두 이긴다.', 'dex', '🌋', m => ['groudon', 'kyogre', 'mewtwo'].filter(x => m.legend?.[x]?.n).length, 3),
  ...tiered('legendDex', 'dex', '🐉', legendsBeaten, [
    ['legend-10', 10, '전설을 뒤쫓는 자', '서로 다른 보스 10마리의 보스전에서 이긴다.'],
    ['legend-50', 50, '전설과 나란히 선 자', '서로 다른 보스 50마리의 보스전에서 이긴다.'],
    ['legend-all', LEGEND_BOSSES.length, '살아 있는 전설', `모든 보스 ${LEGEND_BOSSES.length}마리의 보스전에서 이긴다.`],
  ]),
  goal('legend-ub', '울트라홀의 끝', '울트라비스트 11마리의 보스전에서 모두 이긴다.', 'dex', '🌌', m => legendsBeaten(m, '울트라비스트'), 11),
  goal('legend-paradox', '과거와 미래를 잇다', '패러독스 포켓몬 20마리의 보스전에서 모두 이긴다.', 'dex', '⏳', m => legendsBeaten(m, '패러독스'), 20),
  goal('catch-legend', '전설을 손에', '야외에 나타난 전설의 포켓몬을 잡는다.', 'dex', '👑', m => statOf(m, 'catchLegend'), 1),
  goal('catch-alpha', '우두머리 사냥꾼', '배틀에서 이긴 우두머리 포켓몬을 잡는다.', 'dex', '🔴', m => Math.max(statOf(m, 'catchAlpha'), allMons(m).filter(x => x.alpha).length), 1),
  goal('catch-shiny', '빛나는 포획', '야외에서 색이 다른 포켓몬을 잡는다.', 'dex', '💫', m => Math.max(statOf(m, 'catchShiny'), allMons(m).filter(x => x.shiny && x.rec?.from === '야생 포획').length), 1),
  // (goal = the rank's place in forge.ts LEVEL_NAME, counted from 1)
  ...tiered('smith', 'works', '🔨', m => (m.works?.forge ? levelOf(m.works.forge.xp) + 1 : 0), [
    ['smith-3', 3, '견습 대장장이', '대장장이 레벨 3이 된다.'],
    ['smith-6', 6, '숙련 대장장이', '대장장이 레벨 6이 된다.'],
    ['smith-10', 10, '투발의 후계자', '대장장이 레벨 10이 된다.'],
    ['smith-20', 20, '천하제일 대장장이', '대장장이 레벨 20이 된다.'],
  ]),
  ...tiered('miner-lv', 'works', '⛏', m => profLevel('miner', m.works?.mine?.xp ?? 0), [
    ['miner-5', 5, '숙련 광부', '채광 레벨 5가 된다.'],
    ['miner-10', 10, '지하의 달인', '채광 레벨 10이 된다.'],
    ['miner-20', 20, '전설의 광부', '채광 레벨 20이 된다.'],
  ]),
  ...tiered('angler-lv', 'works', '🎣', m => profLevel('angler', m.angler?.xp ?? 0), [
    ['angler-5', 5, '연못지기', '낚시 레벨 5가 된다.'],
    ['angler-10', 10, '낚시의 왕', '낚시 레벨 10이 된다.'],
    ['angler-20', 20, '해신의 낚시꾼', '낚시 레벨 20이 된다.'],
  ]),
  ...tiered('forge', 'works', '⚒', m => statOf(m, 'forge'), [
    ['forge-10', 10, '망치질 입문', '대장간에서 물건 10개를 만든다.'],
    ['forge-50', 50, '단조의 리듬', '대장간에서 물건 50개를 만든다.'],
    ['forge-200', 200, '불과 망치의 장인', '대장간에서 물건 200개를 만든다.'],
  ]),
  goal('forge-top', '명품 제작자', '대장간에서 명품 등급을 만든다.', 'works', '💎', m => statOf(m, 'forgeTop'), 1),
  // 걸작 (game/masterpiece.ts; read straight from the save so this file never loads the recipes) · 원석 감정 (game/appraise.ts)
  goal('master-1', '걸작의 탄생', '사설 대장간에서 걸작을 처음 완성한다.', 'works', '🏆', m => Object.values(m.works?.forge?.master?.made ?? {}).reduce((a, n) => a + (n ?? 0), 0), 1),
  goal('master-all', '전설의 명장', '걸작 네 가지(명검 · 강철 대방패 · 청동 수호상 · 황금 왕관)를 모두 완성한다.', 'works', '👑', m => Object.values(m.works?.forge?.master?.made ?? {}).filter(n => (n ?? 0) > 0).length, 4),
  goal('master-top', '불멸의 걸작', '명품 등급의 걸작을 완성한다.', 'works', '🌟', m => (Object.values(m.works?.forge?.master?.best ?? {}).some(g => (g ?? -1) >= 3) ? 1 : 0), 1),
  ...tiered('appraise', 'works', '🪨', m => statOf(m, 'appraise'), [
    ['appraise-10', 10, '원석 감정 입문', '원석을 10개 감정한다.'],
    ['appraise-100', 100, '원석 감정사', '원석을 100개 감정한다.'],
  ]),
  goal('orders-30', '광장의 단골 대장간', '대장간 의뢰(주문·수리)를 30번 해낸다.', 'works', '📜', m => statOf(m, 'orders'), 30),
  ...tiered('dig', 'works', '⛏', m => m.works?.dig?.count ?? 0, [
    ['dig-10', 10, '발굴 입문', '지하 발굴장에서 벽 10곳을 판다.'],
    ['dig-50', 50, '지하의 탐험가', '지하 발굴장에서 벽 50곳을 판다.'],
    ['dig-200', 200, '발굴왕', '지하 발굴장에서 벽 200곳을 판다.'],
  ]),
  ...tiered('vein', 'works', '🪨', m => m.works?.mine?.veins ?? 0, [
    ['vein-10', 10, '광부', '광맥 10곳을 캔다.'],
    ['vein-50', 50, '광맥 사냥꾼', '광맥 50곳을 캔다.'],
    ['vein-200', 200, '광산의 주인', '광맥 200곳을 캔다.'],
  ]),
  ...tiered('fish', 'works', '🎣', fishCaught, [
    ['fish-10', 10, '낚시 초보', '낚시터에서 포켓몬 10마리를 낚는다.'],
    ['fish-50', 50, '낚시 애호가', '낚시터에서 포켓몬 50마리를 낚는다.'],
    ['fish-200', 200, '낚시왕', '낚시터에서 포켓몬 200마리를 낚는다.'],
  ]),
  goal('fish-all', '연못 박사', '낚시로 만나는 포켓몬을 모든 종류 낚는다. (주인 제외)', 'works', '🐟', m => NORMAL_FISH.filter(f => (m.fishDex?.[f.id]?.n ?? 0) > 0).length, NORMAL_FISH.length),
  goal('fish-boss', '물의 주인들', '호수 · 강 · 바다의 주인을 모두 낚는다. (가이오가 제외)', 'works', '🐉', m => BOSS_FISH.filter(f => (m.fishDex?.[f.id]?.n ?? 0) > 0).length, BOSS_FISH.length),
  goal('fish-kyogre', '바다의 화신', '폭풍우 치는 날 가이오가를 낚는다.', 'works', '🌊', m => m.fishDex?.boss_kyogre?.n ?? 0, 1),
  goal('fish-shiny', '빛나는 월척', '낚시터에서 색이 다른 포켓몬을 낚는다.', 'works', '🌈', m => Object.values(m.fishDex ?? {}).filter(e => e.shiny).length, 1),
  ...tiered('quiz', 'works', '❓', m => statOf(m, 'quiz'), [
    ['quiz-50', 50, '퀴즈 입문', '포켓몬 퀴즈를 50번 맞힌다.'],
    ['quiz-300', 300, '퀴즈 달인', '포켓몬 퀴즈를 300번 맞힌다.'],
    ['quiz-1000', 1000, '걸어 다니는 도감', '포켓몬 퀴즈를 1,000번 맞힌다.'],
  ]),
  goal('quiz-streak-20', '막힘없는 정답', '포켓몬 퀴즈를 20번 연속으로 맞힌다.', 'works', '💡', m => m.quiz?.best ?? 0, 20),

  // ---- 마이 하우스 (game/home.ts) · 고스트 배틀
  ...tiered('harvest', 'home', '🌱', m => statOf(m, 'harvest'), [
    ['harvest-50', 50, '새내기 농부', '마이 하우스의 밭에서 작물을 50번 거둔다.'],
    ['harvest-500', 500, '부지런한 농부', '마이 하우스의 밭에서 작물을 500번 거둔다.'],
    ['harvest-3000', 3000, '풍년의 주인', '마이 하우스의 밭에서 작물을 3,000번 거둔다.'],
  ]),
  ...tiered('shipped', 'home', '📦', m => statOf(m, 'shipTp'), [
    ['ship-10k', 10000, '펠리퍼의 단골', '펠리퍼 택배로 모두 10,000 TP어치를 보낸다.'],
    ['ship-100k', 100000, '농장 경영인', '펠리퍼 택배로 모두 100,000 TP어치를 보낸다.'],
    ['ship-1m', 1000000, '농업 재벌', '펠리퍼 택배로 모두 1,000,000 TP어치를 보낸다.'],
  ]),
  goal('farm-10', '재배의 달인', '농사 레벨 10이 된다.', 'home', '🧑\u200d🌾', m => farmLvOf(m), 10),
  goal('farm-20', '전설의 농부', '농사 레벨 20이 된다.', 'home', '🌾', m => farmLvOf(m), 20),
  ...([goal('farm-30', '대농장의 주인', '농사 레벨 30이 된다.', 'home', '🚜', m => farmLvOf(m), 30), goal('farm-zones', '여덟 구역의 주인', '농사 구역 8곳을 모두 연다.', 'home', '🗺️', m => m.farm?.zones ?? 0, 8), goal('farm-prism', '무지갯빛 수확', '프리즘별 작물로 새 품종을 만든다.', 'home', '💎', m => m.farm?.vars.length ?? 0, 1), goal('farm-gen5', '품종 연구가', '5세대 품종을 만든다.', 'home', '🧬', m => Math.max(0, ...(m.farm?.vars ?? []).map(v => v.gen)), 5)]),
  { id: 'house-3', name: '비밀기지의 주인', desc: '집을 「비밀기지」까지 늘렸다. (지금은 얻을 수 없는 업적)', cat: 'home', icon: '🌳', legacy: true, check: () => false },
  goal('house-2', '2층집의 주인', '집을 「2층집」까지 늘린다.', 'home', '🏡', m => m.home?.level ?? 0, 2),
  goal('home-pets', '북적이는 집', '집에 포켓몬 6마리를 풀어 둔다.', 'home', '🐾', m => (m.farm?.crew.length) ?? 0, 6),
  goal('home-decor', '인형 수집가', '가구와 인형을 20개 놓는다.', 'home', '🧸', m => m.home?.placed.length ?? 0, 20),
  ...tiered('cafe', 'home', '☕', m => statOf(m, 'play:cafe'), [
    ['cafe-10', 10, '카페 아르바이트', '포켓몬 카페를 10번 연다.'],
    ['cafe-100', 100, '카페 사장님', '포켓몬 카페를 100번 연다.'],
  ]),
  ...tiered('ghost', 'growth', '👻', m => m.ghost?.wins ?? 0, [
    ['ghost-10', 10, '고스트 사냥꾼', '고스트 배틀에서 10번 이긴다.'],
    ['ghost-100', 100, '유령 퇴치 전문가', '고스트 배틀에서 100번 이긴다.'],
    ['ghost-500', 500, '저승의 지배자', '고스트 배틀에서 500번 이긴다.'],
  ]),

  // ---- 게임코너
  { id: 'slots-100', name: '게임코너 단골', desc: '슬롯머신을 100번 돌린다.', cat: 'corner', icon: '🎰', check: m => (m.corner?.spins ?? 0) >= 100, progress: m => clamp(m.corner?.spins ?? 0, 100) },
  { id: 'jackpot', name: '잭팟!', desc: '슬롯머신에서 7 7 7을 맞춘다.', cat: 'corner', icon: '7️⃣', check: m => (m.corner?.jackpots ?? 0) >= 1 },
  ...tiered('corner', 'corner', '🎟', cornerRounds, [
    ['corner-100', 100, '게임코너 손님', '게임코너에서 모두 100판을 한다. (슬롯 포함)'],
    ['corner-500', 500, '게임코너 VIP', '게임코너에서 모두 500판을 한다. (슬롯 포함)'],
    ['corner-2000', 2000, '게임코너의 전설', '게임코너에서 모두 2,000판을 한다. (슬롯 포함)'],
  ]),
  ...tiered('bigwin', 'corner', '💥', m => statOf(m, 'bigwin'), [
    ['bigwin-1', 1, '대박!', '게임 한 판에서 5,000 TP 이상을 딴다.'],
    ['bigwin-10', 10, '대박 행진', '게임 한 판에서 5,000 TP 이상을 10번 딴다.'],
    ['bigwin-50', 50, '하우스의 천적', '게임 한 판에서 5,000 TP 이상을 50번 딴다.'],
  ]),
  ...CORNER_GAMES.map(id => goal(`play-${id}`, `${GAMES[id].name} 단골`, `${eul(GAMES[id].name)} ${GAME_REGULAR}판 한다.`, 'corner', GAMES[id].icon, m => statOf(m, `play:${id}`), GAME_REGULAR)),
  goal('voltorb-30', '볼토리 마스터', '볼토리 뒤집기 판을 30번 클리어한다.', 'corner', '⚡', m => statOf(m, 'clear:voltorb'), 30),

  // ---- 게임기
  ...tiered('picross', 'machine', '🧩', m => statOf(m, 'clear:picross'), [
    ['picross-10', 10, '피크로스 입문', '포켓몬 피크로스를 10개 완성한다.'],
    ['picross-50', 50, '네모 칸의 장인', '포켓몬 피크로스를 50개 완성한다.'],
    ['picross-200', 200, '피크로스 마스터', '포켓몬 피크로스를 200개 완성한다.'],
  ]),
  goal('shuffle-30', '셔플 고수', '포켓몬 셔플을 30번 클리어한다.', 'machine', '🔷', m => statOf(m, 'clear:shuffle'), 30),
  goal('pleague-5', '퍼즐 도전자', '포켓몬 퍼즐리그 스타디움에서 독수까지 이긴다.', 'machine', '🧩', m => m.pleague?.stage ?? 0, 5),
  goal('pleague-10', '퍼즐리그 챔피언', '포켓몬 퍼즐리그 스타디움에서 뮤츠를 이긴다.', 'machine', '🧩', m => m.pleague?.stage ?? 0, 10),
  goal('pleague-chain', '연쇄의 달인', '포켓몬 퍼즐리그에서 5연쇄를 만든다.', 'machine', '🧩', m => m.pleague?.chain ?? 0, 5),
  goal('shaft-10', '갱도의 첫 문', '깊은 갱도 10층에 닿는다.', 'works', '🪜', m => m.shaft?.deep ?? 0, 10),
  goal('shaft-20', '얼어붙은 숨결', '깊은 갱도 20층에 닿는다.', 'works', '🧊', m => m.shaft?.deep ?? 0, 20),
  goal('shaft-30', '불의 심장으로', '깊은 갱도 30층에 닿는다.', 'works', '🌋', m => m.shaft?.deep ?? 0, 30),
  goal('shaft-40', '가장 깊은 곳', '깊은 갱도 40층의 우두머리를 이긴다.', 'works', '💎', m => (m.shaft?.boss ?? []).includes(4) ? 1 : 0, 1),
  goal('shaft-rocks', '바위 천 개', '깊은 갱도에서 바위와 광맥을 1,000개 깬다.', 'works', '⛏', m => m.shaft?.rocks ?? 0, 1000),
  ...(TCG_OPEN ? [
  goal('tcg-1', '첫 승부', '포켓몬 카드 배틀에서 도전 상대 한 명을 이긴다.', 'corner', '🎴', m => m.tcg?.wins?.length ?? 0, 1),
  goal('tcg-6', '카드의 고수', '포켓몬 카드 배틀에서 도전 상대 여섯 명을 이긴다.', 'corner', '🎴', m => m.tcg?.wins?.length ?? 0, 6),
  goal('tcg-12', '카드 마스터', '포켓몬 카드 배틀의 도전 상대 열두 명을 모두 이긴다.', 'corner', '🎴', m => m.tcg?.wins?.filter(w => !w.includes(':')).length ?? 0, 12),
  goal('tcg-pomona', '포모나의 결투가', '포켓몬 카드 배틀에서 포모나팩의 도전 상대 네 명을 모두 이긴다.', 'corner', '🎴', m => m.tcg?.wins?.filter(w => w.startsWith('p:')).length ?? 0, 4),
  goal('tcg-form', '천의 모습', '포켓몬 카드 배틀에서 폼체인지팩의 도전 상대 네 명을 모두 이긴다.', 'corner', '🎴', m => m.tcg?.wins?.filter(w => w.startsWith('f:')).length ?? 0, 4),
  goal('tcg-alola', '섬 순례자', '포켓몬 카드 배틀에서 알로라팩의 도전 상대 네 명을 모두 이긴다.', 'corner', '🎴', m => m.tcg?.wins?.filter(w => w.startsWith('a:')).length ?? 0, 4),
  goal('tcg-galar', '챔피언 타임', '포켓몬 카드 배틀에서 가라르팩의 도전 상대 네 명을 모두 이긴다.', 'corner', '🎴', m => m.tcg?.wins?.filter(w => w.startsWith('g:')).length ?? 0, 4),
  goal('tcg-hisui', '히스이의 조사단원', '포켓몬 카드 배틀에서 히스이팩의 도전 상대 네 명을 모두 이긴다.', 'corner', '🎴', m => m.tcg?.wins?.filter(w => w.startsWith('h:')).length ?? 0, 4),
  goal('tcg-paldea', '팔데아의 챔피언 랭크', '포켓몬 카드 배틀에서 팔데아팩의 도전 상대 네 명을 모두 이긴다.', 'corner', '🎴', m => m.tcg?.wins?.filter(w => w.startsWith('l:')).length ?? 0, 4),
  goal('tcg-evil', '조직을 무너뜨린 아이', '포켓몬 카드 배틀에서 악의 조직팩의 도전 상대 네 명을 모두 이긴다.', 'corner', '🎴', m => m.tcg?.wins?.filter(w => w.startsWith('e:')).length ?? 0, 4),
  goal('tcg-win', '백 번의 승부', '포켓몬 카드 배틀에서 100번 이긴다.', 'corner', '🎴', m => statOf(m, 'tcg:win'), 100),
  goal('tcg-draft', '즉석의 달인', '포켓몬 카드 배틀의 골라 뽑아 대전에서 한 번에 일곱 번 이긴다.', 'corner', '🎴', m => m.tcg?.draft ?? 0, 7),
  goal('tcg-pack', '팩 뜯는 재미', '카드 팩을 50개 연다.', 'corner', '🎴', m => statOf(m, 'tcg:pack'), 50),
  ] : []),
  goal('rhythm-1', '첫 무대', '포켓몬 리듬 스테이지에서 한 곡을 클리어한다.', 'machine', '🎵', m => clearedSongs(m), 1),
  goal('rhythm-20', '스무 곡의 주인공', '포켓몬 리듬 스테이지에서 스무 곡을 클리어한다.', 'machine', '🎵', m => clearedSongs(m), 20),
  goal('rhythm-all', '무대의 전설', '포켓몬 리듬 스테이지에서 스무 곡을 세 난이도 모두 클리어한다.', 'machine', '🎵', m => threeWays(m), 20),
  goal('rhythm-80', '여든 곡의 무대', '포켓몬 리듬 스테이지의 여든 곡을 모두 클리어한다.', 'machine', '🎵', m => clearedSongs(m), 80),
  goal('rhythm-full', '한 음도 놓치지 않고', '포켓몬 리듬 스테이지에서 풀 콤보를 한다.', 'machine', '🎵', m => statOf(m, 'rhythm:full'), 1),
  goal('hide-all', '눈썰미의 달인', '메타몽 숨바꼭질을 혼자 하며 메타몽 여섯을 모두 찾는다.', 'machine', '🫠', m => statOf(m, 'clear:hide'), 1),
  goal('hide-100', '도망칠 곳은 없다', '메타몽 숨바꼭질을 혼자 하며 100점을 넘긴다.', 'machine', '🫠', m => m.hide?.best ?? 0, 100),
  goal('sketch-700', '루브도의 눈', '루브도의 그림 맞히기 한 판에서 700점을 넘긴다.', 'machine', '🎨', m => statOf(m, 'clear:sketch'), 1),
  goal('golf-par', '기준 타수의 벽', '찌리리공 골프의 한 코스를 기준 타수 안에 돈다.', 'machine', '⛳', m => statOf(m, 'clear:golf'), 1),
  goal('golf-all', '그린의 지배자', '찌리리공 골프의 세 코스에서 모두 기준 타수 이하의 기록을 세운다.', 'machine', '⛳', m => Object.entries(GOLF_PAR).filter(([c, p]) => (m.golf?.best?.[c] ?? 99) <= p).length, 3),
  goal('golf-ace', '홀인원!', '찌리리공 골프에서 홀인원을 한다.', 'machine', '⛳', m => statOf(m, 'golf:ace'), 1),
  { id: 'td-all', name: '길목 지킴이', desc: '옛 포켓몬 타워 디펜스의 여덟 지도에서 모두 배틀을 이겼다. (지금은 얻을 수 없는 업적)', cat: 'machine', icon: '🏰', legacy: true, check: () => false },
  { id: 'td-hard', name: '철벽 수비', desc: '옛 포켓몬 타워 디펜스의 정예나 우두머리 배틀을 네 지도에서 이겼다. (지금은 얻을 수 없는 업적)', cat: 'machine', icon: '🏰', legacy: true, check: () => false },
  { id: 'td-endless', name: '끝없는 물결', desc: '옛 포켓몬 타워 디펜스 「끝없는 물결」에서 12번째 물결까지 막았다. (지금은 얻을 수 없는 업적)', cat: 'machine', icon: '🏰', legacy: true, check: () => false },
  { id: 'td-clear', name: '길 끝의 승리', desc: '옛 포켓몬 타워 디펜스 등반을 끝까지 마쳤다. (지금은 얻을 수 없는 업적)', cat: 'machine', icon: '🏰', legacy: true, check: () => false },
  goal('tdx-win', '세 층의 지휘관', '포켓몬 타워 디펜스에서 3층 끝의 우두머리를 막아 낸다.', 'machine', '🏰', m => m.td?.wins ?? 0, 1),
  goal('tdx-win5', '물러서지 않는 분대', '포켓몬 타워 디펜스를 다섯 번 끝까지 간다.', 'machine', '🏰', m => m.td?.wins ?? 0, 5),
  goal('tdx-diff5', '제약을 넘어서', '포켓몬 타워 디펜스를 난이도 5로 끝까지 간다.', 'machine', '🏰', m => m.td?.diff ?? 0, 6),
  goal('tdx-diff10', '마지막 방벽', '포켓몬 타워 디펜스를 난이도 10으로 끝까지 간다.', 'machine', '🏰', m => m.td?.diff ?? 0, 11),
  goal('tdx-ends', '모든 끝을 본 자', '포켓몬 타워 디펜스의 결말 넷을 모두 본다.', 'machine', '🏰', m => (m.td?.ends ?? []).length, 4),
  goal('tdx-relics', '소장품 수집가', '포켓몬 타워 디펜스에서 소장품 60종을 찾는다.', 'machine', '🏰', m => (m.td?.seen ?? []).length, 60),
  goal('tdx-kills', '길목의 폭풍', '포켓몬 타워 디펜스에서 적을 3,000마리 쓰러뜨린다.', 'machine', '🏰', m => m.td?.kills ?? 0, 3000),
  goal('maze-7', '숲의 속삭임', '시공의 미궁 첫 번째 구역의 우두머리를 이긴다.', 'machine', '🌀', m => m.maze?.best ?? 0, 7),
  goal('maze-21', '재 속을 걷는 자', '시공의 미궁 세 번째 구역의 우두머리를 이긴다.', 'machine', '🌀', m => m.maze?.best ?? 0, 21),
  goal('maze-clear', '시공을 넘어서', '시공의 미궁을 끝까지 통과한다.', 'machine', '🌀', m => m.maze?.clears ?? 0, 1),
  goal('maze-heroes', '여덟 개의 발자국', '서로 다른 포켓몬 여덟으로 시공의 미궁을 통과한다.', 'machine', '🌀', m => m.maze?.heroes?.length ?? 0, 8),
  goal('maze-top', '일그러짐의 끝', '시공의 미궁을 난이도 5로 통과한다.', 'machine', '🌀', m => statOf(m, 'maze:top'), 1),
  goal('maze-kills', '미궁의 폭풍', '시공의 미궁에서 적을 1,000마리 쓰러뜨린다.', 'machine', '🌀', m => m.maze?.kills ?? 0, 1000),
  goal('maze-duo', '등을 맡긴 사이', '친구와 둘이서 시공의 미궁을 통과한다.', 'machine', '🌀', m => m.maze?.duo ?? 0, 1),
  goal('maze-heroes-16', '열여섯 개의 발자국', '서로 다른 포켓몬 열여섯으로 시공의 미궁을 통과한다.', 'machine', '🌀', m => m.maze?.heroes?.length ?? 0, 16),
  goal('maze-deep', '끝 너머의 발자국', '끝없는 미궁에서 열네 번째 방까지 간다.', 'machine', '🌀', m => m.maze?.deep ?? 0, 14),
  goal('maze-dex', '미궁을 읽는 자', '미궁 도감에 200가지를 채운다.', 'machine', '🌀', m => m.maze?.dex?.length ?? 0, 200),
  ...(PARTY_OPEN ? [
  goal('party-1', '파티의 시작', '포켓몬 파티를 끝까지 한다.', 'machine', '🎉', m => m.party?.plays ?? 0, 1),
  goal('party-win', '파티의 주인공', '포켓몬 파티에서 10번 1등을 한다.', 'machine', '🎉', m => m.party?.wins ?? 0, 10),
  goal('party-boards', '말판 여행가', '포켓몬 파티의 말판 여섯 곳에서 모두 1등을 한다.', 'machine', '🗺️', m => Object.values(m.party?.board ?? {}).filter(b => b.w > 0).length, 6),
  goal('party-minis', '못 하는 게 없는 포켓몬', '포켓몬 파티의 미니게임 26가지에서 모두 1등을 한다.', 'machine', '🏅', m => Object.values(m.party?.mini ?? {}).filter(b => b.w > 0).length, 26),
  goal('party-ribbon', '리본 수집가', '포켓몬 파티에서 리본을 모두 100개 모은다.', 'machine', '🎀', m => m.party?.rib ?? 0, 100),
  goal('party-friends', '다 같이 놀자', '친구와 함께 포켓몬 파티를 10번 끝낸다.', 'machine', '🎈', m => m.party?.on ?? 0, 10),
  ] : []),
  goal('maze-finals', '전설을 넘은 자', '시공의 미궁에서 서로 다른 최종 보스 열 마리를 이긴다.', 'machine', '🌀', m => m.maze?.finals?.length ?? 0, 10),
  { id: 'dun-10', name: '숲을 지나', desc: '포켓몬 불가사의 던전 10층의 우두머리를 이겼다. (지금은 얻을 수 없는 업적)', cat: 'machine', icon: '🗺️', legacy: true, check: () => false },
  { id: 'dun-20', name: '수정 너머로', desc: '포켓몬 불가사의 던전 20층의 우두머리를 이겼다. (지금은 얻을 수 없는 업적)', cat: 'machine', icon: '🗺️', legacy: true, check: () => false },
  { id: 'dun-30', name: '하늘탑의 구조대', desc: '포켓몬 불가사의 던전 30층을 끝까지 올랐다. (지금은 얻을 수 없는 업적)', cat: 'machine', icon: '🗺️', legacy: true, check: () => false },
  { id: 'dun-friends', name: '던전의 벗', desc: '포켓몬 불가사의 던전에서 서로 다른 포켓몬 15종을 동료로 맞았다. (지금은 얻을 수 없는 업적)', cat: 'machine', icon: '🗺️', legacy: true, check: () => false },
  { id: 'td-asc', name: '험한 길의 수호자', desc: '옛 포켓몬 타워 디펜스 등반을 난이도 3에서 마쳤다. (지금은 얻을 수 없는 업적)', cat: 'machine', icon: '🏰', legacy: true, check: () => false },
  // 오토배틀: the game of eight trainers is gone (2026-12 remake); its two achievements stay with whoever holds them
  { id: 'auto-win', name: '오토배틀 우승자', desc: '여덟 트레이너가 겨루던 옛 포켓몬 오토배틀에서 우승했다. (지금은 얻을 수 없는 업적)', cat: 'machine', icon: '♟️', legacy: true, check: () => false },
  { id: 'auto-ultra', name: '팀 구성의 달인', desc: '옛 포켓몬 오토배틀 하이퍼볼급에서 우승했다. (지금은 얻을 수 없는 업적)', cat: 'machine', icon: '♟️', legacy: true, check: () => false },
  goal('auto-clear', '길목의 수호자', '포켓몬 오토배틀에서 열두 라운드를 모두 막아 낸다.', 'machine', '♟️', m => Object.values(m.auto?.clears ?? {}).reduce((a, b) => a + b, 0), 1),
  goal('auto-lv5', '노련한 지휘관', '포켓몬 오토배틀 난이도 5를 막아 낸다.', 'machine', '♟️', m => m.auto?.top ?? 0, 5),
  goal('auto-hidden', '유대의 끝', '포켓몬 오토배틀의 숨은 라운드를 막아 낸다.', 'machine', '♟️', m => m.auto?.hidden ?? 0, 1),
  goal('auto-dex', '유대 연구가', '포켓몬 오토배틀에서 서로 다른 유대 단계 30가지를 깨운다.', 'machine', '♟️', m => (m.auto?.dex ?? []).length, 30),
  goal('volley-10', '배구왕 피카츄', '피카츄 배구에서 10번 이긴다.', 'machine', '🏐', m => statOf(m, 'clear:volley'), 10),
  goal('athlon-30', '포켓슬론 선수', '포켓슬론에 30번 나간다.', 'machine', '🏅', m => statOf(m, 'play:athlon'), 30),

  // ---- 포켓 증권
  ...tiered('stock', 'stocks', '📈', m => m.corner?.profit ?? 0, [
    ['stock-100', 10000, '개미 투자자', '포켓 증권에서 누적 수익 10,000 TP를 낸다.'],
    ['stock-1000', 100000, '증권가의 큰손', '포켓 증권에서 누적 수익 100,000 TP를 낸다.'],
  ]),
  goal('trades-100', '바쁜 손', '포켓 증권에서 100번 거래한다.', 'stocks', '📊', m => m.market?.trades ?? 0, 100),
];

/** Old ids kept as they were (players may hold them as titles). */
export const OLD_IDS = ['first-badge', 'half', 'elite', 'champion', 'champion-5', 'dex-10', 'dex-50', 'dex-150', 'dex-500', 'full-party', 'rich', 'nuzlocke', 'solo', 'shiny',
  'asc-5', 'asc-10', 'asc-15', 'asc-20', 'egg-move', 'shiny-10', 'adv-30', 'pwt-1', 'pwt-10', 'luck-1', 'stock-100', 'stock-1000', 'slots-100', 'jackpot', 'shiny-100',
  ...SYM.flatMap(([id]) => [`sym-${id}-s`, `sym-${id}-g`]), ...REGION_IDS.map(r => `dex-${r}`)];

export const achDef = (id: string) => ACHIEVEMENTS.find(a => a.id === id);
/** The badge picture of an achievement (its icon; tiers get a medal ring in the UI). */
export const achIcon = (a: AchievementDef) => a.icon ?? '🏅';
/** The tiers of a group, lowest first. */
export const groupOf = (g: string) => ACHIEVEMENTS.filter(a => a.group === g);
export type { GameId };
