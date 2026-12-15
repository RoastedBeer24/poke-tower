import { describe, it, expect } from 'vitest';
import { VersusHost, FINAL } from '../src/ui/multi/versus';
import type { RoomClient, RoomMessage } from '../src/net/room';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import type { FeedEvent, SideRequest } from '../src/game/battle/controller';

vi.mock('../src/ui/multi/store', () => ({ setMulti: () => undefined }));
import { vi } from 'vitest';

/** Minimal in-memory room: the host is 'a'; messages to others are captured per user. */
function fakeRoom() {
  const inbox: Record<string, RoomMessage['data'][]> = {};
  const handlers: ((m: RoomMessage) => void)[] = [];
  const room = {
    me: 'a',
    send(data: RoomMessage['data'], to?: string) {
      for (const u of to ? [to] : ['b', 'c']) (inbox[u] ??= []).push(data);
    },
    on(h: (m: RoomMessage) => void) {
      handlers.push(h);
      return () => undefined;
    },
  } as unknown as RoomClient;
  return { room, inbox, deliver: (from: string, data: RoomMessage['data']) => handlers.forEach(h => h({ from, data })) };
}

describe('versus host', () => {
  it('pairs players after each stage, gives a bye, and runs a final tournament', async () => {
    vi.useFakeTimers();
    const rng = new Rng(9);
    const { room, inbox, deliver } = fakeRoom();
    const local: (Record<string, unknown> & { t: string })[] = [];
    const host = new VersusHost(room, ['a', 'b', 'c'], { mega: true, z: true, dmax: true, tera: true });
    host.localMsg = m => local.push(m);
    const team = () => [createMon('pikachu', { level: 30, rng }), createMon('eevee', { level: 30, rng })];
    // Each player's current request, per match.
    const reqs: Record<string, { id: string; req: SideRequest }> = {};
    const pump = () => {
      // Drive battles: everyone picks their first usable move or first healthy switch.
      for (let k = 0; k < 4000; k++) {
        let acted = false;
        for (const u of ['b', 'c']) {
          for (const m of (inbox[u] ?? []).splice(0)) {
            if (m.t === 'vs-ev') for (const e of m.evs as FeedEvent[]) if (e.t === 'request' && e.req) reqs[u] = { id: m.id as string, req: e.req };
          }
        }
        for (const [u, r] of Object.entries(reqs)) {
          if (!r.req.slots.length) continue;
          delete reqs[u];
          acted = true;
          const action = r.req.forceSwitch ? { kind: 'switch' as const, to: r.req.team.findIndex(t => !t.fainted && !t.active) } : { kind: 'move' as const, slot: r.req.active![0].moves.findIndex(mv => !mv.disabled && mv.pp > 0) };
          if (u === 'a') host.chooseLocal(r.id, 0, action);
          else deliver(u, { t: 'vs-choose', id: r.id, slot: 0, action });
        }
        if (!acted) {
          vi.advanceTimersByTime(2000);
          if (!Object.values(reqs).some(r => r.req.slots.length) && !['b', 'c'].some(u => inbox[u]?.length)) break;
        }
      }
    };
    // Route the host's own battle events into reqs too.
    const origSub = VersusHost.prototype.subscribeLocal;
    host.subscribeLocal = origSub.bind(host);
    const watchLocal = () => {
      for (const m of local.splice(0)) if (m.t === 'vs-match') host.subscribeLocal(m.id as string, evs => { for (const e of evs) if (e.t === 'request' && e.req) reqs.a = { id: m.id as string, req: e.req }; });
    };
    for (const u of ['a', 'b', 'c']) (u === 'a' ? (d: never) => host.handle('a', d) : (d: never) => deliver(u, d))({ t: 'vs-ready', stage: 1, team: team() } as never);
    watchLocal();
    pump();
    const s1 = host.state.matches.filter(m => m.stage === 1);
    expect(s1).toHaveLength(1);
    expect(s1[0].winner).toBeTruthy();
    expect(host.state.byes[1]).toHaveLength(1);
    // Final tournament
    for (const u of ['a', 'b', 'c']) (u === 'a' ? (d: never) => host.handle('a', d) : (d: never) => deliver(u, d))({ t: 'vs-ready', stage: FINAL, team: team() } as never);
    for (let r = 0; r < 4 && !host.state.champion; r++) {
      watchLocal();
      pump();
    }
    expect(host.state.champion).toBeTruthy();
    vi.useRealTimers();
  });
});

