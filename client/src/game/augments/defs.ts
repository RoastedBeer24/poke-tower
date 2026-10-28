// Augment definitions for the Augment Climb mode.
// 181 augment ideas (Silver / Gold / Prism; most in all three tiers, six in one tier only) = 531 augments:
//   - 77 shared (battle effects; the player and enemy trainers can both have them)
//       s01-s50: power, bulk, speed, healing...; s51-s77: battle twists (type changes, echoes, mirrors, decoys,
//       turn rhythms, coin flips, stat swaps, shared damage, revival...). s76 Silver only, s77 Prism only.
//   - 52 player-only (economy, catching, growth, map...)
//       p26-p52: gambles, route leaps, shop twists, recruiting, party-shape synergies, play-style rewards.
//       p45 Silver only, p46 Prism only.
//   - 52 enemy-only (boss patterns: opening weather, ace power, hazards...)
//       e26-e52: phase changes, revival, arena rules, curses that linger, counters to your best Pokemon,
//       an all-in Tera trainer. e51 Silver only, e52 Prism only.
//   - (+ 6 luck-only ideas x 3 tiers for 완전 운빨 대전)
// Every description talks about "자신의 포켓몬 / 자신의 파티": the trainer who holds the augment.
// Tier values are kept modest on Silver; Prism is strong but usually comes with a cost.
import { TYPES, koType } from '../dex';
import { iga } from '../battle/josa';

export type Tier = 1 | 2 | 3;
export type Scope = 'shared' | 'player' | 'enemy' | 'luck';
export const TIER_KO: Record<Tier, string> = { 1: '실버', 2: '골드', 3: '프리즘' };

export interface AugmentConcept {
  id: string; // s01..s77, p01..p52, e01..e52, l01..l06
  scope: Scope;
  name: string;
  /** Numbers per tier (Silver, Gold, Prism); meaning depends on the augment. */
  v: [number, number, number];
  desc: (v: number, tier: Tier) => string;
  /** Some ideas only make sense with a gimmick switched on. */
  needs?: 'tera' | 'mega';
  /** Tiers this idea exists in (all three when left out). */
  tiers?: Tier[];
}
/** Does the idea exist in this tier? */
export const hasTier = (c: AugmentConcept, t: Tier) => !c.tiers || c.tiers.includes(t);

const pct = (x: number) => `${Math.round(x * 100)}%`;
const frac = (d: number) => `1/${d}`;
const TYPE_NAME: Record<string, string> = {
  Normal: '노말 숙련', Fire: '불꽃 숙련', Water: '물 숙련', Electric: '전기 숙련', Grass: '풀 숙련', Ice: '얼음 숙련', Fighting: '격투 숙련', Poison: '독 숙련', Ground: '땅 숙련',
  Flying: '비행 숙련', Psychic: '에스퍼 숙련', Bug: '벌레 숙련', Rock: '바위 숙련', Ghost: '고스트 숙련', Dragon: '드래곤 숙련', Dark: '악 숙련', Steel: '강철 숙련', Fairy: '페어리 숙련',
};

// ---------------- shared (battle) ----------------
const typeConcepts: AugmentConcept[] = TYPES.map((t, i) => ({
  id: `s${String(i + 1).padStart(2, '0')}`,
  scope: 'shared',
  name: TYPE_NAME[t],
  v: [0.15, 0.3, 0.5],
  desc: (v, tier) => `자신의 포켓몬이 쓰는 ${koType(t)} 타입 기술의 위력 +${pct(v)}.` + (tier === 3 ? ` 대신 다른 타입 기술의 위력 −10%.` : ''),
}));

