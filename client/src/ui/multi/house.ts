// 배틀하우스 with a friend: two players bring two Pokemon each into multi battles against the
// house's trainers (the Battle Chatelaines as bosses). The room host runs the battles; each player
// picks for their own Pokemon. Wins pay TP to both; the streak is kept by the host (and survives a reload).
import { cleanTeam } from '../../game/validMon';
import { turnTimer } from './turnTimer';
import { useSyncExternalStore } from 'react';
import type { Mon } from '../../game/types';
import { BattleController, type Action, type FeedEvent } from '../../game/battle/controller';
import { battleStream, batch, rest } from './battleStream';
import { joinRoom, leaveRoom, getRoom, type RoomClient } from '../../net/room';
import { api } from '../../net/api';
import { setCurrentRoom } from '../social';
import { makeOpponent, winBp, FACILITIES, type Opponent } from '../../game/facility/facility';
import { atLevel, healAll, teamProblem, type FacilityLevel } from '../../game/facility/rules';

export interface HouseState {
  players: string[]; // [host, guest]
  names: Record<string, string>;
  teams: Record<string, Mon[] | null>; // 2 each, at the facility level
  level: FacilityLevel;
  seed: number;
  phase: 'lobby' | 'hub' | 'battle' | 'done';
  wins: number;
  opponent?: Opponent;
  battleId?: string;
  lastBp?: number;
  version: number;
}

interface Local { code: string | null; connected: boolean; members: string[]; state: HouseState | null }
let local: Local = { code: null, connected: false, members: [], state: null };
const subs = new Set<() => void>();
const set = (p: Partial<Local>) => { local = { ...local, ...p }; subs.forEach(s => s()); };
export function useHouse<T>(sel: (s: Local) => T): T {
  return useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => sel(local));
}
const SAVE_KEY = 'house-host:';

/** A battle its host left in the middle: fought again from the hub. With no battle id, the screens still showing it let go. */
const cutOff = (st: HouseState) => { st.phase = 'hub'; delete st.battleId; };

export class HouseHost {
  state: HouseState;
  private ctl: BattleController | null = null;
  private log: FeedEvent[] = [];
  private localSub: ((evs: FeedEvent[]) => void) | null = null;

