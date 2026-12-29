// 농사 레벨 1-30 of the remade farm (apart, so skills.ts can read it without the farm's own files).
/** Farm experience at each level 1-30 (index = level - 1). */
export const FARM_XP = [0, 60, 160, 320, 560, 900, 1360, 1950, 2700, 3650, 4850, 6300, 8050, 10100, 12500, 15300, 18600, 22400, 26800, 31900, 37700, 44300, 51800, 60300, 69900, 80700, 92800, 106400, 121600, 138600];
export const FARM_LEVELS = FARM_XP.length;
export const levelOfXp = (xp: number) => Math.max(1, FARM_XP.filter(t => xp >= t).length);
