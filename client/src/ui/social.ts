// Presence ping, friend invites and "which room am I in" for inviting friends.
import { api, type Invite } from '../net/api';
import { onRoomChange } from '../net/room';
import { getState, setState } from './store';
import type { RunRecord, Meta } from '../game/types';
import { recordsOf, type Records } from '../game/compare';
let lastHistory = '', lastHistoryAt = 0;

/** What friends see of your runs: the last 10 and the most recent clear. */
export interface HistoryEntry { endedAt: number; mode: string; region: string; ascension: number; stage: number; floor: number; won: boolean; party: { species: string; level: number; shiny?: boolean }[] }
export interface HistorySummary { recent: HistoryEntry[]; lastClear?: HistoryEntry; records?: Records }
export function historySummary(history: RunRecord[] = [], meta?: Meta): HistorySummary {
  const pick = (r: RunRecord): HistoryEntry => ({ endedAt: r.endedAt, mode: r.mode, region: r.region, ascension: r.ascension, stage: r.stage, floor: r.floor, won: r.won, party: r.party.map(p => ({ species: p.species, level: p.level, shiny: p.shiny })) });
  const clear = history.find(r => r.won);
  return { recent: history.slice(0, 10).map(pick), lastClear: clear ? pick(clear) : undefined, ...(meta ? { records: recordsOf(meta) } : {}) };
}
/** Upload the summary for friends (logged-in players only; failures are ignored). */
export function syncHistory(history?: RunRecord[], meta?: Meta, soft = false) {
  const acc = getState().account;
  if (!acc || acc.offline) return;
  if (soft && Date.now() - lastHistoryAt < 120_000) return;   // the town's own refresh: at most every 2 minutes
  lastHistoryAt = Date.now();
  const body = JSON.stringify(historySummary(history, meta));
  if (body === lastHistory) return;
  lastHistory = body;
  void api.putHistory(body).catch(() => { lastHistory = ''; });
}

export type RoomKind = 'coop' | 'versus' | 'pvp' | 'trade' | 'luck' | 'house' | 'pwt' | 'alpha' | 'volley' | 'cards' | 'pleague' | 'race' | 'golf' | 'rhythm' | 'tcg' | 'hide' | 'maze' | 'maze2' | 'auto' | 'party' | 'raid' | 'shaft';
let current: { code: string; kind: RoomKind } | null = null;
/** Rooms call this when joined / left so the friends screen can invite into them. The room is also kept on
 *  this device, so after a reload (or a crash) one tap takes you back in (InviteBar); leaving forgets it. */
export const setCurrentRoom = (r: { code: string; kind: RoomKind } | null) => { current = r; rememberRoom(r); };
export const currentRoom = () => current;

export interface RememberedRoom { code: string; kind: RoomKind; at: number }
const REMEMBER_MS = 6 * 3600_000;
const roomKey = () => `pt:room:${getState().account?.username ?? ''}`;
function rememberRoom(r: { code: string; kind: RoomKind } | null) {
  try {
    if (r) localStorage.setItem(roomKey(), JSON.stringify({ code: r.code, kind: r.kind, at: Date.now() }));
    else localStorage.removeItem(roomKey());
  } catch { /* storage off */ }
}
/** The room this player was in on this device and never left (within the last few hours). */
export function rememberedRoom(now = Date.now()): RememberedRoom | null {
  try {
    const r = JSON.parse(localStorage.getItem(roomKey()) ?? 'null') as RememberedRoom | null;
    return r && typeof r.code === 'string' && now - r.at < REMEMBER_MS ? r : null;
  } catch {
    return null;
  }
}
export const forgetRoom = () => rememberRoom(null);
// Any way out of a room (leaveRoom, a screen that closes the socket) also ends "the room you are in".
onRoomChange(r => { if (!r && current) setCurrentRoom(null); });
// Still in a room when the page goes away: keep it fresh for the way back.
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { if (current) rememberRoom(current); });
/** This save's profile picture (sent to rooms so the other player's gimmick band shows it). */
export function myAvatar(): string {
  const st = getState();
  return (st.slot !== null ? st.slots[st.slot]?.character.avatar : undefined) ?? '';
}

/** Notices from the admin. */
async function loadEvents() {
  try {
    const { events } = await api.events();
    const now = Date.now();
    setState({ notices: events.filter(e => e.kind === 'notice' && e.starts_at <= now).map(e => ({ id: e.id, title: String(e.data.title ?? '공지'), body: String(e.data.body ?? '') })) });
  } catch {
    /* offline */
  }
}

let started = false;
const INVITE_POLL_MS = 8_000; // while the game is on screen
const INVITE_POLL_HIDDEN_MS = 30_000;
/** Ping presence every minute and look for invites every few seconds while logged in (and at once when the
 *  game comes back on screen), so a friend's invite shows up with its 참가 button quickly. */
export function startSocial() {
  if (started) return;
  started = true;
  const online = () => !!getState().account && !getState().account!.offline;
  const ping = () => { if (online()) void api.ping().catch(() => undefined); };
  let last = 0;
  const poll = async () => {
    if (!online()) return;
    last = Date.now();
    try {
      const { invites } = await api.invites();
      setState({ invites: invites.filter(i => i.room !== current?.code) });
    } catch {
      /* offline */
    }
  };
  ping();
  void poll();
  void loadEvents();
  setInterval(() => void loadEvents(), 10 * 60_000);
  setInterval(ping, 60_000);
  setInterval(() => {
    const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    if (Date.now() - last >= (hidden ? INVITE_POLL_HIDDEN_MS : INVITE_POLL_MS) - 500) void poll();
  }, 2_000);
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - last > 2_000) void poll(); });
}
export async function dismissInvite(inv: Invite) {
  setState({ invites: (getState().invites ?? []).filter(i => i.id !== inv.id) });
  await api.dismissInvite(inv.id).catch(() => undefined);
}
