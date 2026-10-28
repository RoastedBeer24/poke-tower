import type { StageMap, NodeType } from './types';

/** What a node counts as in a route summary: its type, with the floor-11 mid boss apart from ordinary elites. */
export type RouteKind = Exclude<NodeType, 'boss'> | 'mid' | 'boss';
export const ROUTE_KINDS: RouteKind[] = ['battle', 'elite', 'mid', 'event', 'shop', 'center', 'trade', 'boss'];

export interface RouteStats {
  /** How many different paths there are. */
  paths: number;
  /** Fewest / most nodes of each kind over those paths (each kind on its own: one path may not hit every extreme). */
  min: Record<RouteKind, number>;
  max: Record<RouteKind, number>;
}

export const routeKind = (map: StageMap, id: string): RouteKind => {
  const n = map.nodes[id];
  return n.mid ? 'mid' : n.type;
};

const zero = (): Record<RouteKind, number> => Object.fromEntries(ROUTE_KINDS.map(k => [k, 0])) as Record<RouteKind, number>;

/**
 * Every path that starts on one of `starts` (inclusive: the nodes you can step onto now) and ends on `target`
 * (inclusive). Returns null when `target` cannot be reached. Rows only go up, so the walk is a DAG.
 */
export function routeStats(map: StageMap, starts: string[], target: string): RouteStats | null {
  const memo = new Map<string, RouteStats | null>();
  const walk = (id: string): RouteStats | null => {
    if (memo.has(id)) return memo.get(id)!;
    const n = map.nodes[id];
    let res: RouteStats | null = null;
    if (!n) res = null;
    else if (id === target) res = { paths: 1, min: zero(), max: zero() };
    else if (n.row < map.nodes[target].row) res = merge(n.next.map(walk));
    if (res) {
      const k = routeKind(map, id);
      res = { paths: res.paths, min: { ...res.min, [k]: res.min[k] + 1 }, max: { ...res.max, [k]: res.max[k] + 1 } };
    }
    memo.set(id, res);
    return res;
  };
  if (!map.nodes[target]) return null;
  return merge([...new Set(starts)].map(walk));
}

function merge(list: (RouteStats | null)[]): RouteStats | null {
  let out: RouteStats | null = null;
  for (const r of list) {
    if (!r) continue;
    if (!out) { out = { paths: r.paths, min: { ...r.min }, max: { ...r.max } }; continue; }
    out.paths += r.paths;
    for (const k of ROUTE_KINDS) {
      out.min[k] = Math.min(out.min[k], r.min[k]);
      out.max[k] = Math.max(out.max[k], r.max[k]);
    }
  }
  return out;
}

/** The nodes on any path from `starts` (inclusive) to `target` (inclusive); empty when it cannot be reached. */
export function routeNodes(map: StageMap, starts: string[], target: string): Set<string> {
  const out = new Set<string>();
  const t = map.nodes[target];
  if (!t) return out;
  const reach = new Set<string>();
  const stack = [...starts];
  while (stack.length) {
    const id = stack.pop()!;
    const n = map.nodes[id];
    if (!n || reach.has(id) || n.row > t.row) continue;
    reach.add(id);
    stack.push(...n.next);
  }
  if (!reach.has(target)) return out;
  // Walk back from the target through parents that were reached.
  const parents: Record<string, string[]> = {};
  for (const n of Object.values(map.nodes)) for (const c of n.next) (parents[c] ??= []).push(n.id);
  const back = [target];
  while (back.length) {
    const id = back.pop()!;
    if (out.has(id)) continue;
    out.add(id);
    for (const p of parents[id] ?? []) if (reach.has(p)) back.push(p);
  }
  return out;
}

/** Nodes reachable from `starts` (inclusive). */
export function reachableFrom(map: StageMap, starts: string[]): Set<string> {
  const reach = new Set<string>();
  const stack = [...starts];
  while (stack.length) {
    const id = stack.pop()!;
    if (reach.has(id) || !map.nodes[id]) continue;
    reach.add(id);
    stack.push(...map.nodes[id].next);
  }
  return reach;
}

/** The stage boss (the top floor's only node). */
export function bossOf(map: StageMap): string | undefined {
  return Object.values(map.nodes).find(n => n.type === 'boss')?.id;
}
