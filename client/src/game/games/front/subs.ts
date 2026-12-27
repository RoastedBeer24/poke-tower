// 전선 (front): 포지션 8 and 세부 포지션 74 as plain role words: where one stands, how many it holds (저지 수), the cells it reaches (26 shapes, facing right), how it attacks, what it costs.
// Rows marked set 2 need rules of their own (decoys, devices, taking off...) and are not handed out yet: adding one = its rule in engine.ts and `set: 1` here.
export type Pos = 'vanguard' | 'guard' | 'defender' | 'sniper' | 'caster' | 'medic' | 'supporter' | 'specialist';
export const POS: Pos[] = ['vanguard', 'guard', 'defender', 'sniper', 'caster', 'medic', 'supporter', 'specialist'];
export const POS_KO: Record<Pos, string> = { vanguard: '뱅가드', guard: '가드', defender: '디펜더', sniper: '스나이퍼', caster: '캐스터', medic: '메딕', supporter: '서포터', specialist: '스페셜리스트' };
/** What a unit can be made to do: numbers the engine reads by name (0 = not at all). A talent, a 소장품 or a synergy adds to them. */
export type K = Record<string, number>;
export type Dmg = 'phys' | 'spec' | 'heal' | 'none';
export interface Sub {
  id: string; ko: string; pos: Pos; /** 1 = handed out, 2 = later */ set: 1 | 2; where: 'ground' | 'high' | 'both'; /** 저지 수 by 승급 0 / 1 / 2 */ block: [number, number, number]; range: string; dmg: Dmg; /** reaches flying foes */ air: boolean;
  /** at 승급 2 */ hp: number; atk: number; def: number; res: number; /** seconds between attacks */ int: number; /** 배치 코스트 at 승급 0 (+1 a step) */ cost: number; /** seconds until it can be placed again */ redeploy: number; k: K; desc: string;
}

/** The 26 shapes: rows of text, O = the unit (facing right), X = reached. */
export const SHAPES: Record<string, string> = {
  melee_0: 'O', melee_1: 'OX', melee_2: 'OXX', melee_3: 'OXXX', lord: '..X./OXXX/..X.', reaper: '.X/OX/.X', fortress: '...XX./O..XXX/...XX.', marksman: 'XXXX/OXXX/XXXX', artilleryman: 'XXXX./OXXXX/XXXX.', deadeye: '..XX./XXXX./OXXXX/XXXX./..XX.',
  heavyshooter: 'XXX/OXX/XXX', spreadshooter: '.XX/OXX/.XX', besieger: '.XXXX/O.XXX/.XXXX', flinger: '.XXX./XXXX./OXXXX/XXXX./.XXX.', hunter: '.XX./OXXX/.XX.', loopshooter: 'XXX/XOX/XXX', core_caster: 'XXX./OXXX/XXX.', blast_caster: 'OXXXXX',
  phalanx_bard: '..X../.XXX./XXOXX/.XXX./..X..', mystic_caster: '.XXX/OXXX/.XXX', multi_medic: 'XXXX/XOXX/XXXX', therapist: '..XX./XXXX./OXXXX/XXXX./..XX.', hexer_abjurer: '.XX../XXXX./OXXX./XXXX./.XX..', alchemist: '.XX./XXX./OXX./XXX./.XX.',
  ranged_ext: 'XXXX./OXXXX/XXXX.', special_node: '.X./XOX/.X.',
};
const cut = new Map<string, [number, number][]>();
/** A shape's cells as (dx, dy) from the unit, facing right; the unit's own cell is among them. */
export function shape(id: string): [number, number][] {
  let q = cut.get(id); if (q) return q; const rows = (SHAPES[id] ?? 'O').split('/'); let ox = 0, oy = 0; rows.forEach((r, y) => { const x = r.indexOf('O'); if (x >= 0) { ox = x; oy = y; } });
  q = []; rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') q!.push([x - ox, y - oy]); })); cut.set(id, q); return q;
}
/** 0 right, 1 down, 2 left, 3 up. */
export const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const turn = (dx: number, dy: number, dir: number): [number, number] => (dir === 0 ? [dx, dy] : dir === 1 ? [-dy, dx] : dir === 2 ? [-dx, -dy] : [dy, -dx]);
/** The cells a 세부 포지션 reaches at a 승급 step, facing right: before the first step a shape that reaches three cells or more ahead is one column short; `more` = columns added in front (a 기술). */
export function reach(sub: Sub, e: number, more = 0): [number, number][] {
  const s = shape(sub.range), far = Math.max(...s.map(c => c[0])); let q = e === 0 && far >= 3 ? s.filter(c => c[0] < far) : s;
  if (more > 0) { const f = Math.max(...q.map(c => c[0])), col = q.filter(c => c[0] === f); q = [...q]; for (let i = 1; i <= more; i++) for (const c of col) q.push([c[0] + i, c[1]]); }
  return q;
}

