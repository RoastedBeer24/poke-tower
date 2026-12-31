// 시공의 미궁: 영웅별 숙련 기록 (owner's pick 22, 2026-12): what a player has done with each hero. A record to look at only: nothing in a run reads it (owner's call: no lasting stat boosts).
// Small on purpose (ui/save.ts and game/saveSize.ts read it on every load): no hero list, no Pokemon data here.
import type { Meta } from '../../types';
import { mazeFor, mazeOf } from './edition';

export interface HeroRec {
  /** runs entered, and the times the 최종 보스 was beaten */ runs?: number; wins?: number;
  /** wins known from before these records began (`backfillHeroes`): kept apart so that two devices working them out never add them up */ was?: number;
  /** the furthest room, counted as `MazeSave.best` */ room?: number; /** the hardest difficulty won, plus one (0 = none won) */ top?: number; /** the quickest run won, in seconds of fighting */ t?: number;
  /** 끝없는 미궁: the deepest room */ deep?: number; /** wins with a friend */ duo?: number; /** the 최종 보스 beaten with this hero (species) */ fin?: string[];
}
/** As many heroes, and 최종 보스 a hero, as a save ever keeps. */
export const REC_HEROES = 60, REC_FINALS = 200;
const heroOf = (line: string) => line.split(':')[0]!;
const rec = (meta: Meta, line: string): HeroRec => { const by = (mazeFor(meta).by ??= {}); return (by[heroOf(line)] ??= {}); };

/** A run is entered (once a run, by its id: a screen shown again or a reload doesn't count it twice). `line` = the hero and its starting moves. */
export function noteStart(meta: Meta, id: number, line: string): boolean { const m = mazeFor(meta); m.start = line; if (m.inId === id) return false; m.inId = id; m.runs = (m.runs ?? 0) + 1; const q = rec(meta, line); q.runs = (q.runs ?? 0) + 1; return true; }
/** A room won with a hero. */
export function noteHeroRoom(meta: Meta, line: string, room: number, deep = 0) { const q = rec(meta, line); q.room = Math.max(q.room ?? 0, room); if (deep) q.deep = Math.max(q.deep ?? 0, deep); }
/** A run won with a hero. */
export function noteHeroWin(meta: Meta, line: string, o: { asc: number; time: number; final?: string; duo?: boolean }) {
  const q = rec(meta, line), t = Math.max(1, Math.round(o.time)); q.wins = (q.wins ?? 0) + 1; q.top = Math.max(q.top ?? 0, o.asc + 1); q.t = Math.min(q.t ?? t, t); if (o.duo) q.duo = (q.duo ?? 0) + 1;
  if (o.final && !q.fin?.includes(o.final)) q.fin = [...(q.fin ?? []), o.final];
}
/** What the records from before tell of each hero: that it got through at least once. When only one hero ever did, every win, the hardest difficulty and the 최종 보스 beaten are its own. Does nothing the second time. */
export function backfillHeroes(meta: Meta) {
  const m = meta.maze; if (!m?.heroes?.length) return; const only = m.heroes.length === 1 && !m.by;
  for (const h of m.heroes) { const q = m.by?.[h]; if (q?.wins || q?.was) continue; const r = ((m.by ??= {})[h] ??= {}); r.was = only ? Math.max(1, m.clears ?? 1) : 1; r.top = Math.max(r.top ?? 0, only ? m.top ?? 1 : 1, 1); if (only && m.finals?.length) r.fin = [...m.finals]; if (only && m.duo) r.duo = m.duo; if (only && m.deep) r.deep = m.deep; if (m.best) r.room = Math.max(r.room ?? 0, FULL); }
}
/** The room of the 최종 보스, as `best` counts (run.ts: four zones of seven rooms, the next is the last; a test holds the two together). */
export const FULL = 29;
/** A hero's record as it is shown. */
export interface HeroShown { runs: number; wins: number; room: number; top: number; t: number; deep: number; duo: number; fin: string[] }
export function heroRec(meta: Meta, line: string): HeroShown { const q = mazeOf(meta).by?.[heroOf(line)] ?? {}, was = q.was ?? 0; return { runs: (q.runs ?? 0) + was, wins: (q.wins ?? 0) + was, room: q.room ?? 0, top: q.top ?? 0, t: q.t ?? 0, deep: q.deep ?? 0, duo: q.duo ?? 0, fin: q.fin ?? [] }; }
/** Only what the records hold, as much as there can be (`compactSave`). */
export function trimHeroes(m: NonNullable<Meta['maze']>) {
  if (!m.by) return; const id = /^[a-z0-9]{2,30}$/, out: Record<string, HeroRec> = {};
  for (const [h, q] of Object.entries(m.by).filter(([h, q]) => id.test(h) && !!q && typeof q === 'object').slice(0, REC_HEROES)) { const r: HeroRec = {}; for (const k of ['runs', 'wins', 'was', 'room', 'top', 't', 'deep', 'duo'] as const) { const v = q[k]; if (typeof v === 'number' && Number.isFinite(v) && v > 0) r[k] = v; } if (Array.isArray(q.fin)) { const f = [...new Set(q.fin.filter(x => typeof x === 'string' && id.test(x)))].slice(0, REC_FINALS); if (f.length) r.fin = f; } if (Object.keys(r).length) out[h] = r; }
  if (Object.keys(out).length) m.by = out; else delete m.by;
}
