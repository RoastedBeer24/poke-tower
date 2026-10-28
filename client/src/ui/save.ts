import { api, getToken, setToken } from '../net/api';
import { getState, setState } from './store';
import type { Meta, SaveSlot } from '../game/types';
import { STARTERS } from '../game/starters';
import { migratePresets } from '../game/presets';
import { eggMovePrice } from '../game/meta';
import { relearnable } from '../game/dex';
import { STARTER_LEVEL } from '../game/starters';

const LOCAL_KEY = (user: string) => `pt:slots:${user}`;
const BACKUP_KEY = (user: string, slot: number) => `pt:bak:${user}:${slot}`;

/** Save format version. Bump it with a step in `migrate` when the shape of a save changes. */
export const SAVE_VERSION = 4;
const BACKUP_EVERY = 10 * 60_000; // a local backup at most every 10 minutes per slot
const BACKUPS_KEPT = 3;

/** Bring an older save up to the current format (and fill fields older builds never wrote). */
export function migrate(s: SaveSlot): SaveSlot {
  const v = s.version ?? 0;
  if (v < 1) {
    s.meta = { ...emptyMeta(), ...s.meta };
  }
  if (v < 2) {
    // 포켓 증권 now trades in 원: shares bought with BP are refunded at what was paid, profit is counted in 원.
    const st = s.meta.stocks ?? {};
    s.meta.bp += Object.values(st).reduce((n, h) => n + h.cost, 0);
    s.meta.stocks = {};
    if (s.meta.corner?.profit) s.meta.corner.profit *= 100;
  }
  if (v < 3) {
    // 팀 프리셋: one shared list for every team picker (game/presets.ts), cleaned up.
    migratePresets(s.meta);
  }
  if (v < 4) {
    // 알기술 해금 (climb) was removed: the BP spent on it comes back, and saved starter sets drop the egg moves.
    s.meta.bp += (s.meta.eggMoves ?? []).reduce((n, id) => n + eggMovePrice(id), 0);
    s.meta.eggMoves = [];
    for (const [id, p] of Object.entries(s.meta.starterPrefs ?? {})) {
      const ok = new Set(relearnable(id, STARTER_LEVEL));
      p.moves = p.moves.filter(m => ok.has(m));
    }
  }
  s.version = Math.max(v, SAVE_VERSION);
  return s;
}
/** A slot that is safe to load. */
const valid = (s: unknown): s is SaveSlot => !!s && typeof s === 'object' && !!(s as SaveSlot).character && !!(s as SaveSlot).meta && Array.isArray((s as SaveSlot).meta.caught);

export interface LocalBackup { at: number; data: string }
export function localBackups(user: string, slot: number): LocalBackup[] {
  try { return JSON.parse(localStorage.getItem(BACKUP_KEY(user, slot)) ?? '[]') as LocalBackup[]; } catch { return []; }
}
function backupLocal(user: string, slot: number, data: SaveSlot) {
  const list = localBackups(user, slot);
  if (list[0] && Date.now() - list[0].at < BACKUP_EVERY) return;
  let next = [{ at: Date.now(), data: JSON.stringify(data) }, ...list].slice(0, BACKUPS_KEPT);
  // If storage is tight, keep fewer backups rather than none.
  while (next.length) {
    try { localStorage.setItem(BACKUP_KEY(user, slot), JSON.stringify(next)); return; } catch { next = next.slice(0, next.length - 1); }
  }
}
/** Put a local backup back into a slot. */
export function restoreLocalBackup(index: number, at: number): boolean {
  const acc = getState().account;
  if (!acc) return false;
  const b = localBackups(acc.username, index).find(x => x.at === at);
  if (!b) return false;
  const s = JSON.parse(b.data) as SaveSlot;
  if (!valid(s)) return false;
  const slots = [...getState().slots];
  slots[index] = migrate(s);
  setState({ slots });
  persistSlot(index);
  return true;
}

export function emptyMeta(): Meta {
  return { seen: [], caught: [], starters: [...STARTERS], eggMoves: [], bp: 0, achievements: [], clears: 0, bestStage: 0, dexRewards: 0 };
}

function readLocal(user: string): (SaveSlot | null)[] {
  try {
    const arr = JSON.parse(localStorage.getItem(LOCAL_KEY(user)) ?? '[]') as (SaveSlot | null)[];
    return [0, 1, 2].map(i => fromLocal(user, i, arr[i] ?? null));
  } catch {
    // The whole store is unreadable: rebuild each slot from its newest local backup.
    return [0, 1, 2].map(i => fromLocal(user, i, null, true));
  }
}
/** A slot as stored, or its newest good backup if the stored copy is damaged. */
function fromLocal(user: string, i: number, s: SaveSlot | null, broken = false): SaveSlot | null {
  if (s && valid(s)) return migrate(s);
  if (!s && !broken) return null;
  for (const b of localBackups(user, i)) {
    try { const d = JSON.parse(b.data) as SaveSlot; if (valid(d)) { console.warn(`slot ${i} damaged, restored the backup from`, new Date(b.at)); return migrate(d); } } catch { /* try older */ }
  }
  return null;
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
    const remote = slots.map(s => { try { const d = s ? JSON.parse(s) : null; return valid(d) ? migrate(d) : null; } catch { return null; } });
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
  slot.version = SAVE_VERSION;
  writeLocal(acc.username, st.slots);
  backupLocal(acc.username, index, slot);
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
