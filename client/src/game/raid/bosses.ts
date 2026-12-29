// 레이드: what each boss does. 전설급 = the boss fights' own (legend/bosses), the others their own ones (bosses/five*.ts) or put together from what they are and know (common.ts).
import { BOSSES } from '../legend';
import type { BossDef } from '../legend/engine';
import { RAID_KINDS } from './stars';
export { RAID_KINDS };
export const raidBoss = (sp: string): BossDef => BOSSES[sp] ?? BOSSES.mew!;
