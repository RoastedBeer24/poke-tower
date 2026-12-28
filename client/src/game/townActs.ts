// 마을 사람들의 움직임 (owner's report, 2026-12: 「npc들이 너무 정적임 (접수원 같은 것들 말고)」). What a person does by
// itself is data here; ui/screens/Town.tsx plays it (`Spot.life`). Only the eye: nothing is saved, sent or paid, and nobody
// with a desk, a counter or a table to keep (clerks, dealers, vendors, the smith) is in it. Coordinates are unpadded map
// cells; tests/townActs.test.ts checks every stop can be stood on, is nobody else's place and keeps off doors and the cells
// the player stands on to use a counter or a machine.
import { SPOTS, gameSpot } from './quickSpots';
import { GAMES, type GameId } from './games/common';

export type ActDir = 'down' | 'up' | 'left' | 'right';
/** A place somebody goes to: turns `face` there and stays `stay` seconds ([least, most]; 7-15 when left out); `emo` = the
 *  balloon shown on arriving (EMOTIONS index, game/followerTalk.ts EMO). */
export interface ActStop { x: number; y: number; face?: ActDir; stay?: [number, number]; emo?: number }
export interface SpotLife {
  /** goes from one to another (never the one it is at), a short stay at each */
  stops?: ActStop[];
  /** runs between its stops (kids) */
  run?: boolean;
  /** now and then glances this way and back (a guest at a machine looks left and right); `true` = any way */
  look?: ActDir[] | true;
  /** chats with this spot when the two stand side by side: they turn to each other, balloons in turn */
  chat?: string;
  /** plays tag with this spot: runs up to it now and then, and the tagged one runs off to another of its stops */
  tag?: string;
}

const s = (x: number, y: number, face?: ActDir, stay?: [number, number], emo?: number): ActStop => ({ x, y, ...(face ? { face } : {}), ...(stay ? { stay } : {}), ...(emo !== undefined ? { emo } : {}) });
const MUSIC = 9, CURIOUS = 8, HAPPY = 0, PENSIVE = 5;

