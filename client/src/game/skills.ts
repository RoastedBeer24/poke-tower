// 직업 기술 (owner's call, 2026-12 remake): six professions — 대장장이 / 채광 / 낚시 / 농사 / 탐험가 (owner's pick 8) / 요리사 (pick 16) — each with levels 1-20 from
// its own experience, one skill point per level past the first (19 in all), and a tree of three branches like the old
// smithy's: each rank costs a point, `req` = skills that need a rank first, `lv` = the profession level a skill opens at.
// The trees hold more ranks than there are points, so a player chooses. Resetting a tree costs RESET_TP.
// Experience stays where it always was (meta.works.forge.xp, meta.works.mine.xp, meta.angler.xp, meta.home.xp, meta.chef.xp);
// the learnt ranks live in meta.skills (saveSync: v max, each tree atomic). No imports from the feature modules, so
// achievements.ts and the trees' users can read it cheaply.
import type { Meta } from './types';
import { eul } from './battle/josa';
import { NEW_FARM } from './farm/flag';
import { FARM_XP } from './farm/levels';

/** 'farm' = the remade farm's profession (levels 1-30, its own experience `meta.farm.xp`); 'farmer' = the old farm's, shown until the remake is switched on. */
export type Prof = 'smith' | 'miner' | 'angler' | 'farmer' | 'farm' | 'explorer' | 'chef';
export const PROFS: Prof[] = ['smith', 'miner', 'angler', NEW_FARM ? 'farm' : 'farmer', 'explorer', 'chef'];
export const PROF_NAME: Record<Prof, string> = { smith: '대장장이', miner: '채광', angler: '낚시', farmer: '농사', farm: '농사', explorer: '탐험가', chef: '요리사' };
export const PROF_ICON: Record<Prof, string> = { smith: '🔨', miner: '⛏️', angler: '🎣', farmer: '🌱', farm: '🌱', explorer: '🧭', chef: '🍳' };
export const MAX_LEVEL = 20;
/** Levels a profession has. */
export const maxLevel = (p: Prof) => LEVEL_XP[p].length;
export const RESET_TP = 1000;

/** Experience needed for levels 1-20 (index = level - 1). The first ten steps are the old tables, so nobody loses a level. */
export const LEVEL_XP: Record<Prof, number[]> = {
  farm: FARM_XP,
  smith: [0, 3, 8, 15, 25, 38, 55, 75, 100, 130, 165, 205, 250, 300, 360, 430, 510, 600, 700, 820],
  miner: [0, 10, 25, 45, 70, 100, 140, 190, 250, 320, 400, 490, 590, 700, 820, 950, 1100, 1260, 1430, 1620],
  angler: [0, 20, 50, 100, 170, 260, 380, 530, 720, 950, 1200, 1480, 1800, 2150, 2550, 3000, 3500, 4050, 4650, 5300],
  farmer: [0, 30, 90, 200, 380, 650, 1050, 1600, 2400, 3500, 4800, 6300, 8000, 10000, 12500, 15500, 19000, 23000, 27500, 32500],
  explorer: [0, 15, 40, 80, 140, 220, 320, 450, 610, 800, 1020, 1270, 1550, 1860, 2200, 2580, 3000, 3460, 3960, 4500],
  chef: [0, 15, 40, 80, 140, 220, 320, 440, 590, 770, 980, 1220, 1480, 1770, 2090, 2440, 2820, 3240, 3700, 4200],
};
/** The profession's level (1-20) from experience. */
export const profLevel = (p: Prof, xp: number) => Math.max(1, LEVEL_XP[p].filter(t => xp >= t).length);
/** Experience at which the next level comes (undefined at 20). */
export const profNextAt = (p: Prof, xp: number) => LEVEL_XP[p].find(t => t > xp);
export const profLevelStart = (p: Prof, xp: number) => LEVEL_XP[p][profLevel(p, xp) - 1]!;

