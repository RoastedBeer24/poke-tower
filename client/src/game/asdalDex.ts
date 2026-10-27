// 아스달 도감: the Pokemon of the region, in the order you meet them (starter lines, then each map's grass and
// water), each with its evolutions. Caught = in the save's dex. 단목 박사 rewards milestones (원 and items, never BP).
import type { Meta } from './types';
import { species, evolutions } from './dex';

export interface DexEntry { id: string; where: string[] }
interface IndexLike { [key: string]: { name: string; wild?: { species: string }[]; fish?: { species: string }[] } }

const STARTER_LINES = ['rowlet', 'oshawott', 'cyndaquil'];
/** Region maps in story order, for the dex order. */
const ORDER = ['asdal/route1', 'asdal/route2', 'asdal/forest', 'asdal/route3', 'asdal/gomnaru'];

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
    for (const r of [...(m.wild ?? []), ...(m.fish ?? [])]) addLine(r.species, m.name);
  }
  return [...out.values()];
}

export const caughtIn = (dex: DexEntry[], meta: Meta) => dex.filter(e => meta.caught.includes(e.id)).length;

/** 단목 박사's thanks, by species caught. */
export const DEX_REWARDS: { n: number; won?: number; items?: [string, number][] }[] = [
  { n: 5, won: 2000 },
  { n: 10, items: [['greatball', 5]] },
  { n: 15, items: [['superpotion', 5]] },
  { n: 20, won: 5000, items: [['lumberry', 3]] },
  { n: 30, won: 10000, items: [['greatball', 10]] },
];
