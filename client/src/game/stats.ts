// Lifetime counters for content that keeps no record of its own (업적 progress): `meta.stats[key]`, merged across
// devices by adding both sides' increases (saveSync `stats: { '*': 'count' }`). Prefer an existing record where there is one
// (fishDex, works.dig.count, works.mine.veins, facilities, pvp...): these only fill the gaps.
import type { Meta } from './types';

/** Keys in use (free-form strings are allowed too, e.g. `play:<game>`, `clear:<game>`):
 *  climbRuns      climbs ended (solo / co-op)
 *  forge          pieces made at the smithy; forgeTop = of them 명품; orders = orders delivered and repairs done
 *  scout          Pokemon signed from the scout; scoutShiny = shiny ones
 *  quiz           quiz questions answered right
 *  play:<game>    Game Corner / machine rounds started (game/games/common.ts startPlay)
 *  clear:<game>   rounds won (picross solved, shuffle cleared, volley won, voltorb board cleared)
 *  bigwin         rounds paying 5,000 TP or more */
export function noteStat(meta: Meta, key: string, n = 1) {
  if (!n) return;
  const s = (meta.stats ??= {});
  s[key] = (s[key] ?? 0) + n;
}
export const statOf = (meta: Meta, key: string) => meta.stats?.[key] ?? 0;
/** The sum of every counter whose key starts with `prefix` (e.g. 'play:' = all Game Corner rounds). */
export const statSum = (meta: Meta, prefix: string) => Object.entries(meta.stats ?? {}).reduce((a, [k, v]) => (k.startsWith(prefix) ? a + v : a), 0);
