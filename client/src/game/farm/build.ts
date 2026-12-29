// 건물, 구역, 농사 레벨 1-30: what each step costs, what it asks for and what it does (docs/home-remake.md). Zones open by level and cost TP alone (owner's call); buildings cost TP, wood and stone.
import plan from '../../data/farmplan.json';
import type { Ranks } from '../skills';
import type { BuildId, FarmSave, Job, ZoneId } from './types';

export interface PlanZone { x: number; y: number; w: number; h: number; gate: [number, number] }
export interface FarmPlan {
  w: number; h: number; zones: PlanZone[]; gather: { trees: [number, number][]; rocks: [number, number][]; gate: [number, number] }; rest: { x: number; y: number; w: number; h: number; bowl: [number, number] };
  pond: { x: number; y: number; w: number; h: number }; yard: string[]; lots: { farm: [number, number]; ship: [number, number] }; work: string[]; taxi: [number, number]; spawn: [number, number]; house: { x: number; y: number; w: number; h: number; door: [number, number] };
}
export const PLAN = plan as unknown as FarmPlan;
export const OUT_ZONES: ZoneId[] = ['z0', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7'];
export const ZONE_IDS: ZoneId[] = [...OUT_ZONES, 'green', 'mush'];
export const LINE_CELLS = 6, ZONE_LINES = 4, ZONE_CELLS = 24;
export const zoneName = (z: ZoneId) => (z === 'green' ? '온실' : z === 'mush' ? '버섯 재배장' : `${Number(z.slice(1)) + 1}구역`);

/** Farm experience at each level 1-30 (index = level - 1). */
export const FARM_XP = [0, 60, 160, 320, 560, 900, 1360, 1950, 2700, 3650, 4850, 6300, 8050, 10100, 12500, 15300, 18600, 22400, 26800, 31900, 37700, 44300, 51800, 60300, 69900, 80700, 92800, 106400, 121600, 138600];
export const FARM_LEVELS = FARM_XP.length;
export const levelOfXp = (xp: number) => Math.max(1, FARM_XP.filter(t => xp >= t).length);

/** The zones after the first: level and TP. */
export const ZONES: { level: number; price: number }[] = [
  { level: 1, price: 0 }, { level: 3, price: 6000 }, { level: 6, price: 15000 }, { level: 10, price: 30000 }, { level: 14, price: 50000 }, { level: 18, price: 80000 }, { level: 23, price: 120000 }, { level: 28, price: 180000 }];

export interface BuildStep { level: number; tp: number; wood: number; stone: number; what: string }
export interface BuildDef { name: string; /** cells */ w: number; h: number; /** the door's column in its bottom row (none: worked at from the front) */ door: number | null; jobs: Job[]; desc: string; steps: BuildStep[]; /** prefab by step */ gfx: string[] }
const st = (level: number, tp: number, wood: number, stone: number, what: string): BuildStep => ({ level, tp, wood, stone, what });
export const BUILDS: Record<BuildId, BuildDef> = {
  farm: { name: '농사 창고', w: 4, h: 3, door: 1, jobs: ['carry', 'cool'], gfx: ['hf_farm'], desc: '씨앗, 비료, 거둔 작물, 가공품을 둔다. 요리와 가공은 여기에서 꺼내 쓴다.', steps: [st(1, 0, 0, 0, '300개까지'), st(5, 10000, 60, 40, '700개까지'), st(13, 35000, 160, 120, '1,400개까지'), st(25, 90000, 320, 280, '2,600개까지')] },
  ship: { name: '출하 창고', w: 4, h: 3, door: 1, jobs: ['carry', 'cool'], gfx: ['hf_ship'], desc: '팔 물건만 모인다. 펠리퍼가 아침, 점심, 저녁에 실어 간다.', steps: [st(1, 0, 0, 0, '200개까지'), st(6, 10000, 50, 50, '500개까지'), st(15, 35000, 150, 130, '1,000개까지'), st(25, 80000, 300, 260, '2,000개까지')] },
  dorm: { name: '포켓몬 숙소', w: 4, h: 4, door: 1, jobs: [], gfx: ['hf_dorm1', 'hf_dorm2', 'hf_dorm3'], desc: '일꾼이 묵는 집. 지을 때마다 두 마리를 더 배치한다.', steps: [st(4, 15000, 60, 30, '일꾼 8마리'), st(12, 40000, 160, 100, '일꾼 10마리'), st(21, 100000, 320, 240, '일꾼 12마리')] },
  kitchen: { name: '가공소', w: 4, h: 3, door: 1, jobs: ['fire', 'craft'], gfx: ['hf_kitchen'], desc: '작물을 절임, 잼, 차, 빵으로 만든다.', steps: [st(4, 12000, 50, 50, '가공 라인 2줄'), st(11, 35000, 140, 140, '가공 라인 3줄'), st(20, 80000, 260, 280, '가공 라인 4줄')] },
  mill: { name: '풍차', w: 3, h: 3, door: 1, jobs: ['carry'], gfx: ['hf_mill'], desc: '밀을 갈아 밀가루로 만든다.', steps: [st(7, 12000, 80, 60, '밀가루를 만든다')] },
  barn: { name: '축사', w: 5, h: 4, door: 2, jobs: ['care'], gfx: ['hf_barn'], desc: '꿀, 우유, 럭키알, 양털을 주는 포켓몬이 산다.', steps: [st(8, 20000, 100, 40, '4마리'), st(17, 50000, 220, 120, '8마리')] },
  mush: { name: '버섯 재배장', w: 4, h: 3, door: 1, jobs: ['sow', 'water', 'pick'], gfx: ['hf_mush'], desc: '날씨와 계절에 상관없이 버섯을 기른다. 버섯이 20% 빨리 자란다.', steps: [st(12, 30000, 160, 60, '버섯 라인 2줄'), st(19, 60000, 260, 160, '버섯 라인 4줄')] },
  green: { name: '온실', w: 6, h: 4, door: 2, jobs: ['till', 'sow', 'water', 'pick'], gfx: ['hf_green'], desc: '언제나 제철인 유리집. 라인 4줄을 따로 기른다.', steps: [st(16, 90000, 200, 260, '온실 라인 4줄')] },
  cellar: { name: '숙성고', w: 3, h: 3, door: 1, jobs: ['cool'], gfx: ['hf_cellar'], desc: '가공품을 넣어 두면 날이 갈수록 별 등급이 오른다. 신선도도 닳지 않는다.', steps: [st(9, 15000, 80, 80, '3칸'), st(18, 45000, 180, 200, '6칸')] },
  compost: { name: '퇴비장', w: 3, h: 2, door: null, jobs: ['mix'], gfx: ['hf_compost'], desc: '시든 작물로 비료를 만들고, 품종 씨앗을 받는다.', steps: [st(5, 5000, 30, 20, '기본 비료를 만든다'), st(14, 25000, 100, 100, '고급 비료와 품종 씨앗')] },
  smithy: { name: '사설 대장간', w: 4, h: 4, door: 1, jobs: ['fire', 'carry'], gfx: ['hf_smithy'], desc: '모든 제작품과 도구를 만드는 나만의 대장간.', steps: [] },
  power: { name: '발전기', w: 3, h: 2, door: null, jobs: ['power'], gfx: ['hf_power'], desc: '돌아가는 동안 가공소, 풍차, 제련로가 30% 빨라진다.', steps: [st(20, 60000, 160, 260, '건물 작업 30% 빠르게')] },
};
export const BUILD_IDS = Object.keys(BUILDS) as BuildId[];
export const lvOf = (f: Pick<FarmSave, 'build'>, b: BuildId) => f.build[b]?.lv ?? 0;
export const FARM_CAP = [0, 300, 700, 1400, 2600], SHIP_CAP = [0, 200, 500, 1000, 2000];
export const capOf = (f: FarmSave, s: 'farm' | 'ship') => (s === 'farm' ? FARM_CAP : SHIP_CAP)[Math.min(4, lvOf(f, s))] ?? 300;
/** 일꾼 자리 (owner's call: six, more by the 숙소; 총감독 +1). */
export const crewMax = (f: Pick<FarmSave, 'build'>, sk: Ranks = {}) => 6 + 2 * lvOf(f, 'dorm') + (sk.chief ? 1 : 0);
export const craftLines = (f: Pick<FarmSave, 'build'>, sk: Ranks = {}) => (lvOf(f, 'kitchen') ? lvOf(f, 'kitchen') + 1 + (sk.parallel ? 1 : 0) + (sk.plant ? 1 : 0) : 0);
export const barnMax = (f: Pick<FarmSave, 'build'>) => lvOf(f, 'barn') * 4;
export const cellarMax = (f: Pick<FarmSave, 'build'>) => lvOf(f, 'cellar') * 3;
/** Lines a zone has now. */
export const linesOf = (f: Pick<FarmSave, 'build' | 'zones'>, z: ZoneId) => (z === 'green' ? (lvOf(f, 'green') ? 4 : 0) : z === 'mush' ? lvOf(f, 'mush') * 2 : Number(z.slice(1)) < f.zones ? 4 : 0);
export const openZones = (f: Pick<FarmSave, 'build' | 'zones'>) => ZONE_IDS.filter(z => linesOf(f, z) > 0);
/** Where one stands to work at a building: in front of its door (or its middle). */
export function doorOf(f: Pick<FarmSave, 'build'>, b: BuildId): [number, number] {
  const s = f.build[b], d = BUILDS[b]; if (!s) return PLAN.rest.bowl;
  return [s.x + (d.door ?? Math.floor(d.w / 2)), s.y + d.h];
}
/** A crop cell on the farm's map (the greenhouse and the mushroom house are worked at their door). */
export function cellAt(f: Pick<FarmSave, 'build'>, z: ZoneId, i: number): [number, number] {
  if (z === 'green' || z === 'mush') return doorOf(f, z);
  const q = PLAN.zones[Number(z.slice(1))]!; return [q.x + (i % LINE_CELLS), q.y + Math.floor(i / LINE_CELLS)];
}
export const pileAt = (f: Pick<FarmSave, 'build'>, z: ZoneId): [number, number] => (z === 'green' || z === 'mush' ? doorOf(f, z) : PLAN.zones[Number(z.slice(1))]!.gate);
export const NODES = [...PLAN.gather.trees.map(p => ({ p, k: 'wood' as const })), ...PLAN.gather.rocks.map(p => ({ p, k: 'stone' as const }))];
