// External PvP: two players bring Pokemon from their external box and battle at level 50,
// singles (bring 6, pick 3) or doubles (bring 6, pick 4), with team preview like the games.
// The room host runs the simulator; the guest sends choices and receives its side's events.
import { cleanTeam } from '../../game/validMon';
import { useSyncExternalStore } from 'react';
import { legendProblem, type LegendRule } from '../../game/facility/rules';
import type { Mon } from '../../game/types';
import { BattleController, type Action, type FeedEvent } from '../../game/battle/controller';
import { healMon } from '../../game/mon';
import { battleStream, batch, rest } from './battleStream';
import { joinRoom, leaveRoom, getRoom, type RoomClient } from '../../net/room';
import { api } from '../../net/api';
import { PVP_LEVEL } from './versus';
import { setCurrentRoom, myAvatar } from '../social';

export type PvpFormat = 'singles' | 'doubles';
export const PICKS: Record<PvpFormat, number> = { singles: 3, doubles: 4 };
export const TEAM_MAX = 6;

export interface PvpState {
  format: PvpFormat;
  gimmicks: Record<'mega' | 'z' | 'dmax' | 'tera', boolean>;
  legends?: LegendRule; // restricted legendaries / mythicals in the team of six (default: one)
  players: string[]; // [host, guest]
  names: Record<string, string>;
  avatars?: Record<string, string>;
  teams: Record<string, Mon[] | null>;
  picks: Record<string, number[] | null>;
  phase: 'team' | 'preview' | 'battle' | 'result';
  battleId?: string;
  winner?: string | null;
  score: Record<string, number>;
  spectators: string[];
  version: number;
}

// ---------------- local store ----------------
interface Local {
  code: string | null;
  connected: boolean;
  members: string[];
  state: PvpState | null;
}
let local: Local = { code: null, connected: false, members: [], state: null };
const subs = new Set<() => void>();
const setLocal = (p: Partial<Local>) => {
  local = { ...local, ...p };
  subs.forEach(s => s());
};
export function usePvp<T>(sel: (s: Local) => T): T {
  return useSyncExternalStore(
    cb => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => sel(local),
  );
}

/** Copy a stored Pokemon for battle: level 50, fully healed (the stored one is untouched). */
export function battleCopy(m: Mon): Mon {
  const c = structuredClone(m);
  c.level = PVP_LEVEL;
  delete c.owner;
  healMon(c);
  return c;
}

// ---------------- host ----------------
export class PvpHost {
  state: PvpState;
  private ctl: BattleController | null = null;
  private log: FeedEvent[] = [];
  private specLog: FeedEvent[] = []; // p1's view, for spectators
  private localSub: ((evs: FeedEvent[]) => void) | null = null;
  private localBuf: FeedEvent[] = [];

  constructor(private room: RoomClient, format: PvpFormat, name: string) {
    this.state = { format, gimmicks: { mega: true, z: true, dmax: true, tera: true }, players: [room.me], names: { [room.me]: name }, avatars: { [room.me]: myAvatar() }, teams: {}, picks: {}, phase: 'team', score: { [room.me]: 0 }, spectators: [], version: 0 };
    room.on(m => this.handle(m.from, m.data as Record<string, unknown> & { t: string }));
    this.publish();
  }

  publish() {
    this.state.version++;
    this.room.send({ t: 'pvp-state', state: this.state });
    setLocal({ state: structuredClone(this.state) });
  }

