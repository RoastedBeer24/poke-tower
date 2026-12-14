// The Game Corner's table and arcade games (besides the slots): each one pays TP, with a daily cap on plays and on
// the TP it can win (net: payouts minus stakes) in one day. State: `meta.games` (today only; the newer day wins).
import type { Meta } from '../types';
import { addTp } from '../tp';

export type GameId = 'voltorb' | 'memory' | 'race' | 'highlow' | 'holdem' | 'blackjack' | 'mahjong' | 'fishing' | PhoneGameId;
/** The Smart Rotom's 게임 app (free to play, pays by result): 피크로스, 셔플, 피카츄 배구, 포켓슬론. */
export type PhoneGameId = 'picross' | 'shuffle' | 'volley' | 'athlon';
export interface GameInfo { id: GameId; name: string; icon: string; plays: number; cap: number; note: string; phone?: true }
/** plays = rounds a day (a 홀덤 table counts once per sit-down); cap = most TP it can win a day. */
export const GAMES: Record<GameId, GameInfo> = {
  voltorb: { id: 'voltorb', name: '볼토리 뒤집기', icon: '⚡', plays: 12, cap: 2000, note: '1·2·3 카드를 뒤집어 배수를 곱해 간다. 찌리리공을 뒤집으면 끝!' },
  memory: { id: 'memory', name: '짝 맞추기', icon: '🃏', plays: 6, cap: 1200, note: '뒤집힌 포켓몬 카드의 짝을 맞춘다. 덜 틀릴수록 상금이 크다.' },
  race: { id: 'race', name: '포켓몬 레이스', icon: '🏁', plays: 20, cap: 1500, note: '달리는 포켓몬 다섯 마리 중 1등을 맞힌다. 배당은 출발 전에 정해진다.' },
  highlow: { id: 'highlow', name: '도감 하이로우', icon: '📕', plays: 10, cap: 1200, note: '다음 포켓몬의 능력치가 더 높을지 낮을지 맞힌다. 맞힐수록 상금이 불어난다.' },
  holdem: { id: 'holdem', name: '텍사스 홀덤', icon: '♠', plays: 4, cap: 2000, note: '딜러와 1:1 리밋 홀덤. 칩을 들고 일어서면 TP로 바꿔 준다.' },
  blackjack: { id: 'blackjack', name: '블랙잭', icon: '🂡', plays: 30, cap: 1500, note: '21에 가깝게. 블랙잭은 1.5배, 더블다운·스플릿도 된다.' },
  mahjong: { id: 'mahjong', name: '마작', icon: '🀄', plays: 6, cap: 2500, note: '4인 리치 마작 한 판(동1국). 울기 없이 멘젠으로 겨룬다.' },
  fishing: { id: 'fishing', name: '낚시', icon: '🎣', plays: 25, cap: 1500, note: '찌가 흔들리면 바로 당기고, 게이지 안에 포켓몬을 붙잡아 줄을 감는다. 클수록 TP를 더 준다.' },
  picross: { id: 'picross', name: '포켓몬 피크로스', icon: '🧩', plays: 8, cap: 1500, phone: true, note: '줄마다 적힌 숫자대로 칸을 칠해 숨은 포켓몬을 찾는다. 틀리게 칠하면 시간이 깎인다.' },
  shuffle: { id: 'shuffle', name: '포켓몬 셔플', icon: '🔷', plays: 10, cap: 1500, phone: true, note: '같은 포켓몬 3마리 이상을 줄 세워 상대를 공격한다. 남은 횟수 안에 쓰러뜨리면 클리어.' },
  volley: { id: 'volley', name: '피카츄 배구', icon: '🏐', plays: 8, cap: 1500, phone: true, note: '피카츄끼리 배구 한 판. 공중에서 때리면 강스파이크! 먼저 15점을 내면 이긴다.' },
  athlon: { id: 'athlon', name: '포켓슬론', icon: '🏅', plays: 6, cap: 2000, phone: true, note: '박스 포켓몬 셋이 세 종목에 나간다. 능력치가 높을수록 유리하다.' },
};
export const PHONE_GAMES = (Object.keys(GAMES) as GameId[]).filter(id => GAMES[id].phone) as PhoneGameId[];
export const GAME_IDS = Object.keys(GAMES) as GameId[];

