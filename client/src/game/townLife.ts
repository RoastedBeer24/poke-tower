// 광장의 하루 · 다우징 · 야생 출몰 (2026-12): life in the plaza that follows the clock. Everything here is a pure function of
// the time (and the day's weather), so every device sees the same: who stands where at this hour, the day's hidden items,
// and the wild Pokemon dropping by this 20-minute window. ui/screens/useTownLife.ts turns them into town spots.
import { spotAt } from './spots';
import type { Meta } from './types';
import { Rng } from './rng';
import { addTp, today } from './tp';
import { homeOf, giveItem, GOOD_NAME, weatherAt, dayOf, seasonAt, type GoodId } from './home';
import { forgeOf, ORES, type Ore } from './forge';
import { itemName } from './items';
import { digOf, find as findTreasure } from './dig';
import { isParadox, species } from './dex';
import { tackleOf, BAITS, type BaitId } from './games/fishing';
import { HELD } from './items';
import { noteStat } from './stats';
import { exploreTune, gainXp, EXPLORE_XP } from './skills';
import { addGift } from './inbox';
import { isFullMoon } from './daylight';
import { isRare } from './passives';
import WILD_MORE from '../data/wildmore.json';

const hash = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };

// ---------------- 광장의 하루 ----------------
export type DaySlot = 'late' | 'dawn' | 'morning' | 'day' | 'evening' | 'night';
export const slotOf = (hour: number): DaySlot => (hour < 5 ? 'late' : hour < 8 ? 'dawn' : hour < 12 ? 'morning' : hour < 17 ? 'day' : hour < 20 ? 'evening' : 'night');
export const slotNow = (d = new Date()) => slotOf(d.getHours());
export interface Stop { map: string; x: number; y: number; face?: 'down' | 'up' | 'left' | 'right'; wander?: number; line: string }
export interface Resident {
  id: string; gfx: string; name: string;
  /** Where they are in each part of the day; missing = at home (not in town). */
  at: Partial<Record<DaySlot, Stop>>;
  /** On a rain / snow day their outdoor stops move here (or they stay home). */
  wet?: Partial<Record<DaySlot, Stop | null>>;
}
// Unpadded map coordinates, on walkable tiles away from the other people (checked by tests/townLife.test.ts).
export const RESIDENTS: Resident[] = [
  { id: 'life_dal', gfx: 'woman_2', name: '노점 상인 달래', at: {
    dawn: { map: 'mauville', x: 56, y: 8, face: 'up', line: '아직 문 열기 전이에요! 상자 나르는 중이라… 물건은 해가 뜨면 보러 와 주세요.' },
    morning: { map: 'mauville', x: 48, y: 9, face: 'right', line: '어서 오세요~ 아침에 막 들여온 물건이 제일 좋아요. 노점 거리 한 바퀴 돌아보세요!' },
    day: { map: 'mauville', x: 48, y: 9, face: 'right', wander: 1, line: '점심 손님이 한바탕 지나갔어요. 이 시간엔 좀 한가하네요.' },
    evening: { map: 'corner', x: 15, y: 9, face: 'up', line: '장사 끝! 오늘 번 걸로 한 판만… 진짜 한 판만 할 거예요.' },
  }, wet: {
    morning: { map: 'mart', x: 10, y: 3, face: 'up', line: '비 오는 날엔 노점을 접어요. 대신 가게 구경이나 하려고요.' },
    day: { map: 'mart', x: 10, y: 3, face: 'up', line: '비가 언제 그치려나… 오늘 장사는 공쳤네요.' },
  } },
  { id: 'life_clerk', gfx: 'man_1', name: '탑 관리인 정호', at: {
    dawn: { map: 'mauville', x: 33, y: 18, face: 'up', line: '출근길이에요! 탑 관리 사무소는 도전자보다 먼저 문을 연답니다.' },
    morning: { map: 'towerlobby', x: 10, y: 6, face: 'left', line: '오늘도 도전자가 많네요. 접수처 앞 줄은 제가 정리하고 있어요.' },
    day: { map: 'towerlobby', x: 10, y: 6, face: 'left', line: '점심은 노점 거리에서 사 왔어요. 탑 관리인은 자리를 비울 수가 없거든요.' },
    evening: { map: 'mauville', x: 41, y: 27, face: 'down', wander: 2, line: '퇴근이다~! 오늘 하루도 무사히 끝났네요.' },
    night: { map: 'corner', x: 3, y: 10, face: 'up', line: '퇴근 후엔 슬롯 몇 판이 낙이죠. 집사람한텐 비밀이에요.' },
  }, wet: { dawn: { map: 'towerlobby', x: 10, y: 6, face: 'left', line: '비 때문에 일찍 들어왔어요. 우산이 뒤집혀서 혼났네요.' }, evening: null } },
  { id: 'life_granny', gfx: 'old_woman', name: '산책하는 할머니', at: {
    dawn: { map: 'mauville', x: 13, y: 40, face: 'left', wander: 1, line: '새벽 공기가 참 맑구나. 이 나이엔 아침잠이 없단다.' },
    morning: { map: 'house1', x: 8, y: 6, face: 'up', line: '손자가 여기 연구소에서 일한단다. 도시락을 갖다주러 왔지.' },
    day: { map: 'mauville', x: 13, y: 7, face: 'down', line: '볕이 좋구나. 이렇게 앉아서 지나가는 포켓몬들 보는 게 낙이란다.' },
    evening: { map: 'mart', x: 0, y: 5, face: 'right', line: '저녁거리 사러 왔단다. 요즘은 물건값이 많이 올랐어.' },
  }, wet: { dawn: null, day: { map: 'house1', x: 8, y: 6, face: 'up', line: '비가 오니 손자네 연구소에서 쉬어 가련다.' } } },
  { id: 'life_picnic', gfx: 'picnicker', name: '소풍 온 소녀', at: {
    morning: { map: 'mauville', x: 20, y: 6, face: 'right', wander: 1, line: '오늘은 광장으로 소풍 왔어요! 도시락은 점심때까지 참는 중이에요.' },
    day: { map: 'mauville', x: 21, y: 7, face: 'down', line: '도시락 다 먹었다! 이제 탑 구경 가야지.' },
    evening: { map: 'towerlobby', x: 16, y: 11, face: 'up', line: '탑 로비는 언제 봐도 멋져요. 나도 언젠가 저 위까지 올라갈 거예요!' },
  }, wet: { morning: null, day: { map: 'corner', x: 22, y: 9, face: 'up', line: '비 와서 소풍은 취소… 게임코너에서 놀다 갈래요.' } } },
  { id: 'life_eater', gfx: 'fat_man', name: '먹보 아저씨', at: {
    day: { map: 'mauville', x: 61, y: 8, face: 'up', line: '노점 거리에서 나는 냄새가 나를 부르는군! 오늘은 뭘 먹어 볼까.' },
    evening: { map: 'corner', x: 11, y: 5, face: 'up', line: '배도 부르겠다, 토토 화면이나 구경해야지. 오늘은 누가 이기려나.' },
    night: { map: 'mauville', x: 38, y: 36, face: 'down', wander: 1, line: '하암, 배불러… 소화시키려고 한 바퀴 도는 중이야.' },
  }, wet: { day: { map: 'mart', x: 0, y: 5, face: 'right', line: '비 오는 날엔 컵라면이지! 여기 신상 나왔대.' }, night: null } },
  { id: 'life_guard', gfx: 'black_belt', name: '야경꾼 무진', at: {
    late: { map: 'mauville', x: 31, y: 18, face: 'down', wander: 2, line: '이 시간까지 안 자고 뭐 하나? 광장은 내가 지키고 있으니 걱정 말게.' },
    dawn: { map: 'mauville', x: 31, y: 18, face: 'down', line: '교대 시간이 다 됐군. 밤새 별일 없었다네.' },
    night: { map: 'mauville', x: 31, y: 18, face: 'left', wander: 2, line: '밤엔 내가 광장을 돌지. 수상한 사람을 보면 바로 알려 주게!' },
  } },
];
/** Who is where right now: the residents' stops on `map`. */
export function residentsOn(map: string, slot: DaySlot, wet: boolean): (Stop & { r: Resident })[] {
  const out: (Stop & { r: Resident })[] = [];
  for (const r of RESIDENTS) {
    let s: Stop | null | undefined = r.at[slot];
    if (wet && r.wet && slot in r.wet) s = r.wet[slot];
    else if (wet && s?.map === 'mauville' && !r.wet) s = r.id === 'life_guard' ? s : null;
    if (s && s.map === map) out.push({ ...s, r });
  }
  return out;
}

