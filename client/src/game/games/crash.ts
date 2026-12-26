// 기라티나 하강 (a crash game): the multiplier climbs from x1.00 until Giratina is pulled into the Distortion World.
// Cash out before that for stake x the multiplier; at CRASH_MAX it cashes out by itself. A crash gives part of the stake
// back (owner's call, 2026-12): half at x1.00, falling evenly to nothing at x1.50.
// The crash point is drawn when the round starts, so that whatever x a player aims for the house keeps the same edge:
//   x S(x) + (what the crashes below x give back) = 1 - CRASH_EDGE for every x, S(x) = P(point >= x)
// which gives S = S0 sqrt(0.5 / (2x - 1.5)) up to x1.5 and S(1.5) 1.5 / x above it, with S0 = 1 - 2 CRASH_EDGE.
export const CRASH_EDGE = 0.03;
export const CRASH_MAX = 20;
export const CRASH_BETS = [10, 50, 100, 500, 1000] as const;
/** The part of the stake a crash at x gives back. */
export const REFUND_END = 1.5;
export const refundRate = (x: number) => Math.max(0, Math.min(0.5, REFUND_END - x));
const S0 = 1 - 2 * CRASH_EDGE, S_END = S0 * Math.sqrt(0.5 / REFUND_END);
/** The chance that Giratina holds out until x. */
export const surviveTo = (x: number) => (x <= 1 ? 1 : x <= REFUND_END ? S0 * Math.sqrt(0.5 / (2 * x - 1.5)) : (S_END * REFUND_END) / x);
/** The crash point, in hundredths (x1.00 = 100). */
export function crashPoint(r: () => number = Math.random): number {
  const u = 1 - r(); // 0 < u <= 1: the point is the largest x with surviveTo(x) >= u
  if (u > S0) return 1;
  const x = u >= S_END ? ((0.5 * (S0 / u) ** 2 + 1.5) / 2) : (S_END * REFUND_END) / u;
  return Math.min(CRASH_MAX, Math.max(1, Math.floor(x * 100 + 1e-9) / 100));
}
const RATE = 0.00011;
/** The multiplier `ms` after the start (x2 at ~6.3 s, x10 at ~21 s). */
export const multAt = (ms: number) => Math.min(CRASH_MAX, Math.floor(Math.exp(RATE * Math.max(0, ms)) * 100) / 100);
/** When the multiplier reaches x. */
export const timeOf = (x: number) => Math.log(Math.max(1, x)) / RATE;
/** What a cash-out at x pays (cut to whole TP). */
export const crashPay = (stake: number, x: number) => Math.floor(stake * x + 1e-9);
/** What a crash at x gives back. */
export const crashBack = (stake: number, x: number) => Math.floor(stake * refundRate(x) + 1e-9);