const sharedRest: AugmentConcept[] = [
  { id: 's19', scope: 'shared', name: '완력', v: [0.08, 0.16, 0.35], desc: (v, t) => `자신의 포켓몬의 공격 +${pct(v)}.` + (t === 3 ? ' 대신 특수공격 −10%.' : '') },
  { id: 's20', scope: 'shared', name: '정신 집중', v: [0.12, 0.25, 0.5], desc: (v, t) => `자신의 포켓몬의 특수공격 +${pct(v)}.` + (t === 3 ? ' 대신 공격 −10%.' : '') },
  { id: 's21', scope: 'shared', name: '철벽', v: [0.08, 0.15, 0.45], desc: (v, t) => `자신의 포켓몬의 방어 +${pct(v)}.` + (t === 3 ? ' 대신 특수방어 −8%.' : '') },
  { id: 's22', scope: 'shared', name: '마법 장벽', v: [0.15, 0.3, 0.6], desc: (v, t) => `자신의 포켓몬의 특수방어 +${pct(v)}.` + (t === 3 ? ' 대신 방어 −8%.' : '') },
  { id: 's23', scope: 'shared', name: '질풍', v: [0.08, 0.15, 0.3], desc: (v, t) => `자신의 포켓몬의 스피드 +${pct(v)}.` + (t === 3 ? ' 대신 방어와 특수방어 −7%.' : '') },
  { id: 's24', scope: 'shared', name: '급소 감각', v: [1, 2, 3], desc: (v, t) => `자신의 포켓몬의 급소율 ${v}단계 상승.` + (t === 3 ? ' 대신 급소가 아닐 때 피해 −5%.' : '') },
  { id: 's25', scope: 'shared', name: '정밀 조준', v: [0.15, 0.25, 1], desc: (v, t) => (t === 3 ? '자신의 포켓몬의 공격 기술이 반드시 명중하고 위력 +20%.' : `자신의 포켓몬의 명중률 +${pct(v)}, 기술 위력 +${t === 1 ? 5 : 10}%.`) },
  { id: 's26', scope: 'shared', name: '하늘의 은총', v: [2, 3, 4], desc: (v, t) => `자신의 포켓몬이 쓰는 기술의 추가효과 확률 ×${v}, 추가효과가 있는 기술의 위력 +${[0, 10, 20, 30][t]}%.` + (t === 3 ? ' 대신 추가효과가 없는 기술의 위력 −5%.' : '') },
  { id: 's27', scope: 'shared', name: '자속 연마', v: [0.08, 0.18, 0.45], desc: (v, t) => `자신의 포켓몬의 자속 보정이 ×1.5에서 ${iga(`×${(1.5 + v).toFixed(2)}`)} 된다.` + (t === 3 ? ' 대신 자속이 아닌 기술 위력 −10%.' : '') },
  { id: 's28', scope: 'shared', name: '약점 공략', v: [0.25, 0.5, 0.8], desc: v => `자신의 포켓몬이 효과가 굉장한 기술로 주는 피해 +${pct(v)}.` + '' },
  { id: 's29', scope: 'shared', name: '반감 돌파', v: [0.4, 0.8, 2], desc: v => `자신의 포켓몬이 효과가 별로인 기술로 주는 피해 +${pct(v)}.` },
  { id: 's30', scope: 'shared', name: '선제의 바람', v: [0.08, 0.15, 0.4], desc: (v, t) => `자신의 포켓몬이 상대보다 빠르면 주는 피해 +${pct(v)}.` + (t === 3 ? ' 대신 느리면 −5%.' : '') },
  { id: 's31', scope: 'shared', name: '연속 공격', v: [0.15, 0.3, 0.5], desc: v => `자신의 포켓몬이 같은 기술을 연달아 쓰면 쓸 때마다 위력 +${pct(v)} (최대 4번 누적).` },
  { id: 's32', scope: 'shared', name: '간접 피해 완화', v: [0.35, 0.65, 1], desc: (v, t) => (t === 3 ? '자신의 포켓몬은 공격 기술 외의 피해(반동, 날씨, 독, 화상, 함정 등)를 받지 않는다.' : `자신의 포켓몬이 받는 공격 기술 외의 피해(반동, 날씨, 독, 화상, 함정 등) −${pct(v)}.`) },
  { id: 's33', scope: 'shared', name: '흡혈', v: [0.08, 0.15, 0.35], desc: (v, t) => `자신의 포켓몬이 공격으로 준 피해의 ${pct(v)}만큼 HP를 회복한다.` + (t === 3 ? ' 대신 방어와 특수방어 −5%.' : '') },
  { id: 's34', scope: 'shared', name: '가시 갑옷', v: [14, 8, 5], desc: v => `자신의 포켓몬에게 접촉 기술을 쓴 상대는 최대 HP의 ${frac(v)} 피해를 입는다.` },
  { id: 's35', scope: 'shared', name: '기선 제압', v: [0.12, 0.25, 0.55], desc: (v, t) => `자신의 포켓몬이 등장 후 처음 쓰는 기술의 위력 +${pct(v)}.` + (t === 3 ? ' 그 뒤로는 −5%.' : '') },
  { id: 's36', scope: 'shared', name: '위기 의식', v: [0.25, 0.5, 0.8], desc: v => `자신의 포켓몬의 HP가 1/3 이하이면 공격과 특수공격 +${pct(v)}.` },
  { id: 's37', scope: 'shared', name: '만전 태세', v: [0.1, 0.2, 0.35], desc: v => `자신의 포켓몬의 HP가 가득 차 있으면 받는 피해 −${pct(v)}.` },
  { id: 's38', scope: 'shared', name: '끈기', v: [0.5, 1, 1], desc: (v, t) => (t === 3 ? '자신의 포켓몬은 HP가 1/4 이상일 때 기절할 공격을 맞아도 전투마다 한 번 HP 1로 버틴다.' : `자신의 포켓몬은 HP가 가득 찼을 때 기절할 공격을 맞으면 ${t === 2 ? '반드시' : `${pct(v)} 확률로`} 전투마다 한 번 HP 1로 버틴다.`) },
  { id: 's39', scope: 'shared', name: '응급 처치', v: [0.1, 0.2, 0.35], desc: v => `자신의 포켓몬의 HP가 처음으로 절반 아래로 떨어지면 최대 HP의 ${pct(v)}를 회복한다 (전투마다 한 번).` },
  { id: 's40', scope: 'shared', name: '재생의 기운', v: [32, 16, 10], desc: v => `매 턴 끝에 자신의 포켓몬이 최대 HP의 ${frac(v)}을 회복한다.` },
  { id: 's41', scope: 'shared', name: '상태 내성', v: [0.5, 1, 1], desc: (v, t) => (t === 3 ? '자신의 포켓몬은 상대가 거는 상태이상에 걸리지 않고, 상대가 능력을 떨어뜨릴 수 없다.' : t === 2 ? '자신의 포켓몬은 상대가 거는 상태이상에 걸리지 않는다.' : `자신의 포켓몬은 상대가 거는 상태이상을 ${pct(v)} 확률로 막는다.`) },
  { id: 's42', scope: 'shared', name: '마무리', v: [0.2, 0.35, 0.6], desc: v => `HP가 절반 이하인 상대에게 자신의 포켓몬이 주는 피해 +${pct(v)}.` },
  { id: 's43', scope: 'shared', name: '날씨 활용', v: [0.15, 0.2, 0.3], desc: (v, t) => `자신의 첫 포켓몬이 나올 때 그 타입에 맞는 날씨를 ${[0, 3, 5, 8][t]}턴 부른다. 날씨가 있는 동안 자신의 포켓몬이 쓰는 기술의 위력 +${pct(v)}.` },
  { id: 's44', scope: 'shared', name: '필드 활용', v: [0.15, 0.2, 0.3], desc: (v, t) => `자신의 첫 포켓몬이 나올 때 그 타입에 맞는 필드를 ${[0, 3, 5, 8][t]}턴 펼친다. 필드가 펼쳐진 동안 자신의 포켓몬이 쓰는 기술의 위력 +${pct(v)}.` },
  { id: 's45', scope: 'shared', name: '재생력', v: [0.15, 0.25, 0.4], desc: v => `자신의 포켓몬이 교체되어 물러날 때 최대 HP의 ${pct(v)}를 회복한다.` },
  { id: 's46', scope: 'shared', name: '위압감', v: [0.6, 1, 1], desc: (v, t) => `자신의 포켓몬이 등장하면 ${t === 1 ? `${pct(v)} 확률로 ` : ''}상대의 공격이 1랭크 떨어진다.` + (t === 2 ? ' 50% 확률로 특수공격도 떨어진다.' : t === 3 ? ' 특수공격도 함께 떨어진다.' : '') },
  { id: 's47', scope: 'shared', name: '투지', v: [0.3, 0.5, 1], desc: (v, t) => `자신의 포켓몬이 등장하면 ${t === 3 ? '반드시' : `${pct(v)} 확률로`} 공격과 특수공격 중 높은 쪽이 1랭크 오른다.` + (t === 3 ? ' 대신 방어와 특수방어가 1랭크 떨어지지만 스피드도 1랭크 오른다.' : '') },
  { id: 's48', scope: 'shared', name: '기믹 공명', v: [0.15, 0.3, 0.5], desc: v => `메가진화, 테라스탈, 다이맥스 상태인 자신의 포켓몬이 쓰는 기술의 위력 +${pct(v)}.` },
  { id: 's49', scope: 'shared', name: '승기', v: [1, 1, 1], desc: (_v, t) => `자신의 포켓몬이 상대를 쓰러뜨리면 ${['', '스피드가', '공격·특수공격 중 높은 쪽이', '공격, 특수공격, 스피드가'][t]} 1랭크 오른다.` },
  { id: 's50', scope: 'shared', name: '길동무', v: [8, 5, 3], desc: v => `자신의 포켓몬이 공격을 받고 쓰러지면 공격한 상대도 최대 HP의 ${frac(v)} 피해를 입는다.` },
];