// ---------------- 다우징 (숨은 물건) ----------------
export interface MapJson { w: number; h: number; pad: number; walk: string[]; ice?: string[]; /** 해저's currents */ flow?: string[]; /** cells nobody appears on (뉴보라 발전소's beams and buttons) */ keep?: string[]; /** drawn maps (tools/pixtown/land.mjs): 'd' = a bridge or a slope */ room?: string[]; /** water cells (the padded map's) / the ones waded into / a sea floor */ surf?: string[]; shallow?: string[]; under?: boolean; warps: { x: number; y: number }[] }
/** The map's walkable tiles (unpadded) in its largest connected area, minus the tiles at and beside its warps and the ice
 *  (얼음 동굴: nothing is put on the ice, where it would change the sliding puzzle) and the currents (해저). */
export function openTiles(m: MapJson): [number, number][] {
  const w = m.w, h = m.h, ok = (x: number, y: number) => m.walk[y]?.[x] === '1';
  const seen = new Int32Array(w * h).fill(-1);
  let best: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (seen[i] >= 0 || !ok(i % w, Math.floor(i / w))) continue;
    const comp: number[] = [i]; seen[i] = i;
    for (let k = 0; k < comp.length; k++) {
      const x = comp[k] % w, y = Math.floor(comp[k] / w);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, j = ny * w + nx;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && seen[j] < 0 && ok(nx, ny)) { seen[j] = i; comp.push(j); }
      }
    }
    if (comp.length > best.length) best = comp;
  }
  const nearWarp = (x: number, y: number) => m.warps.some(q => Math.abs(q.x - x) + Math.abs(q.y - y) <= 2);
  return best.map(i => [i % w, Math.floor(i / w)] as [number, number]).filter(([x, y]) => !nearWarp(x, y) && m.keep?.[y]?.[x] !== '1' && m.room?.[y]?.[x] !== 'd' && (!m.flow || m.flow[y]?.[x] === '.') && (!m.ice || (m.ice[y]?.[x] !== '1' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => ok(x + dx, y + dy) && m.ice![y + dy]?.[x + dx] !== '1')))).map(([x, y]) => [x - m.pad, y - m.pad] as [number, number]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

/** Where what lives in the water shows itself (owner's call, 2026-12: fish never walk the land): the water you can reach, i.e. the
 *  shallows and the cells just beyond them, or the cells along the bank where nothing is waded into. Unpadded; none on a sea floor. */
export function wetTiles(m: MapJson): [number, number][] {
  if (m.under || !m.surf) return [];
  const out: [number, number][] = [], N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const sh = (x: number, y: number) => m.shallow?.[y]?.[x] === '1', near = (x: number, y: number) => N4.some(([i, j]) => sh(x + i, y + j) || m.walk[y + j]?.[x + i] === '1');
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.surf[y]?.[x] === '1' && m.walk[y]?.[x] !== '1' && !m.warps.some(q => Math.abs(q.x - x) + Math.abs(q.y - y) <= 2) && (sh(x, y) || near(x, y))) out.push([x - m.pad, y - m.pad]);
  /* where there are shallows, only in them: whoever is there can be walked up to */
  const waded = out.filter(([x, y]) => sh(x + m.pad, y + m.pad)); return waded.length >= 6 ? waded : out;
}
/** Pokemon that live IN the water: Water types of the fish / sea-creature egg groups, and the big swimmers. They appear on water cells only. */
const SWIMMERS = new Set(['lapras', 'wailmer', 'wailord', 'kyogre', 'manaphy', 'phione', 'mantine', 'mantyke', 'seel', 'dewgong', 'horsea', 'seadra', 'kingdra', 'feebas', 'milotic', 'clamperl', 'huntail', 'gorebyss', 'frillish', 'jellicent', 'dhelmise', 'spheal', 'sealeo', 'walrein', 'bruxish', 'tatsugiri', 'dondozo', 'finizen', 'palafin', 'wiglett', 'wugtrio', 'pyukumuku', 'mareanie', 'toxapex', 'skrelp', 'dragalge', 'clauncher', 'clawitzer', 'tentacool', 'tentacruel', 'staryu', 'starmie', 'corsola', 'cursola']);
export function aquatic(sp: string): boolean {
  const s = species(sp);
  if (!s?.types?.includes('Water') && !SWIMMERS.has(s?.id ?? sp)) return false;
  return SWIMMERS.has(s.id) || SWIMMERS.has(String(s.baseSpecies ?? '').toLowerCase()) || !!s.eggGroups?.some((g: string) => g === 'Water 2' || g === 'Water 3');
}

