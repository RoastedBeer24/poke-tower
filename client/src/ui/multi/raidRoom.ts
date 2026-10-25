// Tera Raid lobby and battle. The host (or the solo player) runs the RaidEngine; empty seats get bots.
import { useSyncExternalStore } from 'react';
import type { Mon } from '../../game/types';
import { RaidEngine, botMon, BOT_NAMES, RAID_SIZE, type RaidAction, type RaidView } from '../../game/raidEngine';
import { regularRaid, raidById } from '../../game/raid';
import { Rng } from '../../game/rng';
import { joinRoom, leaveRoom, getRoom, type RoomClient } from '../../net/room';
import { api } from '../../net/api';
import { setCurrentRoom } from '../social';

export const ROUND_SECONDS = 40;

export interface RaidRoomState {
  phase: 'lobby' | 'battle' | 'result';
  bossId: string;
  players: string[];
  names: Record<string, string>;
  mons: Record<string, Mon | null>;
  view?: RaidView;
  deadline?: number;
  version: number;
}

interface Local { code: string | null; solo: boolean; connected: boolean; members: string[]; state: RaidRoomState | null }
let local: Local = { code: null, solo: false, connected: true, members: [], state: null };
const subs = new Set<() => void>();
const set = (p: Partial<Local>) => { local = { ...local, ...p }; subs.forEach(s => s()); };
export function useRaidRoom<T>(sel: (s: Local) => T): T {
  return useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => sel(local));
}

class RaidHost {
  state: RaidRoomState;
  private engine: RaidEngine | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private room: RoomClient | null, private me: string, name: string, bossId: string) {
    this.state = { phase: 'lobby', bossId, players: [me], names: { [me]: name }, mons: {}, version: 0 };
    room?.on(m => this.handle(m.from, m.data as Record<string, unknown> & { t: string }));
    this.publish();
  }
  publish() {
    this.state.version++;
    if (this.engine) this.state.view = this.engine.view();
    this.room?.send({ t: 'raid-state', state: this.state });
    set({ state: structuredClone(this.state) });
  }
  handle(from: string, d: Record<string, unknown> & { t: string }) {
    const st = this.state;
    if (d.t === 'raid-hello') {
      if (!st.players.includes(from) && st.players.length < RAID_SIZE && st.phase === 'lobby') st.players.push(from);
      if (typeof d.name === 'string') st.names[from] = d.name;
      this.publish();
      return;
    }
    if (!st.players.includes(from)) return;
    if (d.t === 'raid-select' && from === this.me && st.phase === 'lobby' && raidById(d.id as string)) {
      st.bossId = d.id as string;
    } else if (d.t === 'raid-mon' && st.phase === 'lobby') {
      st.mons[from] = (d.mon as Mon | null) ?? null;
    } else if (d.t === 'raid-start' && from === this.me && st.phase === 'lobby') {
      if (!st.players.every(p => st.mons[p])) return;
      const boss = raidById(st.bossId);
      if (!boss) { st.bossId = regularRaid().id; return this.publish(); }
      const rng = new Rng();
      const members = st.players.map(p => ({ id: p, name: st.names[p] ?? p, bot: false, mon: st.mons[p]! }));
      for (let i = members.length; i < RAID_SIZE; i++) members.push({ id: `bot${i}`, name: BOT_NAMES[i], bot: true, mon: botMon(boss, rng) });
      this.engine = new RaidEngine(boss, members);
      this.engine.autoChoose();
      st.phase = 'battle';
      this.armTimer();
    } else if (d.t === 'raid-act' && this.engine && st.phase === 'battle') {
      if (!this.engine.choose(from, d.action as RaidAction)) return;
      this.engine.autoChoose();
      if (!this.engine.waiting().length) this.next();
    } else if (d.t === 'raid-again' && from === this.me && st.phase === 'result') {
      this.engine = null;
      st.phase = 'lobby';
      st.view = undefined;
      if (!raidById(st.bossId)) st.bossId = regularRaid().id;
    } else return;
    this.publish();
  }
  /** Resolve the round and get the next one ready. */
  private next() {
    const eng = this.engine!;
    eng.resolve();
    if (eng.phase !== 'choose') {
      this.state.phase = 'result';
      clearTimeout(this.timer);
      this.state.deadline = undefined;
    } else {
      eng.autoChoose();
      this.armTimer();
    }
  }
  private armTimer() {
    clearTimeout(this.timer);
    this.state.deadline = Date.now() + ROUND_SECONDS * 1000;
    this.timer = setTimeout(() => {
      if (!this.engine || this.state.phase !== 'battle') return;
      this.next();
      this.publish();
    }, ROUND_SECONDS * 1000);
  }
  stop() {
    clearTimeout(this.timer);
  }
}

let host: RaidHost | null = null;

/** Solo raid: the three other seats are bots, no network needed. */
export function startSoloRaid(me: string, name: string, bossId: string) {
  host?.stop();
  leaveRoom();
  host = new RaidHost(null, me, name, bossId);
  set({ code: null, solo: true, connected: true, members: [me] });
}
export async function createRaidRoom(me: string, name: string, bossId: string) {
  const { room } = await api.createRoom('versus');
  enterRaidRoom(room, me, name, bossId);
}
export function enterRaidRoom(code: string, me: string, name: string, bossId = regularRaid().id) {
  host?.stop();
  host = null;
  const room = joinRoom(code, me);
  setCurrentRoom({ code: room.code, kind: 'raid' });
  set({ code: room.code, solo: false, state: null, members: [] });
  room.onStatus(c => {
    set({ connected: c });
    if (c && !host) room.send({ t: 'raid-hello', name });
  });
  room.onMembers((members, h) => {
    set({ members });
    if (h === me && !host) host = new RaidHost(room, me, name, bossId);
    else host?.publish();
  });
  room.on(m => {
    if (m.data.t === 'raid-state' && !host) set({ state: m.data.state as RaidRoomState });
  });
}
export function leaveRaid() {
  host?.stop();
  host = null;
  if (!local.solo) {
    setCurrentRoom(null);
    leaveRoom();
  }
  set({ code: null, solo: false, state: null, members: [] });
}
export function raidSend(d: Record<string, unknown> & { t: string }) {
  if (host) {
    host.handle(local.solo ? host.state.players[0] : getRoom()?.me ?? '', d);
    return;
  }
  const room = getRoom();
  if (room) room.send(d, room.host ?? undefined);
}
export const isRaidHost = () => !!host;
