// The Game Corner's table and arcade games (besides the slots), the pond and the Game Corner's game machines: each one pays TP.
// No daily caps (owner's call, 2026-12: `cap` is kept only as a note of the old numbers); practice rounds stay only for a
// round an old save left open as one (`free`). State: `meta.games`
// (today only; the newer day wins).
import type { Meta } from '../types';
import { addGp, roundGp } from './gpCore';
import { addTp } from '../tp';
import { noteStat } from '../stats';

export type GameId = 'voltorb' | 'memory' | 'race' | 'highlow' | 'holdem' | 'blackjack' | 'mahjong' | 'fishing' | 'wheel' | 'sicbo' | 'crash' | 'toto' | 'cafe' | 'tcg' | MachineGameId;
/** The Game Corner's 게임기 (free to play, pays by result; once the Smart Rotom's 게임 app): 피크로스, 셔플, 피카츄 배구, 포켓슬론. */
export type MachineGameId = 'picross' | 'shuffle' | 'pleague' | 'defense' | 'maze' | 'maze2' | 'auto' | 'volley' | 'athlon' | 'golf' | 'hide' | 'rhythm' | 'party' | QuizGameId;
/** The Game Corner's 퍼즐 게임기 (the right console; rules from pokequiz.app / cwrush.com, owner's call): free, pays by result. */
export type QuizGameId = 'pokepedia' | 'typespeed' | 'pokedoku' | 'pokepips' | 'shisen' | 'worddict' | 'sketch';
export interface GameInfo { id: GameId; name: string; icon: string; cap: number; note: string; machine?: true; quiz?: true }
/** cap = the old daily cap on TP won (no longer applied since 2026-12; kept for reports). */
export const GAMES: Record<GameId, GameInfo> = {
  voltorb: { id: 'voltorb', name: '볼토리 뒤집기', icon: '⚡', cap: 20000, note: '1·2·3 카드를 뒤집어 배수를 곱해 간다. 찌리리공을 뒤집으면 끝!' },
  memory: { id: 'memory', name: '짝 맞추기', icon: '🃏', cap: 12000, note: '뒤집힌 포켓몬 카드의 짝을 맞춘다. 덜 틀릴수록 상금이 크다.' },
  race: { id: 'race', name: '포켓몬 레이스', icon: '🏁', cap: 15000, note: '여러 경주장의 경주를 골라 마권(한 장 100 TP)을 산다. 배당은 모두가 건 금액에 따라 정해진다.' },
  highlow: { id: 'highlow', name: '도감 하이로우', icon: '📕', cap: 12000, note: '다음 포켓몬의 능력치가 더 높을지 낮을지 맞힌다. 맞힐수록 상금이 불어난다.' },
  holdem: { id: 'holdem', name: '텍사스 홀덤', icon: '♠', cap: 20000, note: '딜러와 1:1 리밋 홀덤. 칩을 들고 일어서면 TP로 바꿔 준다.' },
  blackjack: { id: 'blackjack', name: '블랙잭', icon: '🂡', cap: 15000, note: '21에 가깝게. 블랙잭은 1.5배, 더블다운·스플릿도 된다.' },
  mahjong: { id: 'mahjong', name: '마작', icon: '🀄', cap: 25000, note: '4인 리치 마작 한 판(동1국). 울기 없이 멘젠으로 겨룬다.' },
  wheel: { id: 'wheel', name: '몬스터볼 룰렛', icon: '🎡', cap: 15000, note: '볼이 멈출 칸을 맞힌다. 숫자 하나는 36배, 볼 종류(두 칸)는 18배, 줄은 3배, 빨강·파랑·홀짝·높낮이는 2배. 마스터볼(0)에 서면 바깥 베팅은 모두 진다.' },
  sicbo: { id: 'sicbo', name: '메타몽 주사위', icon: '🎲', cap: 15000, note: '메타몽이 변신한 주사위 3개의 결과를 맞힌다. 대·소는 2배(트리플이면 짐), 숫자는 나온 개수만큼, 합·더블·트리플은 배당표대로.' },
  crash: { id: 'crash', name: '기라티나 하강', icon: '🌀', cap: 15000, note: '배율이 최고 20배까지 오른다. 기라티나가 깨어진 세계로 빨려 들어가기 전에 회수하면 건 TP에 그 배율을 곱해 받는다.' },
  toto: { id: 'toto', name: '포켓몬 배틀 토토', icon: '🏆', cap: 25000, note: 'AI 트레이너 8명의 3대3 싱글 토너먼트. 우승자와 매 경기의 승자를 맞힌다. 배당은 팀 전력으로 정해지고, 원하는 경기는 관전할 수 있다.' },
  cafe: { id: 'cafe', name: '포켓몬 카페', icon: '☕', cap: 10000, note: '손님 포켓몬의 주문대로 재료를 쟁반에 담아 내준다. 빨리 낼수록, 성격이 좋아하는 맛의 열매를 올릴수록 팁이 크다. 싫어하는 맛은 팁이 깎인다.' },
  fishing: { id: 'fishing', name: '낚시', icon: '🎣', cap: 15000, note: '누르고 있다 떼서 멀리 던질수록 크고 귀한 포켓몬이 문다. 입질에 당긴 뒤, 초록 막대 안에 포켓몬을 붙잡아 게이지를 채운다. 보물도 가끔 걸린다.' },
  picross: { id: 'picross', name: '포켓몬 피크로스', icon: '🧩', cap: 15000, machine: true, note: '줄마다 적힌 숫자대로 칸을 칠해 숨은 포켓몬을 찾는다. 틀리게 칠하면 시간이 깎인다.' },
  shuffle: { id: 'shuffle', name: '포켓몬 셔플', icon: '🔷', cap: 15000, machine: true, note: '같은 포켓몬 3마리 이상을 줄 세워 상대를 공격한다. 남은 횟수 안에 쓰러뜨리면 클리어.' },
  pleague: { id: 'pleague', name: '포켓몬 퍼즐리그', icon: '🧩', cap: 0, machine: true, note: '올라오는 패널을 옆으로 바꿔 같은 타입 셋을 줄 세운다. 연쇄와 콤보로 상대에게 방해 블록을 보내자.' },
  defense: { id: 'defense', name: '포켓몬 타워 디펜스', icon: '🏰', cap: 0, machine: true, note: '분대를 꾸려 세 층을 지켜 내는 도전. 포지션마다 서는 칸과 닿는 곳이 달라요. 영입하고 승급시키고 소장품을 모아 우두머리를 막자.' },
  party: { id: 'party', name: '포켓몬 파티', icon: '🎉', cap: 0, machine: true, note: '포켓몬 넷이 말판을 돌며 리본을 모은다. 라운드마다 미니게임 26가지 가운데 하나! 말판은 여섯 곳, 친구와 최대 4명까지, 빈자리는 컴퓨터가 채운다.' },
  maze: { id: 'maze', name: '시공의 미궁', icon: '🌀', cap: 0, machine: true, note: '포켓몬이 되어 자유롭게 달리며 싸우는 실시간 로그라이트. 문에 걸린 보상을 골라 힘을 모으고 네 구역의 우두머리를 넘어서자. 둘이서도 할 수 있다.' },
  maze2: { id: 'maze2', name: '시공의 미궁 2.0 (베타)', icon: '🌄', cap: 0, machine: true, note: '포켓몬 셋이 한 팀이 되어 높낮이가 있는 입체 땅을 달리며 싸우는 새 미궁. 지금은 조작과 전투를 먼저 해 보는 베타 시험장이라 TP는 받지 않는다. PC 전용.' },
  auto: { id: 'auto', name: '포켓몬 오토배틀', icon: '♟️', cap: 0, machine: true, note: '판마다 뽑히는 타입의 포켓몬을 사서 길목에 세우고, 같은 포켓몬 셋으로 승급시키며 유대를 깨워 열두 라운드(빠른 판은 여섯 라운드)의 적을 막아 낸다. 싸움은 저절로 벌어진다.' },
  volley: { id: 'volley', name: '피카츄 배구', icon: '🏐', cap: 15000, machine: true, note: '피카츄끼리 배구 한 판. 공중에서 때리면 강스파이크! 먼저 10점을 내면 이긴다.' },
  athlon: { id: 'athlon', name: '포켓슬론', icon: '🏅', cap: 20000, machine: true, note: '박스 포켓몬 셋이 세 종목에 나간다. 능력치가 높을수록 유리하다.' },
  golf: { id: 'golf', name: '찌리리공 골프', icon: '⛳', cap: 0, machine: true, note: '찌리리공을 굴려 깃발 구멍에 넣는 미니 골프. 전용 골프장 27홀에서 화살표 발판, 모래, 물, 얼음, 길을 막는 포켓몬을 피해 적은 타수로!' },
  tcg: { id: 'tcg', name: '포켓몬 카드 배틀', icon: '🎴', cap: 0, note: '30장 덱으로 6점을 먼저 얻으면 이긴다. PP를 모아 기술을 쓰고, 기술의 타입으로 약점을 찌른다. 도전 상대 열둘, 봇전, 골라 뽑아 대전, 친구 대전!' },
  rhythm: { id: 'rhythm', name: '포켓몬 리듬 스테이지', icon: '🎵', cap: 0, machine: true, note: '음악에 맞춰 네 줄로 내려오는 노트를 누른다. 여든 곡에 난이도 셋! 박스 포켓몬이 무대에서 춤추고, 정확할수록 TP를 많이 받는다.' },
  hide: { id: 'hide', name: '메타몽 숨바꼭질', icon: '🫠', cap: 0, machine: true, note: '야외 지도의 물건과 포켓몬으로 변신한 메타몽을 술래가 되어 찾는다. 친구와 함께라면 숨는 쪽도 할 수 있다.' },
  pokepedia: { id: 'pokepedia', name: '포케피디아', icon: '🔎', cap: 0, machine: true, quiz: true, note: '가려진 도감 힌트를 골라 열며 정답 포켓몬을 맞힌다. 힌트와 추측을 적게 쓸수록 좋은 등급.' },
  typespeed: { id: 'typespeed', name: '상성 스피드 퀴즈', icon: '⚔', cap: 0, machine: true, quiz: true, note: '방어 포켓몬 20마리에게 가장 잘 듣는 공격 타입을 2.5초 안에 고른다.' },
  pokedoku: { id: 'pokedoku', name: '포케도쿠', icon: '🔢', cap: 0, machine: true, quiz: true, note: '이중 타입 포켓몬으로 칸을 채워 줄마다 타입이 겹치지 않게 만드는 타입 스도쿠.' },
  pokepips: { id: 'pokepips', name: '포케핍스', icon: '🁫', cap: 0, machine: true, quiz: true, note: '포켓몬 두 마리가 실린 도미노로 판을 채우며 영역마다 붙은 조건을 모두 만족시킨다.' },
  shisen: { id: 'shisen', name: '진화 사천성', icon: '🧬', cap: 0, machine: true, quiz: true, note: '진화 계통을 첫 모습부터 최종형까지, 진화 도구·통신교환 블록을 거쳐 한 번에 이어 지운다.' },
  worddict: { id: 'worddict', name: '포켓몬 사전', icon: '📖', cap: 0, machine: true, quiz: true, note: '포켓몬 이름·기술명 사전으로 단어를 교차해 잇는 러시, 이어 지우는 크러시, 초성퀴즈.' },
  sketch: { id: 'sketch', name: '루브도의 그림 맞히기', icon: '🎨', cap: 0, machine: true, quiz: true, note: '루브도의 붓질에 조금씩 드러나는 그림을 보고 어떤 포켓몬인지 맞힌다. 빨리 맞힐수록 점수가 높다.' },
};
/** 포켓몬 파티 is shown in the menus once all of it is made (docs/party.md) */
export const PARTY_OPEN = true;
/** 포켓몬 카드 배틀 (game/games/tcg/): whether the menus, the search and the achievements show it (it was shut from 2026-12-30's first version until this one). */
export const TCG_OPEN = true;
export const MACHINE_GAMES = (Object.keys(GAMES) as GameId[]).filter(id => GAMES[id].machine && !GAMES[id].quiz && (id !== 'party' || PARTY_OPEN)) as MachineGameId[];
export const QUIZ_GAMES = (Object.keys(GAMES) as GameId[]).filter(id => GAMES[id].quiz) as QuizGameId[];
/** Games chosen in one window (owner's call, 2026-12; ui/components/games/GamePick.tsx): the card counter's, the 퍼즐 게임기's 「퍼즐」 row. */
export const CARD_GAMES: readonly ('tcg' | 'blackjack' | 'holdem' | 'mahjong')[] = [...(TCG_OPEN ? ['tcg' as const] : []), 'blackjack', 'holdem', 'mahjong'];
export const PUZZLE_GAMES = ['picross', 'pokedoku', 'pokepips'] as const satisfies readonly GameId[];
export const inPick = (id: GameId) => ([...CARD_GAMES, ...PUZZLE_GAMES] as GameId[]).includes(id);
export const GAME_IDS = Object.keys(GAMES) as GameId[];

