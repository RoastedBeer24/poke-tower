// 기라티나 하강 (a crash game): the multiplier climbs from x1.00 until Giratina is pulled into the Distortion World.
// Cash out before that for stake x the multiplier. The crash point is drawn when the round starts: P(point >= x) =
// (1 - CRASH_EDGE) / x, so whatever x a player aims for, the house keeps 3%.
export const CRASH_EDGE = 0.03;
export const CRASH_MAX = 1000;
export const CRASH_BETS = [10, 50, 100, 500, 1000] as const;
/** The crash point, in hundredths (x1.00 = 100). About 3% of rounds crash at once. */
export function crashPoint(r: () => number = Math.random): number {
  const u = r();
  const x = Math.floor((100 * (1 - CRASH_EDGE)) / (1 - u)) / 100;
  return Math.min(CRASH_MAX, Math.max(1, x));
}
const RATE = 0.00011;
/** The multiplier `ms` after the start (x2 at ~6.3 s, x10 at ~21 s). */
export const multAt = (ms: number) => Math.floor(Math.exp(RATE * Math.max(0, ms)) * 100) / 100;
/** When the multiplier reaches x. */
export const timeOf = (x: number) => Math.log(Math.max(1, x)) / RATE;
/** What a cash-out at x pays (cut to whole TP). */
export const crashPay = (stake: number, x: number) => Math.floor(stake * x);