  handle(from: string, d: Record<string, unknown> & { t: string }) {
    const st = this.state;
    if (d.t === 'pvp-watch') {
      if (d.id === st.battleId) this.room.send({ t: 'pvp-spec-replay', id: st.battleId, evs: this.specLog }, from);
      return;
    }
    if (d.t === 'pvp-hello') {
      if (!st.players.includes(from) && st.players.length < 2) {
        st.players.push(from);
        st.score[from] ??= 0;
      } else if (!st.players.includes(from) && !st.spectators.includes(from)) st.spectators.push(from);
      if (typeof d.name === 'string') st.names[from] = d.name;
      if (typeof d.avatar === 'string') (st.avatars ??= {})[from] = d.avatar;
      this.publish();
      return;
    }
    if (!st.players.includes(from)) return;
    switch (d.t) {
      case 'pvp-settings':
        if (from !== st.players[0] || st.phase !== 'team') return;
        if (d.format === 'singles' || d.format === 'doubles') st.format = d.format;
        if (d.gimmicks) st.gimmicks = d.gimmicks as PvpState['gimmicks'];
        if (d.legends === 'none' || d.legends === 'one' || d.legends === 'free') st.legends = d.legends;
        st.teams = {};
        break;
      case 'pvp-team': {
        if (st.phase !== 'team') return;
        const team = cleanTeam(d.team, TEAM_MAX)?.map(battleCopy);
        if (!team || legendProblem(team, st.legends ?? 'one')) return;
        st.teams[from] = team;
        if (st.players.length === 2 && st.players.every(p => st.teams[p])) {
          st.phase = 'preview';
          st.picks = {};
        }
        break;
      }
      case 'pvp-unteam':
        if (st.phase === 'team') st.teams[from] = null;
        break;
      case 'pvp-pick': {
        if (st.phase !== 'preview') return;
        const team = st.teams[from]!;
        const need = Math.min(PICKS[st.format], team.length);
        const pick = [...new Set((d.pick as number[]).filter(i => i >= 0 && i < team.length))].slice(0, need);
        if (pick.length !== need) return;
        st.picks[from] = pick;
        if (st.players.every(p => st.picks[p])) this.startBattle();
        break;
      }
      case 'pvp-choose':
        if (st.phase === 'battle' && d.id === st.battleId) this.ctl?.choose(st.players[0] === from ? 'p1' : 'p2', d.slot as number, d.action as Action);
        return;
      case 'pvp-ready':
        // A guest (re)opening the battle gets everything so far.
        if (d.id === st.battleId) { const r = rest(this.log, d.n); if (r) this.room.send({ t: 'pvp-ev', id: st.battleId, ...r }, from); }
        return;
      case 'pvp-again':
        if (st.phase !== 'result') return;
        st.phase = d.newTeam ? 'team' : 'preview';
        st.picks = {};
        if (d.newTeam) st.teams = {};
        break;
      default:
        return;
    }
    this.publish();
  }

  private startBattle() {
    const st = this.state;
    const [a, b] = st.players;
    const side = (u: string) => st.picks[u]!.map(i => battleCopy(st.teams[u]![i]));
    const id = Math.random().toString(36).slice(2, 10);
    st.battleId = id;
    st.phase = 'battle';
    st.winner = undefined;
    this.log = [];
    this.specLog = [];
    this.localBuf = [];
    const ctl = new BattleController({
      p1: side(a), p2: side(b), kind: 'pvp', canForfeit: true, doubles: st.format === 'doubles', gimmicks: st.gimmicks, ai: {},
      trainers: { p1: { name: st.names[a] ?? a, title: '트레이너', sprite: 'red' }, p2: { name: st.names[b] ?? b, title: '트레이너', sprite: 'red' } },
    });
    this.ctl = ctl;
    ctl.on((s, evs) => {
      if (ctl !== this.ctl) return;
      if (s === 'p1') {
        if (this.localSub) this.localSub(evs);
        else this.localBuf.push(...evs);
        // Spectators watch from player 1's side (no choices, no hidden info beyond that side).
        const pub = evs.filter(e => e.t !== 'request');
        this.specLog.push(...pub);
        if (st.spectators.length) this.room.send({ t: 'pvp-spec', id, evs: pub });
      } else {
        this.room.send({ t: 'pvp-ev', id, ...batch(this.log, evs) }, b);
      }
      for (const e of evs) {
        // Settled on p2's batch, the last one emitted: closing the battle on p1's would drop the guest's last turn and end.
        if (e.t === 'end' && s === 'p2') {
          const w = e.outcome.winner === 'p1' ? a : e.outcome.winner === 'p2' ? b : null;
          st.winner = w;
          if (w) st.score[w] = (st.score[w] ?? 0) + 1;
          st.phase = 'result';
          this.ctl = null;
          this.publish();
        }
      }
    });
    this.publish();
    setTimeout(() => ctl.start(), 1200);
    // Turn timer: a player gone from the room for 45 s gives up; anyone who has not chosen in 2 minutes
    // gets a choice made for them, so a battle never hangs on a closed tab.
    const since: Record<'p1' | 'p2', number> = { p1: 0, p2: 0 }, away: Record<'p1' | 'p2', number> = { p1: 0, p2: 0 };
    const timer = setInterval(() => {
      if (ctl !== this.ctl || ctl.done) { clearInterval(timer); return; }
      const now = Date.now();
      for (const sd of ['p1', 'p2'] as const) {
        const who = sd === 'p1' ? a : b;
        if (!ctl.needs(sd)) { since[sd] = 0; continue; }
        since[sd] ||= now;
        const gone = !local.members.includes(who) && who !== this.room.me;
        away[sd] = gone ? away[sd] || now : 0;
        if (gone && now - away[sd] > 45_000) ctl.forfeitSide(sd);
        else if (now - since[sd] > 120_000) { since[sd] = 0; ctl.timeOut(sd); }
      }
    }, 5000);
  }