export const gameDay = () => new Date().toDateString();
/** seat: the round on the table right now and what it pays if it ends unplayed (the window closed, the page reloaded or
 * crashed). Kept in the save so a reload settles it (`settleSeat`, called when a game window or the town opens). */
export interface Seat { id: GameId; back: number; vf?: number } // vf: 볼토리 뒤집기's level if the board is left now
/** plays: rounds played today (a count only); free: a game whose open round is a practice round. */
export interface GamesSave { day: string; plays: Partial<Record<GameId, number>>; net: Partial<Record<GameId, number>>; vf?: number; seat?: Seat; free?: GameId; stake?: number /** what the open round has staked (a big win is counted net of it) */ }

/** Today's record (a fresh one when the day has turned; 볼토리 뒤집기's level carries over). */
export function gamesToday(meta: Meta): GamesSave {
  const g = meta.games;
  return g?.day === gameDay() ? g : { day: gameDay(), plays: {}, net: {}, vf: g?.vf, ...(g?.seat ? { seat: g.seat } : {}), ...(g?.free ? { free: g.free } : {}) };
}
const edit = (meta: Meta) => (meta.games = gamesToday(meta));

export const playsToday = (meta: Meta, id: GameId) => gamesToday(meta).plays[id] ?? 0;
/** TP this game can still pay out today. */
export const winLeft = (_meta: Meta, _id: GameId) => Infinity;   // no daily caps any more (owner's call, 2026-12)
/** The next round would be a practice round (today's cap is reached). */
export const practiceNow = (_meta: Meta, _id: GameId) => false;
/** The open (or last) round of this game is a practice round. */
export const isPractice = (meta: Meta, id: GameId) => meta.games?.free === id;
/** Why the game can't start now ('' = it can). A practice round stakes nothing, so it always can. */
export function blockedWhy(meta: Meta, id: GameId, stake = 0): string {
  if (!practiceNow(meta, id) && (meta.tp ?? 0) < stake) return 'TP가 모자라요.';
  return '';
}
/** Start a round: counts a play and takes the stake (none in a practice round). */
export function startPlay(meta: Meta, id: GameId, stake = 0) {
  const free = practiceNow(meta, id);
  const g = edit(meta);
  g.plays[id] = (g.plays[id] ?? 0) + 1;
  noteStat(meta, `play:${id}`);
  if (free) g.free = id; else if (g.free === id) delete g.free;
  if (stake && !free) { addTp(meta, -stake, id); g.net[id] = (g.net[id] ?? 0) - stake; }
  g.stake = free ? 0 : stake;
}
/** Take more TP in the middle of a round (a double, a split, a raise); a practice round takes nothing. */
export function stakeMore(meta: Meta, id: GameId, n: number): boolean {
  if (n <= 0 || isPractice(meta, id)) return true;
  if ((meta.tp ?? 0) < n) return false;
  const g = edit(meta);
  addTp(meta, -n, id); g.net[id] = (g.net[id] ?? 0) - n;
  g.stake = (g.stake ?? 0) + n;
  return true;
}
/** A round paying this much counts as a big win (업적). */
export const BIG_WIN = 5000;
/** Pay out (nothing for a practice round left open by an old save). Returns what was paid. */
export function payOut(meta: Meta, id: GameId, n: number): number {
  const g = edit(meta);
  const want = g.free === id ? 0 : Math.max(0, Math.round(n));
  const paid = want;
  if (paid) { addTp(meta, paid, id); g.net[id] = (g.net[id] ?? 0) + paid; }
  if (g.free !== id) addGp(meta, roundGp(id, g.stake ?? 0, paid));
  if (g.free !== id && n - (g.stake ?? 0) >= BIG_WIN) noteStat(meta, 'bigwin'); // won, not the stake coming back
  delete g.stake;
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
  if (!GAMES[s.id]) { if (s.back > 0) addTp(meta, s.back, 'gift'); return { id: s.id, paid: Math.max(0, s.back) }; } // a game that is gone (불가사의 던전): what its open round held comes back
  if (s.vf !== undefined) g.vf = s.vf;
  return { id: s.id, paid: s.back > 0 ? payOut(meta, s.id, s.back) : 0 };
}

/** A shuffled copy (Fisher-Yates). */
export function shuffle<T>(a: readonly T[], r: () => number = Math.random): T[] {
  const out = a.slice();
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
}