export const PROF_TITLES: Record<Prof, string[]> = {
  smith: ['견습', '풋내기', '일꾼', '장인', '명장', '고참 명장', '대장 명장', '불의 명인', '쇠의 달인', '전설의 대장장이',
    '쇠를 읽는 자', '불꽃 조련사', '모루의 주인', '강철 장인', '명검 장인', '쇠의 현자', '불과 쇠의 대가', '대장간의 별', '천하제일 대장장이', '투발의 후계자'],
  miner: ['초보 광부', '곡괭이 잡이', '갱도 일꾼', '광맥 탐색가', '숙련 광부', '발굴꾼', '보석 사냥꾼', '굴의 주인', '광산 명인', '지하의 달인',
    '바위를 읽는 자', '금맥 사냥꾼', '심층 탐사가', '고대 발굴가', '광산 장인', '대지의 현자', '광석의 대가', '지하 왕국의 별', '천하제일 광부', '전설의 광부'],
  angler: ['초보 낚시꾼', '물가 단골', '찌 읽는 사람', '손맛 아는 사람', '연못지기', '숙련 낚시꾼', '월척 사냥꾼', '물의 명인', '전설의 강태공', '낚시왕',
    '물결을 읽는 자', '바다의 단골', '심해 사냥꾼', '대어 장인', '폭풍의 낚시꾼', '물의 현자', '낚시의 대가', '바다의 별', '천하제일 강태공', '해신의 낚시꾼'],
  farmer: ['새내기 농부', '밭갈이', '씨앗 지기', '부지런한 농부', '텃밭 주인', '숙련 농부', '풍작 장인', '흙의 명인', '농장 경영자', '재배의 달인',
    '계절을 읽는 자', '들판의 주인', '수확 장인', '열매 박사', '농장 장인', '대지의 현자', '농사의 대가', '들녘의 별', '천하제일 농부', '전설의 농부'],
  farm: ['새내기 농부', '밭갈이', '씨앗 지기', '부지런한 농부', '텃밭 주인', '물길 지기', '숙련 농부', '일꾼 대장', '풍작 장인', '흙의 명인',
    '창고 지기', '계절을 읽는 자', '들판의 주인', '수확 장인', '농장 경영자', '열매 박사', '숙성 장인', '농장 장인', '재배의 달인', '대지의 현자',
    '농사의 대가', '품종 연구가', '들녘의 지휘자', '여덟 구역의 주인', '황금 들녘', '프리즘 농부', '들녘의 별', '대농장주', '천하제일 농부', '전설의 농부'],
  explorer: ['새내기 탐험가', '산책가', '발자국 읽는 사람', '들판의 관찰자', '야생 관찰가', '숙련 탐험가', '포획 장인', '숲의 친구', '우두머리 추적자', '탐험의 달인',
    '바람을 읽는 자', '야생의 벗', '전설 추적자', '지도 제작자', '탐험 장인', '대자연의 현자', '탐험의 대가', '미지의 별', '천하제일 탐험가', '전설의 탐험가'],
  chef: ['설거지 담당', '주방 보조', '재료 손질꾼', '견습 요리사', '동네 요리사', '숙련 요리사', '부주방장', '주방장', '맛의 탐구자', '요리의 달인',
    '향을 읽는 자', '단골 부르는 손', '소문난 요리사', '미식가의 벗', '요리 장인', '맛의 현자', '요리의 대가', '주방의 별', '천하제일 요리사', '전설의 요리사'],
};
export const profTitle = (p: Prof, xp: number) => PROF_TITLES[p][profLevel(p, xp) - 1]!;

/** `excl` = a skill of the same tree that rules this one out (and the other way round): learn one of the two. */
export interface SkillDef { id: string; name: string; desc: string; max: number; req?: string[]; lv?: number; excl?: string; /** one of the farm's four great skills: TOP_MAX of them at most */ top?: true }
export const TOP_MAX = 2;
export interface Branch { name: string; skills: SkillDef[] }