// ---------------- player-only ----------------
const player: AugmentConcept[] = [
  { id: 'p01', scope: 'player', name: '현상금 사냥', v: [0.15, 0.3, 0.6], desc: (v, t) => `트레이너에게 이기면 받는 상금 +${pct(v)}.` + (t === 3 ? ' 대신 상점 가격 +20%.' : '') },
  { id: 'p02', scope: 'player', name: '단골손님', v: [0.1, 0.2, 0.35], desc: v => `상점 가격 −${pct(v)}.` },
  { id: 'p03', scope: 'player', name: '진열 전문가', v: [0.5, 1, 3], desc: (v, t) => (t === 1 ? '상점의 진열 바꾸기 비용 −50%.' : `상점마다 진열 바꾸기 ${v}회 무료.`) },
  { id: 'p04', scope: 'player', name: '볼 장인', v: [0.15, 0.3, 0.6], desc: v => `자신이 던지는 볼의 포획률 +${pct(v)}.` },
  { id: 'p05', scope: 'player', name: '학구열', v: [0.1, 0.2, 0.45], desc: (v, t) => `자신의 파티가 받는 경험치 +${pct(v)}.` + (t === 3 ? ' 대신 받는 상금 −30%.' : '') },
  { id: 'p06', scope: 'player', name: '집중 육성', v: [0.25, 0.5, 1], desc: v => `자신의 선두 포켓몬이 받는 경험치 +${pct(v)}, 나머지 포켓몬은 −25%.` },
  { id: 'p07', scope: 'player', name: '풍요로운 보상', v: [1, 1, 2], desc: (v, t) => (t === 1 ? '트레이너 전투 보상 선택지가 30% 확률로 하나 늘어난다.' : `전투 보상 선택지 +${v}.` + (t === 3 ? ' 대신 받는 상금 −25%.' : '')) },
  { id: 'p08', scope: 'player', name: '희귀 조우', v: [1.5, 2, 3], desc: v => `야생에서 드문 포켓몬을 만날 확률 ×${v}.` },
  { id: 'p09', scope: 'player', name: '빛나는 부적', v: [2, 3, 5], desc: v => `야생 포켓몬이 이로치일 확률 ×${v}.` },
  { id: 'p10', scope: 'player', name: '응급처치', v: [0.05, 0.1, 0.2], desc: v => `전투가 끝나면 자신의 파티가 최대 HP의 ${pct(v)}를 추가로 회복한다.` },
  { id: 'p11', scope: 'player', name: '센터 단골', v: [1, 2, 3], desc: (_v, t) => `포켓몬센터에 들를 때마다 ${['', '상처약 2개', '좋은상처약 2개와 기력의조각 1개', '회복약 2개와 기력의덩어리 1개'][t]}를 받는다.` },
  { id: 'p12', scope: 'player', name: '볼 보급', v: [3, 3, 3], desc: (v, t) => `스테이지가 시작될 때마다 ${['', '몬스터볼', '수퍼볼', '하이퍼볼'][t]} ${v}개를 받는다.` },
  { id: 'p13', scope: 'player', name: '사탕 주머니', v: [1, 2, 4], desc: v => `스테이지가 시작될 때마다 이상한사탕 ${v}개를 받는다.` },
  { id: 'p14', scope: 'player', name: '조기 진화', v: [3, 6, 10], desc: v => `자신의 포켓몬이 레벨로 진화하는 레벨 −${v}.` },
  { id: 'p15', scope: 'player', name: '넓은 박스', v: [1, 2, 4], desc: v => `이번 등반의 박스 칸 +${v}.` },
  { id: 'p16', scope: 'player', name: '엘리트 사냥꾼', v: [1, 1, 2], desc: (v, t) => (t === 1 ? '엘리트 트레이너에게 이기면 상금 +50%.' : `엘리트 트레이너 보상 선택지 +${v}` + (t === 3 ? ', 상금 +50%.' : '.')) },
  { id: 'p17', scope: 'player', name: '행운의 발걸음', v: [0.15, 0.3, 0.5], desc: v => `이벤트에서 좋은 결과가 나올 확률 +${pct(v)}.` },
  { id: 'p18', scope: 'player', name: '교환 달인', v: [3, 6, 10], desc: v => `미라클교환으로 받는 포켓몬의 레벨 +${v}, 이로치 확률 2배.` },
  { id: 'p19', scope: 'player', name: '도구 수집가', v: [0.1, 0.2, 0.35], desc: v => `트레이너에게 이기면 ${pct(v)} 확률로 지닐 수 있는 도구를 하나 더 받는다.` },
  { id: 'p20', scope: 'player', name: '선택의 폭', v: [1, 2, 3], desc: v => `이번 등반 동안 증강 선택지를 ${v}번 더 다시 뽑을 수 있다 (선택지마다 1번씩인 기본 다시 뽑기를 다 쓴 뒤에도).` },
  { id: 'p21', scope: 'player', name: '지름길', v: [1, 2, 3], desc: v => `스테이지마다 ${v}번, 이어지지 않은 다음 층 칸으로도 이동할 수 있다.` },
  { id: 'p22', scope: 'player', name: '기술 교본', v: [1, 2, 3], desc: v => `스테이지가 시작될 때마다 기술머신 ${v}개를 받는다.` },
  { id: 'p23', scope: 'player', name: '정보 수집', v: [1, 2, 4], desc: v => `관장, 사천왕, 챔피언의 레벨 −${v}.` },
  { id: 'p24', scope: 'player', name: '탐험가', v: [1.3, 1.6, 2], desc: v => `다음 스테이지부터 맵의 이벤트와 상점 칸이 ×${v} 자주 나온다.` },
  { id: 'p25', scope: 'player', name: '저축', v: [0.05, 0.1, 0.2], desc: v => `스테이지를 클리어할 때마다 가진 돈의 ${pct(v)}만큼 이자를 받는다 (최대 ${Math.round(v * 100000)}원).` },
];

// ---------------- enemy-only ----------------
const enemy: AugmentConcept[] = [
  { id: 'e01', scope: 'enemy', name: '개막 날씨', v: [3, 5, 8], desc: v => `자신의 첫 포켓몬이 나올 때 파티에 맞는 날씨를 ${v}턴 동안 부른다. 날씨가 있는 동안 자신의 포켓몬이 쓰는 기술의 위력 +10%.` },
  { id: 'e02', scope: 'enemy', name: '개막 필드', v: [3, 5, 8], desc: v => `자신의 첫 포켓몬이 나올 때 파티에 맞는 필드를 ${v}턴 동안 펼친다. 필드가 펼쳐진 동안 자신의 포켓몬이 쓰는 기술의 위력 +10%.` },
  { id: 'e03', scope: 'enemy', name: '에이스의 위엄', v: [0.08, 0.15, 0.25], desc: v => `자신의 마지막 포켓몬(에이스)의 모든 능력치 +${pct(v)}.` },
  { id: 'e04', scope: 'enemy', name: '선봉의 각오', v: [1, 2, 3], desc: (_v, t) => `자신의 첫 포켓몬이 처음 나올 때 ${['', '가장 높은 능력치가 1랭크', '가장 높은 두 능력치가 1랭크씩', '가장 높은 능력치가 2랭크, 스피드가 1랭크'][t]} 오른다.` },
  { id: 'e05', scope: 'enemy', name: '완전 무장', v: [1, 0.5, 1], desc: (_v, t) => (t === 3 ? '자신의 포켓몬 전원이 강력한 도구를 지닌다.' : t === 2 ? '자신의 포켓몬 전원이 도구를 지니고, 그중 절반은 강력한 도구다.' : '자신의 포켓몬 전원이 도구를 지닌다.') },
  { id: 'e06', scope: 'enemy', name: '숙련된 파티', v: [1, 2, 4], desc: v => `자신의 포켓몬의 레벨 +${v}.` },
  { id: 'e07', scope: 'enemy', name: '단련의 성과', v: [0.25, 0.6, 1], desc: v => `자신의 포켓몬의 노력치가 최대치까지 남은 양의 ${pct(v)}만큼 늘어난다.` },
  { id: 'e08', scope: 'enemy', name: '복수심', v: [0.5, 1, 1], desc: (_v, t) => `자신의 포켓몬이 쓰러지면 다음에 나오는 포켓몬의 공격·특수공격 중 높은 쪽이 ${t === 1 ? '50% 확률로 ' : ''}1랭크 오른다.` + (t === 3 ? ' 50% 확률로 스피드도 오른다.' : '') },
  { id: 'e09', scope: 'enemy', name: '회복약', v: [0.4, 0.6, 1], desc: (v, t) => `자신의 포켓몬의 HP가 1/4 이하가 되면 회복약을 써서 HP를 ${t === 3 ? '모두' : pct(v)} 회복한다 (파티 전체에서 전투마다 ${[0, 2, 2, 3][t]}번).` },
  { id: 'e10', scope: 'enemy', name: '함정 설치', v: [0.5, 1, 1], desc: (_v, t) => `전투가 시작되면 상대 진영에 ${['', '50% 확률로 압정뿌리기', '스텔스록', '스텔스록과 압정뿌리기'][t]}가 깔린다.` },
  { id: 'e11', scope: 'enemy', name: '방벽 전개', v: [2, 3, 5], desc: (v, t) => `전투가 시작되면 자신의 진영에 ${t === 1 ? '상대에게 맞는 리플렉터나 빛의장막' : '리플렉터와 빛의장막'}이 ${v}턴 동안 펼쳐진다.` },
  { id: 'e12', scope: 'enemy', name: '순풍', v: [2, 4, 6], desc: v => `전투가 시작되면 자신의 진영에 순풍이 ${v}턴 동안 분다.` },
  { id: 'e13', scope: 'enemy', name: '트릭룸 전술', v: [3, 4, 6], desc: v => `자신의 파티가 느리면 전투가 시작될 때 트릭룸이 ${v}턴 동안 펼쳐진다.` },
  { id: 'e14', scope: 'enemy', name: '약점보험', v: [1, 2, 2], desc: (v, t) => `자신의 포켓몬이 효과가 굉장한 공격을 맞으면 공격과 특수공격이 ${v}랭크 오른다.` + (t === 3 ? ' 스피드도 1랭크 오른다.' : '') },
  { id: 'e15', scope: 'enemy', name: '노련한 지휘', v: [0.05, 0.08, 0.12], desc: (v, t) => `자신의 포켓몬의 스피드 +${pct(v)}.` + (t === 3 ? ' 이 트레이너의 판단력도 좋아진다 (교체, 수 읽기).' : '') },
  { id: 'e16', scope: 'enemy', name: '기습', v: [1, 2, 3], desc: (_v, t) => `${['', '자신의 첫 포켓몬이 처음 나온 턴에', '자신의 포켓몬이 나온 턴마다', '자신의 포켓몬이 나온 턴마다'][t]} 쓰는 기술의 우선도 +1.` + (t === 3 ? ' 그 기술의 위력도 +20%.' : '') },
  { id: 'e17', scope: 'enemy', name: '위압의 오라', v: [0.25, 0.5, 0.8], desc: v => `상대 포켓몬이 등장할 때마다 ${pct(v)} 확률로 공격이 1랭크 떨어진다.` },
  { id: 'e18', scope: 'enemy', name: '독기', v: [0.1, 0.18, 0.3], desc: v => `자신의 포켓몬의 공격이 맞으면 ${pct(v)} 확률로 상대가 화상, 마비, 독 중 하나에 걸린다.` },
  { id: 'e19', scope: 'enemy', name: '최후의 발악', v: [1, 2, 3], desc: (_v, t) => `자신의 마지막 포켓몬이 나오면 ${['', '공격·특수공격 중 높은 쪽이', '공격과 특수공격이', '공격, 특수공격, 스피드가'][t]} 1랭크 오른다.` },
  { id: 'e20', scope: 'enemy', name: '증원', v: [8, 4, 0], desc: (v, t) => `자신의 파티에 포켓몬이 1마리 더 들어온다.` + (t === 3 ? ' 레벨도 같다.' : ` 레벨은 ${v} 낮다.`) },
  { id: 'e21', scope: 'enemy', name: '테라 숙련', v: [0.1, 0.2, 0.3], desc: v => `자신의 에이스가 약점을 지우는 타입으로 테라스탈하고, 테라스탈한 포켓몬의 기술 위력 +${pct(v)}.`, needs: 'tera' },
  { id: 'e22', scope: 'enemy', name: '견고한 진형', v: [0.05, 0.1, 0.18], desc: v => `자신의 포켓몬이 받는 피해 −${pct(v)}.` },
  { id: 'e23', scope: 'enemy', name: '위기 회복', v: [10, 7, 5], desc: v => `자신의 포켓몬의 HP가 절반 이하이면 매 턴 끝에 최대 HP의 ${frac(v)}을 회복한다.` },
  { id: 'e24', scope: 'enemy', name: '각성', v: [1, 2, 3], desc: (_v, t) => `${['', '자신의 에이스가', '자신의 파티 절반이', '자신의 파티 전원이'][t]} 패시브 특성을 가진다.` },
  { id: 'e25', scope: 'enemy', name: '중압감', v: [1, 2, 3], desc: (_v, t) => `${['', '자신의 에이스가', '자신의 포켓몬 전원이', '자신의 포켓몬 전원이'][t]} 프레셔를 가진다 (상대 기술의 PP가 더 줄어든다).` + (t === 3 ? ' 받는 피해도 −5%.' : '') },
];

