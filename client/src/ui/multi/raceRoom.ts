// 함께 보는 레이스 (rules and what each save does: game/games/raceRoom.ts). Room kind 'race', up to 8. The opener hosts: it draws
// the races, opens one, runs the minute's clock, merges everybody's slips into the same pools, starts the run and hands on to the
// next race. Messages: 'rr-hello' (name, page id), 'rr-slip' (my whole slip for race no.), 'rr-ready', host only 'rr-open' / 'rr-draw' /
// 'rr-next'; 'rr-bye'; the host answers with 'rr-view' to all; 'rr-cheer' goes straight to everyone. A host who leaves hands the
// room to the next player, who goes on from its last view (the run included, so a race on its way is never lost).
import { noteUse } from '../../game/stats';
import { useSyncExternalStore } from 'react';
import { api } from '../../net/api';
import { joinRoom, leaveRoom, getRoom, type RoomClient } from '../../net/room';
import { setCurrentRoom } from '../social';
import { updateSlot } from '../save';
import { currentSlot } from '../store';
import { Rng } from '../../game/rng';
import { setSeat, startPlay } from '../../game/games/common';
import { payRound, cornerResult } from '../components/games/frame';
import type { Ticket } from '../../game/games/race';
import {
  allReady, BET_MS, CHEERS, cleanDay, endRun, newDay, newRaceMine, nextRace, openRace, putSlip, raceOf, reroll, setReady, showMs, sit, stand, startDay, syncRace,
  type RaceDay, type RaceIo, type RaceMine,
} from '../../game/games/raceRoom';

export interface RaceRoomView { host: string; day: RaceDay; /** betting: seconds left */ left?: number; /** running: seconds since the start */ gone?: number; v: number }
export interface Cheer { id: number; from: string; k: number; /** a runner cheered on */ i?: number }
interface Local { code: string | null; connected: boolean; members: string[]; view: RaceRoomView | null; /** when the view came (performance.now) */ at: number; cheers: Cheer[]; /** what my last race paid */ won: { no: number; paid: number; cost: number; void?: boolean } | null }
let local: Local = { code: null, connected: false, members: [], view: null, at: 0, cheers: [], won: null };
const subs = new Set<() => void>();
const set = (p: Partial<Local>) => { local = { ...local, ...p }; subs.forEach(s => s()); };
export function useRaceRoom<T>(sel: (s: Local) => T): T {
  return useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => sel(local));
}
const str = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');
const rnd = () => new Rng();
const AWAY_MS = 45_000;

class RaceHost {
  day: RaceDay;
  private v = 0;
  private until = 0;    // betting closes
  private began = 0;    // the run started
  private away: Record<string, number> = {};
  private timer: ReturnType<typeof setInterval>;
  private off: () => void;
  constructor(private room: RoomClient, private me: string, name: string, nonce: string, prior?: RaceRoomView | null, priorAt = 0) {
    this.day = prior ? structuredClone(prior.day) : newDay(rnd());
    if (prior) {
      const since = performance.now() - priorAt;
      this.v = prior.v;
      this.until = Date.now() + Math.max(8000, (prior.left ?? 0) * 1000 - since);
      this.began = Date.now() - (prior.gone ?? 0) * 1000 - since;
      if (prior.host !== me) stand(this.day, prior.host);
    }
    sit(this.day, me, name, nonce);
    this.off = room.on(m => this.handle(m.from, m.data as Record<string, unknown> & { t: string }));
    this.timer = setInterval(() => this.tick(), 400);
    this.publish();
  }
  private here = (id: string) => id === this.me || this.room.members.includes(id);
  private go() { if (this.day.card && startDay(this.day, raceOf(this.day.card), rnd().state)) { this.began = Date.now(); return true; } return false; }
  handle(from: string, d: Record<string, unknown> & { t: string }) {
    const day = this.day, boss = from === this.me;
    let ok = false;
    switch (d.t) {
      case 'rr-hello': ok = sit(day, from, str(d.name, 20) || from, str(d.nonce, 16)); break;
      case 'rr-slip': ok = putSlip(day, from, d.no as number, d.slip); break;
      case 'rr-ready': ok = setReady(day, from, !!d.on); break;
      case 'rr-bye': stand(day, from); ok = true; break;
      case 'rr-open': ok = boss && openRace(day, d.k as number); if (ok) this.until = Date.now() + BET_MS; break;
      case 'rr-draw': ok = boss && reroll(day, rnd()); break;
      case 'rr-next': ok = boss && nextRace(day, rnd(), this.here); break;
    }
    if (!ok) return;
    if (allReady(day, this.here)) this.go();
    this.publish();
  }
  private tick() {
    const now = Date.now(), day = this.day;
    let changed = false;
    for (const s of [...day.seats]) {
      if (this.here(s.id)) { delete this.away[s.id]; continue; }
      this.away[s.id] ??= now;
      if (now - this.away[s.id]! > AWAY_MS && s.nonce) { stand(day, s.id); delete this.away[s.id]; changed = true; }
    }
    if (day.phase === 'bet' && now >= this.until) changed = this.go() || changed;
    if (day.phase === 'run' && day.card && now - this.began > showMs(day.card)) changed = endRun(day) || changed;
    if (changed) this.publish();
  }
  publish() {
    this.v++;
    const day = this.day, now = Date.now();
    const view: RaceRoomView = { host: this.me, day, v: this.v, ...(day.phase === 'bet' ? { left: Math.max(0, (this.until - now) / 1000) } : {}), ...(day.phase === 'run' ? { gone: (now - this.began) / 1000 } : {}) };
    this.room.send({ t: 'rr-view', view });
    applyView(structuredClone(view));
  }
  stop() { clearInterval(this.timer); this.off(); }
}

