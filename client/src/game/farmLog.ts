// 농장 일지 (owner's pick H9, 2026-12): what the farm Pokemon did, who was chased off and how, one line per event of a day
// (the same Pokemon's watering of a day adds up in one line). Entries carry the day in their id, so two devices' copies of
// the same event are one (saveSync 'byid'); LOG_KEPT newest are kept (addLog, saveSize.ts). 서리꾼 수첩 = HomeSave.thiefDex.
import { koSpecies } from './dex';
import { eul, eun, gwa, iga } from './battle/josa';

export type LogKind = 'water' | 'pick' | 'plant' | 'weed' | 'chase' | 'steal' | 'eat' | 'heal' | 'prank' | 'warm' | 'splash' | 'bond' | 'feud' | 'peace' | 'ask' | 'keep' | 'toy' | 'meal' | 'barn' | 'mush' | 'line';
export interface FarmLog {
  id: string; t: number; k: LogKind;
  /** who did it (its name then), and the other one of a pair */
  who?: string; to?: string;
  /** a wild thief's species, a good, how many, which text */
  sp?: string; g?: string; n?: number; v?: number | string;
}
export const LOG_KEPT = 80;
interface HasLog { log?: FarmLog[] }
/** Add an event; one with the same id is added up (n) instead. */
export function addLog(h: HasLog, e: FarmLog): FarmLog {
  const l = (h.log ??= []), old = l.find(x => x.id === e.id);
  if (old) { old.n = (old.n ?? 0) + (e.n ?? 0); old.t = Math.max(old.t, e.t); return old; }
  l.push(e);
  if (l.length > LOG_KEPT) h.log = [...l].sort((a, b) => a.t - b.t).slice(-LOG_KEPT);
  return e;
}
/** Newest first. */
export const logsOf = (h: HasLog, since = 0) => (h.log ?? []).filter(e => e.t > since).sort((a, b) => b.t - a.t);

