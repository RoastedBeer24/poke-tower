// 포켓몬 오토배틀 (위수 협의 방식): rules. See game.ts (one game), bonds.ts (유대), items.ts (도구), plans.ts (작전), cards.ts (사건 카드),
// waves.ts (rounds and foes), roster.ts (who can be bought), arena.ts (the seam to the fight).
export * from './game';
export * from './bonds';
export * from './items';
export * from './plans';
export * from './cards';
export * from './waves';
export { POS, POS_IDS, MARK, MARKS, COPIES, POOL_KINDS, TYPES_IN_PLAY, TYPE_MIN, drawPool, lineOf, isLine, formOf, typesOf, type Line, type Pos, type Mark } from './roster';
export { ARENA_STEP, MAP_IDS, mapOf, canStand, isRoad, reachOf, openFight, stepFight, fightDone, fightResult, runFight, statsOf, skillText, type Dir, type Ev, type Live, type Result, type Setup, type FieldUnit, type ArenaMap } from './arena';
