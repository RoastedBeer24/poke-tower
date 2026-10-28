// 하피 강 (N4): the river floods like the Nile, one week in two (weeks start on Monday, the same for everyone).
// In a flood week the game loads `asdal/river_flood` in place of `asdal/river` (tools/region/maps/river.py):
// the plain is under water and the wild tables change.
const DAY = 86_400_000;
const localDay = (now: Date) => Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / DAY);
/** 1970-01-01 was a Thursday: +3 makes weeks start on Monday. */
const week = (now: Date) => Math.floor((localDay(now) + 3) / 7);
export const flooded = (now = new Date()) => week(now) % 2 === 0;
/** Days left in this season (1 = it turns tomorrow). */
export const daysLeft = (now = new Date()) => 7 - ((localDay(now) + 3) % 7);
export const FLOOD_MAPS: Record<string, string> = { 'asdal/river': 'asdal/river_flood' };
/** The map file to load for a map key this week. */
export const seasonal = (key: string, now = new Date()) => (flooded(now) && FLOOD_MAPS[key]) || key;
