// TP (타워 포인트): the one currency since the tower overhaul (TP and the story's 원 are gone). Earned in the climb, the
// battle facilities and the tower's side jobs (smithy, digging, slots, quiz, stocks); spent on training, scouting,
// held items and the box. Amounts are about ten times the old TP ones.
import type { Meta } from './types';

export const tpOf = (meta: Meta) => meta.tp ?? 0;
/** Add (or with a negative n, take) TP; never below 0. */
export function addTp(meta: Meta, n: number) { meta.tp = Math.max(0, (meta.tp ?? 0) + Math.round(n)); }
/** Pay `n` TP if there is enough. */
export function payTp(meta: Meta, n: number): boolean {
  if ((meta.tp ?? 0) < n) return false;
  meta.tp = (meta.tp ?? 0) - n;
  return true;
}
/** "1,234 TP" */
export const tpText = (n: number) => `${Math.round(n).toLocaleString()} TP`;
/** Day number in local time (daily limits of the side jobs). */
export const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
