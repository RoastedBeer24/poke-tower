// 친구와 카드 테이블 (블랙잭 / 텍사스 홀덤 with online friends). The player who opens the table hosts it and runs the
// rules (game/games/blackjackTable.ts, holdemTable.ts): the shoe / deck, the dealer and the dealer AI live only there.
// Everyone else sends bets and actions ('ct-*'), which the host checks against the rules before applying; the host sends
// each member their own view (no deck, no one else's hole cards) as 'ct-view'. TP never crosses the wire: each player's
// own save stakes / buys in and is paid from what the views show (game/games/tableSync.ts) and keeps the round in its
// seat (game/games/common.ts setSeat), so closing the game or reloading settles fairly. A host who leaves hands the room
// to the next player (sys 'handover'), who rebuilds the table from its last view (a hand in play is called off: hold'em
// chips put in go back, a blackjack round pays as it stood).
import { noteUse } from '../../game/stats';
import { useSyncExternalStore } from 'react';
import { api } from '../../net/api';
import { joinRoom, leaveRoom, getRoom, type RoomClient } from '../../net/room';
import { setCurrentRoom } from '../social';
import { updateSlot } from '../save';
import { currentSlot } from '../store';
import { startPlay, stakeMore, setSeat } from '../../game/games/common';
import { payRound, cornerResult } from '../components/games/frame';
import { newBtTable, btJoin, btLeave, btBet, btDeal, btAct, btView, btStandBack, btAllIn, okRq, type BtTable, type BtAct } from '../../game/games/blackjackTable';
import { newTable, htSit, htStand, htDeal, htAct, htView, htCanStart, htAiMove, htAuto, htUnit, htBuyin, HT_AI, type HtTable, type HtAct } from '../../game/games/holdemTable';
import { syncBj, syncHe, newBjMine, newHeMine, type BjMine, type HeMine, type TableIo } from '../../game/games/tableSync';

export type CardGame = 'blackjack' | 'holdem';
export interface CardView {
  game: CardGame;
  host: string;
  names: Record<string, string>;
  /** each player's page id (a new one = that player reloaded: their old seat was settled on their side) */ nonces: Record<string, string>;
  bj?: BtTable;
  he?: HtTable;
  /** blackjack: what my round pays if I leave now */ back?: number;
  /** seconds the player to act has left */ left?: number;
  v: number;
}
interface Local { code: string | null; connected: boolean; members: string[]; view: CardView | null; at: number }
let local: Local = { code: null, connected: false, members: [], view: null, at: 0 };
const subs = new Set<() => void>();
const set = (p: Partial<Local>) => { local = { ...local, ...p }; subs.forEach(s => s()); };
export function useCardRoom<T>(sel: (s: Local) => T): T {
  return useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => sel(local));
}

export const TURN_MS = 30_000;
const AWAY_TURN_MS = 10_000; // the one to act is disconnected: a shorter clock
const AWAY_MS = 45_000;      // gone this long: their seat is given up
const BT_ACTS: BtAct[] = ['hit', 'stand', 'double', 'split'];
const HT_ACTS: HtAct[] = ['fold', 'check', 'call', 'raise'];
const str = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');

/** Rebuild a table from a view (a new host after a handover): hold'em chips in an unfinished hand go back to their
 * owners, a blackjack round in play is called off (each player's save pays it as it stood). */
export function tableFromView(v: CardView): { bj: BtTable | null; he: HtTable | null } {
  if (v.game === 'holdem' && v.he) {
    const o = v.he;
    const t = newTable(o.u, o.ai);
    const live = o.hand && !o.hand.over ? o.hand : null;
    t.seats = o.seats.map(s => ({ ...s, stack: s.stack + (live?.put[s.id] ?? 0) }));
    t.btn = o.btn; t.no = o.no; t.cashed = { ...o.cashed };
    return { bj: null, he: t };
  }
  const t = newBtTable();
  if (v.bj) {
    t.round = v.bj.round;
    t.seats = v.bj.seats.map(s => ({ id: s.id, name: s.name, bet: s.bet, rq: s.rq, hands: [], cur: 0, in: null }));
  }
  return { bj: t, he: null };
}

