import type { View } from './table3d';
import { norm } from './table3d';
import type { Table } from './tcgWays';
/** The camera of the card game's table (also what the flat words over it are placed by). */
export function tcgView(asp: number, tall = false): View { const w = tall ? 0.93 : 1.84, h = tall ? 1.4 : 1.02, fov = tall ? 0.5 : 0.62, T = Math.tan(fov / 2), d = Math.max(w / (T * asp) + (tall ? 0.12 : 0.32), h * 0.95 / T + (tall ? 0.22 : 0.3)), e = norm([0, tall ? -0.2 : -0.46, 1]); return { eye: [e[0] * d, e[1] * d - 0.03, e[2] * d], look: [0, tall ? -0.055 : -0.03, 0], fov }; }
/** The flat table: how high (of its height) one table unit is. */
export const flatUnit = (asp: number, T: Table) => Math.min(0.5 / T.half[1], asp / (2 * T.half[0]));
