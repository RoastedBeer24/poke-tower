// The ONE seam between the game (shop, 유대, rounds) and the fight. The game hands over a `Setup` (who stands where, the wave, what
// the awake 유대 / 도구 / 작전 are) and gets a `Result` (who got through, who fell, what was done: what the 축적 rules count).
// Behind it stands a small fight of this game's own (`standin.ts`) until the shared battle core (game/games/front) is merged; then
// only this file and the field picture change. Everything is seeded: the same setup gives the same fight.
import type { FightBonds } from './bonds';
import type { Held } from './items';
import type { Pos } from './roster';
import type { FoeKind, Wave } from './waves';
import * as impl from './standin';

export type Dir = 0 | 1 | 2 | 3; // right, down, left, up
export interface FieldUnit { key: number; id: string; up: boolean; x: number; y: number; d: Dir; items: Held[] }
export interface Setup { seed: number; map: string; level: number; wave: Wave; units: FieldUnit[]; bonds: FightBonds; plan: string; rules: string[] }
export interface Kill { by: number; skill?: true; crit?: true; slowed?: true; poisoned?: true; kind: FoeKind }
export interface Result {
  /** Foes that got through and what they cost together (before the round's cap). */
  leaks: number; cost: number; secs: number; clean: boolean;
  kills: Kill[]; casts: Record<number, number>; downs: number[]; blocks: Record<number, number>; shieldBreaks: number; healed: number; standing: number[];
  /** Damage done by each Pokemon (the end screen's table). */
  dealt: Record<number, number>;
}
/** What happens in a step, for the picture and the sounds. */
export type Ev =
  | { k: 'atk'; u: number; f: number } | { k: 'hit'; f: number; n: number; crit?: boolean; type: string; skill?: boolean } | { k: 'hurt'; u: number; n: number } | { k: 'heal'; u: number; n: number }
  | { k: 'cast'; u: number; move: string } | { k: 'down'; u: number } | { k: 'up'; u: number } | { k: 'dead'; f: number } | { k: 'leak'; f: number; cost: number } | { k: 'back'; f: number }
  | { k: 'spawn'; f: number } | { k: 'field'; what: 'wind' | 'quake' | 'roar' | 'erupt' | 'stomp' | 'barrier' } | { k: 'end' };
export interface ArenaMap { id: string; name: string; w: number; h: number; rows: string[]; lanes: [number, number][][] }

export const ARENA_STEP = impl.STEP;
export const MAP_IDS: string[] = impl.MAPS.map(m => m.id);
export const mapOf = (id: string): ArenaMap => impl.mapOf(id);
/** May a Pokemon stand here? */
export const canStand = (map: string, x: number, y: number) => impl.canStand(impl.mapOf(map), x, y);
export const isRoad = (map: string, x: number, y: number) => impl.isRoad(impl.mapOf(map), x, y);
/** The cells a Pokemon standing here and facing this way reaches. */
export const reachOf = (map: string, pos: Pos, x: number, y: number, d: Dir, longer = false): [number, number][] => impl.reach(impl.mapOf(map), pos, x, y, d, longer);
export type Live = impl.Fight;
export const openFight = (s: Setup): Live => impl.open(s);
export const stepFight = (f: Live): Ev[] => impl.step(f);
export const fightDone = (f: Live) => f.done;
export const fightResult = (f: Live): Result => impl.result(f);
/** A whole fight at once. */
export function runFight(s: Setup): Result { const f = openFight(s); while (!f.done) stepFight(f); return fightResult(f); }
/** What a Pokemon is worth on the field (the card's numbers). */
export const statsOf = (id: string, up: boolean) => impl.baseStats(id, up);
export const skillText = (pos: Pos, up: boolean) => impl.skillText(pos, up);