class CardHost {
  game: CardGame;
  names: Record<string, string> = {};
  nonces: Record<string, string> = {};
  bj: BtTable | null = null;
  he: HtTable | null = null;
  private v = 0;
  private turnKey = '';
  private turnAt = 0;
  private dealAt = 0;
  private doneAt = 0;
  private away: Record<string, number> = {};
  private timer: ReturnType<typeof setInterval>;
  private off: () => void;
  constructor(private room: RoomClient, private me: string, name: string, nonce: string, game: CardGame, u: number, prior?: CardView | null) {
    this.game = prior?.game ?? game;
    if (prior) {
      this.names = { ...prior.names }; this.nonces = { ...prior.nonces };
      ({ bj: this.bj, he: this.he } = tableFromView(prior));
      // the old host is gone: their chair too
      if (prior.host !== me) this.drop(prior.host);
    } else if (this.game === 'holdem') this.he = newTable(u);
    else this.bj = newBtTable();
    this.names[me] = name; this.nonces[me] = nonce;
    if (this.bj) btJoin(this.bj, me, name);
    this.off = room.on(m => this.handle(m.from, m.data as Record<string, unknown> & { t: string }));
    this.timer = setInterval(() => this.tick(), 400);
    this.publish();
  }
  private drop(id: string) {
    if (this.he) htStand(this.he, id);
    if (this.bj) btLeave(this.bj, id);
  }
  handle(from: string, d: Record<string, unknown> & { t: string }) {
    const { bj, he } = this;
    switch (d.t) {
      case 'ct-hello': {
        const name = str(d.name, 20) || from, nonce = str(d.nonce, 16);
        this.names[from] = name;
        if (this.nonces[from] && this.nonces[from] !== nonce) this.drop(from); // a new page: its old seat was settled there
        this.nonces[from] = nonce;
        if (bj) btJoin(bj, from, name);
        break;
      }
      case 'ct-bet':
        if (!bj) return;
        if (d.n === null) { if (!btBet(bj, from, null, null)) return; }
        else { btJoin(bj, from, this.names[from] ?? from); if (!btBet(bj, from, d.n as number, d.rq as string)) return; }
        break;
      case 'ct-deal':
        if (!bj || from !== this.me || !btDeal(bj)) return;
        break;
      case 'ct-act':
        if (bj) {
          const seat = bj.seats.find(x => x.id === from), hand = seat?.hands[seat.cur];
          // old pages send no stamp; a stamped press must match the hand as it stands (a double click is dropped)
          if (d.h !== undefined && (d.h !== seat?.cur || d.k !== hand?.cards.length)) return;
          if (!BT_ACTS.includes(d.a as BtAct) || !btAct(bj, from, d.a as BtAct)) return;
        }
        else if (he) { if (!HT_ACTS.includes(d.a as HtAct) || d.no !== he.hand?.no || !htAct(he, from, d.a as HtAct)) return; }
        break;
      case 'ct-sit':
        if (!he || !okRq(d.rq) || !htSit(he, from, this.names[from] ?? from, d.rq)) return;
        break;
      case 'ct-stand':
        if (!he || !htStand(he, from)) return;
        break;
      case 'ct-bye':
        this.drop(from);
        break;
      case 'ct-ai':
        if (!he || from !== this.me) return;
        he.ai = !!d.on;
        break;
      case 'ct-unit':
        if (!he || from !== this.me || he.seats.some(s => !s.ai)) return; // only while nobody sits
        he.u = htUnit(d.u); he.seats = []; he.hand = null;
        break;
      default:
        return;
    }
    this.publish();
  }
  /** Who must act now, and a key that changes whenever the turn moves on. */
  private turn(): { id: string | null; key: string } {
    if (this.bj) {
      const t = this.bj, s = t.phase === 'play' ? t.seats[t.turn] : undefined;
      return { id: s?.id ?? null, key: s ? `${t.round}:${t.turn}:${s.cur}:${s.hands[s.cur]?.cards.length}` : '' };
    }
    const h = this.he?.hand;
    return h && !h.over && h.toAct ? { id: h.toAct, key: `${h.no}:${h.street}:${h.toAct}:${h.log.length}` } : { id: null, key: '' };
  }
  private tick() {
    const now = Date.now();
    const members = this.room.members.length ? this.room.members : [this.me];
    let changed = false;
    // seats of players gone too long are given up
    const seated = this.bj ? this.bj.seats.map(s => s.id) : (this.he?.seats ?? []).filter(s => !s.ai).map(s => s.id);
    for (const id of seated) {
      if (id === this.me || members.includes(id)) { delete this.away[id]; continue; }
      this.away[id] ??= now;
      if (now - this.away[id]! > AWAY_MS) { this.drop(id); delete this.away[id]; changed = true; }
    }
    // the clock of the one to act
    const tr = this.turn();
    if (tr.key !== this.turnKey) { this.turnKey = tr.key; this.turnAt = now; }
    if (tr.id) {
      const elapsed = now - this.turnAt;
      if (this.he && tr.id === HT_AI) {
        if (elapsed > 900) { htAct(this.he, HT_AI, htAiMove(this.he)); changed = true; }
      } else if (elapsed > (members.includes(tr.id) ? TURN_MS : AWAY_TURN_MS)) {
        if (this.bj) btAct(this.bj, tr.id, 'stand');
        else if (this.he) htAct(this.he, tr.id, htAuto(this.he, tr.id));
        changed = true;
      }
    }
    // dealing: hold'em by itself while two can play; blackjack once everyone at the table has bet
    if (this.he) {
      const h = this.he.hand;
      if (htCanStart(this.he)) {
        if (!this.dealAt) this.dealAt = now + (h?.over ? 5000 : 1500);
        if (now >= this.dealAt) { this.dealAt = 0; if (htDeal(this.he)) changed = true; }
      } else this.dealAt = 0;
    } else if (this.bj) {
      const t = this.bj;
      if (t.phase === 'done' && !this.doneAt) this.doneAt = now;
      if (t.phase !== 'done') this.doneAt = 0;
      if (btAllIn(t, id => members.includes(id)) && (t.phase === 'bet' || now - this.doneAt > 2500)) {
        if (!this.dealAt) this.dealAt = now + 1200;
        if (now >= this.dealAt) { this.dealAt = 0; if (btDeal(t)) changed = true; }
      } else this.dealAt = 0;
    }
    if (changed) this.publish();
  }
  viewFor(id: string, backs: Record<string, number>, left: number | undefined): CardView {
    return { game: this.game, host: this.me, names: { ...this.names }, nonces: { ...this.nonces }, bj: this.bj ? btView(this.bj) : undefined, he: this.he ? htView(this.he, id) : undefined, back: backs[id], left, v: this.v };
  }
  publish() {
    this.v++;
    const backs = this.bj ? btStandBack(this.bj) : {};
    const tr = this.turn();
    if (tr.key !== this.turnKey) { this.turnKey = tr.key; this.turnAt = Date.now(); }
    const left = tr.id && tr.id !== HT_AI ? Math.max(0, Math.ceil((TURN_MS - (Date.now() - this.turnAt)) / 1000)) : undefined;
    for (const id of this.room.members) if (id !== this.me) this.room.send({ t: 'ct-view', view: this.viewFor(id, backs, left) }, id);
    applyView(this.viewFor(this.me, backs, left));
  }
  stop() { clearInterval(this.timer); this.off(); }
}

