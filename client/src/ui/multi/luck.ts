// 완전 운빨 대전 with friends: everyone in the room enters the same 32-entrant bracket, NPCs fill
// the rest. The room host keeps the bracket and runs player-vs-player battles; battles against
// NPCs run on each player's own device and only the result is reported.
import { cleanTeam } from '../../game/validMon';
import { turnTimer } from './turnTimer';
import { useSyncExternalStore } from 'react';
import type { Mon } from '../../game/types';
import { BattleController, type Action, type FeedEvent } from '../../game/battle/controller';
import { Rng } from '../../game/rng';
import { joinRoom, leaveRoom, getRoom, type RoomClient } from '../../net/room';
import { api } from '../../net/api';
import { setCurrentRoom, myAvatar } from '../social';
import { LUCK_ROUNDS, LUCK_SIZE, namedTrainer, augSides, luckRules, luckSize, cleanRules, type LuckRules } from '../../game/facility/luck';
import { PWT_ROUNDS, PWT_SIZE } from '../../game/facility/pwt';
import { healAll, type FacilityLevel } from '../../game/facility/rules';
import { luckTeam } from '../../game/facility/sets';

export interface LuckEntrant { user?: string; name: string; title: string; sprite: string }
export interface LuckMatch { id: string; a: number; b: number; winner?: number; pvp?: boolean; started?: boolean }
export type TourKind = 'luck' | 'pwt';
export const tourRounds = (k: TourKind) => (k === 'pwt' ? PWT_ROUNDS : LUCK_ROUNDS);
export interface LuckRoomState {
  kind: TourKind; // 완전 운빨 대전 (32, rentals) or 포켓몬 월드 토너먼트 (8, own Pokemon)
  players: string[];
  names: Record<string, string>;
  avatars?: Record<string, string>;
  phase: 'lobby' | 'draft' | 'play' | 'done';
  level: FacilityLevel;
  seed: number;
  bracket: LuckEntrant[];
  round: number;
  alive: number[]; // entrant indices still in, in bracket order
  history: number[][]; // alive list at the start of each round
  matches: LuckMatch[]; // this round
  champion?: number;
  version: number;
  rules?: Partial<LuckRules>; // 완전 운빨 대전 room rules (doubles, augment tier, golden rate, coins...)
  gone?: string[]; // players who left after their match was decided: they lose their next match (unless they come back first)
  // 드래프트 (완전 운빨 대전, a room setting): a shared pool, picked one at a time in a fresh random order each lap.
  draft?: boolean;
  pool?: Mon[];
  picks?: Record<string, number[]>; // user -> pool indices
  order?: string[]; // this lap's order
  turn?: number; // index into order
  lap?: number;
  deadline?: number; // ms timestamp: past it, a random pick is made for the player whose turn it is
}
export const DRAFT_MS = 60_000;
/** Draft: everyone picks a team's worth (3, or 4 in doubles) from twice that many per player. */
export const draftPicks = (st: Pick<LuckRoomState, 'rules'>) => luckSize(st.rules);
const MAX_PLAYERS = 8;
const SAVE_KEY = 'luck-host:';

// ---------------- local store ----------------
interface Local { code: string | null; connected: boolean; members: string[]; state: LuckRoomState | null }
let local: Local = { code: null, connected: false, members: [], state: null };
const subs = new Set<() => void>();
const set = (p: Partial<Local>) => { local = { ...local, ...p }; subs.forEach(s => s()); };
export function useLuck<T>(sel: (s: Local) => T): T {
  return useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => sel(local));
}

/** Messages addressed to this player (match start / results), kept until the screen reads them. */
export interface LuckNotice { t: 'lk-match' | 'lk-end'; id: string; side?: 'p1' | 'p2'; mine?: Mon[]; theirs?: Mon[]; augs?: string[]; foeAugs?: string[]; opp?: number; won?: boolean }
let inbox: LuckNotice[] = [];
const inboxSubs = new Set<() => void>();
function deliver(n: LuckNotice) { inbox = [...inbox, n]; inboxSubs.forEach(s => s()); }
export function useLuckInbox(): LuckNotice[] {
  return useSyncExternalStore(cb => { inboxSubs.add(cb); return () => inboxSubs.delete(cb); }, () => inbox);
}
export function takeNotice(id: string, t: LuckNotice['t']) { inbox = inbox.filter(n => !(n.id === id && n.t === t)); inboxSubs.forEach(s => s()); }

