// 피라미드 탐사 with friends (Max Adventure): the host (or the solo player) runs the adventure and the chamber
// battles; up to four trainers pick their own rentals, vote at each fork, and the first to ask takes a beaten
// Pokemon as their new rental. Empty seats are helper bots; a trainer who leaves is played by a bot.
import { useSyncExternalStore } from 'react';
import type { Mon } from '../../game/types';
import { RaidEngine, BOT_NAMES, RAID_SIZE, type RaidAction, type RaidView } from '../../game/raidEngine';
import { CHAMBER_MS, chamberBoss, cleared, helperMon, isLegendRoom, newAdventure, rentals, type Adventure } from '../../game/pyramid';
import { joinRoom, leaveRoom, getRoom, type RoomClient } from '../../net/room';
import { api } from '../../net/api';
import { setCurrentRoom } from '../social';

export interface PyrState {
  phase: 'lobby' | 'rent' | 'fork' | 'battle' | 'won' | 'end';
  seed: number;
  players: string[];
  names: Record<string, string>;
  offers: Record<string, Mon[]>;     // each trainer's three rentals to choose from
  rentals: Record<string, Mon>;      // what each one fights with now
  adv?: Adventure;                   // shared: forks, depth, legend, what was beaten
  votes: Record<string, number>;     // fork: 0 = left, 1 = right
  chamber?: string;                  // the species in the chamber being fought
  won?: Mon;                         // the Pokemon just beaten
  taken?: string;                    // who took it as their rental
  ready: string[];                   // who has moved on from the 'won' step
  left?: string[];                   // trainers who dropped out mid-run (a bot plays them); saying hello again brings them back
  view?: RaidView;
  version: number;
}

interface Local { code: string | null; solo: boolean; connected: boolean; members: string[]; state: PyrState | null }
let local: Local = { code: null, solo: false, connected: true, members: [], state: null };
const subs = new Set<() => void>();
const set = (p: Partial<Local>) => { local = { ...local, ...p }; subs.forEach(s => s()); };
export function usePyramidRoom<T>(sel: (s: Local) => T): T {
  return useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => sel(local));
}

type Msg = Record<string, unknown> & { t: string };

export class PyramidHost {
  state: PyrState;
  private engine: RaidEngine | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private endTimer: ReturnType<typeof setTimeout> | undefined;
  private off: () => void = () => undefined;
  private seen = -1;