// ---- this player's side: its own save ----
let host: RaceHost | null = null;
let me = '';
let myName = '';
let mine: RaceMine = newRaceMine('');
let seenEnd = 0; // the race whose finish this screen has shown
const io: RaceIo = {
  stake: n => {
    let ok = false;
    updateSlot(s => { ok = (s.meta.tp ?? 0) >= n; if (ok) { startPlay(s.meta, 'race', n); noteUse(s.meta, 'raceroom'); } });
    return ok;
  },
  pay: (n, cost) => { const { paid } = payRound('race', n); cornerResult(paid, cost); set({ won: { no: mine.no, paid, cost } }); },
};
function settle() {
  const v = local.view;
  if (!v) return;
  const was = mine.no;
  const back = syncRace(mine, v.day, me, v.day.card && v.day.run ? raceOf(v.day.card) : null, v.day.phase === 'done' || seenEnd === v.day.no, io);
  if (mine.no !== was && mine.void) set({ won: { no: mine.no, paid: 0, cost: mine.cost, void: true } });
  // what the race on its way pays, kept in the save (settled on leaving / after a reload: frame.tsx settleLeftover)
  const cur = currentSlot().meta.games?.seat;
  if (back === null ? cur?.id === 'race' : cur?.id !== 'race' || cur.back !== Math.max(0, Math.round(back))) updateSlot(s => setSeat(s.meta, 'race', back));
}
function applyView(v: RaceRoomView) { set({ view: v, at: performance.now() }); settle(); }
/** This screen showed the finish of race `no`: my slip is paid now. */
export function sawFinish(no: number) { seenEnd = no; settle(); }

const rid = () => Math.random().toString(36).slice(2, 12);
export async function createRaceRoom(meId: string, name: string) {
  const { room } = await api.createRoom('versus');
  enterRaceRoom(room, meId, name);
}
export function enterRaceRoom(code: string, meId: string, name: string) {
  host?.stop(); host = null;
  me = meId; myName = name; seenEnd = 0;
  mine = newRaceMine(rid());
  const nonce = mine.nonce, room = joinRoom(code, meId);
  setCurrentRoom({ code: room.code, kind: 'race' });
  set({ code: room.code, view: null, members: [], cheers: [], won: null });
  const ours = () => getRoom() === room;
  const hello = () => room.send({ t: 'rr-hello', name: myName, nonce }, room.host ?? undefined);
  room.onStatus(c => { if (!ours()) return; set({ connected: c }); if (c && !host) hello(); });
  room.onMembers((members, h) => {
    if (!ours()) return;
    set({ members });
    if (h === me && !host) { host = new RaceHost(room, me, myName, nonce, local.view, local.at); room.sendSys('handover'); }
    else if (h !== me && host) { host.stop(); host = null; hello(); }
    else if (host) host.publish();
    else if (h && local.view && local.view.host !== h) hello(); // a new host: make sure it knows this page
  });
  room.on(m => {
    if (!ours()) return;
    if (m.data.t === 'rr-cheer') addCheer(m.from, m.data.k, m.data.i);
    if (m.data.t !== 'rr-view' || host || (room.host && m.from !== room.host)) return;
    const raw = m.data.view as RaceRoomView, day = cleanDay(raw?.day);
    if (!day || typeof raw.v !== 'number') return;
    applyView({ host: m.from, day, v: raw.v, left: typeof raw.left === 'number' ? raw.left : undefined, gone: typeof raw.gone === 'number' ? raw.gone : undefined });
  });
}
export function leaveRaceRoom() {
  const room = getRoom();
  if (host) { host.handle(me, { t: 'rr-bye' }); host.stop(); host = null; }
  else room?.send({ t: 'rr-bye' }, room.host ?? undefined);
  setCurrentRoom(null);
  leaveRoom();
  set({ code: null, view: null, members: [], connected: false, cheers: [], won: null });
}
export function raceSend(d: Record<string, unknown> & { t: string }) {
  if (host) host.handle(me, d); else getRoom()?.send(d, getRoom()?.host ?? undefined);
}
export const sendSlip = (no: number, slip: Ticket[]) => raceSend({ t: 'rr-slip', no, slip });
export const isRaceHost = () => !!host;

let cheerId = 0, cheeredAt = 0;
function addCheer(from: string, k: unknown, i: unknown) {
  if (!Number.isInteger(k) || !CHEERS[k as number]) return;
  const c: Cheer = { id: ++cheerId, from, k: k as number, ...(Number.isInteger(i) && (i as number) >= 0 && (i as number) < 18 ? { i: i as number } : {}) };
  set({ cheers: [...local.cheers.slice(-11), c] });
  setTimeout(() => set({ cheers: local.cheers.filter(x => x.id !== c.id) }), 3200);
}
/** Cheer (one in 0.6 s): everybody in the room sees it. */
export function cheer(k: number, i?: number) {
  const now = Date.now();
  if (now - cheeredAt < 600) return;
  cheeredAt = now;
  getRoom()?.send({ t: 'rr-cheer', k, ...(i !== undefined ? { i } : {}) });
  addCheer(me, k, i);
}
