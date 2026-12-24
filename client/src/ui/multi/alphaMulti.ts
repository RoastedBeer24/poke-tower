// 우두머리 with a friend (owner's call: two box Pokemon each, a doubles battle against a stronger 우두머리; the single
// battle stays). The player who asks hosts the room and runs the battle (game/alphaBattle.ts alphaMultiConfig); each player
// picks for their own Pokemon, like the 배틀하우스 rooms (ui/multi/house.ts). A win marks the 우두머리 beaten on BOTH saves
// (beatAlpha) and each player then gets their own catch throw back in town (AlphaBattle.tsx setAlphaWon / takeAlphaCatch).
import { useSyncExternalStore } from 'react';
import type { Mon } from '../../game/types';
import { cleanTeam } from '../../game/validMon';
import { BattleController, type Action, type FeedEvent } from '../../game/battle/controller';
import { alphaMultiConfig } from '../../game/alphaBattle';
import { joinRoom, leaveRoom, getRoom, type RoomClient } from '../../net/room';
import { setCurrentRoom } from '../social';
import { turnTimer } from './turnTimer';
import type { CatchTarget } from '../screens/useTownLife';

export interface AlphaMultiState {
  players: string[];   // [host, guest]
  names: Record<string, string>;
  teams: Record<string, Mon[] | null>;   // 2 each, as sent (the battle makes Lv.50 copies)
  foe: CatchTarget;
  phase: 'lobby' | 'battle' | 'won' | 'lost';
  battleId?: string;
  version: number;
}

interface Local { code: string | null; connected: boolean; members: string[]; state: AlphaMultiState | null }
let local: Local = { code: null, connected: false, members: [], state: null };
const subs = new Set<() => void>();
const set = (p: Partial<Local>) => { local = { ...local, ...p }; subs.forEach(s => s()); };
export function useAlphaRoom<T>(sel: (s: Local) => T): T {
  return useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => sel(local));
}

const okTarget = (t: unknown): t is CatchTarget => {
  const c = t as CatchTarget | null;
  return !!c && typeof c.id === 'string' && typeof c.sp === 'string' && typeof c.place === 'string' && typeof c.w === 'number' && /^[a-z0-9-]+$/.test(c.sp);
};

class AlphaHost {
  state: AlphaMultiState;
  private ctl: BattleController | null = null;
  private log: FeedEvent[] = [];
  private localSub: ((evs: FeedEvent[]) => void) | null = null;
  private off: () => void;
  constructor(private room: RoomClient, name: string, foe: CatchTarget, init?: AlphaMultiState) {
    this.state = init && init.players.length > 1 ? { ...structuredClone(init), phase: init.phase === 'battle' ? 'lobby' : init.phase } : { players: [room.me], names: { [room.me]: name }, teams: {}, foe, phase: 'lobby', version: 0 };
    this.off = room.on(m => this.handle(m.from, m.data as Record<string, unknown> & { t: string }));
    this.publish();
  }
  publish() {
    this.state.version++;
    this.room.send({ t: 'am-state', state: this.state });
    set({ state: structuredClone(this.state) });
  }
  private side(): Mon[] {
    const [a, b] = this.state.players;
    return [...(this.state.teams[a] ?? []).map(m => ({ ...structuredClone(m), owner: a })), ...(this.state.teams[b] ?? []).map(m => ({ ...structuredClone(m), owner: b }))];
  }
  ready() {
    const [a, b] = this.state.players;
    return this.state.players.length === 2 && this.state.teams[a]?.length === 2 && this.state.teams[b]?.length === 2;
  }
  handle(from: string, d: Record<string, unknown> & { t: string }) {
    const st = this.state;
    switch (d.t) {
      case 'am-hello':
        if (!st.players.includes(from) && st.players.length < 2 && st.phase === 'lobby') st.players.push(from);
        if (typeof d.name === 'string') st.names[from] = d.name.slice(0, 20);
        break;
      case 'am-team': {
        if ((st.phase !== 'lobby' && st.phase !== 'lost') || !st.players.includes(from)) return;
        if (d.team) { const t = cleanTeam(d.team, 2); if (!t || t.length !== 2) return; st.teams[from] = t; } else st.teams[from] = null;
        if (st.phase === 'lost') st.phase = 'lobby';
        break;
      }
      case 'am-start':
        if (from !== this.room.me || st.phase !== 'lobby' || !this.ready()) return;
        this.startBattle();
        return;
      case 'am-choose': {
        const ctl = this.ctl;
        if (!ctl || d.id !== st.battleId || !ctl.requestFor('p1')) return;
        const slot = d.slot as number;
        if (this.owners([slot])[slot] !== from) return;
        ctl.choose('p1', slot, d.action as Action);
        return;
      }
      case 'am-replay':
        if (d.id === st.battleId) this.room.send({ t: 'am-ev', id: st.battleId, evs: this.log, replay: true }, from);
        return;
      default:
        return;
    }
    this.publish();
  }
  /** Who picks for each active slot: the owner of the Pokemon in it, or the partner when the owner has nobody left. */
  owners(slots: number[]): Record<number, string> {
    const ctl = this.ctl!;
    const side = ctl.s.side('p1');
    const [a, b] = this.state.players;
    const ownerOf = (x: { fainted: boolean }) => ctl.cfg.p1[ctl.s.monIndex(x as never)]?.owner;
    const hasBench = (p: string) => side.pokemon.some(x => !x.fainted && !x.isActive && ownerOf(x) === p);
    const hasAny = (p: string) => side.pokemon.some(x => !x.fainted && ownerOf(x) === p);
    const forced = !!(ctl.s.request('p1') as { forceSwitch?: boolean[] } | null)?.forceSwitch;
    const out: Record<number, string> = {};
    for (const slot of slots) {
      const active = side.active[slot];
      const owner = (active ? ownerOf(active) : undefined) ?? (slot === 0 ? a : b);
      const partner = owner === a ? b : a;
      out[slot] = forced ? (hasBench(owner) ? owner : partner) : hasAny(owner) || !hasAny(partner) ? owner : partner;
    }
    return out;
  }
  private startBattle() {
    const st = this.state;
    const [a, b] = st.players;
    const id = Math.random().toString(36).slice(2, 10);
    st.battleId = id;
    st.phase = 'battle';
    this.log = [];
    const cfg = alphaMultiConfig(st.teams[a]!.map(m => ({ ...structuredClone(m), owner: a })), st.teams[b]!.map(m => ({ ...structuredClone(m), owner: b })), st.foe);
    const ctl = new BattleController(cfg);
    this.ctl = ctl;
    ctl.on((side, evs) => {
      if (side !== 'p1' || ctl !== this.ctl) return;
      const out = evs.map(e => (e.t === 'request' && e.req ? { ...e, req: { ...e.req, owners: this.owners(e.req.slots) } } : e));
      this.log.push(...out);
      this.room.send({ t: 'am-ev', id, evs: out });
      this.localSub?.(out);
      for (const e of out) if (e.t === 'end') { this.ctl = null; st.phase = e.outcome.winner === 'p1' ? 'won' : 'lost'; this.publish(); }
    });
    this.publish();
    setTimeout(() => ctl.start(), 1500);
    turnTimer(ctl);
  }
  sideTeam() { return this.side(); }
  subscribeLocal(cb: (evs: FeedEvent[]) => void) { this.localSub = cb; cb(this.log); return () => { this.localSub = null; }; }
  stop() { if (this.ctl) this.ctl.abandoned = true; this.ctl = null; this.off(); }
}

