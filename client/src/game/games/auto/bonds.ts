// 유대: what Pokemon standing on the field together wake. Two kinds: 타입 유대 (the frame of a team: wakes at three different
// Pokemon and is stronger at six, in a game that has kinds enough for that (else two and four: roster.ts `stepsFor`), and keeps a
// 축적 that grows the whole game by a rule of its own) and 곁 유대 (포지션 and 표식: wakes at two, some stronger at three).
// Everything here is data and counting; what a step does in a fight is effects.ts (numbers the shared battle reads by name),
// which reads `FightBonds` (step and the numbers worked out here). The words here and the numbers there are kept side by side.
import { TYPES, koType } from '../../dex';
import { LINES, lineOf, marksOf, typesOf, MARK, POS_IDS, posName, type Mark, type Pos } from './roster';

export const STACK_MAX = 999;
export interface BondDef {
  id: string; kind: 'type' | 'pos' | 'mark'; name: string; at: number[];
  /** value = a + b x 축적 (cap); `w` = a second number of the same shape. */
  v: [number, number, number?]; w?: [number, number, number?];
  /** What it does at each step ({v} / {w} = the numbers now) and how its 축적 grows. */
  text: string[]; grow: string; bench?: boolean;
}
const T = (id: string, v: BondDef['v'], t1: string, t2: string, grow: string, w?: BondDef['w']): BondDef => ({ id, kind: 'type', name: koType(id), at: [3, 6], v, w, text: [t1, t2], grow });
const P = (id: Pos, at: number[], v: BondDef['v'], text: string[]): BondDef => ({ id, kind: 'pos', name: posName(id), at, v, text, grow: '깨어 있는 채로 라운드를 시작할 때마다 +2' });
const M = (id: Mark, at: number[], v: BondDef['v'], text: string[], bench?: boolean): BondDef => ({ id, kind: 'mark', name: MARK[id].name, at, v, text, bench, grow: '깨어 있는 채로 라운드를 시작할 때마다 +2' });

