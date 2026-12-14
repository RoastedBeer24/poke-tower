// 마이 하우스 online bits: friends' help (watering / harvesting) is applied to the save, the guestbook is kept for the
// 방문 tab. Pulled by useHome every 5 minutes while online, and when the 방문 tab opens.
import { api } from '../../net/api';
import { updateSlot } from '../save';
import { toast } from '../store';
import { applyHelp, GOOD_NAME, homeOf, type GoodId } from '../../game/home';

export interface BookEntry { from: string; text: string; at: number }
let book: BookEntry[] = [];
const subs = new Set<() => void>();
export const bookNow = () => book;
export function onBook(f: () => void) { subs.add(f); return () => { subs.delete(f); }; }

const SEEN_KEY = 'pt:homeBookSeen';
export async function pullHelp(): Promise<void> {
  let r: Awaited<ReturnType<typeof api.homeInbox>>;
  try { r = await api.homeInbox(); } catch { return; }
  book = r.book;
  subs.forEach(f => f());
  let res: ReturnType<typeof applyHelp> | null = null;
  updateSlot(s => {
    const seen = homeOf(s.meta).helpSeen ?? 0;
    if (!r.helps.some(h => h.id > seen)) return;
    res = applyHelp(s.meta, r.helps);
  });
  const got = res as ReturnType<typeof applyHelp> | null;
  if (got && got.from.length) {
    const picked = Object.entries(got.picked).map(([g, n]) => `${GOOD_NAME[g as GoodId]} ${n}개`).join(', ');
    toast(`${[...new Set(got.from)].join(', ')}님이 밭일을 도와줬어요!${got.watered ? ` 물 준 밭 ${got.watered}칸.` : ''}${picked ? ` 거둔 것: ${picked} (바구니에 들어 있어요)` : ''}`);
  }
  const newest = r.book[0]?.at ?? 0;
  const seenAt = Number(localStorage.getItem(SEEN_KEY) ?? 0);
  if (newest > seenAt) {
    const n = r.book.filter(b => b.at > seenAt).length;
    if (seenAt) toast(`마이 하우스 방명록에 새 글이 ${n}개 있어요.`);
    localStorage.setItem(SEEN_KEY, String(newest));
  }
}
