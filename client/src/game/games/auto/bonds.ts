// 유대: what Pokemon standing on the field together wake. Two kinds: 타입 유대 (the frame of a team: wakes at three different
// Pokemon, stronger at six, and keeps a 축적 that grows the whole game by a rule of its own) and 곁 유대 (position and 표식: wakes at
// two, some stronger at three). Everything here is data and counting; what an effect does in a fight is the arena's part, which
// reads `FightBonds` (level and the numbers worked out here).
import { TYPES, koType } from '../../dex';
import { lineOf, marksOf, typesOf, MARK, POS, POS_IDS, type Mark, type Pos } from './roster';

export const STACK_MAX = 999;
export interface BondDef {
  id: string; kind: 'type' | 'pos' | 'mark'; name: string; at: number[];
  /** value = a + b x 축적 (cap); `w` = a second number of the same shape. */
  v: [number, number, number?]; w?: [number, number, number?];
  /** What it does at each step ({v} / {w} = the numbers now) and how its 축적 grows. */
  text: string[]; grow: string; bench?: boolean;
}
const T = (id: string, v: BondDef['v'], t3: string, t6: string, grow: string, w?: BondDef['w']): BondDef => ({ id, kind: 'type', name: koType(id), at: [3, 6], v, w, text: [t3, t6], grow });
const P = (id: Pos, at: number[], v: BondDef['v'], text: string[], w?: BondDef['w']): BondDef => ({ id, kind: 'pos', name: POS[id].name, at, v, w, text, grow: '깨어 있는 채로 라운드를 시작할 때마다 +2' });
const M = (id: Mark, at: number[], v: BondDef['v'], text: string[], bench?: boolean): BondDef => ({ id, kind: 'mark', name: MARK[id].name, at, v, text, bench, grow: '깨어 있는 채로 라운드를 시작할 때마다 +2' });

