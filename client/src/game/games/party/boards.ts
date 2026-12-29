// The boards of 포켓몬 파티: their spaces (data/partyboards.json, written by tools/pixtown/party/boards.mjs, which the stages are drawn from too) and each board's own rule. Pure: everything a rule remembers is in `m.b`.
import data from '../../../data/partyboards.json';
import { mixed, pick, range, rnd } from './core';
import type { Match } from './match';

/** coin +3, loss -3, item, event, duel, dare, start */
export type SpaceKind = 'coin' | 'loss' | 'item' | 'event' | 'duel' | 'dare' | 'start';
export interface Space { x: number; y: number; z: number; k: SpaceKind; to: number[]; from: number[]; /** what the board's rule knows it as */ tag?: string; /** the shop may stand here */ shop?: boolean; /** where it stands then */ at?: [number, number]; /** another space this one goes with (lava: where one flees to; ice: the shore) */ to2?: number }
export interface BoardDef { id: BoardId; name: string; note: string; rule: string[]; spaces: Space[]; start: number; cam: [number, number, number, number]; /** edges that may be shut: [from, to, which] */ gates: [number, number, number][] }
export type BoardId = 'plaza' | 'volcano' | 'plant' | 'lake' | 'sea' | 'pillar';
type Raw = { spaces: { x: number; y: number; z?: number; k: SpaceKind; to: number[]; tag?: string; shop?: number; at?: [number, number]; to2?: number }[]; start: number; cam: [number, number, number, number]; gates?: [number, number, number][] };
const TEXT: [BoardId, string, string, string[]][] = [
  ['plaza', '타워 광장 축제', '시장 지름길이 라운드마다 열리고 닫혀요.', ['시장의 지름길 세 곳 가운데 하나는 노점이 막고 있어요.', '라운드가 끝날 때마다 노점이 옮겨 가서 막힌 길이 바뀌어요.']],
  ['volcano', '불꽃산', '3라운드마다 용암이 아랫길을 덮쳐요.', ['아랫길에는 코인 칸이 많지만 3라운드마다 용암이 차올라요.', '한 라운드 전에 땅이 붉게 빛나며 알려 줘요. 그때 아랫길에 있으면 코인 절반을 잃고 윗길로 올라가요.']],
  ['plant', '뉴보라 발전소', '빔 색을 바꿔 길을 열고 닫아요.', ['파란 빔과 초록 빔 가운데 켜진 색의 길은 지나갈 수 없어요.', '스위치 칸을 지나가면 켜진 색이 바뀌어요.']],
  ['lake', '얼어붙은 호수', '얼음 칸에서는 더 미끄러지고, 금이 가면 깨져요.', ['얼음 칸에 멈추면 두 칸 더 미끄러져요.', '얼음 칸은 네 번 밟히면 깨져요. 그 위에 있던 포켓몬은 코인 3개를 잃고 가까운 물가로 가요.']],
  ['sea', '해저', '해류가 라운드마다 말을 실어 날라요.', ['라운드가 끝나면 해류 칸에 있는 포켓몬은 화살표 방향으로 두 칸 떠내려가요.', '해류는 두 라운드마다 방향이 바뀌어요.']],
  ['pillar', '하늘기둥', '위로만 올라가요. 꼭대기에서는 리본이 반값이에요.', ['꼭대기에 닿으면 리본을 가게의 반값에 하나 받고 출발점으로 내려와요. 코인이 모자라면 코인 8개를 받아요.', '바람 칸에 멈추면 아래로 날려 가요.']],
];
export const BOARDS: Record<BoardId, BoardDef> = Object.fromEntries(TEXT.map(([id, name, note, rule]) => { const r = (data as unknown as Record<string, Raw>)[id]; const spaces: Space[] = (r?.spaces ?? []).map(s => ({ ...s, z: s.z ?? 0, shop: !!s.shop, from: [] })); spaces.forEach((s, i) => { if (s.tag !== 'top') s.to.forEach(t => spaces[t]!.from.push(i)); }); return [id, { id, name, note, rule, spaces, start: r?.start ?? 0, cam: r?.cam ?? [0, 0, 400, 300], gates: r?.gates ?? [] }]; })) as Record<BoardId, BoardDef>;
export const BOARD_IDS = TEXT.map(t => t[0]).filter(id => BOARDS[id].spaces.length > 0);
export const boardOf = (m: { board: BoardId }) => BOARDS[m.board];

