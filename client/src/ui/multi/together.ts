// 아스달 함께 걷기: two players online walk 아스달 together. Talk to another player → 함께 걷기 → once they accept you are
// partners (until one leaves or goes offline). When an ordinary trainer spots one of you while the other stands on the
// same map, both fight as one team: a doubles battle, three Pokemon each from your own adventure parties, against the
// trainer's team. The one the trainer spotted runs the battle (like 배틀하우스 with a friend); each player picks for
// their own Pokemon. Afterwards each save takes its own result: HP, experience, prize money, the trainer beaten.
// Messages ride the room the town already uses (your room, or the presence room), addressed to the partner.
import { useSyncExternalStore } from 'react';
import type { Meta, Mon } from '../../game/types';
import { watchPresence, type RoomClient } from '../../net/room';
import { BattleController, type Action, type FeedEvent, type ControllerOutcome } from '../../game/battle/controller';
import { createMon, expYield } from '../../game/mon';
import { specMeta } from '../../game/dex';
import { fieldWeather, type Weather } from '../../game/weather';
import { addMoney, prize, won as wonText } from '../../game/asdalBag';
import { turnTimer } from './turnTimer';

export interface TgTrainer { id: string; name: string; title: string; sprite: string; team: [string, number][]; skill?: number }
export interface TgBattle {
  id: string;
  host: string;
  guest: string;
  names: Record<string, string>;
  trainer: TgTrainer;
  arena?: string;
  weather?: Weather | null;
  team: Mon[];   // both sides in battle order (owner set): host 1, guest 1, host 2, guest 2...
  foe: Mon[];
}
/** What a player's save takes from a finished battle: their own Pokemon's HP and status, and who fought. */
export interface TgFinal { id: string; won: boolean; mons: { owner: string; uid: string; hp: number; status: string; fought: boolean }[] }

interface Local { partner: { id: string; name: string } | null; battle: TgBattle | null; final: TgFinal | null }
let local: Local = { partner: null, battle: null, final: null };
const subs = new Set<() => void>();
const set = (p: Partial<Local>) => { local = { ...local, ...p }; watchPresence(!!local.partner); subs.forEach(s => s()); };
export const useTogether = <T,>(sel: (s: Local) => T): T => useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => sel(local));
export const partner = () => local.partner;
export const currentBattle = () => local.battle;
export const currentFinal = () => local.final;

let room: RoomClient | null = null;
let ctl: BattleController | null = null;
let log: FeedEvent[] = [];
let localSub: ((evs: FeedEvent[]) => void) | null = null;
let pendingCall: { id: string; resolve: (team: Mon[] | null) => void } | null = null;
const send = (d: Record<string, unknown> & { t: string }, to?: string) => room?.send({ ...d, to }, to);

/** Up to three healthy Pokemon of a player's adventure party, in party order. */
export const tgTeam = (meta: Meta, me: string): Mon[] =>
  (meta.storage?.mons ?? []).slice(0, 6).filter(m => m.hp > 0).slice(0, 3).map(m => ({ ...structuredClone(m), owner: me }));

type Hooks = { invited: (from: string, name: string) => void; called: (b: { id: string; from: string }) => Mon[] | null; started: () => void };
let hooks: Hooks | null = null;
let offRoom: (() => void) | null = null;

/**
 * The town's room; its messages addressed to this player drive pairing and shared battles. The subscription outlives
 * the town screen (a battle goes on in its own screen); the town only lends its hooks while it is open.
 */
export function bindTogether(r: RoomClient | null, h: Hooks) {
  hooks = h;
  if (r !== room) {
    offRoom?.();
    room = r;
    offRoom = r ? r.on(m => handle(r, m.from, m.data as Record<string, unknown> & { t: string; to?: string })) : null;
  }
  return () => { if (hooks === h) hooks = null; };
}

