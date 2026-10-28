import { it, expect, describe, vi, beforeEach } from 'vitest';

// The room modules and the app store are replaced: these tests check where an invite / a remembered room leads.
const { calls, state, rec } = vi.hoisted(() => {
  const calls: string[] = [];
  const state: { account: { username: string; offline?: boolean } | null; slot: number | null; screen?: string } = { account: { username: 'kim' }, slot: 0 };
  const rec = (name: string) => (...a: unknown[]) => { calls.push(`${name} ${a.filter(x => typeof x === 'string').join(' ')}`); };
  return { calls, state, rec };
});
vi.mock('../src/ui/store', () => ({
  getState: () => state,
  setState: (p: object) => Object.assign(state, p),
  go: (s: string) => { state.screen = s; },
  currentSlot: () => ({ character: { name: '김', avatar: 'hero_m' } }),
}));
vi.mock('../src/ui/audio', () => ({ sfx: () => undefined }));
vi.mock('../src/net/api', () => ({ api: { wsUrl: () => 'ws://x' } }));
vi.mock('../src/ui/multi/lobby', () => ({ enterRoom: (code: string, me: string, _p: unknown, mode?: string) => calls.push(`room ${code} ${me} ${mode}`) }));
vi.mock('../src/ui/multi/pvp', () => ({ enterPvp: rec('pvp') }));
vi.mock('../src/ui/multi/trade', () => ({ enterTrade: rec('trade') }));
vi.mock('../src/ui/multi/raidRoom', () => ({ enterRaidRoom: rec('raid') }));
vi.mock('../src/ui/multi/pyramidRoom', () => ({ enterPyramidRoom: rec('pyramid') }));
vi.mock('../src/ui/multi/luck', () => ({ enterLuckRoom: rec('luck') }));
vi.mock('../src/ui/multi/house', () => ({ enterHouseRoom: rec('house') }));

import { joinRoomOf } from '../src/ui/multi/join';

const mem = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) });

beforeEach(() => { calls.length = 0; state.account = { username: 'kim' }; state.slot = 0; state.screen = undefined; mem.clear(); });

describe('one tap into a room', () => {
  it.each([
    ['luck', 'luck ABCDE kim 김', 'luckroom'],
    ['pwt', 'luck ABCDE kim 김 pwt', 'pwtroom'],
    ['house', 'house ABCDE kim 김', 'houseroom'],
    ['raid', 'raid ABCDE kim 김', 'raid'],
    ['pyramid', 'pyramid ABCDE kim 김', 'pyramid'],
    ['pvp', 'pvp ABCDE kim 김', 'pvp'],
    ['trade', 'trade ABCDE kim 김', 'trade'],
    ['coop', 'room ABCDE kim coop', 'multi'],
    ['versus', 'room ABCDE kim versus', 'multi'],
  ])('%s: enters the room and opens its screen', (kind, call, screen) => {
    expect(joinRoomOf(kind, 'ABCDE')).toBe(true);
    expect(calls).toEqual([call]);
    expect(state.screen).toBe(screen);
  });
  it('does nothing offline or without an open save', () => {
    state.account = { username: 'kim', offline: true };
    expect(joinRoomOf('luck', 'ABCDE')).toBe(false);
    state.account = { username: 'kim' };
    state.slot = null;
    expect(joinRoomOf('luck', 'ABCDE')).toBe(false);
    expect(calls).toEqual([]);
  });
});

describe('the room you were in', () => {
  it('is remembered on this device until you leave, for a few hours', async () => {
    const { setCurrentRoom, rememberedRoom } = await import('../src/ui/social');
    setCurrentRoom({ code: 'ABCDE', kind: 'house' });
    const r = rememberedRoom();
    expect(r).toMatchObject({ code: 'ABCDE', kind: 'house' });
    expect(rememberedRoom(r!.at + 7 * 3600_000)).toBeNull();
    // Another account on the same device does not see it.
    state.account = { username: 'lee' };
    expect(rememberedRoom()).toBeNull();
    state.account = { username: 'kim' };
    setCurrentRoom(null);
    expect(rememberedRoom()).toBeNull();
  });
  it('is forgotten when the socket layer leaves the room', async () => {
    const { setCurrentRoom, rememberedRoom, currentRoom } = await import('../src/ui/social');
    const { joinRoom, leaveRoom } = await import('../src/net/room');
    vi.stubGlobal('WebSocket', class { readyState = 0; close() { /* */ } send() { /* */ } });
    joinRoom('QWERT', 'kim');
    setCurrentRoom({ code: 'QWERT', kind: 'raid' });
    expect(rememberedRoom()?.code).toBe('QWERT');
    leaveRoom();
    expect(currentRoom()).toBeNull();
    expect(rememberedRoom()).toBeNull();
  });
});
