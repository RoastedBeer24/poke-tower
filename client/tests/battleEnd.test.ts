import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { battleStream, batch, rest } from '../src/ui/multi/battleStream';
import { PvpHost } from '../src/ui/multi/pvp';
import { HouseHost } from '../src/ui/multi/house';
import { AlphaHost } from '../src/ui/multi/alphaMulti';
import { LuckHost } from '../src/ui/multi/luck';
import { VersusHost } from '../src/ui/multi/versus';
import type { RoomClient, RoomMessage } from '../src/net/room';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import type { Action, FeedEvent, SideRequest } from '../src/game/battle/controller';

vi.mock('../src/ui/multi/store', () => ({ setMulti: () => undefined }));

/** Two ends of one room: 'a' hosts, 'b' is the guest. `lose(d)` = this message to the guest never arrives. */
function net(lose: (d: RoomMessage['data']) => boolean = () => false) {
  const on: Record<string, Set<(m: RoomMessage) => void>> = { a: new Set(), b: new Set() };
  const end = (me: 'a' | 'b') => ({
    me, code: 'T' + Math.random(), host: 'a', members: ['a', 'b'], connected: true,
    on(h: (m: RoomMessage) => void) { on[me].add(h); return () => on[me].delete(h); },
    onStatus: () => () => undefined,
    send(data: RoomMessage['data'], to?: string) {
      const other = me === 'a' ? 'b' : 'a';
      if ((to && to !== other) || (me === 'a' && lose(data))) return;
      const copy = structuredClone(data);
      for (const h of [...on[other]]) h({ from: me, data: copy });
    },
    sendSys: () => undefined,
  }) as unknown as RoomClient;
  return { a: end('a'), b: end('b') };
}
const rng = new Rng(4);
const team = (...s: string[]) => s.map(x => createMon(x, { level: 50, rng }));
const act = (r: SideRequest, slot: number, taken: Set<number>): Action => {
  if (r.forceSwitch) { const to = r.team.findIndex((t, i) => !t.fainted && !t.active && !taken.has(i)); taken.add(to); return { kind: 'switch', to }; }
  return { kind: 'move', slot: Math.max(0, r.active![slot].moves.findIndex(m => !m.disabled && m.pp > 0)), target: 1 } as Action;
};
const endOf = (evs: FeedEvent[]) => evs.filter(e => e.t === 'end').length;

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('battleStream', () => {
  it('a lost batch is asked for again, a repeated one is dropped, and it stops at the end', () => {
    let drop = false, asks = 0;
    const { a, b } = net(() => drop);
    const log: FeedEvent[] = [], got: FeedEvent[] = [];
    a.on(m => { if (m.data.t === 'ask') { asks++; const r = rest(log, m.data.n); if (r) a.send({ t: 'ev', id: 'x', ...r }); } });
    const say = (text: string) => ({ t: 'msg', text }) as FeedEvent;
    const put = (...evs: FeedEvent[]) => a.send({ t: 'ev', id: 'x', ...batch(log, evs) });
    put(say('0'));
    battleStream(b, 'ev', 'x', n => b.send({ t: 'ask', id: 'x', n }), evs => got.push(...evs));
    put(say('1'));
    drop = true; put(say('2'), say('3')); drop = false;
    vi.advanceTimersByTime(2000);
    put(say('4'));
    a.send({ t: 'ev', id: 'x', at: 0, evs: log.slice(0, 2) });
    drop = true; put(say('5'), { t: 'end', outcome: { winner: 'p1', fled: false, defeated: [], participants: [] } }); drop = false;
    expect(endOf(got)).toBe(0);
    vi.advanceTimersByTime(7000);
    expect(got).toEqual(log);
    const n = asks;
    vi.advanceTimersByTime(60_000);
    expect(asks).toBe(n);
  });
});

