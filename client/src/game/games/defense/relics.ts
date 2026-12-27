// 타워 디펜스: 소장품. Each is one of the games' own items with what it does HERE (the name and picture are the item's). `Fx` is all a 소장품, a 분대, a 층의 이변 or a 난이도 can change:
// numbers added to members (front/engine.ts reads them by name), the battle's own settings, and the run's. A new 소장품 = one row (tests check the item exists and its text names every number).
import type { K, Pos } from '../front';

export interface Fx {
  /** added to every member / by 포지션 / by one of its types / at 승급 0-1 / at 승급 2 */ all?: K; pos?: Partial<Record<Pos, K>>; type?: Record<string, K>; low?: K; top?: K;
  /** 배치 코스트 at the start, more a second, 배치 상한, 편성 상한 */ cost0?: number; rate?: number; limit?: number; cap?: number; /** the foes' numbers times 1 + these */ foe?: { hp?: number; atk?: number; def?: number; spd?: number }; rules?: K;
  /** at once, when it is got */ lives?: number; maxLives?: number; coins?: number; balls?: number; exp?: number;
  /** for the rest of the run: coins and 지휘 경험치 times 1 + these, the 상인's prices, balls off a recruit / a 승급, coins for a battle with nobody let through, one more reward to choose from, lives back after an 우두머리, 난입 chance added */
  coinK?: number; expK?: number; shopK?: number; ballCut?: number; promoCut?: number; clean?: number; pick?: number; mend?: number; bonus?: number;
}
export interface Relic { id: string; /** 1 흔함, 2 드묾, 3 귀함, 4 대가가 따름 */ tier: 1 | 2 | 3 | 4; text: string; fx: Fx; set?: string; /** shut until (records.ts `opened`) */ lock?: string; /** never drawn: given by an event */ key?: boolean }
const r = (id: string, tier: Relic['tier'], text: string, fx: Fx, o: Partial<Relic> = {}): Relic => ({ id, tier, text, fx, ...o });
const TYPES: [string, string, string][] = [['flameplate', 'Fire', '불꽃'], ['splashplate', 'Water', '물'], ['meadowplate', 'Grass', '풀'], ['zapplate', 'Electric', '전기'], ['icicleplate', 'Ice', '얼음'], ['fistplate', 'Fighting', '격투'], ['mindplate', 'Psychic', '에스퍼'], ['dracoplate', 'Dragon', '드래곤'],
  ['dreadplate', 'Dark', '악'], ['ironplate', 'Steel', '강철'], ['spookyplate', 'Ghost', '고스트'], ['pixieplate', 'Fairy', '페어리'], ['toxicplate', 'Poison', '독'], ['earthplate', 'Ground', '땅'], ['stoneplate', 'Rock', '바위'], ['skyplate', 'Flying', '비행'], ['insectplate', 'Bug', '벌레'], ['silkscarf', 'Normal', '노말']];

