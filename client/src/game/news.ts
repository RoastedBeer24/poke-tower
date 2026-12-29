// 알림함 news the town checks every minute (ui/screens/TownLobby.tsx), each kind switched on / off in 설정 (Settings.notes,
// per device). The farm's own news is game/home.ts homeNews; here the rest: the 제련로, the mine's 깊은 균열 and the
// beach's storm day. Every notice has a key, so the same news is noted once (and once across devices).
import { NEW_FARM } from './farm/flag';
import { farmNews, type FarmNews } from './farm/notes';
import type { Meta } from './types';
import { addInbox } from './inbox';
import { homeNews, stormOfDay } from './home';
import { riftAt } from './mine';
import { BAR_OF, ORES } from './forge';
import { today } from './tp';
import { bathers, spaFull } from './spa';
import { readyTrips, PLACES } from './expedition';

export type NewsKind = 'ripe' | 'machine' | 'pet' | FarmNews | 'smelt' | 'rift' | 'storm' | 'trip' | 'spa';
const OLD_FARM_NEWS: { id: NewsKind; name: string; what: string; def: boolean }[] = [
  { id: 'ripe', name: '작물 수확', what: '마이 하우스 밭에 다 자란 작물이 있을 때 (하루 한 번)', def: true },
  { id: 'machine', name: '가공기 완성', what: '가공기에서 물건이 다 만들어졌을 때', def: true },
  { id: 'pet', name: '농장 포켓몬 선물', what: '농장 포켓몬이 오늘의 생산물을 가지고 기다릴 때', def: true },
];
export const NEWS: { id: NewsKind; name: string; what: string; def: boolean }[] = [
  ...(NEW_FARM ? [{ id: 'farmneed' as const, name: '농장에 필요한 일', what: '창고가 가득 찼을 때, 씨앗이 떨어졌을 때, 서리꾼이 다녀갔을 때', def: true }, { id: 'farmgood' as const, name: '농장의 기쁜 일', what: '농사 레벨이 올랐을 때, 프리즘별 작물이나 새 품종이 나왔을 때', def: true }] : OLD_FARM_NEWS),
  { id: 'smelt', name: '제련로 완성', what: '사설 대장간의 제련로에서 주괴가 다 나왔을 때', def: true },
  { id: 'rift', name: '깊은 균열', what: '지하 발굴장에 깊은 균열이 열렸을 때 (15분 동안)', def: false },
  { id: 'trip', name: '원정 귀환', what: '파견 원정을 보낸 포켓몬이 돌아왔을 때', def: true },
  { id: 'spa', name: '화산 온천', what: '온천에 담가 둔 포켓몬이 오늘 몫을 다 채웠을 때', def: true },
  { id: 'storm', name: '폭풍우', what: '오늘이 폭풍우 치는 날일 때 (가이오가가 나오는 날)', def: true },
];
export const newsOn = (notes: Partial<Record<NewsKind, boolean>> | undefined, k: NewsKind) => notes?.[k] ?? NEWS.find(n => n.id === k)!.def;

/** Note whatever is new; true if anything was added. */
export function townNews(meta: Meta, notes: Partial<Record<NewsKind, boolean>> | undefined, now = Date.now()): boolean {
  const before = meta.inbox?.length ?? 0, ids = new Set((meta.inbox ?? []).map(i => i.id));
  const on = (k: NewsKind) => newsOn(notes, k);
  let added = homeNews(meta, now, on);
  if (NEW_FARM && meta.farm) added = farmNews(meta, on, now).length > 0;
  if (on('smelt')) for (const b of meta.works?.forge?.smelt ?? []) {
    if (b.end > now) continue;
    addInbox(meta, 'note', `🔥 제련로에서 ${ORES[BAR_OF[b.metal]].name} ${b.n}개가 다 나왔어요. 사설 대장간이나 스마트로토무의 「작업 현황」에서 꺼내요.`, undefined, b.end, `smelt:${b.id}`);
  }
  if (on('trip')) for (const t of readyTrips(meta, now)) addInbox(meta, 'note', `🎒 ${PLACES[t.place].name}에 원정 갔던 포켓몬들이 돌아왔어요. 스마트로토무의 「파견 원정」에서 받아요.`, undefined, t.start + t.h * 3600_000, `trip:${t.id}`);
  const bath = bathers(meta);
  if (on('spa') && bath.length && bath.every(b => spaFull(meta, b.mon.uid, now))) addInbox(meta, 'note', '♨️ 불꽃산 온천에 담가 둔 포켓몬들이 푹 쉬었어요. 데리고 나오면 친밀도가 올라요.', undefined, now, `spa:${Math.max(...bath.map(b => b.at))}`);
  const rf = riftAt(now);
  if (rf && on('rift')) addInbox(meta, 'note', '⛏️ 지하 발굴장 가운데 깊은 방에 「깊은 균열」이 열렸어요! 15분 안에 은 · 금 · 보석 광맥을 캐 보세요.', undefined, rf.start, `rift:${rf.w}`);
  const d = today();
  if (on('storm') && stormOfDay(d)) addInbox(meta, 'note', '🌊 오늘은 물빛 해변에 폭풍우가 몰아치는 날이에요. 바다의 화신이 모습을 드러낼지도 몰라요.', undefined, now, `storm:${d}`);
  added ||= (meta.inbox ?? []).some(i => !ids.has(i.id)) || (meta.inbox?.length ?? 0) !== before;
  return added;
}
