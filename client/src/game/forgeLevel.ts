// The smith's level from experience, 0-based (0 = Lv.1; game/forge.ts re-exports it; kept apart so achievements.ts can
// read it cheaply). The table is game/skills.ts's (20 levels).
import { profLevel, profNextAt } from './skills';
export const levelOf = (xp: number) => profLevel('smith', xp) - 1;
export const nextLevelAt = (xp: number) => profNextAt('smith', xp);