// ---------------- host ----------------
type Ready = { team: Mon[]; augs: string[] };
export class LuckHost {
  state: LuckRoomState;
  private ready = new Map<string, Ready>(); // this round's PvP teams
  private ctls = new Map<string, BattleController>();
  private logs: Record<string, Record<'p1' | 'p2', FeedEvent[]>> = {};
  private localSub = new Map<string, (evs: FeedEvent[]) => void>();
  /** Spectators: player 1's view of each live match (no requests), with both teams. */
  private spec: Record<string, { teams: [Mon[], Mon[]]; names: [string, string]; evs: FeedEvent[] }> = {};
  private specLocal = new Map<string, (evs: FeedEvent[]) => void>();
  watchLocal(id: string, cb: (evs: FeedEvent[]) => void) {
    cb(this.spec[id]?.evs ?? []);
    this.specLocal.set(id, cb);
    return () => this.specLocal.delete(id);
  }
  specInfo(id: string) { return this.spec[id]; }
  private missing: Record<string, number> = {};
  private timer: ReturnType<typeof setInterval>;
  private pickTimer: ReturnType<typeof setTimeout> | undefined;

  private off: () => void;
  constructor(private room: RoomClient, name: string, kind: TourKind = 'luck', init?: LuckRoomState) {
    this.state = { kind, players: [room.me], names: { [room.me]: name }, avatars: { [room.me]: myAvatar() }, phase: 'lobby', level: 50, seed: Math.floor(Math.random() * 2 ** 30), bracket: [], round: 0, alive: [], history: [], matches: [], version: 0 };
    // The host reloaded the page: pick the bracket up again. Live battles that were cut off start over.
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY + room.code) ?? 'null') as LuckRoomState | null;
      if (saved?.bracket) {
        this.state = saved;
        for (const m of saved.matches) if (m.pvp && m.winner === undefined) m.started = false;
      }
    } catch { /* no storage */ }
    if (init && this.state.players.length === 1 && (init.phase !== 'lobby' || init.players.length > 1)) {
      // Taking over from a host who left: carry on from the last shared state.
      this.state = structuredClone(init);
      for (const m of this.state.matches) if (m.pvp && m.winner === undefined) m.started = false;
    }
    this.off = room.on(m => this.handle(m.from, m.data as Record<string, unknown> & { t: string }));
    // Players who stay disconnected for a minute during the tournament lose their match.
    this.timer = setInterval(() => this.checkMissing(), 10_000);
    if (this.state.phase === 'draft') this.armPick();
    this.publish();
  }
  stop() { clearInterval(this.timer); clearTimeout(this.pickTimer); this.off(); for (const c of this.ctls.values()) c.abandoned = true; this.ctls.clear(); }

  publish() {
    this.state.version++;
    try { localStorage.setItem(SAVE_KEY + this.room.code, JSON.stringify(this.state)); } catch { /* no storage */ }
    this.room.send({ t: 'lk-state', state: this.state });
    set({ state: structuredClone(this.state) });
  }
  private sendTo(user: string, msg: Record<string, unknown> & { t: string }) {
    if (user === this.room.me) deliver(msg as unknown as LuckNotice);
    else this.room.send(msg, user);
  }
  members(list: string[]) {
    const now = Date.now();
    for (const p of this.state.players) {
      if (list.includes(p)) delete this.missing[p];
      else this.missing[p] ??= now;
    }
    if (this.state.phase === 'draft') this.armPick();
    if (this.state.phase === 'lobby') {
      const before = this.state.players.length;
      this.state.players = this.state.players.filter(p => p === this.room.me || list.includes(p));
      if (before !== this.state.players.length) this.publish();
    }
  }
  private checkMissing() {
    if (this.state.phase !== 'play') return;
    for (const [user, since] of Object.entries(this.missing)) if (Date.now() - since > 60_000) this.forfeit(user);
  }

  private entrantOf(user: string) { return this.state.bracket.findIndex(e => e.user === user); }

  handle(from: string, d: Record<string, unknown> & { t: string }) {
    const st = this.state;
    switch (d.t) {
      case 'lk-hello':
        if (!st.players.includes(from) && st.phase === 'lobby' && st.players.length < MAX_PLAYERS) st.players.push(from);
        if (st.gone?.includes(from)) st.gone = st.gone.filter(u => u !== from); // back before the next round: plays on
        if (typeof d.name === 'string') st.names[from] = d.name;
        if (typeof d.avatar === 'string') (st.avatars ??= {})[from] = d.avatar;
        this.publish();
        return;
      case 'lk-level':
        if (from === this.room.me && st.phase === 'lobby' && (d.level === 50 || d.level === 100)) { st.level = d.level; this.publish(); }
        return;
      case 'lk-start':
        if (from === this.room.me && st.phase === 'lobby') this.start();
        return;
      case 'lk-draft':
        if (from === this.room.me && st.phase === 'lobby' && st.kind === 'luck') { st.draft = !!d.on; this.publish(); }
        return;
      case 'lk-rules':
        if (from === this.room.me && st.phase === 'lobby' && st.kind === 'luck') { st.rules = { ...st.rules, ...cleanRules(d.rules) }; this.publish(); }
        return;
      case 'lk-pick':
        if (st.phase === 'draft' && st.order?.[st.turn ?? 0] === from) this.pick(from, Number(d.i));
        return;
      case 'lk-ready': {
        // A player's team and augments for this round's PvP match.
        if (st.phase !== 'play') return;
        const team = cleanTeam(d.team, 8);
        if (!team) return;
        this.ready.set(from, { team, augs: Array.isArray(d.augs) ? (d.augs as unknown[]).filter((a): a is string => typeof a === 'string').slice(0, 30) : [] });
        this.tryStartPvp();
        return;
      }
      case 'lk-result': {
        // Player vs NPC, fought on the player's device.
        const me = this.entrantOf(from);
        const m = st.matches.find(x => x.id === d.id && !x.pvp && (x.a === me || x.b === me));
        if (!m || m.winner !== undefined) return;
        m.winner = d.won ? me : m.a === me ? m.b : m.a;
        this.afterMatch();
        return;
      }
      case 'lk-forfeit':
        this.forfeit(from);
        return;
      case 'lk-choose': {
        const ctl = this.ctls.get(d.id as string);
        const m = st.matches.find(x => x.id === d.id);
        if (!ctl || !m) return;
        const me = this.entrantOf(from);
        const side = m.a === me ? 'p1' : m.b === me ? 'p2' : null;
        if (side) ctl.choose(side, d.slot as number, d.action as Action);
        return;
      }
      case 'lk-watch': {
        const sp = this.spec[d.id as string];
        if (sp) this.room.send({ t: 'lk-spec-replay', id: d.id, ...sp }, from);
        return;
      }
      case 'lk-replay': {
        const m = st.matches.find(x => x.id === d.id);
        const log = this.logs[d.id as string];
        const side = m && m.a === this.entrantOf(from) ? 'p1' : 'p2';
        this.room.send({ t: 'lk-ev', id: d.id, evs: log?.[side] ?? [], replay: true }, from);
        return;
      }
    }
  }

  private start() {
    const st = this.state;
    if (st.draft && st.kind === 'luck') {
      // Two teams' worth per player, golden draws included; then everyone picks a team, one at a time.
      st.pool = luckTeam(new Rng(st.seed + 5), st.players.length * draftPicks(st) * 2, st.level, luckRules(st.rules).golden, [], luckRules(st.rules).doubles);
      st.picks = Object.fromEntries(st.players.map(p => [p, []]));
      st.lap = 0;
      st.phase = 'draft';
      this.newLap();
      return;
    }
    this.beginBracket();
  }
  private newLap() {
    const st = this.state;
    st.order = new Rng(st.seed + (st.lap ?? 0) * 17 + 3).shuffle([...st.players]);
    st.turn = 0;
    st.deadline = Date.now() + DRAFT_MS;
    this.armPick();
    this.publish();
  }
  /** The clock for the player whose turn it is (someone who left gets a quick random pick). */
  private armPick() {
    const st = this.state;
    clearTimeout(this.pickTimer);
    const user = st.order?.[st.turn ?? 0];
    if (!user) return;
    const left = this.missing[user] !== undefined;
    const wait = left ? 3000 : Math.max(0, (st.deadline ?? 0) - Date.now());
    this.pickTimer = setTimeout(() => {
      const free = (st.pool ?? []).map((_, i) => i).filter(i => !Object.values(st.picks ?? {}).some(p => p.includes(i)));
      if (st.phase === 'draft' && st.order?.[st.turn ?? 0] === user && free.length) this.pick(user, free[Math.floor(Math.random() * free.length)]!);
    }, wait);
  }
  private pick(user: string, i: number) {
    const st = this.state;
    const taken = Object.values(st.picks ?? {}).some(p => p.includes(i));
    if (!st.pool?.[i] || taken) return;
    (st.picks![user] ??= []).push(i);
    st.turn = (st.turn ?? 0) + 1;
    if (st.turn < (st.order?.length ?? 0)) {
      st.deadline = Date.now() + DRAFT_MS;
      this.armPick();
      this.publish();
      return;
    }
    st.lap = (st.lap ?? 0) + 1;
    if (st.lap < draftPicks(st)) { this.newLap(); return; }
    clearTimeout(this.pickTimer);
    this.beginBracket();
  }

  private beginBracket() {
    const st = this.state;
    const rng = new Rng(st.seed);
    const entrants: LuckEntrant[] = st.players.map(u => ({ user: u, name: st.names[u] ?? u, title: '플레이어', sprite: 'red' }));
    for (let i = 0; entrants.length < (st.kind === 'pwt' ? PWT_SIZE : LUCK_SIZE); i++) entrants.push(namedTrainer(st.seed, i));
    st.bracket = rng.shuffle(entrants);
    st.alive = st.bracket.map((_, i) => i);
    st.round = 0;
    st.phase = 'play';
    this.newRound();
  }

  private newRound() {
    const st = this.state;
    st.history.push([...st.alive]);
    st.matches = [];
    this.ready.clear();
    const rng = new Rng(st.seed + st.round * 991);
    for (let i = 0; i + 1 < st.alive.length; i += 2) {
      const a = st.alive[i], b = st.alive[i + 1];
      const ua = st.bracket[a].user, ub = st.bracket[b].user;
      const m: LuckMatch = { id: `${st.round}-${i / 2}-${rng.int(0, 1e6)}`, a, b, pvp: !!(ua && ub) };
      // NPC against NPC: settled by the luck of the draw. A player who left loses to whoever they meet.
      const goneA = !!ua && !!st.gone?.includes(ua), goneB = !!ub && !!st.gone?.includes(ub);
      if (!ua && !ub) m.winner = rng.chance(0.5) ? a : b;
      else if (goneA || goneB) {
        m.winner = goneA && goneB ? (rng.chance(0.5) ? a : b) : goneA ? b : a;
        const other = st.bracket[m.winner].user;
        if (m.pvp && other && !st.gone?.includes(other)) setTimeout(() => this.sendTo(other, { t: 'lk-end', id: m.id, won: true, theirs: [] }), 0);
      }
      st.matches.push(m);
    }
    this.publish();
    this.afterMatch();
  }

  private tryStartPvp() {
    const st = this.state;
    for (const m of st.matches) {
      if (!m.pvp || m.started || m.winner !== undefined) continue;
      const ua = st.bracket[m.a].user!, ub = st.bracket[m.b].user!;
      const ra = this.ready.get(ua), rb = this.ready.get(ub);
      if (!ra || !rb) continue;
      m.started = true;
      const ta = structuredClone(ra.team), tb = structuredClone(rb.team);
      healAll(ta); healAll(tb);
      const ctl = new BattleController({
        p1: ta, p2: tb, kind: 'pvp', luck: st.kind === 'luck', doubles: st.kind === 'luck' && !!st.rules?.doubles, gimmicks: { mega: true, z: true, dmax: true, tera: true }, ai: {}, canForfeit: true,
        augments: augSides(ta, ra.augs, tb, rb.augs),
        trainers: { p1: { name: st.names[ua] ?? ua, title: tourRounds(st.kind)[st.round], sprite: 'red', augments: ra.augs }, p2: { name: st.names[ub] ?? ub, title: tourRounds(st.kind)[st.round], sprite: 'red', augments: rb.augs } },
      });
      this.ctls.set(m.id, ctl);
      this.logs[m.id] = { p1: [], p2: [] };
      this.spec[m.id] = { teams: [ta, tb], names: [st.names[ua] ?? ua, st.names[ub] ?? ub], evs: [] };
      ctl.on((side, evs) => {
        if (ctl.abandoned) return; // a former host sends nothing more
        this.logs[m.id][side].push(...evs);
        if (side === 'p1') {
          const pub = evs.filter(e => e.t !== 'request');
          this.spec[m.id].evs.push(...pub);
          this.room.send({ t: 'lk-spec', id: m.id, evs: pub });
          this.specLocal.get(m.id)?.(pub);
        }
        const user = side === 'p1' ? ua : ub;
        if (user === this.room.me) this.localSub.get(m.id)?.(evs);
        else this.room.send({ t: 'lk-ev', id: m.id, evs }, user);
        for (const e of evs) {
          // Settled on p2's batch, the last one emitted: both players get their final turn before the result.
          if (e.t !== 'end' || side !== 'p2' || m.winner !== undefined) continue;
          m.winner = e.outcome.winner === 'p2' ? m.b : m.a;
          this.ctls.delete(m.id);
          this.sendTo(ua, { t: 'lk-end', id: m.id, won: m.winner === m.a, theirs: tb });
          this.sendTo(ub, { t: 'lk-end', id: m.id, won: m.winner === m.b, theirs: ta });
          this.afterMatch();
        }
      });
      // State first (started), then the match: a client that sees a started match without its notice waits.
      this.publish();
      this.sendTo(ua, { t: 'lk-match', id: m.id, side: 'p1', mine: ta, theirs: tb, augs: ra.augs, foeAugs: rb.augs, opp: m.b });
      this.sendTo(ub, { t: 'lk-match', id: m.id, side: 'p2', mine: tb, theirs: ta, augs: rb.augs, foeAugs: ra.augs, opp: m.a });
      setTimeout(() => ctl.start(), 1500);
      turnTimer(ctl, (st.kind === 'luck' ? luckRules(st.rules).turnSec : 120) * 1000);
    }
  }

  /** A player leaves (or stays disconnected): they lose their current match. */
  private forfeit(user: string) {
    const st = this.state;
    delete this.missing[user];
    const me = this.entrantOf(user);
    if (st.phase !== 'play' || me < 0 || !st.alive.includes(me)) return;
    const m = st.matches.find(x => (x.a === me || x.b === me) && x.winner === undefined);
    if (m) {
      m.winner = m.a === me ? m.b : m.a;
      const other = st.bracket[m.winner].user;
      if (m.pvp && other) {
        // End the battle itself too (its turn timer would keep choosing for both sides).
        const ctl = this.ctls.get(m.id);
        this.ctls.delete(m.id);
        ctl?.forfeitSide(m.a === me ? 'p1' : 'p2');
        this.sendTo(other, { t: 'lk-end', id: m.id, won: true, theirs: [] });
      }
    } else if (!st.gone?.includes(user)) {
      // Their match is already won: they stay in this round's result and lose the next match (alive is rebuilt from
      // the winners when the round ends, so removing them here would bring a beaten entrant back as a bye).
      (st.gone ??= []).push(user);
    }
    this.afterMatch();
  }

  private afterMatch() {
    const st = this.state;
    if (st.matches.some(m => m.winner === undefined)) { this.publish(); return; }
    const bye = st.alive.length % 2 ? [st.alive[st.alive.length - 1]] : [];
    st.alive = [...st.matches.map(m => m.winner!), ...bye].filter(x => x !== undefined);
    // Keep bracket order.
    st.alive.sort((x, y) => st.history[st.history.length - 1].indexOf(x) - st.history[st.history.length - 1].indexOf(y));
    if (st.alive.length <= 1 || st.round >= tourRounds(st.kind).length - 1) {
      st.champion = st.alive[0];
      st.phase = 'done';
      st.history.push([...st.alive]);
      this.publish();
      return;
    }
    st.round++;
    this.newRound();
  }

  subscribeLocal(id: string, cb: (evs: FeedEvent[]) => void) {
    this.localSub.set(id, cb);
    const m = this.state.matches.find(x => x.id === id);
    const log = this.logs[id];
    if (m && log) cb(log[m.a === this.entrantOf(this.room.me) ? 'p1' : 'p2']);
    return () => this.localSub.delete(id);
  }
}