// ---------------- shared, battle twists (s51-s77) ----------------
// Not more of the same stat boosts: each one changes how a battle plays out.
const sharedTwist: AugmentConcept[] = [
  { id: 's51', scope: 'shared', name: '유산', v: [0.25, 0.5, 1], desc: (v, t) => `자신의 포켓몬이 쓰러지면 다음에 나오는 자신의 포켓몬이 HP를 ${t === 3 ? '모두' : pct(v)} 회복하고 상태이상이 낫는다.` + (t >= 2 ? ' 쓰러진 포켓몬의 오른 능력 변화도 물려받는다.' : '') + (t === 3 ? ' 50% 확률로 스피드도 1랭크 오른다.' : '') },
  { id: 's52', scope: 'shared', name: '변환자재', v: [1.5, 1.7, 2], desc: (v, t) => '자신의 포켓몬이 기술을 쓸 때마다 그 기술의 타입으로 자신의 타입이 바뀐다.' + (t > 1 ? ` 자속 보정도 ×1.5에서 ${iga(`×${v}`)} 된다.` : '') + (t === 3 ? ' 대신 효과가 굉장한 공격에 받는 피해 +10%.' : '') },
  { id: 's53', scope: 'shared', name: '적응', v: [0.35, 0.5, 0.6], desc: (v, t) => `자신의 포켓몬이 처음 맞는 효과가 굉장한 공격의 피해 −${pct(v)}. 맞고 버티면 그 기술을 ${t === 3 ? '가장 잘 견디는 타입(통하지 않는 타입 포함)으로 바뀌고 HP를 1/4 회복한다.' : '반감하는 타입으로 바뀐다.'}` },
  { id: 's54', scope: 'shared', name: '메아리', v: [0.15, 0.3, 0.6], desc: (v, t) => `턴이 끝날 때 그 턴에 자신의 포켓몬이 공격으로 준 피해의 ${pct(v)}가 메아리쳐 한 번 더 들어간다.` + (t === 3 ? ' 대신 기술의 위력 −5%.' : '') },
  { id: 's55', scope: 'shared', name: '선수필승', v: [1, 2, 3], desc: (_v, t) => (t === 1 ? '자신의 포켓몬이 등장 후 처음 쓰는 변화 기술의 우선도 +1.' : '자신의 포켓몬이 쓰는 변화 기술의 우선도 +1.') + ' 변화 기술을 쓰면 다음 공격 기술의 위력 ' + ['', '+20%.', '+30%.', '+50%.'][t] },
  { id: 's56', scope: 'shared', name: '리듬', v: [0.4, 0.8, 1.1], desc: (v, t) => (t === 3 ? `짝수 턴(2·4·6턴…)마다 자신의 포켓몬이 쓰는 기술의 위력 +${pct(v)}. 대신 홀수 턴에는 −5%.` : `3턴마다(3·6·9턴…) 자신의 포켓몬이 쓰는 기술의 위력 +${pct(v)}.`) },
  { id: 's57', scope: 'shared', name: '거울', v: [0.5, 1, 1], desc: (v, t) => `상대가 자신의 포켓몬의 능력을 떨어뜨리면 ${t === 1 ? `${pct(v)} 확률로` : '반드시'} 상대에게 그대로 되돌려 준다.` + (t === 3 ? ' 상대가 스스로 능력을 올리면 자신의 포켓몬도 똑같이 오른다.' : '') },
  { id: 's58', scope: 'shared', name: '기상 조종', v: [0.2, 0.5, 0.8], desc: (v, t) => `자신의 포켓몬이 나올 때와 3턴마다, 그 포켓몬의 기술에 맞는 날씨(쾌청·비·모래바람·설경)를 ${t === 3 ? 5 : 3}턴 부른다. 자신의 포켓몬은 모래바람 피해를 받지 않고, 날씨에 맞는 타입(불꽃·물·바위·얼음) 기술의 위력 +${pct(v)}.` + (t === 3 ? ' 그 날씨 동안 스피드도 ×1.5.' : '') },
  { id: 's59', scope: 'shared', name: '폭주', v: [2, 3, 3], desc: (_v, t) => `자신의 포켓몬의 HP가 처음 절반 이하가 되면 폭주한다: ${t === 1 ? '급소율이 2단계 오른다.' : '공격이 반드시 급소에 맞는다.'}` + (t === 3 ? ' 스피드도 1랭크 오른다. 대신 폭주한 뒤로 매 턴 최대 HP의 1/16을 잃는다.' : '') },
  { id: 's60', scope: 'shared', name: '속도 역전', v: [0.5, 1, 1], desc: (v, t) => `자신의 포켓몬이 상대보다 느린 채로 나오면 ${t === 1 ? `${pct(v)} 확률로 ` : ''}상대와 스피드를 맞바꾼다 (${t === 3 ? '나올 때마다' : '전투마다 한 번'}).` + (t > 1 ? ' 맞바꾼 뒤 상대의 스피드가 1랭크 떨어진다.' : '') },
  { id: 's61', scope: 'shared', name: '동전 던지기', v: [1, 2, 3], desc: (_v, t) => '자신의 포켓몬이 나올 때마다 동전을 던진다. ' + ['', '앞면이면 공격·특수공격 중 높은 쪽이 1랭크 오르고, 뒷면이면 방어가 1랭크 떨어진다.', '앞면이면 공격·특수공격 중 높은 쪽이 2랭크 오르고, 뒷면이면 방어와 특수방어가 1랭크씩 떨어진다.', '앞면이면 공격·특수공격 중 높은 쪽이 2랭크, 스피드가 1랭크 오르고, 뒷면이면 방어가 2랭크, 특수방어와 스피드가 1랭크씩 떨어진다.'][t] },
  { id: 's62', scope: 'shared', name: '분신술', v: [4, 2.5, 4], desc: (v, t) => `${t === 1 ? '자신의 첫 포켓몬이 처음 나올 때' : '자신의 포켓몬이 처음 나올 때마다'} HP ${t === 2 ? '40%' : frac(v)}를 써서 행동 없이 대타를 만든다.` },
  { id: 's63', scope: 'shared', name: '연타', v: [0.15, 0.2, 0.5], desc: (v, t) => `${t === 1 ? '자신의 포켓몬이 등장 후 처음 쓰는 한 번 치는 공격 기술이' : '자신의 포켓몬의 한 번 치는 공격 기술이'} 두 번 맞는다 (두 번째는 위력 ${pct(v)}).` + (t === 3 ? ' 대신 첫 번째 위력 −10%.' : '') },
  { id: 's64', scope: 'shared', name: '고통 분담', v: [5, 3, 2], desc: v => `자신의 포켓몬의 HP가 처음 ${v === 2 ? '절반' : frac(v)} 이하로 떨어지면 공격한 상대와 HP를 나눠 가진다 (상대의 HP가 더 많을 때, 포켓몬마다 한 번).` },
  { id: 's65', scope: 'shared', name: '열세 역전', v: [0.3, 0.9, 1.5], desc: (v, t) => `남은 포켓몬 수가 상대보다 적으면 자신의 포켓몬이 쓰는 기술의 위력 +${pct(v)}.` + (t === 3 ? ' 받는 피해도 −25%.' : '') },
  { id: 's66', scope: 'shared', name: '대기만성', v: [0.08, 0.14, 0.22], desc: (v, t) => `자신의 포켓몬이 나와 있는 턴이 지날 때마다 기술의 위력 +${pct(v)} (5턴까지 쌓인다, 교체하면 처음부터).` + (t === 3 ? ' 대신 나온 첫 턴에는 −15%.' : '') },
  { id: 's67', scope: 'shared', name: '약점 각인', v: [0.08, 0.25, 0.5], desc: v => `자신의 포켓몬의 공격을 처음 맞은 상대 포켓몬에게 그 기술에 약한 타입이 하나 더해지고, 그 포켓몬이 자신의 포켓몬에게 받는 피해 +${pct(v)}.` },
  { id: 's68', scope: 'shared', name: '운명 공동체', v: [0.2, 0.4, 0.5], desc: (v, t) => `자신의 포켓몬이 공격으로 받는 피해의 ${pct(v)}를 대기 중인 자신의 포켓몬들이 대신 받되, ${t === 3 ? '40%' : '절반'}만 받는다 (대기 중인 포켓몬은 이 피해로 쓰러지지 않는다).` },
  { id: 's69', scope: 'shared', name: '재활용', v: [1, 1, 2], desc: (v, t) => `자신의 포켓몬이 지닌 도구가 없으면 턴이 끝날 때 다 쓴 도구를 되찾고, 다 쓴 도구도 없으면 자뭉열매를 얻는다 (${t === 1 ? '자신의 파티에서 전투마다 한 번' : `포켓몬마다 전투마다 ${v === 1 ? '한' : '두'} 번`}).` },
  { id: 's70', scope: 'shared', name: '동기화', v: [0.5, 1, 1], desc: (v, t) => `상대가 자신의 포켓몬을 상태이상으로 만들면 ${t === 1 ? `${pct(v)} 확률로` : '반드시'} 상대도 같은 상태이상에 걸린다.` + (t === 3 ? ' 자신의 포켓몬의 상태이상은 그 턴이 끝날 때 낫는다 (포켓몬마다 한 번).' : '') },
  { id: 's71', scope: 'shared', name: '매복', v: [0.6, 1.2, 3.2], desc: v => `막 나온 상대 포켓몬(나온 뒤 첫 턴)에게 자신의 포켓몬이 주는 피해 +${pct(v)}.` },
  { id: 's72', scope: 'shared', name: '힘 나누기', v: [1, 2, 3], desc: (_v, t) => '자신의 포켓몬이 나올 때마다 상대의 공격·특수공격이 더 높으면 둘을 서로 평균값으로 나눠 가진다.' + (t >= 2 ? ' 방어·특수방어도 상대가 더 높으면 똑같이 나눠 가진다.' : '') + (t === 3 ? ' 스피드도 상대가 더 빠르면 나눠 가진다.' : '') },
  { id: 's73', scope: 'shared', name: '여진', v: [8, 4, 2], desc: v => `자신의 포켓몬이 상대를 쓰러뜨리면 다음에 나오는 상대 포켓몬이 최대 HP의 ${frac(v)} 피해를 입는다.` },
  { id: 's74', scope: 'shared', name: '비상 탈출', v: [0.5, 0.7, 1], desc: (v, t) => `자신의 포켓몬의 HP가 처음 ${t === 1 ? '1/3' : '절반'} 이하가 되면 HP를 ${t === 3 ? '모두' : pct(v)} 회복하고 교체되어 물러난다 (포켓몬마다 한 번).` },
  { id: 's75', scope: 'shared', name: '시간 역행', v: [0.35, 0.7, 1], desc: (v, t) => `자신의 포켓몬이 한 턴에 최대 HP의 ${t === 3 ? '1/3' : '절반'} 넘게 잃으면 턴이 끝날 때 잃은 HP의 ${t === 3 ? '전부' : pct(v)}를 되돌린다 (포켓몬마다 한 번).` },
  // Tier-only ideas.
  { id: 's76', scope: 'shared', name: '날렵한 발놀림', v: [0.25, 0, 0], tiers: [1], desc: v => `자신의 포켓몬이 ${pct(v)} 확률로 같은 우선도 안에서 먼저 움직인다.` },
  { id: 's77', scope: 'shared', name: '불사조', v: [0, 0, 0.8], tiers: [3], desc: v => `자신의 포켓몬이 처음 쓰러질 때 그 자리에서 HP ${pct(v)}로 되살아난다 (전투마다 한 번).` },
];

