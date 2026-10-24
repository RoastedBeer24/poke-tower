// Multiplayer room: tracks who is connected and relays messages between them.
// The first player to join is the host and runs the game logic; the room only forwards.
import { DurableObject } from 'cloudflare:workers';

const MAX_MEMBERS = 8;

interface Attachment {
  user: string;
  joinedAt: number;
}

export class Room extends DurableObject {
  private members(): { ws: WebSocket; a: Attachment }[] {
    return this.ctx
      .getWebSockets()
      .map(ws => ({ ws, a: ws.deserializeAttachment() as Attachment }))
      .filter(x => x.a)
      .sort((x, y) => x.a.joinedAt - y.a.joinedAt);
  }

  private broadcastMembers() {
    const list = this.members();
    const msg = JSON.stringify({ sys: 'members', members: list.map(m => m.a.user), host: list[0]?.a.user ?? null });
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
    if (!same && existing.length >= MAX_MEMBERS) return new Response('room full', { status: 409 });
    const pair = new WebSocketPair();
    // Reconnecting keeps the original join time (and so host status).
    const joinedAt = same?.a.joinedAt ?? Date.now();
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
    this.broadcastMembers();
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const from = (ws.deserializeAttachment() as Attachment | null)?.user;
    if (!from || typeof raw !== 'string') return;
    let msg: { to?: string; data?: unknown };
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (msg.data === undefined) return;
    const out = JSON.stringify({ from, data: msg.data });
    for (const m of this.members()) {
      if (m.ws === ws) continue;
      if (msg.to && m.a.user !== msg.to) continue;
      this.safeSend(m.ws, out);
    }
  }

  async webSocketClose(ws: WebSocket) {
    ws.serializeAttachment(null);
    this.broadcastMembers();
  }

  async webSocketError(ws: WebSocket) {
    ws.serializeAttachment(null);
    this.broadcastMembers();
  }
}
