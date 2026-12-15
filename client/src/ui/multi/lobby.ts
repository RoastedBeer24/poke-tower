import { applyPassives } from '../../game/passives';
import { cleanTeam } from '../../game/validMon';
import { currentSlot } from '../store';
import { joinRoom, leaveRoom, getRoom } from '../../net/room';
import { api } from '../../net/api';
import { getMulti, setMulti, newRoomState, type Profile, type RoomState } from './store';
import type { Mon } from '../../game/types';
import { CoopHost, loadCoop, saveCoop } from './coop';
import { VersusHost, loadVersus, saveVersus } from './versus';
import { setCoopHost, getCoopHost } from '../screens/CoopScreen';
import type { CoopSnapshot } from './coop';
import { setVersusHost, versusHost, wireVersus, unwireVersus } from './versusClient';
import { go } from '../store';
import { setCurrentRoom } from '../social';

let profile: Profile = { name: '', avatar: 'red' };
/** The latest co-op snapshot a guest has seen (to take over if the host leaves). */
let lastCoop: CoopSnapshot | null = null;

export async function createRoom(mode: 'coop' | 'versus', me: string, p: Profile) {
  const { room } = await api.createRoom(mode);
  enterRoom(room, me, p, mode);
}

export function enterRoom(code: string, me: string, p: Profile, mode?: 'coop' | 'versus') {
  profile = p;
  const room = joinRoom(code, me);
  setMulti({ code: room.code, room: null, coop: null, versus: null, vsInbox: [] });
  room.onStatus(c => {
    setMulti({ connected: c });
    if (c) room.send({ t: 'hello', profile });
  });
  rememberRoom(room.code, mode);
  setCurrentRoom({ code: room.code, kind: mode ?? 'coop' });
  room.onMembers((members, host) => {
    setMulti({ members, host });
    versusHost()?.members(members);
    if (host === me) room.sendSys('handover'); // this room can pass the host on (guests keep the game state)
    if (host === me && !getMulti().room) {
      // Coming back to a room we host (page reload): pick the saved game back up.
      const saved = loadRoom(room.code);
      const coop = saved?.phase === 'playing' && saved.mode === 'coop' ? loadCoop(room.code) : null;
      if (saved && coop) {
        setCoopHost(new CoopHost(room, coop.state.players, saved.options, saved.seed, {}, coop));
        publishRoom(saved);
        go('coop');
        return;
      }
      const vs = saved?.phase !== 'lobby' && saved?.mode === 'versus' ? loadVersus(room.code) : null;
      if (saved && vs) {
        // The race goes on: players, results and the battles in progress (from the start of their last turn).
        setVersusHost(new VersusHost(room, [], saved.options.gimmicks, vs.state, vs.live));
        wireVersus();
        versusHost()?.members(members);
        publishRoom(saved);
        return;
      }
      const st = newRoomState(mode ?? saved?.mode ?? 'coop');
      st.roster[me] = profile;
      publishRoom(st);
    } else if (host === me) {
      // The host left and the room passed to us: carry on from what we last saw.
      const st = getMulti().room!;
      if (st.phase === 'playing' && st.mode === 'coop' && !getCoopHost() && lastCoop) setCoopHost(new CoopHost(room, lastCoop.state.players, st.options, st.seed, {}, lastCoop));
      if (st.mode === 'versus' && st.phase !== 'lobby' && !versusHost() && getMulti().versus) { setVersusHost(new VersusHost(room, [], st.options.gimmicks, getMulti().versus!)); wireVersus(); }
      publishRoom(st);
    } else {
      // Someone else hosts now (we came back after a handover): stop running the game here.
      const ch = getCoopHost();
      if (ch) { ch.stop(); setCoopHost(null); }
      const vh = versusHost();
      if (vh) { vh.stop(); setVersusHost(null); }
    }
  });
  room.on(m => {
    const d = m.data;
    const st = getMulti().room;
    const rh = getRoom()?.host;
    if ((d.t === 'coop-save' || d.t === 'coop-state') && rh && m.from !== rh) return; // from the room's host only
    if (d.t === 'coop-save' && lastCoop) lastCoop.battleSave = d.battleSave as never;
    if (d.t === 'coop-state' && !getRoom()?.isHost) {
      const snap = d.snap as Omit<CoopSnapshot, 'state'> | undefined;
      lastCoop = { state: structuredClone(d.state) as never, pendingBattle: snap?.pendingBattle ?? null, pendingStageClear: !!snap?.pendingStageClear, battleSave: snap?.battleSave ?? null };
      setMulti({ coop: d.state as never });
      return;
    }
    if (d.t === 'room') {
      if (getRoom()?.isHost) return;
      const next = d.state as RoomState;
      const prev = getMulti().room;
      setMulti({ room: next });
      if (prev?.phase !== next.phase) onPhase(next);
      return;
    }
    if (!getRoom()?.isHost || !st) return;
    if (d.t === 'hello') {
      st.roster[m.from] = d.profile as Profile;
      publishRoom(st);
    }
    if (d.t === 'room-starter') {
      const mons = cleanTeam(d.mons, 6); // another device's Pokemon pass the same check as PvP's
      if (!mons) return;
      st.starters[m.from] = mons;
      publishRoom(st);
      maybeStartCoop();
    }
  });
}