  private off: () => void;
  constructor(private room: RoomClient, name: string, init?: HouseState) {
    this.state = { players: [room.me], names: { [room.me]: name }, teams: {}, level: 50, seed: Math.floor(Math.random() * 2 ** 30), phase: 'lobby', wins: 0, version: 0 };
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY + room.code) ?? 'null') as HouseState | null;
      if (saved?.players) { this.state = saved; if (saved.phase === 'battle') cutOff(this.state); } // a cut-off battle is fought again
    } catch { /* no storage */ }
    // Taking over from a host who left: carry on from the last shared state.
    if (init?.players && this.state.players.length === 1 && init.players.length > 1) { this.state = structuredClone(init); if (init.phase === 'battle') cutOff(this.state); }
    this.off = room.on(m => this.handle(m.from, m.data as Record<string, unknown> & { t: string }));
    this.publish();
  }

  publish() {
    this.state.version++;
    try { localStorage.setItem(SAVE_KEY + this.room.code, JSON.stringify(this.state)); } catch { /* no storage */ }
    this.room.send({ t: 'hs-state', state: this.state });
    set({ state: structuredClone(this.state) });
  }

  /** The four Pokemon in battle order: host A, guest B, then the second of each. */
  private side(): Mon[] {
    const [a, b] = this.state.players;
    const ta = (this.state.teams[a] ?? []).map(m => ({ ...structuredClone(m), owner: a }));
    const tb = (this.state.teams[b] ?? []).map(m => ({ ...structuredClone(m), owner: b }));
    return [ta[0], tb[0], ta[1], tb[1]].filter(Boolean);
  }

  handle(from: string, d: Record<string, unknown> & { t: string }) {
    const st = this.state;
    switch (d.t) {
      case 'hs-hello':
        if (!st.players.includes(from) && st.players.length < 2 && st.phase === 'lobby') st.players.push(from);
        if (typeof d.name === 'string') st.names[from] = d.name;
        break;
      case 'hs-level':
        if (from !== this.room.me || st.phase !== 'lobby' || (d.level !== 50 && d.level !== 100)) return;
        st.level = d.level;
        st.teams = {};
        break;
      case 'hs-team': {
        if (st.phase !== 'lobby' || !st.players.includes(from)) return;
        if (d.team) { const t = cleanTeam(d.team, 2); if (!t) return; st.teams[from] = t.map(m => atLevel(m, st.level)); } else st.teams[from] = null;
        break;
      }
      case 'hs-start': {
        if (from !== this.room.me || st.phase !== 'lobby' || st.players.length < 2 || !this.ready()) return;
        st.phase = 'hub';
        st.wins = 0;
        st.opponent = this.nextOpponent();
        break;
      }
      case 'hs-fight':
        if (from !== this.room.me || st.phase !== 'hub') return;
        this.startBattle();
        return;
      case 'hs-choose': {
        const ctl = this.ctl;
        if (!ctl || d.id !== st.battleId) return;
        const req = ctl.requestFor('p1');
        if (!req) return;
        const slot = d.slot as number;
        if (this.owners([slot])[slot] !== from) return;
        ctl.choose('p1', slot, d.action as Action);
        return;
      }
      case 'hs-replay':
        if (d.id === st.battleId) { const r = rest(this.log, d.n); if (r) this.room.send({ t: 'hs-ev', id: st.battleId, ...r }, from); }
        return;
      case 'hs-again':
        if (from !== this.room.me || st.phase !== 'done') return;
        st.phase = 'lobby';
        st.wins = 0;
        st.teams = {};
        st.seed = Math.floor(Math.random() * 2 ** 30); // a new run: new opponents, and its wins pay again (HouseRoom keys them by seed)
        break;
      default:
        return;
    }
    this.publish();
  }

  /** Both teams in, and the four together follow the facility rules. */
  ready(): boolean {
    const [a, b] = this.state.players;
    const ta = this.state.teams[a], tb = this.state.teams[b];
    return !!(ta?.length === 2 && tb?.length === 2) && !teamProblem([...ta, ...tb], 4);
  }
  problem(): string | null {
    const [a, b] = this.state.players;
    const ta = this.state.teams[a], tb = this.state.teams[b];
    return ta && tb ? teamProblem([...ta, ...tb], 4) : null;
  }

  private nextOpponent(): Opponent {
    const st = this.state;
    return makeOpponent({ id: 'house', level: st.level, seed: st.seed, wins: st.wins, team: this.side(), partner: undefined });
  }

  /** Who picks for each active slot: the owner of the Pokemon in it, or the partner when the owner has nobody left. */
  owners(slots: number[]): Record<number, string> {
    const ctl = this.ctl!;
    const side = ctl.s.side('p1');
    const out: Record<number, string> = {};
    const [a, b] = this.state.players;
    const hasBench = (p: string) => side.pokemon.some(x => !x.fainted && !x.isActive && ctl.cfg.p1[ctl.s.monIndex(x)].owner === p);
    const hasAny = (p: string) => side.pokemon.some(x => !x.fainted && ctl.cfg.p1[ctl.s.monIndex(x)].owner === p);
    for (const slot of slots) {
      const active = side.active[slot];
      const owner = active ? ctl.cfg.p1[ctl.s.monIndex(active)]?.owner ?? a : slot === 0 ? a : b;
      const partner = owner === a ? b : a;
      const forced = !!(ctl.s.request('p1') as { forceSwitch?: boolean[] } | null)?.forceSwitch;
      out[slot] = forced ? (hasBench(owner) ? owner : partner) : hasAny(owner) || !hasAny(partner) ? owner : partner;
    }
    return out;
  }

  private startBattle() {
    const st = this.state;
    const opp = st.opponent ?? this.nextOpponent();
    const id = Math.random().toString(36).slice(2, 10);
    st.battleId = id;
    st.phase = 'battle';
    this.log = [];
    const ctl = new BattleController({
      p1: this.side(), p2: opp.team.map(m => structuredClone(m)), kind: 'trainer', doubles: true, canForfeit: true,
      gimmicks: { mega: true, z: true, dmax: true, tera: true }, enemyGimmicks: true,
      ai: { p2: opp.skill }, aiStyle: { p2: opp.style },
      trainers: { p2: { name: opp.name, title: opp.title, sprite: opp.sprite } },
    });
    this.ctl = ctl;
    ctl.on((side, evs) => {
      if (side !== 'p1' || ctl !== this.ctl) return;
      const out = evs.map(e => (e.t === 'request' && e.req ? { ...e, req: { ...e.req, owners: this.owners(e.req.slots) } } : e));
      this.room.send({ t: 'hs-ev', id, ...batch(this.log, out) });
      this.localSub?.(out);
      for (const e of out) if (e.t === 'end') this.endBattle(e.outcome.winner === 'p1');
    });
    this.publish();
    setTimeout(() => ctl.start(), 1500);
    turnTimer(ctl);
  }

  private endBattle(won: boolean) {
    const st = this.state;
    this.ctl = null;
    if (won) {
      st.wins++;
      st.lastBp = winBp(FACILITIES.house, st.wins);
      for (const p of st.players) if (st.teams[p]) healAll(st.teams[p]!);
      st.opponent = this.nextOpponent();
      st.phase = 'hub';
    } else st.phase = 'done';
    this.publish();
  }

  subscribeLocal(cb: (evs: FeedEvent[]) => void) {
    this.localSub = cb;
    cb(this.log);
    return () => { this.localSub = null; };
  }
  stop() { if (this.ctl) this.ctl.abandoned = true; this.ctl = null; this.off(); }
}

