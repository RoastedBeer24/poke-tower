// Which of the two mazes is being played: 1 = 시공의 미궁, 2 = 시공의 미궁 2.0 (owner's call, 2026-12-31: a game of its own beside the first; moves as in the games, everything in 3D). Both run on the same rules and rooms; each has its own records, kept run,
// rooms with friends and TP source. Set by the screen or the room that opens (`setEdition`), read wherever the two differ. Nothing is imported here: records and saves read this file.
import type { Meta } from '../../types';
export type Ed = 1 | 2;
let now: Ed = 1;
export const edition = () => now, setEdition = (e: Ed) => { now = e; };
/** What this maze has noted in a save. */
export const mazeOf = (meta: Meta, e: Ed = now) => (e === 2 ? meta.maze2 : meta.maze) ?? {};
/** The same to write into. */
export const mazeFor = (meta: Meta) => (now === 2 ? (meta.maze2 ??= {}) : (meta.maze ??= {}));
export const gameId = (e: Ed = now) => (e === 2 ? 'maze2' : 'maze') as 'maze' | 'maze2';
export const MAZE_KO = { 1: '시공의 미궁', 2: '시공의 미궁 2.0' } as const;
