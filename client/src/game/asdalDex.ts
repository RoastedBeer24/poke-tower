// 아스달 도감: the Pokemon of the region, in the order you meet them (starter lines, then each map's grass and
// water), each with its evolutions. Caught = in the save's dex. 시더 박사 rewards milestones (원 and items, never BP).
import type { Meta } from './types';
import { species, evolutions } from './dex';
import { WEATHER_WHEN, type Weather } from './weather';

export interface DexEntry { id: string; where: string[] }
interface Row { species: string; min: number; max: number; time?: string; weather?: Weather; rod?: string; when?: string }
interface IndexLike { [key: string]: { name: string; wild?: Row[]; fish?: Row[]; surfwild?: Row[] } }

const STARTER_LINES = ['rowlet', 'oshawott', 'cyndaquil'];
/** Region maps in story order, for the dex order. */
const ORDER = ['asdal/route1', 'asdal/route2', 'asdal/forest', 'asdal/route3', 'asdal/gomnaru', 'asdal/route4', 'asdal/haesong',
  'asdal/route5', 'asdal/musan', 'asdal/ruins', 'asdal/route6', 'asdal/michuhol', 'asdal/route7',
  'asdal/sf_south', 'asdal/sf_sw', 'asdal/sf_north', 'asdal/sf_nw'];
/** Pokémon you meet in other ways: fossils revived at the museum, the three kings and the giant. */
const SPECIAL: [string, string][] = [['omanyte', '화석'], ['kabuto', '화석'], ['anorith', '화석'], ['lileep', '화석'], ['cranidos', '화석'],
  ['shieldon', '화석'], ['aerodactyl', '화석'], ['registeel', '쇠의 왕의 고분'], ['regirock', '바위의 왕의 무덤'], ['regice', '얼음의 왕의 동굴'],
  ['regigigas', '쇠의 왕의 고분']];
const KING_LEVEL: Record<string, number> = { registeel: 38, regirock: 40, regice: 42, regigigas: 50 };

export function asdalDex(index: IndexLike | null): DexEntry[] {
  const out = new Map<string, DexEntry>();
  const addLine = (id: string, where?: string) => {
    const queue: string[] = [species(id).id];
    while (queue.length) {
      const cur = queue.shift()!;
      const e = out.get(cur) ?? { id: cur, where: [] };
      if (where && cur === species(id).id && !e.where.includes(where)) e.where.push(where);
      out.set(cur, e);
      queue.push(...evolutions(cur).map(v => v.to));
    }
  };
  STARTER_LINES.forEach(s => addLine(s));
  const keys = [...ORDER, ...Object.keys(index ?? {}).filter(k => !ORDER.includes(k)).sort()];
  for (const k of keys) {
    const m = index?.[k];
    if (!m) continue;
    for (const r of [...(m.wild ?? []), ...(m.surfwild ?? []), ...(m.fish ?? [])]) addLine(r.species, m.name);
  }
  for (const [id, where] of SPECIAL) addLine(id, where);
  return [...out.values()];
}

/** 서식지: where (and how, and when) a species can be met in the region. */
export interface Habitat { key?: string; map: string; how: string; time?: string; min: number; max: number }
export function habitats(index: IndexLike | null, id: string): Habitat[] {
  const out: Habitat[] = [];
  for (const [key, m] of Object.entries(index ?? {})) {
    const add = (rows: Row[] | undefined, how: (r: Row) => string) => {
      for (const r of rows ?? []) if (r.species === id) out.push({ key, map: m.name, how: how(r), time: r.weather ? WEATHER_WHEN[r.weather] : r.time === 'night' ? '밤' : r.time === 'day' ? '낮' : r.when ? '탑의 문이 열린 뒤' : undefined, min: r.min, max: r.max });
    };
    add(m.wild, () => '풀숲');
    add(m.surfwild, () => '파도타기');
    add(m.fish, r => (r.rod === 'good' ? '좋은낚싯대' : '낚시'));
  }
  const sp = SPECIAL.find(([s]) => s === id);
  if (sp) out.push({ map: sp[1] === '화석' ? '지하대동굴 → 청동 박물관' : sp[1], how: sp[1] === '화석' ? '화석 복원' : '한 마리뿐', min: KING_LEVEL[sp[0]] ?? 5, max: KING_LEVEL[sp[0]] ?? 20 });
  return out;
}

export const caughtIn = (dex: DexEntry[], meta: Meta) => dex.filter(e => meta.caught.includes(e.id)).length;

/** 시더 박사's thanks, by species caught. */
export const DEX_REWARDS: { n: number; won?: number; items?: [string, number][] }[] = [
  { n: 5, won: 2000 },
  { n: 10, items: [['greatball', 5]] },
  { n: 15, items: [['superpotion', 5]] },
  { n: 20, won: 5000, items: [['lumberry', 3]] },
  { n: 30, won: 10000, items: [['greatball', 10]] },
  { n: 40, items: [['superpotion', 10], ['lumberry', 5]] },
  { n: 55, won: 20000, items: [['greatball', 15]] },
];