export const TREES: Record<Prof, Branch[]> = {
  smith: [
    { name: '불 다루기', skills: [
      { id: 'bellows', name: '풀무 숙련', desc: '꺼내기 좋은 쇠의 빛깔 구간이 단계마다 넓어진다.', max: 3 },
      { id: 'keepheat', name: '달군 쇠', desc: '모루 위에서 쇠가 단계마다 15% 느리게 식는다.', max: 2 },
      { id: 'quench', name: '단단한 담금질', desc: '담금질로 쇠가 단단해져, 만든 물건의 품질이 단계마다 3점 오른다.', max: 2 },
      { id: 'blaze', name: '불의 명인', desc: '풀무질로 쇠가 25% 빨리 달아오른다.', max: 1, req: ['bellows'], lv: 10 },
      { id: 'quenchmaster', name: '담금질의달인', desc: '명품이 나오면 25% 확률로 하나 더 나온다. (물건 · 지닌 물건 · 가구)', max: 1, req: ['quench'], lv: 15 },
    ] },
    { name: '망치와 숫돌', skills: [
      { id: 'steady', name: '안정된 손', desc: '망치질이 단계마다 12% 차분해져 맞히기 쉬워진다.', max: 2 },
      { id: 'eye', name: '매의 눈', desc: '조금 빗나간 망치질도 단계마다 더 넓게 제자리에 들어간다.', max: 2, req: ['steady'] },
      { id: 'whet', name: '고른 숫돌', desc: '숫돌에 대는 알맞은 힘의 폭이 단계마다 넓어진다.', max: 2 },
      { id: 'master', name: '명품의 손', desc: '명품 기준이 85점에서 단계마다 4점씩 내려간다.', max: 2, req: ['eye'], lv: 8 },
    ] },
    { name: '장사', skills: [
      { id: 'haggle', name: '흥정', desc: '가게에 파는 값이 단계마다 8% 오른다.', max: 3 },
      { id: 'regulars', name: '단골손님', desc: '가게가 단계마다 5% 더 비싸게 사 준다.', max: 2 },
      { id: 'word', name: '입소문', desc: '주문·수리 사례가 단계마다 12% 늘어난다.', max: 2, req: ['haggle'] },
      { id: 'discount', name: '도매 거래', desc: '재료를 단계마다 10% 싸게 산다.', max: 2 },
      { id: 'thrifty', name: '알뜰한 불', desc: '만들 때 단계마다 25% 확률로 석탄을 쓰지 않는다.', max: 2 },
      { id: 'bulk', name: '대량 단조', desc: '지닌 물건을 만들면 1개 더 나온다.', max: 1, req: ['thrifty'], lv: 10 },
    ] },
    { name: '명장의 길', skills: [
      { id: 'smithxp', name: '수련의 나날', desc: '대장장이 경험치를 단계마다 20% 더 얻는다.', max: 2 },
      { id: 'oresave', name: '광석 아끼기', desc: '만들 때 2개 이상 드는 광석(석탄 말고)을 종류마다 단계마다 8% 확률로 1개 덜 쓴다.', max: 2, lv: 6 },
      { id: 'boardpro', name: '의뢰 전문가', desc: '공용 의뢰의 사례가 단계마다 6% 늘어난다.', max: 2, lv: 8 },
      { id: 'artisan', name: '장인의 혼', desc: '모든 품질 기준이 5점 내려간다. (대상인과 함께 배울 수 없다)', max: 1, lv: 15, excl: 'tycoon' },
      { id: 'tycoon', name: '대상인', desc: '가게에 파는 값이 20%, 의뢰 사례가 10% 오른다. (장인의 혼과 함께 배울 수 없다)', max: 1, lv: 15, excl: 'artisan' },
    ] },
  ],
  miner: [
    { name: '광맥', skills: [
      { id: 'aim', name: '정확한 타격', desc: '광맥의 밝은 구간이 단계마다 8% 넓어진다.', max: 3 },
      { id: 'calm', name: '침착함', desc: '바늘이 단계마다 10% 느리게 움직이고 덜 빨라진다.', max: 2 },
      { id: 'tough', name: '단단한 곡괭이', desc: '광맥이 금이 단계마다 한 번 더 가야 무너진다(원래 세 번).', max: 2, req: ['aim'] },
      { id: 'haul', name: '광맥 감각', desc: '광맥을 끝까지 캐내면 마지막에 광석이 단계마다 1개 더 나온다.', max: 2 },
      { id: 'gold', name: '금맥 찾기', desc: '광맥에서 금광석이 나올 확률이 단계마다 50% 늘어난다.', max: 2, req: ['haul'], lv: 6 },
      { id: 'rhythm', name: '연타의 리듬', desc: '연속 타격 중에는 「좋음」도 광석을 반드시 떨어뜨린다.', max: 1, req: ['calm'], lv: 8 },
    ] },
    { name: '발굴', skills: [
      { id: 'care', name: '조심스러운 손', desc: '벽이 단계마다 12% 덜 무너진다.', max: 3 },
      { id: 'sense', name: '보물 감각', desc: '벽마다 단계마다 35% 확률로 보물이 하나 더 묻혀 있다.', max: 3 },
      { id: 'deep', name: '깊은 곳의 눈', desc: '얕은 벽에서도 값진 보물이 1.5배 잘 나온다.', max: 1, req: ['sense'], lv: 10 },
      { id: 'appraise', name: '감정사', desc: '발굴장 안내원이 보물을 단계마다 10% 비싸게 사 준다.', max: 3 },
    ] },
    { name: '제련', skills: [
      { id: 'smelt', name: '제련 비법', desc: '구슬을 녹이면 두 개마다 광석이 단계마다 1개 더 나온다.', max: 3 },
      { id: 'sift', name: '광석 고르기', desc: '「좋음」「괜찮음」 타격에서 광석이 떨어질 확률이 단계마다 10%p 오른다.', max: 2 },
      { id: 'gem', name: '원석 감별', desc: '광맥에서 광석이 떨어질 때마다 단계마다 8% 확률로 하나 더 나온다.', max: 2, lv: 4 },
    ] },
    { name: '광산 개척', skills: [
      { id: 'veteran', name: '광산 베테랑', desc: '채광 경험치를 단계마다 25% 더 얻는다.', max: 2, lv: 5 },
      { id: 'veinlord', name: '광맥의 주인', desc: '광맥이 금이 한 번 더 가야 무너지고, 끝까지 캐내면 광석이 1개 더 나온다. (고고학자와 함께 배울 수 없다)', max: 1, lv: 15, excl: 'relic' },
      { id: 'relic', name: '고고학자', desc: '발굴 벽마다 보물이 하나 더 묻혀 있고, 보물을 15% 비싸게 판다. (광맥의 주인과 함께 배울 수 없다)', max: 1, lv: 15, excl: 'veinlord' },
    ] },
  ],
  angler: [
    { name: '손맛', skills: [
      { id: 'reel', name: '릴 숙련', desc: '초록 막대가 단계마다 조금씩 길어진다.', max: 3 },
      { id: 'drag', name: '드래그 조절', desc: '포켓몬이 막대 밖에 있을 때 게이지가 단계마다 12% 덜 줄어든다.', max: 3 },
      { id: 'line', name: '튼튼한 줄', desc: '걸었을 때 게이지가 단계마다 더 차 있는 채로 시작한다.', max: 2, req: ['reel'] },
      { id: 'hook', name: '챔질 감각', desc: '입질이 왔을 때 당길 수 있는 시간이 단계마다 0.4초 늘어난다.', max: 2 },
      { id: 'king', name: '낚시왕의 손', desc: '퍼펙트로 낚으면 TP가 1.25배가 아니라 1.5배가 된다.', max: 1, req: ['drag', 'hook'], lv: 10 },
    ] },
    { name: '물가의 눈', skills: [
      { id: 'cast', name: '멀리 던지기', desc: '같은 힘으로 던져도 단계마다 더 멀리 날아가 귀한 포켓몬이 잘 문다.', max: 2 },
      { id: 'patience', name: '기다림의 미학', desc: '입질이 오기까지의 시간이 단계마다 15% 짧아진다.', max: 2 },
      { id: 'treasure', name: '보물 사냥', desc: '보물이 나타날 확률이 단계마다 6%p 오른다.', max: 3 },
      { id: 'shiny', name: '반짝이는 물결', desc: '색이 다른 포켓몬이 걸릴 확률이 단계마다 50% 늘어난다.', max: 2, req: ['cast'], lv: 6 },
      { id: 'trophy', name: '월척의 기운', desc: '낚은 포켓몬이 단계마다 4%씩 더 크게 자라 있다.', max: 2, req: ['treasure'] },
    ] },
    { name: '어시장', skills: [
      { id: 'market', name: '어시장 거래', desc: '낚은 포켓몬으로 받는 TP가 단계마다 8% 오른다.', max: 3 },
      { id: 'appraise', name: '보물 감정', desc: '낚아 올린 보물로 받는 TP가 단계마다 15% 오른다.', max: 2 },
      { id: 'baitsave', name: '미끼 아끼기', desc: '던질 때 단계마다 20% 확률로 미끼가 줄지 않는다.', max: 2 },
      { id: 'record', name: '기록 사냥', desc: '처음 낚거나 최고 크기 기록을 새로 세우면 TP가 1.5배가 된다.', max: 1, req: ['market'], lv: 8 },
    ] },
    { name: '대어 사냥', skills: [
      { id: 'fishxp', name: '물가의 수련', desc: '낚시 경험치를 단계마다 20% 더 얻는다.', max: 2 },
      { id: 'bossbar', name: '대어 제압', desc: '보스 포켓몬이 줄이는 막대가 단계마다 덜 줄어든다.', max: 2, lv: 10 },
      { id: 'storm', name: '폭풍의 낚시꾼', desc: '보스 포켓몬을 낚으면 TP가 1.5배가 된다. (그물질 장인과 함께 배울 수 없다)', max: 1, lv: 15, excl: 'netter' },
      { id: 'netter', name: '그물질 장인', desc: '보스가 아닌 포켓몬으로 받는 TP가 15% 오르고 보물이 5%p 더 잘 나온다. (폭풍의 낚시꾼과 함께 배울 수 없다)', max: 1, lv: 15, excl: 'storm' },
    ] },
  ],
  farmer: [
    { name: '재배', skills: [
      { id: 'grow', name: '비옥한 손', desc: '작물이 단계마다 5% 빨리 자란다.', max: 3 },
      { id: 'bounty', name: '풍작', desc: '거둘 때 단계마다 10% 확률로 하나 더 나온다.', max: 3 },
      { id: 'season', name: '제철 농부', desc: '제철 작물을 거두면 30% 확률로 하나 더 나온다.', max: 1, req: ['bounty'], lv: 8 },
      { id: 'quality', name: '좋은 흙', desc: '거둔 작물이 은별·금별일 확률이 단계마다 오른다.', max: 2, req: ['grow'], lv: 5 },
      { id: 'seedsave', name: '씨앗 아끼기', desc: '심을 때 단계마다 15% 확률로 씨앗이 줄지 않는다.', max: 3 },
      { id: 'appraise', name: '작물 감정', desc: '작물에 마우스를 올리면 자란 정도를 정확한 %와 수확까지 남은 시간으로 볼 수 있다. (배우기 전에는 대략적인 단계만 보인다)', max: 1, lv: 3 },
    ] },
    { name: '가공', skills: [
      { id: 'quick', name: '장인의 솜씨', desc: '가공기가 단계마다 15% 빨리 끝난다.', max: 2 },
      { id: 'fine', name: '명품 가공', desc: '가공품을 보낼 때 받는 TP가 단계마다 10% 오른다.', max: 2 },
      { id: 'double', name: '넉넉한 가공', desc: '가공할 때 20% 확률로 두 개가 나온다.', max: 1, req: ['quick'], lv: 10 },
    ] },
    { name: '농장 살림', skills: [
      { id: 'ship', name: '펠리퍼 단골', desc: '작물을 보낼 때 받는 TP가 단계마다 6% 오른다.', max: 3 },
      { id: 'seeds', name: '씨앗 도매', desc: '씨앗을 단계마다 10% 싸게 산다.', max: 2 },
      { id: 'pets', name: '포켓몬 친구', desc: '물 타입 포켓몬이 한 시간에 물을 주는 밭이 단계마다 1칸 늘어난다.', max: 3 },
      { id: 'manage', name: '농장 경영', desc: '펠리퍼 택배로 보내는 모든 물건 값이 5% 오른다.', max: 1, req: ['ship'], lv: 12 },
    ] },
    { name: '농부의 길', skills: [
      { id: 'farmxp', name: '흙의 수련', desc: '농사 경험치를 단계마다 20% 더 얻는다.', max: 2 },
      { id: 'hive', name: '양봉가', desc: '양봉통에서 꿀이 단계마다 50%씩 더 모인다.', max: 2, lv: 6 },
      { id: 'compostpro', name: '퇴비 장인', desc: '퇴비통에 작물 3개만 넣어도 비료가 된다(원래 5개).', max: 1, lv: 4 },
      { id: 'bigfarm', name: '대농', desc: '작물을 거둘 때마다 40% 확률로 하나 더 나온다. (가공 장인과 함께 배울 수 없다)', max: 1, lv: 15, excl: 'craftfarm' },
      { id: 'craftfarm', name: '가공 장인', desc: '가공기를 하나 더 돌릴 수 있다. (대농과 함께 배울 수 없다)', max: 1, lv: 15, excl: 'bigfarm' },
    ] },
  ],
  // 새 농장 (docs/home-remake.md; read by game/farm/): 29 points at level 30, 62 ranks.
  farm: [
    { name: '재배', skills: [
      { id: 'soil', name: '좋은 흙', desc: '거둔 작물이 은별일 확률이 단계마다 3%p, 금별일 확률이 1%p 오른다.', max: 3 },
      { id: 'roots', name: '깊은 뿌리', desc: '작물이 다음 단계로 자랄 때 단계마다 8% 확률로 물을 주지 않아도 된다.', max: 3 },
      { id: 'season', name: '제철 감각', desc: '제철 작물을 거둘 때 하나 더 나올 확률이 단계마다 10%p 오른다.', max: 2, lv: 4 },
      { id: 'double', name: '그루갈이', desc: '거둔 밭이 단계마다 20% 확률로 갈린 채 남아 바로 심을 수 있다.', max: 2, req: ['soil'], lv: 6 },
      { id: 'glass', name: '지붕 아래 농사', desc: '온실과 버섯 재배장의 작물이 단계마다 8% 빨리 자란다.', max: 2, lv: 12 },
      { id: 'prism', name: '프리즘의 눈', desc: '프리즘별 작물이 나올 확률이 단계마다 30% 오른다.', max: 2, req: ['soil'], lv: 14 },
      { id: 'breeder', name: '채종가', desc: '품종 씨앗에 붙는 효과가 단계마다 10% 커진다.', max: 2, req: ['prism'], lv: 15 },
      { id: 'grandfarm', name: '대농', desc: '작물을 거둘 때마다 12% 확률로 하나 더 나온다.', max: 1, lv: 20, top: true },
    ] },
    { name: '일꾼', skills: [
      { id: 'shift', name: '교대 근무', desc: '일할 때 줄어드는 기운이 단계마다 8% 적다.', max: 3 },
      { id: 'swift', name: '빠른 발', desc: '일꾼이 단계마다 15% 빨리 걷고, 한 번에 나르는 양도 15% 늘어난다.', max: 2 },
      { id: 'teamwork', name: '손발 맞추기', desc: '같은 구역에서 함께 일하는 일꾼이 있으면 단계마다 4% 빨리 일한다.', max: 2, lv: 5 },
      { id: 'meal', name: '맛있는 식사', desc: '먹이통에서 회복하는 기운이 단계마다 15% 늘어난다.', max: 2, lv: 5 },
      { id: 'versatile', name: '다재다능', desc: '적성이 없는 일을 하는 속도가 단계마다 12%p 오른다.', max: 2, req: ['shift'], lv: 7 },
      { id: 'night', name: '야간조', desc: '밤에 일하는 포켓몬이 밤 동안 단계마다 8% 빨리 일한다.', max: 2, lv: 9 },
      { id: 'guard', name: '농장 지킴이', desc: '서리꾼이 올 확률이 단계마다 5%p 낮아진다.', max: 2, lv: 10 },
      { id: 'chief', name: '총감독', desc: '일꾼을 한 마리 더 배치하고, 모든 일꾼이 4% 빨리 일한다.', max: 1, lv: 20, top: true },
    ] },
    { name: '생산', skills: [
      { id: 'process', name: '빠른 공정', desc: '불 지피기와 손재주로 하는 일이 단계마다 8% 빨라진다.', max: 3 },
      { id: 'fresh', name: '신선 보관', desc: '창고에 둔 물건의 신선도가 단계마다 8% 천천히 닳는다.', max: 3 },
      { id: 'thrift', name: '알뜰한 손', desc: '가공할 때 단계마다 10% 확률로 재료가 하나 덜 든다.', max: 2, lv: 6 },
      { id: 'carpenter', name: '목수', desc: '건물을 지을 때 드는 나무와 돌이 단계마다 10% 줄어든다.', max: 2, lv: 3 },
      { id: 'taste', name: '장인의 맛', desc: '가공품이 별을 달고 나올 확률이 단계마다 8%p 오른다.', max: 2, req: ['process'], lv: 10 },
      { id: 'parallel', name: '동시 작업', desc: '가공 라인이 하나 늘어난다.', max: 1, req: ['process'], lv: 15 },
      { id: 'plant', name: '공장장', desc: '가공 라인이 하나 늘고, 가공품이 12% 확률로 두 개 나온다.', max: 1, lv: 20, top: true },
    ] },
    { name: '장사', skills: [
      { id: 'haggle', name: '흥정', desc: '펠리퍼에게 파는 값이 단계마다 4% 오른다.', max: 3 },
      { id: 'seeds', name: '씨앗 도매', desc: '씨앗과 비료를 단계마다 8% 싸게 산다.', max: 3 },
      { id: 'reading', name: '시세 읽기', desc: '1단계는 내일, 2단계는 사흘 뒤까지의 시세를 미리 본다.', max: 2, lv: 5 },
      { id: 'market', name: '시장 넓히기', desc: '많이 팔아 내려간 값이 단계마다 더 빨리 돌아온다.', max: 2, req: ['haggle'], lv: 8 },
      { id: 'starpay', name: '별 상품', desc: '별이 붙은 물건의 값이 단계마다 6% 오른다.', max: 2, req: ['haggle'], lv: 11 },
      { id: 'brand', name: '농장 이름값', desc: '가공품을 네 종류 넘게 한 번에 보내면 그 편 전체 값이 5% 오른다.', max: 1, lv: 13 },
      { id: 'tycoon', name: '거상', desc: '많이 팔아도 값이 절반만 내려간다.', max: 1, lv: 20, top: true },
    ] },
  ],
  // 탐험가 (owner's pick 8): experience from photos, catches, 우두머리 and dowsing (EXPLORE_XP); read by game/catch.ts
  // (exploreTune) and game/townLife.ts (shiny odds, dowsing pay).
  explorer: [
    { name: '포획술', skills: [
      { id: 'grip', name: '능숙한 투구', desc: '야생 포켓몬이 단계마다 6% 더 잘 잡힌다.', max: 3 },
      { id: 'quiet', name: '조용한 발걸음', desc: '볼에서 빠져나온 포켓몬이 도망칠 확률이 단계마다 15% 줄어든다.', max: 2 },
      { id: 'stay', name: '끈질긴 추적', desc: '야생 포켓몬이 도망치기 전까지 던질 수 있는 턴이 1 늘어난다.', max: 1, req: ['grip'], lv: 6 },
      { id: 'curve', name: '커브볼 장인', desc: '커브볼의 포획 보너스가 1.7배에서 2배가 된다.', max: 1, req: ['grip'], lv: 8 },
      { id: 'ballsave', name: '볼 회수', desc: '던진 볼이 단계마다 15% 확률로 줄지 않는다.', max: 2, req: ['quiet'] },
    ] },
    { name: '관찰', skills: [
      { id: 'shinysense', name: '반짝임 감지', desc: '색이 다른 야생 포켓몬이 나타날 확률이 단계마다 25% 늘어난다.', max: 2 },
      { id: 'photo', name: '사진가', desc: '사진을 찍을 때 탐험 경험치를 두 배로 얻는다.', max: 1 },
      { id: 'fieldnote', name: '관찰 일지', desc: '사진을 찍어 둔 야생 포켓몬은 그 자리에 있는 동안 단계마다 8% 더 잘 잡힌다.', max: 2, req: ['photo'] },
      { id: 'alphatrack', name: '우두머리 추적', desc: '우두머리 포켓몬이 나타날 확률이 단계마다 50% 늘어난다.', max: 2, req: ['shinysense'], lv: 10 },
    ] },
    { name: '채집', skills: [
      { id: 'talent', name: '숨은 재능', desc: '잡은 포켓몬이 숨겨진 특성을 가지고 있을 확률이 단계마다 8%p 오른다. (기본 10%)', max: 3 },
      { id: 'berrysave', name: '열매 아끼기', desc: '준 열매가 단계마다 20% 확률로 줄지 않는다.', max: 2 },
      { id: 'dowse', name: '다우징 고수', desc: '다우징으로 찾은 TP가 단계마다 25% 오른다.', max: 2 },
      { id: 'markhunt', name: '증표 수집가', desc: '잡은 포켓몬에 증표가 붙을 확률이 단계마다 50% 늘어난다.', max: 2, lv: 5 },
    ] },
    { name: '대탐험', skills: [
      { id: 'expxp', name: '탐험 수련', desc: '탐험 경험치를 단계마다 20% 더 얻는다.', max: 3 },
      { id: 'legendary', name: '전설의 발자취', desc: '전설의 포켓몬이 1.3배 더 잘 잡힌다. (우두머리 사냥꾼과 함께 배울 수 없다)', max: 1, lv: 15, excl: 'alphamaster' },
      { id: 'alphamaster', name: '우두머리 사냥꾼', desc: '우두머리 포켓몬이 1.3배 더 잘 잡히고, 우두머리에게 볼을 한 번 더 던질 수 있다. (전설의 발자취와 함께 배울 수 없다)', max: 1, lv: 15, excl: 'legendary' },
    ] },
  ],
  chef: [
    { name: '손맛', skills: [
      { id: 'stirhand', name: '부드러운 젓기', desc: '포핀을 저을 때 알맞은 빠르기의 폭이 단계마다 12% 넓어진다.', max: 3 },
      { id: 'cleanpot', name: '깨끗한 냄비', desc: '포핀이 넘치거나 눌어붙기까지 단계마다 25% 더 버틴다.', max: 2 },
      { id: 'richbatter', name: '진한 반죽', desc: '포핀 레벨이 단계마다 6% 오른다.', max: 2, req: ['stirhand'], lv: 5 },
      { id: 'welcome', name: '상냥한 접객', desc: '카페 손님이 단계마다 8% 더 오래 기다려 준다.', max: 3 },
      { id: 'forgive', name: '다시 해 드릴게요', desc: '주문을 틀려도 영업마다 한 번은 손님이 참고 기다려 준다.', max: 1, req: ['welcome'], lv: 8 },
    ] },
    { name: '든든한 한 끼', skills: [
      { id: 'hearty', name: '든든함', desc: '식사 파워가 단계마다 5분 더 이어진다.', max: 3 },
      { id: 'deeptaste', name: '깊은 맛', desc: '식사 파워의 효과가 단계마다 10% 세진다. (출현 · 광맥 · 타입 파워 제외)', max: 3 },
      { id: 'secondhelping', name: '곱빼기', desc: '같은 식사 파워를 또 먹으면 남은 시간에 더해진다(최대 2시간).', max: 1, req: ['hearty'], lv: 10 },
    ] },
    { name: '단골 장사', skills: [
      { id: 'regulars', name: '단골손님', desc: '카페에서 번 TP가 단계마다 6% 오른다.', max: 3 },
      { id: 'goodtip', name: '후한 팁', desc: '빨리 냈을 때 받는 팁이 단계마다 15% 커진다.', max: 2 },
      { id: 'teamwork', name: '척척 서빙', desc: '연속 서빙 보너스가 단계마다 3연속만큼 더 오래 쌓인다(원래 10연속까지).', max: 2, req: ['goodtip'], lv: 6 },
      { id: 'special', name: '오늘의 특선', desc: '농장 재료로 만든 특별 메뉴의 값이 단계마다 10% 오른다.', max: 2 },
      { id: 'pantry', name: '넓은 찬장', desc: '카페에 농장 재료를 한 종류 더 가져간다.', max: 1, req: ['special'], lv: 10 },
      { id: 'famous', name: '소문난 맛집', desc: '카페에서 번 TP가 20% 오른다. (미식의 대가와 함께 배울 수 없다)', max: 1, lv: 15, excl: 'gourmet' },
    ] },
    { name: '미식 연구', skills: [
      { id: 'thrift', name: '재료 아끼기', desc: '요리와 포핀에 드는 재료를 하나마다 단계마다 10% 확률로 쓰지 않는다.', max: 3 },
      { id: 'bigbatch', name: '넉넉한 반죽', desc: '포핀을 구우면 단계마다 15% 확률로 하나 더 나온다.', max: 2 },
      { id: 'chefxp', name: '요리 수련', desc: '요리사 경험치를 단계마다 20% 더 얻는다.', max: 2 },
      { id: 'newdish', name: '새 요리법', desc: '1시간 이어지는 새 요리가 단계마다 두 가지 열린다.', max: 2, lv: 6 },
      { id: 'gourmet', name: '미식의 대가', desc: '서로 다른 식사 파워를 두 가지까지 함께 이어 간다. (소문난 맛집과 함께 배울 수 없다)', max: 1, lv: 15, excl: 'famous' },
    ] },
  ],
};
export const skillDef = (p: Prof, id: string) => TREES[p].flatMap(b => b.skills).find(s => s.id === id);