/** what a board's rule remembers; numbers only */
export type BoardState = Record<string, number | number[]>;
const n = (m: Match, k: string) => (m.b[k] as number) ?? 0;
/** how many spaces from one to another on the open ways (a big number: no way) */
export function away(m: Match, from: number, to: number): number { const B = boardOf(m), seen = new Map([[from, 0]]), q = [from]; while (q.length) { const a = q.shift()!, d = seen.get(a)!; if (a === to) return d; for (const t of ways(m, a)) if (!seen.has(t)) { seen.set(t, d + 1); q.push(t); } } void B; return 999; }
/** where one can go on to from a space */
export function ways(m: Match, at: number): number[] { const B = boardOf(m), all = B.spaces[at]!.to, l = all.filter(t => !B.gates.some(([a, b, g]) => a === at && b === t && shut(m, g))); return l.length ? l : all; }
export const shut = (m: Match, gate: number) => (m.board === 'plaza' ? n(m, 'shut') === gate : m.board === 'plant' ? n(m, 'on') === gate : false);

export interface BoardRule {
  init?: (m: Match) => void;
  /** a piece comes onto a space (walking) */ enter?: (m: Match, k: number, sp: number) => void;
  /** it stopped there: more steps to go by itself (ice) */ slide?: (m: Match, k: number, sp: number) => number;
  /** an event space */ event: (m: Match, k: number) => void;
  /** a round is over, before the minigame's coins */ round?: (m: Match) => void;
}
type Do = { tell: (m: Match, ...e: [string, ...(number | string)[]]) => void; coins: (m: Match, k: number, n: number, why?: string) => void; put: (m: Match, k: number, sp: number, how: string) => void; give: (m: Match, k: number, id: string) => boolean; /** any item that may turn up in this match */ item: (m: Match) => string; /** what the summit's ribbon costs */ top: (m: Match) => number };
/** the rules, with the match's own hands handed in (match.ts) */
export function boardRules(d: Do): Record<BoardId, BoardRule> {
  const { tell, coins, put, give } = d, others = (m: Match, k: number) => m.p.map((_, i) => i).filter(i => i !== k), someItem = (m: Match) => d.item(m);
  const back = (m: Match, _k: number, sp: number) => { const B = boardOf(m), f = B.spaces[sp]!.from; return f.length ? f[Math.floor(rnd(m) * f.length)]! : sp; };
  /** a few steps before the shop */ const nearShop = (m: Match, k: number, by: number) => { let s = m.shop; for (let i = 0; i < by; i++) s = back(m, k, s); return s; };
  return {
    plaza: { init: m => { m.b.shut = Math.floor(rnd(m) * 3); },
      event: (m, k) => { const w = Math.floor(rnd(m) * 4); if (w === 0) { tell(m, 'say', k, '축제 추첨에 당첨됐어요!'); coins(m, k, 8); } else if (w === 1) { tell(m, 'say', k, '축제 손수레를 얻어 타고 리본 가게 앞으로 가요!'); put(m, k, nearShop(m, k, 3), 'ride'); } else if (w === 2) { tell(m, 'say', k, '노점에서 도구를 하나 받았어요!'); if (!give(m, k, someItem(m))) coins(m, k, 5); } else { tell(m, 'say', k, '축제 북소리에 모두가 코인을 받아요!'); m.p.forEach((_, i) => coins(m, i, i === k ? 5 : 2)); } },
      round: m => { m.b.shut = (n(m, 'shut') + 1 + Math.floor(rnd(m) * 2)) % 3; tell(m, 'gate', n(m, 'shut')); } },
    volcano: { event: (m, k) => { const w = Math.floor(rnd(m) * 3); if (w === 0) { tell(m, 'say', k, '온천물이 솟았어요. 개운해져서 나쁜 효과가 모두 사라져요!'); m.p[k]!.fx = {}; coins(m, k, 5); } else if (w === 1) { const o = pick(m, others(m, k)); tell(m, 'say', k, '화산재가 날아가 한 명을 덮쳐요!'); tell(m, 'ash', o); coins(m, o, -5); coins(m, k, 3); } else { tell(m, 'say', k, '뜨거운 김이 뿜어져 앞으로 날아가요!'); let s = m.p[k]!.at; for (let i = 0; i < 4; i++) s = ways(m, s)[0]!; put(m, k, s, 'fly'); } },
      round: m => { if (m.round % 3 !== 0) { if (m.round % 3 === 2 && m.round < m.rounds) { m.b.hot = 1; tell(m, 'hot'); } return; } const B = boardOf(m); m.b.hot = 0; tell(m, 'lava'); m.p.forEach((p, k) => { const s = B.spaces[p.at]!; if (s.tag === 'low') { coins(m, k, -Math.ceil(p.coins / 2), 'lava'); put(m, k, s.to2 ?? B.start, 'fly'); } }); } },
    plant: { init: m => { m.b.on = 0; }, enter: (m, _k, sp) => { if (boardOf(m).spaces[sp]!.tag === 'button') { m.b.on = 1 - n(m, 'on'); tell(m, 'beam', n(m, 'on')); } },
      event: (m, k) => { const w = Math.floor(rnd(m) * 3), B = boardOf(m); if (w === 0) { tell(m, 'say', k, '전선을 타고 다른 콘센트로 순식간에 이동해요!'); put(m, k, pick(m, B.spaces.flatMap((s, i) => (s.k === 'event' && i !== m.p[k]!.at ? [i] : []))), 'zap'); } else if (w === 1) { tell(m, 'say', k, '남은 전기를 모아 팔았어요!'); coins(m, k, 7); } else { tell(m, 'say', k, '찌릿! 정전기가 모두에게 튀었어요!'); others(m, k).forEach(i => coins(m, i, -3)); coins(m, k, 3); } } },
    lake: { init: m => { m.b.crack = boardOf(m).spaces.map(() => 0); },
      enter: (m, k, sp) => { const s = boardOf(m).spaces[sp]!; if (s.tag !== 'ice') return; const c = m.b.crack as number[]; c[sp] = c[sp]! + 1; tell(m, 'crack', sp, c[sp]!); void k; },
      slide: (m, _k, sp) => (boardOf(m).spaces[sp]!.tag === 'ice' ? 2 : 0),
      event: (m, k) => { const w = Math.floor(rnd(m) * 3); if (w === 0) { tell(m, 'say', k, '얼음 구멍에서 반짝이는 것을 낚았어요!'); if (rnd(m) < 0.5 || !give(m, k, someItem(m))) coins(m, k, 7); } else if (w === 1) { tell(m, 'say', k, '눈보라가 불어 모두의 순서와 자리가 뒤섞여요!'); const at = mixed(m, m.p.map(p => p.at)); m.p.forEach((_, i) => put(m, i, at[i]!, 'wind')); } else { tell(m, 'say', k, '썰매를 타고 신나게 미끄러져요!'); let s = m.p[k]!.at; for (let i = 0; i < 5; i++) s = ways(m, s)[0]!; put(m, k, s, 'ride'); } } },
    sea: { init: m => { m.b.dir = 1; },
      event: (m, k) => { const w = Math.floor(rnd(m) * 3); if (w === 0) { const o = pick(m, others(m, k)), a = m.p[k]!.at, b = m.p[o]!.at; tell(m, 'say', k, '소용돌이에 휘말려 자리가 바뀌어요!'); put(m, k, b, 'whirl'); put(m, o, a, 'whirl'); } else if (w === 1) { tell(m, 'say', k, '커다란 조개 안에 진주가 들어 있어요!'); coins(m, k, Math.round(range(m, 5, 10))); } else { tell(m, 'say', k, '거품을 타고 리본 가게 쪽으로 떠올라요!'); put(m, k, nearShop(m, k, 2), 'fly'); } },
      round: m => { const B = boardOf(m); tell(m, 'flow', n(m, 'dir')); m.p.forEach((p, k) => { if (B.spaces[p.at]!.tag !== 'flow') return; let s = p.at; for (let i = 0; i < 2; i++) { const l = n(m, 'dir') > 0 ? ways(m, s) : B.spaces[s]!.from; if (l.length) s = l[0]!; } put(m, k, s, 'drift'); }); if (m.round % 2 === 0) { m.b.dir = -n(m, 'dir'); tell(m, 'turnflow', n(m, 'dir')); } } },
    pillar: { event: (m, k) => { const by = 3 + Math.floor(rnd(m) * 4); tell(m, 'say', k, '세찬 바람에 아래로 날려 가요!'); let s = m.p[k]!.at; for (let i = 0; i < by; i++) s = back(m, k, s); put(m, k, s, 'wind'); coins(m, k, 4); },
      enter: (m, k, sp) => { const B = boardOf(m); if (B.spaces[sp]!.tag !== 'top') return; const v = d.top(m); if (m.p[k]!.coins >= v) { tell(m, 'say', k, `꼭대기에 도착해서 코인 ${v}개로 리본을 받았어요!`); coins(m, k, -v, 'top'); m.p[k]!.rib++; tell(m, 'ribbon', k, m.p[k]!.rib, 0); } else { tell(m, 'say', k, '꼭대기에 도착했지만 코인이 모자라요. 대신 코인 8개를 받았어요!'); coins(m, k, 8); } put(m, k, B.start, 'fly'); } },
  };
}
