// 고유 요소 도감's seen marks: BattleView notes what each battle shows (moves, abilities, species, items); the keys the book
// watches for go into `meta.uniqueSeen` when the battle screen closes (game/uniqueDex.ts).
import { eventKeys, uniqueKeys } from '../game/uniqueDex';
import { getState } from './store';
import { updateSlot } from './save';

const pending = new Set<string>();

export function noteUniqueEvents(evs: readonly { t: string }[], luck: boolean) {
  for (const k of eventKeys(evs as { t: string; [k: string]: unknown }[], luck)) pending.add(k);
}

export function flushUniqueSeen() {
  if (!pending.size) return;
  const known = uniqueKeys();
  const add = [...pending].filter(k => known.has(k));
  pending.clear();
  const st = getState();
  const have = new Set(st.slot !== null ? st.slots[st.slot]?.meta.uniqueSeen ?? [] : []);
  if (!add.some(k => !have.has(k))) return;
  updateSlot(s => { s.meta.uniqueSeen = [...new Set([...(s.meta.uniqueSeen ?? []), ...add])]; });
}
