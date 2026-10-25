import type { MapNode, NodeType, StageMap } from './types';
import { Rng } from './rng';
import { biomeChoices } from './biomes';
import { ascensionDef } from './meta';

export const FLOORS = 20;
export const COLS = 7;
const CENTER_ROWS = [9, 18]; // floor 10 and floor 19
const BOSS_ROW = 19;
/** Floor 11, right after the mid-map Pokemon Center: a fixed mid-stage boss on every path. */
export const MID_ROW = 10;

const WEIGHTS: [NodeType, number][] = [
  ['battle', 45],
  ['event', 20],
  ['elite', 10],
  ['shop', 10],
  ['center', 10],
  ['trade', 5],
];

/** Slay-the-Spire style map: several paths climbing a 7-wide grid, merging at the boss. */
export function generateMap(rng: Rng, stage: number, ascension = 0, mult?: Partial<Record<NodeType, number>>): StageMap {
  const asc = ascensionDef(ascension);
  const weights = WEIGHTS.map(([t, w]): [NodeType, number] => [t, (t === 'elite' ? asc.eliteWeight : t === 'center' && asc.fewerCenters ? w / 2 : w) * (mult?.[t] ?? 1)]);
  const grid: (MapNode | undefined)[][] = Array.from({ length: FLOORS }, () => Array(COLS).fill(undefined));
  const edges = new Set<string>();
  const node = (row: number, col: number) => {
    let n = grid[row][col];
    if (!n) {
      n = { id: `${row}-${col}`, row, col, type: 'battle', biome: 'plains', next: [] };
      grid[row][col] = n;
    }
    return n;
  };
  const starts: number[] = [];
  for (let p = 0; p < 6; p++) {
    let col = p < 2 ? [1, 5][p] : rng.int(0, COLS - 1);
    if (p === 1 && col === starts[0]) col = (col + 3) % COLS;
    starts.push(col);
    for (let row = 0; row < BOSS_ROW - 1; row++) {
      const cur = node(row, col);
      let nextCol = col;
      for (let tries = 0; tries < 8; tries++) {
        nextCol = Math.max(0, Math.min(COLS - 1, col + rng.int(-1, 1)));
        // Avoid crossing an existing edge (row,col+-1) -> (row+1,col).
        const crosses = nextCol !== col && edges.has(`${row}:${nextCol}>${col}`);
        if (!crosses) break;
      }
      edges.add(`${row}:${col}>${nextCol}`);
      const nxt = node(row + 1, nextCol);
      if (!cur.next.includes(nxt.id)) cur.next.push(nxt.id);
      col = nextCol;
    }
  }
  const boss: MapNode = { id: `${BOSS_ROW}-3`, row: BOSS_ROW, col: 3, type: 'boss', biome: 'plains', next: [] };
  grid[BOSS_ROW][3] = boss;
  for (const n of grid[BOSS_ROW - 1]) if (n) n.next = [boss.id];

  // Assign node types row by row with Slay-the-Spire-like rules.
  const parents: Record<string, MapNode[]> = {};
  for (const row of grid) for (const n of row) if (n) for (const nx of n.next) (parents[nx] ??= []).push(n);
  const biomes = biomeChoices(stage);
  for (let row = 0; row < FLOORS; row++) {
    for (const n of grid[row]) {
      if (!n) continue;
      n.biome = rng.weighted(biomes);
      if (n.type === 'boss') continue;
      if (row === MID_ROW) {
        n.type = 'elite';
        n.mid = true;
        continue;
      }
      // The center before the boss always stays; the mid-map one loses half its nodes at higher ascension.
      if (CENTER_ROWS.includes(row) && (row === BOSS_ROW - 1 || !asc.fewerCenters || rng.chance(0.5))) {
        n.type = 'center';
        continue;
      }
      if (row < 3 || CENTER_ROWS.includes(row)) {
        n.type = 'battle';
      } else {
        const banned = new Set<NodeType>();
        for (const p of parents[n.id] ?? []) if (['shop', 'center', 'elite', 'trade'].includes(p.type)) banned.add(p.type);
        if (row < 4) banned.add('elite');
        if (CENTER_ROWS.includes(row + 1) || row + 1 === BOSS_ROW - 1) banned.add('center');
        const options = weights.filter(([t]) => !banned.has(t));
        n.type = rng.weighted(options);
      }
      if (n.type === 'battle') n.trainer = rng.chance(0.5);
    }
  }
  const nodes: Record<string, MapNode> = {};
  const rows: string[][] = [];
  for (const row of grid) {
    const ids: string[] = [];
    for (const n of row) if (n) {
      nodes[n.id] = n;
      ids.push(n.id);
    }
    rows.push(ids);
  }
  return { nodes, rows };
}

export function reachable(map: StageMap, pos: string | null): string[] {
  if (pos === null) return map.rows[0];
  return map.nodes[pos]?.next ?? [];
}

export const NODE_LABEL: Record<NodeType, string> = {
  battle: '전투',
  elite: '엘리트',
  event: '이벤트',
  shop: '프렌들리숍',
  center: '포켓몬센터',
  trade: '미라클교환',
  boss: '보스',
};
