// Versus mode: everyone climbs their own tower (same seed). After each stage boss the room host
// pairs up the players for a rival battle; after the champion there is a tournament.
import { cleanTeam } from '../../game/validMon';
import { turnTimer } from './turnTimer';
import type { Mon } from '../../game/types';
import { BattleController, type Action, type FeedEvent, type ControllerSave } from '../../game/battle/controller';
import { healMon } from '../../game/mon';
import { batch, rest } from './battleStream';
import type { RoomClient } from '../../net/room';
import { setMulti } from './store';
import { Rng } from '../../game/rng';

export interface VsPlayer {
  user: string;
  stage: number;
  floor: number;
  status: 'climbing' | 'waiting' | 'battling' | 'out' | 'finished';
  waitingFor?: number; // stage whose rival battle they are waiting for (11 = final tournament)
  team?: Mon[];
  wins: number;
  party: string[]; // species for display
}

export interface VsMatch {
  id: string;
  stage: number; // 11 = tournament
  a: string;
  b: string;
  winner?: string;
}

export interface VersusState {
  players: Record<string, VsPlayer>;
  matches: VsMatch[];
  byes: Record<number, string[]>;
  bracket?: { round: number; alive: string[]; matchIds: string[]; byes: string[] };
  champion?: string;
  gimmicks: Record<'mega' | 'z' | 'dmax' | 'tera', boolean>;
  version: number;
}

export const FINAL = 11;

/** A rival battle in progress on the host: its two (healed, level 50) teams and the save from the start of its last turn. */
export interface VsLive { p1: Mon[]; p2: Mon[]; save: ControllerSave | null }
/** What the host keeps in this device's storage, so a page reload goes on with the race and its battles. */
export interface VersusSnapshot { state: VersusState; live: Record<string, VsLive> }
const vsKey = (code: string) => `pt:vs:${code}`;
export function saveVersus(code: string, snap: VersusSnapshot | null) {
  try {
    if (snap && !snap.state.champion) localStorage.setItem(vsKey(code), JSON.stringify(snap));
    else localStorage.removeItem(vsKey(code));
  } catch {
    /* storage full or unavailable */
  }
}
export function loadVersus(code: string): VersusSnapshot | null {
  try {
    const snap = JSON.parse(localStorage.getItem(vsKey(code)) ?? 'null') as VersusSnapshot | null;
    return snap?.state?.players ? snap : null;
  } catch {
    return null;
  }
}

/** Runs on the room host only. */
export const PVP_LEVEL = 50;

export class VersusHost {
  state: VersusState;
  room: RoomClient;
  private ctls = new Map<string, BattleController>();
  private local = new Map<string, (evs: FeedEvent[]) => void>();
  private rng = new Rng();

