// 야외 지도 (owner's picks 19 / 22): the outdoor places as a small schematic for the Smart Rotom's 지도 app: where each one
// sits (col / row on a grid), which ones it leads to, and its name. A new outdoor map = one more entry here.
import { WILD_PLACE_NAME, type WildPlace } from './townLife';

export interface MapNode { key: string; name: string; col: number; row: number; links: string[]; icon: string; wild?: WildPlace; note?: string }
export const WORLD: MapNode[] = [
  { key: 'mauville', name: '타워 광장', col: 1, row: 1, links: ['asdal/beach', 'asdal/underground', 'asdal/forest'], icon: '🏙️', wild: 'mauville', note: '포켓몬 타워 · 게임코너 · 노점 거리' },
  { key: 'asdal/beach', name: '물빛 해변', col: 0, row: 1, links: ['mauville'], icon: '🏖️', wild: 'asdal/beach', note: '낚시의 집 · 호수 · 강 · 바다' },
  { key: 'asdal/underground', name: '지하 발굴장', col: 1, row: 2, links: ['mauville'], icon: '⛏️', wild: 'asdal/underground', note: '광맥 · 발굴 벽 · 깊은 균열' },
  { key: 'asdal/forest', name: '초록 숲길', col: 2, row: 1, links: ['mauville', 'asdal/volcano', 'asdal/desert', 'asdal/swamp'], icon: '🌲', wild: 'asdal/forest' },
  { key: 'asdal/volcano', name: '불꽃산 기슭', col: 2, row: 0, links: ['asdal/forest', 'asdal/snowfield'], icon: '🌋', wild: 'asdal/volcano' },
  { key: 'asdal/icecave', name: '얼음 동굴', col: 0, row: 0, links: ['asdal/snowfield'], icon: '🧊', wild: 'asdal/icecave', note: '설원 북쪽 · 미끄러운 얼음 퍼즐 · 깊은 곳의 보물' },
  { key: 'asdal/snowfield', name: '은빛 설원', col: 1, row: 0, links: ['asdal/volcano', 'asdal/icecave'], icon: '❄️', wild: 'asdal/snowfield', note: '불꽃산 서쪽 고원 · 얼어붙은 호수' },
  { key: 'asdal/desert', name: '모래바람 사막', col: 3, row: 1, links: ['asdal/forest', 'asdal/ruins'], icon: '🏜️', wild: 'asdal/desert' },
  { key: 'asdal/swamp', name: '안개 늪지', col: 2, row: 2, links: ['asdal/forest'], icon: '🐸', wild: 'asdal/swamp' },
  { key: 'asdal/ruins', name: '고대 유적', col: 3, row: 0, links: ['asdal/desert', 'asdal/skypillar'], icon: '🏛️', wild: 'asdal/ruins', note: '사막 북동쪽 바위산의 입구' },
  { key: 'asdal/skypillar', name: '하늘기둥 정상', col: 4, row: 0, links: ['asdal/ruins'], icon: '🗼', wild: 'asdal/skypillar', note: '유적 안쪽 돌문 너머' },
];
export const nodeOf = (key: string) => WORLD.find(n => n.key === key);
/** The outdoor place a map belongs to (indoor rooms of the plaza count as the plaza). */
export function placeOfMap(key: string): MapNode | undefined {
  const n = nodeOf(key);
  if (n) return n;
  if (['towerlobby', 'mart', 'corner', 'house1', 'asdal/smithy'].includes(key)) return nodeOf('mauville');
  if (key === 'asdal/fishhouse') return nodeOf('asdal/beach');
  return undefined;
}
export const placeName = (w: WildPlace) => WILD_PLACE_NAME[w];
