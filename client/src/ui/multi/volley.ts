// 피카츄 배구 · 친구와 대전: a real-time 1v1 over a room. The player who opens the room hosts it and is the LEFT Pikachu;
// the friend who joins is the RIGHT one. Host-authoritative: the host steps the match (game/games/volleyMatch.ts) 25 times
// a second with its own keys and the guest's latest input ('vb-in': x / y and a count of hit presses, sent on every change
// and every 200 ms), and sends the guest a snapshot of each step ('vb-snap'), which the guest only draws. The lobby state
// ('vb-state') says who plays, the score and the result. No TP is staked or paid; wins count in meta.stats
// ('volley:online:win', plays 'volley:online'). A player gone for 5 s mid-match (or who forfeits) loses it.
import { useSyncExternalStore } from 'react';
import { api } from '../../net/api';
import { joinRoom, leaveRoom, getRoom, type RoomClient } from '../../net/room';
import { setCurrentRoom } from '../social';
import { updateSlot } from '../save';
import { noteStat } from '../../game/stats';
import type { Input, Sounds } from '../../game/games/volley';
import { newVGame, tickVGame, frameMs, snapOf, applySnap, mergeSounds, readNetInput, type VGame, type NetInput } from '../../game/games/volleyMatch';

export interface VolleyState {
  players: string[];   // [host = left, guest = right]
  names: Record<string, string>;
  phase: 'lobby' | 'play' | 'end';
  score: [number, number];
  match: string;
  winner?: string;
  why?: 'score' | 'quit' | 'drop';
  v: number;
}
interface Local { code: string | null; connected: boolean; members: string[]; state: VolleyState | null; /** set when the match being drawn changes */ game: VGame | null }
let local: Local = { code: null, connected: false, members: [], state: null, game: null };
const subs = new Set<() => void>();
const set = (p: Partial<Local>) => { local = { ...local, ...p }; subs.forEach(s => s()); };
export function useVolleyRoom<T>(sel: (s: Local) => T): T {
  return useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => sel(local));
}
/** The match on screen (the host's own, or the guest's copy fed by snapshots). */
export const volleyGame = () => local.game;

export const DROP_MS = 5000;
let soundOut: ((s: Sounds) => void) | null = null;
/** Where the match's sounds go (the screen plays them). */
export const onVolleySounds = (f: ((s: Sounds) => void) | null) => void (soundOut = f);
let keysIn: () => Input = () => ({ x: 0, y: 0, hit: false });
/** The screen's keys, read by the host's loop every step. */
export const setVolleyKeys = (f: () => Input) => void (keysIn = f);