const G = 'ground', H = 'high', B = 'both';
function row(id: string, ko: string, pos: Pos, set: 1 | 2, where: Sub['where'], block: [number, number, number], range: string, dmg: Dmg, air: boolean, st: [number, number, number, number], int: number, cost: number, k: K, desc: string, redeploy = 30): Sub {
  return { id, ko, pos, set, where, block, range, dmg, air, hp: st[0], atk: st[1], def: st[2], res: st[3], int, cost, redeploy, k, desc };
}
const one: [number, number, number] = [1, 1, 1], two: [number, number, number] = [2, 2, 2], three: [number, number, number] = [3, 3, 3], grow: [number, number, number] = [2, 3, 3];
/** All 74, in the order of the eight 포지션. */
export const SUB_LIST: Sub[] = [
  // 뱅가드 6
  row('pioneer', '척후병', 'vanguard', 1, G, two, 'melee_1', 'phys', false, [2100, 520, 370, 0], 1.05, 10, { trickle: 0.2 }, '둘을 막으며 버팁니다. 서 있는 동안 배치 코스트가 5초에 1씩 더 들어옵니다.'),
  row('charger', '돌격수', 'vanguard', 1, G, one, 'melee_1', 'phys', false, [1900, 610, 330, 0], 1.0, 9, { killCost: 1, refund: 1 }, '적을 쓰러뜨릴 때마다 배치 코스트 +1. 철수하면 낸 코스트를 많이 돌려받습니다(첫 번째 전부, 두 번째 3분의 2, 그 뒤 절반).'),
  row('bearer', '기수', 'vanguard', 1, G, one, 'melee_1', 'phys', false, [1750, 480, 300, 0], 1.3, 8, { bearer: 14 }, '기술3을 쓰는 동안에는 막지 않고 배치 코스트를 크게 벌어 옵니다.'),
  row('tactician', '전술가', 'vanguard', 2, H, one, 'marksman', 'phys', true, [1500, 500, 150, 0], 1.0, 12, {}, '범위 안의 지상 칸에 지원군 하나를 세워 대신 막게 합니다. 지원군이 막은 적을 때리면 공격력 150%.'),
  row('agent', '에이전트', 'vanguard', 1, G, one, 'melee_2', 'phys', true, [1750, 540, 280, 0], 1.0, 10, { hitCost: 0.34 }, '앞 2칸과 나는 적까지 때리고, 세 번 때릴 때마다 배치 코스트 +1. 다시 놓기가 빠릅니다.', 15),
  row('strategist', '책사', 'vanguard', 2, G, two, 'melee_1', 'phys', false, [2000, 480, 360, 0], 1.05, 11, {}, '둘을 막고, 아직 놓지 않은 아군의 배치 코스트를 깎아 줍니다.'),
  // 가드 14
  row('dreadnought', '드레드노트', 'guard', 1, G, one, 'melee_1', 'phys', false, [3800, 1050, 180, 0], 1.5, 17, {}, '하나만 막는 대신 HP와 공격이 높습니다.'),
  row('centurion', '공격수', 'guard', 1, G, [2, 2, 3], 'melee_1', 'phys', false, [2600, 720, 380, 0], 1.2, 18, { hitBlocked: 1 }, '막고 있는 적을 모두 한꺼번에 때립니다. 승급 2에서 셋을 막습니다.'),
  row('lord', '로드', 'guard', 1, G, two, 'lord', 'phys', true, [2300, 690, 340, 10], 1.3, 18, { farK: 0.8 }, '지상에 서서 먼 적과 나는 적도 때립니다(멀리 때릴 때는 공격력 80%).'),
  row('artsfighter', '아츠 파이터', 'guard', 1, G, one, 'melee_1', 'spec', false, [2450, 650, 330, 15], 1.25, 18, {}, '가까이서 특수 공격으로 때립니다. 방어가 높은 적에게 강합니다.'),
  row('instructor', '교관', 'guard', 1, G, two, 'melee_2', 'phys', false, [2300, 620, 330, 0], 1.05, 16, { freeK: 1.2 }, '앞 2칸까지 닿습니다. 자기가 막지 않은 적을 때리면 공격력 120%.'),
  row('fighter', '파이터', 'guard', 1, G, one, 'melee_1', 'phys', false, [2400, 440, 260, 0], 0.78, 9, {}, '배치 코스트가 싸고 매우 빠르게 연타합니다.'),
  row('swordmaster', '소드마스터', 'guard', 1, G, two, 'melee_1', 'phys', false, [2400, 620, 330, 0], 1.3, 19, { twice: 1 }, '평타 한 번이 두 번 때립니다.'),
  row('soloblade', '솔로블레이드', 'guard', 1, G, one, 'melee_1', 'phys', false, [3600, 760, 250, 0], 1.2, 19, { noHeal: 1, hitHeal: 0.025 }, '아군의 치유를 받지 못하지만, 때릴 때마다 스스로 회복합니다.'),
  row('liberator', '해방자', 'guard', 2, G, [0, 0, 0], 'melee_1', 'phys', false, [3000, 600, 300, 0], 1.5, 14, {}, '평소에는 막지도 때리지도 않고 힘을 모읍니다. 기술을 쓰면 한꺼번에 풀어냅니다.'),
  row('reaper', '리퍼', 'guard', 1, G, [1, 2, 2], 'reaper', 'phys', false, [2700, 660, 320, 0], 1.3, 20, { noHeal: 1, sweep: 1, hitHeal: 0.02 }, '아군의 치유를 받지 못합니다. 앞과 좌우를 한꺼번에 베고, 때린 수만큼 회복합니다.'),
  row('crusher', '대검사', 'guard', 1, G, two, 'melee_1', 'phys', false, [5200, 1250, 0, 0], 2.5, 22, { hitBlocked: 1 }, '방어가 0입니다. 대신 HP와 공격이 가장 높고, 막은 적을 모두 때립니다.'),
  row('earthshaker', '어스셰이커', 'guard', 1, G, two, 'melee_1', 'phys', false, [3000, 900, 300, 0], 1.8, 21, { splash: 0.5, splashR: 1.1 }, '때리면 목표 둘레 한 칸의 다른 적에게도 공격력 50% 피해.'),
  row('primalguard', '프라이멀 가드', 'guard', 1, G, two, 'melee_1', 'phys', false, [2500, 640, 350, 0], 1.2, 18, { ailHit: 90 }, '둘을 막고, 때릴 때마다 상태 이상 수치를 쌓습니다.'),
  row('mercenary', '용병', 'guard', 2, G, two, 'melee_1', 'phys', false, [2300, 600, 330, 0], 1.2, 12, {}, '싸게 놓고, 배치 코스트를 더 내면 그만큼 기술이 강해집니다.'),
  // 디펜더 8
  row('protector', '프로텍터', 'defender', 1, G, three, 'melee_0', 'phys', false, [3300, 460, 720, 0], 1.2, 20, {}, '셋을 막는 방패입니다. 자기 칸에 붙은 적만 때립니다.'),
  row('guardian', '가디언', 'defender', 1, G, grow, 'melee_1', 'phys', false, [3000, 480, 560, 10], 1.2, 21, { skillAlly: 1 }, '막으면서 기술로 곁의 아군을 회복시킵니다.'),
  row('juggernaut', '저거너트', 'defender', 1, G, grow, 'melee_1', 'phys', false, [4600, 820, 600, 0], 1.6, 30, { noHeal: 1, regen: 0.008 }, '아군의 치유를 받지 못하고 스스로 버팁니다. 배치 코스트가 가장 비쌉니다.'),
  row('artsprotector', '아츠 프로텍터', 'defender', 1, G, three, 'melee_1', 'phys', false, [3100, 520, 620, 15], 1.2, 22, { skillSpec: 1 }, '셋을 막고, 기술을 쓰는 동안 평타가 특수 공격이 됩니다.'),
  row('duelist', '결전자', 'defender', 1, G, one, 'melee_1', 'phys', false, [4200, 700, 620, 0], 1.2, 22, { spBlock: 1 }, '하나만 막고, 막고 있는 동안에만 기술 게이지가 찹니다(두 배 빠르게).'),
  row('fortress', '포트리스', 'defender', 1, G, grow, 'fortress', 'phys', false, [3200, 900, 560, 0], 2.8, 24, { fortress: 1, splashR: 1 }, '막고 있지 않을 때는 멀리 포격합니다(광역 물리).'),
  row('sentry', '센트리 프로텍터', 'defender', 1, G, three, 'melee_2', 'phys', true, [3000, 520, 600, 0], 1.3, 23, {}, '셋을 막으면서 앞 2칸과 나는 적도 때립니다.'),
  row('primalprotector', '프라이멀 프로텍터', 'defender', 1, G, three, 'melee_1', 'phys', false, [3200, 480, 640, 0], 1.2, 22, { ailHit: 70, ailBlock: 45 }, '셋을 막고, 막은 적에게 상태 이상 수치를 쌓습니다.'),
  // 스나이퍼 11
  row('marksman', '명사수', 'sniper', 1, H, one, 'marksman', 'phys', true, [1500, 560, 160, 0], 1.0, 12, { airFirst: 1 }, '나는 적을 먼저 노리는 빠른 연사.'),
  row('artilleryman', '포격사수', 'sniper', 1, H, one, 'artilleryman', 'phys', true, [1700, 820, 130, 0], 2.8, 24, { splash: 1, splashR: 1 }, '맞은 자리 둘레까지 터지는 광역 물리.'),
  row('deadeye', '저격수', 'sniper', 1, H, one, 'deadeye', 'phys', true, [1500, 1050, 130, 0], 2.7, 20, { lowDef: 1 }, '범위가 가장 넓습니다. 범위 안에서 방어가 가장 낮은 적을 먼저 노립니다.'),
  row('heavyshooter', '헤비슈터', 'sniper', 1, H, one, 'heavyshooter', 'phys', true, [1700, 950, 180, 0], 1.6, 18, {}, '범위는 좁지만 한 발이 무겁습니다.'),
  row('spreadshooter', '산탄사수', 'sniper', 1, H, one, 'spreadshooter', 'phys', true, [2000, 720, 220, 0], 2.3, 22, { sweep: 1, frontK: 1.5 }, '범위 안의 적 모두를 때립니다. 바로 앞줄의 적에게는 공격력 150%.'),
  row('besieger', '공성사수', 'sniper', 1, H, one, 'besieger', 'phys', true, [1800, 1200, 150, 0], 2.4, 22, { heavyFirst: 1 }, '가장 무거운 적을 먼저 노립니다. 바로 앞 한 칸은 보지 못합니다.'),
  row('flinger', '투척수', 'sniper', 1, H, one, 'flinger', 'phys', false, [1500, 620, 120, 0], 2.1, 14, { after: 0.5, splashR: 0.8 }, '땅 위의 적만 때립니다. 떨어진 자리에서 한 번 더 터집니다(두 번째는 50%).'),
  row('hunter', '사냥꾼', 'sniper', 1, H, one, 'hunter', 'phys', true, [1600, 780, 150, 0], 1.6, 16, { ammo: 4, ammoK: 1.2 }, '탄을 채워 두었다가 쏩니다(한 발은 공격력 120%, 승급에 따라 4 · 6 · 8발). 쏘지 않는 동안 다시 채웁니다.'),
  row('loopshooter', '루프슈터', 'sniper', 2, H, one, 'loopshooter', 'phys', true, [1700, 600, 200, 0], 1.0, 11, {}, '던진 것이 돌아와야 다시 던집니다. 적이 가까울수록 빨리 돌아와 셉니다.'),
  row('skybreaker', '스카이브레이커', 'sniper', 2, H, one, 'core_caster', 'phys', true, [1700, 700, 200, 0], 1.3, 18, {}, '놓자마자 날아올라 나는 적만 때리고 막습니다. 기술을 쓰면 내려앉으며 광역 피해.'),
  row('rifleman', '진지사수', 'sniper', 2, H, one, 'special_node', 'phys', true, [1500, 600, 150, 0], 1.2, 16, {}, '둘레에 사격 장치를 놓고, 장치가 보는 범위의 적을 쏩니다.'),
  // 캐스터 9
  row('core', '코어 캐스터', 'caster', 1, H, one, 'core_caster', 'spec', true, [1500, 660, 110, 20], 1.6, 19, {}, '한 마리에게 강한 특수 공격.'),
  row('splash', '스플래시 캐스터', 'caster', 1, H, one, 'heavyshooter', 'spec', true, [1650, 870, 120, 20], 2.9, 29, { splash: 1, splashR: 1 }, '맞은 자리 둘레까지 터지는 광역 특수.'),
  row('blast', '블래스트 캐스터', 'caster', 1, H, one, 'blast_caster', 'spec', true, [1900, 900, 130, 20], 2.9, 24, { sweep: 1 }, '일직선 5칸 위의 적을 모두 꿰뚫습니다.'),
  row('chain', '체인 캐스터', 'caster', 1, H, one, 'core_caster', 'spec', true, [1500, 640, 110, 20], 2.3, 26, { chain: 3, chainK: 0.85, zap: 0.5 }, '공격이 가까운 적 셋에게 더 튀고(튈 때마다 15% 약해짐) 0.5초 멈춰 세웁니다.'),
  row('mech', '메카 캐스터', 'caster', 1, H, one, 'core_caster', 'spec', true, [1500, 430, 110, 20], 1.3, 20, { ramp: 0.18, rampMax: 1.1 }, '같은 적을 계속 때릴수록 강해집니다(한 번에 +18%, 최대 +110%).'),
  row('phalanx', '진법 캐스터', 'caster', 1, H, one, 'phalanx_bard', 'spec', true, [2100, 620, 250, 20], 2.0, 21, { phalanx: 1, sweep: 1 }, '평소에는 때리지 않고 단단합니다(방어 3배). 기술을 쓰는 동안 둘레의 적 모두에게 광역 특수.'),
  row('mystic', '미스틱 캐스터', 'caster', 1, H, one, 'mystic_caster', 'spec', true, [1500, 1000, 120, 20], 3.0, 22, { store: 3 }, '쏠 적이 없으면 힘을 모아 두었다가(3발까지) 한꺼번에 쏩니다.'),
  row('primalcaster', '프라이멀 캐스터', 'caster', 1, H, one, 'core_caster', 'spec', true, [1500, 600, 110, 20], 1.6, 20, { ailHit: 110, burstK: 1.3 }, '특수 공격에 상태 이상 수치를 싣습니다. 상태 이상이 터진 적에게 130%.'),
  row('shaper', '셰이퍼 캐스터', 'caster', 2, H, one, 'core_caster', 'spec', true, [1500, 600, 110, 20], 1.6, 20, {}, '적을 쓰러뜨리면 그 자리에 분신을 세웁니다.'),
  // 메딕 7
  row('medic', '메딕', 'medic', 1, H, one, 'marksman', 'heal', false, [1650, 480, 130, 0], 2.85, 17, {}, '가장 많이 다친 아군 하나를 회복시킵니다.'),
  row('multimedic', '멀티 타겟 메딕', 'medic', 1, H, one, 'multi_medic', 'heal', false, [1600, 380, 130, 0], 2.85, 18, { targets: 3 }, '한 번에 셋을 회복시킵니다.'),
  row('therapist', '테라피스트', 'medic', 1, H, one, 'therapist', 'heal', false, [1550, 430, 120, 0], 2.85, 17, { farK: 0.8, ward: 0.5 }, '범위가 매우 넓습니다. 멀리 있는 아군은 80%만 회복됩니다. 회복한 아군은 잠시 상태 이상 수치가 절반만 쌓입니다.'),
  row('wandering', '방랑 메딕', 'medic', 1, H, one, 'therapist', 'heal', false, [1600, 400, 130, 0], 2.85, 16, { cleanse: 240 }, 'HP와 함께 아군에게 쌓인 상태 이상 수치도 덜어 줍니다. HP가 가득한 아군의 수치도 덜어 줍니다.'),
  row('incant', '주술 메딕', 'medic', 1, H, one, 'marksman', 'spec', true, [1500, 500, 110, 10], 1.6, 16, { leech: 0.5 }, '적을 특수 공격으로 때리고, 준 피해의 50%만큼 범위 안의 아군 하나를 회복시킵니다.'),
  row('chainmedic', '체인 메딕', 'medic', 1, H, one, 'multi_medic', 'heal', false, [1500, 430, 120, 0], 2.85, 16, { chain: 2, chainK: 0.75 }, '회복이 셋 사이를 튀어 갑니다(튈 때마다 25% 줄어듦).'),
  row('sentinel', '파수꾼', 'medic', 2, H, one, 'hexer_abjurer', 'heal', false, [1600, 420, 130, 0], 2.85, 17, {}, '아군을 회복시킵니다. 날아오를 수 있어 위험한 자리에서도 버팁니다.'),
  // 서포터 8
  row('slower', '감속자', 'supporter', 1, H, one, 'multi_medic', 'spec', true, [1300, 500, 120, 20], 1.9, 13, { slow: 0.8, slowT: 0.8 }, '특수 공격을 맞은 적이 잠깐 느려집니다(이동 속도 -80%, 0.8초).'),
  row('summoner', '소환사', 'supporter', 2, H, one, 'core_caster', 'spec', true, [1300, 480, 120, 20], 1.6, 13, {}, '분신을 불러 지상에 세웁니다.'),
  row('hexer', '약화자', 'supporter', 1, H, one, 'hexer_abjurer', 'spec', true, [1400, 480, 110, 20], 1.6, 14, { weaken: 0.14, weakenT: 4 }, '특수 공격을 맞은 적의 공격과 방어가 4초 동안 14% 깎입니다.'),
  row('bard', '음유시인', 'supporter', 1, H, one, 'phalanx_bard', 'none', false, [1300, 360, 150, 10], 1.0, 10, { bard: 0.1, inspire: 0.08 }, '공격하지 않습니다. 둘레의 아군을 초당 자기 공격력의 10%만큼 회복시키고 공격과 방어를 8% 올려 줍니다. 치유를 받지 못하는 아군에게도 통합니다.'),
  row('abjurer', '비호자', 'supporter', 1, H, one, 'hexer_abjurer', 'spec', true, [1500, 440, 120, 20], 1.6, 15, { skillHeal: 1 }, '평소에는 특수 공격, 기술을 쓰는 동안에는 아군을 회복시키고 받는 피해를 줄여 줍니다.'),
  row('artificer', '기능공', 'supporter', 2, G, two, 'melee_1', 'phys', false, [2000, 500, 350, 0], 1.5, 12, {}, '둘을 막고, 부서지지 않는 지원 장치를 놓아 돕게 합니다.'),
  row('ritualist', '의식술사', 'supporter', 1, H, one, 'multi_medic', 'spec', true, [1300, 420, 110, 20], 1.6, 15, { ailHit: 170 }, '특수 공격으로 상태 이상 수치를 빠르게 쌓습니다.'),
  row('skirmisher', '유격수', 'supporter', 2, H, one, 'ranged_ext', 'spec', true, [1300, 450, 120, 20], 1.6, 14, {}, '조건이 맞으면 저절로 터지는 지원 효과를 미리 걸어 둡니다.'),
  // 스페셜리스트 11
  row('pusher', '푸쉬마스터', 'specialist', 1, B, two, 'melee_1', 'phys', false, [2300, 600, 380, 0], 1.2, 16, { hitBlocked: 1, push: 2 }, '막은 적을 모두 때리고, 기술2로 적을 밀어냅니다(구덩이에 떨어뜨리면 바로 쓰러짐).'),
  row('hookmaster', '후크마스터', 'specialist', 1, B, two, 'melee_3', 'phys', true, [2100, 640, 330, 0], 1.8, 14, { pull: 2 }, '앞 3칸까지 닿고 나는 적도 때립니다. 기술2로 적을 끌어옵니다.'),
  row('executor', '처형자', 'specialist', 1, G, one, 'melee_1', 'phys', false, [1700, 640, 280, 0], 0.93, 8, { openK: 1.5, openT: 6 }, '다시 놓기 대기가 가장 짧습니다. 놓고 6초 동안 공격력 150%.', 8),
  row('ambusher', '매복자', 'specialist', 1, G, [0, 0, 0], 'multi_medic', 'phys', false, [1900, 640, 290, 0], 3.5, 12, { sweep: 1, dodge: 0.5, hide: 1 }, '막지 않습니다. 숨어서 둘레의 적 모두를 때리고, 받는 공격의 절반을 피합니다. 적이 잘 노리지 않습니다.'),
  row('geek', '기인', 'specialist', 2, H, one, 'marksman', 'phys', true, [1500, 500, 120, 0], 1.3, 10, {}, '스스로 HP가 계속 깎입니다. 그 대가로 아군의 공격 속도를 크게 올립니다.'),
  row('merchant', '상인', 'specialist', 2, G, one, 'melee_1', 'phys', false, [2300, 700, 330, 0], 1.0, 8, {}, '다시 놓기가 빠르지만 철수해도 코스트를 돌려받지 못합니다. 서 있는 동안 3초마다 코스트 3을 씁니다.', 11),
  row('trapper', '함정술사', 'specialist', 1, H, one, 'marksman', 'phys', true, [1300, 500, 110, 0], 0.85, 12, { trap: 1 }, '기술3으로 범위 안의 지상 칸에 덫을 놓습니다. 덫은 배치 수를 차지하지 않습니다.'),
  row('puppeteer', '인형사', 'specialist', 2, G, two, 'melee_1', 'phys', false, [2000, 600, 300, 0], 1.2, 14, {}, '쓰러질 타격을 받으면 물러나지 않고 대타 인형이 대신 서 있다가 20초 뒤 본체가 돌아옵니다.'),
  row('alchemist', '연금술사', 'specialist', 2, H, one, 'alchemist', 'spec', true, [1400, 480, 110, 10], 1.6, 13, {}, '약병 같은 것을 던져 그 자리에 피해를 주거나 아군을 돕습니다.'),
  row('skyranger', '스카이레인저', 'specialist', 2, G, two, 'melee_2', 'phys', true, [2400, 650, 330, 0], 1.3, 18, {}, '지상에서 싸우다 날아오르면 나는 적 둘을 막습니다.'),
  row('dispatcher', '배차원', 'specialist', 2, B, one, 'special_node', 'phys', false, [1800, 500, 250, 0], 1.3, 14, {}, '본체와 따로 놓는 장치가 이어져 함께 움직입니다.'),
];
export const SUBS: Record<string, Sub> = Object.fromEntries(SUB_LIST.map(s => [s.id, s]));
/** How much of the 승급 2 numbers a step has. */
export const STEP_K = [0.62, 0.8, 1];
