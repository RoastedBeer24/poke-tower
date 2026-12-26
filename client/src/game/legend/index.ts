// The 전설급 Pokemon that are met in a boss fight (engine.ts); every other one is caught as before. A new one = its own file in bosses/ and one entry here.
import type { BossDef } from './engine';
import { groudon } from './bosses/groudon';
import { kyogre } from './bosses/kyogre';
import { mewtwo } from './bosses/mewtwo';
export const BOSSES: Record<string, BossDef> = { groudon, kyogre, mewtwo };
