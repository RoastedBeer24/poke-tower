// The new farm online: the friends' hands and the guestbook come in (every five minutes, and as the 친구 page opens).
import { api } from '../../net/api';
import { homeOf } from '../../game/home';
import { takeHands } from '../../game/farm/friend';
import { currentSlot, toast } from '../store';
import { updateSlot } from '../save';

export interface BookEntry { from: string; text: string; at: number }
let book: BookEntry[] = []; const subs = new Set<() => void>(), SEEN = 'pt:homeBookSeen';
export const bookNow = () => book;
export const onBook = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export async function pullHands(): Promise<void> {
  let r: Awaited<ReturnType<typeof api.homeInbox>>; try { r = await api.homeInbox(); } catch { return; } book = r.book; subs.forEach(f => f());
  const seen = homeOf(currentSlot().meta).helpSeen ?? 0, fresh = r.helps.filter(h => h.id > seen); let names: string[] = [];
  if (fresh.length) updateSlot(s => { names = takeHands(s.meta, fresh.filter(h => (h.kind as string) === 'hand') as { id: number; from: string; at: number; hand?: unknown }[]); homeOf(s.meta).helpSeen = Math.max(...fresh.map(h => h.id)); });
  if (names.length) toast(`${names.join(', ')}님이 보낸 일손이 도착했어요!`);
  const at = r.book[0]?.at ?? 0, had = Number(localStorage.getItem(SEEN) ?? 0); if (at > had) { if (had) toast(`마이 하우스 방명록에 새 글이 ${r.book.filter(b => b.at > had).length}개 있어요.`); localStorage.setItem(SEEN, String(at)); }
}
