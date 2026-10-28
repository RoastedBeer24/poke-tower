import { setServerRaids, type EventRaid } from '../game/raid';
// Presence ping, friend invites and "which room am I in" for inviting friends.
import { api, type Invite } from '../net/api';
import { getState, setState } from './store';
import type { RunRecord } from '../game/types';

/** What friends see of your runs: the last 10 and the most recent clear. */
export interface HistoryEntry { endedAt: number; mode: string; region: string; ascension: number; stage: number; floor: number; won: boolean; party: { species: string; level: number; shiny?: boolean }[] }
export interface HistorySummary { recent: HistoryEntry[]; lastClear?: HistoryEntry }
export function historySummary(history: RunRecord[] = []): HistorySummary {
  const pick = (r: RunRecord): HistoryEntry => ({ endedAt: r.endedAt, mode: r.mode, region: r.region, ascension: r.ascension, stage: r.stage, floor: r.floor, won: r.won, party: r.party.map(p => ({ species: p.species, level: p.level, shiny: p.shiny })) });
  const clear = history.find(r => r.won);
  return { recent: history.slice(0, 10).map(pick), lastClear: clear ? pick(clear) : undefined };
}
/** Upload the summary for friends (logged-in players only; failures are ignored). */
export function syncHistory(history?: RunRecord[]) {
  const acc = getState().account;
  if (!acc || acc.offline) return;
  void api.putHistory(JSON.stringify(historySummary(history))).catch(() => undefined);
}

export type RoomKind = 'coop' | 'versus' | 'pvp' | 'trade' | 'raid' | 'luck' | 'house' | 'pwt' | 'pyramid';
let current: { code: string; kind: RoomKind } | null = null;
/** Rooms call this when joined / left so the friends screen can invite into them. */
export const setCurrentRoom = (r: { code: string; kind: RoomKind } | null) => void (current = r);
export const currentRoom = () => current;
/** This save's profile picture (sent to rooms so the other player's gimmick band shows it). */
export function myAvatar(): string {
  const st = getState();
  return (st.slot !== null ? st.slots[st.slot]?.character.avatar : undefined) ?? '';
}

/** Notices and admin event raids. */
async function loadEvents() {
  try {
    const { events } = await api.events();
    setServerRaids(events.filter(e => e.kind === 'raid').map(e => ({
      species: String(e.data.species), teraType: String(e.data.teraType), stars: Number(e.data.stars) as EventRaid['stars'],
      title: String(e.data.title ?? '이벤트 테라 레이드'), from: new Date(e.starts_at).toISOString(), to: new Date(e.ends_at).toISOString(),
    })));
    const now = Date.now();
    setState({ notices: events.filter(e => e.kind === 'notice' && e.starts_at <= now).map(e => ({ id: e.id, title: String(e.data.title ?? '공지'), body: String(e.data.body ?? '') })) });
  } catch {
    /* offline */
  }
}

let started = false;
/** Ping presence every minute and look for invites every 20 seconds while logged in. */
export function startSocial() {
  if (started) return;
  started = true;
  const online = () => !!getState().account && !getState().account!.offline;
  const ping = () => { if (online()) void api.ping().catch(() => undefined); };
  const poll = async () => {
    if (!online()) return;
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
  setInterval(poll, 20_000);
}
export async function dismissInvite(inv: Invite) {
  setState({ invites: (getState().invites ?? []).filter(i => i.id !== inv.id) });
  await api.dismissInvite(inv.id).catch(() => undefined);
}
