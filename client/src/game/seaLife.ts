// 해저 (owner's pick 25, 2026-12): the sea floor under 물빛 해변 and 외딴 섬, a trench below it and a sunken ship
// (tools/pixtown/places/seafloor.mjs, trench.mjs; the ship: tools/region/maps/sunkship.py). Here: where you dive and come up, the currents' rule (the same
// one the map's build check and Town.tsx use) and the finds of the day. No breath to run out of, nothing to pay.
import type { Meta } from './types';
import { Rng } from './rng';
import { spotAt } from './spots';
import { today } from './tp';
import { noteStat } from './stats';
import { dowseOf, dowseTaken, giveDowseLoot, type DowseLoot } from './townLife';

export const SEAFLOOR = 'asdal/seafloor', TRENCH = 'asdal/trench', SUNKSHIP = 'asdal/sunkship';
export const SEA_MAPS: string[] = [SEAFLOOR, TRENCH, SUNKSHIP];
export const isUnderwater = (map: string) => SEA_MAPS.includes(map);
/** How far you see in the dark trench, in tiles. */
export const TRENCH_LIGHT = 6.5;

type Dir = 'up' | 'down' | 'left' | 'right';
export interface Dive {
  map: string;
  /** the dark water cells you face from the shore to dive, and the water one step beyond each */ edge: { x: number; y: number; to: [number, number] }[];
  /** the light on the sea floor that leads back up here */ light: [number, number];
  /** where you stand after coming up */ shore: { x: number; y: number; dir: Dir };
}
export const DIVES: Dive[] = [
  ...([['asdal/beach', 'upBeach'], ['asdal/island', 'upIsland']] as [string, string][]).map(([map, up]): Dive => {
    // you stand at the end of the pier ('dive'), face the dark water beside it ('diveTo') and go down; coming up you stand there again
    const [x, y] = spotAt(map, 'dive'), [tx, ty] = spotAt(map, 'diveTo'), light = spotAt('asdal/seafloor', up);   // where the light falls on the sea floor: the place's own spot
    return { map, edge: [{ x: tx, y: ty, to: [tx + (tx - x), ty + (ty - y)] }], light, shore: { x, y, dir: tx > x ? 'right' : tx < x ? 'left' : ty > y ? 'down' : 'up' } };
  }),
];
/** Where you land on the sea floor: just below the light. */
export const landingOf = (d: Dive) => ({ x: d.light[0], y: d.light[1] + 1, dir: 'down' as const });

// ---- currents ----
export const FLOW_DIR: Record<string, Dir> = { '<': 'left', '>': 'right', '^': 'up', v: 'down' };
const STEP: Record<Dir, [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
/** Where the water carries someone who steps onto (x, y): on along each cell's way until still water, or until the next
 *  cell is blocked. */
export function ride(flow: string[], free: (x: number, y: number) => boolean, x: number, y: number): [number, number] {
  for (let n = 0; n < 200; n++) {
    const d = FLOW_DIR[flow[y]?.[x] ?? '.'];
    if (!d) break;
    const [dx, dy] = STEP[d];
    if (!free(x + dx, y + dy)) break;
    x += dx; y += dy;
  }
  return [x, y];
}

// ---- the day's finds (kept with the dowsing finds, `meta.dowse.got`, id `<day>:sea:<id>`) ----
export interface SeaFind { id: 'reef' | 'eddy' | 'deep' | 'chest'; map: string; x: number; y: number; line: string }
/** where a find lies: each place's own spot (tools/pixtown/places/seafloor.mjs ...) */
const at = (map: string, id: string) => { const [x, y] = spotAt(map, id); return { x, y }; };
export const SEA_FINDS: SeaFind[] = [
  { id: 'reef', map: SEAFLOOR, ...at(SEAFLOOR, 'reef'), line: '해류 사이의 잔잔한 물에 무언가가 가라앉아 있다.' },
  { id: 'eddy', map: SEAFLOOR, ...at(SEAFLOOR, 'eddy'), line: '소용돌이치는 해류 한가운데, 아무도 건드리지 않은 물건이 놓여 있다.' },
  { id: 'deep', map: TRENCH, ...at(TRENCH, 'deep'), line: '해구의 가장 깊은 바닥에서 무언가가 희미하게 빛나고 있다.' },
  { id: 'chest', map: SUNKSHIP, x: 3, y: 3, line: '선장실이었던 듯한 방 구석에 물건 하나가 그대로 남아 있다.' },
];
const hash = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };
export const seaFindId = (id: SeaFind['id'], day = today()) => `${day}:sea:${id}`;
export const seaFindTaken = (meta: Meta, id: SeaFind['id'], day = today()) => dowseTaken(meta, seaFindId(id, day));
export function seaLoot(id: SeaFind['id'], day = today()): DowseLoot {
  const rng = new Rng(hash(`sea:${day}:${id}`)), r = rng.next();
  switch (id) {
    case 'reef':
      if (r < 0.4) return { kind: 'dig', key: 'heart_scale', n: rng.int(8, 14) };
      if (r < 0.75) return { kind: 'item', key: 'good:pearl', n: rng.int(4, 7) };
      return { kind: 'tp', n: rng.int(8, 16) * 100 };
    case 'eddy':
      if (r < 0.35) return { kind: 'held', key: rng.pick(['deepseascale', 'deepseatooth']) };
      if (r < 0.7) return { kind: 'item', key: 'good:bigpearl', n: rng.int(1, 2) };
      return { kind: 'dig', key: 'heart_scale', n: rng.int(18, 26) };
    case 'deep':
      if (r < 0.4) return { kind: 'held', key: rng.pick(['deepseascale', 'deepseatooth']) };
      if (r < 0.7) return { kind: 'item', key: 'good:bigpearl', n: 2 };
      return { kind: 'ore', key: rng.pick(['moon', 'gem']), n: 2 };
    case 'chest':
      if (r < 0.35) return { kind: 'tp', n: rng.int(20, 35) * 100 };
      if (r < 0.6) return { kind: 'item', key: 'good:nugget', n: rng.int(2, 3) };
      if (r < 0.8) return { kind: 'ore', key: 'gold', n: rng.int(3, 5) };
      return { kind: 'held', key: rng.pick(['shellbell', 'mysticwater', 'damprock', 'bigroot']) };
  }
}
/** Pick a find up (once a day each). */
export function takeSeaFind(meta: Meta, id: SeaFind['id'], day = today()): (DowseLoot & { lvUp?: number }) | null {
  const d = dowseOf(meta, day), key = seaFindId(id, day);
  if (d.got!.includes(key)) return null;
  const got = giveDowseLoot(meta, d, key, seaLoot(id, day));
  noteStat(meta, 'seafind');
  return got;
}
