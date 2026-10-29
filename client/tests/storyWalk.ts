// The field as ui/screens/Town.tsx walks it, without a canvas: the region maps (public/region/asdal) and the two
// lobby-town maps the story passes through, warps (doors, map edges with `dir`), ledges, surf water and the talk
// spots that stand in the way. Used by tests/storyPlaythrough.test.ts to walk the 아스달 story from a new save.
// Movement rules mirror Town.tsx `blocked`, `tryStep` (ledges, doors, escalators) and `takeWarp` / `fastTravel` (where
// you come out); keep them in step when those change.
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { seasonal } from '../src/game/flood';
import type { Spot } from '../src/ui/screens/Town';

export type Dir = 'up' | 'down' | 'left' | 'right';
export const DIRS: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const D4 = Object.entries(DIRS) as [Dir, [number, number]][];

export interface MapData {
  w: number; h: number; pad: number; outdoor?: boolean; walk: string[]; surf?: string[]; spawn?: { x: number; y: number };
  warps: { x: number; y: number; to: string; id: number; dir?: Dir }[]; signs: { x: number; y: number }[];
  ledges?: [number, number, Dir][]; doors?: { x: number; y: number }[]; escalators?: [number, number][];
}
export interface Pos { map: string; x: number; y: number }

const PUB = join(__dirname, '../public');
/** Town.tsx MAP_KEY, the part of the lobby town the story walks through (첨탑시티 and the tower lobby). Other lobby
 * buildings are dead ends here (their doors count as solid), which only makes the walk stricter. */
const LOBBY: Record<string, string> = { MAP_MAUVILLE_CITY: 'mauville', MAP_BATTLE_FRONTIER_BATTLE_TOWER_LOBBY: 'towerlobby' };
const OUTSIDE = 'mauville';
export const destOf = (to: string): string | undefined => LOBBY[to] ?? (to.includes('/') ? to : undefined);
const isOutdoor = (key: string, m: MapData) => m.outdoor ?? key === OUTSIDE;

const cache = new Map<string, MapData | null>();
/** A map by key, the way Town.tsx `mapUrl` finds it (this week's flood version of 하피 강). */
export function loadMap(key: string): MapData | undefined {
  const file = key.includes('/') ? join(PUB, 'region', seasonal(key) + '.json') : join(PUB, 'town', key + '.json');
  if (!cache.has(file)) cache.set(file, existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as MapData) : null);
  return cache.get(file) ?? undefined;
}

/** Where a warp lets you out (Town.tsx takeWarp). */
export function arrival(w: MapData['warps'][number]): Pos | null {
  const dest = destOf(w.to);
  const m = dest ? loadMap(dest) : undefined;
  if (!dest || !m) return null;
  const t = m.warps[w.id] ?? m.warps[0];
  const free = (x: number, y: number) => m.walk[y]?.[x] === '1' && !m.warps.some(o => o.x === x && o.y === y);
  const esc = m.escalators?.some(e => e[0] === t.x && e[1] === t.y);
  const side = esc ? (['right', 'down', 'left', 'up'] as Dir[]).find(d => free(t.x + DIRS[d][0], t.y + DIRS[d][1])) : undefined;
  const a = t.dir ? { x: t.x + DIRS[t.dir][0], y: t.y + DIRS[t.dir][1] }
    : side ? { x: t.x + DIRS[side][0], y: t.y + DIRS[side][1] }
      // out of an animated door: you appear on it and step down
      : m.doors?.some(d => d.x === t.x && d.y === t.y) && free(t.x, t.y + 1) ? { x: t.x, y: t.y + 1 }
        : isOutdoor(dest, m) ? { x: t.x, y: t.y + 1 } : { x: t.x, y: t.y - 1 };
  return settle(dest, m, a);
}
/** Fast travel with no exact spot (Town.tsx travelTo): by the map's door, beside its stairs, or its home tile. */
export function travel(dest: string, at?: { x: number; y: number }): Pos | null {
  const m = loadMap(dest);
  if (!m) return null;
  if (at) return settle(dest, m, at);
  const door = m.warps.find(w => { const d = destOf(w.to); return !!d && (d === OUTSIDE || d.includes('/')); });
  const stairs = m.warps.find(w => destOf(w.to));
  const a = isOutdoor(dest, m) ? null : door ? { x: door.x, y: door.y - 1 } : stairs ? { x: stairs.x + 1, y: stairs.y } : null;
  return settle(dest, m, a);
}
/** Town.tsx: an arrival on a tile you can't stand on falls back to the map's spawn (or its home tile). */
function settle(key: string, m: MapData, a: { x: number; y: number } | null): Pos {
  const home = m.spawn ?? { x: 16 + m.pad, y: 1 + m.pad };
  const ok = a && a.y < m.h && a.x < m.w && (m.walk[a.y]?.[a.x] === '1' || m.surf?.[a.y]?.[a.x] === '1' || m.warps.some(w => w.x === a.x && w.y === a.y));
  return { map: key, ...(ok ? a! : home) };
}

export interface Field {
  /** The talk spots of every map right now (TownLobby's world). */
  world: Record<string, Spot[]>;
  /** 파도타기 usable (flag `surf` + 물보라 배지, TownLobby canSurf). */
  canSurf: boolean;
  /** A spot standing in the way that the player can remove by checking it (a rock with the right badge, an item ball). */
  clearable: (map: string, s: Spot) => boolean;
}
export interface Route { to: Pos; /** the spots removed on the way, in order */ cleared: { map: string; spot: Spot }[]; /** maps passed through */ maps: string[] }

