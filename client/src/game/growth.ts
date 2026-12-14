// 성장 기록 and 모드별 통계. Every battle a box Pokemon fights in a facility or PvP adds to its own record (battles,
// wins, best streak) with ribbons at milestones; every mode keeps usage counts by species (the Records screen).
import type { Meta, Mon } from './types';
import { storageOf } from './storage';
import { addRibbon } from './mon';
import { noteUse } from './stats';

export type StatMode = 'climb' | 'tower' | 'house' | 'factory' | 'roulette' | 'luck' | 'adversity' | 'pwt' | 'pvp' | 'ghost';
export const MODE_KO: Record<StatMode, string> = {
  climb: '탑 등반', tower: '배틀타워', house: '배틀하우스', factory: '배틀팩토리', roulette: '배틀룰렛', luck: '완전 운빨 대전',
  adversity: '하나의 난관', pwt: '월드 토너먼트', pvp: 'PvP', ghost: '고스트 배틀',
};
/** Ribbons for a box Pokemon's wins (facilities + PvP) and for the best streak it was part of. */
export const WIN_RIBBONS: [number, string][] = [[10, '첫걸음 리본'], [50, '숙련 리본'], [100, '백전 리본'], [300, '역전의 리본'], [1000, '전설의 리본']];
export const STREAK_RIBBONS: [number, string][] = [[7, '7연승 리본'], [21, '21연승 리본'], [50, '50연승 리본'], [100, '100연승 리본']];

export interface Usage { n: number; w: number }

/** Note one battle of `mode` with `team` (the Pokemon that went in), won or lost; `streak` = the streak after it. */
export function noteBattle(meta: Meta, mode: StatMode, team: Mon[], won: boolean, streak = 0) {
  const u = ((meta.usage ??= {})[mode] ??= {});
  noteUse(meta, `battle:${mode}`);
  const box = storageOf(meta).mons;
  const seen = new Set<string>();
  for (const t of team) {
    if (seen.has(t.species)) continue;
    seen.add(t.species);
    const e = (u[t.species] ??= { n: 0, w: 0 });
    e.n++;
    if (won) e.w++;
    const m = box.find(x => x.uid === t.uid);
    if (!m || m.trialDay !== undefined || mode === 'climb') continue;
    const r = (m.rec ??= {});
    r.battles = (r.battles ?? 0) + 1;
    if (won) r.wins = (r.wins ?? 0) + 1;
    r.streak = Math.max(r.streak ?? 0, streak);
    for (const [k, name] of WIN_RIBBONS) if ((r.wins ?? 0) >= k) addRibbon(m, name);
    for (const [k, name] of STREAK_RIBBONS) if ((r.streak ?? 0) >= k) addRibbon(m, name);
  }
}

/** The most used species of a mode: [species, uses, wins], most used first. */
export function topUsage(meta: Meta, mode: StatMode, n = 10): [string, number, number][] {
  return Object.entries(meta.usage?.[mode] ?? {}).map(([sp, e]) => [sp, e.n, e.w] as [string, number, number]).sort((a, b) => b[1] - a[1] || b[2] - a[2]).slice(0, n);
}
/** All battles noted for a mode (each battle counts each species once, so this is per Pokemon entry). */
export const modeEntries = (meta: Meta, mode: StatMode) => Object.values(meta.usage?.[mode] ?? {}).reduce((a, e) => a + e.n, 0);
