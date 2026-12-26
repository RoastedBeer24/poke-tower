// 배회 전설 (owner's pick 1, 2026-12): Raikou / Entei / Suicune (Gold / Silver / Crystal, HGSS) and Galarian Articuno /
// Zapdos / Moltres (Sword / Shield's Crown Tundra) roam the outdoor maps. Each player has their own (seeded by meta.wildSalt):
// every ROAM_SEG minutes a roamer is somewhere else, at some stops (ROAM_APPEAR) shows itself there for ROAM_SHOW minutes, then moves on. Found, it gives
// as many throws as you like while it is there (catch.ts staysPut: legends never run off; it moves on only when its stop
// ends), and every throw ever made at it tires it a little
// (ROAM_TIRE per throw, at most ROAM_TIRE_MAX), so the catch builds up over encounters. Where it was last seen is kept for the
// phone's map app. Caught = it stops roaming. Pure rules; ui/screens/useTownLife.ts puts the spot on the map.
import { shinyCharm } from './charm';
import type { Meta } from './types';
import { Rng } from './rng';
import { WILD_PLACE_NAME, type WildPlace } from './townLife';

export const ROAMERS = ['raikou', 'entei', 'suicune', 'articunogalar', 'zapdosgalar', 'moltresgalar'] as const;
export type Roamer = typeof ROAMERS[number];
/** Where each roams (outdoor maps only; the beasts across the land, the Galarian birds in wilder places). */
export const ROAM_PLACES: Record<Roamer, WildPlace[]> = {
  raikou: ['mauville', 'asdal/forest', 'asdal/desert', 'asdal/swamp', 'asdal/beach', 'asdal/snowfield'],
  entei: ['mauville', 'asdal/forest', 'asdal/desert', 'asdal/volcano', 'asdal/snowfield', 'asdal/swamp'],
  suicune: ['asdal/beach', 'asdal/forest', 'asdal/swamp', 'asdal/snowfield', 'asdal/island', 'mauville'],
  articunogalar: ['asdal/snowfield', 'asdal/skypillar', 'asdal/moonwood', 'asdal/forest', 'asdal/swamp'],
  zapdosgalar: ['asdal/desert', 'asdal/forest', 'asdal/volcano', 'asdal/beach', 'asdal/skypillar'],
  moltresgalar: ['asdal/moonwood', 'asdal/volcano', 'asdal/skypillar', 'asdal/swamp', 'asdal/ruins'],
};
export const ROAM_SEG = 15 * 60_000, ROAM_SHOW = 6 * 60_000;
/** It shows itself at only this share of its stops (2026-12 check: at every stop the three beasts were on the plaza about
 *  twice an hour; now one turns up on a given map every ~2-5 hours of standing there). */
export const ROAM_APPEAR = 0.3;
export const ROAM_THROWS = 2;
export const ROAM_TIRE = 0.25, ROAM_TIRE_MAX = 2.5;
/** Catching starts once you have caught this many wild Pokemon (they only show to someone who knows the wilds). */
export const ROAM_FROM = 5;
const ROAM_SHINY = 200;
const hash = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };

export interface RoamEntry { n?: number; c?: number; seen?: { p: WildPlace; at: number } }
export const roamOf = (meta: Meta, r: Roamer): RoamEntry => meta.roam?.[r] ?? {};
export const isRoamId = (id: string) => id.startsWith('roam:');
export const roamerOfId = (id: string) => id.split(':')[1] as Roamer;
export const roamOpen = (meta: Meta) => (meta.stats?.catch ?? 0) >= ROAM_FROM;

export interface RoamSpot { id: string; sp: Roamer; place: WildPlace; tile: number; shiny: boolean; w: number; until: number }
/** Where roamer `r` is at `now` for this player (null = moving between places). `tiles` = how many open tiles the map has. */
export function roamAt(r: Roamer, now: number, salt = 0): { place: WildPlace; seg: number; showing: boolean; start: number } {
  const seg = Math.floor(now / ROAM_SEG), start = seg * ROAM_SEG;
  const rng = new Rng(hash(`roam:${salt}:${r}:${seg}`));
  const places = ROAM_PLACES[r];
  const place = places[rng.int(0, places.length - 1)]!;
  const off = rng.int(0, Math.floor((ROAM_SEG - ROAM_SHOW) / 60_000)) * 60_000;   // it turns up a while into the stop
  const appears = rng.next() < ROAM_APPEAR;
  return { place, seg, showing: appears && now >= start + off && now < start + off + ROAM_SHOW, start: start + off };
}
/** The roamers showing on `place` now (not caught), each at a seeded tile index. */
export function roamersOn(meta: Meta, place: string, now: number, nTiles: number): RoamSpot[] {
  if (!roamOpen(meta) || !nTiles) return [];
  const salt = meta.wildSalt ?? 0, out: RoamSpot[] = [];
  for (const r of ROAMERS) {
    if (roamOf(meta, r).c) continue;
    const a = roamAt(r, now, salt);
    if (a.place !== place || !a.showing) continue;
    const rng = new Rng(hash(`roamtile:${salt}:${r}:${a.seg}`));
    out.push({ id: `roam:${r}:${a.seg}`, sp: r, place: a.place, tile: rng.int(0, nTiles - 1), shiny: rng.next() < shinyCharm(meta) / ROAM_SHINY, w: Math.floor(a.start / 60_000), until: a.start + ROAM_SHOW });
  }
  return out;
}
/** Seen it (talked to it): kept for the map app. */
export function seeRoamer(meta: Meta, r: Roamer, p: WildPlace, at = Date.now()) {
  const e = ((meta.roam ??= {})[r] ??= {});
  e.seen = { p, at };
}
/** A throw at it (any result): it tires. */
export function roamThrow(meta: Meta, r: Roamer) { const e = ((meta.roam ??= {})[r] ??= {}); e.n = (e.n ?? 0) + 1; }
export function roamCaught(meta: Meta, r: Roamer) { const e = ((meta.roam ??= {})[r] ??= {}); e.c = 1; }
/** How much easier it is to catch, from every throw made at it before. */
export const roamTire = (meta: Meta, r: Roamer) => 1 + Math.min(ROAM_TIRE_MAX - 1, ROAM_TIRE * (roamOf(meta, r).n ?? 0));
/** The map app's line for one roamer. */
export function roamLine(meta: Meta, r: Roamer, now = Date.now()): string {
  const e = roamOf(meta, r);
  if (e.c) return '잡았다!';
  if (!e.seen) return '아직 본 적이 없다.';
  const min = Math.max(0, Math.round((now - e.seen.at) / 60_000));
  const ago = min < 1 ? '방금' : min < 60 ? `${min}분 전` : min < 1440 ? `${Math.floor(min / 60)}시간 전` : `${Math.floor(min / 1440)}일 전`;
  return `${ago} ${WILD_PLACE_NAME[e.seen.p]}에서 봤다 · 지친 정도 x${roamTire(meta, r).toFixed(2)}`;
}
