// 포켓몬 퍼즐리그 · 친구와 대전: a real-time 1v1 over a room. Each player runs their OWN board (nothing waits for the network):
// what it sends ('pz-atk', numbered so none counts twice) falls on the other's board, and a picture of it goes over ten times a
// second ('pz-view', drawn only). The host keeps the lobby state ('pz-state'): who plays, the seed (both start alike), the result.
// The one whose board is over says so ('pz-over'); a player gone for DROP_MS or who quits loses. No TP; wins count in meta.stats.
import { useSyncExternalStore } from 'react';
import { api } from '../../net/api';
import { joinRoom, leaveRoom, getRoom, type RoomClient } from '../../net/room';
import { setCurrentRoom } from '../social';
import { updateSlot } from '../save';
import { noteStat } from '../../game/stats';
import { cleanView, type Garbage, type PlView } from '../../game/games/pleague';

export interface LeagueState { players: string[]; names: Record<string, string>; mons: Record<string, string>; phase: 'lobby' | 'play' | 'end'; match: string; seed: number; wins: Record<string, number>; winner?: string; why?: 'over' | 'quit' | 'drop'; v: number }
interface Local { code: string | null; connected: boolean; members: string[]; state: LeagueState | null }
let local: Local = { code: null, connected: false, members: [], state: null };
const subs = new Set<() => void>();
const set = (p: Partial<Local>) => { local = { ...local, ...p }; subs.forEach(s => s()); };
export function useLeagueRoom<T>(sel: (s: Local) => T): T { return useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => sel(local)); }
export const DROP_MS = 8000;

/** What came from the other player: their board's picture, and the blocks not yet put on mine. */
let foeView: PlView | null = null, blocks: Garbage[] = [], lastAtk = 0;
export const leagueFoe = () => foeView;
export const takeBlocks = () => { const b = blocks; blocks = []; return b; };
let me = '', myName = '', myMon = 'pikachu', atkNo = 0;
const reset = () => { foeView = null; blocks = []; lastAtk = 0; atkNo = 0; };

/** The lobby and the result, kept by the host (pure: tests/pleagueOnline.test.ts). */
export function leagueStep(st: LeagueState, host: string, from: string, d: Record<string, unknown> & { t: string }, here: string[], rnd = Math.random): LeagueState | null {
  const s = structuredClone(st), end = (winner: string | undefined, why: LeagueState['why']) => { s.phase = 'end'; if (winner) { s.winner = winner; s.wins[winner] = (s.wins[winner] ?? 0) + 1; } s.why = why; };
  const other = (p: string) => s.players.find(x => x !== p);
  switch (d.t) {
    case 'pz-hello':
      if (typeof d.name === 'string') s.names[from] = d.name.slice(0, 20);
      if (typeof d.mon === 'string' && /^[a-z0-9]{1,30}$/.test(d.mon)) s.mons[from] = d.mon;
      if (!s.players.includes(from) && s.players.length < 2 && s.phase !== 'play') s.players.push(from);
      break;
    case 'pz-start':
      if (from !== host || s.phase === 'play' || s.players.length < 2 || !s.players.every(p => here.includes(p))) return null;
      s.phase = 'play'; s.match = Math.floor(rnd() * 2 ** 40).toString(36); s.seed = Math.floor(rnd() * 2 ** 31); delete s.winner; delete s.why;
      break;
    case 'pz-over': case 'pz-quit':
      if (s.phase !== 'play' || d.m !== s.match || !s.players.includes(from)) return null;
      end(other(from), d.t === 'pz-quit' ? 'quit' : 'over');
      break;
    case 'pz-drop': // the host noticed a player gone (d.who)
      if (from !== host || s.phase !== 'play' || typeof d.who !== 'string' || !s.players.includes(d.who)) return null;
      end(other(d.who), 'drop');
      s.players = s.players.filter(p => p !== d.who);
      break;
    case 'pz-bye':
      if (s.phase === 'play' && s.players.includes(from)) end(other(from), 'quit');
      s.players = s.players.filter(p => p !== from);
      if (s.phase === 'end' && from !== host && !s.winner) s.phase = 'lobby';
      break;
    default: return null;
  }
  s.v++;
  return s;
}

