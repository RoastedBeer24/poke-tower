// Admin stats (migration 0011): each player's game uploads a compact summary per local day (client game/dailyStats.ts):
// TP earned by source (`tp`) and plays per content (`use`). Pure helpers here (checked by client tests/dailyStats.test.ts).

/** Keys: TP sources ('climb', 'slots'...) and usage keys ('play:blackjack', 'battle:tower', 'dig'...). */
const KEY = /^[a-zA-Z0-9:_-]{1,40}$/;
const MAX_KEYS = 200;
/** Days a client may still upload (its local day may be ahead of or behind the server's UTC day). */
export const STATS_DAYS_BACK = 8;

/** A record of key → whole number, cleaned (null if not an object). Bad keys / values are dropped. */
export function cleanCounts(v: unknown): Record<string, number> | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const out: Record<string, number> = {};
  let n = 0;
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    if (!KEY.test(k) || typeof x !== 'number' || !Number.isFinite(x) || !x) continue;
    out[k] = Math.max(-1e9, Math.min(1e9, Math.round(x)));
    if (++n >= MAX_KEYS) break;
  }
  return out;
}

/** A day's upload, or an error. `serverDay` = the server's UTC day number. */
export function checkDay(b: unknown, serverDay: number): { day: number; tp: Record<string, number>; use: Record<string, number> } | { error: string } {
  const o = (b ?? {}) as { day?: unknown; tp?: unknown; use?: unknown };
  const day = Number(o.day);
  if (!Number.isInteger(day) || day > serverDay + 1 || day < serverDay - STATS_DAYS_BACK) return { error: '날짜가 올바르지 않아요.' };
  const tp = cleanCounts(o.tp ?? {}), use = cleanCounts(o.use ?? {});
  if (!tp || !use) return { error: '통계가 올바르지 않아요.' };
  return { day, tp, use };
}

export interface DayTotal { day: number; users: number; tp: Record<string, number>; use: Record<string, number> }
/** Sum the rows (one per user and day) into one total per day, newest first. */
export function sumDays(rows: { day: number; tp: string; use: string }[]): DayTotal[] {
  const by = new Map<number, DayTotal>();
  const add = (into: Record<string, number>, json: string) => {
    let o: unknown;
    try { o = JSON.parse(json); } catch { return; }
    for (const [k, v] of Object.entries(cleanCounts(o) ?? {})) into[k] = (into[k] ?? 0) + v;
  };
  for (const r of rows) {
    let t = by.get(r.day);
    if (!t) by.set(r.day, (t = { day: r.day, users: 0, tp: {}, use: {} }));
    t.users++;
    add(t.tp, r.tp);
    add(t.use, r.use);
  }
  return [...by.values()].sort((a, b) => b.day - a.day);
}
