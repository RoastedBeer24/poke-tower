// Augment definitions for the Augment Climb mode.
// 100 augment ideas x 3 tiers (Silver / Gold / Prism) = 300 augments:
//   - 50 shared (battle effects; the player and enemy trainers can both have them)
//   - 25 player-only (economy, catching, growth, map...)
//   - 25 enemy-only (boss patterns: opening weather, ace power, hazards...)
// Every description talks about "자신의 포켓몬 / 자신의 파티": the trainer who holds the augment.
// Tier values are kept modest on Silver; Prism is strong but usually comes with a cost.
import { TYPES, koType } from '../dex';
import { iga } from '../battle/josa';

export type Tier = 1 | 2 | 3;
export type Scope = 'shared' | 'player' | 'enemy' | 'luck';
export const TIER_KO: Record<Tier, string> = { 1: '실버', 2: '골드', 3: '프리즘' };

export interface AugmentConcept {
  id: string; // s01..s50, p01..p25, e01..e25
  scope: Scope;
  name: string;
  /** Numbers per tier (Silver, Gold, Prism); meaning depends on the augment. */
  v: [number, number, number];
  desc: (v: number, tier: Tier) => string;
  /** Some ideas only make sense with a gimmick switched on. */
  needs?: 'tera' | 'mega';
}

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

/** Only in 완전 운빨 대전: luck-flavoured battle effects. */
const luck: AugmentConcept[] = [
  { id: 'l01', scope: 'luck', name: '행운의 일격', v: [0.1, 0.15, 0.25], desc: (v, t) => `자신의 포켓몬의 기술이 ${pct(v)} 확률로 위력 2배가 된다.` + (t === 3 ? ' 대신 10% 확률로 위력이 절반이 된다.' : '') },
  { id: 'l02', scope: 'luck', name: '기적의 버팀', v: [0.15, 0.25, 0.4], desc: (v, t) => `자신의 포켓몬이 쓰러질 공격을 받아도 ${pct(v)} 확률로 HP 1로 버틴다.` + (t === 3 ? ' 대신 받는 피해 +5%.' : '') },
  { id: 'l03', scope: 'luck', name: '운수 대통', v: [1, 1, 2], desc: (v, t) => `자신의 포켓몬의 급소율 +${v}랭크.` + (t === 2 ? ' 급소 피해 +20%.' : t === 3 ? ' 대신 급소가 아닌 공격의 위력 −10%.' : '') },
  { id: 'l04', scope: 'luck', name: '행운의 샘', v: [0.25, 0.35, 0.5], desc: v => `턴이 끝날 때 자신의 포켓몬이 ${pct(v)} 확률로 최대 HP의 1/8을 회복한다.` },
  { id: 'l05', scope: 'luck', name: '혼돈의 손길', v: [0.06, 0.1, 0.15], desc: (v, t) => `자신의 포켓몬의 공격이 맞으면 ${pct(v)} 확률로 상대가 화상·마비·독·잠듦 중 하나에 걸린다.` + (t === 3 ? ' 대신 자신도 5% 확률로 걸린다.' : '') },
  { id: 'l06', scope: 'luck', name: '주사위 회피', v: [0.05, 0.08, 0.12], desc: v => `상대의 기술이 ${pct(v)} 확률로 자신의 포켓몬에게 빗나간다.` },
];

export const CONCEPTS: AugmentConcept[] = [...typeConcepts, ...sharedRest, ...player, ...enemy, ...luck];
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
  if (!c || ![1, 2, 3].includes(tier)) return undefined;
  const value = c.v[tier - 1];
  return { key, concept: c, tier, name: c.name, desc: c.desc(value, tier), value };
}
export const ALL_AUGMENTS: Augment[] = CONCEPTS.flatMap(c => ([1, 2, 3] as Tier[]).map(t => augment(`${c.id}:${t}`)!));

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


export type Category = 'attack' | 'defense' | 'speed' | 'heal' | 'status' | 'field' | 'money' | 'growth' | 'map';
export const CATEGORY_KO: Record<Category, string> = { attack: '공격', defense: '방어', speed: '스피드·랭크', heal: '회복', status: '상태·간접', field: '날씨·필드', money: '경제', growth: '포획·성장', map: '지도·보상' };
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
/** Category for the dex filter (anything not listed is an attack augment or an enemy team booster). */
export const categoryOf = (id: string): Category => CAT[id] ?? 'attack';

/** Remember augment picks and clears for the dex. */
export function recordAugments(meta: { augStats?: Record<string, { picked: number; cleared: number }> }, keys: string[], kind: 'picked' | 'cleared') {
  const st = (meta.augStats ??= {});
  for (const k of keys) (st[k] ??= { picked: 0, cleared: 0 })[kind]++;
}