export const gameDay = () => new Date().toDateString();
/** seat: the round on the table right now and what it pays if it ends unplayed (the window closed, the page reloaded or
 * crashed). Kept in the save so a reload settles it (`settleSeat`, called when a game window or the town opens). */
export interface Seat { id: GameId; back: number; vf?: number } // vf: 볼토리 뒤집기's level if the board is left now
export interface GamesSave { day: string; plays: Partial<Record<GameId, number>>; net: Partial<Record<GameId, number>>; vf?: number; seat?: Seat }

/** Today's record (a fresh one when the day has turned; 볼토리 뒤집기's level carries over). */
export function gamesToday(meta: Meta): GamesSave {
  const g = meta.games;
  return g?.day === gameDay() ? g : { day: gameDay(), plays: {}, net: {}, vf: g?.vf, ...(g?.seat ? { seat: g.seat } : {}) };
}
const edit = (meta: Meta) => (meta.games = gamesToday(meta));

export const playsLeft = (meta: Meta, id: GameId) => Math.max(0, GAMES[id].plays - (gamesToday(meta).plays[id] ?? 0));
/** TP this game can still pay out today. */
export const winLeft = (meta: Meta, id: GameId) => Math.max(0, GAMES[id].cap - (gamesToday(meta).net[id] ?? 0));
/** Why the game can't start now ('' = it can). */
export function blockedWhy(meta: Meta, id: GameId, stake = 0): string {
  if (!playsLeft(meta, id)) return '오늘은 더 할 수 없어요. 내일 또 오세요!';
  if (!winLeft(meta, id)) return '오늘 이 게임으로 벌 수 있는 TP를 다 벌었어요. 내일 또 오세요!';
  if ((meta.tp ?? 0) < stake) return 'TP가 모자라요.';
  return '';
}
/** Start a round: counts a play and takes the stake. */
export function startPlay(meta: Meta, id: GameId, stake = 0) {
  const g = edit(meta);
  g.plays[id] = (g.plays[id] ?? 0) + 1;
  if (stake) { addTp(meta, -stake, id); g.net[id] = (g.net[id] ?? 0) - stake; }
}
/** Take more TP in the middle of a round (a double, a split, a raise). */
export function stakeMore(meta: Meta, id: GameId, n: number): boolean {
  if (n <= 0) return true;
  if ((meta.tp ?? 0) < n) return false;
  const g = edit(meta);
  addTp(meta, -n, id); g.net[id] = (g.net[id] ?? 0) - n;
  return true;
}
/** Pay out (cut so that today's net never passes the cap). Returns what was paid. */
export function payOut(meta: Meta, id: GameId, n: number): number {
  const g = edit(meta);
  const paid = Math.max(0, Math.min(Math.round(n), GAMES[id].cap - (g.net[id] ?? 0)));
  if (paid) { addTp(meta, paid, id); g.net[id] = (g.net[id] ?? 0) + paid; }
  if (g.seat?.id === id) delete g.seat;
  return paid;
}
/** Note what the open round pays if it ends unplayed (null: no round open). */
export function setSeat(meta: Meta, id: GameId, back: number | null, vf?: number) {
  const cur = meta.games?.seat;
  if (back === null ? cur?.id !== id : cur?.id === id && cur.back === back && cur.vf === vf) return;
  const g = edit(meta);
  if (back === null) delete g.seat; else g.seat = { id, back: Math.max(0, Math.round(back)), ...(vf !== undefined ? { vf } : {}) };
}
/** Settle a round left open: pay what it was worth. */
export function settleSeat(meta: Meta): { id: GameId; paid: number } | null {
  const s = meta.games?.seat;
  if (!s) return null;
  const g = edit(meta);
  delete g.seat;
  if (s.vf !== undefined) g.vf = s.vf;
  return { id: s.id, paid: s.back > 0 ? payOut(meta, s.id, s.back) : 0 };
}

/** A shuffled copy (Fisher-Yates). */
export function shuffle<T>(a: readonly T[], r: () => number = Math.random): T[] {
  const out = a.slice();
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
}
