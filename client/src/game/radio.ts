// 아스달 라디오 (B6): the 포켓기어 radio. 행진곡 brings more wild Pokemon out into the grass, 자장가 fewer; 단목 박사's
// broadcast names today's 대량발생 (one species on one map, many more of it there, the same for everyone); at
// night a strange frequency whispers where the pieces of the 해독표 (game/oldScript.ts) are still waiting.
import type { Meta } from './types';
import type { RegionIndex } from '../ui/asdal';

export type Channel = 'march' | 'lullaby' | 'prof' | 'strange';
export const CHANNELS: { id: Channel; name: string; note: string; night?: boolean }[] = [
  { id: 'prof', name: '단목 박사의 포켓몬 방송', note: '오늘 어디에 어떤 포켓몬이 많이 나왔는지 알려 준다.' },
  { id: 'march', name: '포켓몬 행진곡', note: '켜 두면 풀숲에 야생 포켓몬이 더 많이 나온다.' },
  { id: 'lullaby', name: '포켓몬 자장가', note: '켜 두면 야생 포켓몬이 덜 나온다.' },
  { id: 'strange', name: '??? 주파수', note: '밤에만 잡히는 수상한 소리.', night: true },
];
export const station = (meta: Meta | null | undefined): Channel | null => meta?.asdal?.radio ?? null;
/** How many wild Pokemon come out in the grass, against usual. */
export const density = (meta: Meta | null | undefined) => (station(meta) === 'march' ? 1.6 : station(meta) === 'lullaby' ? 0.4 : 1);

const DAY = 86_400_000;
const today = (now: Date) => Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / DAY);
const hash = (n: number) => { let x = n >>> 0; x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) >>> 0; x = Math.imul(x ^ (x >>> 12), 0x297a2d39) >>> 0; return (x ^ (x >>> 15)) >>> 0; };

/** Today's 대량발생: an outdoor map with grass and one species from its table (not a weather / night / story row). */
export function outbreak(index: RegionIndex, now = new Date()): { map: string; species: string } | null {
  const maps = Object.keys(index).filter(k => index[k]!.outdoor && index[k]!.wild?.some(w => !w.time && !w.weather && !w.when) && (index[k]!.grass?.length ?? 0) > 10).sort();
  if (!maps.length) return null;
  const h = hash(today(now) * 7 + 3), map = maps[h % maps.length]!;
  const rows = index[map]!.wild!.filter(w => !w.time && !w.weather && !w.when);
  return { map, species: rows[(h >>> 8) % rows.length]!.species };
}
export const OUTBREAK_WEIGHT = 6;