  private off: () => void;
  /** Battles in progress (kept for a reload of this page). */
  private live: Record<string, VsLive> = {};
  /** `resume`: this page's own battles saved before a reload; they go on from their last turn. Without it (a host who left)
   *  unfinished rival battles are fought again. */
  constructor(room: RoomClient, users: string[], gimmicks: VersusState['gimmicks'], init?: VersusState, resume?: Record<string, VsLive>) {
    this.room = room;
    this.state = { players: {}, matches: [], byes: {}, gimmicks, version: 0 };
    for (const u of users) this.state.players[u] = { user: u, stage: 1, floor: 0, status: 'climbing', wins: 0, party: [] };
    if (init) {
      // Taking over from a host who left: unfinished rival battles are fought again.
      this.state = structuredClone(init);
      const going = this.state.matches.filter(m => !m.winner && resume?.[m.id]);
      this.state.matches = this.state.matches.filter(m => m.winner || going.includes(m));
      const busy = new Set(going.flatMap(m => [m.a, m.b]));
      for (const p of Object.values(this.state.players)) if (p.status === 'battling' && !busy.has(p.user)) p.status = 'waiting';
      // (a moment later: the page's own screens and `localMsg` are wired by then)
      setTimeout(() => { if (!this.stopped) for (const m of going) if (!m.winner && !this.ctls.has(m.id)) this.runMatch(m, resume![m.id]); }, 300);
    }
    this.off = room.on(m => this.handle(m.from, m.data as Record<string, unknown> & { t: string }));
    this.publish();
    if (init) setTimeout(() => { this.tryPairPublic(); }, 500);
  }
  private stopped = false;
  stop() { this.stopped = true; this.off(); clearInterval(this.goneTimer); saveVersus(this.room.code, null); for (const c of this.ctls.values()) c.abandoned = true; this.ctls.clear(); }
  /** Players who left the room: after a minute away they are out (a rival battle is forfeited), so nobody waits for them. */
  private gone: Record<string, number> = {};
  private goneTimer = setInterval(() => this.checkGone(), 10_000);
  members(list: string[]) {
    for (const u of Object.keys(this.state.players)) {
      if (list.includes(u)) delete this.gone[u];
      else this.gone[u] ??= Date.now();
    }
  }
  private checkGone() {
    let changed = false;
    for (const [u, since] of Object.entries(this.gone)) {
      const p = this.state.players[u];
      if (!p || Date.now() - since < 60_000 || p.status === 'out' || p.status === 'finished') continue;
      const m = this.state.matches.find(x => !x.winner && (x.a === u || x.b === u));
      if (m) this.ctls.get(m.id)?.forfeitSide(m.a === u ? 'p1' : 'p2');
      p.status = 'out';
      changed = true;
    }
    if (changed) { this.tryPair(); this.publish(); }
  }
  /** Everything each side of a match was sent (a player reloading mid-battle gets it again). */
  private sideLogs: Record<string, { p1: FeedEvent[]; p2: FeedEvent[] }> = {};
  private persist() {
    saveVersus(this.room.code, { state: this.state, live: this.live });
  }
  tryPairPublic() { this.tryPair(); this.publish(); }

  publish() {
    this.state.version++;
    this.persist();
    this.room.send({ t: 'vs-state', state: this.state });
    setMulti({ versus: structuredClone(this.state) });
  }

  /** Messages from players (the host calls this for itself too). */
  /** Player 1's view of each match, so anyone not playing can watch. */
  private specLogs: Record<string, FeedEvent[]> = {};
  private specLocal = new Map<string, (evs: FeedEvent[]) => void>();
  watchLocal(id: string, cb: (evs: FeedEvent[]) => void) {
    cb(this.specLogs[id] ?? []);
    this.specLocal.set(id, cb);
    return () => this.specLocal.delete(id);
  }

  handle(from: string, d: Record<string, unknown> & { t: string }) {
    const p = this.state.players[from];
    if (!p) return;
    switch (d.t) {
      case 'vs-progress':
        p.stage = d.stage as number;
        p.floor = d.floor as number;
        p.party = d.party as string[];
        if (p.status === 'climbing') this.publish();
        break;
      case 'vs-more': {
        // A battle screen that has the first `n` events: the rest of that player's side.
        const mt = this.state.matches.find(x => x.id === d.id && (x.a === from || x.b === from));
        const r = mt && rest(this.sideLogs[mt.id]?.[mt.a === from ? 'p1' : 'p2'], d.n);
        if (r) this.room.send({ t: 'vs-ev', id: mt!.id, ...r }, from);
        break;
      }
      case 'vs-ready': {
        // Back after a reload in the middle of a rival battle: the match and its turns so far again.
        const live = p.status === 'battling' ? this.state.matches.find(m => !m.winner && (m.a === from || m.b === from) && this.ctls.has(m.id)) : undefined;
        if (live) {
          const side = live.a === from ? 'p1' : 'p2';
          const ctl = this.ctls.get(live.id)!;
          this.sendTo(from, { t: 'vs-match', id: live.id, stage: live.stage, side, opponent: side === 'p1' ? live.b : live.a, mine: ctl.cfg[side], theirs: ctl.cfg[side === 'p1' ? 'p2' : 'p1'] });
          const log = this.sideLogs[live.id]?.[side] ?? [];
          if (from === this.room.me) (this.localBuf[live.id] = [...log]);
          // (someone else's screen asks for the turns itself: 'vs-more')
          break;
        }
        // Out of the race: ignored.
        const stage = d.stage as number;
        if (p.status === 'out' || p.status === 'finished' || typeof stage !== 'number') break;
        p.status = 'waiting';
        p.waitingFor = stage;
        const team = cleanTeam(d.team, 6);
        if (!team) break;
        p.team = team;
        this.tryPair();
        this.publish();
        break;
      }
      case 'vs-out':
        p.status = 'out';
        this.tryPair();
        this.publish();
        break;
      case 'vs-choose': {
        const ctl = this.ctls.get(d.id as string);
        const match = this.state.matches.find(m => m.id === d.id);
        if (!ctl || !match) return;
        const side = match.a === from ? 'p1' : match.b === from ? 'p2' : null;
        if (side) ctl.choose(side, d.slot as number, d.action as Action);
        break;
      }
      case 'vs-hello':
        this.publish();
        break;
      case 'vs-watch': {
        const log = this.specLogs[d.id as string];
        if (log) this.room.send({ t: 'vs-spec-replay', id: d.id, evs: log }, from);
        break;
      }
    }
  }

