// The 전설급 Pokemon that are met in a boss fight (engine.ts); every other one is caught as before. A new one = its entry in a file of bosses/ and in list.ts.
import type { BossDef } from './engine';
import { groudon } from './bosses/groudon';
import { kyogre } from './bosses/kyogre';
import { mewtwo } from './bosses/mewtwo';
import { gen13 } from './bosses/gen13';
import { gen45 } from './bosses/gen45';
import { gen67 } from './bosses/gen67';
import { beasts } from './bosses/beasts';
import { gen89 } from './bosses/gen89';
import { rare } from './bosses/rare';
import { paradox } from './bosses/paradox';
export const BOSSES: Record<string, BossDef> = { groudon, kyogre, mewtwo, ...Object.fromEntries([...gen13, ...gen45, ...gen67, ...beasts, ...gen89, ...paradox, ...rare].map(b => [b.sp, b])) };
