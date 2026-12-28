// 포켓몬 일기: a short timeline kept on each box Pokemon (`Mon.diary`): the day it joined, its first win, best streaks
// per mode, ribbons, moving into the house, evolutions. Pure (no dex): the words are made in `growth.ts` `diaryLines`.
// Entries are compact { d: day number (`tp.ts` today()), k: kind, v?: detail } and merge across devices by union
// (`saveSync.ts` rule 'diary' → `mergeDiary`).
import type { Mon, DiaryEntry, DiaryKind } from './types';
import { today } from './tp';

export const DIARY_CAP = 50;
/** A streak is noted from this many wins in a row. */
export const DIARY_STREAK_MIN = 3;

const keyOf = (e: DiaryEntry) => `${e.k}|${e.d}|${e.v ?? ''}`;
/** 'streak' entries' detail: `${mode}:${wins}`. */
export const streakOf = (e: DiaryEntry): [string, number] => { const [m, n] = String(e.v ?? '').split(':'); return [m, +n || 0]; };

/** Oldest first; over the cap the oldest go first, but never the day it joined. One streak entry per mode a day (the best). */
export function tidyDiary(list: DiaryEntry[], cap = DIARY_CAP): DiaryEntry[] {
  const seen = new Set<string>();
  let out = list.filter(e => { const k = keyOf(e); if (seen.has(k)) return false; seen.add(k); return true; });
  const best = new Map<string, number>();
  for (const e of out) if (e.k === 'streak') { const [m, n] = streakOf(e); const k = `${e.d}|${m}`; best.set(k, Math.max(best.get(k) ?? 0, n)); }
  out = out.filter(e => { if (e.k !== 'streak') return true; const [m, n] = streakOf(e); return best.get(`${e.d}|${m}`) === n; });
  out = out.map((e, i) => ({ e, i })).sort((a, b) => a.e.d - b.e.d || a.i - b.i).map(x => x.e); // stable
  const metIdx = out.findIndex(e => e.k === 'met');
  if (metIdx > 0) out.unshift(...out.splice(metIdx, 1)); // the start of the story stays first
  out = out.filter((e, i) => e.k !== 'met' || i === 0); // one 'met'
  while (out.length > cap) {
    const i = out.findIndex(e => e.k !== 'met');
    out.splice(i, 1);
  }
  return out;
}

/** Note something on a Pokemon's diary (same kind / day / detail once). */
export function noteDiary(m: Mon, k: DiaryKind, v?: string, d = today()) {
  const e: DiaryEntry = v === undefined ? { d, k } : { d, k, v };
  if (k === 'met' && m.diary?.some(x => x.k === 'met')) return;
  m.diary = tidyDiary([...(m.diary ?? []), e]);
}

/** This Pokemon's best noted streak in `mode`. */
export const diaryBest = (m: Mon, mode: string) => Math.max(0, ...(m.diary ?? []).filter(e => e.k === 'streak' && streakOf(e)[0] === mode).map(e => streakOf(e)[1]));

/** A new best streak in `mode` (from DIARY_STREAK_MIN wins). */
export function noteStreak(m: Mon, mode: string, n: number, d = today()) {
  if (n < DIARY_STREAK_MIN || n <= diaryBest(m, mode)) return;
  noteDiary(m, 'streak', `${mode}:${n}`, d);
}

/** Two devices' diaries: every entry of both, tidied. */
export function mergeDiary(a: DiaryEntry[] | undefined, b: DiaryEntry[] | undefined): DiaryEntry[] {
  return tidyDiary([...(a ?? []), ...(b ?? [])]);
}

/** All diaries of a save together: past this many entries (about 330 KB) every diary keeps fewer, the newest and the day it joined.
 *  A box and a ranch of a thousand Pokemon with full diaries would not fit into the server's save (docs/save-size.md). */
export const DIARY_BUDGET = 8000;
/** Bring all diaries under the budget (idempotent): the longest ones give way first. */
export function trimDiaries(mons: Mon[], budget = DIARY_BUDGET) {
  const len = mons.map(m => m.diary?.length ?? 0), sum = (cap: number) => len.reduce((n, l) => n + Math.min(l, cap), 0);
  if (sum(DIARY_CAP) <= budget) return;
  let cap = DIARY_CAP;
  while (cap > 1 && sum(cap) > budget) cap--;
  for (const m of mons) if (m.diary && m.diary.length > cap) m.diary = tidyDiary(m.diary, cap);
}

/** The local day number of a time in ms (as `today()` counts). */
export const dayOf = (ms: number) => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60000) / 86400000);
/** 「12월 14일」 (with the year when it is not this year). */
export function dayLabel(d: number, now = today()): string {
  const t = new Date(d * 86400000), n = new Date(now * 86400000);
  const md = `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일`;
  return t.getUTCFullYear() === n.getUTCFullYear() ? md : `${t.getUTCFullYear()}년 ${md}`;
}
