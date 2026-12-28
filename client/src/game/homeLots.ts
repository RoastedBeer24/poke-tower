// 마이 하우스's buildings stand where the player puts them (owner's call: "빈 공간에 자유롭게", every building).
// The farm's ground comes from tools/region/maps/home.py (client/src/data/farmground.json): 'b' open grass a building
// may cover, '.' walkable ground that stays clear (paths, in front of the fixed doors), '#' solid. Tilled soil is the
// caller's to pass in `taken` (a building never stands on a plot).
// A building covers w x h tiles; its door (if any) is a tile of its bottom row, and the tile below the door must stay
// open. No placement may cut any ground off from the rest (the farm's walkable ground stays one piece).
import ground from '../data/farmground.json';
import type { HomeSave } from './home';

export type BuildingId = 'green' | 'shed' | 'smithy' | 'hive0' | 'hive1' | 'hive2' | 'cask0' | 'cask1' | 'cask2' | 'mill' | 'barn' | 'mush';
export interface Building {
  name: string;
  /** footprint in tiles */
  w: number; h: number;
  /** the door's tile in the footprint ([dx, dy]); its tile is walked into (a warp) or talked to */
  door: [number, number] | null;
  gfx: string;
  /** where it stands unless moved (the old fixed places; hives: the first free spot) */
  at?: [number, number];
}
export const BUILDINGS: Record<BuildingId, Building> = {
  green: { name: '온실', w: 5, h: 5, door: [2, 4], gfx: 'home_greenhouse', at: [18, 3] },
  shed: { name: '창고', w: 3, h: 3, door: [1, 2], gfx: 'home_shed', at: [18, 21] },
  smithy: { name: '사설 대장간', w: 4, h: 4, door: [2, 3], gfx: 'home_smithy', at: [5, 28] },
  hive0: { name: '양봉통', w: 1, h: 1, door: null, gfx: 'home_hive', at: [10, 2] },
  hive1: { name: '양봉통', w: 1, h: 1, door: null, gfx: 'home_hive', at: [12, 2] },
  hive2: { name: '양봉통', w: 1, h: 1, door: null, gfx: 'home_hive', at: [14, 2] },
  cask0: { name: '숙성통', w: 1, h: 1, door: null, gfx: 'home_cask' },
  cask1: { name: '숙성통', w: 1, h: 1, door: null, gfx: 'home_cask' },
  cask2: { name: '숙성통', w: 1, h: 1, door: null, gfx: 'home_cask' },
  // 풍차 (owner's pick 5; picture tools/farm_pl.py bld_mill, 48x64): its door grinds wheat (the 가공기 list)
  mill: { name: '풍차', w: 3, h: 3, door: [1, 2], gfx: 'home_mill' },
  // 축사 (game/barn.ts; picture tools/town/barn.py = Route 117's Day Care)
  barn: { name: '축사', w: 4, h: 4, door: [1, 3], gfx: 'home_barn' },
  // 버섯 재배장 (game/mushroom.ts; picture tools/town/barn.py = Route 113's Glass Workshop)
  mush: { name: '버섯 재배장', w: 4, h: 4, door: [1, 3], gfx: 'home_mush' },
};
/** The farm's warps that belong to a building (tools/pixtown/places/home.mjs: 3 = the greenhouse, 4-6 = the barn, the mushroom house, the mill). */
export const BUILDING_WARPS: Partial<Record<BuildingId, number>> = { green: 3, barn: 4, mush: 5, mill: 6 };
/** Tiles kept clear of buildings: the taxi and where it drops you, the gardener, Pelipper, the mailbox's front. */
const RESERVED: [number, number][] = [[16, 32], [17, 32], [14, 33], [15, 33], [16, 33], [17, 33], [13, 33], [16, 12], [15, 12], [17, 12], [23, 10], [22, 10], [9, 9]];

const G = ground as { w: number; h: number; rows: string[] };
export const FARM_W = G.w, FARM_H = G.h;
const cell = (x: number, y: number) => G.rows[y]?.[x] ?? '#';
const reserved = new Set(RESERVED.map(([x, y]) => y * G.w + x));
/** Tiles kept clear (the taxi, the gardener, Pelipper, the mailbox's front): no building, no tilled soil. */
export const reservedTile = (x: number, y: number) => reserved.has(y * G.w + x);
/** Buildable: open grass, not a reserved tile. */
export const buildable = (x: number, y: number) => cell(x, y) === 'b' && !reserved.has(y * G.w + x);
const walkable = (x: number, y: number) => cell(x, y) !== '#';

/** The buildings this home has (once bought). */
export function builtOf(h: HomeSave, smithy: number): BuildingId[] {
  const out: BuildingId[] = [];
  if (h.green) out.push('green');
  if (h.store) out.push('shed');
  if (smithy > 0) out.push('smithy');
  for (let i = 0; i < Math.min(3, h.hives ?? 0); i++) out.push(`hive${i}` as BuildingId);
  for (let i = 0; i < Math.min(3, h.casks ?? 0); i++) out.push(`cask${i}` as BuildingId);
  if (h.mill) out.push('mill');
  if (h.barn) out.push('barn');
  if (h.mush) out.push('mush');
  return out;
}

