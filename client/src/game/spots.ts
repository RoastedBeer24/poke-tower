// Where things stand on the maps drawn by tools/pixtown (src/data/spots.json, written by the map scripts themselves: a place
// that moves in the drawing moves here too).
import data from '../data/spots.json';

type Cell = [number, number];
const all = data as unknown as Record<string, Record<string, unknown>>;
const get = (map: string, key: string) => { const v = all[map]?.[key]; if (!v) throw new Error(`no spot ${key} on ${map}`); return v as (number | string)[] | (number | string)[][]; };
/** one cell */
export const spotAt = (map: string, key: string): Cell => { const v = get(map, key) as number[]; return [v[0], v[1]]; };
/** a list of cells */
export const spotsAt = (map: string, key: string): Cell[] => (get(map, key) as number[][]).map(v => [v[0], v[1]]);
/** a box given by two corners: is the cell inside it? */
export const inSpot = (map: string, key: string, x: number, y: number) => { const [[a, b], [c, d]] = spotsAt(map, key); return x >= a && x <= c && y >= b && y <= d; };
