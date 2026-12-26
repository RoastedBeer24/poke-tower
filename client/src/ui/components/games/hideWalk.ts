// 메타몽 숨바꼭질: a player's place on the map, tile by tile (apart from HideField.tsx so the room code doesn't load the drawing).
import type { Dir } from '../../../game/games/hide';

/** A player on the map: a tile, and since when it steps onto it. */
export interface Walker { x: number; y: number; px: number; py: number; at: number; pace: number; dir: Dir; kind: string; n: number }
export const newWalker = (x: number, y: number, kind: string): Walker => ({ x, y, px: x, py: y, at: -1e9, pace: 1, dir: 'down', kind, n: 0 });
export const place = (w: Walker, now: number) => { const k = Math.min(1, (now - w.at) / 1000 / w.pace); return { x: w.px + (w.x - w.px) * k, y: w.py + (w.y - w.py) * k, moving: k < 1 }; };
export const stepTo = (w: Walker, x: number, y: number, dir: Dir, pace: number, now: number) => { const p = place(w, now), far = Math.abs(p.x - x) + Math.abs(p.y - y) > 2.5; w.px = far ? x : p.x; w.py = far ? y : p.y; w.x = x; w.y = y; w.dir = dir; w.at = now; w.pace = pace; w.n++; };

