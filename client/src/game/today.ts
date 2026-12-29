// 오늘 화면 (owner's pick 22, 2026-12): what is ready to take, what is open right now and what is left of the day, on one page
// (ui/components/Today.tsx: the phone's app, the X menu and the quick search). Read-only: everything is worked out on a copy.
import { NEW_FARM } from './farm/flag';
import { farmRows, type FarmRow } from './farm/notes';
import type { Meta } from './types';
import { homeOf, tick, plotIds, plotState, petGift, agingOf, agedStar, stormOfDay, rainyAt } from './home';
import { barnReady } from './barn';
import { mushReady } from './mushroom';
import { asksNow } from './farmLife';
import { thiefHere } from './thief';
import { forgeOf } from './forge';
import { readyTrips, activeTrips, TRIP_SLOTS } from './expedition';
import { bathers, spaFull } from './spa';
import { today } from './tp';
import { riftAt, nextRift } from './mine';
import { DOWSE_MAPS, DOWSE_PER_MAP, ICE_TREASURE, iceTreasureId, dowseTaken, WILD_PLACE_NAME, type WildPlace } from './townLife';
import { SEA_FINDS, seaFindTaken } from './seaLife';
import { PLANT_FINDS, plantFindTaken, NEWMAUVILLE } from './newMauville';
import { OBSTACLE_MAPS, OBSTACLES_PER_MAP } from './obstacles';
import { BOSSES, BAITS, RODS, tackleOf } from './games/fishing';
import { profLevel } from './skills';
import { ROAMERS, ROAM_FROM, roamAt, roamOf, roamOpen } from './roam';
import { isFullMoon, isNight } from './daylight';
import { POOL_MAP } from './monFinder';
import { mealNow } from './sandwich';

/** Where a row leads: a phone app, a 마이 하우스 tab, a place to fly to, a window. */
export type TodayGo = { farm: FarmRow['page'] } | { app: 'work' | 'trip' | 'map' | 'weather' } | { home: 'field' | 'craft' | 'pets' | 'barn' | 'mush' | 'log' } | { place: string } | { panel: 'inbox' } | { corner: 'fishdex' | 'sandwich' };
export type TodayGroup = 'take' | 'now' | 'left';
export interface TodayRow { id: string; group: TodayGroup; icon: string; name: string; text: string; go?: TodayGo; /** nothing left of it today */ done?: boolean; n?: number }
export const TODAY_GROUPS: [TodayGroup, string][] = [['take', '지금 받을 것'], ['now', '지금 열린 것'], ['left', '오늘 남은 것']];