let host: LuckHost | null = null;

// ---------------- client API ----------------
export async function createLuckRoom(me: string, name: string, kind: TourKind = 'luck') {
  const { room } = await api.createRoom('versus');
  enterLuckRoom(room, me, name, kind);
}
export function enterLuckRoom(code: string, me: string, name: string, kind: TourKind = 'luck') {
  host?.stop();
  host = null;
  inbox = [];
  const room = joinRoom(code, me);
  setCurrentRoom({ code: room.code, kind });
  set({ code: room.code, state: null, members: [] });
  room.onStatus(c => {
    set({ connected: c });
    if (c && !host) room.send({ t: 'lk-hello', name, avatar: myAvatar() });
  });
  room.onMembers((members, h) => {
    set({ members });
    if (h === me && !host) { host = new LuckHost(room, name, local.state?.kind ?? kind, local.state ?? undefined); room.sendSys('handover'); }
    else if (h !== me && host) { host.stop(); host = null; }
    host?.members(members);
    host?.publish();
  });
  room.on(m => {
    const d = m.data;
    if (!(!room.host || m.from === room.host)) return; // room state and results come from the room's host only (not a former host back from a drop)
    if (d.t === 'lk-state' && !host) set({ state: d.state as LuckRoomState });
    if (d.t === 'lk-match' || d.t === 'lk-end') deliver(d as unknown as LuckNotice);
  });
}
export function leaveLuckRoom() {
  luckSend({ t: 'lk-forfeit' });
  host?.stop();
  host = null;
  inbox = [];
  setCurrentRoom(null);
  leaveRoom();
  set({ code: null, state: null, members: [], connected: false });
}
export function luckSend(d: Record<string, unknown> & { t: string }) {
  const room = getRoom();
  if (!room) return;
  if (host) host.handle(room.me, d);
  else room.send(d, room.host ?? undefined);
}
export const isLuckHost = () => !!host;

