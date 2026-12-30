import type { View } from './table3d';
import { norm } from './table3d';
/** The camera of the card game's table (also what the flat words over it are placed by). */
export function tcgView(asp: number): View { const w = 1.84, h = 1.02, fov = 0.62, T = Math.tan(fov / 2), d = Math.max(w / (T * asp) + 0.32, h * 0.95 / T + 0.3), e = norm([0, -0.46, 1]); return { eye: [e[0] * d, e[1] * d - 0.03, e[2] * d], look: [0, -0.03, 0], fov }; }
/** The flat table: how high (of its height) one table unit is. */
export const flatUnit = (asp: number) => Math.min(0.462, asp / 3.72);