const clock = (t: number) => { const d = new Date(t); return `${d.getHours()}시 ${String(d.getMinutes()).padStart(2, '0')}분`; };
export const minsText = (ms: number) => { const m = Math.max(1, Math.ceil(ms / 60_000)); return m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}` : `${m}분`; };

export function todayRows(live: Meta, now = Date.now()): TodayRow[] {
  const meta = structuredClone(live) as Meta, d = today(), out: TodayRow[] = [];
  const add = (group: TodayGroup, id: string, icon: string, name: string, text: string, go?: TodayGo, more: Partial<TodayRow> = {}) => out.push({ id, group, icon, name, text, go, ...more });

  // --- the farm and the things that run by themselves ---
  if (NEW_FARM) { if (live.farm) { try { tick(meta, now); } catch { /* the copy only */ } for (const r of farmRows(meta, now)) add(r.group, `farm:${r.id}`, r.icon, r.name, r.text, { farm: r.page }, r.n ? { n: r.n } : {}); } }
  else if (live.home) {
    const machines = (homeOf(meta).machines ?? []).filter(b => b.end <= now).length;   // before tick takes them out
    try { tick(meta, now); } catch { /* the copy only: the farm itself reports it */ }
    const h = homeOf(meta), st = plotIds(h).map(i => plotState(h, i, now));
    const ripe = st.filter(x => x === 'ripe').length, dry = st.filter(x => x === 'thirsty').length;
    if (ripe) add('take', 'ripe', '🌾', '다 자란 작물', `${ripe}칸`, { place: 'asdal/home' }, { n: ripe });
    if (dry) add('left', 'dry', '💧', '목마른 밭', `${dry}칸${rainyAt(now) ? ' (비가 와요)' : ''}`, { place: 'asdal/home' }, { n: dry });
    if (machines) add('take', 'machine', '⚙️', '가공기', `${machines}개 완성`, { app: 'work' }, { n: machines });
    const gifts = (meta.storage?.mons ?? []).filter(m => h.pets.includes(m.uid) && h.petDay[m.uid] !== d && petGift(m, () => 0.5)).length;
    if (gifts) add('take', 'pets', '🎁', '농장 포켓몬의 선물', `${gifts}마리가 기다려요`, { place: 'asdal/home' }, { n: gifts });
    const barn = barnReady(h); if (barn) add('take', 'barn', '🥚', '축사 생산물', `${barn}개`, { home: 'barn' }, { n: barn });
    const mush = mushReady(h); if (mush) add('take', 'mush', '🍄', '버섯 재배장', `${mush}칸 다 자람`, { home: 'mush' }, { n: mush });
    const aged = agingOf(h).filter(a => a && agedStar(a, now) > 0).length; if (aged) add('take', 'cask', '🛢️', '숙성통', `${aged}통 숙성됨`, { home: 'craft' }, { n: aged });
    const th = thiefHere(h, now); if (th) add('now', 'thief', '🐾', '밭 서리꾼', '아침 10시까지 농장에 숨어 있어요', { place: 'asdal/home' });
    const asks = asksNow(h, now); if (asks.length) { const n = asks.filter(a => !a.done).length; add('left', 'asks', '💬', '농장 포켓몬의 작은 부탁', n ? `${n}개 남음` : '모두 들어줬어요', { home: 'pets' }, { done: !n, n }); }
  }
  const smelt = (forgeOf(meta).smelt ?? []).filter(b => b.end <= now).length; if (smelt) add('take', 'smelt', '🔥', '제련로', `${smelt}개 완성`, { app: 'work' }, { n: smelt });
  const back = readyTrips(meta, now).length, away = activeTrips(meta).length;
  if (back) add('take', 'trip', '🎒', '파견 원정', `${back}팀 돌아옴`, { app: 'trip' }, { n: back });
  if (away < TRIP_SLOTS && (meta.storage?.mons.length ?? 0) >= 3) add('left', 'tripfree', '🎒', '파견 원정 보내기', `빈 자리 ${TRIP_SLOTS - away}팀`, { app: 'trip' }, { n: TRIP_SLOTS - away });
  const bath = bathers(meta), full = bath.filter(b => spaFull(meta, b.mon.uid, now)).length; if (full) add('take', 'spa', '♨️', '화산 온천', `${full}마리가 푹 쉬었어요`, { place: 'asdal/volcano' }, { n: full });
  const mail = (meta.inbox ?? []).filter(i => i.kind === 'gift' && !i.got).length; if (mail) add('take', 'mail', '🔔', '알림함 선물', `${mail}개`, { panel: 'inbox' }, { n: mail });

  // --- open right now ---
  const rf = riftAt(now), nx = nextRift(now);
  if (rf) add('now', 'rift', '⛏️', '깊은 균열', `열려 있어요! ${minsText(rf.end - now)} 뒤에 닫혀요`, { place: 'asdal/underground' });
  else if (nx) add('left', 'riftnext', '⛏️', '다음 깊은 균열', `${clock(nx.start)} (${minsText(nx.start - now)} 뒤)`, { app: 'weather' });
  const meal = mealNow(meta); if (meal) add('now', 'meal', '🍳', '식사 파워', `${minsText(meal.until - now)} 남음`, { corner: 'sandwich' });
  if (stormOfDay(d)) add('now', 'storm', '🌊', '폭풍우', '물빛 해변에 폭풍우가 몰아쳐요. 가이오가가 나올 수 있는 날', { place: 'asdal/beach' });
  if (isFullMoon()) add('now', 'moon', '🌕', '보름달', isNight() ? '지금 달빛 숲이 특별해요' : '오늘 밤 달빛 숲에 특별한 손님이 와요', { place: 'asdal/moonwood' });
  if (roamOpen(meta)) {
    const salt = meta.wildSalt ?? 0, free = ROAMERS.filter(r => !roamOf(meta, r).c), out2 = free.filter(r => roamAt(r, now, salt).showing).length;
    if (free.length) add(out2 ? 'now' : 'left', 'roam', '⚡', '배회 전설', out2 ? `지금 ${out2}마리가 어딘가에 모습을 드러냈어요` : `아직 못 잡은 ${free.length}마리가 떠돌고 있어요`, { app: 'map' });
  } else add('left', 'roam', '⚡', '배회 전설', `야생 포켓몬을 ${ROAM_FROM}마리 잡으면 나타나요 (지금 ${meta.stats?.catch ?? 0}마리)`, { app: 'map' });

  // --- once a day ---
  const tk = tackleOf(meta), lv = profLevel('angler', meta.angler?.xp ?? 0), caught = (id: string) => tk.boss?.[id] === d;
  const can = BOSSES.filter(b => b.rod <= tk.rod && lv >= b.boss!.lv && (!b.boss!.storm || stormOfDay(d)) && (!b.boss!.bait || (tk.bait[b.boss!.bait as keyof typeof BAITS] ?? 0) > 0));
  const bl = can.filter(b => !caught(b.id));
  if (!tk.rod) add('left', 'boss', '🎣', '보스 물고기', '낚시의 집에서 낚싯대를 사면 낚을 수 있어요', { place: 'asdal/beach' });
  else if (!can.length) add('left', 'boss', '🎣', '보스 물고기', `${RODS[tk.rod]?.name ?? '낚싯대'} · 낚시 레벨 ${lv}: 레벨 5와 좋은 낚싯대부터 나와요`, { corner: 'fishdex' });
  else add('left', 'boss', '🎣', '보스 물고기', bl.length ? `${bl.map(b => b.boss!.title.split(' ').pop()! + (b.night === 'only' ? '(밤)' : '')).join(' · ')}` : '오늘은 모두 낚았어요', { place: POOL_MAP[(bl[0] ?? can[0]!).pools[0]!] }, { done: !bl.length, n: bl.length });
  const got = new Set(meta.dowse?.day === d ? meta.dowse.got ?? [] : []);
  const dowse = DOWSE_MAPS.map(m => ({ m, n: DOWSE_PER_MAP - [...got].filter(id => id.startsWith(`${d}:${m}:`)).length })), dl = dowse.reduce((a, x) => a + Math.max(0, x.n), 0);
  const most = dowse.filter(x => x.n > 0);
  add('left', 'dowse', '🧭', '다우징', dl ? `${dl}개 남음 (${most.slice(0, 4).map(x => `${WILD_PLACE_NAME[x.m as WildPlace]} ${x.n}`).join(' · ')}${most.length > 4 ? ` 외 ${most.length - 4}곳` : ''})` : '모두 찾았어요', most[0] && { place: most[0].m }, { done: !dl, n: dl });
  const ob = (Object.keys(OBSTACLE_MAPS) as WildPlace[]).map(m => ({ m, n: OBSTACLES_PER_MAP - [...got].filter(id => id.startsWith(`${d}:obs:${m}:`)).length })), ol = ob.reduce((a, x) => a + Math.max(0, x.n), 0), of = ob.find(x => x.n > 0);
  add('left', 'obs', '🪨', '필드 장애물', ol ? `바위 · 덤불 ${ol}개 남음` : '모두 치웠어요', of && { place: of.m }, { done: !ol, n: ol });
  const finds = [!dowseTaken(meta, iceTreasureId(d)) && { t: '얼음 동굴 깊은 곳', p: ICE_TREASURE.map as string }, SEA_FINDS.some(f => !seaFindTaken(meta, f.id, d)) && { t: `바닷속 ${SEA_FINDS.filter(f => !seaFindTaken(meta, f.id, d)).length}곳`, p: 'asdal/beach' },
    PLANT_FINDS.some(f => !plantFindTaken(meta, f.id, d)) && { t: `뉴보라 발전소 ${PLANT_FINDS.filter(f => !plantFindTaken(meta, f.id, d)).length}곳`, p: NEWMAUVILLE }].filter(x => !!x);
  add('left', 'finds', '🎁', '하루 한 번 보물', finds.length ? finds.map(x => x.t).join(' · ') : '모두 찾았어요', finds[0] && { place: finds[0].p }, { done: !finds.length, n: finds.length });
  return out;
}
/** How many things wait to be taken (the menu row's note). */
export const todayReady = (rows: TodayRow[]) => rows.filter(r => r.group === 'take').length;