// Not the farm: its ground is worked every day.
export const DOWSE_MAPS = ['mauville', 'asdal/beach', 'asdal/underground', 'asdal/forest', 'asdal/desert', 'asdal/volcano', 'asdal/swamp', 'asdal/ruins', 'asdal/skypillar', 'asdal/snowfield', 'asdal/icecave', 'asdal/island', 'asdal/moonwood', 'asdal/flowerhill', 'asdal/seafloor', 'asdal/trench', 'asdal/newmauville', 'asdal/crater_top', 'asdal/crater_mid', 'asdal/crater_low'] as const;
export type DowseMap = (typeof DOWSE_MAPS)[number];
export const DOWSE_PER_MAP = 3;
export interface DowseSave { day?: number; got?: string[] }
/** The day's hidden spots on a map, from its candidate tiles (unpadded, walkable). */
export function dowseSpots(day: number, map: DowseMap, tiles: [number, number][]): { id: string; x: number; y: number }[] {
  if (!tiles.length) return [];
  const rng = new Rng(hash(`dowse:${day}:${map}`));
  const order = rng.shuffle(tiles.map((_, i) => i));
  const out: { id: string; x: number; y: number }[] = [];
  for (const i of order) {
    const [x, y] = tiles[i];
    if (out.some(o => Math.abs(o.x - x) + Math.abs(o.y - y) < 8)) continue;
    out.push({ id: `${day}:${map}:${out.length}`, x, y });
    if (out.length >= DOWSE_PER_MAP) break;
  }
  return out;
}
export type DowseLoot = { kind: 'tp'; n: number } | { kind: 'item'; key: string; n: number } | { kind: 'held'; key: string } | { kind: 'bait'; key: BaitId; n: number } | { kind: 'ore'; key: string; n: number } | { kind: 'dig'; key: string; n: number };
export function dowseLoot(id: string): DowseLoot {
  const rng = new Rng(hash(`loot:${id}`)), map = id.split(':')[1] as DowseMap;
  const r = rng.next();
  if (map === 'asdal/underground') {
    if (r < 0.4) return { kind: 'ore', key: rng.pick(['iron', 'copper', 'coal']), n: rng.int(4, 9) };
    if (r < 0.7) return { kind: 'ore', key: 'silver', n: rng.int(1, 3) };
    if (r < 0.88) return { kind: 'ore', key: rng.pick(['gold', 'magma', 'moon']), n: rng.int(1, 2) };
    if (r < 0.96) return { kind: 'item', key: 'good:nugget', n: 1 };
    return { kind: 'ore', key: 'gem', n: 1 };
  }
  if (map === 'asdal/volcano') {
    if (r < 0.45) return { kind: 'ore', key: 'coal', n: rng.int(4, 9) };
    if (r < 0.8) return { kind: 'ore', key: 'magma', n: rng.int(1, 2) };
    if (r < 0.95) return { kind: 'tp', n: rng.int(3, 8) * 100 };
    return { kind: 'item', key: 'good:nugget', n: 1 };
  }
  if (map === 'asdal/desert') {
    if (r < 0.4) return { kind: 'ore', key: rng.pick(['copper', 'iron']), n: rng.int(3, 7) };
    if (r < 0.65) return { kind: 'ore', key: rng.pick(['silver', 'gold']), n: 1 };
    if (r < 0.9) return { kind: 'tp', n: rng.int(3, 8) * 100 };
    return { kind: 'item', key: 'good:nugget', n: 1 };
  }
  if (map === 'asdal/swamp') {
    if (r < 0.4) return { kind: 'bait', key: rng.pick(['honey', 'lure'] as const), n: rng.int(3, 6) };
    if (r < 0.7) return { kind: 'item', key: 'good:pearl', n: rng.int(1, 3) };
    if (r < 0.9) return { kind: 'tp', n: rng.int(3, 8) * 100 };
    return { kind: 'held', key: rng.pick(HELD) };
  }
  if (map === 'asdal/ruins') {
    if (r < 0.35) return { kind: 'ore', key: rng.pick(['silver', 'gold']), n: rng.int(1, 2) };
    if (r < 0.6) return { kind: 'item', key: 'good:nugget', n: 1 };
    if (r < 0.9) return { kind: 'tp', n: rng.int(4, 10) * 100 };
    return { kind: 'held', key: rng.pick(HELD) };
  }
  if (map === 'asdal/snowfield') {
    if (r < 0.35) return { kind: 'item', key: 'good:pearl', n: rng.int(1, 3) };
    if (r < 0.7) return { kind: 'tp', n: rng.int(4, 10) * 100 };
    if (r < 0.88) return { kind: 'ore', key: rng.pick(['moon', 'silver']), n: 1 };
    return { kind: 'held', key: rng.pick(HELD) };
  }
  if (map === 'asdal/icecave') {
    if (r < 0.3) return { kind: 'ore', key: rng.pick(['moon', 'silver', 'gem']), n: 1 };
    if (r < 0.65) return { kind: 'tp', n: rng.int(5, 12) * 100 };
    if (r < 0.88) return { kind: 'item', key: 'good:pearl', n: rng.int(2, 4) };
    return { kind: 'held', key: rng.pick(HELD) };
  }
  if (map === 'asdal/island') {
    if (r < 0.4) return { kind: 'item', key: 'good:pearl', n: rng.int(2, 5) };
    if (r < 0.62) return { kind: 'bait', key: rng.pick(['lure', 'superlure'] as const), n: rng.int(2, 5) };
    if (r < 0.85) return { kind: 'tp', n: rng.int(4, 10) * 100 };
    if (r < 0.95) return { kind: 'item', key: 'good:nugget', n: 1 };
    return { kind: 'held', key: rng.pick(HELD) };
  }
  if (map === 'asdal/flowerhill') {
    if (r < 0.4) return { kind: 'bait', key: 'honey', n: rng.int(3, 6) };
    if (r < 0.65) return { kind: 'tp', n: rng.int(3, 9) * 100 };
    if (r < 0.88) return { kind: 'item', key: 'good:pearl', n: rng.int(1, 3) };
    return { kind: 'held', key: rng.pick(HELD) };
  }
  if (map === 'asdal/moonwood') {
    if (r < 0.3) return { kind: 'ore', key: 'moon', n: rng.int(1, 2) };
    if (r < 0.6) return { kind: 'tp', n: rng.int(5, 12) * 100 };
    if (r < 0.8) return { kind: 'item', key: 'good:pearl', n: rng.int(1, 3) };
    return { kind: 'held', key: rng.pick(HELD) };
  }
  if (map === 'asdal/skypillar') {
    if (r < 0.35) return { kind: 'ore', key: rng.pick(['moon', 'gem']), n: 1 };
    if (r < 0.65) return { kind: 'tp', n: rng.int(5, 12) * 100 };
    if (r < 0.9) return { kind: 'item', key: 'good:nugget', n: 1 };
    return { kind: 'held', key: rng.pick(HELD) };
  }
  if (map === 'asdal/newmauville') {
    if (r < 0.4) return { kind: 'ore', key: rng.pick(['copper', 'iron', 'silver']), n: rng.int(3, 6) };
    if (r < 0.7) return { kind: 'tp', n: rng.int(4, 10) * 100 };
    if (r < 0.9) return { kind: 'ore', key: rng.pick(['bar_copper', 'bar_iron']), n: rng.int(1, 2) };
    return { kind: 'held', key: rng.pick(['cellbattery', 'magnet', 'metalcoat', 'airballoon']) };
  }
  if (map === 'asdal/crater_top') {
    if (r < 0.35) return { kind: 'bait', key: 'honey', n: rng.int(3, 6) };
    if (r < 0.75) return { kind: 'tp', n: rng.int(4, 10) * 100 };
    if (r < 0.92) return { kind: 'item', key: 'good:nugget', n: 1 };
    return { kind: 'held', key: rng.pick(HELD) };
  }
  if (map === 'asdal/crater_mid') {
    if (r < 0.4) return { kind: 'ore', key: rng.pick(['silver', 'gold', 'magma']), n: rng.int(1, 2) };
    if (r < 0.7) return { kind: 'item', key: 'good:pearl', n: rng.int(2, 5) };
    if (r < 0.94) return { kind: 'tp', n: rng.int(5, 12) * 100 };
    return { kind: 'held', key: rng.pick(HELD) };
  }
  if (map === 'asdal/crater_low') {   // 고대활성 / 쿼크차지 need this one: the crater's own find
    if (r < 0.4) return { kind: 'ore', key: rng.pick(['gem', 'moon']), n: rng.int(1, 2) };
    if (r < 0.7) return { kind: 'tp', n: rng.int(6, 14) * 100 };
    if (r < 0.88) return { kind: 'item', key: 'good:nugget', n: 2 };
    return { kind: 'held', key: 'boosterenergy' };
  }
  if (map === 'asdal/seafloor') {
    if (r < 0.35) return { kind: 'dig', key: 'heart_scale', n: rng.int(4, 8) };
    if (r < 0.7) return { kind: 'item', key: 'good:pearl', n: rng.int(2, 5) };
    if (r < 0.9) return { kind: 'bait', key: rng.pick(['lure', 'superlure'] as const), n: rng.int(2, 4) };
    return { kind: 'item', key: 'good:bigpearl', n: 1 };
  }
  if (map === 'asdal/trench') {
    if (r < 0.3) return { kind: 'dig', key: 'heart_scale', n: rng.int(6, 10) };
    if (r < 0.6) return { kind: 'item', key: 'good:bigpearl', n: 1 };
    if (r < 0.9) return { kind: 'tp', n: rng.int(5, 12) * 100 };
    return { kind: 'held', key: rng.pick(['deepseascale', 'deepseatooth']) };
  }
  if (map === 'asdal/beach') {
    if (r < 0.45) return { kind: 'item', key: 'good:pearl', n: rng.int(2, 5) };
    if (r < 0.75) return { kind: 'bait', key: rng.pick(['honey', 'lure'] as const), n: rng.int(3, 6) };
    if (r < 0.93) return { kind: 'tp', n: rng.int(3, 8) * 100 };
    return { kind: 'item', key: 'good:nugget', n: 1 };
  }
  if (r < 0.5) return { kind: 'tp', n: rng.int(2, 6) * 100 };
  if (r < 0.8) return { kind: 'item', key: 'good:pearl', n: rng.int(1, 3) };
  if (r < 0.95) return { kind: 'item', key: 'good:nugget', n: 1 };
  return { kind: 'held', key: rng.pick(HELD) };
}
/** What a find is called, for the message. */
export function lootText(l: DowseLoot): string {
  switch (l.kind) {
    case 'tp': return `${l.n.toLocaleString()} TP`;
    case 'item': return `${GOOD_NAME[l.key.replace('good:', '') as GoodId]} ${l.n}개`;
    case 'held': return itemName(l.key);
    case 'bait': return `${BAITS[l.key].name} ${l.n}개`;
    case 'ore': return `${ORES[l.key as Ore].name} ${l.n}개`;
    case 'dig': return `${findTreasure(l.key).name} ${l.n}개`;
  }
}
export const dowseOf = (meta: Meta, day = today()): DowseSave => {
  const d = (meta.dowse ??= {});
  if (d.day !== day) { d.day = day; d.got = []; }
  return d;
};
export const dowseTaken = (meta: Meta, id: string) => (meta.dowse?.got ?? []).includes(id);
/** Pick a hidden item up (once). */
export function takeDowse(meta: Meta, id: string, day = today()): (DowseLoot & { lvUp?: number }) | null {
  if (!id.startsWith(`${day}:`)) return null;
  const d = dowseOf(meta, day);
  if (d.got!.includes(id)) return null;
  const loot = dowseLoot(id);
  return giveLoot(meta, d, id, loot);
}
/** 얼음 동굴's deep platform: an item ball once a day (the same on every device), richer than a dowsing find. Kept with
 *  the day's dowsing finds (`meta.dowse.got`, id `<day>:icecave:deep`). */
export const ICE_TREASURE = { map: 'asdal/icecave', x: spotAt('asdal/icecave', 'deep')[0], y: spotAt('asdal/icecave', 'deep')[1] } as const;
export const iceTreasureId = (day = today()) => `${day}:icecave:deep`;
export function iceTreasureLoot(day = today()): DowseLoot {
  const rng = new Rng(hash(`icedeep:${day}`)), r = rng.next();
  if (r < 0.4) return { kind: 'tp', n: rng.int(15, 30) * 100 };
  if (r < 0.7) return { kind: 'ore', key: rng.pick(['gem', 'moon', 'gold']), n: 2 };
  if (r < 0.85) return { kind: 'held', key: rng.pick(['nevermeltice', 'icyrock']) };
  return { kind: 'item', key: 'good:nugget', n: 2 };
}
export function takeIceTreasure(meta: Meta, day = today()): (DowseLoot & { lvUp?: number }) | null {
  const d = dowseOf(meta, day), id = iceTreasureId(day);
  if (d.got!.includes(id)) return null;
  return giveLoot(meta, d, id, iceTreasureLoot(day));
}
export const giveDowseLoot = (meta: Meta, d: DowseSave, id: string, loot: DowseLoot) => giveLoot(meta, d, id, loot);
/** Puts a find where it belongs (bag, ores, bait...), nothing counted. */
export function dropLoot(meta: Meta, loot: DowseLoot) {
  switch (loot.kind) {
    case 'tp': addTp(meta, Math.round(loot.n * exploreTune(meta).dowseTp), 'dowse'); break;
    case 'item': giveItem(homeOf(meta), loot.key as never, loot.n); break;
    case 'ore': { const o = forgeOf(meta).ore; const k = loot.key as Ore; o[k] = (o[k] ?? 0) + loot.n; break; }
    case 'held': { const b = (meta.itemBag ??= {}); b[loot.key] = (b[loot.key] ?? 0) + 1; break; }
    case 'dig': { const t = (digOf(meta).treasure ??= {}); t[loot.key] = (t[loot.key] ?? 0) + loot.n; break; }   // sold to the dig guide
    case 'bait': { const t = tackleOf(meta); const k = loot.key; t.bait = { ...(t.bait ?? {}), [k]: (t.bait?.[k] ?? 0) + loot.n }; break; }
  }
}
function giveLoot(meta: Meta, d: DowseSave, id: string, loot: DowseLoot): DowseLoot & { lvUp?: number } {
  dropLoot(meta, loot);
  d.got = [...d.got!, id];
  noteStat(meta, 'dowse');
  const lvUp = gainXp(meta, 'explorer', EXPLORE_XP.dowse);
  return lvUp ? { ...loot, lvUp } : loot;
}

