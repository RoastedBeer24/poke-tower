// 포켓몬 오토배틀 (위수 협의 방식): rules. See game.ts (one game), bonds.ts (유대), items.ts (도구), plans.ts (작전), cards.ts (사건 카드),
// waves.ts (rounds and foes), roster.ts (who can be bought: the shared battle's roster with this game's grades), effects.ts (what
// all of it does in a fight), fields.ts, arena.ts (the seam to the shared battle, game/games/front).
export * from './game';
export * from './coop';
export * from './bonds';
export * from './items';
export * from './plans';
export * from './cards';
export * from './waves';
export * from './fields';
export { memberK, mixBonus, alone } from './effects';
export { POS_IDS, POS_DOES, posName, MARK, MARKS, COPIES, POOL_MAX, TYPE_KINDS, GRADE_K, playable, typesInPlay, stepsFor, drawPool, lineOf, isLine, formOf, typesOf, stepOfUp, type Line, type Pos, type Mark } from './roster';
export { ARENA_STEP, MAP_IDS, mapOf, canStand, isSpot, isRoad, reachOf, openFight, still, stepFight, fightDone, fightResult, runFight, statsOf, type Dir, type Live, type Result, type Setup, type FieldUnit, type Kill } from './arena';
