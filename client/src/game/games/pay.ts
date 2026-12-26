// How the puzzle machines pay (owner's call, 2026-12: strictly by time or by score, no flat stretches, no jumps).
// Timed boards: PUZZLE_RATE TP for every minute of the board's usual time (`par`, seconds) when done right on it, and every
// second faster / slower is worth the same on every board (56 TP a minute): x1.4 at the very most, never under half.
export const PUZZLE_RATE = 140;
export const FASTEST = 1.4, SLOWEST = 0.5;
export const parPay = (par: number) => Math.round((PUZZLE_RATE * par) / 60);
export function timePay(par: number, secs: number, bonus = 1): number {
  const f = Math.max(SLOWEST, FASTEST - (FASTEST - 1) * (Math.max(0, secs) / par));
  return Math.round(((PUZZLE_RATE * par) / 60) * f * bonus);
}
/** 「3분 20초」 */
export const minText = (s: number) => `${Math.floor(s / 60)}분${s % 60 ? ` ${Math.round(s % 60)}초` : ''}`;
/** What a menu says about it. */
export const timePayText = (par: number, bonus = 1) => `기준 ${minText(par)}에 ${Math.round(parPay(par) * bonus).toLocaleString()} TP · 1분 빠르거나 늦을 때마다 ±${Math.round(PUZZLE_RATE * (FASTEST - 1) * bonus)} TP (적어도 절반)`;
/** TP on straight lines between [score, TP] points (scores rising). */
export function scorePay(points: readonly (readonly [number, number])[], x: number): number {
  if (x <= points[0]![0]) return points[0]![1];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i]!, [x0, y0] = points[i - 1]!;
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return points[points.length - 1]![1];
}