// ---------------- 야생 출몰 · 목격 도감 ----------------
export const WILD_WINDOW = 20 * 60_000;
export const wildWindow = (now = Date.now()) => Math.floor(now / WILD_WINDOW);
export type WildPlace = 'mauville' | 'asdal/beach' | 'asdal/underground' | 'asdal/forest' | 'asdal/desert' | 'asdal/volcano' | 'asdal/swamp' | 'asdal/ruins' | 'asdal/skypillar' | 'asdal/snowfield' | 'asdal/icecave' | 'asdal/island' | 'asdal/moonwood' | 'asdal/flowerhill' | 'asdal/seafloor' | 'asdal/trench' | 'asdal/newmauville' | 'asdal/crater_top' | 'asdal/crater_mid' | 'asdal/crater_low';
export const WILD_PLACES: WildPlace[] = ['mauville', 'asdal/beach', 'asdal/underground', 'asdal/forest', 'asdal/desert', 'asdal/volcano', 'asdal/swamp', 'asdal/ruins', 'asdal/skypillar', 'asdal/snowfield', 'asdal/icecave', 'asdal/island', 'asdal/moonwood', 'asdal/flowerhill', 'asdal/seafloor', 'asdal/trench', 'asdal/newmauville', 'asdal/crater_top', 'asdal/crater_mid', 'asdal/crater_low'];
/** Where each place is, for the sighting dex and the visitor's line. */
export const WILD_PLACE_NAME: Record<WildPlace, string> = {
  mauville: '광장', 'asdal/beach': '해변', 'asdal/underground': '발굴장', 'asdal/forest': '숲길', 'asdal/desert': '사막', 'asdal/volcano': '화산',
  'asdal/swamp': '늪지', 'asdal/ruins': '유적', 'asdal/skypillar': '하늘기둥', 'asdal/snowfield': '설원', 'asdal/icecave': '얼음 동굴',
  'asdal/island': '외딴 섬', 'asdal/moonwood': '달빛 숲', 'asdal/flowerhill': '꽃밭 언덕', 'asdal/seafloor': '해저', 'asdal/trench': '해구', 'asdal/newmauville': '발전소',
  'asdal/crater_top': '대공동 상층', 'asdal/crater_mid': '대공동 중층', 'asdal/crater_low': '대공동 하층',
};
export type Wx = 'clear' | 'rain' | 'snow' | 'sand' | 'fog' | 'heat';
/** 날씨 확장 (owner's pick 21): each outdoor place's weather now, a pure function of the day and hour (the same on every
 *  device): the town's rain / snow, the desert's sandstorm (rain days) and heat waves, the volcano's heat, the forest's
 *  morning fog. The town draws it (TownLobby weather) and the wild Pokemon follow it (wildNow). */
