// The smithy's level from experience (game/forge.ts re-exports it; kept apart so achievements.ts can read it cheaply).
const LEVELS = [0, 3, 8, 15, 25, 38, 55, 75, 100, 130];
export const levelOf = (xp: number) => LEVELS.filter(t => xp >= t).length - 1;
export const nextLevelAt = (xp: number) => LEVELS.find(t => t > xp);
