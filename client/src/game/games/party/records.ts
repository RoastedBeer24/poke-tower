// What a save keeps of 포켓몬 파티 (`meta.party`), what a finished match adds to it, and the looks (dice, footprints) that open by playing: nothing is bought, so two devices never pay twice.
import { rankOf, type Match, type MatchSet } from './match';
import { partyPay, type Pick } from './room';
import { BOARDS, type BoardId } from './boards';
import type { MiniDef, Base } from './core';
import { MINI_LIST } from './minis';
import { BADGES, earned } from './badges';

export interface Tally { n: number; w: number; /** the most ribbons at the end */ top?: number }
export interface PartySave { pick?: Pick; set?: MatchSet; lv?: number; /** matches to their end */ plays?: number; wins?: number; /** with friends */ on?: number; onw?: number; rib?: number; board?: Record<string, Tally>; mini?: Record<string, Tally>; hi?: Record<string, number>; lo?: Record<string, number>; /** the last match that was paid */ paid?: number; /** Pokemon it was played with */ mons?: Record<string, number>; how?: boolean; /** 숙련 배지, by minigame */ badge?: string[] }
export interface PartyEnd { tp: number; place: number; first: boolean; opened: string[] }

interface Open { id: string; name: string; how: string; now: (p: PartySave) => [number, number] }
const O = (id: string, name: string, how: string, now: Open['now']): Open => ({ id, name, how, now }), boardsWon = (p: PartySave) => Object.keys(BOARDS).filter(b => (p.board?.[b]?.w ?? 0) > 0).length, minisWon = (p: PartySave) => MINI_LIST.filter(m => (p.mini?.[m.id]?.w ?? 0) > 0).length;
/** how many 숙련 배지 */ export const badges = (p: PartySave) => (p.badge ?? []).filter(b => b in BADGES).length;
export const DICE_OPEN: Open[] = [O('dice', '기본 주사위', '처음부터 쓸 수 있어요', () => [1, 1]), O('dicered', '빨간 주사위', '파티를 3번 끝내기', p => [p.plays ?? 0, 3]), O('diceblue', '파란 주사위', '파티에서 3번 1등', p => [p.wins ?? 0, 3]), O('dicegreen', '초록 주사위', '미니게임 10종에서 1등', p => [minisWon(p), 10]), O('dicenight', '밤하늘 주사위', '말판 6곳에서 모두 1등', p => [boardsWon(p), 6]), O('diceviolet', '보랏빛 주사위', '숙련 배지를 8개 모으기', p => [badges(p), 8]), O('dicepearl', '진주 주사위', '숙련 배지 26개를 모두 모으기', p => [badges(p), MINI_LIST.length]), O('dicegold', '황금 주사위', '미니게임 26종에서 모두 1등', p => [minisWon(p), MINI_LIST.length])];
export const FOOT_OPEN: Open[] = [O('none', '없음', '처음부터 쓸 수 있어요', () => [1, 1]), O('leaf', '나뭇잎', '파티를 1번 끝내기', p => [p.plays ?? 0, 1]), O('flower', '꽃', '리본을 10개 모으기', p => [p.rib ?? 0, 10]), O('snow', '눈꽃', '얼어붙은 호수에서 1등', p => [p.board?.lake?.w ?? 0, 1]), O('note', '음표', '친구와 함께 3번 끝내기', p => [p.on ?? 0, 3]), O('star', '별', '리본을 50개 모으기', p => [p.rib ?? 0, 50]), O('spark', '반짝임', '미니게임 18종에서 1등', p => [minisWon(p), 18]), O('heart', '하트', '숙련 배지를 4개 모으기', p => [badges(p), 4]), O('crown', '왕관', '숙련 배지를 16개 모으기', p => [badges(p), 16])];
export const isOpen = (o: Open, p: PartySave) => { const [a, b] = o.now(p); return a >= b; };
const openIds = (p: PartySave) => [...DICE_OPEN, ...FOOT_OPEN].filter(o => isOpen(o, p)).map(o => o.id);

export interface MiniNote { best: boolean; /** the number of this game (null = this one keeps none) */ n: number | null; /** its 숙련 배지, earned just now */ badge: boolean; /** what opened by it */ opened: string[] }
/** a minigame seen to its end by the seat `j` of its own order; practice = alone, only the number counts */
export function noteMini(p: PartySave, d: MiniDef, s: Base, j: number, place: number, practice = false): MiniNote | null {
  if (j < 0) return null; const was0 = openIds(p), got = !(p.badge ?? []).includes(d.id) && earned(d.id, s, j, place); if (got) (p.badge ??= []).push(d.id); const out: MiniNote = { best: false, n: null, badge: got, opened: [] }; if (!practice) { const t = ((p.mini ??= {})[d.id] ??= { n: 0, w: 0 }); t.n++; const won = d.kind === 'coop' ? (d.score(s)[j] ?? 0) > 0 : place === 1; if (won) t.w++; } out.opened = openIds(p).filter(o => !was0.includes(o)); if (!d.record) return out; const n = d.record.of(s, j); if (!Number.isFinite(n) || n <= 0) return out; const box = d.record.lower ? (p.lo ??= {}) : (p.hi ??= {}), was = box[d.id]; const best = was === undefined || (d.record.lower ? n < was : n > was); if (best) box[d.id] = Math.round(n * 100) / 100; return { ...out, best, n };
}
/** the match is over: pays and counts once (by its id). Whoever was away at the end gets nothing. */
export function noteEnd(p: PartySave, m: Match, seat: number, online: boolean): PartyEnd | null {
  if (m.phase !== 'end' && m.phase !== 'final') return null; if (seat < 0 || p.paid === m.id) return null; const place = rankOf(m, seat), me = m.p[seat]!, was = openIds(p), first = place === 1; p.paid = m.id; p.plays = (p.plays ?? 0) + 1; if (first) p.wins = (p.wins ?? 0) + 1; if (online) { p.on = (p.on ?? 0) + 1; if (first) p.onw = (p.onw ?? 0) + 1; }
  if (m.mode === 'board') { p.rib = (p.rib ?? 0) + me.rib; const t = ((p.board ??= {})[m.board] ??= { n: 0, w: 0 }); t.n++; if (first) t.w++; t.top = Math.max(t.top ?? 0, me.rib); } const q = (p.mons ??= {}); q[me.mon] = (q[me.mon] ?? 0) + 1;
  return { tp: partyPay(m, seat, place), place, first, opened: openIds(p).filter(o => !was.includes(o)) };
}
export type { BoardId };
