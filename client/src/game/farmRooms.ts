// The farm buildings one walks into (마이 하우스, 2026-12): which cells of the drawn rooms mean what (tools/pixtown/rooms/home_barn.mjs, home_mush.mjs, home_mill.mjs; a test holds
// both together). The things themselves are the game's spots: ui/home/farmRooms.ts.
import type { AnimalGood } from './home';

/** 축사: a bay's Pokemon stands at (x, y), what it left at (x + 1, y). The first barn has the four at the back; the front four hold straw bales until it is enlarged. */
export const BARN_BAYS: [number, number][] = [[0, 3], [3, 3], [9, 3], [12, 3], [0, 7], [3, 7], [9, 7], [12, 7]];
/** the bales stand in the bay's own depth, so nobody on the feeding way is hidden */
export const BALE_ROW = 8;
/** two troughs of four cells: the first one's cell */
export const BARN_TROUGHS: [number, number][] = [[1, 5], [9, 5]];
export const BARN_LEDGER: [number, number] = [7, 1], BARN_HAY: [number, number][] = [[6, 2], [6, 3]];
/** What a Pokemon left, as it stands beside it (chars/). */
export const PRODUCE_PIC: Partial<Record<AnimalGood, string>> = { milk: 'barn_milk', egg: 'barn_egg', wool: 'barn_wool', honey: 'barn_honey' };

/** 버섯 재배장: each log takes two cells from here on; the first mushroom house uses the four along the wall. */
export const MUSH_LOGS: [number, number][] = [[1, 2], [4, 2], [8, 2], [11, 2], [1, 5], [4, 5], [8, 5], [11, 5]];
export const MUSH_BUTT: [number, number] = [0, 2], MUSH_DIAL: [number, number] = [6, 1], MUSH_VENT: [number, number] = [7, 1], MUSH_SPORES: [number, number] = [13, 2];
/** where the 버섯지기 start their rounds */
export const MUSH_KEEP: [number, number][] = [[6, 3], [7, 6]];

/** 풍차: the works' block (their picture's middle column on the front row), sacks, flour bins, the scale, the chest, the note on the wall. */
export const MILL_WORKS = { x: 3, y: 2, w: 5, h: 3 }, MILL_SACKS: [number, number][] = [[0, 2], [1, 2], [0, 3], [0, 5]], MILL_BINS: [number, number][] = [[8, 2], [9, 2]], MILL_NOTE: [number, number] = [2, 1];