export const BONDS: BondDef[] = [
  T('Normal', [3, 0.06, 10], '깨어 있는 유대 하나마다 모두의 공격 +{v}%', '승급한 노말 포켓몬의 기술 위력 +40%', '라운드를 버틸 때마다 깨어 있는 유대 수만큼'),
  T('Fire', [18, 0.7, 120], '불꽃 포켓몬의 공격 +{v}%', '불꽃 포켓몬의 공격이 맞은 자리에서 한 번 더 터져 둘레에 40%의 피해', '불꽃 포켓몬이 적을 쓰러뜨릴 때마다 +1'),
  T('Water', [25, 0.8, 150], '물 포켓몬의 HP +{v}%', '라운드마다 처음 쓰러지는 물 포켓몬 셋이 잠시 뒤 제자리로 돌아옴', '내 포켓몬이 쓰러질 때마다 그 등급만큼'),
  T('Electric', [35, 0.5, 90], '전기 포켓몬의 공격이 가까운 적 하나에게 {v}%의 위력으로 튐', '튄 전기에 맞은 적이 0.4초 멈춤', '전기 포켓몬이 기술을 쓸 때마다 +1'),
  T('Grass', [0.6, 0.012, 3], '모두가 1초마다 HP {v}% 회복', '풀 포켓몬이 준 피해의 10%만큼 범위 안의 가장 다친 아군을 회복', '라운드가 끝날 때 서 있는 풀 포켓몬마다 +2'),
  T('Ice', [20, 0.3, 60], '얼음 포켓몬에게 맞은 적이 2초 동안 {v}% 느려짐', '얼음 포켓몬에게 맞은 적의 공격과 방어 -20% (3초)', '느려진 적이 쓰러질 때마다 +1'),
  T('Fighting', [30, 0.6, 150], '격투 포켓몬이 같은 적을 때릴수록 피해 +10%씩, {v}%까지', '격투 포켓몬이 붙잡은 적 모두를 한꺼번에 때림', '한 마리도 놓치지 않은 라운드는 +6, 아니면 +2'),
  T('Poison', [25, 0.5, 120], '모두가 쌓는 상태 이상 수치 +{v}%', '상태 이상이 터진 적에게 모두가 주는 피해 +25%', '상태 이상 수치가 쌓인 적이 쓰러질 때마다 +1'),
  T('Ground', [22, 0.6, 120], '땅 포켓몬의 방어 +{v}%, 저지 수 +1', '땅 포켓몬을 가까이서 때린 적에게 공격력의 50% 피해', '땅 포켓몬이 적을 붙잡을 때마다 +1'),
  T('Flying', [25, 0.6, 120], '비행 포켓몬이 자신이 붙잡지 않은 적에게 주는 피해 +{v}%', '비행 포켓몬이 공격을 20% 확률로 피함', '나는 적을 쓰러뜨릴 때마다 +2'),
  T('Psychic', [15, 0.3, 60], '모두의 기술 위력 +{v}%', '에스퍼 포켓몬의 범위 안에 있는 아군은 기술 게이지가 30% 빨리 참', '기술3 · 기술4가 쓰일 때마다 +1'),
  T('Bug', [20, 0.5, 90], '벌레 포켓몬의 공격 속도 +{v}%', '벌레 포켓몬이 적을 쓰러뜨릴 때마다 공격 +6% (30%까지)', '적 둘을 쓰러뜨릴 때마다 +1'),
  T('Rock', [15, 0.3, 45], '바위 포켓몬이 받는 피해 -{v}%', '바위 포켓몬이 쓰러질 타격을 한 번 HP 1로 버팀', '바위 포켓몬이 여덟 번 맞을 때마다 +1'),
  T('Ghost', [12, 0.2, 35], '고스트 포켓몬의 범위 안에 있는 적의 공격 -{v}%', '고스트 포켓몬의 범위 안에 있는 적이 15% 느려짐', '고스트 포켓몬이 적을 쓰러뜨릴 때마다 +1'),
  T('Dragon', [18, 0.5, 100], '드래곤 포켓몬의 공격 +{v}%, HP +{w}%', '드래곤 포켓몬의 공격이 둘레의 적에게도 30%의 피해', '라운드를 버틸 때마다 +3 (우두머리 라운드는 +8)', [8, 0.25, 50]),
  T('Dark', [15, 0.25, 60], '악 포켓몬의 급소율 +{v}% (급소는 1.5배)', '악 포켓몬의 HP가 절반 아래면 공격 +30%', '급소로 적을 쓰러뜨릴 때마다 +1'),
  T('Steel', [12, 0.5, 80], '도구를 지닌 포켓몬의 공격 +{v}%', '강철 포켓몬은 지닌 도구 하나마다 방어 +25% (강화 도구는 +40%)', '도구를 사거나 합칠 때마다 +4'),
  T('Fairy', [8, 0.12, 25], '페어리 포켓몬의 범위 안에 있는 아군이 받는 피해 -{v}%', '페어리 포켓몬이 범위 안의 다친 아군을 조금씩 회복', '아군이 최대 HP 하나만큼 회복될 때마다 +2'),
  P('vanguard', [2, 3], [15, 0.4, 60], ['전투가 시작되고 15초 동안 모두의 공격 +{v}%', '그리고 뱅가드의 기술 위력 +30%']),
  P('guard', [2, 3], [10, 0.4, 50], ['가드의 공격 속도 +{v}%', '그리고 가드가 때릴 때마다 HP 2% 회복']),
  P('defender', [2, 3], [15, 0.6, 80], ['모두의 HP +{v}%', '그리고 디펜더의 범위 안에 있는 아군이 받는 피해 -15%']),
  P('sniper', [2, 3], [12, 0.6, 80], ['스나이퍼의 공격 +{v}%', '그리고 스나이퍼가 먼 적에게 주는 피해 +25%']),
  P('caster', [2, 3], [15, 0.5, 80], ['캐스터의 기술 위력 +{v}%', '그리고 캐스터의 공격이 둘레의 적에게도 25%의 피해']),
  P('medic', [2], [12, 0.5, 70], ['메딕의 회복량 +{v}%']),
  P('supporter', [2], [12, 0.5, 70], ['모두의 방어 +{v}%. 준비가 끝날 때 깨어 있는 모든 유대의 축적 +2']),
  P('specialist', [2, 3], [15, 0.4, 60], ['스페셜리스트의 급소율 +{v}%', '그리고 스페셜리스트가 적의 방어를 30% 무시']),
  M('pickup', [2], [2, 0, 2], ['포켓몬을 열 마리 살 때마다 자금 +{v} (벤치에 있어도 셈)'], true),
  M('luck', [2], [18, 0.25, 60], ['돈을 내고 가게를 새로 고치면 {v}% 확률로 다음 새로 고침이 공짜 (벤치에 있어도 셈)'], true),
  M('grit', [2], [0, 0, 0], ['끈기 포켓몬이 쓰러지면 라운드마다 한 번, 잠시 뒤 제자리로 돌아옴']),
  M('copy', [1], [1, 0, 1], ['다음 단계에 가장 가까운 타입 유대에 하나로 셈']),
  M('loner', [1], [40, 0.5, 90], ['둘레 여덟 칸에 아무도 없으면 공격과 HP +{v}%']),
];
const BY = new Map(BONDS.map(b => [b.id, b]));
export const bondOf = (id: string): BondDef => BY.get(id)!;
export const isBond = (id: string) => BY.has(id);
export const TYPE_BONDS = TYPES as string[];
export const POS_BONDS = POS_IDS as string[];
/** The 표식 the roster has Pokemon enough for (the others wait for theirs). */
export const LIVE_MARKS: Mark[] = (Object.keys(MARK) as Mark[]).filter(m => LINES.filter(l => marksOf(l.id).includes(m)).length >= bondOf(m).at[0]!);
/** The steps of every bond in a game: `at` = what the game worked out for its 타입 유대 (game.ts). */
export type Steps = Record<string, number[]>;
export const stepsOf = (id: string, at?: Steps): number[] => at?.[id] ?? bondOf(id).at;
const fig = (f: [number, number, number?], stack: number) => Math.min(f[2] ?? Infinity, f[0] + f[1] * Math.min(STACK_MAX, Math.max(0, stack)));
const show = (n: number) => (Math.abs(n) < 10 && n % 1 ? n.toFixed(1) : String(Math.round(n)));
export const valueOf = (id: string, stack: number) => fig(bondOf(id).v, stack);
export const value2Of = (id: string, stack: number) => { const w = bondOf(id).w; return w ? fig(w, stack) : 0; };
/** The step a count has reached: 0 = asleep, 1, 2. */
export const stepOf = (id: string, n: number, at?: Steps) => stepsOf(id, at).filter(a => n >= a).length;
/** What a step does, in words, with the numbers at this 축적. */
export const bondText = (id: string, step: number, stack: number) => (bondOf(id).text[step - 1] ?? '').replace('{v}', show(valueOf(id, stack))).replace('{w}', show(value2Of(id, stack)));

