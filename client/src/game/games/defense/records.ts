// 타워 디펜스: what stays after a run (meta.td): how often it was won, the highest 난이도 cleared, the endings seen, and the 도감 of 소장품 · 우연한 만남 · 우두머리. From these come what is open:
// 분대, 난이도 and 소장품 (the Pokemon are all there from the first run).
import { MAX_DIFF, SQUADS } from './data';
import { RELIC_LIST } from './relics';
import type { Opened, Run } from './run';

/** meta.td. `diff` = the highest 난이도 cleared + 1. Sets are lists of ids (saveSync 'set'). */
export interface TdSave { wins?: number; runs?: number; diff?: number; ends?: string[]; seen?: string[]; evs?: string[]; boss?: string[]; floor?: number; kills?: number }
/** Whether something shut by `lock` is open: w<n> = runs won, d<n> = 난이도 n cleared, r<n> = 소장품 kinds found, e:<ending>. */
export function unlocked(s: TdSave | undefined, lock?: string): boolean {
  if (!lock) return true; const n = Number(lock.slice(1));
  return lock[0] === 'w' ? (s?.wins ?? 0) >= n : lock[0] === 'd' ? (s?.diff ?? 0) > n : lock[0] === 'r' ? (s?.seen?.length ?? 0) >= n : lock.startsWith('e:') ? !!s?.ends?.includes(lock.slice(2)) : false;
}
export const lockText = (lock: string): string => { const n = lock.slice(1); return lock[0] === 'w' ? `${n}번 끝까지 가면 열림` : lock[0] === 'd' ? `난이도 ${n}에서 끝까지 가면 열림` : lock[0] === 'r' ? `소장품 ${n}종을 찾으면 열림` : '아직 열리지 않음'; };
export function opened(s: TdSave | undefined): Opened {
  return { squads: SQUADS.filter(q => unlocked(s, q.lock)).map(q => q.id), relics: RELIC_LIST.filter(x => unlocked(s, x.lock)).map(x => x.id), diff: Math.min(MAX_DIFF, s?.diff ?? 0) };
}
const union = (a: string[] | undefined, b: readonly string[]) => [...new Set([...(a ?? []), ...b])];
/** Writes what a run found into the records as it goes (the 도감) and, once it is over, how it ended. Safe to call again and again: `done` marks a finished run as counted. */
export function noteRun(s: TdSave, r: Run & { done?: boolean }): TdSave {
  s.seen = union(s.seen, r.relics); s.evs = union(s.evs, r.evs); s.boss = union(s.boss, r.stats.boss); s.floor = Math.max(s.floor ?? 0, r.floor);
  if (r.stage.k === 'over' && !r.done) { r.done = true; s.runs = (s.runs ?? 0) + 1; s.kills = (s.kills ?? 0) + r.stats.kills; if (r.stage.win) { s.wins = (s.wins ?? 0) + 1; s.diff = Math.max(s.diff ?? 0, r.diff + 1); s.ends = union(s.ends, [r.stage.end]); } }
  return s;
}