function handle(r: RoomClient, from: string, d: Record<string, unknown> & { t: string; to?: string }) {
  if (!d.t.startsWith('tg-') || (d.to && d.to !== r.me)) return;
  switch (d.t) {
    case 'tg-invite': hooks?.invited(from, String(d.name ?? from)); break;
    case 'tg-accept': set({ partner: { id: from, name: String(d.name ?? from) } }); break;
    case 'tg-leave': if (local.partner?.id === from) set({ partner: null }); break;
    // The partner's trainer spotted them: answer with my team (null: I can't fight now, they fight alone).
    case 'tg-call': if (local.partner?.id === from) send({ t: 'tg-team', id: d.id, team: (!local.battle && hooks?.called({ id: String(d.id), from })) || null }, from); break;
    case 'tg-team': if (pendingCall && pendingCall.id === d.id) { pendingCall.resolve((d.team as Mon[] | null) ?? null); pendingCall = null; } break;
    case 'tg-start': set({ battle: d.battle as TgBattle, final: null }); hooks?.started(); break;
    case 'tg-ev': if (local.battle && d.id === local.battle.id && !ctl) localSub?.(d.evs as FeedEvent[]); break;
    case 'tg-replay': if (ctl && local.battle?.id === d.id) send({ t: 'tg-log', id: d.id, evs: log }, from); break;
    case 'tg-log': if (local.battle && d.id === local.battle.id && !ctl) replayed?.(d.evs as FeedEvent[]); break;
    case 'tg-choose': {
      if (!ctl || d.id !== local.battle?.id || !ctl.requestFor('p1')) return;
      const slot = d.slot as number;
      if (owners([slot])[slot] !== from) return;
      ctl.choose('p1', slot, d.action as Action);
      break;
    }
    case 'tg-final': if (local.battle && (d.final as TgFinal).id === local.battle.id) set({ final: d.final as TgFinal }); break;
  }
}
let replayed: ((evs: FeedEvent[]) => void) | null = null;

export function invite(to: string, myName: string) { send({ t: 'tg-invite', name: myName }, to); }
export function accept(from: string, fromName: string, myName: string) { set({ partner: { id: from, name: fromName } }); send({ t: 'tg-accept', name: myName }, from); }
export function leave() { if (local.partner) send({ t: 'tg-leave' }, local.partner.id); set({ partner: null }); }

/** Who picks for each active slot: the owner of the Pokemon in it, or the partner when the owner has nobody left. */
function owners(slots: number[]): Record<number, string> {
  const b = local.battle!, c = ctl!;
  const side = c.s.side('p1');
  const ownerOf = (p: (typeof side.pokemon)[number]) => c.cfg.p1[c.s.monIndex(p)]?.owner ?? b.host;
  const has = (who: string, bench: boolean) => side.pokemon.some(x => !x.fainted && (!bench || !x.isActive) && ownerOf(x) === who);
  const forced = !!(c.s.request('p1') as { forceSwitch?: boolean[] } | null)?.forceSwitch;
  const out: Record<number, string> = {};
  for (const slot of slots) {
    const active = side.active[slot];
    const owner = active ? ownerOf(active) : slot === 0 ? b.host : b.guest;
    const other = owner === b.host ? b.guest : b.host;
    out[slot] = forced ? (has(owner, true) ? owner : other) : has(owner, false) || !has(other, false) ? owner : other;
  }
  return out;
}

/**
 * The trainer spotted me while my partner is on this map: ask them for their team and, if they answer in time, run the
 * battle here. Resolves false when it has to be fought alone after all.
 */
export async function callPartner(me: string, myName: string, mine: Mon[], trainer: TgTrainer, arena: string | undefined, weather: Weather | null | undefined): Promise<boolean> {
  const p = local.partner;
  if (!p || !room || local.battle) return false;
  const id = Math.random().toString(36).slice(2, 10);
  const theirs = await new Promise<Mon[] | null>(resolve => {
    pendingCall = { id, resolve };
    send({ t: 'tg-call', id }, p.id);
    setTimeout(() => { if (pendingCall?.id === id) { pendingCall = null; resolve(null); } }, 4000);
  });
  if (!theirs?.length) return false;
  const a = mine.map(m => ({ ...m, owner: me })), b = theirs.map(m => ({ ...m, owner: p.id }));
  const team: Mon[] = [];
  for (let i = 0; i < 3; i++) { if (a[i]) team.push(a[i]); if (b[i]) team.push(b[i]); }
  const battle: TgBattle = { id, host: me, guest: p.id, names: { [me]: myName, [p.id]: p.name }, trainer, arena, weather, team,
    foe: trainer.team.map(([sp, lv]) => createMon(sp, { level: lv })) };
  log = [];
  set({ battle, final: null });
  send({ t: 'tg-start', battle }, p.id);
  const c = new BattleController({
    p1: battle.team.map(m => structuredClone(m)), p2: battle.foe.map(m => structuredClone(m)), kind: 'trainer', doubles: true,
    gimmicks: { mega: false, z: false, dmax: false, tera: false }, enemyGimmicks: false,
    ai: { p2: trainer.skill ?? 2 }, trainers: { p2: { name: trainer.name, title: trainer.title, sprite: trainer.sprite } },
    install: fieldWeather(weather),
  });
  ctl = c;
  c.on((side, evs) => {
    if (side !== 'p1' || c !== ctl) return;
    const out = evs.map(e => (e.t === 'request' && e.req ? { ...e, req: { ...e.req, owners: owners(e.req.slots) } } : e));
    log.push(...out);
    send({ t: 'tg-ev', id, evs: out }, p.id);
    localSub?.(out);
    for (const e of out) if (e.t === 'end') finishHost(e.outcome);
  });
  setTimeout(() => c.start(), 1500);
  turnTimer(c);
  return true;
}

