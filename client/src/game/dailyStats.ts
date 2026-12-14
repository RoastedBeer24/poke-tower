// Admin stats: what this save did on each local day, as uploaded to the server (`POST /stats/day`, server/src/stats.ts,
// summed for every player on the admin screen). TP by source comes from the TP 수첩 (`meta.tpLog`, net per source),
// plays per content from `meta.useLog` (game/stats.ts noteUse). Pure; the upload itself is ui/statsUpload.ts.
import type { Meta } from './types';
import { today } from './tp';
import { USE_LOG_DAYS } from './stats';

export interface DaySummary { day: number; tp: Record<string, number>; use: Record<string, number> }

const nonZero = (o: Record<string, number | undefined> | undefined) => {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(o ?? {})) if (v && Number.isFinite(v)) out[k] = Math.round(v);
  return out;
};
/** One day's summary (null when nothing happened that day). */
export function daySummary(meta: Meta, day: number): DaySummary | null {
  const tp = nonZero(meta.tpLog?.find(r => r.day === day)?.by);
  const use = nonZero(meta.useLog?.[day]);
  return Object.keys(tp).length || Object.keys(use).length ? { day, tp, use } : null;
}
/** What a summary looks like, to tell whether it changed since it was sent. */
export const summaryPrint = (s: DaySummary) => JSON.stringify([s.tp, s.use]);
/** The days of the last week whose summary differs from the one sent (`sent`: day → summaryPrint), oldest first. */
export function summariesToSend(meta: Meta, sent: Record<string, string>, day = today()): DaySummary[] {
  const out: DaySummary[] = [];
  for (let d = day - USE_LOG_DAYS + 1; d <= day; d++) {
    const s = daySummary(meta, d);
    if (s && sent[d] !== summaryPrint(s)) out.push(s);
  }
  return out;
}