// ---------------- player-only, run twists (p26-p52) ----------------
const playerTwist: AugmentConcept[] = [
  { id: 'p26', scope: 'player', name: '도박사', v: [1.7, 2.2, 3], desc: (v, t) => `트레이너에게 이기면 동전을 던져 상금이 앞면이면 ×${v}, 뒷면이면 ${iga(`×${[0, 0.7, 0.7, 0.3][t]}`)} 된다.` },
  { id: 'p27', scope: 'player', name: '즉전력', v: [1, 2, 3], desc: (_v, t) => `잡은 포켓몬이 ${['', '자신의 파티 평균 레벨보다 5 낮은 레벨로', '자신의 파티 평균 레벨로', '자신의 파티에서 가장 높은 레벨로'][t]} 합류한다 (원래 레벨이 더 높으면 그대로).` + (t === 3 ? ' 노력치도 가득 찬다.' : '') },
  { id: 'p28', scope: 'player', name: '마스터의 손길', v: [1, 2, 3], desc: (_v, t) => ['', '이 증강을 얻을 때 마스터볼 1개를 받는다.', '이 증강을 얻을 때와 짝수 스테이지가 시작될 때마다 마스터볼 1개를 받는다.', '이 증강을 얻을 때와 스테이지가 시작될 때마다 마스터볼 1개를 받는다. 대신 상점에서 볼을 팔지 않는다.'][t] },
  { id: 'p29', scope: 'player', name: '도약', v: [1, 2, 3], desc: v => `스테이지마다 ${v}번, 한 층을 건너뛰어 두 층 위 칸으로 이동할 수 있다 (중간 보스 층은 건너뛸 수 없다).` },
  { id: 'p30', scope: 'player', name: '투사의 길', v: [1.5, 2, 3], desc: (v, t) => `다음 스테이지부터 맵에 엘리트 칸이 ×${v} 자주 나오고, 엘리트·악당 트레이너의 상금 +${[0, 25, 50, 100][t]}%.` + (t === 3 ? ' 대신 포켓몬센터 칸이 줄어든다.' : '') },
  { id: 'p31', scope: 'player', name: '떨이 시장', v: [1, 3, 99], desc: (v, t) => (t === 3 ? '상점의 모든 상품이 반값이다. 대신 진열 바꾸기 비용 ×3.' : `상점의 반값 할인 상품이 ${v}개 늘어난다.`) },
  { id: 'p32', scope: 'player', name: '암시장', v: [1, 2, 4], desc: (v, t) => `상점에 귀한 물건(이상한사탕, 특성캡슐, 특성패치, 메가스톤, 테라피스 등)이 ${v}개 더 진열된다.` + (t === 3 ? ' 대신 상점 가격 +15%.' : '') },
  { id: 'p33', scope: 'player', name: '노력의 결실', v: [12, 24, 48], desc: v => `트레이너에게 이기면 싸운 포켓몬의 노력치가 ${v} 늘어난다 (종족값이 높은 능력부터).` },
  { id: 'p34', scope: 'player', name: '약자 우대', v: [1.5, 2, 3], desc: (v, t) => `자신의 파티에서 레벨이 가장 낮은 포켓몬${t === 3 ? ' 두 마리가' : '이'} 받는 경험치 ×${v}.` },
  { id: 'p35', scope: 'player', name: '포획 경험치', v: [0.5, 1, 2], desc: v => `야생 포켓몬을 잡으면 쓰러뜨렸을 때 경험치의 ${pct(v)}를 받는다.` },
  { id: 'p36', scope: 'player', name: '단일 타입', v: [0.08, 0.15, 0.2], desc: (v, t) => `자신의 파티 전원에게 공통된 타입이 있으면 자신의 포켓몬이 쓰는 기술의 위력 +${pct(v)}.` + (t === 3 ? ' 받는 피해도 −10%.' : '') },
  { id: 'p37', scope: 'player', name: '무지개 파티', v: [0.02, 0.03, 0.05], desc: v => `자신의 파티에 있는 타입 한 가지마다 자신의 포켓몬이 쓰는 기술의 위력 +${pct(v)} (10가지까지).` },
  { id: 'p38', scope: 'player', name: '소수 정예', v: [0.05, 0.1, 0.2], desc: (v, t) => `자신의 파티가 3마리 이하이면 자신의 포켓몬의 공격·특수공격·방어·특수방어 +${pct(v)}.` + (t === 3 ? ' 대신 4마리 이상이면 −10%.' : '') },
  { id: 'p39', scope: 'player', name: '대가족', v: [0.05, 0.09, 0.12], desc: v => `쓰러지지 않고 대기 중인 자신의 포켓몬 한 마리마다 나와 있는 자신의 포켓몬의 기술 위력 +${pct(v)}.` },
  { id: 'p40', scope: 'player', name: '미진화의 잠재력', v: [0.15, 0.3, 0.5], desc: (v, t) => `아직 진화할 수 있는 자신의 포켓몬의 공격과 특수공격 +${pct(v)}.` + (t === 3 ? ' 대신 더 진화하지 않는 포켓몬은 −10%.' : '') },
  { id: 'p41', scope: 'player', name: '홀로서기', v: [0.3, 0.6, 1], desc: v => `트레이너와의 전투에서 한 마리만 싸워 이기면 상금 +${pct(v)}, 그 포켓몬이 받는 경험치 +${pct(v / 2)}.` },
  { id: 'p42', scope: 'player', name: '무결점', v: [0.2, 0.4, 0.8], desc: (v, t) => `트레이너에게 이길 때 쓰러진 자신의 포켓몬이 없으면 상금 +${pct(v)}.` + (t === 3 ? ' 대신 쓰러진 포켓몬이 있으면 −30%.' : '') },
  { id: 'p43', scope: 'player', name: '연승 행진', v: [0.05, 0.08, 0.12], desc: v => `포켓몬이 쓰러지지 않고 트레이너에게 이길 때마다 연승이 쌓여 상금이 ${pct(v)}씩 늘어난다 (10연승까지). 전투에서 포켓몬이 쓰러지면 연승이 끊긴다.` },
  { id: 'p44', scope: 'player', name: '복권', v: [0.3, 0.5, 0.8], desc: (v, t) => `스테이지가 시작될 때마다 ${pct(v)} 확률로 복권에 당첨되어 귀한 도구(마스터볼, 특성패치, 이상한사탕 3개 등) 하나를 받는다.` + (t === 3 ? ' 대신 스테이지마다 복권값 2,000원을 낸다.' : '') },
  { id: 'p45', scope: 'player', name: '변이 증강', v: [0.3, 0, 0], tiers: [1], desc: v => `다음 스테이지가 시작될 때 이 증강이 가지고 있지 않은 무작위 골드 증강(${pct(1 - v)}) 또는 프리즘 증강(${pct(v)})으로 바뀐다.` },
  { id: 'p46', scope: 'player', name: '악마의 계약', v: [0, 0, 0.12], tiers: [3], desc: v => `얻는 즉시 마스터볼 1개, 특성패치 1개, 이상한사탕 5개와 10,000원을 받는다. 대신 이번 등반 동안 자신의 포켓몬이 받는 피해 +${pct(v)}.` },
  { id: 'p47', scope: 'player', name: '스카우트', v: [0.1, 0.2, 0.35], desc: v => `트레이너에게 이기면 ${pct(v)} 확률로 그 트레이너의 포켓몬 하나가 동료가 된다 (파티나 박스에 자리가 있을 때).` },
  { id: 'p48', scope: 'player', name: '선봉장', v: [0.13, 0.18, 0.4], desc: (v, t) => `자신의 파티 첫 번째 포켓몬의 공격·특수공격·방어·특수방어·스피드 +${pct(v)}.` + (t === 3 ? ' 대신 나머지 포켓몬은 −5%.' : '') },
  { id: 'p49', scope: 'player', name: '최후의 보루', v: [0.4, 0.4, 0.6], desc: (v, t) => `자신의 마지막 포켓몬이 나오면 HP를 ${pct(v)} 회복한다.` + (t === 3 ? ' 공격·특수공격 중 높은 쪽과 스피드도 1랭크씩 오른다.' : t === 2 ? ' 공격·특수공격 중 높은 쪽도 1랭크 오른다.' : '') },
  { id: 'p50', scope: 'player', name: '보물 사냥꾼', v: [0.75, 1, 1], desc: (v, t) => (t === 1 ? `야생 포켓몬을 쓰러뜨리면 ${pct(v)} 확률로 보상을 고를 수 있다 (원래 50%).` : `야생 포켓몬을 쓰러뜨리면 반드시 보상을 고를 수 있고, 선택지 +${t - 1}.`) + (t === 3 ? ' 대신 트레이너 상금 −20%.' : '') },
  { id: 'p51', scope: 'player', name: '모험담', v: [300, 600, 1000], desc: (v, t) => `이벤트 칸에 들어갈 때마다 (스테이지 × ${v})원을 줍는다.` + (t === 3 ? ' 지닌 도구도 하나 줍는다.' : '') },
  { id: 'p52', scope: 'player', name: '야전 의무병', v: [0.25, 0.5, 0.3], desc: (v, t) => (t === 3 ? `전투에서 이기면 쓰러진 자신의 포켓몬 전원이 HP ${pct(v)}로 되살아난다.` : `전투에서 이기면 쓰러진 자신의 포켓몬 하나가 HP ${pct(v)}로 되살아난다.`) },
];

