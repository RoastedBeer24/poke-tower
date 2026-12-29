// The shared room for small group games (ui/multi/party.ts), over a made-up wire: three devices, the host leaving, the next one going on.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GolfState } from '../src/game/games/golfRoom';

type H = (m: { from: string; data: Record<string, unknown> }) => void;
class Wire {
  rooms: { id: string; on: Set<H>; members?: (m: string[], h: string | null) => void; status?: (c: boolean) => void; room: unknown }[] = [];
  get ids() { return this.rooms.map(r => r.id); }
  passes = false; first: string | null = null; /** as the server does it: the first one in keeps the room, unless it asked for a handover */
  /** the server waits 20 s for a host who dropped */ grace = false;
  get host() { if (!this.first || (this.passes && !this.grace && !this.ids.includes(this.first))) this.first = this.ids[0] ?? this.first; return this.first; }
  deliver(from: string, data: Record<string, unknown>, to?: string) { const d = JSON.parse(JSON.stringify(data)); for (const r of this.rooms) if (r.id !== from && (!to || r.id === to)) r.on.forEach(h => h({ from, data: d })); }
  tell() { for (const r of [...this.rooms]) r.members?.([...this.ids], this.host); }
}
let wire: Wire;
async function device(id: string) {
  vi.resetModules();
  let cur: unknown = null;
  vi.doMock('../src/net/room', () => ({
    getRoom: () => cur,
    leaveRoom: () => { wire.rooms = wire.rooms.filter(r => r.id !== id); cur = null; wire.tell(); },
    joinRoom: (code: string) => {
      const me = { id, on: new Set<H>() } as Wire['rooms'][number];
      const room = { code, get host() { return wire.host; }, get members() { return wire.ids; }, send: (d: Record<string, unknown>, to?: string) => wire.deliver(id, d, to), sendSys: (s: string) => { if (s === 'handover') wire.passes = true; }, on: (h: H) => { me.on.add(h); return () => me.on.delete(h); }, onStatus: (f: (c: boolean) => void) => { me.status = f; }, onMembers: (f: (m: string[], h: string | null) => void) => { me.members = f; } };
      me.room = room; cur = room; wire.rooms.push(me);
      return room;
    },
  }));
  vi.doMock('../src/ui/social', () => ({ setCurrentRoom: () => undefined }));
  vi.doMock('../src/net/api', () => ({ api: {} }));
  const { makeParty } = await import('../src/ui/multi/party'), G = await import('../src/game/games/golfRoom');
  const p = makeParty<GolfState>({ kind: 'golf', tag: 'gf', fresh: G.freshGolf, step: G.golfStepRoom, tick: G.golfTick, valid: G.validGolf, hello: () => ({ ball: 1 }) });
  p.enter('ABCDE', id, id.toUpperCase());
  const r = wire.rooms.find(x => x.id === id)!; r.status?.(true); wire.tell();
  return p;
}
describe('party rooms', () => {
  beforeEach(() => { vi.useFakeTimers(); wire = new Wire(); });
  it('a host who reloads gets the game back from the others instead of starting afresh', async () => {
    const a = await device('a'), b = await device('b'); a.send({ t: 'gf-start' }); const m = a.get().state!.match; b.send({ t: 'gf-done', m, hole: 0, n: 3 }); wire.grace = true; wire.rooms = wire.rooms.filter(r => r.id !== 'a'); wire.tell();
    const again = await device('a'); vi.advanceTimersByTime(1500); expect(again.get().host).toBe(true); expect(again.get().state?.match).toBe(m); expect(again.get().state?.scores.b?.[0]).toBe(3); expect(b.get().state?.match).toBe(m);
  });
  it('three play, the host leaves mid-hole, the next one keeps the score and the clock', async () => {
    const a = await device('a'), b = await device('b'), c = await device('c');
    expect(a.get().host).toBe(true); expect(b.get().host).toBe(false);
    for (const p of [a, b, c]) expect(p.get().state?.players).toEqual(['a', 'b', 'c']);
    b.send({ t: 'gf-start' }); expect(b.get().state?.phase).toBe('lobby'); // only the host
    a.send({ t: 'gf-start' });
    for (const p of [a, b, c]) expect(p.get().state?.phase).toBe('play');
    const m = a.get().state!.match;
    for (const p of [a, b, c]) p.send({ t: 'gf-done', m, hole: 0, n: 3 });
    expect(c.get().state?.phase).toBe('show');
    vi.advanceTimersByTime(6000);
    expect(c.get().state?.phase).toBe('play'); expect(c.get().state?.hole).toBe(1);
    b.send({ t: 'gf-done', m, hole: 1, n: 2 });
    a.leave();
    expect(b.get().host).toBe(true); expect(c.get().state?.players).toEqual(['b', 'c']); expect(c.get().state?.scores.b?.slice(0, 2)).toEqual([3, 2]);
    c.send({ t: 'gf-done', m, hole: 1, n: 4 });
    vi.advanceTimersByTime(6000);
    expect(b.get().state?.hole).toBe(2); expect(c.get().state?.hole).toBe(2);
    // c vanishes without a word: the hole doesn't wait for it, b plays on
    wire.rooms = wire.rooms.filter(r => r.id !== 'c'); wire.tell();
    vi.advanceTimersByTime(9000);
    expect(b.get().state?.away).toEqual(['c']);
    b.send({ t: 'gf-done', m, hole: 2, n: 2 }); expect(b.get().state?.phase).toBe('show');
    b.leave();
  });
});
