// 포켓몬 리듬 스테이지: what the save keeps of it. Apart from the rules, so that the achievements don't bring the charts into the first download.
export type Level = 0 | 1 | 2;
export interface Tally { perfect: number; great: number; good: number; miss: number }
export interface RhythmResult { song: string; level: Level; score: number; acc: number; combo: number; tally: Tally; notes: number; /** ms early (-) or late (+) as a rule */ lean?: number }
export interface RhythmSave { /** '<song>:<level>' → best score */ best?: Record<string, number>; /** → best accuracy, in thousandths */ acc?: Record<string, number>; /** → 1 = a full combo, 2 = nothing but PERFECT */ full?: Record<string, number>; /** who dances: up to three of the box */ team?: string[] }
/** How many of the box dance. */
export const TEAM = 3;
/** C or better = the song is cleared. */
export const CLEAR = 0.65;
export const fullOf = (r: Pick<RhythmResult, 'tally' | 'notes'>): 0 | 1 | 2 => (r.tally.perfect === r.notes ? 2 : r.tally.miss === 0 && r.tally.perfect + r.tally.great + r.tally.good === r.notes ? 1 : 0);
/** Notes a finished song; true = a new best. */
export function noteRhythm(meta: { rhythm?: RhythmSave }, r: RhythmResult): boolean {
  const m = (meta.rhythm ??= {}), k = `${r.song}:${r.level}`, was = m.best?.[k] ?? 0, f = fullOf(r); if (r.score > 0) (m.best ??= {})[k] = Math.max(was, r.score); if (r.acc > 0) (m.acc ??= {})[k] = Math.max(m.acc?.[k] ?? 0, Math.floor(r.acc * 1000 + 1e-6)); if (f) (m.full ??= {})[k] = Math.max(m.full?.[k] ?? 0, f);
  return r.score > was;
}
const cleared = (m: { rhythm?: RhythmSave }, k: string) => (m.rhythm?.acc?.[k] ?? 0) >= CLEAR * 1000;
/** Songs cleared at a level (or at any). */
export const clearedSongs = (m: { rhythm?: RhythmSave }, level?: Level) => new Set(Object.keys(m.rhythm?.acc ?? {}).filter(k => cleared(m, k) && (level === undefined || k.endsWith(`:${level}`))).map(k => k.slice(0, k.lastIndexOf(':')))).size;
/** Songs cleared at all three levels. */
export const threeWays = (m: { rhythm?: RhythmSave }) => { const s = new Map<string, number>(); for (const k of Object.keys(m.rhythm?.acc ?? {})) if (cleared(m, k)) { const id = k.slice(0, k.lastIndexOf(':')); s.set(id, (s.get(id) ?? 0) + 1); } return [...s.values()].filter(n => n >= 3).length; };