// ---------------- enemy-only, boss patterns (e26-e52) ----------------
const enemyTwist: AugmentConcept[] = [
  { id: 'e26', scope: 'enemy', name: '2페이즈', v: [0, 0.25, 0.5], desc: (v, t) => '자신의 에이스의 HP가 처음 절반 이하가 되면 2페이즈에 들어가 상태이상과 떨어진 능력이 회복되고, ' + (t === 1 ? '가장 높은 능력치가 1랭크 오른다.' : t === 2 ? `HP를 ${pct(v)} 회복하며 가장 높은 능력치가 1랭크 오른다.` : `HP를 ${pct(v)} 회복하며 공격·특수공격·스피드가 1랭크씩 오른다.`) },
  { id: 'e27', scope: 'enemy', name: '구원 요청', v: [0.35, 0.5, 1], desc: (v, t) => `자신의 마지막 포켓몬이 나오면 처음 쓰러졌던 자신의 포켓몬이 ${t === 3 ? 'HP를 모두 회복한 채로' : `HP ${pct(v)}로`} 되살아난다 (전투마다 한 번).` },
  { id: 'e28', scope: 'enemy', name: '압수', v: [3, 5, 99], desc: (v, t) => `상대 포켓몬이 ${t === 1 ? '처음 나올 때' : '나올 때마다'} ${t === 3 ? '그 전투 내내' : `${v}턴 동안`} 지닌 도구를 쓸 수 없게 된다.` },
  { id: 'e29', scope: 'enemy', name: '천적 연구', v: [0.25, 0.5, 0.7], desc: (v, t) => `상대 파티에서 가장 강한 포켓몬에게 자신의 포켓몬이 주는 피해 +${pct(v)}.` + (t === 3 ? ' 그 포켓몬에게 받는 피해도 −25%.' : '') },
  { id: 'e30', scope: 'enemy', name: '원한의 저주', v: [10, 6, 3], desc: (v, t) => `자신의 포켓몬을 공격으로 쓰러뜨린 상대 포켓몬은 저주를 받아 매 턴 최대 HP의 ${frac(v)}을 잃는다 (교체하면 풀린다). 증강 등반에서는 이긴 뒤에도 다음 ${t === 3 ? '두' : '한'} 번의 전투 동안 상대 포켓몬이 처음 나올 때 저주를 받는다.` },
  { id: 'e31', scope: 'enemy', name: '테라 군단', v: [0.1, 0.15, 0.3], needs: 'tera', desc: (v, t) => (t === 1 ? '자신의 포켓몬 두 마리까지' : '자신의 포켓몬 전원이') + ` 나오자마자 자신의 첫 번째 타입으로 테라스탈하고, 테라스탈한 동안 기술의 위력 +${pct(v)}.` + (t === 3 ? ' 테라스탈할 때 HP를 1/4 회복한다.' : '') },
  { id: 'e32', scope: 'enemy', name: '격노', v: [2, 3, 3], desc: (v, t) => (t === 3 ? `${v}턴마다 끝에 나와 있는 자신의 포켓몬이 격노해서 공격·특수공격·스피드가 1랭크씩 오른다.` : `${v}턴째가 끝나면 나와 있는 자신의 포켓몬이 격노해서 ${t === 1 ? '공격과 특수공격이' : '공격·특수공격·스피드가'} 1랭크 오른다 (한 번).`) },
  { id: 'e33', scope: 'enemy', name: '포효', v: [4, 2, 1], desc: (v, t) => `${t === 3 ? '매 턴 50% 확률로' : `${v}턴마다`} 자신의 포켓몬이 기술을 쓴 뒤 포효해서 상대 포켓몬을 강제로 교체시킨다.` + (t === 3 ? ' 끌려 나온 포켓몬은 최대 HP의 1/8 피해를 입는다.' : '') },
  { id: 'e34', scope: 'enemy', name: '결계', v: [12, 8, 5], desc: (v, t) => (t === 1 ? 'HP가 절반보다 많은 상대 포켓몬은 교체할 수 없고,' : '상대 포켓몬은 교체할 수 없고 (고스트 타입 제외),') + ` 갇힌 동안 매 턴 최대 HP의 ${frac(v)}을 잃는다.` },
  { id: 'e35', scope: 'enemy', name: '정화의 안개', v: [3, 2, 1], desc: (v, t) => `${v === 1 ? '매 턴' : `${v}턴마다`} 끝에 상대 포켓몬의 오른 능력과 자신의 포켓몬의 떨어진 능력이 원래대로 돌아가고, 자신의 포켓몬은 HP를 ${['', '1/12', '1/12', '1/10'][t]} 회복한다.` + (t >= 2 ? ' 자신의 포켓몬의 상태이상도 낫는다.' : '') },
  { id: 'e36', scope: 'enemy', name: '거대화', v: [1.2, 1.5, 2.2], desc: (v, t) => `자신의 에이스의 최대 HP ×${v}.` + (t === 3 ? ' 대신 에이스는 스피드가 1랭크 낮은 채로 나온다.' : '') },
  { id: 'e37', scope: 'enemy', name: '철갑', v: [0.6, 0.45, 0.5], desc: (v, t) => `${t === 3 ? '자신의 포켓몬은' : '자신의 에이스는'} 한 번의 공격으로 최대 HP의 ${pct(v)}보다 많은 피해를 받지 않는다.` },
  { id: 'e38', scope: 'enemy', name: '간파', v: [0.1, 0.15, 0.25], desc: v => `상대가 이미 자신의 파티에 맞힌 적 있는 기술은 다시 맞힐 때마다 피해가 ${pct(v)}씩 줄어든다 (최대 −${pct(v * 3)}).` },
  { id: 'e39', scope: 'enemy', name: '약점 연구', v: [1, 2, 3], desc: (_v, t) => `${t === 1 ? '자신의 에이스가' : '자신의 포켓몬 전원이'} 상대 파티의 가장 강한 포켓몬에게 효과가 굉장한 기술을 배워 온다.` + (t === 3 ? ' 그 포켓몬에게 효과가 굉장한 공격의 피해도 +50%.' : '') },
  { id: 'e40', scope: 'enemy', name: '진동파', v: [6, 5, 3], desc: (v, t) => `${t === 3 ? '2턴마다' : '3턴마다'} 턴이 끝날 때 상대 포켓몬이 최대 HP의 ${frac(v)}의 피해를 입는다.` },
  { id: 'e41', scope: 'enemy', name: '현혹', v: [0.3, 0.5, 0.75], desc: v => `상대 포켓몬이 나올 때마다 ${pct(v)} 확률로 혼란에 빠진다.` },
  { id: 'e42', scope: 'enemy', name: '봉인의 비늘', v: [10, 8, 6], desc: (v, t) => `자신의 포켓몬이 공격을 맞으면 ${t === 3 ? '반드시' : `${t === 1 ? '50%' : '70%'} 확률로`} 그 기술을 4턴 동안 쓸 수 없게 만들고, 공격한 포켓몬은 최대 HP의 ${frac(v)}의 피해를 입는다.` },
  { id: 'e43', scope: 'enemy', name: '대비책', v: [1, 0.7, 1], desc: (v, t) => ['', '자신의 첫 포켓몬이 처음 나올 때 상대 포켓몬의 타입 기술을 반감하는 타입이 하나 더해진다.', `자신의 포켓몬이 나올 때마다 ${pct(v)} 확률로 상대 포켓몬의 타입 기술을 반감하는 타입이 하나 더해진다.`, '자신의 포켓몬이 나올 때마다, 그리고 상대 포켓몬이 바뀔 때마다 그 상대의 타입 기술을 반감하는 타입이 하나 더해진다.'][t] },
  { id: 'e44', scope: 'enemy', name: '회복 금지', v: [5, 5, 99], desc: (v, t) => `상대 포켓몬이 ${t === 1 ? '처음 나올 때' : '나올 때마다'} ${t === 3 ? '그 전투 내내' : `${v}턴 동안`} 회복할 수 없게 된다. 자신의 포켓몬은 매 턴 최대 HP의 ${['', '1/24', '1/16', '1/10'][t]}을 회복한다.` },
  { id: 'e45', scope: 'enemy', name: '분노의 일격', v: [0.3, 0.5, 0.75], desc: v => `자신의 포켓몬이 공격을 맞으면 분노해서 다음에 쓰는 기술의 위력 +${pct(v)}.` },
  { id: 'e46', scope: 'enemy', name: '지휘관', v: [0.1, 0.15, 0.35], desc: v => `자신의 에이스가 대기하는 동안 나와 있는 자신의 포켓몬의 공격·특수공격·방어·특수방어 +${pct(v)}.` },
  { id: 'e47', scope: 'enemy', name: '보호 결계', v: [0.05, 0.15, 0.3], desc: (v, t) => `자신의 포켓몬은 급소에 맞지 않${t >= 2 ? '고, 상대 기술의 추가효과도 받지 않는다' : '는다'}. 나온 뒤 처음 받는 공격의 피해 −${pct(v)}.` },
  { id: 'e48', scope: 'enemy', name: '후방 치료', v: [12, 5, 2], desc: (v, t) => `대기 중인 자신의 포켓몬은 매 턴 최대 HP의 ${frac(v)}을 회복한다.` + (t === 3 ? ' 나와 있는 포켓몬도 1/16을 회복한다.' : '') },
  { id: 'e49', scope: 'enemy', name: '기선 위협', v: [0.75, 0.35, 0.6], desc: (v, t) => (t === 1 ? `자신의 첫 포켓몬이 처음 나온 턴에 ${pct(v)} 확률로 상대 포켓몬이 풀이 죽어 움직이지 못한다.` : `자신의 포켓몬이 ${t === 2 ? '처음 나올 때마다' : '나올 때마다'} ${pct(v)} 확률로 상대 포켓몬이 그 턴에 풀이 죽어 움직이지 못한다.`) },
  { id: 'e50', scope: 'enemy', name: '유언의 함정', v: [1, 2, 3], desc: (_v, t) => `자신의 포켓몬이 쓰러지면 상대 진영에 ${['', '압정뿌리기가 한 겹', '스텔스록과 압정뿌리기 한 겹이', '스텔스록, 압정뿌리기 한 겹, 독압정 한 겹이'][t]} 깔린다.` },
  // Tier-only ideas.
  { id: 'e51', scope: 'enemy', name: '도발꾼', v: [3, 0, 0], tiers: [1], desc: v => `자신의 포켓몬이 나올 때마다 상대 포켓몬이 ${v}턴 동안 도발에 넘어가고, 도발에 넘어간 포켓몬의 명중률 −10%.` },
  { id: 'e52', scope: 'enemy', name: '두 번째 목숨', v: [0, 0, 1], tiers: [3], desc: () => '자신의 마지막 포켓몬은 처음 쓰러질 때 HP를 모두 회복하고 되살아난다. 대신 되살아나면 공격과 특수공격이 1랭크 떨어진다.' },
];

