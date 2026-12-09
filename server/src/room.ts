// Multiplayer room: tracks who is connected and relays messages between them.
// The first player to join is the host and runs the game logic; the room only forwards.
import { DurableObject } from 'cloudflare:workers';

const MAX_MEMBERS = 8;

interface Attachment {
  user: string;
  joinedAt: number;
}

export class Room extends DurableObject {
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    // Clients send "ping" now and then to find sockets that died without closing; answered here without
    // waking the room.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  private members(): { ws: WebSocket; a: Attachment }[] {
    return this.ctx
      .getWebSockets()
      .map(ws => ({ ws, a: ws.deserializeAttachment() as Attachment }))
      .filter(x => x.a)
      .sort((x, y) => x.a.joinedAt - y.a.joinedAt);
  }

  // The first player ever to join stays host, even while briefly disconnected, so a dropped
  // connection never hands the game to someone else.
  private async hostName(): Promise<string | null> {
    return (await this.ctx.storage.get<string>('host')) ?? null;
  }

  private async broadcastMembers() {
    const list = this.members();
    let host = await this.hostName();
    if (!host && list[0]) {
      host = list[0].a.user;
      await this.ctx.storage.put('host', host);
    }
    const msg = JSON.stringify({ sys: 'members', members: list.map(m => m.a.user), host });
    for (const m of list) this.safeSend(m.ws, msg);
  }

  private safeSend(ws: WebSocket, msg: string) {
    try {
      ws.send(msg);
    } catch {
      /* socket already closed */
    }
  }

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const user = new URL(req.url).searchParams.get('user') ?? 'guest';
    const existing = this.members();
    const same = existing.find(m => m.a.user === user);
    // Presence rooms (everyone in town on the same build) take more people; the worker sets this, never the client.
    const max = Number(req.headers.get('x-room-max')) || MAX_MEMBERS;
    if (!same && existing.length >= max) return new Response('room full', { status: 409 });
    const joined = (await this.ctx.storage.get<Record<string, number>>('joined')) ?? {};
    const pair = new WebSocketPair();
    // Reconnecting keeps the original join time (and so host status).
    const joinedAt = same?.a.joinedAt ?? joined[user] ?? Date.now();
    if (!joined[user]) await this.ctx.storage.put('joined', { ...joined, [user]: joinedAt });
    if (same) {
      same.ws.serializeAttachment(null);
      try {
        same.ws.close(4000, 'replaced');
      } catch {
        /* ignore */
      }
    }
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ user, joinedAt } satisfies Attachment);
    await this.broadcastMembers();
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  /** Rooms that can carry on without their host (the clients keep the shared state) opt in to a handover. */
  private async handOver(leaving: string) {
    if (!(await this.ctx.storage.get<boolean>('handover'))) return;
    const host = await this.hostName();
    if (host !== leaving) return;
    const next = this.members().find(m => m.a.user !== leaving);
    if (!next) return;
    await this.ctx.storage.put('host', next.a.user);
    await this.broadcastMembers();
  }

  async alarm() {
    // Empty for hours: the room is forgotten (a later room with the same code starts clean).
    if (!this.members().length) { await this.ctx.storage.deleteAll(); return; }
    const host = await this.hostName();
    if (host && !this.members().some(m => m.a.user === host)) await this.handOver(host);
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const from = (ws.deserializeAttachment() as Attachment | null)?.user;
    if (!from || typeof raw !== 'string') return;
    let msg: { to?: string; data?: unknown; sys?: string };
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    // sys 'handover': this room may pass the host on; sys 'leave': the host is leaving for good.
    if (msg.sys === 'handover') { await this.ctx.storage.put('handover', true); return; }
    // sys 'pass': the host hands the room to another member (a house host who isn't one of its two players).
    if (msg.sys === 'pass') {
      if (from === (await this.hostName()) && typeof msg.to === 'string' && this.members().some(m => m.a.user === msg.to)) {
        await this.ctx.storage.put('host', msg.to);
        await this.broadcastMembers();
      }
      return;
    }
    if (msg.sys === 'leave') { ws.serializeAttachment(null); await this.handOver(from); await this.broadcastMembers(); return; }
    if (msg.data === undefined) return;
    const out = JSON.stringify({ from, data: msg.data });
    for (const m of this.members()) {
      if (m.ws === ws) continue;
      if (msg.to && m.a.user !== msg.to) continue;
      this.safeSend(m.ws, out);
    }
  }

  async webSocketClose(ws: WebSocket) {
    const user = (ws.deserializeAttachment() as Attachment | null)?.user;
    ws.serializeAttachment(null);
    await this.broadcastMembers();
    // A host who stays away for 20 seconds hands the room to the next player (handover rooms only).
    if (!this.members().length) await this.ctx.storage.setAlarm(Date.now() + 6 * 3600_000);
    else if (user && user === (await this.hostName())) await this.ctx.storage.setAlarm(Date.now() + 20_000);
  }

  async webSocketError(ws: WebSocket) {
    ws.serializeAttachment(null);
    await this.broadcastMembers();
  }
}
