import { it, expect, describe, vi, beforeEach, afterEach } from 'vitest';
import { RoomClient, retryDelay, RETRY_MAX_MS, PING_MS, DEAD_MS, joinRoom, leaveRoom, getRoom, onRoomChange } from '../src/net/room';

vi.mock('../src/net/api', () => ({ api: { wsUrl: (c: string) => `ws://test/rooms/${c}/ws`, presenceUrl: () => 'ws://test/presence' } }));

/** Just enough of a browser WebSocket: the test opens, closes and talks for the "server". */
class FakeSocket {
  static CONNECTING = 0; static OPEN = 1; static CLOSING = 2; static CLOSED = 3;
  static all: FakeSocket[] = [];
  readyState = FakeSocket.CONNECTING;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  constructor(public url: string) { FakeSocket.all.push(this); }
  send(m: string) { if (this.readyState !== FakeSocket.OPEN) throw new Error('not open'); this.sent.push(m); }
  close() { this.serverClose(1000); }
  // the "server" side
  accept() { this.readyState = FakeSocket.OPEN; this.onopen?.(); }
  serverClose(code = 1006) { if (this.readyState === FakeSocket.CLOSED) return; this.readyState = FakeSocket.CLOSED; this.onclose?.({ code }); }
  push(data: unknown) { this.onmessage?.({ data: typeof data === 'string' ? data : JSON.stringify(data) }); }
  get messages() { return this.sent.filter(m => m !== 'ping').map(m => JSON.parse(m)); }
}
const last = () => FakeSocket.all[FakeSocket.all.length - 1];

