// 광장의 하루 · 다우징 · 야생 출몰 (2026-12): life in the plaza that follows the clock. Everything here is a pure function of
// the time (and the day's weather), so every device sees the same: who stands where at this hour, the day's hidden items,
// and the wild Pokemon dropping by this 20-minute window. ui/screens/useTownLife.ts turns them into town spots.
import type { Meta } from './types';
import { Rng } from './rng';
import { addTp, today } from './tp';
import { homeOf, giveItem, GOOD_NAME, type GoodId } from './home';
import { forgeOf, ORES, type Ore } from './forge';
import { itemName } from './items';
import { tackleOf, BAITS, type BaitId } from './games/fishing';
import { HELD } from './items';
import { noteStat } from './stats';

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
    dawn: { map: 'mauville', x: 34, y: 15, face: 'up', line: '아직 문 열기 전이에요! 상자 나르는 중이라… 물건은 해가 뜨면 보러 와 주세요.' },
    morning: { map: 'mauville', x: 39, y: 16, face: 'down', line: '어서 오세요~ 아침에 막 들여온 물건이 제일 좋아요. 노점 거리 한 바퀴 돌아보세요!' },
    day: { map: 'mauville', x: 39, y: 16, face: 'down', wander: 1, line: '점심 손님이 한바탕 지나갔어요. 이 시간엔 좀 한가하네요.' },
    evening: { map: 'corner', x: 16, y: 10, face: 'up', line: '장사 끝! 오늘 번 걸로 한 판만… 진짜 한 판만 할 거예요.' },
  }, wet: {
    morning: { map: 'mart', x: 9, y: 3, face: 'left', line: '비 오는 날엔 노점을 접어요. 대신 가게 구경이나 하려고요.' },
    day: { map: 'mart', x: 9, y: 3, face: 'left', line: '비가 언제 그치려나… 오늘 장사는 공쳤네요.' },
  } },
  { id: 'life_clerk', gfx: 'man_1', name: '탑 관리인 정호', at: {
    dawn: { map: 'mauville', x: 25, y: 22, face: 'up', line: '출근길이에요! 탑 관리 사무소는 도전자보다 먼저 문을 연답니다.' },
    morning: { map: 'towerlobby', x: 2, y: 7, face: 'right', line: '오늘도 도전자가 많네요. 접수처 앞 줄은 제가 정리하고 있어요.' },
    day: { map: 'towerlobby', x: 2, y: 7, face: 'right', line: '점심은 노점 거리에서 사 왔어요. 탑 관리인은 자리를 비울 수가 없거든요.' },
    evening: { map: 'mauville', x: 24, y: 28, face: 'down', wander: 2, line: '퇴근이다~! 오늘 하루도 무사히 끝났네요.' },
    night: { map: 'corner', x: 5, y: 4, face: 'down', line: '퇴근 후엔 슬롯 몇 판이 낙이죠. 집사람한텐 비밀이에요.' },
  }, wet: { dawn: { map: 'towerlobby', x: 2, y: 7, face: 'right', line: '비 때문에 일찍 들어왔어요. 우산이 뒤집혀서 혼났네요.' }, evening: null } },
  { id: 'life_granny', gfx: 'old_woman', name: '산책하는 할머니', at: {
    dawn: { map: 'mauville', x: 20, y: 33, face: 'left', wander: 1, line: '새벽 공기가 참 맑구나. 이 나이엔 아침잠이 없단다.' },
    morning: { map: 'house1', x: 8, y: 6, face: 'up', line: '손자가 여기 연구소에서 일한단다. 도시락을 갖다주러 왔지.' },
    day: { map: 'mauville', x: 15, y: 22, face: 'down', line: '볕이 좋구나. 이렇게 앉아서 지나가는 포켓몬들 보는 게 낙이란다.' },
    evening: { map: 'mart', x: 1, y: 6, face: 'right', line: '저녁거리 사러 왔단다. 요즘은 물건값이 많이 올랐어.' },
  }, wet: { dawn: null, day: { map: 'house1', x: 8, y: 6, face: 'up', line: '비가 오니 손자네 연구소에서 쉬어 가련다.' } } },
  { id: 'life_picnic', gfx: 'picnicker', name: '소풍 온 소녀', at: {
    morning: { map: 'mauville', x: 12, y: 24, face: 'right', wander: 2, line: '오늘은 광장으로 소풍 왔어요! 도시락은 점심때까지 참는 중이에요.' },
    day: { map: 'mauville', x: 12, y: 24, face: 'down', line: '도시락 다 먹었다! 이제 탑 구경 가야지.' },
    evening: { map: 'towerlobby', x: 20, y: 8, face: 'up', line: '탑 로비는 언제 봐도 멋져요. 나도 언젠가 저 위까지 올라갈 거예요!' },
  }, wet: { morning: null, day: { map: 'corner', x: 20, y: 10, face: 'up', line: '비 와서 소풍은 취소… 게임코너에서 놀다 갈래요.' } } },
  { id: 'life_eater', gfx: 'fat_man', name: '먹보 아저씨', at: {
    day: { map: 'mauville', x: 40, y: 17, face: 'up', line: '노점 거리에서 나는 냄새가 나를 부르는군! 오늘은 뭘 먹어 볼까.' },
    evening: { map: 'corner', x: 20, y: 10, face: 'up', line: '배도 부르겠다, 토토 화면이나 구경해야지. 오늘은 누가 이기려나.' },
    night: { map: 'mauville', x: 27, y: 30, face: 'down', wander: 1, line: '하암, 배불러… 소화시키려고 한 바퀴 도는 중이야.' },
  }, wet: { day: { map: 'mart', x: 1, y: 6, face: 'right', line: '비 오는 날엔 컵라면이지! 여기 신상 나왔대.' }, night: null } },
  { id: 'life_guard', gfx: 'black_belt', name: '야경꾼 무진', at: {
    late: { map: 'mauville', x: 25, y: 19, face: 'down', wander: 2, line: '이 시간까지 안 자고 뭐 하나? 광장은 내가 지키고 있으니 걱정 말게.' },
    dawn: { map: 'mauville', x: 25, y: 19, face: 'down', line: '교대 시간이 다 됐군. 밤새 별일 없었다네.' },
    night: { map: 'mauville', x: 25, y: 19, face: 'left', wander: 2, line: '밤엔 내가 광장을 돌지. 수상한 사람을 보면 바로 알려 주게!' },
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
export interface MapJson { w: number; h: number; pad: number; walk: string[]; warps: { x: number; y: number }[] }
/** The map's walkable tiles (unpadded) in its largest connected area, minus the tiles at and beside its warps. */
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
  return best.map(i => [i % w, Math.floor(i / w)] as [number, number]).filter(([x, y]) => !nearWarp(x, y)).map(([x, y]) => [x - m.pad, y - m.pad] as [number, number]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

// The farm has no follower to sense them (no follower on the home maps), so the mine takes its place.
export const DOWSE_MAPS = ['mauville', 'asdal/beach', 'asdal/underground'] as const;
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
export type DowseLoot = { kind: 'tp'; n: number } | { kind: 'item'; key: string; n: number } | { kind: 'held'; key: string } | { kind: 'bait'; key: string; n: number } | { kind: 'ore'; key: string; n: number };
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
  if (map === 'asdal/beach') {
    if (r < 0.45) return { kind: 'item', key: 'good:pearl', n: rng.int(2, 5) };
    if (r < 0.75) return { kind: 'bait', key: rng.pick(['honey', 'lure']), n: rng.int(3, 6) };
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
    case 'bait': return `${BAITS[l.key as BaitId].name} ${l.n}개`;
    case 'ore': return `${ORES[l.key as Ore].name} ${l.n}개`;
  }
}
export const dowseOf = (meta: Meta, day = today()): DowseSave => {
  const d = (meta.dowse ??= {});
  if (d.day !== day) { d.day = day; d.got = []; }
  return d;
};
export const dowseTaken = (meta: Meta, id: string) => (meta.dowse?.got ?? []).includes(id);
/** Pick a hidden item up (once). */
export function takeDowse(meta: Meta, id: string, day = today()): DowseLoot | null {
  if (!id.startsWith(`${day}:`)) return null;
  const d = dowseOf(meta, day);
  if (d.got!.includes(id)) return null;
  const loot = dowseLoot(id);
  switch (loot.kind) {
    case 'tp': addTp(meta, loot.n, 'dowse'); break;
    case 'item': giveItem(homeOf(meta), loot.key as never, loot.n); break;
    case 'ore': { const o = forgeOf(meta).ore; const k = loot.key as Ore; o[k] = (o[k] ?? 0) + loot.n; break; }
    case 'held': { const b = (meta.itemBag ??= {}); b[loot.key] = (b[loot.key] ?? 0) + 1; break; }
    case 'bait': { const t = tackleOf(meta); const k = loot.key as BaitId; t.bait = { ...(t.bait ?? {}), [k]: (t.bait?.[k] ?? 0) + loot.n }; break; }
  }
  d.got = [...d.got!, id];
  noteStat(meta, 'dowse');
  return loot;
}

// ---------------- 야생 출몰 · 목격 도감 ----------------
export const WILD_WINDOW = 20 * 60_000;
export const wildWindow = (now = Date.now()) => Math.floor(now / WILD_WINDOW);
export type WildPlace = 'mauville' | 'asdal/beach';
export interface WildDef { sp: string; where: WildPlace[]; when?: DaySlot[]; wx?: ('clear' | 'rain' | 'snow')[]; months?: number[]; rare?: boolean }
const DAYS: DaySlot[] = ['dawn', 'morning', 'day', 'evening'], NIGHT: DaySlot[] = ['evening', 'night', 'late'];
export const WILD: WildDef[] = [
  // the plaza, by day
  { sp: 'pidgey', where: ['mauville'], when: DAYS }, { sp: 'starly', where: ['mauville'], when: DAYS }, { sp: 'zigzagoon', where: ['mauville'], when: DAYS },
  { sp: 'lillipup', where: ['mauville'], when: DAYS }, { sp: 'skwovet', where: ['mauville'], when: DAYS }, { sp: 'pikipek', where: ['mauville'], when: DAYS },
  { sp: 'buneary', where: ['mauville'], when: DAYS }, { sp: 'minccino', where: ['mauville'], when: DAYS }, { sp: 'fletchling', where: ['mauville'], when: DAYS },
  { sp: 'pichu', where: ['mauville'], when: DAYS, rare: true }, { sp: 'eevee', where: ['mauville'], when: DAYS, rare: true },
  // the plaza, by night
  { sp: 'hoothoot', where: ['mauville'], when: NIGHT }, { sp: 'meowth', where: ['mauville'], when: NIGHT }, { sp: 'purrloin', where: ['mauville'], when: NIGHT },
  { sp: 'murkrow', where: ['mauville'], when: NIGHT }, { sp: 'gastly', where: ['mauville'], when: ['night', 'late'] }, { sp: 'misdreavus', where: ['mauville'], when: ['night', 'late'] },
  { sp: 'zorua', where: ['mauville'], when: ['night', 'late'], rare: true }, { sp: 'litwick', where: ['mauville'], when: ['night', 'late'], rare: true },
  // seasons (real month)
  { sp: 'cottonee', where: ['mauville'], when: DAYS, months: [3, 4, 5] }, { sp: 'flabebe', where: ['mauville'], when: DAYS, months: [3, 4, 5] },
  { sp: 'combee', where: ['mauville'], when: DAYS, months: [4, 5, 6] }, { sp: 'sewaddle', where: ['mauville'], when: DAYS, months: [6, 7, 8] },
  { sp: 'deerling', where: ['mauville'], when: DAYS, months: [9, 10, 11] }, { sp: 'pumpkaboo', where: ['mauville'], when: NIGHT, months: [10, 11] },
  { sp: 'snorunt', where: ['mauville', 'asdal/beach'], months: [12, 1, 2] }, { sp: 'swinub', where: ['mauville'], when: DAYS, months: [12, 1, 2] },
  // weather
  { sp: 'lotad', where: ['mauville', 'asdal/beach'], wx: ['rain'] }, { sp: 'surskit', where: ['mauville'], wx: ['rain'] }, { sp: 'goomy', where: ['mauville'], wx: ['rain'], rare: true },
  { sp: 'absol', where: ['mauville'], wx: ['rain'], when: ['night', 'late'], rare: true }, { sp: 'snover', where: ['mauville'], wx: ['snow'] }, { sp: 'cubchoo', where: ['mauville'], wx: ['snow'] },
  // the beach
  { sp: 'wingull', where: ['asdal/beach'] }, { sp: 'krabby', where: ['asdal/beach'], when: DAYS }, { sp: 'corphish', where: ['asdal/beach'], when: DAYS },
  { sp: 'shellos', where: ['asdal/beach'] }, { sp: 'sandygast', where: ['asdal/beach'], when: NIGHT }, { sp: 'slowpoke', where: ['asdal/beach'] },
  { sp: 'psyduck', where: ['asdal/beach'], when: DAYS }, { sp: 'staryu', where: ['asdal/beach'], when: ['night', 'late'] }, { sp: 'pyukumuku', where: ['asdal/beach'], when: DAYS },
  { sp: 'wiglett', where: ['asdal/beach'], when: DAYS }, { sp: 'dratini', where: ['asdal/beach'], rare: true }, { sp: 'lapras', where: ['asdal/beach'], wx: ['rain'], rare: true },
];
export function wildPool(place: WildPlace, slot: DaySlot, wx: 'clear' | 'rain' | 'snow', month: number): WildDef[] {
  return WILD.filter(w => w.where.includes(place) && (!w.when || w.when.includes(slot)) && (!w.wx || w.wx.includes(wx)) && (!w.months || w.months.includes(month)));
}
/** The wild Pokemon on a map this window: 0-2, the same on every device. */
export function wildNow(place: WildPlace, now: number, wx: 'clear' | 'rain' | 'snow', tiles: [number, number][]): { id: string; sp: string; x: number; y: number }[] {
  if (!tiles.length) return [];
  const w = wildWindow(now), d = new Date(now);
  const pool = wildPool(place, slotOf(d.getHours()), wx, d.getMonth() + 1);
  if (!pool.length) return [];
  const rng = new Rng(hash(`wild:${place}:${w}`));
  const n = rng.weighted<number>([[0, 3], [1, 5], [2, 2]]);
  const out: { id: string; sp: string; x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const def = rng.weighted(pool.map(p => [p, p.rare ? 1 : 10] as [WildDef, number]));
    if (out.some(o => o.sp === def.sp)) continue;
    const [x, y] = tiles[rng.int(0, tiles.length - 1)];
    out.push({ id: `wild:${def.sp}:${w}`, sp: def.sp, x, y });
  }
  return out;
}
export interface SightEntry { n: number; d: number; w?: number; shiny?: boolean }
/** Note a sighting (once per window per species). Returns true if it is the first ever. */
export function noteSighting(meta: Meta, sp: string, w: number, day = today()): { first: boolean; counted: boolean } {
  const s = (meta.sightings ??= {});
  const e = s[sp];
  if (e?.w === w) return { first: false, counted: false };
  s[sp] = { n: (e?.n ?? 0) + 1, d: Math.min(e?.d ?? day, day), w };
  noteStat(meta, 'sighting');
  return { first: !e, counted: true };
}
export const sightKinds = () => [...new Set(WILD.map(w => w.sp))];