export type Ranks = Record<string, number>;
export interface SkillsSave { v?: number; smith?: Ranks; miner?: Ranks; angler?: Ranks; farmer?: Ranks; farm?: Ranks; explorer?: Ranks; chef?: Ranks }
export const SKILLS_VERSION = 2;

/** Experience of a profession, read where it has always been kept. */
export function profXp(meta: Meta, p: Prof): number {
  switch (p) {
    case 'smith': return meta.works?.forge?.xp ?? 0;
    case 'miner': return meta.works?.mine?.xp ?? 0;
    case 'angler': return meta.angler?.xp ?? 0;
    case 'farmer': return meta.home?.xp ?? 0;
    case 'farm': return meta.farm?.xp ?? 0;
    case 'explorer': return meta.explorer?.xp ?? 0;
    case 'chef': return meta.chef?.xp ?? 0;
  }
}
export const levelIn = (meta: Meta, p: Prof) => profLevel(p, profXp(meta, p));
export const ranksOf = (meta: Meta, p: Prof): Ranks => meta.skills?.[p] ?? {};
export const rankIn = (meta: Meta, p: Prof, id: string) => ranksOf(meta, p)[id] ?? 0;
export const spentIn = (meta: Meta, p: Prof) => Object.values(ranksOf(meta, p)).reduce((a, n) => a + (n ?? 0), 0);
export const pointsIn = (meta: Meta, p: Prof) => levelIn(meta, p) - 1 - spentIn(meta, p);
/** Why a skill can't be learnt now ('' = it can). */
export function cantLearn(meta: Meta, p: Prof, s: SkillDef): string {
  if (rankIn(meta, p, s.id) >= s.max) return '다 익혔어요.';
  if (s.lv && levelIn(meta, p) < s.lv) return `${PROF_NAME[p]} Lv.${s.lv}부터`;
  if (s.excl && rankIn(meta, p, s.excl) > 0) return `${eul(skillDef(p, s.excl)?.name ?? s.excl)} 배워서 익힐 수 없어요.`;
  if (s.top && TREES[p].flatMap(b => b.skills).filter(x => x.top && rankIn(meta, p, x.id) > 0).length >= TOP_MAX) return `Lv.20 기술은 ${TOP_MAX}개까지 익힐 수 있어요.`;
  const miss = (s.req ?? []).filter(r => rankIn(meta, p, r) === 0);
  if (miss.length) return `먼저: ${miss.map(r => skillDef(p, r)?.name ?? r).join(', ')}`;
  if (pointsIn(meta, p) <= 0) return '포인트가 없어요.';
  return '';
}
export function learnSkill(meta: Meta, p: Prof, id: string): boolean {
  const s = skillDef(p, id);
  if (!s || cantLearn(meta, p, s)) return false;
  const all = (meta.skills ??= { v: SKILLS_VERSION });
  (all[p] ??= {})[id] = rankIn(meta, p, id) + 1;
  return true;
}
/** Every rank of a tree back for RESET_TP (the caller takes the TP: tp.ts would make this file import the world). */
export function clearTree(meta: Meta, p: Prof): boolean {
  if (!spentIn(meta, p)) return false;
  (meta.skills ??= { v: SKILLS_VERSION })[p] = {};
  return true;
}
/** Points waiting in any tree (the X menu's badge). */
export const unspentTotal = (meta: Meta) => PROFS.reduce((a, p) => a + Math.max(0, pointsIn(meta, p)), 0);