/** Only in 완전 운빨 대전: luck-flavoured battle effects. */
const luck: AugmentConcept[] = [
  { id: 'l01', scope: 'luck', name: '행운의 일격', v: [0.1, 0.15, 0.25], desc: (v, t) => `자신의 포켓몬의 기술이 ${pct(v)} 확률로 위력 2배가 된다.` + (t === 3 ? ' 대신 10% 확률로 위력이 절반이 된다.' : '') },
  { id: 'l02', scope: 'luck', name: '기적의 버팀', v: [0.15, 0.25, 0.4], desc: (v, t) => `자신의 포켓몬이 쓰러질 공격을 받아도 ${pct(v)} 확률로 HP 1로 버틴다.` + (t === 3 ? ' 대신 받는 피해 +5%.' : '') },
  { id: 'l03', scope: 'luck', name: '운수 대통', v: [1, 1, 2], desc: (v, t) => `자신의 포켓몬의 급소율 +${v}랭크.` + (t === 2 ? ' 급소 피해 +20%.' : t === 3 ? ' 대신 급소가 아닌 공격의 위력 −10%.' : '') },
  { id: 'l04', scope: 'luck', name: '행운의 샘', v: [0.25, 0.35, 0.5], desc: v => `턴이 끝날 때 자신의 포켓몬이 ${pct(v)} 확률로 최대 HP의 1/8을 회복한다.` },
  { id: 'l05', scope: 'luck', name: '혼돈의 손길', v: [0.06, 0.1, 0.15], desc: (v, t) => `자신의 포켓몬의 공격이 맞으면 ${pct(v)} 확률로 상대가 화상·마비·독·잠듦 중 하나에 걸린다.` + (t === 3 ? ' 대신 자신도 5% 확률로 걸린다.' : '') },
  { id: 'l06', scope: 'luck', name: '주사위 회피', v: [0.05, 0.08, 0.12], desc: v => `상대의 기술이 ${pct(v)} 확률로 자신의 포켓몬에게 빗나간다.` },
];

