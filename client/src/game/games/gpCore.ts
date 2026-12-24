// 게임 포인트 (GP) bookkeeping with no imports beyond the stats counter, so games/common.ts can use it without pulling in the
// prize counter's modules (home / catch import chains reach back to achievements -> games/common). The rest: games/gp.ts.
import type { Meta } from '../types';
import { noteStat } from '../stats';

export const GP_STAKE = 100, GP_PAY = 300;
/** Games that pay no GP (they are not Game Corner games). */
const NO_GP = new Set(['fishing', 'cafe']);
export const gpOf = (meta: Meta) => meta.gp ?? 0;
export function addGp(meta: Meta, n: number) {
  n = Math.floor(n);
  if (!n) return;
  meta.gp = Math.max(0, (meta.gp ?? 0) + n);
  if (n > 0) noteStat(meta, 'gp', n);
}
/** GP for one finished round of game `id`: `stake` put in, `paid` paid out. */
export function roundGp(id: string, stake: number, paid: number): number {
  if (NO_GP.has(id)) return 0;
  if (stake > 0) return Math.max(1, Math.floor(stake / GP_STAKE));
  return Math.max(1, Math.floor(paid / GP_PAY));
}