export interface Counted { id: string; up: boolean; field: boolean }
/**
 * How many different Pokemon each bond has: the field counts, the bench too for bonds marked `bench`. Only the game's own types
 * count as 타입 유대. A 변신 Pokemon on the field adds one to the type that is nearest its next step.
 */
export function countBonds(units: Counted[], types: string[], at?: Steps): Record<string, number> {
  const live = new Set(types), seen: Record<string, Set<string>> = {};
  const add = (b: string, id: string) => { (seen[b] ??= new Set()).add(id); };
  for (const u of units) {
    if (u.field) { for (const t of typesOf(u.id)) if (live.has(t)) add(t, u.id); add(lineOf(u.id).pos, u.id); }
    for (const m of marksOf(u.id)) if (LIVE_MARKS.includes(m) && (u.field || bondOf(m).bench)) add(m, u.id);
  }
  const n: Record<string, number> = {}; for (const [b, s] of Object.entries(seen)) n[b] = s.size;
  if (n.copy) { // one short of a step first (the higher step first), else the biggest
    const short = (t: string) => Number(stepsOf(t, at).some(a => n[t]! === a - 1)), ts = types.filter(t => n[t]);
    const best = ts.sort((a, b) => short(b) - short(a) || n[b]! - n[a]! || types.indexOf(a) - types.indexOf(b))[0];
    if (best) n[best]!++;
  }
  return n;
}
export interface FightBonds { [id: string]: { step: number; v: number; w: number; n: number } }
/** The awake bonds as the fight reads them. */
export function awake(counts: Record<string, number>, stacks: Record<string, number>, at?: Steps): FightBonds {
  const out: FightBonds = {};
  for (const [id, n] of Object.entries(counts)) { const step = stepOf(id, n, at); if (step) out[id] = { step, v: valueOf(id, stacks[id] ?? 0), w: value2Of(id, stacks[id] ?? 0), n }; }
  return out;
}