// ---- this player's side: its own save ----
let host: CardHost | null = null;
let me = '';
let myName = '';
let nonce = '';
let wantGame: CardGame = 'blackjack';
let wantUnit = 1;
let mineBj: Record<string, BjMine> = {};
let mineHe: Record<string, HeMine> = {};
const io = (game: CardGame): TableIo => ({
  stake: (n, first) => {
    let ok = true;
    updateSlot(s => {
      if (first) { ok = (s.meta.tp ?? 0) >= n; startPlay(s.meta, game, ok ? n : 0); noteUse(s.meta, 'cardroom'); }
      else ok = stakeMore(s.meta, game, n);
    });
    return ok;
  },
  pay: n => { const { paid } = payRound(game, n); cornerResult(paid, paid); },
});
function applyView(v: CardView) {
  set({ view: v, at: Date.now() });
  let back: number | null = null;
  if (v.game === 'blackjack' && v.bj) back = syncBj(mineBj, v.bj, me, v.back, io('blackjack'));
  if (v.game === 'holdem' && v.he) back = syncHe(mineHe, v.he, me, io('holdem'), htBuyin(v.he.u));
  // the open round's worth, kept in the save (settled on leaving / after a reload: frame.tsx settleLeftover)
  const cur = currentSlot().meta.games?.seat;
  if (back === null ? cur?.id === v.game : cur?.id !== v.game || cur.back !== Math.max(0, Math.round(back))) updateSlot(s => setSeat(s.meta, v.game, back));
}