let host: AlphaHost | null = null;
let hostFoe: CatchTarget | null = null;

/** Open (host: with the 우두머리) or join (guest) an alpha room. */
export function enterAlphaRoom(code: string, me: string, name: string, foe?: CatchTarget) {
  host?.stop();
  host = null;
  hostFoe = foe ?? null;
  const room = joinRoom(code, me);
  setCurrentRoom({ code: room.code, kind: 'alpha' });
  set({ code: room.code, state: null, members: [] });
  room.onStatus(c => {
    set({ connected: c });
    if (c && !host) room.send({ t: 'am-hello', name });
  });
  room.onMembers((members, h) => {
    set({ members });
    const st = local.state;
    const foeNow = hostFoe ?? st?.foe;
    if (h === me && !host && foeNow) { host = new AlphaHost(room, name, foeNow, st ?? undefined); room.sendSys('handover'); }
    else if (h !== me && host) { host.stop(); host = null; }
    else if (host) {
      const hs = host.state;
      if (hs.phase === 'lobby' && hs.players.some(p => p !== me && !members.includes(p))) hs.players = hs.players.filter(p => p === me || members.includes(p));
      host.publish();
    }
  });
  room.on(m => {
    if (m.data.t === 'am-state' && !host && (!room.host || m.from === room.host) && okTarget((m.data.state as AlphaMultiState)?.foe)) set({ state: m.data.state as AlphaMultiState });
  });
}
export function leaveAlphaRoom() {
  host?.stop();
  host = null;
  hostFoe = null;
  setCurrentRoom(null);
  leaveRoom();
  set({ code: null, state: null, members: [], connected: false });
}
export function alphaSend(d: Record<string, unknown> & { t: string }) {
  const room = getRoom();
  if (!room) return;
  if (host) host.handle(room.me, d);
  else room.send(d, room.host ?? undefined);
}
export const isAlphaHost = () => !!host;
export function alphaSubscribe(id: string, cb: (evs: FeedEvent[]) => void): () => void {
  if (host) return host.subscribeLocal(cb);
  const room = getRoom()!;
  let got = false;
  const off = room.on(m => {
    if (m.data.id !== id || m.data.t !== 'am-ev') return;
    if (m.data.replay) { if (!got) { got = true; cb(m.data.evs as FeedEvent[]); } return; }
    if (got) cb(m.data.evs as FeedEvent[]);
  });
  room.send({ t: 'am-replay', id }, room.host ?? undefined);
  return off;
}
export const alphaChoose = (id: string, slot: number, action: Action) => alphaSend({ t: 'am-choose', id, slot, action });
export { okTarget as isCatchTarget };