/** Adds experience; returns the new level when it went up (else 0). Mining's 광산 베테랑 adds a quarter. */
export function gainXp(meta: Meta, p: Prof, n: number): number {
  if (n <= 0) return 0;
  const before = levelIn(meta, p);
  if (p === 'miner') n = Math.round(n * (1 + 0.25 * rankIn(meta, 'miner', 'veteran')));
  if (p === 'smith') n = Math.round(n * (1 + 0.2 * rankIn(meta, 'smith', 'smithxp')));
  if (p === 'angler') n = Math.round(n * (1 + 0.2 * rankIn(meta, 'angler', 'fishxp')));
  if (p === 'explorer') n = Math.round(n * (1 + 0.2 * rankIn(meta, 'explorer', 'expxp')) * ([meta.meal, meta.meal?.and].some(e => e?.p === 'exp' && e.until > Date.now()) ? 1 + 0.5 * (1 + 0.1 * rankIn(meta, 'chef', 'deeptaste')) : 1));   // 탐험 파워 (game/sandwich.ts)
  if (p === 'chef') n = Math.round(n * (1 + 0.2 * rankIn(meta, 'chef', 'chefxp')));
  switch (p) {
    case 'smith': { const w = (meta.works ??= {}); (w.forge ??= { ore: {}, xp: 0, goods: [] }).xp += n; break; }
    case 'miner': { const w = (meta.works ??= {}); const m = (w.mine ??= {}); m.xp = (m.xp ?? 0) + n; break; }
    case 'angler': { const a = (meta.angler ??= { xp: 0 }); a.xp += n; break; }
    case 'farmer': { if (meta.home) meta.home.xp += n; break; }
    case 'farm': { if (meta.farm) meta.farm.xp += n; break; }
    case 'explorer': { const e = (meta.explorer ??= { xp: 0 }); e.xp += n; break; }
    case 'chef': { const e = (meta.chef ??= { xp: 0 }); e.xp += n; break; }
  }
  const after = levelIn(meta, p);
  return after > before ? after : 0;
}