let host: HouseHost | null = null;

export async function createHouseRoom(me: string, name: string) {
  const { room } = await api.createRoom('versus');
  enterHouseRoom(room, me, name);
}
export function enterHouseRoom(code: string, me: string, name: string) {
  host?.stop();
  host = null;
  const room = joinRoom(code, me);
  setCurrentRoom({ code: room.code, kind: 'house' });
  set({ code: room.code, state: null, members: [] });
  room.onStatus(c => {
    set({ connected: c });
    if (c && !host) room.send({ t: 'hs-hello', name });
  });
  room.onMembers((members, h) => {
    set({ members });
    // the room passed to someone who isn't one of the house's two players (a later visitor): give it to the player
    const st = local.state;
    const player = h === me && st && st.players.length > 1 && !st.players.includes(me) ? st.players.find(p => members.includes(p)) : undefined;
    if (player) { room.sendSys('pass', player); return; }
    if (h === me && !host) { host = new HouseHost(room, name, local.state ?? undefined); room.sendSys('handover'); }
    else if (h !== me && host) { host.stop(); host = null; }
    else if (host) {
      // In the lobby a friend who left frees the second seat for someone else.
      const hs = host.state;
      if (hs.phase === 'lobby' && hs.players.some(p => p !== me && !members.includes(p))) hs.players = hs.players.filter(p => p === me || members.includes(p));
      host.publish();
    }
  });
  room.on(m => {
    if (m.data.t === 'hs-state' && !host && (!room.host || m.from === room.host)) set({ state: m.data.state as HouseState });
  });
}
export function leaveHouseRoom() {
  host?.stop();
  host = null;
  setCurrentRoom(null);
  leaveRoom();
  set({ code: null, state: null, members: [], connected: false });
}
export function houseSend(d: Record<string, unknown> & { t: string }) {
  const room = getRoom();
  if (!room) return;
  if (host) host.handle(room.me, d);
  else room.send(d, room.host ?? undefined);
}
export const isHouseHost = () => !!host;
export const houseProblem = () => host?.problem() ?? null;

/** This player's view of the current battle (catch-up included). */
export function houseSubscribe(id: string, cb: (evs: FeedEvent[]) => void): () => void {
  if (host) return host.subscribeLocal(cb);
  const room = getRoom()!;
  return battleStream(room, 'hs-ev', id, n => room.send({ t: 'hs-replay', id, n }, room.host ?? undefined), cb);
}
export const houseChoose = (id: string, slot: number, action: Action) => houseSend({ t: 'hs-choose', id, slot, action });
