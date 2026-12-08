// This game's own moves and abilities (owner's designs), added to the simulator's data for every battle: the climb,
// the facilities, PvP and 완전 운빨 대전 (its mod copies this data when it loads, and its random pools list every move and
// ability, so they are drawn there too). dex.ts imports this module first, so the data is in place before anything reads it.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Dex } from '@pkmn/sim';

const M = Dex.data.Moves as any;
const A = Dex.data.Abilities as any;
const P = Dex.data.Pokedex as any;

/** New moves (ids, nums from 10001 so they never meet a real one). */
export const CUSTOM_MOVES: Record<string, any> = {
  // 유성연타: Surging Strikes as a Flying move (3 hits of 25, always critical, a punch).
  meteorbarrage: { ...M.surgingstrikes, num: 10001, name: 'Meteor Barrage', type: 'Flying', contestType: 'Cool' },
};
/** New abilities. */
export const CUSTOM_ABILITIES: Record<string, any> = {
  // 유성권: punching moves use the user's Sp. Def instead of its Attack (Body Press style; the target still uses Defense).
  meteorfist: {
    num: 10001, name: 'Meteor Fist', rating: 3, flags: {},
    onModifyMove(move: any) { if (move.flags['punch'] && move.category !== 'Status') move.overrideOffensiveStat = 'spd'; },
  },
};
/** Species changes: ability slots. */
const ABILITY_SLOTS: Record<string, Record<string, string>> = { ledian: { H: 'Meteor Fist' } };
/** Level-up moves added to the learnsets (dex.ts merges them into the compact table). */
export const CUSTOM_LEVEL_MOVES: Record<string, [number, string][]> = { ledian: [[45, 'meteorbarrage']] };

export const CUSTOM_KO = {
  moves: { meteorbarrage: '유성연타' } as Record<string, string>,
  abilities: { meteorfist: '유성권' } as Record<string, string>,
  moveDesc: { meteorbarrage: '별똥별처럼 3번 연속으로 주먹을 날린다. 반드시 급소에 맞는다.' } as Record<string, string>,
  abilityDesc: { meteorfist: '펀치 기술의 피해를 공격 대신 자신의 특수방어로 계산한다.' } as Record<string, string>,
};

Object.assign(M, CUSTOM_MOVES);
Object.assign(A, CUSTOM_ABILITIES);
for (const [id, slots] of Object.entries(ABILITY_SLOTS)) P[id] = { ...P[id], abilities: { ...P[id].abilities, ...slots } };
// Forget anything read before the data changed.
const dexAny = Dex as any;
dexAny.moves.allCache = null;
for (const id of Object.keys(CUSTOM_MOVES)) dexAny.moves.moveCache.delete(id);
dexAny.abilities.allCache = null;
for (const id of Object.keys(CUSTOM_ABILITIES)) dexAny.abilities.abilityCache?.delete(id);
dexAny.species.allCache = null;
for (const id of Object.keys(ABILITY_SLOTS)) dexAny.species.speciesCache?.delete(id);