/**
 * The 2026-12 remake: the old trees (the smithy's, the angler's) are gone, so every learnt rank is cleared once, mining
 * gets its own experience from what was already mined, and the inbox holds a 5,000 TP gift (game/inbox.ts) to claim.
 * Idempotent (meta.skills.v); every copy of a save runs it the same way, so the cloud merge sees no change from it.
 */
export function migrateSkills(meta: Meta, addGift: (meta: Meta) => void) {
  pruneSkills(meta);
  if ((meta.skills?.v ?? 0) >= SKILLS_VERSION) return;
  const w = meta.works as (Meta['works'] & { forge?: { skills?: unknown } }) | undefined;
  const hadOld = !!(w?.forge && 'skills' in w.forge) || !!(meta.angler && 'skills' in meta.angler);
  if (w?.forge) delete w.forge.skills;
  if (meta.angler) delete (meta.angler as { skills?: unknown }).skills;
  // Mining experience from the records: 4 a vein cleared, 3 a wall dug.
  const mine = meta.works?.mine, dug = meta.works?.dig?.count ?? 0;
  if (mine && mine.xp === undefined) mine.xp = (mine.veins ?? 0) * 4 + dug * 3;
  else if (!mine && dug && meta.works) meta.works.mine = { xp: dug * 3 };
  meta.skills = { ...(meta.skills ?? {}), v: SKILLS_VERSION };
  // The gift goes to everyone who played before the remake (a brand-new save has nothing to make up for).
  if (hadOld || (meta.works?.forge?.xp ?? 0) > 0 || (meta.angler?.xp ?? 0) > 0 || (meta.home?.xp ?? 0) > 0 || dug > 0 || (meta.tp ?? 0) > 0) addGift(meta);
}
/** Ranks the trees no longer hold (a removed skill such as 낚시's old 수집가, a rank above a lowered max, the second of two
 *  exclusive skills) are dropped: their points simply come back. Idempotent, the same on every copy of a save. */