export const BONDS: BondDef[] = [
  T('Normal', [4, 0.08, 14], '깨어 있는 유대 한 가지마다 모두의 공격 +{v}%', '승급한 노말 포켓몬의 기술 게이지가 2배로 참', '라운드를 막을 때 깨어 있는 유대의 수만큼'),
  T('Fire', [23, 0.9], '불꽃 포켓몬의 공격 +{v}%', '불꽃 포켓몬의 공격이 화상을 입힘 (4초 동안 초당 공격의 15%)', '불꽃 포켓몬이 적을 쓰러뜨릴 때 +1'),
  T('Water', [35, 1], '물 포켓몬의 HP +{v}%', '라운드마다 처음 쓰러진 물 포켓몬 셋이 바로 다시 일어남', '내 포켓몬이 쓰러질 때 그 등급만큼'),
  T('Electric', [5, 0.22, 30], '누가 기술을 쓰면 모두의 공격 속도 +12 ({v}초, 다섯 번까지 겹침)', '기술을 쓴 포켓몬 둘레의 적이 1초 동안 마비', '전기 포켓몬이 기술을 쓸 때 +1'),
  T('Grass', [1, 0.02, 6], '모두가 초당 HP {v}% 회복', '넘친 회복이 보호막이 됨 (최대 HP의 30%까지)', '라운드가 끝났을 때 서 있는 풀 포켓몬 하나마다 +2'),
  T('Ice', [35, 1], '얼음 포켓몬의 공격이 적을 2초 동안 느리게 하고, 느려지거나 언 적에게 주는 피해 +{v}%', '25초마다 찬바람이 불어 모든 적이 2초 동안 얼어붙음', '느려지거나 언 적이 쓰러질 때 +1'),
  T('Fighting', [50, 1], '격투 포켓몬의 공격이 5초마다 +20%씩 올라 최대 +{v}%', '격투 포켓몬이 막고 있는 적은 2초마다 고정 피해를 입고 잠깐 멈춤', '한 마리도 놓치지 않고 라운드를 막으면 +6, 놓쳤으면 +2'),
  T('Poison', [11, 0.06, 40], '독 포켓몬의 공격이 독을 쌓음 (한 겹마다 초당 공격의 {v}%, 6초, 열 겹까지)', '독 피해가 2배가 되고, 독에 걸린 적이 겹마다 4%씩 느려짐', '독에 걸린 적이 쓰러질 때 +1'),
  T('Ground', [30, 0.8], '땅 포켓몬의 방어 +{v}%, 막는 수 +1', '8초마다 땅이 울려 길 위의 모든 적이 피해를 입고 멈칫함', '땅 포켓몬이 적을 막아 세울 때 +1'),
  T('Flying', [30, 1], '비행 포켓몬이 막히지 않은 적에게 주는 피해 +{v}%', '라운드마다 출구에 닿은 처음 두 마리를 입구로 날려 보냄', '한 마리도 놓치지 않고 라운드를 막으면 +8, 놓쳤으면 +1'),
  T('Psychic', [20, 0.4, 150], '모두의 기술 게이지가 {v}% 빨리 참', '에스퍼 포켓몬의 기술 위력 +50%', '기술로 적을 쓰러뜨릴 때 +1'),
  T('Bug', [25, 0.8], '벌레 포켓몬의 공격 속도 +{v}', '벌레 포켓몬이 적을 쓰러뜨리면 3초 동안 공격 속도가 2배', '적 둘을 쓰러뜨릴 때마다 +1'),
  T('Rock', [20, 0.6, 200], '바위 포켓몬이 최대 HP의 {v}%만큼 보호막을 두르고 시작', '보호막이 남아 있는 동안 받은 피해의 30%를 때린 적에게 돌려줌', '보호막이 깨질 때 +3'),
  T('Ghost', [30, 0.3, 90], '고스트 포켓몬이 적의 방어와 특수방어를 {v}% 무시', '쓰러진 고스트 포켓몬이 6초 동안 영혼으로 남아 계속 공격', '고스트 포켓몬이 적을 쓰러뜨릴 때 +1'),
  T('Dragon', [35, 0.75], '드래곤 포켓몬의 공격 +{v}%, HP +{w}%', '드래곤 포켓몬이 받는 피해의 40%를 10초에 걸쳐 나눠 받음', '라운드를 막을 때 +3 (우두머리는 +8). 쓰러뜨릴 때마다 그 전투 동안만 +2', [10, 0.3]),
  T('Dark', [25, 0.3, 100], '악 포켓몬의 급소율 {v}% (급소는 1.8배)', 'HP가 절반 아래인 적에게는 언제나 급소', '급소로 적을 쓰러뜨릴 때 +1'),
  T('Steel', [25, 0.8], '도구를 지닌 포켓몬이 주는 피해 +{v}%', '강철 포켓몬은 도구 하나마다 공격 +40% (강화 도구는 +80%)', '도구를 사거나 강화 도구가 만들어질 때 +4'),
  T('Fairy', [8, 0.15, 40], '누가 기술을 쓰면 가장 다친 포켓몬이 HP {v}% 회복', '페어리 포켓몬은 라운드마다 한 번 쓰러질 타격을 HP 1로 버티고 2초 동안 무적', '회복한 양이 최대 HP 하나만큼 될 때마다 +2'),
  P('van', [2], [20, 0.35, 70], ['뱅가드가 기술을 쓰면 게이지의 {v}%를 돌려받음']),
  P('grd', [2], [10, 1], ['가드와 그 둘레 4칸의 포켓몬의 공격 속도 +{v}']),
  P('def', [2, 3], [25, 1.2], ['모두의 HP +{v}%', '디펜더가 다른 포켓몬이 받는 피해의 40%를 대신 받음']),
  P('snp', [2, 3], [10, 1.2], ['스나이퍼의 공격 +{v}%', '스나이퍼의 범위가 한 칸 길어지고 방어와 특수방어를 30% 무시']),
  P('cst', [2, 3], [20, 0.4], ['캐스터가 피해를 줄 때 공격의 {v}%만큼 특수 피해를 더 줌', '캐스터의 공격이 적의 특수방어를 깎음 (한 번에 3, 30까지)']),
  P('med', [2, 3], [16, 0.12], ['메딕의 범위 안에 있는 포켓몬이 초당 메딕 공격의 {v}%만큼 회복', '메딕의 범위 안에 있는 포켓몬이 받는 피해 -15%']),
  P('sup', [2, 3], [15, 1.2], ['모두의 방어 +{v}%. 준비가 끝날 때 깨어 있는 유대의 축적 +2', '준비가 끝날 때 깨어 있는 유대의 축적 +4']),
  P('spc', [2], [200, 2], ['스페셜리스트는 5초 동안 범위에 적이 없었다면 다음 공격이 {v}%의 피해']),
  M('pickup', [2], [2, 0, 2], ['포켓몬을 열 번 살 때마다 자금 +{v}'], true),
  M('luck', [2], [18, 0.25, 60], ['새로 고침에 돈을 쓰면 {v}% 확률로 다음 새로 고침이 공짜'], true),
  M('grit', [2, 3], [18, 0.4, 70], ['끈기 포켓몬이 쓰러질 때 {v}% 확률로 바로 일어남 (라운드마다 한 번씩)', '내 포켓몬이 쓰러질 때마다 모두의 기술 게이지 +15']),
  M('copy', [1], [1, 0, 1], ['필드에 가장 많은 타입 유대의 마릿수를 하나 더 세어 줌']),
  M('loner', [1], [40, 0.5], ['둘레 8칸에 다른 포켓몬이 없는 외톨이 포켓몬의 공격과 HP +{v}%']),
];
const BY = new Map(BONDS.map(b => [b.id, b]));
export const bondOf = (id: string): BondDef => BY.get(id)!;
export const isBond = (id: string) => BY.has(id);
export const TYPE_BONDS = TYPES as string[];
const fig = (f: [number, number, number?], s: number) => Math.min(f[2] ?? 1e9, f[0] + f[1] * s);
const show = (n: number) => String(Math.round(n * 10) / 10);
/** The numbers of a bond at a 축적. */
export const valueOf = (id: string, stack: number) => fig(bondOf(id).v, stack);
export const value2Of = (id: string, stack: number) => { const w = bondOf(id).w; return w ? fig(w, stack) : 0; };
/** The step a count has reached: 0 = asleep, 1, 2. */
export const stepOf = (id: string, n: number) => bondOf(id).at.filter(a => n >= a).length;
/** What a step does, in words, with the numbers at this 축적. */
export const bondText = (id: string, step: number, stack: number) => (bondOf(id).text[step - 1] ?? '').replace('{v}', show(valueOf(id, stack))).replace('{w}', show(value2Of(id, stack)));

