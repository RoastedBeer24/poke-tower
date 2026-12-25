// 성장 기록 and 모드별 통계. Every battle a box Pokemon fights in a facility or PvP adds to its own record (battles,
// wins, best streak) with ribbons at milestones; every mode keeps usage counts by species (the Records screen).
import type { Meta, Mon } from './types';
import { storageOf } from './storage';
import { addRibbon } from './mon';
import { koSpecies } from './dex';
import { eul, ro } from './battle/josa';
import { noteDiary, noteStreak, streakOf, dayOf, dayLabel } from './diary';
import { today } from './tp';
import { noteUse } from './stats';
/** expedition.ts PLACES' names (kept here: growth.ts mustn't import the expedition rules). */
const TRIP_KO: Record<string, string> = { ridge: '바위 산맥', forest: '깊은 숲', reef: '해저 동굴', sky: '하늘 섬', ruins: '고대 유적', volcano: '불꽃산 화구', snow: '은빛 설원', swamp: '안개 늪지', desert: '모래바람 사막', island: '먼바다 섬', moon: '달빛 숲 깊은 곳' };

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
    if (won && !r.wins) noteDiary(m, 'win1', mode);
    if (won) r.wins = (r.wins ?? 0) + 1;
    if (won) noteStreak(m, mode, streak);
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

/** The diary as lines, oldest first: [date, text]. An older Pokemon with no 'met' entry shows the day it joined
 *  (`rec.at`, when it is a real time) at the top. */
export function diaryLines(m: Mon, now = today()): [string, string][] {
  const list = [...(m.diary ?? [])];
  const at = m.rec?.at;
  if (!list.some(e => e.k === 'met') && at != null && Number.isInteger(at)) list.unshift({ d: dayOf(at), k: 'met', v: m.rec?.from });
  const name = (sp: string) => String(koSpecies(sp));
  return list.map(e => {
    let t: string;
    switch (e.k) {
      case 'met': t = e.v === '스카우트' ? '스카우트로 영입되어 박스에 왔다.' : e.v ? `${e.v}에서 만나 박스에 왔다.` : '박스에 왔다.'; break;
      case 'win1': t = `${MODE_KO[e.v as StatMode] ?? '배틀'}에서 첫 승리를 거뒀다!`; break;
      case 'streak': { const [mode, n] = streakOf(e); t = `${MODE_KO[mode as StatMode] ?? '배틀'}에서 ${n}연승을 함께했다.`; break; }
      case 'ribbon': t = `${eul(e.v ?? '리본')} 받았다.`; break;
      case 'home': t = '마이 하우스로 이사해 함께 살기 시작했다.'; break;
      case 'refresh': t = `포켓리프레로 마음이 통했다. (♥${e.v ?? ''})`; break;
      case 'spa': t = '불꽃산 온천에 처음 몸을 담갔다.'; break;
      case 'trip': t = `${ro(TRIP_KO[e.v ?? ''] ?? '먼 곳')} 원정을 다녀왔다.`; break;
      case 'evo': { const [a, b] = String(e.v ?? '').split('>'); t = b ? `${name(a)}에서 ${ro(name(b))} 진화했다!` : '진화했다!'; break; }
      default: t = '';
    }
    return [dayLabel(e.d, now), t] as [string, string];
  }).filter(x => x[1]);
}
