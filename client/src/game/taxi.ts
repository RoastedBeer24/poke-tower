// 아머까오 택시 (owner's call, 2026-12): from the Smart Rotom's 지도 app, a Corviknight taxi flies you to any outdoor place
// (game/worldMap.ts WORLD) for a small TP fare: a base plus a little per road between the two places (BFS over the links).
// The rules of the places still hold: 달빛 숲 only at night (its path is shut by day), and the island costs at least the
// Lapras ferry's fare. You land on the place's own arrival spot (the map's spawn). 마이 하우스 (owner's call): the ride home is free from anywhere, and
// from home the fares are the plaza's (the plaza itself free), as with the farm's own driver.
import type { Meta } from './types';
import { HOME_NODE, isHomeMap, WORLD, nodeOf, placeOfMap } from './worldMap';
import { payTp, tpText } from './tp';
import { noteStat } from './stats';
import { isUnderwater } from './seaLife';

export const TAXI_BASE = 150, TAXI_STEP = 50;
/** The island is never cheaper than the Lapras ferry (TownLobby FERRY_TP). */
export const TAXI_ISLAND_MIN = 300;
/** Roads between two places (links of the world map); far apart / unknown = 4. */
export function hops(from: string, to: string): number {
  if (from === to) return 0;
  const seen = new Map([[from, 0]]), todo = [from];
  while (todo.length) {
    const k = todo.shift()!, d = seen.get(k)!;
    for (const l of nodeOf(k)?.links ?? []) if (!seen.has(l)) { if (l === to) return d + 1; seen.set(l, d + 1); todo.push(l); }
  }
  return 4;
}
/** The fare from the map you are on to a place. */
export function taxiFare(here: string, to: string): number {
  if (to === HOME_NODE.key || (isHomeMap(here) && to === 'mauville')) return 0;
  const from = isHomeMap(here) ? 'mauville' : placeOfMap(here)?.key;
  const f = TAXI_BASE + TAXI_STEP * Math.max(0, (from ? hops(from, to) : 4) - 1);
  return to === 'asdal/island' ? Math.max(TAXI_ISLAND_MIN, f) : f;
}
/** 「150 TP」 / 「무료」 */
export const fareText = (n: number) => (n ? tpText(n) : '무료');
/** Why the taxi can't fly there now (null = it can). */
export function taxiBlock(meta: Meta, here: string, to: string, night: boolean): string | null {
  if (to !== HOME_NODE.key && !WORLD.some(n => n.key === to)) return '택시가 갈 수 없는 곳이에요.';
  if (placeOfMap(here)?.key === to && here === to) return '이미 여기 있어요.';
  if (isUnderwater(to)) return '물속까지는 아머까오가 갈 수 없어요. 물빛 해변이나 외딴 섬의 짙은 물빛 바다에서 잠수해요.';
  if (isUnderwater(here)) return '물속에는 아머까오가 데리러 올 수 없어요. 먼저 물 위로 올라가요.';
  if (to === 'asdal/moonwood' && !night) return '달빛 숲은 밤에만 길이 열려요. 아머까오도 낮에는 내려앉을 곳을 못 찾아요.';
  const fare = taxiFare(here, to);
  if ((meta.tp ?? 0) < fare) return `TP가 모자라요. (${tpText(fare)})`;
  return null;
}
/** Pay the fare (false = refused). */
export function rideTaxi(meta: Meta, here: string, to: string, night: boolean): boolean {
  if (taxiBlock(meta, here, to, night)) return false;
  const fare = taxiFare(here, to);
  if (fare && !payTp(meta, fare, 'taxi')) return false;
  noteStat(meta, 'taxi');
  return true;
}
