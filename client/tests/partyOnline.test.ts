// 포켓몬 파티 with friends (ui/multi/partyRoom.ts) over a made-up wire: two devices play a short match to its end with the minigames run by the host and guessed by the guest, the host leaves, the other goes on with a computer in the seat.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Match } from '../src/game/games/party/match';
import type { MiniDef } from '../src/game/games/party/core';

type H = (m: { from: string; data: Record<string, unknown> }) => void;
class Wire {
  rooms: { id: string; on: Set<H>; members?: (m: string[], h: string | null) => void; status?: (c: boolean) => void; room: unknown }[] = []; bytes = 0; most = 0;
  get ids() { return this.rooms.map(r => r.id); }
  passes = false; first: string | null = null;
  get host() { if (!this.first || (this.passes && !this.ids.includes(this.first))) this.first = this.ids[0] ?? this.first; return this.first; }
  deliver(from: string, data: Record<string, unknown>, to?: string) { const s = JSON.stringify(data), d = JSON.parse(s); this.bytes += s.length; this.most = Math.max(this.most, s.length); for (const r of this.rooms) if (r.id !== from && (!to || r.id === to)) r.on.forEach(h => h({ from, data: d })); }
  tell() { for (const r of [...this.rooms]) r.members?.([...this.ids], this.host); }
}
let wire: Wire;
async function device(id: string) {
  vi.resetModules(); let cur: unknown = null; const slot = { character: { name: id }, meta: {} };
  vi.doMock('../src/net/room', () => ({ getRoom: () => cur, leaveRoom: () => { wire.rooms = wire.rooms.filter(r => r.id !== id); cur = null; wire.tell(); }, joinRoom: (code: string) => {
    const me = { id, on: new Set<H>() } as Wire['rooms'][number];
    const room = { code, get host() { return wire.host; }, get members() { return wire.ids; }, send: (d: Record<string, unknown>, to?: string) => wire.deliver(id, d, to), sendSys: (s: string) => { if (s === 'handover') wire.passes = true; }, on: (h: H) => { me.on.add(h); return () => me.on.delete(h); }, onMembers: (h: Wire['rooms'][number]['members']) => { me.members = h; return () => undefined; }, onStatus: (h: (c: boolean) => void) => { me.status = h; return () => undefined; } };
    me.room = room; cur = room; wire.rooms.push(me); return room; } }));
  vi.doMock('../src/ui/social', () => ({ setCurrentRoom: () => undefined })); vi.doMock('../src/net/api', () => ({ api: {} })); vi.doMock('../src/ui/audio', () => ({ music: () => undefined }));
  vi.doMock('../src/ui/store', () => ({ currentSlot: () => slot, getState: () => ({ account: { username: id }, slot: 0 }) })); vi.doMock('../src/ui/save', () => ({ updateSlot: (f: (s: unknown) => void) => f(slot) }));
  const R = await import('../src/ui/multi/partyRoom'), M = await import('../src/game/games/party/match'), N = await import('../src/game/games/party/net'), L = await import('../src/game/games/party/minis'), hub = R.onlineHub(id);
  R.partyRoom.enter('ABCDE', id, id.toUpperCase()); const r = wire.rooms.find(x => x.id === id)!; r.status?.(true); wire.tell();
  /** what the screen (Match.tsx) does, without the pictures */ let drive: InstanceType<typeof N.MiniHost> | InstanceType<typeof N.MiniGuest> | null = null, on = '', was = false; const defs: Record<string, MiniDef> = {}; let mem: { r: number } = { r: 7 };
  const act = async () => { const st = hub.get(), m = st?.m as Match | null; if (!st || !m) return; const seat = m.p.findIndex(p => p.id === id);
    if (m.phase === 'turn' && m.ask?.who === seat && hub.now() >= m.free) hub.send({ t: 'pt-ans', en: m.en, a: M.botAnswer(m, m.ask, 1) });
    if (m.phase === 'intro' && !m.mini!.ready.includes(seat)) hub.send({ t: 'pt-ready', mini: m.past.length });
    if (m.phase === 'play' && m.mini) { const G = m.mini, k = m.id + ':' + m.past.length, d = (defs[G.id] ??= await L.loadMini(G.id)), me = G.who.indexOf(seat), h = hub.host();
      if (on !== k || was !== h) { mem = { r: 7 }; const o = { seed: G.seed, seats: G.who.length, tm: G.tm }, seats = G.who.map((q, j) => (j === me ? { by: 'me' as const } : m.p[q]!.id && !m.p[q]!.away ? { by: 'net' as const } : { by: 'bot' as const, lv: 1 as const }));
        drive = h ? new N.MiniHost(d, on === k && drive ? drive.s : o, seats, me, m.past.length, hub.snap) : new N.MiniGuest(d, o, me, m.past.length, hub.input); on = k; was = h;
        const D = drive; if (h) { R.ears.snap = null; R.ears.input = (from, i) => (D as InstanceType<typeof N.MiniHost>).hear(G.who.indexOf(m.p.findIndex(p => p.id === from)), i); } else { R.ears.input = null; R.ears.snap = q => (D as InstanceType<typeof N.MiniGuest>).hear(q); } }
      for (let i = 0; i < 15 && !drive!.s.end; i++) drive!.tick((me < 0 ? { x: 0, y: 0, a: false, b: false } : d.bot(drive!.s, me, 1, mem)) as never);
      if (h && drive!.s.end) hub.send({ t: 'pt-over', mini: m.past.length, score: d.score(drive!.s), pt: drive!.s.g.map(g => g.pt) }); } };
  return { hub, act, party: R.partyRoom, end: () => drive };
}
const go = async (ds: Awaited<ReturnType<typeof device>>[], until: () => boolean, max = 9000) => { let n = 0; while (!until() && n++ < max) { for (const d of ds) await d.act(); vi.advanceTimersByTime(250); } return n < max; };
describe('a party with friends', () => {
  beforeEach(() => { vi.useFakeTimers(); wire = new Wire(); });
  it('two play to the end and see the same; messages stay small', { timeout: 60000 }, async () => {
    const a = await device('a'), b = await device('b'); expect(b.hub.get()?.players).toEqual(['a', 'b']);
    a.hub.send({ t: 'pt-set', set: { ...a.hub.get()!.set, rounds: 5, list: ['ice'] }, lv: 1 }); b.hub.send({ t: 'pt-start' }); expect(a.hub.get()?.m).toBeNull(); a.hub.send({ t: 'pt-start' });
    expect(await go([a, b], () => a.hub.get()?.m?.phase === 'end')).toBe(true); const x = a.hub.get()!.m!, y = b.hub.get()!.m!; expect(y).toEqual(x); expect(x.past.length).toBeGreaterThanOrEqual(5); expect(wire.most).toBeLessThan(24000);
    a.hub.send({ t: 'pt-again' }); expect(b.hub.get()?.m?.id === x.id && b.hub.get()?.m?.phase === 'end').toBe(false);
  });
  it('the host goes in the middle of a minigame: the other goes on from what it saw', { timeout: 60000 }, async () => {
    const a = await device('a'), b = await device('b'); a.hub.send({ t: 'pt-set', set: { ...a.hub.get()!.set, mode: 'mini', goal: 'count', count: 2, list: ['ice'] }, lv: 1 }); a.hub.send({ t: 'pt-start' });
    expect(await go([a, b], () => a.hub.get()?.m?.phase === 'play' && (a.end()?.s.n ?? 0) > 600)).toBe(true); const n = b.end()!.s.n; expect(n).toBeGreaterThan(400);
    a.hub.leave(); expect(b.hub.host()).toBe(true); vi.advanceTimersByTime(300); await b.act(); expect(b.end()!.s.n).toBeGreaterThan(400);
    expect(await go([b], () => b.hub.get()?.m?.phase === 'end')).toBe(true); expect(b.hub.get()!.m!.p.find(p => p.id === 'a' || p.away)?.away ?? true).toBeTruthy();
  });
  it('four play every kind of minigame; two of them, the host among them, go on the way', { timeout: 110000 }, async () => {
    const ds = [await device('a'), await device('b'), await device('c'), await device('d')], [a, b, c, d] = ds as [typeof ds[0], typeof ds[0], typeof ds[0], typeof ds[0]], seen = new Set<string>();
    expect(d.hub.get()?.players).toEqual(['a', 'b', 'c', 'd']); a.hub.send({ t: 'pt-set', set: { ...a.hub.get()!.set, mode: 'mini', goal: 'count', count: 7, list: ['volt', 'ball', 'halfmap', 'cart', 'giant', 'rope', 'cook'] }, lv: 1 }); a.hub.send({ t: 'pt-start' });
    const note = (h: typeof a) => { const G = h.hub.get()?.m?.mini; if (G) seen.add(G.kind); }; expect(b.hub.get()?.m?.p.every(p => p.id)).toBe(true);
    expect(await go(ds, () => { note(b); return (a.hub.get()?.m?.hist.length ?? 0) >= 3; })).toBe(true); expect(c.hub.get()!.m!.hist).toEqual(a.hub.get()!.m!.hist); expect(d.hub.get()!.m!.hist).toEqual(a.hub.get()!.m!.hist);
    d.hub.leave(); expect(await go([a, b, c], () => { note(b); return (a.hub.get()?.m?.hist.length ?? 0) >= 4; })).toBe(true);
    expect(await go([a, b, c], () => { note(b); return a.hub.get()?.m?.phase === 'play' && (a.end()?.s.n ?? 0) > 300; })).toBe(true); a.hub.leave(); expect(b.hub.host() || c.hub.host()).toBe(true);
    expect(await go([b, c], () => { note(b); return b.hub.get()?.m?.phase === 'end' && c.hub.get()?.m?.phase === 'end'; })).toBe(true); expect(c.hub.get()!.m!.p).toEqual(b.hub.get()!.m!.p); expect(b.hub.get()!.m!.hist).toHaveLength(7); expect([...seen].sort()).toEqual(['1v3', '2v2', 'coop', 'ffa']);
  });
});