class VolleyHost {
  state: VolleyState;
  private game: VGame | null = null;
  private loop: ReturnType<typeof setInterval> | null = null;
  private guestIn: NetInput = { x: 0, y: 0, h: 0 };
  private usedHits = 0;
  private goneAt = 0;
  private off: () => void;
  constructor(private room: RoomClient, private me: string, name: string, prior: VolleyState | null) {
    this.state = prior && prior.players[0] === me
      ? { ...structuredClone(prior), phase: prior.phase === 'play' ? 'lobby' : prior.phase }
      : { players: [me], names: { [me]: name }, phase: 'lobby', score: [0, 0], match: '', v: 0 };
    this.off = room.on(m => this.handle(m.from, m.data as Record<string, unknown> & { t: string }));
    this.publish();
  }
  publish() {
    this.state.v++;
    this.room.send({ t: 'vb-state', state: this.state });
    onState(structuredClone(this.state));
  }
  handle(from: string, d: Record<string, unknown> & { t: string }) {
    const st = this.state;
    switch (d.t) {
      case 'vb-hello':
        if (typeof d.name === 'string') st.names[from] = d.name.slice(0, 20);
        if (!st.players.includes(from) && st.players.length < 2 && st.phase !== 'play') st.players.push(from);
        break;
      case 'vb-in':
        if (from !== st.players[1] || d.m !== st.match || !readNetInput(d, 0)) return;
        this.guestIn = { x: d.x as number, y: d.y as number, h: d.h as number };
        return;
      case 'vb-start':
        if (from !== this.me || st.phase === 'play' || st.players.length < 2 || !this.room.members.includes(st.players[1]!)) return;
        this.start();
        return;
      case 'vb-quit':
        if (st.phase !== 'play' || d.m !== st.match || !st.players.includes(from)) return;
        this.end(st.players.find(p => p !== from)!, 'quit');
        return;
      case 'vb-bye':
        if (st.phase === 'play' && st.players.includes(from)) { this.end(st.players.find(p => p !== from)!, 'quit'); }
        if (from !== this.me) { st.players = st.players.filter(p => p !== from); if (st.phase === 'end') st.phase = 'lobby'; }
        break;
      default:
        return;
    }
    this.publish();
  }
  private start() {
    const st = this.state;
    st.match = Math.random().toString(36).slice(2, 10);
    st.phase = 'play'; st.score = [0, 0]; delete st.winner; delete st.why;
    this.guestIn = { x: 0, y: 0, h: 0 }; this.usedHits = 0; this.goneAt = 0;
    const game = newVGame(false, Math.random, false);
    this.game = game;
    set({ game });
    this.publish();
    let last = performance.now(), acc = 0;
    this.loop = setInterval(() => {
      const now = performance.now();
      acc += Math.min(500, now - last); last = now;
      let snd: Sounds = {}, stepped = false;
      while (this.game === game && acc >= frameMs(game)) {
        acc -= frameMs(game);
        const g = readNetInput(this.guestIn, this.usedHits)!;
        this.usedHits = g.hits;
        const r = tickVGame(game, [keysIn(), g.input]);
        snd = mergeSounds(snd, r.snd);
        stepped = true;
        if (r.scored) { st.score = [game.score[0], game.score[1]]; this.publish(); }
        if (r.over) { this.end(game.score[0] > game.score[1] ? st.players[0]! : st.players[1]!, 'score'); break; }
      }
      if (!stepped) return;
      this.room.send({ t: 'vb-snap', m: st.match, s: snapOf(game, snd) }, st.players[1]);
      soundOut?.(snd);
      // the friend dropped: after a few seconds the match is theirs to lose
      const there = this.room.members.includes(st.players[1]!);
      if (there) this.goneAt = 0; else if (!this.goneAt) this.goneAt = Date.now();
      else if (st.phase === 'play' && Date.now() - this.goneAt > DROP_MS) this.end(this.me, 'drop');
    }, 20);
  }
  private end(winner: string, why: VolleyState['why']) {
    if (this.loop) clearInterval(this.loop);
    this.loop = null;
    this.game = null;
    const st = this.state;
    if (st.phase !== 'play') return;
    st.phase = 'end'; st.winner = winner; st.why = why;
    if (why === 'drop') st.players = st.players.filter(p => p === this.me || this.room.members.includes(p));
    this.publish();
  }
  stop() { if (this.loop) clearInterval(this.loop); this.loop = null; this.off(); }
}

// ---- this player's side ----
let host: VolleyHost | null = null;
let me = '';
let myName = '';
const counted = new Set<string>();
/** Note a match once on this save: a play, and a win when it is mine. */
function noteMatch(match: string, won: boolean) {
  const k = match + (won ? ':w' : '');
  if (!match || counted.has(k)) return;
  counted.add(k);
  updateSlot(s => noteStat(s.meta, won ? 'volley:online:win' : 'volley:online'));
}
function onState(st: VolleyState) {
  set(st.phase === 'lobby' ? { state: st, game: null } : { state: st });
  if (st.phase === 'play' && st.players.includes(me)) noteMatch(st.match, false);
  if (st.phase === 'end' && st.winner === me) noteMatch(st.match, true);
}