class LeagueHost {
  state: LeagueState;
  private gone = new Map<string, number>();
  private timer: ReturnType<typeof setInterval>;
  private off: () => void;
  constructor(private room: RoomClient, prior: LeagueState | null) {
    const p = prior?.players.includes(me) ? structuredClone(prior) : null;
    this.state = p ? { ...p, v: p.v + 1 } : { players: [me], names: { [me]: myName }, mons: { [me]: myMon }, phase: 'lobby', match: '', seed: 0, wins: {}, v: 0 };
    this.off = room.on(m => this.handle(m.from, m.data as Record<string, unknown> & { t: string }));
    this.timer = setInterval(() => this.watch(), 1000);
    this.publish();
  }
  handle(from: string, d: Record<string, unknown> & { t: string }) { const s = leagueStep(this.state, me, from, d, this.room.members); if (s) { this.state = s; this.publish(); } }
  publish() { this.room.send({ t: 'pz-state', state: this.state }); onState(structuredClone(this.state)); }
  private watch() {
    for (const p of this.state.players) {
      if (p === me || this.room.members.includes(p)) { this.gone.delete(p); continue; }
      const at = this.gone.get(p) ?? Date.now(); this.gone.set(p, at);
      if (Date.now() - at < DROP_MS) continue;
      this.gone.delete(p);
      if (this.state.phase === 'play') this.handle(me, { t: 'pz-drop', who: p }); else this.handle(p, { t: 'pz-bye' });
    }
  }
  stop() { clearInterval(this.timer); this.off(); }
}
let host: LeagueHost | null = null;
const counted = new Set<string>();
function onState(st: LeagueState) {
  const was = local.state;
  if (st.phase === 'play' && was?.match !== st.match) reset();
  set({ state: st });
  if (!st.match || !st.names[me]) return;
  const note = (k: string, won: boolean) => { if (counted.has(k)) return; counted.add(k); updateSlot(s => noteStat(s.meta, won ? 'pleague:online:win' : 'pleague:online')); };
  if (st.phase === 'play' && st.players.includes(me)) note(st.match, false);
  if (st.phase === 'end' && st.winner === me) note(st.match + ':w', true);
}
export async function createLeagueRoom(meId: string, name: string, mon: string) { const { room } = await api.createRoom('versus'); enterLeagueRoom(room, meId, name, mon); }
export function enterLeagueRoom(code: string, meId: string, name: string, mon: string) {
  host?.stop(); host = null; me = meId; myName = name; myMon = mon; reset();
  const room = joinRoom(code, meId), mine = () => getRoom() === room;
  setCurrentRoom({ code: room.code, kind: 'pleague' });
  set({ code: room.code, state: null, members: [], connected: false });
  room.onStatus(c => { if (!mine()) return; set({ connected: c }); if (c && !host) room.send({ t: 'pz-hello', name: myName, mon: myMon }, room.host ?? undefined); });
  room.onMembers((members, h) => {
    if (!mine()) return;
    set({ members });
    if (h === me && !host) host = new LeagueHost(room, local.state); else if (h !== me && host) { host.stop(); host = null; } else if (host) host.publish();
    if (h !== me && !local.state?.players.includes(me)) room.send({ t: 'pz-hello', name: myName, mon: myMon }, h ?? undefined);
  });
  room.on(m => {
    const d = m.data as Record<string, unknown> & { t: string };
    if (!mine()) return;
    if (d.t === 'pz-state' && !host && (!room.host || m.from === room.host)) { const st = d.state as LeagueState; if (st && Array.isArray(st.players) && typeof st.v === 'number' && typeof st.match === 'string') onState(st); return; }
    const st = local.state;
    if (!st || d.m !== st.match || m.from === me || !st.players.includes(m.from)) return;
    if (d.t === 'pz-view') { const v = cleanView(d.v); if (v) foeView = v; }
    else if (d.t === 'pz-atk' && typeof d.n === 'number' && d.n > lastAtk && Array.isArray(d.g)) { lastAtk = d.n; for (const g of (d.g as Garbage[]).slice(0, 8)) if (Number.isInteger(g?.w) && Number.isInteger(g?.h) && g.w > 0 && g.w <= 6 && g.h > 0 && g.h <= 12) blocks.push({ w: g.w, h: g.h }); }
  });
}
const foeId = () => local.state?.players.find(p => p !== me);
export const sendView = (v: PlView) => { const to = foeId(); if (to) getRoom()?.send({ t: 'pz-view', m: local.state!.match, v }, to); };
export const sendBlocks = (g: Garbage[]) => { const to = foeId(); if (to) getRoom()?.send({ t: 'pz-atk', m: local.state!.match, n: ++atkNo, g }, to); };
export function leagueSend(d: Record<string, unknown> & { t: string }) { const room = getRoom(); if (!room) return; if (host) host.handle(me, d); else room.send(d, room.host ?? undefined); }
export const isLeagueHost = () => !!host;
export function leaveLeagueRoom() {
  if (host) { host.handle(me, { t: 'pz-bye' }); host.stop(); host = null; } else getRoom()?.send({ t: 'pz-bye' }, getRoom()?.host ?? undefined);
  setCurrentRoom(null); leaveRoom(); reset();
  set({ code: null, state: null, members: [], connected: false });
}