beforeEach(() => {
  FakeSocket.all = [];
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', FakeSocket);
});
afterEach(() => {
  leaveRoom();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('retryDelay', () => {
  it('backs off from half a second to ten, with some spread', () => {
    expect(retryDelay(0, 0.5)).toBe(500);
    expect(retryDelay(1, 0.5)).toBe(1000);
    expect(retryDelay(3, 0.5)).toBe(4000);
    expect(retryDelay(10, 0.5)).toBe(RETRY_MAX_MS);
    expect(retryDelay(0, 0)).toBe(400);
    expect(retryDelay(10, 1)).toBe(RETRY_MAX_MS * 1.2);
  });
});

describe('RoomClient reconnect', () => {
  it('reconnects to the same room as the same user and runs the resume hooks', () => {
    const room = new RoomClient('ABCDE', 'kim');
    const status: boolean[] = [];
    const links: string[] = [];
    room.onStatus(c => { status.push(c); if (c) room.send({ t: 'hello' }); });
    room.onLink(s => links.push(s));
    expect(room.state).toBe('connecting');
    last().accept();
    expect(room.state).toBe('open');
    expect(last().messages).toEqual([{ data: { t: 'hello' } }]);

    last().serverClose(1006);
    expect(room.connected).toBe(false);
    expect(room.state).toBe('retrying');
    expect(FakeSocket.all).toHaveLength(1);
    vi.advanceTimersByTime(RETRY_MAX_MS * 1.2);
    expect(FakeSocket.all).toHaveLength(2);
    expect(last().url).toBe(FakeSocket.all[0].url);
    last().accept();
    expect(status).toEqual([true, false, true]);
    expect(links).toEqual(['open', 'retrying', 'open']);
    expect(last().messages).toEqual([{ data: { t: 'hello' } }]);
    room.close();
  });

  it('keeps messages sent while away and delivers them in order after the reconnect', () => {
    const room = new RoomClient('ABCDE', 'kim');
    last().accept();
    last().serverClose();
    room.send({ t: 'a' });
    room.send({ t: 'b' }, 'lee');
    vi.advanceTimersByTime(RETRY_MAX_MS * 1.2);
    last().accept();
    expect(last().messages).toEqual([{ data: { t: 'a' } }, { to: 'lee', data: { t: 'b' } }]);
    room.close();
  });

  it('waits longer after each failed try, and starts over once it gets through', () => {
    const room = new RoomClient('ABCDE', 'kim');
    last().accept();
    const waits: number[] = [];
    for (let i = 0; i < 6; i++) {
      last().serverClose();
      const n = FakeSocket.all.length;
      let t = 0;
      while (FakeSocket.all.length === n) { vi.advanceTimersByTime(50); t += 50; }
      waits.push(t);
    }
    for (let i = 1; i < waits.length; i++) expect(waits[i]).toBeGreaterThanOrEqual(Math.min(waits[i - 1], RETRY_MAX_MS * 0.8) * 0.6);
    expect(waits[5]).toBeGreaterThanOrEqual(RETRY_MAX_MS * 0.8 - 50);
    expect(room.attempts).toBe(6);
    last().accept();
    expect(room.attempts).toBe(0);
    room.close();
  });

  it('stops for good when left, or when the same user took the room elsewhere (4000)', () => {
    const a = new RoomClient('ABCDE', 'kim');
    FakeSocket.all[0].accept();
    a.close();
    expect(a.state).toBe('closed');
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(1);

    const b = new RoomClient('ABCDE', 'kim');
    last().accept();
    last().serverClose(4000);
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(2);
    expect(b.state).toBe('closed');
  });

  it('treats a silent socket as dead once the server is known to answer pings', () => {
    const room = new RoomClient('ABCDE', 'kim');
    const status: boolean[] = [];
    room.onStatus(c => status.push(c));
    const first = last();
    first.accept();
    vi.advanceTimersByTime(PING_MS);
    expect(first.sent).toContain('ping');
    first.push('pong');
    // Nothing more ever comes, and the socket never closes (a phone that slept).
    vi.advanceTimersByTime(DEAD_MS + PING_MS);
    expect(status).toEqual([true, false]);
    vi.advanceTimersByTime(RETRY_MAX_MS * 1.2);
    expect(FakeSocket.all.length).toBe(2);
    expect(first.onmessage).toBeNull(); // the dead socket can no longer feed the room
    last().accept();
    expect(status).toEqual([true, false, true]);
    room.close();
  });

  it('never drops a quiet socket when the server does not answer pings (older server)', () => {
    const room = new RoomClient('ABCDE', 'kim');
    last().accept();
    vi.advanceTimersByTime(DEAD_MS * 4);
    expect(FakeSocket.all).toHaveLength(1);
    expect(room.connected).toBe(true);
    room.close();
  });

  it('tries at once instead of waiting out the backoff', () => {
    const room = new RoomClient('ABCDE', 'kim');
    last().accept();
    for (let i = 0; i < 5; i++) { last().serverClose(); vi.advanceTimersByTime(RETRY_MAX_MS * 1.2); }
    last().serverClose();
    const n = FakeSocket.all.length;
    room.retryNow();
    expect(FakeSocket.all.length).toBe(n + 1);
    room.retryNow(); // already on its way
    expect(FakeSocket.all.length).toBe(n + 1);
    last().accept();
    expect(room.connected).toBe(true);
    room.close();
  });

  it('passes members and messages through, from the live socket only', () => {
    const room = new RoomClient('ABCDE', 'kim');
    const got: unknown[] = [];
    let members: string[] = [];
    room.on(m => got.push(m.data));
    room.onMembers(m => { members = m; });
    const s1 = last();
    s1.accept();
    s1.push({ sys: 'members', members: ['kim', 'lee'], host: 'lee' });
    s1.push({ from: 'lee', data: { t: 'x' } });
    s1.serverClose();
    s1.push({ from: 'lee', data: { t: 'late' } }); // a stray message from the old socket
    vi.advanceTimersByTime(RETRY_MAX_MS * 1.2);
    last().accept();
    last().push({ from: 'lee', data: { t: 'y' } });
    expect(members).toEqual(['kim', 'lee']);
    expect(room.isHost).toBe(false);
    expect(got).toEqual([{ t: 'x' }, { t: 'y' }]);
    room.close();
  });
});

describe('current room', () => {
  it('announces joins and leaves (the indicator follows the current room)', () => {
    const seen: (string | null)[] = [];
    const off = onRoomChange(r => seen.push(r?.code ?? null));
    joinRoom('abcde', 'kim');
    expect(getRoom()!.code).toBe('ABCDE');
    leaveRoom();
    expect(getRoom()).toBeNull();
    off();
    expect(seen).toEqual(['ABCDE', null]);
  });
});