export type PlaceWx = 'rain' | 'snow' | 'sand' | 'fog' | 'heat';
const dh = (d: number, salt: number) => (hash(`wx:${d}:${salt}`) % 1000) / 1000;
export function placeWeather(place: string, t = Date.now()): PlaceWx | null {
  const base = weatherAt(t), d = dayOf(t), slot = slotOf(new Date(t).getHours());
  const summer = seasonAt(t) === 'summer';
  switch (place) {
    case 'mauville': case 'asdal/beach': return base;
    case 'asdal/forest': return base ?? ((slot === 'dawn' || slot === 'morning') && dh(d, 3) < 0.4 ? 'fog' : null);
    case 'asdal/desert': return base === 'rain' ? 'sand' : base === 'snow' ? null : dh(d, 5) < (summer ? 0.45 : 0.2) && slot !== 'night' && slot !== 'late' ? 'heat' : null;
    case 'asdal/volcano': return dh(d, 7) < (summer ? 0.7 : 0.45) && slot !== 'night' && slot !== 'late' ? 'heat' : null;
    // the marsh: the town's rain / snow, else mist over the water most mornings and now and then in the evening
    case 'asdal/swamp': return base ?? ((slot === 'dawn' || slot === 'morning') && dh(d, 11) < 0.65 || slot === 'evening' && dh(d, 13) < 0.3 ? 'fog' : null);
    // the snowy plateau: snowing on most days, a clear sky now and then
    case 'asdal/snowfield': return dh(d, 17) < 0.3 ? null : 'snow';
    // the island: the town's rain, hot summer days
    case 'asdal/island': return base === 'snow' ? null : base ?? (summer && slot !== 'night' && slot !== 'late' && dh(d, 19) < 0.5 ? 'heat' : null);
    // the moonlit wood: mist between the trees on some nights
    case 'asdal/moonwood': return base ?? (dh(d, 23) < 0.35 ? 'fog' : null);
    // the flower hill: the town's rain / snow, a morning haze over the flowers now and then
    case 'asdal/flowerhill': return base ?? ((slot === 'dawn' || slot === 'morning') && dh(d, 29) < 0.2 ? 'fog' : null);
    default: return null;
  }
}
/** The weathers a place's wild Pokemon answer to now: the day's own (clear / rain / snow) and the place's special one. */
export function wildWx(place: string, t = Date.now()): Wx[] {
  const base = weatherAt(t), sp = placeWeather(place, t);
  const out: Wx[] = [base ?? 'clear'];
  if (sp && !out.includes(sp)) out.push(sp);
  return out;
}
/** rare / legend = the tier (TIER_SHARE fixes each tier's share of all visitors; 600족 lines are 'elite' by themselves). */
export interface WildDef { sp: string; where: WildPlace[]; when?: DaySlot[]; wx?: Wx[]; months?: number[]; rare?: boolean; legend?: boolean; /** x its usual weight (얼음 동굴's Regice) */ boost?: number; /** only on a real full-moon day (달빛 숲's Cresselia, daylight.ts isFullMoon) */ fullMoon?: boolean; /** this group's share of all visitors of its place, outside the tiers (대공동's Paradox Pokemon) */ share?: number }
const DAYS: DaySlot[] = ['dawn', 'morning', 'day', 'evening'], NIGHT: DaySlot[] = ['evening', 'night', 'late'], DARK: DaySlot[] = ['night', 'late'];
/** 대공동's two halves of the day: ancient Paradox Pokemon by day, future ones by night (never both). */
const SUNUP: DaySlot[] = ['dawn', 'morning', 'day'], SUNDOWN: DaySlot[] = ['evening', 'night', 'late'];
const P: WildPlace = 'mauville', B: WildPlace = 'asdal/beach', M: WildPlace = 'asdal/underground';
const F: WildPlace = 'asdal/forest', D: WildPlace = 'asdal/desert', V: WildPlace = 'asdal/volcano';
const SW: WildPlace = 'asdal/swamp', R: WildPlace = 'asdal/ruins', S: WildPlace = 'asdal/skypillar', SN: WildPlace = 'asdal/snowfield', IC: WildPlace = 'asdal/icecave';
const IS: WildPlace = 'asdal/island', MW: WildPlace = 'asdal/moonwood', FH: WildPlace = 'asdal/flowerhill';
const SF: WildPlace = 'asdal/seafloor', TR: WildPlace = 'asdal/trench', NM: WildPlace = 'asdal/newmauville';
const CT = 'asdal/crater_top' as const, CM = 'asdal/crater_mid' as const, CL = 'asdal/crater_low' as const;
const SPRING = [3, 4, 5], SUMMER = [6, 7, 8], AUTUMN = [9, 10, 11], WINTER = [12, 1, 2];
/** A group of kinds sharing where / when / weather / months. */
const g = (where: WildPlace[], sps: string, o: Omit<WildDef, 'sp' | 'where'> = {}): WildDef[] => sps.split(' ').filter(Boolean).map(sp => ({ sp, where, ...o }));
/** 대공동: how much of each floor's visitors are Paradox Pokemon (owner's call: rare, the rest ordinary ones). */
export const PARADOX_SHARE = { 'asdal/crater_top': 0.005, 'asdal/crater_mid': 0.015, 'asdal/crater_low': 0.03 } as const;
export const WILD: WildDef[] = [
  // 해저: the reef and the seaweed (the main games' diving spots and their likes in later games)
  ...g([SF], 'clamperl chinchou corsola staryu luvdisc horsea krabby shellder tentacool remoraid mantyke wailmer finneon clauncher mareanie pyukumuku wishiwashi arrokuda finizen skrelp binacle tirtouga kabuto omanyte frillish qwilfish'),
  ...g([SF], 'relicanth lanturn huntail gorebyss seadra kingdra starmie mantine tatsugiri alomomola wailord toxapex bruxish cloyster kingler palafin barraskewda dhelmise lapras', { rare: true }),
  ...g([SF], 'manaphy phione tapufini', { legend: true }),
  // 어두운 해구: whatever carries its own light, and very old ones
  ...g([TR], 'clamperl chinchou frillish shellder omanyte kabuto tirtouga skrelp tentacool staryu finneon mareanie pyukumuku binacle remoraid'),
  ...g([TR], 'lanturn relicanth huntail gorebyss dhelmise wailord toxapex cloyster kingdra lumineon starmie tentacruel golisopod', { rare: true }),
  ...g([TR], 'kyogre', { legend: true }),
  ...g([TR], 'lugia', { when: DARK, legend: true }),
  // the plaza, by day (birds, park and town Pokemon)
  ...g([P], 'pidgey starly zigzagoon lillipup skwovet pikipek buneary minccino fletchling spearow rattata sentret patrat bidoof wooloo yungoos rookidee tandemaus lechonk pidove taillow wurmple caterpie weedle oddish bellsprout hoppip sunkern budew nincada kricketot scatterbug blipbug nickit fomantis bounsweet morelull smoliv skiddo azurill igglybuff cleffa happiny snubbull smeargle shinx mareep plusle minun pachirisu emolga dedenne togedemaru yamper fidough', { when: DAYS }),
  ...g([P], 'pichu eevee togepi munchlax riolu chikorita cyndaquil totodile treecko torchic mudkip turtwig chimchar piplup snivy tepig oshawott chespin fennekin froakie rowlet litten popplio grookey scorbunny sobble sprigatito fuecoco quaxly bulbasaur charmander squirtle growlithe ponyta farfetchd chansey kangaskhan tauros scyther pinsir heracross skarmory tropius chatot spinda kecleon audino zangoose seviper', { when: DAYS, rare: true }),
  // the plaza, by night
  ...g([P], 'hoothoot meowth purrloin murkrow noctowl venonat oddish poochyena spinarak houndour stunky woobat sewaddle shroomish paras ekans koffing grimer drowzee ralts natu sneasel impidimp morgrem nickit', { when: NIGHT }),
  ...g([P], 'gastly misdreavus shuppet duskull phantump greavard sinistea yamask drifloon', { when: DARK }),
  ...g([P], 'zorua litwick absol sableye spiritomb honedge mimikyu umbreon espeon ninjask', { when: DARK, rare: true }),
  // seasons (the real month)
  ...g([P], 'cottonee flabebe combee petilil cherubi budew roselia comfey', { when: DAYS, months: SPRING }),
  ...g([P], 'sewaddle volbeat illumise nymble dewpider', { months: SUMMER }),
  ...g([P], 'heatmor larvesta torkoal numel', { when: DAYS, months: SUMMER, rare: true }),
  ...g([P], 'deerling seedot foongus pumpkaboo applin', { when: DAYS, months: AUTUMN }),
  ...g([P], 'pumpkaboo', { when: NIGHT, months: [10, 11] }),
  ...g([P, B], 'snorunt', { months: WINTER }),
  ...g([P], 'swinub spheal smoochum delibird vanillite cetoddle bergmite snom', { when: DAYS, months: WINTER }),
  ...g([P], 'sneasel stantler frigibax', { months: WINTER, rare: true }),
  // weather
  ...g([P, B], 'lotad', { wx: ['rain'] }),
  ...g([P], 'surskit poliwag wooper tympole frogadier croagunk shellos tadbulb wattrel', { wx: ['rain'] }),
  ...g([P], 'goomy chinchou rotom', { wx: ['rain'], rare: true }),
  ...g([P], 'absol', { wx: ['rain'], when: DARK, rare: true }),
  ...g([P], 'snover cubchoo vanillish', { wx: ['snow'] }),
  ...g([P], 'castform', { rare: true }),
  // the beach (sand, the lake, the river, the sea)
  ...g([B], 'wingull shellos slowpoke psyduck magikarp marill buizel tentacool horsea finneon remoraid goldeen poliwag tympole ducklett surskit', {}),
  ...g([B], 'krabby corphish pyukumuku wiglett shellder clauncher binacle mareanie skrelp sandshrew dwebble wimpod tirtouga arrokuda finizen', { when: DAYS }),
  ...g([B], 'sandygast staryu chinchou inkay lanturn qwilfish frillish mantyke', { when: NIGHT }),
  ...g([B], 'dratini lapras corsola relicanth clamperl feebas luvdisc wailmer bruxish dhelmise mareep', { rare: true }),
  ...g([B], 'lapras', { wx: ['rain'], rare: true }),
  ...g([B], 'pelipper', { wx: ['rain'] }),
  ...g([B], 'cramorant flamigo', { when: DAYS, months: SUMMER }),
  // the dig site (a cave)
  ...g([M], 'zubat geodude roggenrola diglett woobat drilbur aron nosepass sableye noibat bronzor mawile rolycoly nacli timburr dwebble glimmet sandshrew cubone onix paras machop makuhita whismur boldore carbink', {}),
  ...g([M], 'larvitar gible axew deino bagon beldum shieldon cranidos archen tyrunt amaura tinkatink orthworm klawf varoom', { rare: true }),
  // 초록 숲길 (Viridian / Petalburg / Eterna / Ilex / Pinwheel / Lush Jungle style woods; tall grass)
  ...g([F], 'caterpie metapod weedle kakuna pidgey oddish bellsprout paras pikachu nidoranf nidoranm wurmple silcoon cascoon shroomish seedot slakoth nincada sewaddle swadloon venipede cottonee petilil karrablast shelmet foongus burmy combee cherubi pikipek grubbin fomantis cutiefly dewpider skwovet blipbug gossifleur tarountula nymble smoliv bounsweet morelull exeggcute tangela aipom pineco ledyba hoppip sunkern shuckle', { when: DAYS }),
  ...g([F], 'butterfree beedrill gloom weepinbell beautifly dustox breloom vigoroth leavanny whirlipede kricketune vespiquen ribombee lurantis passimian oranguru', { when: DAYS, rare: true }),
  ...g([F], 'hoothoot spinarak venonat oddish gastly phantump stunky seviper zubat shroomish morelull drifloon pumpkaboo trevenant noctowl ariados', { when: NIGHT }),
  ...g([F], 'scyther pinsir heracross snorlax chansey ditto kangaskhan tauros yanma sudowoodo teddiursa stantler skiploom treecko turtwig snivy chespin rowlet grookey sprigatito bulbasaur chikorita sawsbuck', { rare: true }),
  ...g([F], 'deerling', { months: [...SPRING, ...AUTUMN] }),
  // 날씨 확장: morning fog in the woods brings out ghosts and mist-lovers (Legends: Arceus' fog), the heat wakes sun-lovers
  ...g([F], 'gastly misdreavus phantump drifloon sinistea', { wx: ['fog'] }),
  ...g([F], 'haunter spiritomb dusclops mimikyu', { wx: ['fog'], rare: true }),
  ...g([F], 'volbeat illumise', { when: NIGHT, months: SUMMER }),
  // 모래바람 사막 (Route 111 / Desert Resort / Route 228)
  ...g([D], 'sandshrew trapinch cacnea baltoy sandile hippopotas skorupi drilbur darumaka dwebble yamask maractus scraggy silicobra helioptile nacli rhyhorn cubone diglett geodude phanpy gligar numel larvesta sigilyph', { when: DAYS }),
  ...g([D], 'vibrava cacturne krokorok sandslash dugtrio graveler marowak donphan claydol scrafty sandaconda', { rare: true }),
  ...g([D], 'yamask cacnea sandile gligar trapinch baltoy', { when: NIGHT }),
  ...g([D], 'gible larvitar axew druddigon anorith lileep archeops cofagrigus', { rare: true }),
  ...g([D], 'sandile trapinch cacnea helioptile numel maractus', { wx: ['heat'] }),
  ...g([D], 'heliolisk krookodile flygon', { wx: ['heat'], rare: true }),
  ...g([D], 'hippopotas sandshrew drilbur gligar', { wx: ['sand'] }),
  ...g([D], 'hippowdon excadrill gliscor garchomp', { wx: ['sand'], rare: true }),
  // 불꽃산 기슭 (Mt. Chimney / Fiery Path / Jagged Pass / Route 113's ash / Wela Volcano)
  ...g([V], 'numel slugma torkoal magby ponyta vulpix growlithe houndour salandit fletchinder litleo larvesta heatmor charcadet sizzlipede rolycoly spoink machop grimer koffing spinda skarmory', {}),
  ...g([V], 'camerupt magcargo magmar rapidash arcanine houndoom salazzle pyroar carkol centiskorch machoke grumpig', { rare: true }),
  ...g([V], 'charmander cyndaquil torchic chimchar tepig fennekin litten scorbunny fuecoco turtonator darmanitan', { rare: true }),
  ...g([V], 'torkoal salandit sizzlipede litleo', { wx: ['heat'] }),
  ...g([V], 'magmortar typhlosion charizard', { wx: ['heat'], rare: true }),
  // 안개 늪지 (Route 120 / the Great Marsh / Paldea's Asado Desert-side marshes / Route 14's swamp; puddles and long grass)
  ...g([SW], 'wooper croagunk stunfisk shellos lotad yanma barboach tympole wooperpaldea bellsprout carnivine surskit paras psyduck poliwag venonat grimer ekans skorupi gulpin tangela budew bidoof exeggcute marill dewpider toedscool', { when: DAYS }),
  ...g([SW], 'quagsire toxicroak gastrodon lombre whiscash palpitoad clodsire weepinbell masquerain parasect poliwhirl venomoth arbok drapion swalot bibarel roselia tropius azumarill', { rare: true }),
  ...g([SW], 'ludicolo yanmega seismitoad politoed muk tangrowth araquanid toedscruel marshtomp mudkip swampert froakie', { rare: true }),
  ...g([SW], 'croagunk venonat stunfisk hoothoot spinarak gastly grimer barboach wooper paras', { when: NIGHT }),
  ...g([SW], 'goomy lotad surskit tympole tadbulb psyduck', { wx: ['rain'] }),
  ...g([SW], 'sliggoo goodra bellibolt politoed', { wx: ['rain'], rare: true }),
  ...g([SW], 'gastly shuppet duskull misdreavus', { wx: ['fog'] }),
  ...g([SW], 'haunter dusclops', { wx: ['fog'], rare: true }),
  // 고대 유적 (the Regi chambers, Relic Castle, the Ruins of Alph, Dreamyard, Route 228's ruins, Paldea's shrines)
  ...g([R], 'unown baltoy bronzor sigilyph yamask golett sableye natu elgyem nosepass zubat woobat onix geodude sandshrew espurr hatenna rolycoly honedge solrock lunatone gimmighoul', {}),
  ...g([R], 'claydol bronzong cofagrigus golurk xatu beheeyem runerigus golbat doublade meowstic stonjourner', { rare: true }),
  ...g([R], 'kabuto omanyte aerodactyl archen aegislash gholdengo spiritomb', { rare: true }),
  ...g([R], 'litwick shuppet sinistea', { when: NIGHT }),
  ...g([R], 'lampent chandelure dusclops polteageist', { when: NIGHT, rare: true }),
  // 하늘기둥 정상 (Sky Pillar's roof, Dragonspiral Tower, the Spear Pillar: birds and dragons of the high sky)
  ...g([S], 'swablu noibat rookidee starly rufflet vullaby skarmory tropius bagon togetic hawlucha staravia', { when: DAYS }),
  ...g([S], 'altaria noivern corviknight staraptor braviary mandibuzz shelgon togekiss drampa archeops pidgeot fearow kilowattrel bombirdier', { rare: true }),
  ...g([S], 'salamence dragonite', { rare: true }),
  ...g([S], 'noibat clefairy minior lunatone solrock', { when: NIGHT }),
  // 전설급 (owner's call: they turn up now and then)
  ...g([P], 'raikou entei', { when: DARK, legend: true }),
  ...g([B], 'suicune', { wx: ['rain'], legend: true }),
  ...g([P], 'latias latios', { when: DAYS, legend: true }),
  ...g([P], 'mew', { when: DAYS, legend: true }),
  ...g([P], 'celebi', { when: ['dawn', 'morning'], months: SPRING, legend: true }),
  ...g([P], 'shaymin', { when: DAYS, months: SPRING, legend: true }),
  ...g([P], 'jirachi', { when: DARK, wx: ['clear'], legend: true }),
  ...g([P], 'articuno', { wx: ['snow'], legend: true }),
  ...g([P], 'zapdos', { wx: ['rain'], legend: true }),
  ...g([P], 'moltres', { when: DAYS, months: SUMMER, legend: true }),
  ...g([P], 'hooh', { when: ['dawn'], wx: ['clear'], legend: true }),
  ...g([B], 'lugia', { when: DARK, legend: true }),
  // 뉴보라 발전소 (New Mauville, Kanto's Power Plant, the Virbank Complex and Chargestone Cave): Electric and Steel Pokemon
  // round the machines, the ones that live on scrap and sludge; Zapdos (Kanto's plant) and Regieleki as rare as any legend
  ...g([NM], 'voltorb magnemite pikachu pichu elekid mareep electrike shinx pachirisu plusle minun blitzle joltik tynamo emolga helioptile dedenne charjabug togedemaru yamper toxel pawmi klink porygon grimer koffing trubbish', {}),
  ...g([NM], 'voltorbhisui', {}),
  ...g([NM], 'electrode magneton magnezone raichu electabuzz electivire ampharos manectric luxray zebstrika galvantula eelektrik eelektross heliolisk vikavolt boltund toxtricity pawmot klang klinklang porygon2 porygonz jolteon muk weezing garbodor bellibolt pincurchin morpeko electrodehisui golemalola revavroom', { rare: true }),
  ...g([NM], 'rotom', { rare: true, boost: 3 }),
  ...g([NM], 'zapdos regieleki', { legend: true }),
  ...g([B], 'uxie mesprit azelf keldeo manaphy', { legend: true }),
  ...g([P], 'meloetta', { when: ['evening', 'night'], legend: true }),
  ...g([P], 'darkrai', { when: ['late'], legend: true }),
  ...g([MW, SW], 'ursalunabloodmoon', { when: DARK, legend: true }),
  ...g([P], 'cobalion virizion terrakion tapukoko zeraora', { legend: true }),
  ...g([M], 'regirock registeel heatran diancie', { legend: true }),
  ...g([M], 'regice', { months: WINTER, legend: true }),
  // the snowy plateau (Route 216 / 217, the Crown Tundra): ice Pokemon all year
  ...g([SN], 'snorunt swinub spheal snover cubchoo vanillite bergmite snom cetoddle smoochum delibird', {}),
  ...g([SN], 'sneasel stantler frigibax glalie froslass piloswine mamoswine abomasnow beartic avalugg cetitan vanilluxe sealeo walrein frosmoth weavile', { rare: true }),
  ...g([SN], 'sneasel weavile', { when: NIGHT }),
  ...g([SN], 'articuno regice', { legend: true }),
  ...g([SN], 'kyurem glastrier', { wx: ['snow'], legend: true }),
  // 얼음 동굴 (under the snowfield, its floor all ice): cave-dwelling ice Pokemon, Regice far more often than outside
  ...g([IC], 'snorunt sneasel bergmite spheal swinub smoochum snom cubchoo', {}),
  ...g([IC], 'glalie froslass avalugg walrein mamoswine weavile frosmoth beartic cryogonal', { rare: true }),
  ...g([IC], 'zubat golbat woobat vanillite vanillish delibird jynx piloswine cetoddle frigibax arctibax amaura sealeo', {}),
  ...g([IC], 'crobat swoobat vanilluxe cetitan baxcalibur aurorus crabominable', { rare: true }),
  ...g([IC], 'regice', { legend: true, boost: 6 }),
  // 외딴 섬 (the Lapras ferry; Alola's and the southern seas' Pokemon): the shore, the lagoon, the warm grass
  ...g([IS], 'wingull pelipper corsola luvdisc exeggcute pyukumuku wishiwashi mareanie staryu chinchou clamperl wailmer sandygast crabrawler pikipek trumbeak slowpoke shellder krabby corphish finizen wattrel arrokuda horsea mantyke alomomola', {}),
  ...g([IS], 'oricorio oricoriopompom oricoriopau oricoriosensu tropius comfey squawkabilly flamigo cramorant', { when: DAYS }),
  ...g([IS], 'exeggutoralola raichualola marowakalola toxapex bruxish dhelmise mantine lapras starmie lanturn huntail gorebyss relicanth wailord palossand toucannon slowbro cloyster kingler palafin kilowattrel tatsugiri barraskewda seadra kingdra hawlucha', { rare: true }),
  ...g([IS], 'minior', { when: DARK, wx: ['clear'], rare: true }),
  ...g([IS], 'latias latios manaphy phione tapufini', { legend: true }),
  ...g([IS], 'kyogre', { wx: ['rain'], legend: true }),
  ...g([IS], 'lugia', { when: DARK, legend: true }),
  // 달빛 숲 (open at night): ghosts, dark and fairy Pokemon of the old wood; Cresselia on a real full-moon night
  ...g([MW], 'gastly haunter misdreavus shuppet duskull drifloon litwick phantump pumpkaboo sinistea greavard murkrow purrloin zorua impidimp morgrem nickit houndour clefairy cleffa snubbull ralts flabebe spritzee swirlix morelull hatenna hoothoot noctowl oddish gloom woobat zubat golbat munna', {}),
  ...g([MW], 'gengar mismagius banette dusclops dusknoir drifblim lampent chandelure trevenant gourgeist polteageist houndstone honchkrow sableye spiritomb zoroark liepard umbreon absol grimmsnarl thievul houndoom clefable granbull kirlia gardevoir floette florges aromatisse slurpuff shiinotic mimikyu hattrem hatterene vileplume bellossom musharna crobat swoobat lunatone mothim', { rare: true }),
  ...g([MW], 'cresselia', { legend: true, fullMoon: true, boost: 40 }),
  ...g([MW], 'darkrai marshadow', { when: DARK, legend: true }),
  // 꽃밭 언덕 (south of the marsh): flower and fairy Pokemon of the meadows (Route 212's flower fields, Kalos' Route 7, Alola's
  // Ula'ula meadow); sunflowers in summer, Deerling's herds in autumn, fireflies on summer nights; Shaymin among the flowers
  ...g([FH], 'flabebe cottonee petilil oddish hoppip sunkern combee cutiefly budew bounsweet spritzee swirlix fomantis gossifleur deerling marill azurill jigglypuff igglybuff clefairy cleffa togepi snubbull caterpie scatterbug ralts skiddo', { when: DAYS }),
  ...g([FH], 'floette florges whimsicott lilligant bellossom vileplume skiploom jumpluff vespiquen ribombee comfey steenee tsareena roselia roserade aromatisse slurpuff lurantis eldegoss vivillon butterfree beautifly azumarill wigglytuff clefable togetic togekiss granbull sylveon kirlia gardevoir', { when: DAYS, rare: true }),
  ...g([FH], 'sunflora', { rare: true, months: SUMMER, boost: 3 }),
  ...g([FH], 'sawsbuck', { rare: true, months: AUTUMN, boost: 3 }),
  ...g([FH], 'volbeat illumise', { when: NIGHT, months: SUMMER, boost: 2 }),
  ...g([FH], 'oddish gloom hoothoot morelull', { when: NIGHT }),
  ...g([FH], 'shaymin', { legend: true }),
  ...g([FH], 'enamorus', { legend: true, months: SPRING }),
  ...g([F], 'celebi', { when: ['dawn', 'morning'], legend: true }),
  ...g([F], 'shaymin', { when: DAYS, months: SPRING, legend: true }),
  ...g([F], 'virizion zarude', { legend: true }),
  ...g([D], 'regirock landorus groudon', { when: DAYS, legend: true }),
  ...g([V], 'heatran entei moltres volcanion groudon', { legend: true }),
  ...g([V], 'hooh', { when: ['dawn'], legend: true }),
  ...g([SW], 'azelf', { wx: ['fog'], legend: true }),
  ...g([R], 'regirock regice registeel regieleki regidrago', { legend: true }),
  ...g([S], 'rayquaza latias latios', { legend: true }),
  ...g([S], 'deoxys', { when: DARK, wx: ['clear'], legend: true }),
  // 포모나의 모습 (owner's call, 2026-12: met outdoors too), each where its lore puts it (uniqueDex.ts); rarer than their originals' commons
  ...g([MW, V], 'musharnapomona', { when: NIGHT, rare: true, boost: 2 }),        // never sleeps deeply, smoke of fear
  ...g([B, IS], 'starmiepomona', { when: NIGHT, rare: true, boost: 2 }),
  ...g([F, MW], 'noctowlpomona', { when: NIGHT, rare: true, boost: 2 }),         // the druid of the wood
  ...g([SN, IC], 'mightyenapomona', { rare: true, boost: 2 }),                   // changed at the pole
  ...g([SW], 'toxicroakpomona', { rare: true, boost: 2 }),
  ...g([SF, IS], 'dragalgepomona', { rare: true, boost: 2 }),                    // clear water
  ...g([P, FH], 'tsareenapomona', { when: DAYS, rare: true, boost: 2 }),         // picks up what people drop
  ...g([P, FH], 'swannapomona', { when: DAYS, rare: true, boost: 2 }),           // close to people
  ...g([SN], 'dustoxpomona', { when: NIGHT, rare: true, boost: 2 }), ...g([IC], 'dustoxpomona', { rare: true, boost: 2 }),
  ...g([IC, TR], 'auroruspomona', { rare: true, boost: 2 }),                     // lived on under water
  ...g([R], 'lucariopomona', { legend: true }),                                  // the old kingdom's god: its boss fight first (legend/list.ts)
  // 대공동 (Area Zero under 고대 유적; owner's pick 11): mostly ordinary Pokemon of the great crater, the Glimmet line on every
  // floor. Paradox Pokemon live ONLY here (owner's call): ancient ones by day, future ones by night, PARADOX_SHARE of all
  // visitors on each floor; 코라이돈 / 미라이돈 / 테라파고스 are met in raids alone (raid/dens.ts).
  ...g([CT], 'glimmet psyduck swablu flabebe rufflet rookidee pawmi fletchling surskit dunsparce girafarig meditite tandemaus flittle', { when: SUNUP }),
  ...g([CT], 'glimmet venonat psyduck dunsparce hoothoot tandemaus flittle salandit oddish noctowl girafarig', { when: SUNDOWN }),
  ...g([CT], 'golduck altaria masquerain floette corviknight braviary pawmot talonflame dudunsparce farigiraf medicham espathra chansey hawlucha', { rare: true }),
  ...g([CT], 'venomoth umbreon', { when: SUNDOWN, rare: true }),
  ...g([CT], 'greattusk screamtail brutebonnet sandyshocks', { when: SUNUP, share: PARADOX_SHARE[CT] }),
  ...g([CT], 'irontreads ironbundle ironhands ironthorns', { when: SUNDOWN, share: PARADOX_SHARE[CT] }),
  ...g([CM], 'glimmet nacli rolycoly roggenrola rockruff dwebble binacle basculin buizel wiglett psyduck noibat', {}),
  ...g([CM], 'zubat golbat woobat noibat salandit', { when: SUNDOWN }),
  ...g([CM], 'glimmora naclstack garganacl carkol coalossal boldore noivern golduck floatzel crustle barbaracle lycanroc milotic bombirdier orthworm swoobat', { rare: true }),
  ...g([CM], 'greattusk screamtail brutebonnet sandyshocks fluttermane slitherwing', { when: SUNUP, share: PARADOX_SHARE[CM] }),
  ...g([CM], 'irontreads ironbundle ironhands ironthorns ironjugulis ironmoth', { when: SUNDOWN, share: PARADOX_SHARE[CM] }),
  ...g([CL], 'glimmet carbink bronzor roggenrola nacli beldum gible deino sableye solosis elgyem', {}),
  ...g([CL], 'glimmora bronzong gabite zweilous metang boldore gigalith garganacl duosion reuniclus beheeyem drampa sigilyph', { rare: true }),
  ...g([CL], 'garchomp hydreigon', { rare: true }),
  ...g([CL], 'fluttermane slitherwing roaringmoon walkingwake gougingfire ragingbolt greattusk screamtail brutebonnet sandyshocks', { when: SUNUP, share: PARADOX_SHARE[CL] }),
  ...g([CL], 'ironjugulis ironmoth ironvaliant ironleaves ironboulder ironcrown irontreads ironbundle ironhands ironthorns', { when: SUNDOWN, share: PARADOX_SHARE[CL] }),
  // every other Pokemon, placed by type and stage by tools/wildgen.ts (src/data/wildmore.json): all can be met somewhere
  ...(WILD_MORE as WildDef[]),
];
/** A wild one is shiny 1 time in this many (seeded per player, the same on all of their devices). */
export const WILD_SHINY = 200;
/** A visitor's tier: 600족 lines, Ultra Beasts, Paradox Pokemon and rare forms (passives.ts isRare) are 'elite' whatever WILD says. */
export type WildTier = 'common' | 'rare' | 'elite' | 'legend';
const tierMemo = new WeakMap<WildDef, WildTier>();
export function wildTier(p: WildDef): WildTier {
  let t = tierMemo.get(p); if (!t) tierMemo.set(p, t = isParadox(p.sp) ? 'elite' : p.legend ? 'legend' : isRare(p.sp) ? 'elite' : p.rare ? 'rare' : 'common'); return t;
}
/** Each tier's share of all visitors, however many kinds it has (2026-12, owner's call: rare ones must be rare as a class,
 *  not only one by one; a place with 200 rare kinds used to show a rare one every few visitors). Commons get the rest. */
