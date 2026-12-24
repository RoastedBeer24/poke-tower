// 필드 장애물 (owner's pick 2, 2026-12; no field moves, owner's call: each one is a small minigame): every day a few
// cracked rocks, boulders and thick bushes stand on the outdoor maps (the same on every device), each blocking its tile.
// Clearing one (ui/components/ObstacleGame.tsx: rock = timing strikes, boulder = a push gauge, bush = an arrow sequence)
// pays a find like dowsing and now and then a rare Pokemon was hiding behind it (a visitor right there, catchable like any).
// Cleared ones are kept with the day's dowsing finds (meta.dowse.got, ids `<day>:obs:<map>:<i>`, plus `…:w` when a
// Pokemon came out).
import type { Meta } from './types';
import { Rng } from './rng';
import { today } from './tp';
import { dowseOf, giveDowseLoot, wildPool, slotOf, wildWx, WILD_PLACES, type DowseLoot, type WildPlace } from './townLife';
import { noteStat } from './stats';

export type ObstacleKind = 'rock' | 'boulder' | 'bush';
export const OBSTACLE_GFX: Record<ObstacleKind, string> = { rock: 'smash_rock', boulder: 'pushable_boulder', bush: 'decor_g_bush_round' };
export const OBSTACLE_NAME: Record<ObstacleKind, string> = { rock: '금이 간 바위', boulder: '커다란 바위', bush: '빽빽한 덤불' };
export const OBSTACLE_LINE: Record<ObstacleKind, string> = {
  rock: '금이 간 바위가 길을 막고 있다. 금을 따라 정확히 내리치면 깨질 것 같다.',
  boulder: '커다란 바위가 길을 막고 있다. 힘껏 밀면 움직일 것 같다.',
  bush: '가시가 엉킨 덤불이 빽빽하다. 줄기를 순서대로 헤치면 지나갈 수 있을 것 같다.',
};
/** Which obstacles each outdoor map has. */
export const OBSTACLE_MAPS: Partial<Record<WildPlace, ObstacleKind[]>> = {
  'asdal/beach': ['rock', 'bush'], 'asdal/forest': ['bush', 'boulder'], 'asdal/desert': ['rock', 'boulder'],
  'asdal/volcano': ['rock', 'boulder'], 'asdal/swamp': ['bush', 'boulder'], 'asdal/ruins': ['rock', 'boulder'],
  'asdal/snowfield': ['rock', 'boulder'], 'asdal/island': ['bush', 'rock'], 'asdal/moonwood': ['bush', 'boulder'],
  'asdal/skypillar': ['rock'], 'asdal/underground': ['rock', 'boulder'],
};
export const OBSTACLES_PER_MAP = 2;
/** The chance a Pokemon was hiding behind it. */
export const HIDE_RATE = 0.3;
const hash = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };

export interface Obstacle { id: string; kind: ObstacleKind; x: number; y: number }
/** The day's obstacles on a map, from its candidate tiles (unpadded, walkable, off fixed spots). */
export function obstaclesOn(map: string, tiles: [number, number][], day = today()): Obstacle[] {
  const kinds = OBSTACLE_MAPS[map as WildPlace];
  if (!kinds || !tiles.length) return [];
  const rng = new Rng(hash(`obs:${day}:${map}`));
  const order = rng.shuffle(tiles.map((_, i) => i));
  const out: Obstacle[] = [];
  for (const i of order) {
    const [x, y] = tiles[i]!;
    if (out.some(o => Math.abs(o.x - x) + Math.abs(o.y - y) < 10)) continue;
    out.push({ id: `${day}:obs:${map}:${out.length}`, kind: rng.pick(kinds), x, y });
    if (out.length >= OBSTACLES_PER_MAP) break;
  }
  return out;
}
export const obstacleCleared = (meta: Meta, id: string) => (meta.dowse?.got ?? []).includes(id);
/** What it hid: a find, and maybe a rare Pokemon (seeded by the id, so a reload can't re-roll). */
export function obstacleLoot(id: string, kind: ObstacleKind): DowseLoot {
  const rng = new Rng(hash(`obsloot:${id}`)), r = rng.next();
  if (kind === 'rock') return r < 0.5 ? { kind: 'ore', key: rng.pick(['iron', 'copper', 'coal']), n: rng.int(5, 10) } : r < 0.8 ? { kind: 'ore', key: rng.pick(['silver', 'gold', 'magma', 'moon']), n: rng.int(1, 3) } : { kind: 'item', key: 'good:nugget', n: 1 };
  if (kind === 'boulder') return r < 0.45 ? { kind: 'tp', n: rng.int(8, 20) * 100 } : r < 0.8 ? { kind: 'item', key: rng.pick(['good:pearl', 'good:bigroot', 'good:nugget']), n: rng.int(1, 2) } : { kind: 'held', key: rng.pick(['hardstone', 'softsand', 'smoothrock', 'heatrock']) };
  return r < 0.5 ? { kind: 'item', key: rng.pick(['good:razzberry', 'good:nanabberry', 'good:pinapberry', 'good:honey']), n: rng.int(2, 4) } : r < 0.8 ? { kind: 'tp', n: rng.int(6, 15) * 100 } : { kind: 'held', key: rng.pick(['miracleseed', 'silverpowder', 'bigroot']) };
}
/** The Pokemon behind it (null = none): a rare kind of that place at that hour. */
export function hiddenMon(id: string, place: WildPlace, at = Date.now()): string | null {
  const rng = new Rng(hash(`obsmon:${id}`));
  if (rng.next() >= HIDE_RATE || !WILD_PLACES.includes(place)) return null;
  const d = new Date(at);
  const pool = wildPool(place, slotOf(d.getHours()), wildWx(place, at), d.getMonth() + 1).filter(w => w.rare && !w.legend);
  return pool.length ? rng.pick(pool).sp : null;
}
/** Clear it (once): the find, explorer experience, and whether a Pokemon came out. */
export function clearObstacle(meta: Meta, o: Obstacle, place: string, day = today(), at = Date.now()): { loot: DowseLoot; mon: string | null; lvUp?: number } | null {
  if (!o.id.startsWith(`${day}:`)) return null;
  const d = dowseOf(meta, day);
  if (d.got!.includes(o.id)) return null;
  const loot = obstacleLoot(o.id, o.kind);
  const r = giveDowseLoot(meta, d, o.id, loot);
  const mon = hiddenMon(o.id, place as WildPlace, at);
  if (mon) d.got = [...d.got!, `${o.id}:w`];
  noteStat(meta, `obstacle:${o.kind}`);
  return { loot, mon, ...(r.lvUp ? { lvUp: r.lvUp } : {}) };
}
/** The Pokemon that came out from behind a cleared obstacle (still there until caught / gone). */
export function hiddenOut(meta: Meta, o: Obstacle, place: string, at = Date.now()): string | null {
  return (meta.dowse?.got ?? []).includes(`${o.id}:w`) ? hiddenMon(o.id, place as WildPlace, at) : null;
}

// ---- the minigames' rules (pure, tested) ----
/** Rock: a needle sweeps 0-1; the crack's band moves after each hit. 3 good hits break it, 3 misses and it is too hard today. */
export const ROCK_HITS = 3, ROCK_MISSES = 3;
export function rockBand(id: string, hit: number): [number, number] {
  const rng = new Rng(hash(`rockband:${id}:${hit}`)), w = 0.16 - hit * 0.03, c = 0.2 + rng.next() * 0.6;
  return [c - w / 2, c + w / 2];
}
export const needleAt = (t: number, speed: number) => { const p = (t * speed) % 2; return p < 1 ? p : 2 - p; };
/** Boulder: each push adds, the boulder slides back meanwhile; full within the time = moved. */
export const PUSH_ADD = 0.075, PUSH_BACK = 0.22, PUSH_SECS = 8;
export const pushStep = (v: number, dt: number, pushes: number) => Math.max(0, Math.min(1, v - PUSH_BACK * dt * (0.4 + v) + pushes * PUSH_ADD));
/** Bush: a seeded arrow sequence; each wrong arrow costs a second. */
export const BUSH_LEN = 7, BUSH_SECS = 9;
export function bushSeq(id: string): number[] { const rng = new Rng(hash(`bush:${id}`)); return Array.from({ length: BUSH_LEN }, () => rng.int(0, 3)); }