/** This player's events for a PvP match (with catch-up after reopening the screen). */
export function luckSubscribe(id: string, cb: (evs: FeedEvent[]) => void): () => void {
  if (host) return host.subscribeLocal(id, cb);
  const room = getRoom()!;
  let got = false;
  // Events streamed before the replay are part of it (one socket keeps the order).
  const off = room.on(m => {
    if (m.data.id !== id || m.data.t !== 'lk-ev') return;
    if (m.data.replay) { if (!got) { got = true; cb(m.data.evs as FeedEvent[]); } return; }
    if (got) cb(m.data.evs as FeedEvent[]);
  });
  room.send({ t: 'lk-replay', id }, room.host ?? undefined);
  return off;
}
export const luckChoose = (id: string, slot: number, action: Action) => luckSend({ t: 'lk-choose', id, slot, action });

/** Watch another live match from player 1's side; `onInfo` gets both teams and names first. */
export function luckWatch(id: string, onInfo: (teams: [Mon[], Mon[]], names: [string, string]) => void, cb: (evs: FeedEvent[]) => void): () => void {
  if (host) {
    const sp = host.specInfo(id);
    if (sp) onInfo(sp.teams, sp.names);
    return host.watchLocal(id, cb);
  }
  const room = getRoom()!;
  let got = false;
  const off = room.on(m => {
    if (m.data.id !== id) return;
    if (m.data.t === 'lk-spec-replay' && !got) {
      got = true;
      onInfo(m.data.teams as [Mon[], Mon[]], m.data.names as [string, string]);
      cb(m.data.evs as FeedEvent[]);
    } else if (m.data.t === 'lk-spec' && got) cb(m.data.evs as FeedEvent[]);
  });
  room.send({ t: 'lk-watch', id }, room.host ?? undefined);
  return off;
}
