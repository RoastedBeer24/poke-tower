// 빠른 검색's places inside places: the town's counters and rooms, and the tile in front of each game (tests/quickSearch.test.ts
// checks that every tile can be stood on: move an entry here when its machine or counter moves in TownLobby).
import { CARD_GAMES, GAMES, PUZZLE_GAMES, type GameId } from './games/common';
import { STALLS } from './bazaar';
import { HOME_NODE } from './worldMap';

export type At = { x: number; y: number; dir: 'up' | 'down' | 'left' | 'right' };
/** Counters and rooms of the town (map, tile to stand on): reached by taxi to the place they stand in. */
const P = 18;   // the plaza's padding
export const SPOTS: { id: string; icon: string; name: string; note: string; also?: string; map: string; at?: At }[] = [
  { id: 'climb', icon: '🗼', name: '탑 등반 창구', note: '포켓몬 타워 로비', also: '포켓몬타워 증강등반 협동', map: 'towerlobby', at: { x: 13, y: 5, dir: 'up' } },
  { id: 'tower', icon: '⚔', name: '배틀타워 · 배틀하우스 창구', note: '포켓몬 타워 로비', also: '연승 배틀하우스 멀티', map: 'towerlobby', at: { x: 3, y: 5, dir: 'up' } },
  { id: 'factory', icon: '⚔', name: '배틀팩토리 · 배틀룰렛 창구', note: '포켓몬 타워 로비', also: '대여 배틀룰렛', map: 'towerlobby', at: { x: 7, y: 5, dir: 'up' } },
  { id: 'luck', icon: '🎲', name: '운빨 대전 · 하나의 난관 · 월드 토너먼트 창구', note: '포켓몬 타워 로비', also: '완전운빨대전 하나의난관 월드토너먼트 pwt', map: 'towerlobby', at: { x: 19, y: 5, dir: 'up' } },
  { id: 'legend', icon: '🌋', name: '전설 보스전 연습', note: '포켓몬 타워 로비 · 전설 연구가', also: '보스 전설 환상 울트라비스트 패러독스 연구가 그란돈 가이오가 뮤츠', map: 'towerlobby', at: { x: 20, y: 10, dir: 'up' } },
  { id: 'scout', icon: '🔭', name: '스카우트', note: '포켓몬 타워 로비 · 오늘의 후보', also: '영입 티켓', map: 'towerlobby', at: { x: 23, y: 5, dir: 'up' } },
  { id: 'corner', icon: '🎰', name: '게임코너', note: '광장 서쪽 · 슬롯 · 게임기 · 테이블', also: '도박 슬롯머신', map: 'corner' },
  { id: 'prizes', icon: '🎁', name: '경품 교환소', note: '게임코너 · GP와 캡슐 머신', also: '게임포인트 gp 캡슐 뽑기 인형', map: 'corner', at: { x: 18, y: 4, dir: 'up' } },
  { id: 'pcbshop', icon: '🎴', name: 'PCB 상점', note: '게임코너 카드 카운터 · 포켓몬 카드 배틀의 「PCB 상점」 탭', also: '카드상점 카드뒷면 대전판 주사위 이름표 카드꾸미기 카드가루', map: 'corner', at: { x: 14, y: 4, dir: 'up' } },
  { id: 'quiz', icon: '❓', name: '포켓몬 퀴즈', note: '도감 연구소', also: '도감연구소', map: 'house1', at: { x: 10, y: 6, dir: 'up' } },
  { id: 'smithy', icon: '⚒️', name: '타워 대장간', note: '광장 남동쪽 · 대장일 · 의뢰 · 판매', also: '제작 단조', map: 'asdal/smithy' },
  { id: 'mart', icon: '🏪', name: '프렌들리숍', note: '광장 동쪽 큰길', also: '상점 마트', map: 'mart' },
  { id: 'bikeshop', icon: '🚲', name: '자전거 가게', note: '광장 남동쪽', also: '마하자전거 더트자전거', map: 'bikeshop' },
  { id: 'fishhouse', icon: '🎣', name: '낚시의 집', note: '물빛 해변 · 낚싯대 · 미끼 · 낚시 도구', also: '낚시 낚싯대 미끼', map: 'asdal/fishhouse' },
  { id: 'spa', icon: '♨️', name: '화산 온천', note: '불꽃산 기슭', also: '목욕 친밀도', map: 'asdal/volcano' },
  ...STALLS.map(s => ({ id: `stall:${s.id}`, icon: '⛺', name: s.name, note: '광장 노점 거리', also: s.id === 'tools' ? '곡괭이 괭이 물뿌리개 낫 볼 몬스터볼' : s.id === 'garden' ? '씨앗 비료' : undefined, map: 'mauville', at: { x: s.at[0] + s.stand + P, y: s.at[1] + s.h + P, dir: 'up' as const } })),
];
const at = (x: number, y: number, dir: At['dir']): At => ({ x, y, dir });
/** Where each game of the Game Corner is played (the tile in front of its machine or table). */
export const gameSpot = (id: GameId): { map: string; at?: At; where: string } => {
  const g = GAMES[id];
  if (id === 'cafe') return { map: HOME_NODE.key, where: '마이 하우스의 부엌' };
  if (id === 'fishing') return { map: 'asdal/beach', where: '물빛 해변의 물가' };
  if (g.quiz || (PUZZLE_GAMES as readonly GameId[]).includes(id)) return { map: 'corner', at: at(2, 3, 'up'), where: '게임코너 퍼즐 게임기' };
  if (g.machine) return { map: 'corner', at: at(1, 3, 'up'), where: '게임코너 게임기' };
  if (id === 'toto') return { map: 'corner', at: at(11, 4, 'up'), where: '게임코너 배틀 토토 창구' };
  if ((CARD_GAMES as readonly GameId[]).includes(id)) return { map: 'corner', at: at(14, 4, 'up'), where: '게임코너 카드 카운터' };
  if (id === 'wheel') return { map: 'corner', at: at(16, 9, 'up'), where: '게임코너 룰렛 테이블' };
  if (id === 'sicbo') return { map: 'corner', at: at(21, 9, 'up'), where: '게임코너 주사위 테이블' };
  return { map: 'corner', at: at(5, 3, 'up'), where: '게임코너 오락기' };
};
