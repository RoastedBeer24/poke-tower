// 야외 지도 (owner's picks 19 / 22): the outdoor places as a small schematic for the Smart Rotom's 지도 app: where each one
// sits (col / row on a grid), which ones it leads to, and its name. A new outdoor map = one more entry here.
import { FARM_MAP } from './farm/flag';
import { WILD_PLACE_NAME, type WildPlace } from './townLife';

export interface MapNode { key: string; name: string; col: number; row: number; links: string[]; icon: string; wild?: WildPlace; note?: string }
export const WORLD: MapNode[] = [
  { key: 'mauville', name: '타워 광장', col: 1, row: 1, links: ['asdal/beach', 'asdal/underground', 'asdal/forest'], icon: '🏙️', wild: 'mauville', note: '포켓몬 타워 · 게임코너 · 노점 거리' },
  { key: 'asdal/beach', name: '물빛 해변', col: 0, row: 1, links: ['mauville', 'asdal/island', 'asdal/seafloor'], icon: '🏖️', wild: 'asdal/beach', note: '낚시의 집 · 호수 · 강 · 바다 · 라프라스 연락선' },
  { key: 'asdal/island', name: '외딴 섬', col: 0, row: 2, links: ['asdal/beach', 'asdal/seafloor'], icon: '🏝️', wild: 'asdal/island', note: '라프라스 연락선으로 건너는 남쪽 섬 · 석호 · 바다낚시' },
  { key: 'asdal/underground', name: '지하 발굴장', col: 1, row: 2, links: ['mauville', 'asdal/newmauville'], icon: '⛏️', wild: 'asdal/underground', note: '광맥 · 발굴 벽 · 깊은 균열' },
  { key: 'asdal/newmauville', name: '뉴보라 발전소', col: 3, row: 3, links: ['asdal/underground'], icon: '⚡', wild: 'asdal/newmauville', note: '발굴장 동쪽 사다리 아래 · 색 버튼으로 여닫는 전기 문 · 전기와 강철 포켓몬' },
  { key: 'asdal/forest', name: '초록 숲길', col: 2, row: 1, links: ['mauville', 'asdal/volcano', 'asdal/desert', 'asdal/swamp', 'asdal/moonwood'], icon: '🌲', wild: 'asdal/forest' },
  { key: 'asdal/moonwood', name: '달빛 숲', col: 3, row: 2, links: ['asdal/forest'], icon: '🌙', wild: 'asdal/moonwood', note: '숲길 북동쪽 · 밤에만 길이 열린다 · 보름달 밤의 손님' },
  { key: 'asdal/volcano', name: '불꽃산 기슭', col: 2, row: 0, links: ['asdal/forest', 'asdal/snowfield'], icon: '🌋', wild: 'asdal/volcano' },
  { key: 'asdal/icecave', name: '얼음 동굴', col: 0, row: 0, links: ['asdal/snowfield'], icon: '🧊', wild: 'asdal/icecave', note: '설원 북쪽 · 미끄러운 얼음 퍼즐 · 깊은 곳의 보물' },
  { key: 'asdal/snowfield', name: '은빛 설원', col: 1, row: 0, links: ['asdal/volcano', 'asdal/icecave'], icon: '❄️', wild: 'asdal/snowfield', note: '불꽃산 서쪽 고원 · 얼어붙은 호수' },
  { key: 'asdal/desert', name: '모래바람 사막', col: 3, row: 1, links: ['asdal/forest', 'asdal/ruins'], icon: '🏜️', wild: 'asdal/desert' },
  { key: 'asdal/swamp', name: '안개 늪지', col: 2, row: 2, links: ['asdal/forest', 'asdal/flowerhill'], icon: '🐸', wild: 'asdal/swamp' },
  { key: 'asdal/flowerhill', name: '꽃밭 언덕', col: 2, row: 3, links: ['asdal/swamp'], icon: '🌸', wild: 'asdal/flowerhill', note: '늪지 남쪽 · 계절마다 다른 꽃 · 꽃을 좋아하는 포켓몬' },
  { key: 'asdal/ruins', name: '고대 유적', col: 3, row: 0, links: ['asdal/desert', 'asdal/skypillar', 'asdal/crater_top'], icon: '🏛️', wild: 'asdal/ruins', note: '사막 북동쪽 바위산의 입구' },
  { key: 'asdal/skypillar', name: '하늘기둥 정상', col: 4, row: 0, links: ['asdal/ruins'], icon: '🗼', wild: 'asdal/skypillar', note: '유적 안쪽 돌문 너머' },
  { key: 'asdal/crater_top', name: '대공동 상층', col: 4, row: 1, links: ['asdal/ruins', 'asdal/crater_mid'], icon: '🕳️', wild: 'asdal/crater_top', note: '유적 동쪽 구멍 아래 · 절벽에 둘러싸인 초원 · 패러독스 포켓몬이 아주 드물게' },
  { key: 'asdal/crater_mid', name: '대공동 중층', col: 4, row: 2, links: ['asdal/crater_top', 'asdal/crater_low'], icon: '💧', wild: 'asdal/crater_mid', note: '폭포가 떨어지는 바위 절벽 · 낮에는 고대종, 밤에는 미래종' },
  { key: 'asdal/crater_low', name: '대공동 하층', col: 4, row: 3, links: ['asdal/crater_mid'], icon: '💠', wild: 'asdal/crater_low', note: '수정 동굴 · 패러독스 포켓몬이 가장 많이 사는 곳' },
  { key: 'asdal/seafloor', name: '해저', col: 1, row: 3, links: ['asdal/beach', 'asdal/island', 'asdal/trench'], icon: '🪸', wild: 'asdal/seafloor', note: '해변 · 섬의 짙은 물빛 바다에서 잠수 · 해류 · 가라앉은 배' },
  { key: 'asdal/trench', name: '어두운 해구', col: 0, row: 3, links: ['asdal/seafloor'], icon: '🌑', wild: 'asdal/trench', note: '가라앉은 배 옆 비탈 아래의 어두운 틈 · 빛나는 수정과 열수구 · 깊은 바다의 포켓몬' },
];
/** 마이 하우스 (owner's call, 2026-12: its own place on the map app, the taxi there is free): not one of the wild places, so apart from WORLD. */
export const HOME_NODE: MapNode = { key: FARM_MAP, name: '마이 하우스', col: 4, row: 2, links: ['mauville'], icon: '🏡', note: '밭 · 집 · 농장 포켓몬' };
export const isHomeMap = (key: string) => key.startsWith('asdal/home');
export const nodeOf = (key: string) => (key === HOME_NODE.key ? HOME_NODE : WORLD.find(n => n.key === key));
/** The outdoor place a map belongs to (indoor rooms of the plaza count as the plaza). */
export function placeOfMap(key: string): MapNode | undefined {
  const n = nodeOf(key);
  if (n) return n;
  if (['towerlobby', 'mart', 'corner', 'house1', 'asdal/smithy'].includes(key)) return nodeOf('mauville');
  if (isHomeMap(key)) return HOME_NODE;
  if (key === 'asdal/fishhouse') return nodeOf('asdal/beach');
  if (key === 'asdal/sunkship') return nodeOf('asdal/seafloor');
  return undefined;
}
/** 출몰 알림's reach (owner's call, 2026-12: it told every shiny and legend of the whole world): where you are and the places joined to it. */
export function nearPlaces(here: string): Set<string> {
  const n = placeOfMap(here) ?? nodeOf('mauville')!;
  return new Set([n.key, ...n.links]);
}
/** What the phone knows about the visitors out now: farther than that, a legend is not told at all and a shiny one looks like any other. */
export function toldWild<T extends { map: string; shiny?: boolean; legend?: boolean }>(here: string, wild: T[]): T[] {
  const near = nearPlaces(here);
  return wild.filter(w => near.has(w.map) || !w.legend).map(w => (near.has(w.map) || !w.shiny ? w : { ...w, shiny: false }));
}
export const placeName = (w: WildPlace) => WILD_PLACE_NAME[w];
