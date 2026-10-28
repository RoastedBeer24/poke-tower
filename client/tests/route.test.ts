import { describe, it, expect } from 'vitest';
import { routeStats, routeNodes, reachableFrom, bossOf } from '../src/game/route';
import { generateMap, reachable } from '../src/game/map';
import { Rng } from '../src/game/rng';
import type { StageMap, MapNode, NodeType } from '../src/game/types';

// A small hand-made map:
//   row 3:        B(boss)
//   row 2:   s(shop)    c(center)
//   row 1:   e(elite)   v(event)
//   row 0:   a(battle)  b(battle)
function tiny(): StageMap {
  const n = (id: string, row: number, col: number, type: NodeType, next: string[], extra: Partial<MapNode> = {}): MapNode => ({ id, row, col, type, biome: 'plains', next, ...extra });
  const nodes: Record<string, MapNode> = {
    a: n('a', 0, 0, 'battle', ['e', 'v']),
    b: n('b', 0, 1, 'battle', ['v']),
    e: n('e', 1, 0, 'elite', ['s'], { mid: true }),
    v: n('v', 1, 1, 'event', ['s', 'c']),
    s: n('s', 2, 0, 'shop', ['B']),
    c: n('c', 2, 1, 'center', ['B']),
    B: n('B', 3, 0, 'boss', []),
  };
  return { nodes, rows: [['a', 'b'], ['e', 'v'], ['s', 'c'], ['B']] };
}

describe('route preview', () => {
  it('finds the nodes on every path to a target', () => {
    const m = tiny();
    expect([...routeNodes(m, ['a'], 's')].sort()).toEqual(['a', 'e', 's', 'v']);
    expect([...routeNodes(m, ['b'], 's')].sort()).toEqual(['b', 's', 'v']);
    expect([...routeNodes(m, ['b'], 'e')]).toEqual([]); // cannot get there
    expect([...routeNodes(m, ['a', 'b'], 'c')].sort()).toEqual(['a', 'b', 'c', 'v']);
  });

  it('counts kinds as ranges over the paths', () => {
    const m = tiny();
    const r = routeStats(m, ['a'], 'B')!;
    // a-e-s-B, a-v-s-B, a-v-c-B
    expect(r.paths).toBe(3);
    expect(r.min.battle).toBe(1);
    expect(r.max.battle).toBe(1);
    expect(r.min.mid).toBe(0);
    expect(r.max.mid).toBe(1);
    expect(r.min.elite).toBe(0); // the mid boss is counted apart
    expect([r.min.event, r.max.event]).toEqual([0, 1]);
    expect([r.min.shop, r.max.shop]).toEqual([0, 1]);
    expect([r.min.center, r.max.center]).toEqual([0, 1]);
    expect(r.max.boss).toBe(1);
    expect(routeStats(m, ['b'], 'e')).toBeNull();
    expect(routeStats(m, ['s'], 's')).toEqual(expect.objectContaining({ paths: 1 }));
    expect(routeStats(m, ['B'], 'B')!.min.boss).toBe(1);
  });

  it('agrees with brute-force path enumeration on generated maps', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const map = generateMap(new Rng(seed), 1 + (seed % 10));
      const boss = bossOf(map)!;
      const starts = reachable(map, null);
      // Enumerate all paths from the first floor to the boss.
      const paths: string[][] = [];
      const dfs = (id: string, acc: string[]) => {
        const p = [...acc, id];
        if (id === boss) { paths.push(p); return; }
        for (const c of map.nodes[id].next) dfs(c, p);
      };
      for (const s of starts) dfs(s, []);
      const r = routeStats(map, starts, boss)!;
      expect(r.paths).toBe(paths.length);
      const count = (p: string[], t: NodeType) => p.filter(id => map.nodes[id].type === t && !map.nodes[id].mid).length;
      for (const t of ['battle', 'event', 'shop', 'center', 'trade', 'elite'] as NodeType[]) {
        expect(r.min[t]).toBe(Math.min(...paths.map(p => count(p, t))));
        expect(r.max[t]).toBe(Math.max(...paths.map(p => count(p, t))));
      }
      // Every node reachable from the start lies on some path to the boss.
      expect(routeNodes(map, starts, boss).size).toBe(reachableFrom(map, starts).size);
    }
  });
});
