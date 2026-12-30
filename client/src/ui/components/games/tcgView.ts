import type { View } from './table3d';
import { norm } from './table3d';
/** The camera of the card game's table (also what the flat words over it are placed by). */
export function tcgView(asp: number): View { const w = 1.62, h = 0.8, fov = 0.62, T = Math.tan(fov / 2), d = Math.max(w / (T * asp) + 0.32, h * 0.93 / T + 0.3), e = norm([0, -0.56, 1]); return { eye: [e[0] * d, e[1] * d - 0.02, e[2] * d], look: [0, -0.02, 0], fov }; }