export const RELIC_LIST: Relic[] = [
  // ---- a type's own: 플레이트 묶음 (the 실크스카프 counts with them)
  ...TYPES.map(([id, t, ko]) => r(id, 1, `${ko} 타입 포켓몬의 공격 +14%, HP +8%`, { type: { [t]: { atk: 0.14, hp: 0.08 } } }, { set: 'plate' })),
  // ---- a 포지션's own
  r('quickclaw', 1, '뱅가드의 배치 코스트 -2, 공격 +8%', { pos: { vanguard: { costCut: 2, atk: 0.08 } } }), r('focussash', 2, '뱅가드의 HP +20%, 쓰러뜨릴 때마다 배치 코스트 +1', { pos: { vanguard: { hp: 0.2, killCost: 1 } } }),
  r('muscleband', 1, '가드의 공격 +12%', { pos: { guard: { atk: 0.12 } } }), r('blackbelt', 2, '가드의 공격 속도 +10%, 급소 확률 +8%', { pos: { guard: { aspd: 0.1, crit: 0.08 } } }),
  r('rockyhelmet', 1, '디펜더의 방어 +15%, 받는 피해 -5%', { pos: { defender: { def: 0.15, dr: 0.05 } } }), r('assaultvest', 2, '디펜더의 HP +22%, 초당 HP 0.6% 회복', { pos: { defender: { hp: 0.22, regen: 0.006 } } }),
  r('scopelens', 1, '스나이퍼의 급소 확률 +12%', { pos: { sniper: { crit: 0.12 } } }), r('razorclaw', 2, '스나이퍼의 공격 +10%, 적의 방어를 15% 무시', { pos: { sniper: { atk: 0.1, pierce: 0.15 } } }),
  r('wiseglasses', 1, '캐스터의 공격 +12%', { pos: { caster: { atk: 0.12 } } }), r('twistedspoon', 2, '캐스터의 기술 위력 +18%, 배치 코스트 -2', { pos: { caster: { skillK: 0.18, costCut: 2 } } }),
  r('bigroot', 1, '메딕의 회복량 +15%', { pos: { medic: { atk: 0.15 } } }), r('mentalherb', 2, '메딕의 공격 속도 +12%, 배치 코스트 -2', { pos: { medic: { aspd: 0.12, costCut: 2 } } }),
  r('lightclay', 1, '서포터의 기술 위력 +15%, HP +10%', { pos: { supporter: { skillK: 0.15, hp: 0.1 } } }), r('laggingtail', 2, '서포터의 공격 속도 +12%, 상태 이상 수치를 25% 더 쌓음', { pos: { supporter: { aspd: 0.12, grace: 0.25 } } }),
  r('redcard', 1, '스페셜리스트의 배치 코스트 -3', { pos: { specialist: { costCut: 3 } } }), r('ejectbutton', 2, '스페셜리스트의 공격 +15%, 받는 공격의 10%를 피함', { pos: { specialist: { atk: 0.15, dodge: 0.1 } } }),
  // ---- 구애 묶음
  r('choiceband', 2, '모든 아군의 공격 +7%', { all: { atk: 0.07 } }, { set: 'choice' }), r('choicespecs', 2, '모든 아군의 기술 위력 +12%', { all: { skillK: 0.12 } }, { set: 'choice' }), r('choicescarf', 2, '모든 아군의 공격 속도 +7%', { all: { aspd: 0.07 } }, { set: 'choice' }),
  // ---- 열매 묶음
  r('oranberry', 1, '목숨 +1', { lives: 1 }, { set: 'berry' }), r('sitrusberry', 2, '목숨 +2', { lives: 2 }, { set: 'berry' }), r('lumberry', 1, '모든 아군에게 쌓인 상태 이상 수치가 빨리 빠짐', { all: { shed: 80 } }, { set: 'berry' }),
  r('liechiberry', 1, '모든 아군의 공격 +5%', { all: { atk: 0.05 } }, { set: 'berry' }), r('ganlonberry', 1, '모든 아군의 방어 +10%', { all: { def: 0.1 } }, { set: 'berry' }), r('salacberry', 1, '모든 아군의 공격 속도 +5%', { all: { aspd: 0.05 } }, { set: 'berry' }),
  r('petayaberry', 1, '모든 아군의 기술 위력 +8%', { all: { skillK: 0.08 } }, { set: 'berry' }), r('custapberry', 1, '시작 배치 코스트 +4', { cost0: 4 }, { set: 'berry' }),
  // ---- 볼 묶음: the run's own numbers
  r('greatball', 1, '몬스터볼 +3', { balls: 3 }, { set: 'ball' }), r('ultraball', 2, '몬스터볼 +5', { balls: 5 }, { set: 'ball' }), r('premierball', 1, '몬스터볼 +2, 코인 +2', { balls: 2, coins: 2 }, { set: 'ball' }),
  r('luxuryball', 2, '상인의 값 -20%', { shopK: -0.2 }, { set: 'ball' }), r('healball', 2, '우두머리를 쓰러뜨릴 때마다 목숨 +1', { mend: 1 }, { set: 'ball' }), r('friendball', 3, '편성 상한 +1, 배치 상한 +1', { cap: 1, limit: 1 }, { set: 'ball', lock: 'w1' }),
  r('nestball', 1, '승급 0 · 1인 아군의 배치 코스트 -2', { low: { costCut: 2 } }, { set: 'ball' }), r('quickball', 1, '시작 배치 코스트 +5', { cost0: 5 }, { set: 'ball' }), r('timerball', 2, '배치 코스트가 15% 빨리 참', { rate: 0.15 }, { set: 'ball' }),
  r('duskball', 1, '난입 포켓몬이 나올 확률 +15%p', { bonus: 0.15 }, { set: 'ball' }), r('repeatball', 2, '작전 보상의 선택지 +1', { pick: 1 }, { set: 'ball' }), r('levelball', 1, '지휘 경험치 +40', { exp: 40 }, { set: 'ball' }),
  r('heavyball', 2, '영입에 드는 몬스터볼 -1', { ballCut: 1 }, { set: 'ball' }), r('moonball', 2, '승급에 드는 몬스터볼 -1', { promoCut: 1 }, { set: 'ball', lock: 'w1' }), r('cherishball', 3, '목숨 최대치 +1, 목숨 +1', { maxLives: 1, lives: 1 }, { set: 'ball', lock: 'd2' }),
  r('masterball', 3, '몬스터볼 +8', { balls: 8 }, { set: 'ball', lock: 'w3' }),
  // ---- for everybody
  r('leftovers', 2, '모든 아군이 초당 HP 0.5% 회복', { all: { regen: 0.005 } }), r('shellbell', 1, '모든 아군의 HP +8%', { all: { hp: 0.08 } }), r('brightpowder', 2, '모든 아군이 받는 공격의 6%를 피함', { all: { dodge: 0.06 } }),
  r('expertbelt', 2, '모든 아군이 적의 방어를 10% 무시', { all: { pierce: 0.1 } }), r('eviolite', 2, '승급 0 · 1인 아군의 HP +20%, 방어 +20%', { low: { hp: 0.2, def: 0.2 } }), r('powerherb', 1, '시작 배치 코스트 +6', { cost0: 6 }),
  r('boosterenergy', 2, '모든 아군이 적을 쓰러뜨릴 때마다 공격 +3% (최대 +30%)', { all: { moxie: 0.03 } }, { lock: 'w1' }), r('covertcloak', 1, '모든 아군의 받는 피해 -4%', { all: { dr: 0.04 } }), r('kingsrock', 3, '승급 2인 아군의 공격 +12%, HP +12%', { top: { atk: 0.12, hp: 0.12 } }, { lock: 'd2' }),
  r('smokeball', 1, '철수할 때 돌려받는 배치 코스트 +25%', { rules: { refund: 0.25 } }), r('shedshell', 1, '재배치 대기 시간 -25%', { rules: { redeploy: -0.25 } }), r('metronome', 2, '모든 아군의 급소 확률 +6%', { all: { crit: 0.06 } }),
  r('ironball', 2, '적의 이동 속도 -8%', { foe: { spd: -0.08 } }), r('stickybarb', 1, '적의 방어 -10%', { foe: { def: -0.1 } }), r('cleansetag', 2, '적의 공격 -8%', { foe: { atk: -0.08 } }), r('widelens', 3, '배치 상한 +1', { limit: 1 }, { lock: 'w1' }),
  r('airballoon', 1, '비행 타입 포켓몬의 배치 코스트 -3', { type: { Flying: { costCut: 3 } } }), r('safetygoggles', 1, '모든 아군의 방어 +6%, HP +4%', { all: { def: 0.06, hp: 0.04 } }), r('protectivepads', 2, '저지 중인 아군의 방어를 받쳐 줌: 가드 · 디펜더의 받는 피해 -6%', { pos: { guard: { dr: 0.06 }, defender: { dr: 0.06 } } }),
  r('throatspray', 2, '캐스터 · 서포터의 공격 속도 +8%', { pos: { caster: { aspd: 0.08 }, supporter: { aspd: 0.08 } } }), r('loadeddice', 2, '스나이퍼 · 스페셜리스트의 공격 +8%', { pos: { sniper: { atk: 0.08 }, specialist: { atk: 0.08 } } }),
  // ---- coins and growth
  r('amuletcoin', 2, '작전에서 얻는 코인 +50%', { coinK: 0.5 }), r('luckyegg', 2, '지휘 경험치 +20%', { expK: 0.2 }), r('nugget', 1, '코인 +6', { coins: 6 }), r('bignugget', 2, '코인 +12', { coins: 12 }), r('pearl', 1, '코인 +3, 몬스터볼 +1', { coins: 3, balls: 1 }),
  r('rarecandy', 2, '지휘 경험치 +80', { exp: 80 }), r('soothebell', 1, '아무도 놓치지 않은 작전마다 코인 +1', { clean: 1 }), r('heartscale', 3, '영입 · 승급에 드는 몬스터볼 -1', { ballCut: 1, promoCut: 1 }, { lock: 'd4' }), r('sacredash', 3, '목숨 최대치 +2, 목숨 +2', { maxLives: 2, lives: 2 }, { lock: 'd4' }),
  // ---- 대가가 따르는 것
  r('lifeorb', 4, '모든 아군의 공격 +22%, 대신 받는 피해 +12%', { all: { atk: 0.22, dr: -0.12 } }), r('flameorb', 4, '적의 HP -12%, 대신 적의 공격 +12%', { foe: { hp: -0.12, atk: 0.12 } }, { lock: 'w1' }),
  r('toxicorb', 4, '적의 방어 -25%, 대신 적의 이동 속도 +8%', { foe: { def: -0.25, spd: 0.08 } }, { lock: 'w1' }), r('weaknesspolicy', 4, '모든 아군의 기술 위력 +30%, 대신 목숨 최대치 -1', { all: { skillK: 0.3 }, maxLives: -1 }, { lock: 'd2' }),
  r('ringtarget', 4, '코인 +15, 대신 적의 HP +8%', { coins: 15, foe: { hp: 0.08 } }), r('machobrace', 4, '모든 아군의 HP +25%, 대신 배치 코스트 +2', { all: { hp: 0.25, costCut: -2 } }, { lock: 'd2' }),
  r('blunderpolicy', 4, '배치 상한 +2, 대신 시작 배치 코스트 -6', { limit: 2, cost0: -6 }, { lock: 'd4' }), r('berserkgene', 4, '모든 아군의 공격 속도 +18%, 대신 방어 -20%', { all: { aspd: 0.18, def: -0.2 } }, { lock: 'd6' }),
  // ---- only from an event
  r('oddkeystone', 3, '최종 우두머리를 넘으면 뒤틀린 틈(숨은 층)이 열립니다', {}, { key: true }),
];
export const RELICS: Record<string, Relic> = Object.fromEntries(RELIC_LIST.map(x => [x.id, x]));
/** 묶음: holding `need` of a set adds its `fx`. */
export interface RelicSet { id: string; ko: string; steps: { need: number; text: string; fx: Fx }[] }
export const SETS: RelicSet[] = [
  { id: 'plate', ko: '플레이트 묶음', steps: [{ need: 3, text: '모든 아군의 공격 +5%', fx: { all: { atk: 0.05 } } }, { need: 6, text: '시작 배치 코스트 +6', fx: { cost0: 6 } }] },
  { id: 'choice', ko: '구애 묶음', steps: [{ need: 2, text: '모든 아군의 HP +8%', fx: { all: { hp: 0.08 } } }, { need: 3, text: '모든 아군의 급소 확률 +10%', fx: { all: { crit: 0.1 } } }] },
  { id: 'berry', ko: '열매 묶음', steps: [{ need: 3, text: '모든 아군이 초당 HP 0.4% 회복', fx: { all: { regen: 0.004 } } }, { need: 5, text: '배치 코스트가 10% 빨리 참', fx: { rate: 0.1 } }] },
  { id: 'ball', ko: '볼 묶음', steps: [{ need: 3, text: '영입에 드는 몬스터볼 -1', fx: { ballCut: 1 } }, { need: 6, text: '편성 상한 +1', fx: { cap: 1 } }] },
];
export const TIER_KO = ['', '흔함', '드묾', '귀함', '대가'] as const;
/** Adds `b` into `a` (numbers add up, tables key by key). */
export function addFx(a: Fx, b: Fx | undefined): Fx {
  if (!b) return a; const A = a as Record<string, unknown>;
  for (const [k, v] of Object.entries(b)) {
    if (typeof v === 'number') A[k] = ((A[k] as number) ?? 0) + v;
    else if (k === 'pos' || k === 'type') { const t = (A[k] ??= {}) as Record<string, K>; for (const [q, kk] of Object.entries(v as Record<string, K>)) { const d = (t[q] ??= {}); for (const [n, x] of Object.entries(kk)) d[n] = (d[n] ?? 0) + x; } }
    else { const d = (A[k] ??= {}) as K; for (const [n, x] of Object.entries(v as K)) d[n] = (d[n] ?? 0) + x; }
  }
  return a;
}
/** What a list of 소장품 adds up to, their 묶음 included. */
export function relicFx(ids: readonly string[]): Fx {
  const out: Fx = {}; for (const id of ids) addFx(out, RELICS[id]?.fx);
  for (const s of SETS) { const n = ids.filter(id => RELICS[id]?.set === s.id).length; for (const st of s.steps) if (n >= st.need) addFx(out, st.fx); }
  return out;
}
/** Got once and gone: such a 소장품 cannot be handed on in a 맞바꾸기. */
export const spent = (x: Relic) => !!(x.fx.lives || x.fx.maxLives || x.fx.coins || x.fx.balls || x.fx.exp || x.key);
