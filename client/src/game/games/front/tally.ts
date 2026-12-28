// 전선: who did how much. A battle keeps the numbers of each of its team as it goes (engine.ts `Bench`: they change nothing in it), `result(b).team` and `tallyOf(b)` give them out,
// `addTally` adds battles up (a run, a game of many rounds) and `topOf` finds the best of a column. Plain numbers only, so they can be kept as JSON. Shown by ui/components/front/TallyTable.tsx.
import { formOf, type Battle } from './engine';

/** One Pokemon's part: kills (처치), damage dealt (준 피해) and taken (받은 피해), HP it gave back (회복), foes it stopped (저지). `mon` = its roster row, `form` = the species shown. */
export interface Tally { mon: string; form: string; kills: number; dealt: number; healed: number; taken: number; blocked: number }
export type TallyCol = 'kills' | 'dealt' | 'healed' | 'taken' | 'blocked';
export const TALLY_COLS: TallyCol[] = ['kills', 'dealt', 'healed', 'taken', 'blocked'];
export const TALLY_KO: Record<TallyCol, string> = { kills: '처치', dealt: '준 피해', healed: '회복', taken: '받은 피해', blocked: '저지' };

/** The numbers so far of a battle still going on. */
export const tallyOf = (b: Battle): Tally[] => b.bench.map(c => ({ mon: c.mon.id, form: formOf(c.m), kills: c.kills, dealt: c.dealt, healed: c.healed, taken: c.taken, blocked: c.blocked }));
/** Adds a battle's numbers to a sum (a new list). `same` = whether two rows are one Pokemon (a line that parts at 승급 2 changes its row); the later form is the one kept. */
export function addTally(sum: readonly Tally[], team: readonly Tally[], same: (a: Tally, b: Tally) => boolean = (a, b) => a.mon === b.mon): Tally[] {
  const out = sum.map(q => ({ ...q }));
  for (const t of team) { const had = out.find(q => same(q, t)); if (!had) out.push({ ...t }); else { had.mon = t.mon; had.form = t.form; for (const c of TALLY_COLS) had[c] += t[c]; } }
  return out;
}
/** The best of a column: its place in the list, -1 = nobody did any. */
export function topOf(rows: readonly Tally[], col: TallyCol): number { let at = -1, top = 0; rows.forEach((q, i) => { if (q[col] > top) { top = q[col]; at = i; } }); return at; }
/** Kept numbers read back: null if they are not sound. `ok` = whether a row's Pokemon is known. */
export function cleanTally(v: unknown, ok: (mon: string, form: string) => boolean, most = 40): Tally[] | null {
  if (!Array.isArray(v) || v.length > most) return null; const out: Tally[] = [];
  for (const q of v as Tally[]) { if (!q || typeof q.mon !== 'string' || typeof q.form !== 'string' || !ok(q.mon, q.form)) return null; const t = { mon: q.mon, form: q.form } as Tally; for (const c of TALLY_COLS) { const n = q[c]; if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 1e12) return null; t[c] = Math.round(n); } out.push(t); }
  return out;
}
