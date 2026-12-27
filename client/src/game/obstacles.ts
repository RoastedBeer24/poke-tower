// 필드 장애물 (owner's pick 2, 2026-12; no field moves, owner's call: each one is a small minigame): every day a few
// cracked rocks, boulders and thick bushes stand on the outdoor maps (the same on every device), each blocking its tile.
// Clearing one (ui/components/ObstacleGame.tsx: rock = timing strikes, boulder = a push gauge, bush = an arrow sequence)
// pays a find like dowsing and now and then a rare Pokemon was hiding behind it (a visitor right there, catchable like any).
// Cleared ones are kept with the day's dowsing finds (meta.dowse.got, ids `<day>:obs:<map>:<i>`, plus `…:w` when a
// Pokemon came out).
import type { Meta } from './types';
import { Rng } from './rng';
import { today } from './tp';
import { dowseOf, giveDowseLoot, wildPool, wildTier, slotOf, wildWx, WILD_PLACES, type DowseLoot, type WildPlace } from './townLife';
import { noteStat } from './stats';
import { hasTool } from './bazaar';
import { veinSkills, pickTier } from './mine';
import { gainXp } from './skills';

export type ObstacleKind = 'rock' | 'boulder' | 'bush';
// Pictures drawn in the maps' own look, one set a kind of country (tools/pixtown/chars.mjs): a bush on the snow is a snowed-in one, a rock in the desert is sandstone.
const OBSTACLE_LOOK: Record<string, 'plain' | 'sand' | 'ash' | 'snow' | 'moss'> = { 'asdal/beach': 'sand', 'asdal/island': 'sand', 'asdal/desert': 'sand', 'asdal/ruins': 'sand', 'asdal/volcano': 'ash', 'asdal/snowfield': 'snow', 'asdal/swamp': 'moss', 'asdal/moonwood': 'moss' };
export const obstacleGfx = (kind: ObstacleKind, map: string, winter = false): string => `obs_${kind}_${winter && map === 'asdal/flowerhill' ? 'snow' : OBSTACLE_LOOK[map] ?? 'plain'}`;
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
  'asdal/skypillar': ['rock'], 'asdal/flowerhill': ['bush'], 'asdal/underground': ['rock', 'boulder'],
  'asdal/crater_top': ['bush', 'boulder'], 'asdal/crater_mid': ['rock', 'boulder'], 'asdal/crater_low': ['rock'],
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
  const pool = wildPool(place, slotOf(d.getHours()), wildWx(place, at), d.getMonth() + 1).filter(w => wildTier(w) === 'rare');   // never a 600족 or legend
  return pool.length ? rng.pick(pool).sp : null;
}
// 채광 연동 (owner's call, 2026-12): rocks need the pickaxe and read the same pickaxe tier, engraving and 채광 skills as a
// vein (mine.ts veinSkills): 정확한 타격 / 강철 곡괭이 = a wider crack, 침착함 = a slower needle, 단단함 / 강인 각인 / 명장 곡괭이 =
// more misses allowed, 금 곡괭이 = one hit fewer, 채굴량 = more ore, 금맥 / 행운 각인 = a chance at the rare ores; breaking
// one is 채광 experience too. A boulder is pushed harder with a better pickaxe (leverage) and 채광 level.
export interface RockTune { band: number; speed: number; hits: number; misses: number; extra: number; gold: number; push: number }
export function rockTune(meta: Meta): RockTune {
  const v = veinSkills(meta), tier = pickTier(meta);
  return {
    band: 1 + 0.18 * (v.aim ?? 0), speed: 1 - 0.1 * (v.calm ?? 0),
    hits: tier >= 2 ? ROCK_HITS - 1 : ROCK_HITS, misses: ROCK_MISSES + (v.tough ?? 0),
    extra: v.haul ?? 0, gold: 0.12 * (v.gold ?? 0), push: 1 + 0.08 * tier + 0.03 * (v.aim ?? 0),
  };
}
/** Why it can't be tried now (null = it can). */
export function obstacleBlock(meta: Meta, kind: ObstacleKind): string | null {
  if (kind === 'rock' && !hasTool(meta, 'pickaxe')) return '곡괭이가 있어야 깰 수 있을 것 같다. (도구 노점)';
  return null;
}
export const OBSTACLE_MINE_XP: Partial<Record<ObstacleKind, number>> = { rock: 12, boulder: 6 };
/** Clear it (once): the find, explorer experience, and whether a Pokemon came out. */
export function clearObstacle(meta: Meta, o: Obstacle, place: string, day = today(), at = Date.now()): { loot: DowseLoot; mon: string | null; lvUp?: number; mineUp?: number } | null {
  if (!o.id.startsWith(`${day}:`)) return null;
  const d = dowseOf(meta, day);
  if (d.got!.includes(o.id)) return null;
  let loot = obstacleLoot(o.id, o.kind);
  if (o.kind === 'rock' && loot.kind === 'ore') {
    // the pickaxe and the 채광 skills: more ore, and now and then the rare ores in place of the common ones
    const k = rockTune(meta), rng = new Rng(hash(`obsgold:${o.id}`));
    if (['iron', 'copper', 'coal'].includes(loot.key) && rng.next() < k.gold) loot = { kind: 'ore', key: rng.pick(['silver', 'gold']), n: Math.max(1, Math.ceil(loot.n / 3)) };
    loot = { ...loot, n: loot.n + k.extra * (['iron', 'copper', 'coal'].includes(loot.key) ? 2 : 1) };
  }
  const r = giveDowseLoot(meta, d, o.id, loot);
  const mineUp = OBSTACLE_MINE_XP[o.kind] ? gainXp(meta, 'miner', OBSTACLE_MINE_XP[o.kind]!) : 0;
  const mon = hiddenMon(o.id, place as WildPlace, at);
  if (mon) d.got = [...d.got!, `${o.id}:w:${mon}`];   // the kind that came out is kept: it stays the same Pokemon all day
  noteStat(meta, `obstacle:${o.kind}`);
  return { loot, mon, ...(r.lvUp ? { lvUp: r.lvUp } : {}), ...(mineUp ? { mineUp } : {}) };
}
/** The Pokemon that came out from behind a cleared obstacle (still there until caught / gone). */
export function hiddenOut(meta: Meta, o: Obstacle, place: string, at = Date.now()): string | null {
  const got = meta.dowse?.got ?? [];
  const kept = got.find(g => g.startsWith(`${o.id}:w:`));
  if (kept) return kept.slice(o.id.length + 3);
  return got.includes(`${o.id}:w`) ? hiddenMon(o.id, place as WildPlace, at) : null;   // an older save's mark
}

