// TP (타워 포인트): the one currency since the tower overhaul (BP and the story's 원 are gone). Earned in the climb, the
// battle facilities and the tower's side jobs (smithy, digging, slots, quiz, stocks); spent on training, scouting,
// held items and the box. Amounts are about ten times the old BP ones.
import type { Meta } from './types';
import { addInbox } from './inbox';

export const tpOf = (meta: Meta) => meta.tp ?? 0;
/** Where TP comes from (the TP 수첩 shows each one's net by day). */
export const TP_SOURCES = { climb: '탑 등반', facility: '배틀 시설', room: '토너먼트 방', quiz: '퀴즈', maze: '시공의 미궁', maze2: '시공의 미궁 2.0', raid: '레이드', party: '포켓몬 파티', slots: '슬롯', voltorb: '볼토리 뒤집기', memory: '짝 맞추기', race: '포켓몬 레이스', highlow: '도감 하이로우', holdem: '텍사스 홀덤', blackjack: '블랙잭', mahjong: '마작', wheel: '몬스터볼 룰렛', sicbo: '메타몽 주사위', crash: '기라티나 하강', toto: '포켓몬 배틀 토토', fishing: '낚시', picross: '포켓몬 피크로스', shuffle: '포켓몬 셔플', golf: '찌리리공 골프', tcg: '포켓몬 카드 배틀', rhythm: '리듬 스테이지', shaft: '깊은 갱도', sketch: '그림 맞히기', hide: '숨바꼭질', pleague: '포켓몬 퍼즐리그', defense: '포켓몬 타워 디펜스', dungeon: '포켓몬 불가사의 던전', auto: '포켓몬 오토배틀', volley: '피카츄 배구', athlon: '포켓슬론', pokepedia: '포케피디아', typespeed: '상성 스피드 퀴즈', pokedoku: '포케도쿠', pokepips: '포케핍스', shisen: '진화 사천성', worddict: '포켓몬 사전', stocks: '포켓 증권', forge: '대장간', dig: '발굴', home: '마이 하우스', dex: '도감 보상', ach: '업적', ghost: '고스트 배틀' /* old log entries only: ghost wins pay no TP now */, cafe: '포켓몬 카페', bazaar: '노점 거리', dowse: '다우징', catch: '야생 포획', gift: '선물', box: '박스 · 트레이닝', scout: '스카우트', card: '카드 꾸미기', ferry: '라프라스 연락선', passive: '패시브', bike: '자전거 가게', taxi: '아머까오 택시' } as const;
export type TpSource = keyof typeof TP_SOURCES;
export const TP_LOG_DAYS = 14;
/** Add (or with a negative n, take) TP; never below 0. With a source, the change goes in the TP 수첩 (`meta.tpLog`). */
export function addTp(meta: Meta, n: number, src?: TpSource) {
  const before = meta.tp ?? 0;
  meta.tp = Math.max(0, before + Math.round(n));
  if (src) logTp(meta, src, meta.tp - before);
}
export function logTp(meta: Meta, src: TpSource, n: number, day = today()) {
  if (!n) return;
  const log = (meta.tpLog ??= []);
  let row = log.find(r => r.day === day);
  if (!row) { row = { day, by: {} }; log.push(row); log.sort((a, b) => a.day - b.day); }
  row.by[src] = (row.by[src] ?? 0) + n;
  while (log.length > TP_LOG_DAYS) log.shift();
}
/** Net TP by source over the last `days` days (today included). */
export function tpSummary(meta: Meta, days = 1, day = today()): Partial<Record<TpSource, number>> {
  const out: Partial<Record<TpSource, number>> = {};
  for (const r of meta.tpLog ?? []) if (r.day > day - days && r.day <= day) for (const [k, v] of Object.entries(r.by)) out[k as TpSource] = (out[k as TpSource] ?? 0) + (v ?? 0);
  return out;
}
/** TP a daily cap cut off (owner's call): kept here and paid in full when the cap resets (the next day), logged under its
 * source on the day it is paid; it does not count toward that day's cap. `day` = the day the amounts were earned. */
export interface TpCarry { day: number; by: Partial<Record<TpSource, number>> }
/** Keep `n` TP that today's cap cut off for the next reset. */
export function carryTp(meta: Meta, src: TpSource, n: number) {
  n = Math.round(n);
  if (n <= 0) return;
  settleCarry(meta); // an older day's carry is paid first
  const c = (meta.tpCarry ??= { day: today(), by: {} });
  c.day = Math.max(c.day, today());
  c.by[src] = (c.by[src] ?? 0) + n;
}
/** TP waiting for the next reset. */
export const carryTotal = (meta: Meta) => Object.values(meta.tpCarry?.by ?? {}).reduce((a, b) => a + (b ?? 0), 0);
/** Pay what earlier days' caps cut off (once a cap has reset). Returns the total paid. */
export function settleCarry(meta: Meta, day = today()): number {
  const c = meta.tpCarry;
  if (!c || c.day >= day) return 0;
  let total = 0;
  for (const [k, v] of Object.entries(c.by)) if (v && v > 0) { addTp(meta, v, k as TpSource); total += v; }
  delete meta.tpCarry;
  if (total > 0) addInbox(meta, 'carry', `하루 상한을 넘겨 벌어 둔 ${tpText(total)}가 들어왔어요.`, total, Date.now(), String(c.day));
  return total;
}
/** Pay `n` TP if there is enough; with a source the spend goes in the TP 수첩. */
export function payTp(meta: Meta, n: number, src?: TpSource): boolean {
  n = Math.round(n);
  if ((meta.tp ?? 0) < n) return false;
  meta.tp = (meta.tp ?? 0) - n;
  if (src) logTp(meta, src, -n);
  return true;
}
/** "1,234 TP" */
export const tpText = (n: number) => `${Math.round(n).toLocaleString()} TP`;
/** Day number in local time (daily limits of the side jobs). */
export const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
