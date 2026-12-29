import { CROPS } from '../../game/home';
import type { Cell } from '../../game/farm/types';

/** What a crop cell shows. */
export const cropGfx = (c: Cell): string => {
  if (!c.c || c.s < 2) return 'none'; const d = CROPS[c.c], st = c.st ?? 0; if (c.s === 4) return d.berry ? `berry_${d.tree}` : `crop_${c.c}`;
  if (d.berry) return st === 0 ? 'berry_sprout' : st === 1 ? `berry_${d.tree}_bare` : `berry_${d.tree}_bloom`; return st === 0 ? `crop_${c.c}_young` : `crop_${c.c}_grown`;
};