let guestLoop: ReturnType<typeof setInterval> | null = null;
let sent = '', sentAt = 0;
function guestTick() {
  const room = getRoom(), st = local.state;
  if (!room || host || !st || st.phase !== 'play' || st.players[1] !== me) return;
  const k = keysIn();
  hits += k.hit ? 1 : 0;
  const msg = `${k.x},${k.y},${hits}`;
  if (msg !== sent || Date.now() - sentAt > 200) { room.send({ t: 'vb-in', m: st.match, x: k.x, y: k.y, h: hits }, room.host ?? undefined); sent = msg; sentAt = Date.now(); }
  // the host dropped: after a few seconds the match is mine
  if (room.host && !room.members.includes(room.host)) {
    hostGone ||= Date.now();
    if (Date.now() - hostGone > DROP_MS) { const end: VolleyState = { ...st, phase: 'end', winner: me, why: 'drop', players: [me], v: st.v + 1 }; onState(end); }
  } else hostGone = 0;
}
let hits = 0, hostGone = 0;

/** Open a new room (this player hosts and plays on the left). */
export async function createVolleyRoom(meId: string, name: string) {
  const { room } = await api.createRoom('versus');
  enterVolleyRoom(room, meId, name);
}
export function enterVolleyRoom(code: string, meId: string, name: string) {
  host?.stop();
  host = null;
  me = meId; myName = name;
  const room = joinRoom(code, meId);
  setCurrentRoom({ code: room.code, kind: 'volley' });
  set({ code: room.code, state: null, members: [], game: null });
  if (guestLoop) clearInterval(guestLoop);
  guestLoop = setInterval(guestTick, 40);
  // a room left earlier may still report its socket closing: only this room's events count
  const mine = () => getRoom() === room;
  room.onStatus(c => {
    if (!mine()) return;
    set({ connected: c });
    if (c && !host) room.send({ t: 'vb-hello', name: myName }, room.host ?? undefined);
  });
  room.onMembers((members, h) => {
    if (!mine()) return;
    set({ members });
    if (h === me && !host) host = new VolleyHost(room, me, myName, local.state);
    else if (h !== me && host) { host.stop(); host = null; }
    else if (host) {
      const hs = host.state;
      if (hs.phase !== 'play' && hs.players.some(p => p !== me && !members.includes(p))) hs.players = hs.players.filter(p => p === me || members.includes(p));
      host.publish();
    }
  });
  room.on(m => {
    const d = m.data;
    if (!mine() || host || (room.host && m.from !== room.host)) return;
    if (d.t === 'vb-state') {
      const st = d.state as VolleyState;
      if (!st || !Array.isArray(st.players) || typeof st.v !== 'number') return;
      if (st.phase === 'play' && (local.state?.match !== st.match || !local.game)) { hits = 0; sent = ''; set({ game: newVGame(false, Math.random, false) }); }
      if (local.state?.phase === 'end' && local.state.why === 'drop' && st.match === local.state.match) return; // I already called it
      onState(st);
    } else if (d.t === 'vb-snap' && local.game && d.m === local.state?.match) {
      const snd = applySnap(local.game, d.s);
      if (snd) soundOut?.(snd);
    }
  });
}
export function leaveVolleyRoom() {
  const room = getRoom();
  if (host) { host.handle(me, { t: 'vb-bye' }); host.stop(); host = null; }
  else room?.send({ t: 'vb-bye' }, room.host ?? undefined);
  if (guestLoop) clearInterval(guestLoop);
  guestLoop = null;
  setCurrentRoom(null);
  leaveRoom();
  set({ code: null, state: null, members: [], connected: false, game: null });
}
export function volleySend(d: Record<string, unknown> & { t: string }) {
  const room = getRoom();
  if (!room) return;
  if (host) host.handle(room.me, d);
  else room.send(d, room.host ?? undefined);
}
export const isVolleyHost = () => !!host;
