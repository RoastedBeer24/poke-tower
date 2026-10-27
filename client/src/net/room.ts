import { api } from './api';

export interface RoomMessage {
  from: string;
  data: { t: string; [k: string]: unknown };
}
type Handler = (m: RoomMessage) => void;
type MembersHandler = (members: string[], host: string | null) => void;

/** WebSocket connection to a multiplayer room with automatic reconnect. */
export class RoomClient {
  code: string;
  me: string;
  members: string[] = [];
  host: string | null = null;
  connected = false;
  private ws: WebSocket | null = null;
  private handlers = new Set<Handler>();
  private memberHandlers = new Set<MembersHandler>();
  private statusHandlers = new Set<(connected: boolean) => void>();
  private closed = false;
  private retry = 0;
  private outbox: string[] = [];

  private url?: string;
  constructor(code: string, me: string, url?: string) {
    this.code = code;
    this.me = me;
    this.url = url;
    this.open();
  }

  private open() {
    const ws = new WebSocket(this.url ?? api.wsUrl(this.code));
    this.ws = ws;
    ws.onopen = () => {
      this.connected = true;
      this.retry = 0;
      for (const m of this.outbox.splice(0)) ws.send(m);
      this.statusHandlers.forEach(h => h(true));
    };
    ws.onmessage = e => {
      let msg: { sys?: string; members?: string[]; host?: string | null } & RoomMessage;
      try {
        msg = JSON.parse(e.data as string);
      } catch {
        return;
      }
      if (msg.sys === 'members') {
        this.members = msg.members ?? [];
        this.host = msg.host ?? null;
        this.memberHandlers.forEach(h => h(this.members, this.host));
        return;
      }
      this.handlers.forEach(h => h(msg));
    };
    ws.onclose = ev => {
      this.connected = false;
      this.statusHandlers.forEach(h => h(false));
      if (this.closed || ev.code === 4000) return;
      const delay = Math.min(10000, 500 * 2 ** this.retry++);
      setTimeout(() => !this.closed && this.open(), delay);
    };
  }

  get isHost() {
    return this.host === this.me;
  }

  send(data: RoomMessage['data'], to?: string) {
    const msg = JSON.stringify({ to, data });
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(msg);
    else this.outbox.push(msg);
  }

  /** Messages for the room itself ('handover': the room may pass the host on; 'leave': leaving for good). */
  sendSys(sys: 'handover' | 'leave') {
    const msg = JSON.stringify({ sys });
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

  close() {
    this.closed = true;
    this.ws?.close();
  }
}

let current: RoomClient | null = null;
export const getRoom = () => current;
export function joinRoom(code: string, me: string) {
  current?.close();
  current = new RoomClient(code.toUpperCase(), me);
  return current;
}
/** The town presence room: everyone online on this build of the game (so the same maps and story), joined
 * automatically while you are in town and not in a room of your own. */
declare const __BUILD__: string;
let presence: RoomClient | null = null;
export const BUILD = typeof __BUILD__ === 'string' ? __BUILD__ : 'dev';
export function getPresence(me: string) {
  if (presence && presence.me === me) return presence;
  presence?.close();
  presence = new RoomClient('TOWN', me, api.presenceUrl(BUILD.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16) || 'dev'));
  return presence;
}
export function leavePresence() { presence?.close(); presence = null; }
export function leaveRoom() {
  current?.sendSys('leave');
  current?.close();
  current = null;
}