  private tryPair() {
    const active = Object.values(this.state.players).filter(p => p.status !== 'out' && p.status !== 'finished');
    if (!active.length) return;
    const stage = Math.min(...active.map(p => (p.status === 'waiting' ? p.waitingFor! : p.stage)));
    if (!active.every(p => p.status === 'waiting' && p.waitingFor === stage)) return;
    if (stage >= FINAL) {
      this.startTournament();
      return;
    }
    const users = this.rng.shuffle(active.map(p => p.user));
    if (users.length % 2) {
      const bye = users.pop()!;
      (this.state.byes[stage] ??= []).push(bye);
      this.release(bye, { t: 'vs-bye', stage });
    }
    for (let i = 0; i < users.length; i += 2) this.startMatch(stage, users[i], users[i + 1]);
  }

  private release(user: string, msg: Record<string, unknown> & { t: string }) {
    const p = this.state.players[user];
    p.status = msg.t === 'vs-champion' ? 'finished' : 'climbing';
    p.waitingFor = undefined;
    this.sendTo(user, msg);
  }

  private sendTo(user: string, msg: Record<string, unknown> & { t: string }) {
    if (user === this.room.me) this.localMsg?.(msg);
    else this.room.send(msg, user);
  }
  localMsg: ((m: Record<string, unknown> & { t: string }) => void) | null = null;

  private startMatch(stage: number, a: string, b: string): string {
    const id = Math.random().toString(36).slice(2, 10);
    const match: VsMatch = { id, stage, a, b };
    this.state.matches.push(match);
    // PvP battles are fought at a flat level 50 with everyone fully healed (the real team is untouched).
    const heal = (t: Mon[]) => t.map(m => { const c = structuredClone(m); c.level = PVP_LEVEL; healMon(c); return c; });
    this.state.players[a].status = 'battling';
    this.state.players[b].status = 'battling';
    this.runMatch(match, { p1: heal(this.state.players[a].team ?? []), p2: heal(this.state.players[b].team ?? []), save: null });
    this.publish();
    return id;
  }

