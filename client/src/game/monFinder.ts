// 포켓몬 찾기 (owner's pick 22, 2026-12): everything that tells where one kind of Pokemon can be met: the wild places with
// their hours / weather / months and when it may next come, fishing spots, the scout, evolution, the roaming legends and the
// farm's thieves. Pure rules read off the other systems; ui/components/MonFinder.tsx shows them (the phone's 「포켓몬 찾기」).
import { ALL_SPECIES, evoConditionText, evolutions, koItem, koSpecies, prevoOf } from './dex';
import { FARM_MAP } from './farm/map';
import { WILD, defOpen, slotOf, wildWx, type WildDef, type WildPlace } from './townLife';
import { isFullMoon } from './daylight';
import { FISH, POOL_KO, RODS, fishTitle, spOf, type Pool } from './games/fishing';
import { ROAMERS, ROAM_PLACES, type Roamer } from './roam';
import { THIEVES } from './farm/raid';
import { scoutKind } from './scout';
import { denZones, nextDenOf, type Den } from './raid/dens';
import { eul } from './battle/josa';
import { searchNames } from './games/pokepedia';

export const findMons = (q: string, limit = 24) => searchNames(q, ALL_SPECIES, limit);

const HOUR = 3600_000;
/** How far ahead the next chance is looked for. */
export const AHEAD_DAYS = 14;
const openAt = (w: WildDef, place: WildPlace, t: number) => { const d = new Date(t); return defOpen(w, slotOf(d.getHours()), wildWx(place, t), d.getMonth() + 1) && (!w.fullMoon || isFullMoon(t)); };
/** When a kind may next come to `place` (now = it may already; null = not within AHEAD_DAYS). */
export function nextOpen(w: WildDef, place: WildPlace, now = Date.now()): number | null {
  if (openAt(w, place, now)) return now;
  for (let t = Math.floor(now / HOUR) * HOUR + HOUR, k = 0; k < AHEAD_DAYS * 24; k++, t += HOUR) if (openAt(w, place, t)) return t;
  return null;
}
export interface WildWhere { place: WildPlace; defs: WildDef[]; next: number | null }
export interface FishWhere { pool: Pool; map: string; rod: string; boss?: string; when: string }
export interface MonWhere {
  wild: WildWhere[]; fish: FishWhere[]; scout: 'pool' | 'special' | null;
  /** what it evolves from, and how */ from?: { sp: string; how: string };
  roam?: WildPlace[]; thief: boolean;
  /** its next raid (game/raid/dens.ts), if it comes to any: null = none within a week */ raid?: Den | null;
}
export const POOL_MAP: Record<Pool, string> = { lake: 'asdal/beach', river: 'asdal/beach', sea: 'asdal/beach', pond: FARM_MAP, ice: 'asdal/snowfield', reef: 'asdal/island', lagoon: 'asdal/island' };
/** How a species evolves into `sp`, in a few words. */
export function evoHow(from: string, sp: string): string {
  const e = evolutions(from).find(x => x.to === sp);
  if (!e) return '진화';
  const cond = evoConditionText(e);
  const how = e.by === 'item' ? `${koItem(e.item ?? '')} 사용` : e.by === 'trade' ? (e.item ? `${eul(koItem(e.item))} 지니고 통신교환` : '통신교환') : e.by === 'friendship' ? '친해진 뒤 레벨 업' : e.level ? `레벨 ${e.level}` : '레벨 업';
  return cond ? `${cond} ${how}` : how;
}
export function whereIs(sp: string, now = Date.now()): MonWhere {
  const by = new Map<WildPlace, WildDef[]>();
  for (const w of WILD) if (w.sp === sp) for (const p of w.where) by.set(p, [...(by.get(p) ?? []), w]);
  const wild = [...by].map(([place, defs]): WildWhere => {
    const ts = defs.map(d => nextOpen(d, place, now)).filter((t): t is number => t !== null);
    return { place, defs, next: ts.length ? Math.min(...ts) : null };
  }).sort((a, b) => (a.next ?? Infinity) - (b.next ?? Infinity));
  const fish = FISH.filter(f => spOf(f) === sp).flatMap(f => f.pools.map((pool): FishWhere => ({
    pool, map: POOL_MAP[pool], rod: RODS[f.rod]!.name, when: f.night === 'only' ? '밤에만' : f.night === 'more' ? '밤에 더 자주' : f.day ? '낮에만' : '', ...(f.boss ? { boss: fishTitle(f, koSpecies) } : {}),
  })));
  const prev = prevoOf(sp);
  return {
    wild, fish, scout: scoutKind(sp), ...(prev ? { from: { sp: prev, how: evoHow(prev, sp) } } : {}),
    ...((ROAMERS as readonly string[]).includes(sp) ? { roam: ROAM_PLACES[sp as Roamer] } : {}), thief: THIEVES.includes(sp),
    ...(denZones(sp).length ? { raid: nextDenOf(sp, now) } : {}),
  };
}
export const poolName = (p: Pool) => POOL_KO[p];
/** "지금" / "약 3시간 뒤" / "내일 밤" ... */
export function whenText(next: number | null, now = Date.now()): string {
  if (next === null) return `앞으로 ${AHEAD_DAYS}일 안에는 오지 않아요`;
  if (next <= now) return '지금 올 수 있어요';
  const h = Math.ceil((next - now) / HOUR);
  if (h < 12) return `약 ${h}시간 뒤부터`;
  const d = new Date(next), days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(new Date(now).setHours(0, 0, 0, 0)).getTime()) / (24 * HOUR));
  return `${days === 0 ? '오늘' : days === 1 ? '내일' : days === 2 ? '모레' : `${d.getMonth() + 1}월 ${d.getDate()}일`} ${d.getHours()}시쯤부터`;
}