export type Lots = Partial<Record<BuildingId, [number, number]>>;
const cells = (id: BuildingId, [x, y]: [number, number]) => {
  const b = BUILDINGS[id], out: number[] = [];
  for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) out.push((y + j) * G.w + x + i);
  return out;
};
/** The tile in front of a building's door ([x, y]) or null. */
export function doorFront(id: BuildingId, [x, y]: [number, number]): [number, number] | null {
  const d = BUILDINGS[id].door;
  return d ? [x + d[0], y + d[1] + 1] : null;
}
export function doorAt(id: BuildingId, [x, y]: [number, number]): [number, number] | null {
  const d = BUILDINGS[id].door;
  return d ? [x + d[0], y + d[1]] : null;
}

// Every walkable tile reachable from the taxi with no buildings at all (the farm is one piece: tools check it).
const START = 16 * 1 + 33 * G.w;
function reach(blocked: Set<number>): Set<number> {
  const seen = new Set<number>([START]), q = [START];
  while (q.length) {
    const c = q.pop()!, x = c % G.w, y = (c - x) / G.w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx!, ny = y + dy!, n = ny * G.w + nx;
      if (nx < 0 || ny < 0 || nx >= G.w || ny >= G.h || seen.has(n) || blocked.has(n) || !walkable(nx, ny)) continue;
      seen.add(n); q.push(n);
    }
  }
  return seen;
}
const OPEN = reach(new Set());

/**
 * Why building `id` can't stand at [x, y] with the others at `lots` and furniture / other things on `taken` tiles
 * ('' = it can).
 */
export function lotProblem(id: BuildingId, at: [number, number], lots: Lots, taken: Set<number> = new Set()): string {
  const b = BUILDINGS[id], [x, y] = at;
  if (x < 0 || y < 0 || x + b.w > G.w || y + b.h > G.h) return '농장 밖이에요.';
  const mine = cells(id, at);
  for (const c of mine) {
    const cx = c % G.w, cy = (c - cx) / G.w;
    if (!buildable(cx, cy)) return cell(cx, cy) === '.' ? '길이나 밭 위에는 지을 수 없어요.' : '풀밭에만 지을 수 있어요.';
    if (taken.has(c)) return '그 자리에 놓아 둔 것이 있어요. 먼저 치워 주세요.';
  }
  const others = (Object.entries(lots) as [BuildingId, [number, number]][]).filter(([o]) => o !== id);
  const blocked = new Set<number>(), fronts: number[] = [];
  for (const [o, p] of others) {
    for (const c of cells(o, p)) { if (mine.includes(c)) return `${BUILDINGS[o].name}과 겹쳐요.`; blocked.add(c); }
    const f = doorFront(o, p);
    if (f) { const c = f[1] * G.w + f[0]; if (mine.includes(c)) return `${BUILDINGS[o].name}의 문 앞을 막아요.`; fronts.push(c); }
  }
  const f = doorFront(id, at);
  if (f) {
    const c = f[1] * G.w + f[0];
    if (!walkable(f[0], f[1]) || blocked.has(c) || taken.has(c)) return '문 앞이 막혀요.';
    fronts.push(c);
  }
  for (const c of mine) blocked.add(c);
  const r = reach(blocked);
  for (const c of OPEN) if (!blocked.has(c) && !r.has(c)) return '길이 막혀서 갈 수 없는 곳이 생겨요.';
  for (const c of fronts) if (!r.has(c)) return '문까지 갈 수 없어요.';
  return '';
}

/**
 * Where every building stands: its saved lot if it still fits, else its first place, else the first free spot
 * (an old save, a cloud merge that put two in one place, a hive bought just now). The same on every device.
 */
export function lotsOf(h: HomeSave, smithy: number, taken?: Set<number>): Record<BuildingId, [number, number]> {
  const out: Lots = {};
  for (const id of builtOf(h, smithy)) {
    const want = [h.lots?.[id], BUILDINGS[id].at].filter(Boolean) as [number, number][];
    const ok = want.find(p => !lotProblem(id, p, out, taken)) ?? firstFree(id, out, taken);
    if (ok) out[id] = ok;
  }
  return out as Record<BuildingId, [number, number]>;
}
export function firstFree(id: BuildingId, lots: Lots, taken?: Set<number>): [number, number] | null {
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) if (!lotProblem(id, [x, y], lots, taken)) return [x, y];
  return null;
}
/** Move a building (checked again here); true when it moved. */
export function moveBuilding(h: HomeSave, smithy: number, id: BuildingId, at: [number, number], taken?: Set<number>): boolean {
  const lots = lotsOf(h, smithy, taken);
  if (!lots[id] || lotProblem(id, at, lots, taken)) return false;
  h.lots = { ...(h.lots ?? {}), ...lots, [id]: at };
  return true;
}
/** The tile a building's picture is drawn on (centred: tools/home.py pads even widths by a tile on the right). */
export const picSpot = (id: BuildingId, [x, y]: [number, number]): [number, number] => [x + Math.floor(BUILDINGS[id].w / 2), y + BUILDINGS[id].h - 1];
export const lotCells = cells;
