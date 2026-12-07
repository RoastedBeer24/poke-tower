// 완전 운빨 대전 업적: TP only (the trainer-card achievements in meta.ts give titles and backgrounds; these do not).
// Counters live in meta.luckAch.stats; each achievement pays once.
import type { Meta, Mon } from '../types';
import { addTp } from '../tp';
import { recordKey } from './facility';

export interface LuckStats {
  wins: number; // rounds won (solo and rooms)
  titles: number;
  doubleTitles: number;
  roomTitles: number;
  pvpWins: number;
  goldenWins: number; // rounds won with a 황금 뽑기 Pokemon in the team
  goldenTitles: number;
  upgradeHits: number;
  upgradeMisses: number;
  upgradeTitles: number; // won a tournament with an upgraded Pokemon
  prismTitles: number; // won with 3+ Prism augments
  heads: number;
  tails: number;
  augSwaps: number;
}
export interface LuckAch { id: string; name: string; desc: string; bp: number; done: (s: Partial<LuckStats>, meta: Meta) => boolean }

const n = (s: Partial<LuckStats>, k: keyof LuckStats) => s[k] ?? 0;
const best = (meta: Meta) => Math.max(...[50, 100].flatMap(l => [false, true].map(d => meta.facilities?.[recordKey('luck', l as 50 | 100, d)]?.best ?? 0)));

export const LUCK_ACH: LuckAch[] = [
  { id: 'title1', name: '첫 우승', desc: '완전 운빨 대전에서 처음 우승한다.', bp: 300, done: s => n(s, 'titles') >= 1 },
  { id: 'title5', name: '운도 실력', desc: '우승 5회.', bp: 600, done: s => n(s, 'titles') >= 5 },
  { id: 'title20', name: '운명을 길들인 자', desc: '우승 20회.', bp: 1500, done: s => n(s, 'titles') >= 20 },
  { id: 'wins50', name: '굴러온 승리', desc: '통산 50승.', bp: 400, done: s => n(s, 'wins') >= 50 },
  { id: 'wins200', name: '주사위 장인', desc: '통산 200승.', bp: 1000, done: s => n(s, 'wins') >= 200 },
  { id: 'streak15', name: '세 번 연속', desc: '혼자 하는 대회에서 15연승한다 (3대회 연속 우승).', bp: 800, done: (_s, meta) => best(meta) >= 15 },
  { id: 'double', name: '둘이 하나처럼', desc: '더블 4대4 토너먼트에서 우승한다.', bp: 500, done: s => n(s, 'doubleTitles') >= 1 },
  { id: 'room', name: '친구들 사이의 왕', desc: '친구와 함께 하는 토너먼트에서 우승한다.', bp: 500, done: s => n(s, 'roomTitles') >= 1 },
  { id: 'pvp1', name: '실전 감각', desc: '함께 하는 토너먼트에서 플레이어를 이긴다.', bp: 200, done: s => n(s, 'pvpWins') >= 1 },
  { id: 'pvp10', name: '방 안의 강자', desc: '함께 하는 토너먼트에서 플레이어를 10번 이긴다.', bp: 600, done: s => n(s, 'pvpWins') >= 10 },
  { id: 'golden', name: '황금빛 행운', desc: '황금 뽑기 포켓몬이 있는 팀으로 한 판 이긴다.', bp: 200, done: s => n(s, 'goldenWins') >= 1 },
  { id: 'goldenTitle', name: '전설과 함께', desc: '황금 뽑기 포켓몬이 있는 팀으로 우승한다.', bp: 500, done: s => n(s, 'goldenTitles') >= 1 },
  { id: 'upgrade', name: '빛나는 순간', desc: '랜덤 강화에 성공한다.', bp: 150, done: s => n(s, 'upgradeHits') >= 1 },
  { id: 'upgradeTitle', name: '강화의 끝', desc: '랜덤 강화에 성공한 포켓몬이 있는 팀으로 우승한다.', bp: 400, done: s => n(s, 'upgradeTitles') >= 1 },
  { id: 'miss3', name: '오늘은 아닌가 봐', desc: '랜덤 강화에서 꽝을 세 번 뽑는다.', bp: 200, done: s => n(s, 'upgradeMisses') >= 3 },
  { id: 'heads', name: '앞면!', desc: '운명의 동전에서 앞면이 나온다.', bp: 100, done: s => n(s, 'heads') >= 1 },
  { id: 'tails5', name: '동전이 미워', desc: '운명의 동전에서 뒷면이 다섯 번 나온다.', bp: 300, done: s => n(s, 'tails') >= 5 },
  { id: 'swap', name: '그거 나 줘', desc: '증강 교체를 한다.', bp: 100, done: s => n(s, 'augSwaps') >= 1 },
  { id: 'prism', name: '무지갯빛 승리', desc: '프리즘 증강 3개 이상을 가진 채 우승한다.', bp: 500, done: s => n(s, 'prismTitles') >= 1 },
  { id: 'odd10', name: '기묘한 수집가', desc: '기묘한 조합 도감 10종.', bp: 300, done: (_s, meta) => Object.keys(meta.oddDex ?? {}).length >= 10 },
  { id: 'odd30', name: '기묘한 박물관', desc: '기묘한 조합 도감 30종.', bp: 800, done: (_s, meta) => Object.keys(meta.oddDex ?? {}).length >= 30 },
];

/** Count what happened and pay for every achievement now reached; returns the new ones. */
export function luckNote(meta: Meta, add: Partial<LuckStats>): LuckAch[] {
  const box = (meta.luckAch ??= { stats: {}, got: [] });
  for (const [k, v] of Object.entries(add) as [keyof LuckStats, number][]) box.stats[k] = (box.stats[k] ?? 0) + v;
  const got: LuckAch[] = [];
  for (const a of LUCK_ACH) {
    if (box.got.includes(a.id) || !a.done(box.stats, meta)) continue;
    box.got.push(a.id);
    addTp(meta, a.bp, 'ach');
    got.push(a);
  }
  return got;
}

/** What a won round adds (and a tournament, when it was the final). */
export function winStats(team: Mon[], augs: string[], title: boolean, opts: { doubles?: boolean; room?: boolean; pvp?: boolean } = {}): Partial<LuckStats> {
  const golden = team.some(m => m.golden), upgraded = team.some(m => m.upgraded);
  const out: Partial<LuckStats> = { wins: 1, goldenWins: golden ? 1 : 0, pvpWins: opts.pvp ? 1 : 0 };
  if (title) Object.assign(out, {
    titles: 1, doubleTitles: opts.doubles ? 1 : 0, roomTitles: opts.room ? 1 : 0, goldenTitles: golden ? 1 : 0,
    upgradeTitles: upgraded ? 1 : 0, prismTitles: augs.filter(k => k.endsWith(':3')).length >= 3 ? 1 : 0,
  });
  return out;
}