export const TIER_SHARE: Record<Exclude<WildTier, 'common'>, number> = { rare: 0.06, elite: 0.006, legend: 0.0002 };   // (legend: a tenth of what it was since 2026-12-29: they are met in raids now, game/raid/dens.ts)
/** Draw weights for a pool: a tier's share split by `boost` among its kinds (a boosted tier's share grows with its average
 *  boost, at most x3: 얼음 동굴's Regice, the full moon's Cresselia); 타입 파워 (game/sandwich.ts) = that type's commons and rare
 *  ones x6, never elite or legend ones. */
export function wildWeights(pool: WildDef[], type: string | null = null): number[] {
  const tiers = pool.map(wildTier);
  const sum: Record<WildTier, number> = { common: 0, rare: 0, elite: 0, legend: 0 }, n = { common: 0, rare: 0, elite: 0, legend: 0 };
  pool.forEach((p, i) => { if (p.share) return; sum[tiers[i]] += p.boost ?? 1; n[tiers[i]]++; });
  const share: Record<WildTier, number> = { common: 0, rare: 0, elite: 0, legend: 0 };
  // a group with its own share (one per place and time of day): split evenly among its kinds
  const own = pool.filter(p => p.share), ownShare = own[0]?.share ?? 0;
  let other = ownShare;
  for (const t of ['rare', 'elite', 'legend'] as const) if (n[t]) { share[t] = TIER_SHARE[t] * Math.min(3, sum[t] / n[t]); other += share[t]; }
  share.common = n.common ? Math.max(0, 1 - other) : 0;
  return pool.map((p, i) => {
    if (p.share) return ownShare / own.length;
    const t = tiers[i];
    return share[t] * (p.boost ?? 1) / sum[t] * (type && (t === 'common' || t === 'rare') && species(p.sp).types.includes(type) ? 6 : 1);
  });
}
export function wildPool(place: WildPlace, slot: DaySlot, wx: Wx | Wx[], month: number): WildDef[] {
  const ws = Array.isArray(wx) ? wx : [wx];
  return WILD.filter(w => w.where.includes(place) && defOpen(w, slot, ws, month));
}
/** Who may come and how likely each is: the same for as long as the part of the day, the weather and the month are (the town asks for every place, at every change of the save). */
const drawMemo = new Map<string, [WildDef, number][]>();
function drawOf(place: WildPlace, slot: DaySlot, wx: Wx | Wx[], month: number, full: boolean, type: string | null): [WildDef, number][] {
  const key = `${place}|${slot}|${wx}|${month}|${full}|${type}`, had = drawMemo.get(key); if (had) return had;
  const pool = wildPool(place, slot, wx, month).filter(p => !p.fullMoon || full), ws = wildWeights(pool, type), out = pool.map((p, k) => [p, ws[k]!] as [WildDef, number]);
  if (drawMemo.size > 300) drawMemo.clear(); drawMemo.set(key, out); return out;
}
/** Whether a kind may come at this part of the day, weather and month (its place apart). */
export const defOpen = (w: WildDef, slot: DaySlot, ws: Wx[], month: number) => (!w.when || w.when.includes(slot)) && (!w.wx || w.wx.some(x => ws.includes(x))) && (!w.months || w.months.includes(month));
export interface WildSpot { id: string; sp: string; x: number; y: number; shiny: boolean; legend: boolean; slot: number; w: number; /** it is in the water (wetTiles) */ sea?: boolean }
// Visitors (owner's call, 2026-12): each player sees their OWN (seeded by `salt` = meta.wildSalt, so shinies and catches are
// personal), several per place: a place has WILD_SLOTS-ish slots by its size, and each slot's visitor changes every WILD_SEG
// on its own (slots staggered across the segment, a short empty gap before the next one comes), so they come and go one by
// one. The town keeps what it shows while you stay on a map (ui/screens/useTownLife.ts pins), so nothing vanishes under you.
export const WILD_SEG = 7 * 60_000;
/** Slots a place gets for its open tiles (4-9); `extra` = 출현 파워 adds two a step. */
export const wildSlots = (tiles: number, extra = 0) => Math.max(4, Math.min(9, Math.round(tiles / 50))) + extra * 2;
/** Each slot holds a visitor this share of segments (else it stays empty that segment). */
export const WILD_FILL = 0.85;
/** The wild Pokemon on a map now for this player (salt): staggered slots, the same on all of their devices. */
export function wildNow(place: WildPlace, now: number, wx: Wx | Wx[], tiles: [number, number][], shinyMult = 1, extra = 0, type: string | null = null, salt = 0, wet: [number, number][] = []): WildSpot[] {
  if (!tiles.length) return [];
  const k = wildSlots(tiles.length, extra);
  const out: WildSpot[] = [];
  for (let i = 0; i < k; i++) {
    const off = Math.floor((i * WILD_SEG) / k);
    const seg = Math.floor((now - off) / WILD_SEG), start = seg * WILD_SEG + off;
    const rng = new Rng(hash(`wild:${salt}:${place}:${i}:${seg}`));
    const here = rng.next() < WILD_FILL;
    const gap = rng.int(20, 80) * 1000;           // it walks in a little after the last one left
    const d = new Date(start);
    const draw = drawOf(place, slotOf(d.getHours()), wx, d.getMonth() + 1, isFullMoon(start), type);
    if (!draw.length) continue;
    const def = rng.weighted(draw);
    const ti = rng.int(0, tiles.length - 1), sea = wet.length > 0 && aquatic(def.sp), [x, y] = sea ? wet[ti % wet.length]! : tiles[ti]!;
    const shiny = rng.next() < shinyMult / WILD_SHINY;   // 탐험가 반짝임 감지 raises the odds (one draw either way)
    if (!here || now < start + gap || out.some(o => o.sp === def.sp)) continue;
    out.push({ id: `wild:${def.sp}:${place}:${i}:${seg}`, sp: def.sp, x, y, shiny, legend: !!def.legend, slot: i, w: Math.floor(start / 60_000), ...(sea ? { sea: true } : {}) });
  }
  return out;
}
export interface SightEntry { n: number; d: number; w?: number; shiny?: boolean; c?: number; /** 포획 크기 기록판: the biggest / smallest scale (0-255) caught (catch.ts noteSize) */ big?: number; small?: number; /** 무게 기록: the heaviest / lightest caught, tenths of a kg (catch.ts weightTenths) */ heavy?: number; light?: number }
/** Note a sighting (once per window per species). Returns true if it is the first ever. */
export function noteSighting(meta: Meta, sp: string, w: number, day = today(), shiny = false): { first: boolean; counted: boolean; firstShiny: boolean; lvUp?: number } {
  const s = (meta.sightings ??= {});
  const e = s[sp];
  if (e?.w === w) return { first: false, counted: false, firstShiny: false };
  s[sp] = { n: (e?.n ?? 0) + 1, d: Math.min(e?.d ?? day, day), w, ...(shiny || e?.shiny ? { shiny: true } : {}) };
  if (shiny) noteStat(meta, 'sightShiny');
  noteStat(meta, 'sighting');
  const k = exploreTune(meta);
  const lvUp = gainXp(meta, 'explorer', (e ? EXPLORE_XP.photo : EXPLORE_XP.newPhoto) * k.photo);
  if (!e) placeDexGifts(meta);
  return { first: !e, counted: true, firstShiny: shiny && !e?.shiny, ...(lvUp ? { lvUp } : {}) };
}
export const sightKinds = () => [...new Set(WILD.map(w => w.sp))];
// 장소별 도감 보상 (owner's pick 7): photographing a place's kinds pays at each step, through the inbox (once per id).
export const PLACE_STEPS: [number, number][] = [[0.25, 2000], [0.5, 5000], [0.75, 10000], [1, 25000]];
/** The kinds that come to a place. */
export const placeKinds = (place: WildPlace) => [...new Set(WILD.filter(w => w.where.includes(place)).map(w => w.sp))];
export function placeProgress(meta: Meta, place: WildPlace): { seen: number; caught: number; total: number } {
  const ks = placeKinds(place), s = meta.sightings ?? {};
  return { seen: ks.filter(k => s[k]?.n).length, caught: ks.filter(k => s[k]?.c).length, total: ks.length };
}
export function placeDexGifts(meta: Meta) {
  for (const p of WILD_PLACES) {
    const { seen, total } = placeProgress(meta, p);
    if (!total) continue;
    for (const [k, tp] of PLACE_STEPS) if (seen >= Math.ceil(total * k)) addGift(meta, `placedex:${p}:${k * 100}`, `${WILD_PLACE_NAME[p]} 목격 도감 ${k * 100}% 달성 보상`, tp);
  }
}