/** map → spot id → what it does. A spot not named here that has no desk to keep still looks about (LOOKS_ONLY below). */
export const ACTS: Record<string, Record<string, SpotLife>> = {
  mauville: {
    // the two kids play tag in the fountain park
    w0: { stops: [s(14, 8, 'down'), s(10, 8, 'right'), s(21, 8, 'left'), s(13, 4, 'down'), s(18, 4, 'down')], run: true, tag: 'w2', look: true },
    w2: { stops: [s(19, 8, 'left'), s(9, 6, 'right'), s(22, 6, 'left'), s(17, 9, 'up'), s(14, 9, 'up')], run: true, look: true },
    // a stroll along the stalls, a look at each
    w7: { stops: [s(55, 9, 'down'), s(51, 7, 'up', [8, 14], CURIOUS), s(56, 7, 'up', [8, 14]), s(61, 7, 'up', [8, 14], HAPPY), s(52, 9, 'right')], look: ['left', 'right'] },
    w1: { stops: [s(32, 26, 'down'), s(34, 18, 'up', [8, 14]), s(41, 23, 'left'), s(27, 22, 'right')], look: true, chat: 'w8' },
    w3: { stops: [s(27, 40, 'down'), s(24, 39, 'right'), s(30, 41, 'left', [8, 14], PENSIVE)], look: true },
    w5: { stops: [s(10, 12, 'right'), s(13, 11, 'up', [8, 14]), s(20, 12, 'left')], look: true },
    w8: { stops: [s(25, 25, 'down', [14, 24]), s(26, 20, 'up', [14, 24]), s(24, 12, 'up', [14, 24], HAPPY)], look: ['left', 'right'] },
    guide: { look: ['left', 'right', 'down'] },
    n1: { look: ['up', 'left', 'right'] },
  },
  towerlobby: {
    // waiting for their turn: the sofa, the counters, a slow walk about the hall
    t1: { stops: [s(8, 8, 'down', [12, 20]), s(6, 8, 'down', [14, 24]), s(8, 6, 'up', [8, 14])], look: ['left', 'right'], chat: 't5' },
    t2: { stops: [s(17, 7, 'down'), s(16, 6, 'up', [8, 14], HAPPY), s(14, 9, 'down')], look: true },
    t5: { stops: [s(6, 9, 'left', [12, 20]), s(5, 10, 'left', [14, 24], PENSIVE), s(2, 9, 'up', [14, 24])], look: ['left', 'right'], chat: 't1' },
    t4: { stops: [s(10, 11, 'right'), s(12, 9, 'up'), s(7, 12, 'right')], look: true },
    scott: { stops: [s(24, 11, 'left', [14, 24]), s(24, 6, 'up', [10, 16]), s(21, 12, 'up', [10, 16])], look: ['left', 'up'] },
  },
  mart: {
    // customers go from shelf to shelf
    m1: { stops: [s(3, 5, 'left', [8, 14]), s(4, 3, 'down', [8, 14], CURIOUS), s(6, 5, 'right', [8, 14])], look: ['left', 'right'] },
    m2: { stops: [s(8, 3, 'down', [8, 14]), s(1, 3, 'down', [8, 14]), s(9, 4, 'left', [8, 14], PENSIVE)], look: ['left', 'right'] },
    m3: { stops: [s(2, 7, 'up', [7, 12]), s(4, 7, 'up', [7, 12], HAPPY), s(8, 7, 'up', [7, 12])], look: ['left', 'right'], run: true },
  },
  corner: {
    r1: { stops: [s(18, 9, 'up', [10, 18]), s(17, 9, 'up', [12, 20], CURIOUS), s(20, 9, 'up', [12, 20]), s(20, 11, 'down', [12, 20])], look: ['left', 'right'] },
    r2: { stops: [s(6, 11, 'down'), s(4, 7, 'up', [14, 24], MUSIC), s(2, 10, 'up', [14, 24])], look: ['left', 'right'] },
    r3: { stops: [s(9, 7, 'left'), s(8, 7, 'up', [14, 24], PENSIVE), s(6, 4, 'up', [10, 16])], look: ['left', 'right'] },
    r4: { stops: [s(6, 13, 'right'), s(8, 11, 'up'), s(2, 13, 'up')], look: true, chat: 'r2' },
    rain1: { stops: [s(9, 11, 'up'), s(7, 4, 'up', [12, 20], HAPPY), s(11, 8, 'right', [10, 16])], look: true },
  },
  house1: {
    h1: { stops: [s(4, 7, 'up'), s(2, 5, 'up', [7, 12], CURIOUS), s(5, 3, 'right', [7, 12]), s(11, 8, 'up', [7, 12])], run: true, look: true },
  },
  'asdal/smithy': {
    cd_smithwife: { stops: [s(3, 6, 'down'), s(2, 4, 'up', [8, 14]), s(10, 6, 'up', [8, 14]), s(4, 7, 'right')], look: true },
  },
  bikeshop: {
    b1: { stops: [s(2, 6, 'up', [8, 14]), s(4, 6, 'up', [8, 14], HAPPY), s(1, 4, 'down', [8, 14]), s(7, 5, 'right', [8, 14])], look: ['left', 'right'] },
  },
};
/** Residents (game/townLife.ts) keep their stops by the hour: they only look about there. */
export const RESIDENT_LIFE: SpotLife = { look: true };
export const lifeOf = (map: string, id: string): SpotLife | undefined => ACTS[map]?.[id] ?? (id.startsWith('life_') ? RESIDENT_LIFE : undefined);

/** Cells nobody stops on or wanders onto: where the player stands to use a counter, a table or a machine. */
const HAND: Record<string, [number, number][]> = {
  towerlobby: [[11, 4], [15, 4], [11, 5], [15, 5], [13, 6]],
  mart: [[10, 7], [11, 7], [12, 7]],
  corner: [[1, 3], [2, 3], [4, 3], [5, 3], [6, 3], [7, 3], [11, 4], [14, 4], [18, 4], [16, 9], [21, 9], [21, 3], [12, 13], [13, 13]],
  house1: [[10, 6], [6, 4]],
  bikeshop: [[10, 4]],
  'asdal/smithy': [[6, 6], [6, 5], [6, 7]],
  mauville: [[49, 7], [54, 7], [59, 7], [64, 7], [29, 17], [30, 17], [36, 15], [36, 16]],
};
export function keepOff(map: string): string[] {
  const out = new Set<string>((HAND[map] ?? []).map(([x, y]) => `${x},${y}`));
  for (const q of SPOTS) if (q.map === map && q.at) out.add(`${q.at.x - (map === 'mauville' ? 18 : 0)},${q.at.y - (map === 'mauville' ? 18 : 0)}`);
  if (map === 'corner') for (const id of Object.keys(GAMES) as GameId[]) { const g = gameSpot(id); if (g.map === map && g.at) out.add(`${g.at.x},${g.at.y}`); }
  return [...out];
}