function finishHost(o: ControllerOutcome) {
  const b = local.battle, c = ctl;
  if (!b || !c) return;
  const fought = new Set(o.participants.filter(x => x.side === 'p1').map(x => x.index));
  const side = c.s.side('p1');
  const final: TgFinal = { id: b.id, won: o.winner === 'p1', mons: b.team.map((m, i) => {
    const sim = side.pokemon.find(x => c.s.monIndex(x) === i);
    return { owner: m.owner!, uid: m.uid, hp: sim ? (sim.fainted ? 0 : sim.hp) : m.hp, status: sim?.status ?? '', fought: fought.has(i) };
  }) };
  ctl = null;
  send({ t: 'tg-final', final }, b.guest);
  set({ final });
}

/** This player's view of the shared battle (host: the local controller; guest: the host's events, caught up first). */
export function tgSubscribe(cb: (evs: FeedEvent[]) => void): () => void {
  localSub = cb;
  if (ctl) { cb(log); return () => { localSub = null; }; }
  let got = false;
  const queued: FeedEvent[][] = [];
  localSub = evs => { if (got) cb(evs); else queued.push(evs); };
  replayed = evs => { if (got) return; got = true; cb(evs); };
  const b = local.battle;
  if (b) send({ t: 'tg-replay', id: b.id }, b.host);
  // No log yet (the battle has not started): take what comes.
  setTimeout(() => { if (!got) { got = true; for (const q of queued) cb(q); } }, 1200);
  return () => { localSub = null; replayed = null; };
}
export function tgChoose(slot: number, action: Action) {
  const b = local.battle;
  if (!b || !room) return;
  if (ctl) { if (owners([slot])[slot] === room.me && ctl.requestFor('p1')) ctl.choose('p1', slot, action); return; }
  send({ t: 'tg-choose', id: b.id, slot, action }, b.host);
}
export function tgDone() { set({ battle: null, final: null }); }

/** What a won shared battle pays each player: this much exp for each of their Pokemon that fought, and the prize. */
export function tgPay(b: TgBattle): { exp: number; money: number } {
  return { exp: b.foe.reduce((n, x) => n + expYield(specMeta(x.species).baseExp, x.level, true), 0), money: prize(b.foe.map(x => x.level), false) };
}

/** Apply a finished shared battle to my save: my Pokemon's HP/status, experience for mine that fought, the prize. */
export function tgApply(meta: Meta, me: string, b: TgBattle, f: TgFinal, giveExp: (meta: Meta, fought: Set<string | undefined>, amount: number, notes: string[]) => void, notes: string[]) {
  const box = meta.storage?.mons ?? [];
  for (const r of f.mons) {
    if (r.owner !== me) continue;
    const m = box.find(x => x.uid === r.uid);
    if (m) { m.hp = r.hp; m.status = r.status; }
  }
  if (!f.won) return;
  const { exp: amount, money: p } = tgPay(b);
  giveExp(meta, new Set(f.mons.filter(r => r.owner === me && r.fought).map(r => r.uid)), amount, notes);
  addMoney(meta, p);
  notes.push(`상금으로 ${wonText(p)}을 받았다.`);
  (meta.asdal ??= {}).flags = [...new Set([...(meta.asdal.flags ?? []), `t:${b.trainer.id}`])];
}