/** Per map, once: its number, warps and ledges by tile (a tile is y * 4096 + x). */
interface Info { key: string; m: MapData; id: number; warp: Map<number, MapData['warps'][number]>; ledge: Map<number, Dir> }
const infos = new Map<string, Info | null>();
const byId: Info[] = [];
function info(key: string): Info | null {
  const file = key.includes('/') ? seasonal(key) : key;   // this week's 하피 강
  let i = infos.get(file);
  if (i === undefined) {
    const m = loadMap(key);
    i = m ? { key, m, id: byId.length, warp: new Map(m.warps.map(w => [w.y * 4096 + w.x, w])), ledge: new Map((m.ledges ?? []).map(l => [l[1] * 4096 + l[0], l[2]])) } : null;
    if (i) byId.push(i);
    infos.set(file, i);
  }
  return i;
}
const arrivals = new Map<MapData['warps'][number], number>();
/** Where a warp lets you out, as a node (-1: nowhere). */
function arriveAt(w: MapData['warps'][number]): number {
  let n = arrivals.get(w);
  if (n === undefined) {
    const a = arrival(w), i = a && info(a.map);
    n = a && i ? i.id * TILES + a.y * 4096 + a.x : -1;
    arrivals.set(w, n);
  }
  return n;
}
const TILES = 4096 * 4096;
const D4N: [Dir, number, number][] = D4.map(([d, [dx, dy]]) => [d, dx, dy]);

/** Breadth-first over tiles and warps from `from` until `goal` holds (a tile to stand on). */
export function walk(from: Pos, field: Field, goal: (p: Pos, m: MapData) => boolean): Route | null {
  const solid = new Map<number, Map<number, Spot | true>>();   // per map: tile -> what stands there
  const solidOf = (inf: Info) => {
    let s = solid.get(inf.id);
    if (s) return s;
    s = new Map();
    for (const g of inf.m.signs) s.set(g.y * 4096 + g.x, true);
    for (const sp of field.world[inf.key] ?? []) {
      // People who wander step aside sooner or later; wild Pokemon aren't modelled.
      if (sp.wander || sp.onTouch) continue;
      s.set((sp.y + inf.m.pad) * 4096 + sp.x + inf.m.pad, sp);
    }
    solid.set(inf.id, s);
    return s;
  };
  const start = info(from.map);
  if (!start) return null;
  const prev = new Map<number, number>();          // node -> the node it was reached from
  const cleared = new Map<number, Spot>();          // node -> the obstacle removed to step there
  const posOf = (n: number): Pos => { const t = n % TILES; return { map: byId[Math.floor(n / TILES)].key, x: t % 4096, y: Math.floor(t / 4096) }; };
  const first = start.id * TILES + from.y * 4096 + from.x;
  const todo: number[] = [first];
  prev.set(first, -1);
  for (let i = 0; i < todo.length; i++) {
    const node = todo[i];
    const inf = byId[Math.floor(node / TILES)], m = inf.m, t = node % TILES, px = t % 4096, py = Math.floor(t / 4096);
    const p = { map: inf.key, x: px, y: py };
    if (goal(p, m)) {
      const out: Route = { to: p, cleared: [], maps: [] };
      for (let k = node; k >= 0; k = prev.get(k)!) {
        const c = cleared.get(k), q = posOf(k);
        if (c) out.cleared.unshift({ map: q.map, spot: c });
        if (out.maps[0] !== q.map) out.maps.unshift(q.map);
      }
      return out;
    }
    const s = solidOf(inf);
    const surfing = m.surf?.[py]?.[px] === '1' && m.walk[py]?.[px] !== '1';
    const base = inf.id * TILES;
    for (const [d, dx, dy] of D4N) {
      const tx = px + dx, ty = py + dy;
      let nx = tx, ny = ty;
      // A ledge facing this way: hop over it, never onto a warp or an obstacle.
      const hop = !surfing && inf.ledge.get(ty * 4096 + tx) === d;
      if (hop) { nx += dx; ny += dy; }
      // Town.tsx blocked() for the player; an obstacle the player can clear counts as open.
      if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h) continue;
      const w = inf.warp.get(ny * 4096 + nx);
      if (w) { if (hop || !destOf(w.to)) continue; }
      else if (m.walk[ny][nx] !== '1' && !(m.surf?.[ny]?.[nx] === '1' && (surfing || field.canSurf))) continue;
      const there = s.get(ny * 4096 + nx);
      if (there === true) continue;
      if (there && (hop || !field.clearable(inf.key, there))) continue;
      const next = w ? arriveAt(w) : base + ny * 4096 + nx;
      if (next < 0 || prev.has(next)) continue;
      prev.set(next, node);
      if (there) cleared.set(next, there);
      todo.push(next);
    }
  }
  return null;
}

/** Can the player standing at `p` talk to / check `spot` (Town.tsx `ahead`: the tile in front, or across a counter)? */
export function facing(p: Pos, m: MapData, spot: Spot, others: Spot[]): boolean {
  const sx = spot.x + m.pad, sy = spot.y + m.pad;
  for (const [dx, dy] of Object.values(DIRS)) {
    if (p.x + dx === sx && p.y + dy === sy) return true;
    const mx = p.x + dx, my = p.y + dy;
    if (p.x + 2 * dx === sx && p.y + 2 * dy === sy && m.walk[my]?.[mx] !== '1' && !others.some(o => o.x + m.pad === mx && o.y + m.pad === my)) return true;
  }
  return false;
}
