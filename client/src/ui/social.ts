// Presence ping, friend invites and "which room am I in" for inviting friends.
import { api, type Invite } from '../net/api';
import { getState, setState } from './store';

export type RoomKind = 'coop' | 'versus' | 'pvp' | 'trade' | 'raid';
let current: { code: string; kind: RoomKind } | null = null;
/** Rooms call this when joined / left so the friends screen can invite into them. */
export const setCurrentRoom = (r: { code: string; kind: RoomKind } | null) => void (current = r);
export const currentRoom = () => current;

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
  setInterval(ping, 60_000);
  setInterval(poll, 20_000);
}
export async function dismissInvite(inv: Invite) {
  setState({ invites: (getState().invites ?? []).filter(i => i.id !== inv.id) });
  await api.dismissInvite(inv.id).catch(() => undefined);
}