const roomKey = (code: string) => `pt:room:${code}`;
function loadRoom(code: string): RoomState | null {
  try {
    return JSON.parse(localStorage.getItem(roomKey(code)) ?? 'null');
  } catch {
    return null;
  }
}
/** The last room joined, so the multiplayer screen can offer to rejoin it. */
export function lastRoom(): { code: string; mode?: 'coop' | 'versus' } | null {
  try {
    return JSON.parse(localStorage.getItem('pt:lastRoom') ?? 'null');
  } catch {
    return null;
  }
}
function rememberRoom(code: string, mode?: 'coop' | 'versus') {
  try {
    localStorage.setItem('pt:lastRoom', JSON.stringify({ code, mode: mode ?? lastRoom()?.mode }));
  } catch {
    /* ignore */
  }
}

export function publishRoom(st: RoomState) {
  setMulti({ room: { ...st } });
  try {
    localStorage.setItem(roomKey(getRoom()!.code), JSON.stringify(st));
  } catch {
    /* ignore */
  }
  getRoom()?.send({ t: 'room', state: st });
}

function onPhase(st: RoomState) {
  if (st.phase === 'playing' && st.mode === 'coop') go('coop');
  if (st.mode === 'versus') wireVersus();
}

/** Host: change settings or advance the phase. */
export function hostUpdate(patch: Partial<RoomState>) {
  const st = { ...getMulti().room!, ...patch };
  publishRoom(st);
}

export function hostStart() {
  const room = getRoom()!;
  const st = getMulti().room!;
  const members = getMulti().members.filter(u => st.roster[u]);
  st.phase = 'starter';
  st.starters = {};
  if (st.mode === 'versus') {
    setVersusHost(new VersusHost(room, members, st.options.gimmicks));
    wireVersus();
  }
  publishRoom(st);
}

export function submitStarter(mons: Mon[]) {
  const room = getRoom()!;
  applyPassives(currentSlot()?.meta, mons);
  if (room.isHost) {
    const st = getMulti().room!;
    st.starters[room.me] = mons;
    publishRoom(st);
    maybeStartCoop();
  } else room.send({ t: 'room-starter', mons }, room.host ?? undefined);
}

function maybeStartCoop() {
  const room = getRoom()!;
  const st = getMulti().room!;
  if (st.mode !== 'coop' || st.phase !== 'starter') return;
  const players = getMulti().members.filter(u => st.roster[u]).slice(0, 2);
  if (players.length < 2 || !players.every(p => st.starters[p])) return;
  const host = new CoopHost(room, players, st.options, st.seed, st.starters as Record<string, Mon[]>);
  setCoopHost(host);
  st.phase = 'playing';
  publishRoom(st);
  go('coop');
}

export function leave() {
  const code = getRoom()?.code;
  if (code) {
    saveCoop(code, null);
    saveVersus(code, null);
    try {
      localStorage.removeItem(roomKey(code));
      localStorage.removeItem('pt:lastRoom');
    } catch {
      /* ignore */
    }
  }
  setCurrentRoom(null);
  setCoopHost(null);
  setVersusHost(null);
  unwireVersus();
  leaveRoom();
  setMulti({ code: null, room: null, coop: null, versus: null, members: [], host: null, vsInbox: [] });
}