  constructor(private room: RoomClient | null, private me: string, name: string, from?: PyrState) {
    this.state = from ? structuredClone(from) : { phase: room ? 'lobby' : 'rent', seed: (Math.random() * 2 ** 30) | 0, players: [me], names: { [me]: name }, offers: {}, rentals: {}, votes: {}, ready: [], version: 0 };
    this.state.names[me] = name;
    if (!room) this.state.offers[me] = rentals(this.state.seed);
    if (room) this.off = room.on(m => this.handle(m.from, m.data as Msg));
    // Taking over mid-battle (the old host left): the chamber starts again.
    if (this.state.phase === 'battle') this.fight();
    this.publish();
  }
  publish() {
    this.state.version++;
    if (this.engine) {
      this.state.view = this.engine.view();
      this.seen = this.engine.version;
    }
    this.room?.send({ t: 'pyr-state', state: this.state });
    set({ state: structuredClone(this.state) });
  }
  /** The members still in the room: a trainer who left no longer holds up votes, and a bot plays their seat. */
  members(list: string[]) {
    const st = this.state;
    const gone = st.players.filter(p => !list.includes(p));
    if (!gone.length) return;
    st.players = st.players.filter(p => list.includes(p));
    // Remembered: a dropped connection that comes back takes its seat again (pyr-hello).
    if (st.phase !== 'lobby') st.left = [...new Set([...(st.left ?? []), ...gone])];
    for (const p of gone) this.engine?.autopilot(p);
    this.advance();
    this.publish();
  }
  handle(from: string, d: Msg) {
    const st = this.state;
    if (d.t === 'pyr-hello') {
      if (!st.players.includes(from) && st.players.length < RAID_SIZE && st.phase === 'lobby') st.players.push(from);
      else if (!st.players.includes(from) && st.left?.includes(from)) {
        st.left = st.left.filter(p => p !== from);
        st.players.push(from);
        this.engine?.release(from);
      }
      if (typeof d.name === 'string') st.names[from] = d.name;
      this.publish();
      return;
    }
    if (!st.players.includes(from)) return;
    if (d.t === 'pyr-start' && from === this.me && st.phase === 'lobby') {
      st.phase = 'rent';
      st.players.forEach((p, i) => { st.offers[p] = rentals(st.seed + i * 7919); });
    } else if (d.t === 'pyr-rent' && st.phase === 'rent') {
      const m = st.offers[from]?.[Number(d.i)];
      if (!m) return;
      st.rentals[from] = structuredClone(m);
    } else if (d.t === 'pyr-vote' && st.phase === 'fork' && (d.i === 0 || d.i === 1)) {
      st.votes[from] = d.i;
    } else if (d.t === 'pyr-act' && this.engine && st.phase === 'battle') {
      if (!this.engine.act(from, d.action as RaidAction)) return;
    } else if (d.t === 'pyr-take' && st.phase === 'won' && st.won && !st.taken && st.adv?.over !== 'won') {
      st.taken = from;
      st.rentals[from] = structuredClone(st.won);
      if (!st.ready.includes(from)) st.ready.push(from);
    } else if (d.t === 'pyr-next' && st.phase === 'won') {
      if (!st.ready.includes(from)) st.ready.push(from);
    } else return;
    this.advance();
    this.publish();
  }
  /** Move on once everyone still here has chosen. */
  private advance() {
    const st = this.state;
    const all = (has: (p: string) => boolean) => st.players.length > 0 && st.players.every(has);
    if (st.phase === 'rent' && all(p => !!st.rentals[p])) {
      st.adv = newAdventure(st.seed, st.rentals[st.players[0]!]!);
      st.phase = 'fork';
      st.votes = {};
    } else if (st.phase === 'fork' && st.adv && all(p => st.votes[p] !== undefined)) {
      const a = st.adv;
      if (isLegendRoom(a)) st.chamber = a.legend;
      else {
        const right = st.players.filter(p => st.votes[p] === 1).length, left = st.players.length - right;
        // A tie: the host's choice.
        const pick = right > left ? 1 : left > right ? 0 : st.votes[this.me] ?? 0;
        st.chamber = a.forks[a.depth]![pick]!.species;
      }
      st.phase = 'battle';
      this.fight();
    } else if (st.phase === 'won' && all(p => st.ready.includes(p))) {
      st.phase = st.adv?.over === 'won' ? 'end' : 'fork';
      st.votes = {};
      st.won = st.taken = undefined;
      st.ready = [];
    }
  }
  private fight() {
    const st = this.state, a = st.adv!;
    const boss = chamberBoss(a, st.chamber!);
    const members = st.players.map(p => ({ id: p, name: st.names[p] ?? p, bot: false, mon: st.rentals[p]! }));
    for (let i = 0; members.length < RAID_SIZE; i++) members.push({ id: `bot${i}`, name: BOT_NAMES[(a.depth + i) % BOT_NAMES.length]!, bot: true, mon: helperMon(a.seed + a.depth, i) });
    this.engine = new RaidEngine(boss, members, Date.now(), a.seed + a.depth, { max: true, ms: CHAMBER_MS });
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      const e = this.engine;
      if (!e || st.phase !== 'battle') return;
      e.tick();
      if (e.phase !== 'fight') {
        clearInterval(this.timer);
        this.publish();
        // A moment to see the end of the fight before the next step.
        this.endTimer = setTimeout(() => this.ended(e.phase === 'won'), 1500);
        return;
      }
      if (e.version !== this.seen) this.publish();
    }, 250);
  }
  private ended(won: boolean) {
    const st = this.state, a = st.adv!;
    this.engine = null;
    st.view = undefined;
    if (won) {
      st.won = cleared(a, st.chamber!);
      st.taken = undefined;
      st.ready = [];
      st.phase = 'won';
    } else {
      a.over = 'lost';
      st.phase = 'end';
    }
    this.publish();
  }
  stop() {
    clearInterval(this.timer);
    clearTimeout(this.endTimer);
    this.off();
  }
}

let host: PyramidHost | null = null;

/** Alone: the other three seats are helper bots, no network needed. */
export function startSoloPyramid(me: string, name: string) {
  host?.stop();
  leaveRoom();
  set({ code: null, solo: true, connected: true, members: [me] });
  host = new PyramidHost(null, me, name);
}
export async function createPyramidRoom(me: string, name: string) {
  const { room } = await api.createRoom('versus');
  enterPyramidRoom(room, me, name);
}
export function enterPyramidRoom(code: string, me: string, name: string) {
  host?.stop();
  host = null;
  const room = joinRoom(code, me);
  setCurrentRoom({ code: room.code, kind: 'pyramid' });
  set({ code: room.code, solo: false, state: null, members: [] });
  room.onStatus(c => {
    set({ connected: c });
    if (c && !host) room.send({ t: 'pyr-hello', name });
  });
  room.onMembers((members, h) => {
    set({ members });
    // The host's seat passes on: the new host carries on from the last state it saw.
    if (h === me && !host) { host = new PyramidHost(room, me, name, local.state ?? undefined); room.sendSys('handover'); }
    else if (h !== me && host) { host.stop(); host = null; }
    host?.members(members);
  });
  room.on(m => {
    if (m.data.t === 'pyr-state' && !host) set({ state: m.data.state as PyrState });
  });
}
export function leavePyramid() {
  host?.stop();
  host = null;
  if (!local.solo) {
    setCurrentRoom(null);
    leaveRoom();
  }
  set({ code: null, solo: false, state: null, members: [] });
}
export function pyramidSend(d: Msg) {
  if (host) {
    host.handle(local.solo ? host.state.players[0]! : getRoom()?.me ?? '', d);
    return;
  }
  const room = getRoom();
  if (room) room.send(d, room.host ?? undefined);
}
export const isPyramidHost = () => !!host;