export interface Counted { id: string; up: boolean; field: boolean }
/**
 * How many different Pokemon each bond has: the field counts, the bench too for bonds marked `bench`. Only the game's own types
 * count as 타입 유대. A 변신 Pokemon on the field adds one to the type that is nearest its next step.
 */
export function countBonds(units: Counted[], types: string[]): Record<string, number> {
  const live = new Set(types), seen: Record<string, Set<string>> = {};
  const add = (b: string, id: string) => { (seen[b] ??= new Set()).add(id); };
  for (const u of units) {
    if (u.field) { for (const t of typesOf(u.id)) if (live.has(t)) add(t, u.id); add(lineOf(u.id).pos, u.id); }
    for (const m of marksOf(u.id)) if (u.field || bondOf(m).bench) add(m, u.id);
  }
  const n: Record<string, number> = {}; for (const [b, s] of Object.entries(seen)) n[b] = s.size;
  if (n.copy) {
    const ts = types.filter(t => n[t]); // one short of a step first (the higher step first), else the biggest
    const best = ts.sort((a, b) => Number([2, 5].includes(n[b]!)) - Number([2, 5].includes(n[a]!)) || n[b]! - n[a]! || types.indexOf(a) - types.indexOf(b))[0];
    if (best) n[best]!++;
  }
  return n;
}
export interface FightBonds { [id: string]: { step: number; v: number; w: number; n: number } }
/** The awake bonds as the arena reads them. */
export function awake(counts: Record<string, number>, stacks: Record<string, number>): FightBonds {
  const out: FightBonds = {};
  for (const [id, n] of Object.entries(counts)) { const step = stepOf(id, n); if (step) out[id] = { step, v: valueOf(id, stacks[id] ?? 0), w: value2Of(id, stacks[id] ?? 0), n }; }
  return out;
}
export const POS_BONDS = POS_IDS as string[];
