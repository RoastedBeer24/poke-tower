import { api } from './api';
import { BUILD, requestRecheck } from './build';

export interface RoomMessage {
  from: string;
  data: { t: string; [k: string]: unknown };
}
type Handler = (m: RoomMessage) => void;
type MembersHandler = (members: string[], host: string | null) => void;

/** Where a room's socket stands: 'connecting' (first time), 'open', 'retrying' (dropped, coming back), 'closed' (left). */
export type LinkState = 'connecting' | 'open' | 'retrying' | 'closed';

export const RETRY_MAX_MS = 10_000;
export const PING_MS = 20_000; // a "ping" this often; the room answers "pong" (server room.ts)
export const DEAD_MS = 45_000; // nothing heard for this long: the socket is dead even if it never closed

/** Wait before reconnect attempt n (0-based): 0.5 s, 1 s, 2 s, ... up to 10 s, give or take a fifth. */
export function retryDelay(n: number, rand = Math.random()): number {
  return Math.round(Math.min(RETRY_MAX_MS, 500 * 2 ** n) * (0.8 + 0.4 * rand));
}

/** WebSocket connection to a multiplayer room. When it drops it reconnects by itself (backoff, at once when the
 *  network or the tab comes back) as the same user to the same room, so each room's own resume logic (`onStatus`
 *  true again → hello / resync) runs. Messages sent while away wait in an outbox. */
export class RoomClient {
  code: string;
  me: string;
  members: string[] = [];
  host: string | null = null;
  connected = false;
  state: LinkState = 'connecting';
  /** Reconnect attempts since the link last worked. */
  attempts = 0;
  private ws: WebSocket | null = null;
  private handlers = new Set<Handler>();
  private memberHandlers = new Set<MembersHandler>();
  private statusHandlers = new Set<(connected: boolean) => void>();
  private linkHandlers = new Set<(s: LinkState) => void>();
  private closed = false;
  private outbox: string[] = [];
  /** Messages for a member who is away right now (a host reloading): sent when it is back, kept two minutes. */
  private awaiting: { to: string; msg: string; at: number }[] = [];
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private lastHeard = 0;
  private pongs = false; // the server answers pings (older servers do not: then only a close counts as dead)
  private wake = () => { if (!this.closed && !this.connected) this.retryNow(); else this.checkAlive(); };
  private visible = () => { if (typeof document === 'undefined' || document.visibilityState === 'visible') this.wake(); };