describe('versus host reload', () => {
  it('a reloaded host goes on with the race and the battle in progress from its last turn', async () => {
    vi.useFakeTimers();
    const store: Record<string, string> = {};
    (globalThis as unknown as { localStorage: Storage }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } } as Storage;
    const { loadVersus } = await import('../src/ui/multi/versus');
    const rng = new Rng(4);
    const team = () => [createMon('pikachu', { level: 30, rng }), createMon('eevee', { level: 30, rng })];
    const mk = () => { const f = fakeRoom(); (f.room as unknown as { code: string }).code = 'ROOM'; return f; };
    const r1 = mk();
    const h1 = new VersusHost(r1.room, ['a', 'b'], { mega: false, z: false, dmax: false, tera: false });
    h1.handle('a', { t: 'vs-ready', stage: 1, team: team() } as never);
    r1.deliver('b', { t: 'vs-ready', stage: 1, team: team() } as never);
    vi.advanceTimersByTime(2000);
    const id = h1.state.matches[0].id;
    // Both pick their first usable move (or switch in the next healthy one when forced).
    const act = (r: SideRequest) => (r.forceSwitch ? { kind: 'switch' as const, to: r.team.findIndex(t => !t.fainted && !t.active) } : { kind: 'move' as const, slot: r.active![0].moves.findIndex(mv => !mv.disabled && mv.pp > 0) });
    let reqA: SideRequest | null = null;
    const watchA = (host: VersusHost) => host.subscribeLocal(id, evs => { for (const e of evs) if (e.t === 'request' && e.req) reqA = e.req; });
    watchA(h1);
    const play = (host: VersusHost, f: ReturnType<typeof mk>, turns: number) => {
      for (let k = 0; k < turns * 4; k++) {
        const reqB = (f.inbox.b ?? []).flatMap(m => (m.t === 'vs-ev' ? (m.evs as FeedEvent[]) : [])).filter(e => e.t === 'request' && e.req).pop();
        f.inbox.b = [];
        if (reqB && reqB.t === 'request' && reqB.req!.slots.length) f.deliver('b', { t: 'vs-choose', id, slot: 0, action: act(reqB.req!) } as never);
        const ra = reqA as SideRequest | null;
        if (ra && ra.slots.length) { reqA = null; host.chooseLocal(id, 0, act(ra)); }
        vi.advanceTimersByTime(500);
      }
    };
    play(h1, r1, 1);
    const snap = loadVersus('ROOM')!;
    expect(snap.live[id]).toBeTruthy();
    expect(snap.state.matches.find(m => m.id === id)?.winner).toBeUndefined();
    // The page reloads: the old host is gone, a new one starts from what was kept.
    h1.stop();
    store['pt:vs:ROOM'] = JSON.stringify(snap);
    const r2 = mk();
    const h2 = new VersusHost(r2.room, [], snap.state.gimmicks, snap.state, snap.live);
    const local: Record<string, unknown>[] = [];
    h2.localMsg = m => local.push(m);
    reqA = null;
    watchA(h2);
    vi.advanceTimersByTime(400);
    const again = (r2.inbox.b ?? []).find(m => m.t === 'vs-match');
    expect(again?.id).toBe(id);
    expect(again?.r).toBeTruthy();
    expect(local.some(m => m.t === 'vs-match' && m.id === id)).toBe(true);
    vi.advanceTimersByTime(2000);
    const evs = (r2.inbox.b ?? []).flatMap(m => (m.t === 'vs-ev' ? (m.evs as FeedEvent[]) : []));
    expect(evs.some(e => e.t === 'msg' && e.text.includes('이어 간다'))).toBe(true);
    for (let i = 0; i < 40 && !h2.state.matches[0].winner; i++) play(h2, r2, 1);
    expect(h2.state.matches[0].winner).toBeTruthy();
    vi.useRealTimers();
  });
});