/** How a farm Pokemon drove a thief off, by what kept it away (ability, type, size). */
export const CHASE_HOW: Record<string, (who: string) => string> = {
  intimidate: w => `${iga(w)} 위협해 쫓아냈다`,
  keeneye: w => `${iga(w)} 날카로운 눈으로 찾아내 쫓아냈다`,
  frisk: w => `${iga(w)} 숨은 곳을 꿰뚫어 보고 쫓아냈다`,
  pressure: w => `${iga(w)} 말없이 노려보자 겁을 먹고 달아났다`,
  flowerveil: w => `${iga(w)} 꽃잎으로 밭을 감싸 지켜 냈다`,
  leafguard: w => `${iga(w)} 잎으로 작물을 덮어 지켜 냈다`,
  friendguard: w => `${iga(w)} 친구들과 함께 앞을 막아서자 돌아갔다`,
  insomnia: w => `${iga(w)} 밤새 깨어 있다가 쫓아냈다`,
  vitalspirit: w => `${iga(w)} 밤새 깨어 있다가 쫓아냈다`,
  dark: w => `${iga(w)} 밤 순찰을 돌다 마주쳐 쫓아냈다`,
  fighting: w => `${iga(w)} 주먹을 쥐어 보이자 줄행랑을 쳤다`,
  strong: w => `${gwa(w)} 눈이 마주치자 놀라 달아났다`,
  scarecrow: () => '허수아비를 사람으로 알고 달아났다',
};
export const PRANKS: ((who: string, to: string) => string)[] = [
  (w, t) => `${iga(w)} 자고 있던 ${t}의 코에 풀잎을 올려 두었다`,
  (w, t) => `${iga(w)} ${t} 뒤에 살금살금 다가가 깜짝 놀라게 했다`,
  w => `${iga(w)} 물뿌리개를 지붕 위에 숨겼다가 들켜서 도로 가져다 놓았다`,
  w => `${iga(w)} 창고 문 앞에 솔방울을 산더미처럼 쌓아 두었다`,
  (w, t) => `${iga(w)} ${t}의 발자국을 따라 똑같이 걸으며 흉내를 냈다`,
];
export const chaseText = (e: Pick<FarmLog, 'sp' | 'who' | 'v'>) => (CHASE_HOW[String(e.v)] ?? CHASE_HOW.strong!)(e.who ?? '');
const hourText = (t: number) => { const h = new Date(t).getHours(); return h < 6 ? `새벽 ${h || 12}시` : h < 12 ? `아침 ${h}시` : h < 18 ? `낮 ${h > 12 ? h - 12 : h}시` : `밤 ${h - 12}시`; };
/** One line of the log; `good` names a crop / good. */
export function logText(e: FarmLog, good: (g: string) => string): string {
  const w = e.who ?? '', n = e.n ?? 0, g = e.g ? good(e.g) : '';
  switch (e.k) {
    case 'water': return `${iga(w)} 마른 밭 ${n}칸에 물을 주었다.`;
    case 'pick': return `${iga(w)} ${g} ${n}개를 거둬 창고에 넣었다.`;
    case 'plant': return `${iga(w)} 거둔 자리에 ${g} 씨앗 ${n}개를 다시 심었다.`;
    case 'weed': return `${iga(w)} 잡초 ${n}포기를 치웠다.`;
    case 'chase': return e.v === 'scarecrow'
      ? `${hourText(e.t)}, ${g}밭에 숨어든 ${iga(koSpecies(e.sp ?? ''))} ${chaseText(e)}.`
      : chaseText(e).endsWith('쫓아냈다') ? `${hourText(e.t)}, ${g}밭에 숨어든 ${eul(koSpecies(e.sp ?? ''))} ${chaseText(e)}.`
        : `${hourText(e.t)}, ${g}밭에 ${iga(koSpecies(e.sp ?? ''))} 숨어들었지만, ${chaseText(e)}.`;
    case 'steal': return `${hourText(e.t)}, ${iga(koSpecies(e.sp ?? ''))} ${eul(g)} 한 칸 서리해 갔다.`;
    case 'eat': return `${iga(w)} 창고에서 ${eul(g)} 하나 꺼내 먹었다. 아주 만족한 얼굴이다.`;
    case 'heal': return `${iga(w)} 친구들을 다정하게 보살폈다.`;
    case 'prank': return `${(PRANKS[Number(e.v) % PRANKS.length] ?? PRANKS[0]!)(w, e.to || '친구')}.`;
    case 'warm': return `추운 날이라 모두 ${w} 곁에 옹기종기 모였다.`;
    case 'splash': return `${eun(w)} 비를 맞으며 신나게 뛰어다녔다.`;
    default: return EXTRA_TEXT[e.k]?.(e, g) ?? '';
  }
}
/** Lines of the later kinds (game/farmLife.ts fills them in). */
export const EXTRA_TEXT: Partial<Record<LogKind, (e: FarmLog, good: string) => string>> = {};
export const LOG_ICON: Record<LogKind, string> = {
  mush: '🍄', line: '⚙️',
  water: '💧', pick: '🧺', plant: '🌱', weed: '🌿', chase: '🛡', steal: '🌙', eat: '😋', heal: '💗', prank: '😼', warm: '🔥', splash: '☔', bond: '💞', feud: '💢', peace: '🤝', ask: '💬', keep: '🎁', toy: '🎾', meal: '🍲', barn: '🥛',
};

/** 서리꾼 수첩: each wild raider seen on the farm: visits, how often it was chased off, caught, the last day. */
export interface ThiefNote { n: number; c?: number; k?: number; d: number }
export function noteThief(h: { thiefDex?: Record<string, ThiefNote> }, sp: string, day: number, how: 'chased' | 'stole' | 'caught') {
  const e = ((h.thiefDex ??= {})[sp] ??= { n: 0, d: day });
  if (how !== 'caught') e.n++;
  if (how === 'chased') e.c = (e.c ?? 0) + 1;
  if (how === 'caught') e.k = (e.k ?? 0) + 1;
  e.d = Math.max(e.d, day);
}