  private url?: string;
  constructor(code: string, me: string, url?: string) {
    this.code = code;
    this.me = me;
    this.url = url;
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.wake);
      document.addEventListener?.('visibilitychange', this.visible);
    }
    this.open();
  }

  private setLink(s: LinkState) {
    if (this.state === s) return;
    this.state = s;
    this.linkHandlers.forEach(h => h(s));
  }

  private open() {
    this.retryTimer = null;
    let ws: WebSocket;
    try {
      ws = new WebSocket(this.url ?? api.wsUrl(this.code));
    } catch {
      this.scheduleRetry();
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.connected = true;
      this.attempts = 0;
      this.lastHeard = Date.now();
      for (const m of this.outbox.splice(0)) ws.send(m);
      this.setLink('open');
      this.startPing();
      this.statusHandlers.forEach(h => h(true));
    };
    ws.onmessage = e => {
      if (this.ws !== ws) return;
      this.lastHeard = Date.now();
      if (e.data === 'pong') { this.pongs = true; return; }
      let msg: { sys?: string; members?: string[]; host?: string | null } & RoomMessage;
      try {
        msg = JSON.parse(e.data as string);
      } catch {
        return;
      }
      if (msg.sys === 'members') {
        this.members = msg.members ?? [];
        this.host = msg.host ?? null;
        const now = Date.now();
        const back = this.awaiting.filter(a => now - a.at < 120_000 && this.members.includes(a.to));
        this.awaiting = this.awaiting.filter(a => now - a.at < 120_000 && !this.members.includes(a.to));
        for (const a of back) ws.send(a.msg);
        this.memberHandlers.forEach(h => h(this.members, this.host));
        return;
      }
      this.handlers.forEach(h => h(msg));
    };
    ws.onclose = ev => {
      if (this.ws !== ws) return; // an old socket we already gave up on
      this.dropped(ev.code === 4000); // 4000: the same user joined from somewhere else; that one keeps the room
    };
  }

  /** The socket is gone: tell the room, then try again unless we left (or were replaced). */
  private dropped(final: boolean) {
    this.ws = null;
    this.stopPing();
    const was = this.connected;
    this.connected = false;
    if (this.closed || final) {
      this.setLink('closed');
      if (was) this.statusHandlers.forEach(h => h(false));
      return;
    }
    this.setLink(this.state === 'connecting' ? 'connecting' : 'retrying');
    if (was) this.statusHandlers.forEach(h => h(false));
    else requestRecheck(); // never got in: the server may refuse this build (426)
    this.scheduleRetry();
  }

  private scheduleRetry() {
    if (this.closed || this.retryTimer) return;
    if (this.state === 'open') this.setLink('retrying');
    this.retryTimer = setTimeout(() => !this.closed && this.open(), retryDelay(this.attempts++));
  }

  /** Try now instead of waiting out the backoff (the network or the tab came back). */
  retryNow() {
    if (this.closed || this.connected) return;
    if (this.retryTimer) { clearTimeout(this.retryTimer); this.retryTimer = null; }
    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) return; // already on its way
    this.drop();
    this.open();
  }

  /** Forget the current socket without waiting for its close event (it may never come). */
  private drop() {
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onopen = ws.onmessage = ws.onclose = null;
      try { ws.close(); } catch { /* already closed */ }
    }
  }

  private startPing() {
    this.stopPing();
    this.pingTimer = setInterval(() => {
      if (!this.checkAlive()) return;
      try { this.ws?.send('ping'); } catch { /* closing */ }
    }, PING_MS);
  }
  private stopPing() {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = null;
  }
  /** False (and a reconnect) when an open socket has been silent too long. */
  private checkAlive(): boolean {
    if (!this.connected || !this.pongs || Date.now() - this.lastHeard < DEAD_MS) return true;
    this.drop();
    this.dropped(false);
    return false;
  }

  get isHost() {
    return this.host === this.me;
  }

  send(data: RoomMessage['data'], to?: string) {
    const msg = JSON.stringify({ to, data });
    if (to && this.connected && this.members.length && !this.members.includes(to)) {
      this.awaiting.push({ to, msg, at: Date.now() });
      if (this.awaiting.length > 50) this.awaiting.shift();
    } else if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(msg);
    else this.outbox.push(msg);
  }

  /** Messages for the room itself ('handover': the room may pass the host on; 'leave': leaving for good;
   *  'pass': hand the host to member `to`). */
  sendSys(sys: 'handover' | 'leave' | 'pass', to?: string) {
    const msg = JSON.stringify({ sys, to });
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(msg);
    else if (sys === 'handover') this.outbox.push(msg);
  }

  on(h: Handler) {
    this.handlers.add(h);
    return () => this.handlers.delete(h);
  }
  onMembers(h: MembersHandler) {
    this.memberHandlers.add(h);
    h(this.members, this.host);
    return () => this.memberHandlers.delete(h);
  }
  onStatus(h: (c: boolean) => void) {
    this.statusHandlers.add(h);
    return () => this.statusHandlers.delete(h);
  }
  /** Every change of `state` (for the reconnecting indicator). */
  onLink(h: (s: LinkState) => void) {
    this.linkHandlers.add(h);
    return () => this.linkHandlers.delete(h);
  }

  close() {
    this.closed = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.stopPing();
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.wake);
      document.removeEventListener?.('visibilitychange', this.visible);
    }
    this.ws?.close();
    this.setLink('closed');
  }
}

let current: RoomClient | null = null;
const roomHandlers = new Set<(r: RoomClient | null) => void>();
export const getRoom = () => current;
/** Called whenever the current room changes (joined, left). */
export function onRoomChange(h: (r: RoomClient | null) => void) {
  roomHandlers.add(h);
  return () => roomHandlers.delete(h);
}
const setCurrent = (r: RoomClient | null) => { current = r; roomHandlers.forEach(h => h(r)); };
export function joinRoom(code: string, me: string) {
  current?.close();
  setCurrent(new RoomClient(code.toUpperCase(), me));
  return current!;
}
/** The town presence room: everyone online on this build of the game (so the same maps and story), joined
 * automatically while you are in town and not in a room of your own. */
let presence: RoomClient | null = null;
export { BUILD } from './build';
export function getPresence(me: string) {
  if (presence && presence.me === me) return presence;
  presence?.close();
  presence = new RoomClient('TOWN', me, api.presenceUrl(BUILD.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16) || 'dev'));
  return presence;
}
let presenceWatched = false;
/** Walking together rides the presence room: while it does, its reconnects show (LinkStatus). */
export const watchPresence = (on: boolean) => void (presenceWatched = on);
/** The presence room when something depends on it (never opens one). */
export const watchedPresence = () => (presenceWatched ? presence : null);
export function leavePresence() { presence?.close(); presence = null; }
export function leaveRoom() {
  current?.sendSys('leave');
  current?.close();
  setCurrent(null);
}