  subscribeLocal(cb: (evs: FeedEvent[]) => void) {
    this.localSub = cb;
    if (this.localBuf.length) cb(this.localBuf.splice(0));
    return () => {
      this.localSub = null;
    };
  }
  chooseLocal(id: string, slot: number, action: Action) {
    this.handle(this.room.me, { t: 'pvp-choose', id, slot, action });
  }
}

let host: PvpHost | null = null;
let myName = '';

// ---------------- client API ----------------
export async function createPvp(me: string, name: string, format: PvpFormat) {
  const { room } = await api.createRoom('versus');
  enterPvp(room, me, name, format);
}

export function enterPvp(code: string, me: string, name: string, format: PvpFormat = 'singles') {
  myName = name;
  host = null;
  const room = joinRoom(code, me);
  setCurrentRoom({ code: room.code, kind: 'pvp' });
  setLocal({ code: room.code, state: null, members: [] });
  room.onStatus(c => {
    setLocal({ connected: c });
    if (c && !host) room.send({ t: 'pvp-hello', name: myName, avatar: myAvatar() });
  });
  let hostSeen = false;
  room.onMembers((members, h) => {
    setLocal({ members });
    if (h === me && !host) host = new PvpHost(room, format, name);
    else if (host) host.publish();
    // The host came back (a reload starts it with no players): say hello again so it knows us.
    const here = !!h && h !== me && members.includes(h);
    if (here && !hostSeen && !host) room.send({ t: 'pvp-hello', name: myName, avatar: myAvatar() });
    hostSeen = here;
  });
  room.on(m => {
    if (m.data.t === 'pvp-state' && !host && (!room.host || m.from === room.host)) setLocal({ state: m.data.state as PvpState });
  });
}

export function leavePvp() {
  host = null;
  setCurrentRoom(null);
  leaveRoom();
  setLocal({ code: null, state: null, members: [], connected: false });
}

/** Send a PvP message to the host (or handle it locally when we are the host). */
export function pvpSend(data: Record<string, unknown> & { t: string }) {
  const room = getRoom();
  if (!room) return;
  if (host) host.handle(room.me, data);
  else room.send(data, room.host ?? undefined);
}

/** Subscribe to this player's battle events (with catch-up after a reconnect). */
export function pvpSubscribe(id: string, cb: (evs: FeedEvent[]) => void): () => void {
  if (host) return host.subscribeLocal(cb);
  const room = getRoom()!;
  let done = false;
  const off = battleStream(room, 'pvp-ev', id, n => room.send({ t: 'pvp-ready', id, n }, room.host ?? undefined), evs => {
    if (done) return;
    if (evs.some(e => e.t === 'end')) done = true;
    cb(evs);
  });
  // The host runs the battle: gone for 45 s (the same wait a gone guest gets), it has given up and the battle ends here.
  let away = 0;
  const timer = setInterval(() => {
    const st = local.state;
    if (done || !st) { clearInterval(timer); return; }
    const gone = room.connected && !!room.host && !room.members.includes(room.host);
    away = gone ? away || Date.now() : 0;
    if (!gone || Date.now() - away < HOST_GONE_MS) return;
    done = true;
    clearInterval(timer);
    const me = room.me;
    setLocal({ state: { ...st, phase: 'result', winner: me, score: { ...st.score, [me]: (st.score[me] ?? 0) + 1 } } });
    cb([{ t: 'msg', text: '상대와의 연결이 끊겨 승부가 끝났다.' }, { t: 'end', outcome: { winner: 'p2', fled: false, defeated: [], participants: [], kos: [], dmg: [] } }]);
  }, 5000);
  return () => { done = true; clearInterval(timer); off(); };
}
const HOST_GONE_MS = 45_000;
export function pvpChoose(id: string, slot: number, action: Action) {
  if (host) host.chooseLocal(id, slot, action);
  else pvpSend({ t: 'pvp-choose', id, slot, action });
}
export const isPvpHost = () => !!host;

/** Spectator feed: watch a battle from player 1's side. */
export function pvpWatch(id: string, cb: (evs: FeedEvent[]) => void): () => void {
  const room = getRoom()!;
  let got = false;
  const off = room.on(m => {
    if (m.data.id !== id) return;
    if (m.data.t === 'pvp-spec-replay' && !got) {
      got = true;
      cb(m.data.evs as FeedEvent[]);
    } else if (m.data.t === 'pvp-spec' && got) cb(m.data.evs as FeedEvent[]);
  });
  room.send({ t: 'pvp-watch', id }, room.host ?? undefined);
  return () => {
    off();
  };
}
