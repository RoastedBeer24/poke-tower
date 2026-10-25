import { api, getToken, setToken } from '../net/api';
import { getState, setState } from './store';
import type { Meta, SaveSlot } from '../game/types';
import { STARTERS } from '../game/starters';

const LOCAL_KEY = (user: string) => `pt:slots:${user}`;

export function emptyMeta(): Meta {
  return { seen: [], caught: [], starters: [...STARTERS], eggMoves: [], bp: 0, achievements: [], clears: 0, bestStage: 0, dexRewards: 0 };
}

function readLocal(user: string): (SaveSlot | null)[] {
  try {
    const arr = JSON.parse(localStorage.getItem(LOCAL_KEY(user)) ?? '[]') as (SaveSlot | null)[];
    return [arr[0] ?? null, arr[1] ?? null, arr[2] ?? null];
  } catch {
    return [null, null, null];
  }
}
function writeLocal(user: string, slots: (SaveSlot | null)[]) {
  try {
    localStorage.setItem(LOCAL_KEY(user), JSON.stringify(slots));
  } catch {
    /* storage full or blocked */
  }
}

export async function loadSlots() {
  const acc = getState().account;
  if (!acc) return;
  const local = readLocal(acc.username);
  if (acc.offline) {
    setState({ slots: local });
    return;
  }
  try {
    const { slots } = await api.slots();
    const remote = slots.map(s => (s ? (JSON.parse(s) as SaveSlot) : null));
    // Keep whichever copy is newer (a save may not have reached the server yet).
    const merged = remote.map((r, i) => {
      const l = local[i];
      if (l && (!r || l.updatedAt > r.updatedAt)) {
        void api.putSlot(i, JSON.stringify(l), l.updatedAt).catch(() => undefined);
        return l;
      }
      return r;
    });
    writeLocal(acc.username, merged);
    setState({ slots: merged });
  } catch {
    setState({ slots: local });
  }
}

const timers: Record<number, ReturnType<typeof setTimeout>> = {};
/** Persist a slot locally now and to the server shortly after (debounced). */
export function persistSlot(index: number) {
  const st = getState();
  const acc = st.account;
  const slot = st.slots[index];
  if (!acc || !slot) return;
  slot.updatedAt = Date.now();
  writeLocal(acc.username, st.slots);
  if (acc.offline) return;
  clearTimeout(timers[index]);
  timers[index] = setTimeout(() => {
    void api.putSlot(index, JSON.stringify(slot), slot.updatedAt).catch(() => undefined);
  }, 800);
}

export function updateSlot(fn: (s: SaveSlot) => void) {
  const st = getState();
  if (st.slot === null) return;
  const slots = [...st.slots];
  const s = slots[st.slot];
  if (!s) return;
  fn(s);
  slots[st.slot] = { ...s };
  setState({ slots });
  persistSlot(st.slot);
}

export async function deleteSlot(index: number) {
  const st = getState();
  const slots = [...st.slots];
  slots[index] = null;
  setState({ slots });
  if (st.account) writeLocal(st.account.username, slots);
  if (st.account && !st.account.offline) await api.deleteSlot(index).catch(() => undefined);
}

export async function restoreSession(): Promise<boolean> {
  if (!getToken()) return false;
  try {
    const me = await api.me();
    setState({ account: { username: me.username, offline: false, admin: me.admin } });
    await loadSlots();
    return true;
  } catch {
    setToken(null);
    return false;
  }
}

export function exportSlot(index: number): string {
  const s = getState().slots[index];
  return s ? btoa(unescape(encodeURIComponent(JSON.stringify(s)))) : '';
}
export function importSlot(index: number, code: string): boolean {
  try {
    const s = JSON.parse(decodeURIComponent(escape(atob(code.trim())))) as SaveSlot;
    if (!s.character || !s.meta) return false;
    s.slot = index;
    const slots = [...getState().slots];
    slots[index] = s;
    setState({ slots });
    persistSlot(index);
    return true;
  } catch {
    return false;
  }
}

/** Replace a slot with one of the server's backups. */
export async function restoreBackup(index: number, savedAt: number) {
  const acc = getState().account;
  if (!acc || acc.offline) return false;
  const { data, updatedAt } = await api.restore(index, savedAt);
  const slot = JSON.parse(data) as SaveSlot;
  slot.updatedAt = updatedAt;
  const slots = [...getState().slots];
  slots[index] = slot;
  writeLocal(acc.username, slots);
  setState({ slots });
  return true;
}
