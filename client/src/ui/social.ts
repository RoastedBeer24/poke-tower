import { setServerRaids, type EventRaid } from '../game/raid';
// Presence ping, friend invites and "which room am I in" for inviting friends.
import { api, type Invite } from '../net/api';
import { getState, setState } from './store';

export type RoomKind = 'coop' | 'versus' | 'pvp' | 'trade' | 'raid';
let current: { code: string; kind: RoomKind } | null = null;
/** Rooms call this when joined / left so the friends screen can invite into them. */
export const setCurrentRoom = (r: { code: string; kind: RoomKind } | null) => void (current = r);
export const currentRoom = () => current;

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