export function pruneSkills(meta: Meta) {
  const all = meta.skills;
  if (!all) return;
  for (const p of PROFS) {
    const r = all[p];
    if (!r) continue;
    for (const [id, n] of Object.entries(r)) {
      const d = skillDef(p, id);
      if (!d || !(n > 0)) { delete r[id]; continue; }
      if (n > d.max) r[id] = d.max;
      if (d.excl && (r[d.excl] ?? 0) > 0 && d.excl < id) delete r[id];
    }
  }
}
/** 「채광 레벨이 올랐다! Lv.5 숙련 광부 · 기술 포인트 +1」 */
export const levelUpText = (p: Prof, lv: number) => `${PROF_NAME[p]} 레벨이 올랐다! Lv.${lv} ${PROF_TITLES[p][lv - 1]} · 기술 포인트 +1`;

/** 탐험가 experience per deed (game/catch.ts throwBall, game/townLife.ts noteSighting / takeDowse). */
export const EXPLORE_XP = { photo: 2, newPhoto: 6, catch: 8, rare: 16, legend: 40, alpha: 30, dowse: 4 } as const;
/** What the 탐험가 tree changes (game/catch.ts, game/townLife.ts). */
export function exploreTune(meta: Meta) {
  const r = (id: string) => rankIn(meta, 'explorer', id);
  return {
    chance: 1 + 0.06 * r('grip'),
    flee: 1 - 0.15 * r('quiet'),
    turns: r('stay'),
    curve: r('curve') ? 2 : 1.7,
    shiny: 1 + 0.25 * r('shinysense'),
    photo: r('photo') ? 2 : 1,
    alpha: 1 + 0.5 * r('alphatrack'),
    hidden: 0.08 * r('talent'),
    berrySave: 0.2 * r('berrysave'),
    dowseTp: 1 + 0.25 * r('dowse'),
    ballSave: 0.15 * r('ballsave'),
    photoCatch: 1 + 0.08 * r('fieldnote'),
    marks: 1 + 0.5 * r('markhunt'),
    legend: r('legendary') ? 1.3 : 1,
    alphaChance: r('alphamaster') ? 1.3 : 1,
    alphaTurns: r('alphamaster') ? 1 : 0,
  };
}