/** Plays a PvP battle by both sides' own feeds; the guest's goes over the room. */
function pvp(lose?: (d: RoomMessage['data']) => boolean, forfeit?: 'a' | 'b') {
  const { a, b } = net(lose);
  const h = new PvpHost(a, 'singles', 'A');
  b.send({ t: 'pvp-hello', name: 'B' });
  h.handle('a', { t: 'pvp-team', team: team('garchomp', 'pikachu', 'snorlax') });
  b.send({ t: 'pvp-team', team: team('starmie', 'gengar', 'machamp') });
  h.handle('a', { t: 'pvp-pick', pick: [0, 1, 2] });
  b.send({ t: 'pvp-pick', pick: [0, 1, 2] });
  const id = h.state.battleId!;
  expect(h.state.phase).toBe('battle');
  const got: Record<'a' | 'b', FeedEvent[]> = { a: [], b: [] };
  const req: Record<'a' | 'b', SideRequest | null> = { a: null, b: null };
  const see = (w: 'a' | 'b') => (evs: FeedEvent[]) => { got[w].push(...evs); for (const e of evs) if (e.t === 'request') req[w] = e.req; };
  h.subscribeLocal(see('a'));
  battleStream(b, 'pvp-ev', id, n => b.send({ t: 'pvp-ready', id, n }), see('b'));
  for (let i = 0; i < 3000 && (!endOf(got.a) || !endOf(got.b)); i++) {
    vi.advanceTimersByTime(200);
    for (const w of ['a', 'b'] as const) {
      const r = req[w];
      if (!r?.slots.length) continue;
      req[w] = null;
      const action: Action = forfeit === w && i > 7 ? { kind: 'flee' } as Action : act(r, 0, new Set());
      if (w === 'a') h.chooseLocal(id, 0, action); else b.send({ t: 'pvp-choose', id, slot: 0, action });
    }
  }
  return { h, got };
}

