// 동행 포켓몬 줍기 (owner's pick 6, HGSS's walking Pokemon that hand you things): the follower now and then brings back
// something, chosen by its ability (Pickup = items, Ball Fetch = balls, Honey Gather = honey, Harvest / Cheek Pouch /
// Gluttony = berries, Magnet Pull = metal ore; Compound Eyes / Super Luck / Serene Grace = rarer finds, sooner). Others now
// and then bring a little something. A find is ready once FIND_MIN minutes have passed since the last one (real time, kept
// in `meta.petFind.at`); talking to the follower hands it over (TownLobby petBase.talk). The roll is seeded by the time it
// became ready, so a reload never re-rolls it.
import type { Meta } from './types';
import { Rng } from './rng';
import { HELD, itemName } from './items';
import { addTp } from './tp';
import { homeOf, giveItem, GOOD_NAME, BERRY_KINDS, type GoodId } from './home';
import { forgeOf, ORES, type Ore } from './forge';
import { addBalls, CATCH_BALLS, type BallId } from './catch';
import { noteStat } from './stats';

const hash = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };

export type FindKind = 'pickup' | 'balls' | 'honey' | 'berry' | 'ore' | 'any';
const ABILITY_FIND: Record<string, FindKind> = {
  pickup: 'pickup', ballfetch: 'balls', honeygather: 'honey', harvest: 'berry', cheekpouch: 'berry', gluttony: 'berry', magnetpull: 'ore',
};
const LUCKY = new Set(['compoundeyes', 'superluck', 'serenegrace']);
/** Minutes between finds: an ability that fits finds things often, anyone else now and then. */
export const FIND_MIN: Record<FindKind, number> = { pickup: 15, balls: 15, honey: 20, berry: 20, ore: 20, any: 60 };
export const findKindOf = (ability: string): FindKind => ABILITY_FIND[ability] ?? 'any';
export const findMinutes = (ability: string) => Math.round(FIND_MIN[findKindOf(ability)] * (LUCKY.has(ability) ? 0.7 : 1));

export interface FindSave { at?: number }
export type Find = { kind: 'tp'; n: number } | { kind: 'good'; key: GoodId; n: number } | { kind: 'held'; key: string } | { kind: 'ball'; key: BallId; n: number } | { kind: 'ore'; key: Ore; n: number };

/** When the next find is ready (ms). A follower that never found anything is ready at once. */
export const findReadyAt = (meta: Meta, ability: string) => (meta.petFind?.at ?? 0) + findMinutes(ability) * 60_000;
export const findReady = (meta: Meta, ability: string, now = Date.now()) => now >= findReadyAt(meta, ability);

const PLAIN_BERRIES = BERRY_KINDS.filter(k => !['pomeg', 'kelpsy', 'qualot', 'hondew', 'grepa', 'tamato'].includes(k));
export function rollFind(ability: string, seed: number): Find {
  const kind = findKindOf(ability), lucky = LUCKY.has(ability);
  const rng = new Rng(hash(`petfind:${ability}:${seed}`)), r = rng.next() * (lucky ? 0.75 : 1); // lucky = the rarer end more often
  switch (kind) {
    case 'pickup':
      if (r < 0.12) return { kind: 'held', key: rng.pick(HELD) };
      if (r < 0.3) return { kind: 'good', key: rng.pick(['pearl', 'pearl', 'bigpearl', 'nugget'] as GoodId[]), n: 1 };
      if (r < 0.65) return { kind: 'tp', n: rng.int(3, 8) * 100 };
      return { kind: 'ball', key: 'poke', n: rng.int(1, 2) };
    case 'balls':
      return r < 0.08 ? { kind: 'ball', key: 'ultra', n: 1 } : r < 0.35 ? { kind: 'ball', key: 'great', n: 1 } : { kind: 'ball', key: 'poke', n: rng.int(1, 3) };
    case 'honey':
      return { kind: 'good', key: 'honey', n: r < 0.3 ? 2 : 1 };
    case 'berry':
      return { kind: 'good', key: `${rng.pick(PLAIN_BERRIES)}berry` as GoodId, n: r < 0.3 ? 2 : 1 };
    case 'ore':
      return r < 0.1 ? { kind: 'ore', key: 'silver', n: 1 } : { kind: 'ore', key: rng.pick(['iron', 'copper', 'iron'] as Ore[]), n: rng.int(2, 4) };
    default:
      if (r < 0.05) return { kind: 'held', key: rng.pick(HELD) };
      if (r < 0.4) return { kind: 'good', key: `${rng.pick(PLAIN_BERRIES)}berry` as GoodId, n: 1 };
      return { kind: 'tp', n: rng.int(1, 3) * 50 };
  }
}

export function findText(f: Find): string {
  switch (f.kind) {
    case 'tp': return `${f.n.toLocaleString()} TP`;
    case 'good': return `${GOOD_NAME[f.key] ?? f.key} ${f.n}개`;
    case 'held': return itemName(f.key);
    case 'ball': return `${CATCH_BALLS[f.key].name} ${f.n}개`;
    case 'ore': return `${ORES[f.key].name} ${f.n}개`;
  }
}

/** Hands over the ready find (null = nothing yet). The next one starts counting now. */
export function takeFind(meta: Meta, ability: string, now = Date.now()): Find | null {
  const ready = findReadyAt(meta, ability);
  if (now < ready) return null;
  const f = rollFind(ability, Math.floor(ready / 60_000));
  switch (f.kind) {
    case 'tp': addTp(meta, f.n, 'dowse'); break;
    case 'good': giveItem(homeOf(meta), `good:${f.key}` as never, f.n); break;
    case 'held': { const b = (meta.itemBag ??= {}); b[f.key] = (b[f.key] ?? 0) + 1; break; }
    case 'ball': addBalls(meta, f.key, f.n); break;
    case 'ore': { const o = forgeOf(meta).ore; o[f.key] = (o[f.key] ?? 0) + f.n; break; }
  }
  meta.petFind = { at: now };
  noteStat(meta, 'petfind');
  return f;
}
