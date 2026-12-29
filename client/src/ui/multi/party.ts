// A room for a small group game (찌리리공 골프, 메타몽 숨바꼭질): the host keeps one state and works every message and the clock through the
// game's own pure rules (`step`, `tick`), sends the whole state to all, and whoever hosts next goes on from the last one. Messages carry the
// game's tag ('<tag>-state', '<tag>-hello', '<tag>-bye'); anything `onMsg` handles (ball positions, walkers) goes straight between players.
// The state's times are the host's clock: ask `now()`, which knows how far this device's clock is from it.
import { useSyncExternalStore } from 'react';
import { api } from '../../net/api';
import { getRoom, joinRoom, leaveRoom, type RoomClient } from '../../net/room';
import { setCurrentRoom, type RoomKind } from '../social';

export interface PartyState { players: string[]; names: Record<string, string>; v: number }
export type PartyMsg = Record<string, unknown> & { t: string };
export interface PartyDef<S extends PartyState> {
  kind: RoomKind; tag: string;
  fresh: (me: string, name: string) => S;
  /** A message worked into a new state (null = nothing changes). '<tag>-hello' / '<tag>-bye' / '<tag>-gone' (a player away for `AWAY_MS`, sent by the host itself) included. */
  step: (st: S, host: string, from: string, d: PartyMsg, here: string[], now: number) => S | null;
  /** Four times a second at the host. */
  tick?: (st: S, here: string[], now: number) => S | null;
  /** What each hello carries besides the name. */
  hello?: () => Record<string, unknown>;
  valid: (st: unknown) => st is S;
  onState?: (st: S, was: S | null, me: string) => void;
  onMsg?: (from: string, d: PartyMsg, st: S, me: string) => void;
}
export const AWAY_MS = 8000;
const ASK_MS = 1200;
interface Local<S> { code: string | null; connected: boolean; members: string[]; state: S | null; host: boolean }

export function makeParty<S extends PartyState>(def: PartyDef<S>) {
  const T = (s: string) => `${def.tag}-${s}`;
  let local: Local<S> = { code: null, connected: false, members: [], state: null, host: false }, me = '', myName = '', lag = 0;
  const subs = new Set<() => void>();
  const set = (p: Partial<Local<S>>) => { local = { ...local, ...p }; subs.forEach(s => s()); };
  const take = (st: S) => { const was = local.state; set({ state: st }); def.onState?.(st, was, me); };

  class Host {
    state: S;
    private away = new Map<string, number>();
    private timer: ReturnType<typeof setInterval>;
    private off: () => void;
    constructor(private room: RoomClient, prior: S | null) {
      this.state = prior?.players.includes(me) ? structuredClone(prior) : def.fresh(me, myName);
      this.off = room.on(m => this.handle(m.from, m.data as PartyMsg));
      this.timer = setInterval(() => this.watch(), 250);
      lag = 0;
      this.handle(me, { t: T('hello'), name: myName, ...def.hello?.() });
      this.publish();
    }
    private here = () => [...new Set([me, ...this.room.members])];
    handle(from: string, d: PartyMsg) { const s = def.step(this.state, me, from, d, this.here(), Date.now()); if (s) { this.state = s; this.publish(); } }
    publish() { this.state.v++; this.room.send({ t: T('state'), state: this.state, now: Date.now() }); take(structuredClone(this.state)); }
    private watch() {
      const now = Date.now(), here = this.here();
      for (const p of this.state.players) {
        if (here.includes(p)) { this.away.delete(p); continue; }
        const at = this.away.get(p) ?? now; this.away.set(p, at);
        if (now - at >= AWAY_MS) { this.away.set(p, Infinity); if (at !== Infinity) this.handle(me, { t: T('gone'), who: p }); }
      }
      const s = def.tick?.(this.state, here, now);
      if (s) { this.state = s; this.publish(); }
    }
    stop() { clearInterval(this.timer); this.off(); }
  }
  let host: Host | null = null;

  function enter(code: string, meId: string, name: string) {
    host?.stop(); host = null; me = meId; myName = name; lag = 0;
    const room = joinRoom(code, meId), ours = () => getRoom() === room;
    setCurrentRoom({ code: room.code, kind: def.kind });
    set({ code: room.code, state: null, members: [], connected: false, host: false });
    let asking: ReturnType<typeof setTimeout> | null = null;
    const takeOver = () => { if (asking) clearTimeout(asking); asking = null; if (!ours() || host || room.host !== me) return; host = new Host(room, local.state); room.sendSys('handover'); set({ host: true }); }; // (the server passes a room on only if its host asked for it)
    const hello = () => room.send({ t: T('hello'), name: myName, ...def.hello?.() }, room.host ?? undefined);
    room.onStatus(c => { if (!ours()) return; set({ connected: c }); if (c && !host) hello(); });
    room.onMembers((members, h) => {
      if (!ours()) return;
      set({ members });
      // (a host who comes back from a reload has nothing in hand: whoever is there is asked for the state first)
      if (h === me && !host) { if (!local.state && members.some(p => p !== me)) { if (!asking) { room.send({ t: T('ask') }); asking = setTimeout(takeOver, ASK_MS); } } else takeOver(); }
      else if (h !== me && host) { host.stop(); host = null; set({ host: false }); hello(); }
      else if (host) host.publish();
      else if (h && !local.state?.players.includes(me)) hello();
    });
    room.on(m => {
      if (!ours()) return;
      const d = m.data as PartyMsg;
      if (d.t === T('ask')) { if (!host && local.state) room.send({ t: T('keep'), state: local.state }, m.from); return; }
      if (d.t === T('keep')) { if (!host && room.host === me && !local.state && def.valid(d.state) && d.state.players.includes(me)) { take(d.state); takeOver(); } return; }
      if (d.t === T('state')) { if (host || (room.host && m.from !== room.host) || !def.valid(d.state)) return; if (typeof d.now === 'number') lag = Date.now() - d.now; take(d.state); return; }
      if (local.state && m.from !== me && local.state.players.includes(m.from)) def.onMsg?.(m.from, d, local.state, me);
    });
  }
  return {
    use<R>(sel: (s: Local<S>) => R): R { return useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => sel(local)); },
    get: () => local,
    now: () => Date.now() - lag,
    create: async (meId: string, name: string) => { const { room } = await api.createRoom('versus'); enter(room, meId, name); },
    enter,
    /** To the host (or worked right here when this is it). */
    send(d: PartyMsg) { if (host) host.handle(me, d); else getRoom()?.send(d, getRoom()?.host ?? undefined); },
    /** Straight to everybody. */
    shout: (d: PartyMsg) => { getRoom()?.send(d); },
    leave() {
      const room = getRoom();
      if (host) { host.handle(me, { t: T('bye') }); host.stop(); host = null; } else room?.send({ t: T('bye') }, room.host ?? undefined);
      setCurrentRoom(null); leaveRoom();
      set({ code: null, state: null, members: [], connected: false, host: false });
    },
  };
}