const rid = () => Math.random().toString(36).slice(2, 12);
const storeKey = (code: string) => `pt:ct:${code}`;
/** Open a new table (this player hosts it). */
export async function createCardRoom(meId: string, name: string, game: CardGame, u = 1) {
  const { room } = await api.createRoom('versus');
  enterCardRoom(room, meId, name, game, u);
}
/** Open (host: with the game) or join a card table. */
export function enterCardRoom(code: string, meId: string, name: string, game?: CardGame, u = 1) {
  host?.stop();
  host = null;
  me = meId; myName = name; nonce = rid();
  mineBj = {}; mineHe = {};
  const saved = (() => { try { return JSON.parse(localStorage.getItem(storeKey(code.toUpperCase())) ?? 'null') as { game: CardGame; u: number } | null; } catch { return null; } })();
  wantGame = game ?? saved?.game ?? 'blackjack';
  wantUnit = htUnit(game ? u : saved?.u ?? u);
  const room = joinRoom(code, meId);
  if (game) { try { localStorage.setItem(storeKey(room.code), JSON.stringify({ game, u: wantUnit })); } catch { /* storage off */ } }
  setCurrentRoom({ code: room.code, kind: 'cards' });
  set({ code: room.code, view: null, members: [] });
  // a room left earlier may still report its socket closing: only this room's events count
  const mine = () => getRoom() === room;
  room.onStatus(c => {
    if (!mine()) return;
    set({ connected: c });
    if (c && !host) room.send({ t: 'ct-hello', name: myName, nonce }, room.host ?? undefined);
  });
  room.onMembers((members, h) => {
    if (!mine()) return;
    set({ members });
    if (h === me && !host) {
      host = new CardHost(room, me, myName, nonce, wantGame, wantUnit, local.view);
      room.sendSys('handover');
    } else if (h !== me && host) { host.stop(); host = null; room.send({ t: 'ct-hello', name: myName, nonce }, h ?? undefined); }
    else if (host) host.publish();
  });
  room.on(m => {
    if (mine() && m.data.t === 'ct-view' && !host && (!room.host || m.from === room.host)) {
      const v = m.data.view as CardView;
      if (v && (v.game === 'blackjack' || v.game === 'holdem') && typeof v.v === 'number') applyView(v);
    }
  });
}
export function leaveCardRoom() {
  const room = getRoom();
  if (host) { host.handle(me, { t: 'ct-bye' }); host.stop(); host = null; }
  else room?.send({ t: 'ct-bye' }, room.host ?? undefined);
  setCurrentRoom(null);
  leaveRoom();
  set({ code: null, view: null, members: [], connected: false });
}
export function cardSend(d: Record<string, unknown> & { t: string }) {
  const room = getRoom();
  if (!room) return;
  if (host) host.handle(me, d);
  else room.send(d, room.host ?? undefined);
}
export const isCardHost = () => !!host;
/** Put down a blackjack bet (the TP is taken when the round is dealt). */
export function placeBet(n: number) {
  const rq = rid();
  mineBj[rq] = newBjMine();
  cardSend({ t: 'ct-bet', n, rq });
}
export const takeBackBet = () => cardSend({ t: 'ct-bet', n: null });
/** Sit at the hold'em table (the buy-in is taken when the table shows the seat). */
export function sitDown() {
  const rq = rid();
  mineHe[rq] = newHeMine();
  cardSend({ t: 'ct-sit', rq });
}
/** Is this sitting / bet one this page made (after a reload the old one was settled by the seat)? */
export const mySit = (sit: string) => !!mineHe[sit];
export const myBet = (rq: string | null) => !!rq && !!mineBj[rq];
