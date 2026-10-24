// Multiplayer room: a WebSocket relay with host-authoritative game state (filled in by the multiplayer phase).
import { DurableObject } from 'cloudflare:workers';

export class Room extends DurableObject {
  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const user = new URL(req.url).searchParams.get('user') ?? 'guest';
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [user]);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  async webSocketMessage(ws: WebSocket, msg: string | ArrayBuffer) {
    for (const other of this.ctx.getWebSockets()) if (other !== ws) other.send(msg);
  }
}
