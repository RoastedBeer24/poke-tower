import { joinRoom, leaveRoom, getRoom } from '../../net/room';
import { api } from '../../net/api';
import { getMulti, setMulti, newRoomState, type Profile, type RoomState } from './store';
import type { Mon } from '../../game/types';
import { CoopHost } from './coop';
import { VersusHost } from './versus';
import { setCoopHost } from '../screens/CoopScreen';
import { setVersusHost, wireVersus, unwireVersus } from './versusClient';
import { go } from '../store';

let profile: Profile = { name: '', avatar: 'red' };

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
  room.onMembers((members, host) => {
    setMulti({ members, host });
    if (host === me && !getMulti().room) {
      const st = newRoomState(mode ?? 'coop');
      st.roster[me] = profile;
      publishRoom(st);
    } else if (host === me) publishRoom(getMulti().room!);
  });
  room.on(m => {
    const d = m.data;
    const st = getMulti().room;
    if (d.t === 'coop-state' && !getRoom()?.isHost) {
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
      st.starters[m.from] = d.mons as Mon[];
      publishRoom(st);
      maybeStartCoop();
    }
  });
}

export function publishRoom(st: RoomState) {
  setMulti({ room: { ...st } });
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
  setCoopHost(null);
  setVersusHost(null);
  unwireVersus();
  leaveRoom();
  setMulti({ code: null, room: null, coop: null, versus: null, members: [], host: null, vsInbox: [] });
}