// ---- the minigames' rules (pure, tested) ----
/** Rock: a needle sweeps 0-1; the crack's band moves after each hit. 3 good hits break it, 3 misses and it is too hard today. */
export const ROCK_HITS = 3, ROCK_MISSES = 3;
export function rockBand(id: string, hit: number, mult = 1): [number, number] {
  const rng = new Rng(hash(`rockband:${id}:${hit}`)), w = Math.min(0.32, (0.16 - hit * 0.03) * mult), c = 0.2 + rng.next() * 0.6;
  return [c - w / 2, c + w / 2];
}
export const needleAt = (t: number, speed: number) => { const p = (t * speed) % 2; return p < 1 ? p : 2 - p; };
/** Boulder: each push adds, the boulder slides back meanwhile; full within the time = moved. */
export const PUSH_ADD = 0.075, PUSH_BACK = 0.22, PUSH_SECS = 8;
export const pushStep = (v: number, dt: number, pushes: number, mult = 1) => Math.max(0, Math.min(1, v - PUSH_BACK * dt * (0.4 + v) + pushes * PUSH_ADD * mult));
/** Bush: a seeded arrow sequence; each wrong arrow costs a second. */
export const BUSH_LEN = 7, BUSH_SECS = 9;
export function bushSeq(id: string): number[] { const rng = new Rng(hash(`bush:${id}`)); return Array.from({ length: BUSH_LEN }, () => rng.int(0, 3)); }
