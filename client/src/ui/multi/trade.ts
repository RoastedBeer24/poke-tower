// Trade: two players each offer one Pokemon from their external box; when both confirm,
// each side swaps its offer for the other's. The room host keeps the shared state.
import { cleanMon } from '../../game/validMon';
import { useSyncExternalStore } from 'react';
import type { Mon } from '../../game/types';
import { joinRoom, leaveRoom, getRoom, type RoomClient } from '../../net/room';
import { api } from '../../net/api';
import { setCurrentRoom } from '../social';

export interface TradeState {
  players: string[];
  names: Record<string, string>;
  offers: Record<string, Mon | null>;
  confirmed: Record<string, boolean>;
  done?: { id: string; a: string; b: string; ma: Mon; mb: Mon }; // last completed trade
  version: number;
}

interface Local { code: string | null; connected: boolean; members: string[]; state: TradeState | null }
let local: Local = { code: null, connected: false, members: [], state: null };
const subs = new Set<() => void>();
const set = (p: Partial<Local>) => { local = { ...local, ...p }; subs.forEach(s => s()); };
export function useTrade<T>(sel: (s: Local) => T): T {
  return useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => sel(local));
}

class TradeHost {
  state: TradeState;
  constructor(private room: RoomClient, name: string) {
    this.state = { players: [room.me], names: { [room.me]: name }, offers: {}, confirmed: {}, version: 0 };
    room.on(m => this.handle(m.from, m.data as Record<string, unknown> & { t: string }));
    this.publish();
  }
  publish() {
    this.state.version++;
    this.room.send({ t: 'trade-state', state: this.state });
    set({ state: structuredClone(this.state) });
  }
  handle(from: string, d: Record<string, unknown> & { t: string }) {
    const st = this.state;
    if (d.t === 'trade-hello') {
      if (!st.players.includes(from) && st.players.length < 2) st.players.push(from);
      if (typeof d.name === 'string') st.names[from] = d.name;
      this.publish();
      return;
    }
    if (!st.players.includes(from)) return;
    if (d.t === 'trade-offer') {
      if (d.mon && !cleanMon(d.mon)) return;
      st.offers[from] = d.mon ? cleanMon(d.mon) : null;
      st.confirmed = {}; // any change cancels both confirmations
    } else if (d.t === 'trade-confirm') {
      if (!st.offers[from]) return;
      // A confirm names the partner's offer it saw: one sent before that offer changed confirms nothing.
      const other = st.players.find(p => p !== from);
      if (d.on && typeof d.theirs === 'string' && (other ? st.offers[other]?.uid : undefined) !== d.theirs) return;
      st.confirmed[from] = !!d.on;
      const [a, b] = st.players;
      if (b && st.confirmed[a] && st.confirmed[b] && st.offers[a] && st.offers[b]) {
        st.done = { id: Math.random().toString(36).slice(2, 10), a, b, ma: st.offers[a]!, mb: st.offers[b]! };
        st.offers = {};
        st.confirmed = {};
      }
    } else return;
    this.publish();
  }
}

let host: TradeHost | null = null;

export async function createTrade(me: string, name: string) {
  const { room } = await api.createRoom('versus');
  enterTrade(room, me, name);
}
export function enterTrade(code: string, me: string, name: string) {
  host = null;
  const room = joinRoom(code, me);
  setCurrentRoom({ code: room.code, kind: 'trade' });
  set({ code: room.code, state: null, members: [] });
  room.onStatus(c => {
    set({ connected: c });
    if (c && !host) room.send({ t: 'trade-hello', name });
  });
  room.onMembers((members, h) => {
    set({ members });
    if (h === me && !host) host = new TradeHost(room, name);
    else host?.publish();
  });
  room.on(m => {
    if (m.data.t === 'trade-state' && !host && (!room.host || m.from === room.host)) set({ state: m.data.state as TradeState });
  });
}
export function leaveTrade() {
  host = null;
  setCurrentRoom(null);
  leaveRoom();
  set({ code: null, state: null, members: [] });
}
export function tradeSend(d: Record<string, unknown> & { t: string }) {
  const room = getRoom();
  if (!room) return;
  if (host) host.handle(room.me, d);
  else room.send(d, room.host ?? undefined);
}