describe('a battle ends for the guest too', () => {
  it('PvP: both sides get one end with the same winner, then the result', () => {
    const { h, got } = pvp();
    expect([endOf(got.a), endOf(got.b)]).toEqual([1, 1]);
    expect(h.state.phase).toBe('result');
    const w = (e: FeedEvent[]) => (e.at(-1) as Extract<FeedEvent, { t: 'end' }>).outcome.winner;
    expect(w(got.a)).toBe(w(got.b));
    expect(h.state.winner).toBe(w(got.b) === 'p2' ? 'b' : 'a');
    expect(h.state.score[h.state.winner!]).toBe(1);
  }, 60_000);
  it('PvP: also when the last batch is lost on the way', () => {
    let lost = 0;
    const { got } = pvp(d => d.t === 'pvp-ev' && endOf(d.evs as FeedEvent[]) > 0 && lost++ === 0);
    expect(lost).toBeGreaterThan(1);
    expect(endOf(got.b)).toBe(1);
  }, 60_000);
  it('PvP: either player can give up', () => {
    for (const w of ['a', 'b'] as const) {
      const { h, got } = pvp(undefined, w);
      expect([endOf(got.a), endOf(got.b)]).toEqual([1, 1]);
      expect(h.state.winner).toBe(w === 'a' ? 'b' : 'a');
    }
  }, 60_000);
  it('라이벌전: the guest has its last turn before the result comes', () => {
    const { a, b } = net();
    const h = new VersusHost(a, ['a', 'b'], { mega: true, z: true, dmax: true, tera: true });
    const order: string[] = [], req: Record<string, SideRequest | null> = {};
    let id = '';
    const take = (w: string) => (evs: FeedEvent[]) => { for (const e of evs) { if (e.t === 'request') req[w] = e.req; if (e.t === 'end') order.push(w + ':end'); } };
    h.localMsg = m => { if (m.t === 'vs-match') { id = m.id as string; h.subscribeLocal(id, take('a')); } if (m.t === 'vs-result') order.push('a:result'); };
    b.on(m => {
      if (m.data.t === 'vs-match') { const x = id = m.data.id as string; battleStream(b, 'vs-ev', x, n => b.send({ t: 'vs-more', id: x, n }), take('b')); }
      if (m.data.t === 'vs-result') order.push('b:result');
    });
    h.handle('a', { t: 'vs-ready', stage: 1, team: team('garchomp') });
    b.send({ t: 'vs-ready', stage: 1, team: team('starmie') });
    for (let i = 0; i < 2000 && order.length < 4; i++) {
      vi.advanceTimersByTime(200);
      for (const w of ['a', 'b']) { const r = req[w]; if (!r?.slots.length) continue; req[w] = null; const action = act(r, 0, new Set()); if (w === 'a') h.chooseLocal(id, 0, action); else b.send({ t: 'vs-choose', id, slot: 0, action }); }
    }
    expect([...order].sort()).toEqual(['a:end', 'a:result', 'b:end', 'b:result']);
    expect(order.indexOf('b:end')).toBeLessThan(order.indexOf('b:result'));
    expect(order.indexOf('a:end')).toBeLessThan(order.indexOf('a:result'));
  }, 60_000);
  it('토너먼트 방: both players of a live match get the end', () => {
    const { a, b } = net();
    const h = new LuckHost(a, 'A', 'pwt');
    b.send({ t: 'lk-hello', name: 'B' });
    h.handle('a', { t: 'lk-start' });
    const st = h.state, ia = st.bracket.findIndex(e => e.user === 'a'), ib = st.bracket.findIndex(e => e.user === 'b');
    st.matches = [{ id: 'm1', a: ia, b: ib, pvp: true }] as typeof st.matches;
    const got: Record<string, FeedEvent[]> = { a: [], b: [] }, req: Record<string, SideRequest | null> = {};
    const see = (w: string) => (evs: FeedEvent[]) => { got[w].push(...evs); for (const e of evs) if (e.t === 'request') req[w] = e.req; };
    h.handle('a', { t: 'lk-ready', id: 'm1', team: team('garchomp'), augs: [], round: st.round });
    b.send({ t: 'lk-ready', id: 'm1', team: team('starmie'), augs: [], round: st.round });
    h.subscribeLocal('m1', see('a'));
    battleStream(b, 'lk-ev', 'm1', n => b.send({ t: 'lk-replay', id: 'm1', n }), see('b'));
    for (let i = 0; i < 2000 && (!endOf(got.a) || !endOf(got.b)); i++) {
      vi.advanceTimersByTime(200);
      for (const w of ['a', 'b']) { const r = req[w]; if (!r?.slots.length) continue; req[w] = null; const m = { t: 'lk-choose', id: 'm1', slot: 0, action: act(r, 0, new Set()) }; if (w === 'a') h.handle('a', m); else b.send(m); }
    }
    expect([endOf(got.a), endOf(got.b)]).toEqual([1, 1]);
    h.stop();
  }, 60_000);
  it('배틀하우스: the guest gets the end; a host who takes over drops the battle that was cut off', () => {
    const { a, b } = net();
    const h = new HouseHost(a, 'A');
    b.send({ t: 'hs-hello', name: 'B' });
    h.handle('a', { t: 'hs-team', team: team('garchomp', 'pikachu') });
    b.send({ t: 'hs-team', team: team('snorlax', 'starmie') });
    h.handle('a', { t: 'hs-start' });
    h.handle('a', { t: 'hs-fight' });
    const id = h.state.battleId!, mid = structuredClone(h.state);
    const got: FeedEvent[] = [];
    let req: SideRequest | null = null;
    battleStream(b, 'hs-ev', id, n => b.send({ t: 'hs-replay', id, n }), evs => { got.push(...evs); for (const e of evs) if (e.t === 'request') req = e.req; });
    for (let i = 0; i < 2000 && !endOf(got); i++) {
      vi.advanceTimersByTime(200);
      const r = req as SideRequest | null;
      if (!r?.slots.length) continue;
      req = null;
      const taken = new Set<number>();
      for (const slot of r.slots) h.handle(r.owners![slot], { t: 'hs-choose', id, slot, action: act(r, slot, taken) });
    }
    expect(endOf(got)).toBe(1);
    expect(h.state.battleId).toBe(id); // the screens keep a battle that ended until its last turn has played
    const next = new HouseHost(net().b, 'B', mid);
    expect(next.state.phase).toBe('hub');
    expect(next.state.battleId).toBeUndefined();
    const al = new AlphaHost(net().b, 'B', { id: 'x', sp: 'snorlax', place: 'mauville', w: 1 } as never, { players: ['a', 'b'], names: {}, teams: {}, foe: { id: 'x', sp: 'snorlax', place: 'mauville', w: 1 } as never, phase: 'battle', battleId: 'zz', version: 3 });
    expect([al.state.phase, al.state.battleId]).toEqual(['lobby', undefined]);
    h.stop(); next.stop(); al.stop();
  }, 60_000);
});