  /** Start (or, with a save, go on with) a match's battle. */
  private runMatch(match: VsMatch, live: VsLive) {
    const { id, stage, a, b } = match;
    const ta = live.p1, tb = live.p2;
    this.live[id] = live;
    const ctl = new BattleController({ p1: ta, p2: tb, kind: 'pvp', canForfeit: true, gimmicks: this.state.gimmicks, ai: {}, trainers: { p1: { name: a, title: '라이벌', sprite: 'red' }, p2: { name: b, title: '라이벌', sprite: 'red' } }, ...(live.save ? { resume: live.save } : {}) });
    this.ctls.set(id, ctl);
    this.specLogs[id] = [];
    this.sideLogs[id] = { p1: [], p2: [] };
    ctl.on((side, evs) => {
      if (ctl.abandoned) return; // a former host sends nothing more
      // Save point at every request (the start of a turn), so a reload of this page goes on from here.
      if (!ctl.done && evs.some(e => e.t === 'request' && e.req) && this.live[id]) { this.live[id].save = ctl.snapshot(); this.persist(); }
      const b2 = batch((this.sideLogs[id] ??= { p1: [], p2: [] })[side], evs);
      if (side === 'p1') {
        const pub = evs.filter(e => e.t !== 'request');
        this.specLogs[id].push(...pub);
        this.room.send({ t: 'vs-spec', id, evs: pub });
        this.specLocal.get(id)?.(pub);
      }
      const user = side === 'p1' ? a : b;
      if (user === this.room.me) {
        const cb = this.local.get(id);
        if (cb) cb(evs);
        else (this.localBuf[id] ??= []).push(...evs);
      }
      else this.room.send({ t: 'vs-ev', id, ...b2 }, user);
      // Settled on p2's batch, the last one emitted: both players have their final turn before the result (and the next round).
      for (const e of evs) if (e.t === 'end' && side === 'p2') this.endMatch(match, e.outcome.winner === 'p1' ? a : e.outcome.winner === 'p2' ? b : null);
    });
    // (`r`: a battle picked up again after a reload of the host's page: the screens start it over from the save.)
    const r = live.save ? Date.now() : undefined;
    for (const [user, side, opp, mine, theirs] of [[a, 'p1', b, ta, tb], [b, 'p2', a, tb, ta]] as const) {
      this.sendTo(user, { t: 'vs-match', id, stage, side, opponent: opp, mine, theirs, ...(r ? { r } : {}) });
    }
    // Give both screens a moment to subscribe.
    setTimeout(() => { if (!ctl.abandoned) ctl.start(); }, 1500);
    turnTimer(ctl, 120_000);
  }

  /** The host's own battle screen subscribes here. */
  private localBuf: Record<string, FeedEvent[]> = {};
  subscribeLocal(id: string, cb: (evs: FeedEvent[]) => void) {
    this.local.set(id, cb);
    const buf = this.localBuf[id];
    if (buf?.length) {
      delete this.localBuf[id];
      cb(buf);
    }
    return () => this.local.delete(id);
  }
  chooseLocal(id: string, slot: number, action: Action) {
    this.handle(this.room.me, { t: 'vs-choose', id, slot, action });
  }

  private endMatch(match: VsMatch, winner: string | null) {
    if (match.winner) return;
    match.winner = winner ?? match.a;
    this.ctls.delete(match.id);
    delete this.live[match.id];
    const w = this.state.players[match.winner];
    w.wins++;
    const loser = match.winner === match.a ? match.b : match.a;
    if (match.stage < FINAL) {
      this.release(match.winner, { t: 'vs-result', id: match.id, stage: match.stage, won: true });
      this.release(loser, { t: 'vs-result', id: match.id, stage: match.stage, won: false });
    } else {
      // Tournament: the loser is done; the winner waits for the next round.
      this.state.players[loser].status = 'finished';
      this.sendTo(loser, { t: 'vs-result', id: match.id, stage: FINAL, won: false });
      this.sendTo(match.winner, { t: 'vs-result', id: match.id, stage: FINAL, won: true });
      this.state.players[match.winner].status = 'waiting';
      this.nextRound();
    }
    this.publish();
  }

  private startTournament() {
    const alive = Object.values(this.state.players).filter(p => p.status === 'waiting').map(p => p.user);
    this.state.bracket = { round: 1, alive: this.rng.shuffle(alive), matchIds: [], byes: [] };
    this.runRound();
  }
  private runRound() {
    const br = this.state.bracket!;
    if (br.alive.length <= 1) {
      const champ = br.alive[0];
      this.state.champion = champ;
      for (const p of Object.values(this.state.players)) {
        if (p.user === champ) this.release(p.user, { t: 'vs-champion', user: champ });
        else this.sendTo(p.user, { t: 'vs-champion', user: champ });
      }
      return;
    }
    const list = [...br.alive];
    br.byes = list.length % 2 ? [list.pop()!] : [];
    if (br.byes.length) (this.state.byes[FINAL + br.round] ??= []).push(br.byes[0]);
    br.matchIds = [];
    for (let i = 0; i < list.length; i += 2) br.matchIds.push(this.startMatch(FINAL, list[i], list[i + 1]));
  }
  private nextRound() {
    const br = this.state.bracket;
    if (!br) return;
    const round = this.state.matches.filter(m => br.matchIds.includes(m.id));
    if (round.some(m => !m.winner)) return;
    br.alive = [...round.map(m => m.winner!), ...br.byes];
    br.round++;
    this.runRound();
  }
}