export const CONCEPTS: AugmentConcept[] = [...typeConcepts, ...sharedRest, ...sharedTwist, ...player, ...playerTwist, ...enemy, ...enemyTwist, ...luck];
export const CONCEPT = Object.fromEntries(CONCEPTS.map(c => [c.id, c])) as Record<string, AugmentConcept>;

/** A concrete augment: concept + tier, written "s05:2". */
export interface Augment {
  key: string;
  concept: AugmentConcept;
  tier: Tier;
  name: string;
  desc: string;
  value: number;
}
export function augment(key: string): Augment | undefined {
  const [id, t] = key.split(':');
  const c = CONCEPT[id];
  const tier = Number(t) as Tier;
  if (!c || ![1, 2, 3].includes(tier) || !hasTier(c, tier)) return undefined;
  const value = c.v[tier - 1];
  return { key, concept: c, tier, name: c.name, desc: c.desc(value, tier), value };
}
export const ALL_AUGMENTS: Augment[] = CONCEPTS.flatMap(c => ([1, 2, 3] as Tier[]).filter(t => hasTier(c, t)).map(t => augment(`${c.id}:${t}`)!));

/** Per-holder lookup used by battle hooks: concept id -> tier. */
export type AugSet = Record<string, Tier>;
export function toSet(keys: string[]): AugSet {
  const out: AugSet = {};
  for (const k of keys) {
    const a = augment(k);
    if (a && (out[a.concept.id] ?? 0) < a.tier) out[a.concept.id] = a.tier;
  }
  return out;
}


export type Category = 'attack' | 'defense' | 'speed' | 'heal' | 'status' | 'field' | 'money' | 'growth' | 'map' | 'twist' | 'gamble' | 'party' | 'boss' | 'rule';
export const CATEGORY_KO: Record<Category, string> = { attack: '공격', defense: '방어', speed: '스피드·랭크', heal: '회복', status: '상태·간접', field: '날씨·필드', money: '경제', growth: '포획·성장', map: '지도·보상', twist: '변칙', gamble: '도박', party: '파티 구성', boss: '보스 패턴', rule: '전장 규칙·저주' };
const CAT: Record<string, Category> = {};
const put = (c: Category, ids: string) => ids.split(' ').forEach(id => (CAT[id] = c));
put('defense', 's21 s22 s34 s37 s38 s46 s50 e11 e14 e17 e22 e25');
put('speed', 's23 s47 s49 e04 e08 e12 e13 e15 e19');
put('heal', 's33 s39 s40 s45 e09 e23');
put('status', 's26 s32 s41 e10 e18');
put('field', 's43 s44 e01 e02');
put('money', 'p01 p02 p03 p11 p16 p19 p25');
put('growth', 'p04 p05 p06 p08 p09 p10 p12 p13 p14 p15 p18 p22');
put('map', 'p07 p17 p20 p21 p23 p24');
// The battle twists and boss patterns (s51-s77, p26-p52, e26-e52).
put('twist', 's52 s53 s54 s55 s56 s57 s60 s62 s63 s67 s68 s72 s73 s75 s76');
put('heal', 's51 s64 s69 s74 s77 p52');
put('status', 's70');
put('field', 's58');
put('attack', 's59 s65 s66 s71');
put('gamble', 's61 p26 p44 p45 p46');
put('money', 'p31 p32 p41 p42 p43 p51');
put('growth', 'p27 p28 p33 p34 p35 p47');
put('map', 'p29 p30 p50');
put('party', 'p36 p37 p38 p39 p40 p48 p49');
put('boss', 'e26 e27 e29 e31 e32 e33 e36 e37 e38 e39 e45 e46 e52');
put('rule', 'e28 e30 e34 e35 e40 e41 e42 e43 e44 e47 e48 e49 e50 e51');
/** Category for the dex filter (anything not listed is an attack augment or an enemy team booster). */
export const categoryOf = (id: string): Category => CAT[id] ?? 'attack';

/** Remember augment picks and clears for the dex. */
export function recordAugments(meta: { augStats?: Record<string, { picked: number; cleared: number }> }, keys: string[], kind: 'picked' | 'cleared') {
  const st = (meta.augStats ??= {});
  for (const k of keys) (st[k] ??= { picked: 0, cleared: 0 })[kind]++;
}
