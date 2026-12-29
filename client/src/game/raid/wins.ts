// How many raids were won (its own file: the achievements read it, and reward.ts would pull the box in before it is ready).
import type { Meta } from '../types';
export const raidWins = (meta: Meta) => (['3', '4', '5', '6', '7'] as const).reduce((s, k) => s + (meta.raid?.by?.[k] ?? 0), 0);
