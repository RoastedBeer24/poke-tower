// Co-op mode: the host runs the shared run and every battle; the guest sends intents.
import { cleanMon } from '../../game/validMon';
import { turnTimer } from './turnTimer';
import { climbBattle } from '../../game/climbBattle';
import type { Mon, Run, RunOptions } from '../../game/types';
import { newRun, enterNode, resolveNode, afterBattle, nextStage, healParty, withRng, augmentBattle, type BattleContent, type NodeContent } from '../../game/run';
import { reachable } from '../../game/map';
import * as A from '../../game/augments/run';
import { markOrigin, runPlace } from '../../game/records';
import { centerLevelUp, centerTeachEgg, type CenterBonus } from '../../game/center';
import { makeWild } from '../../game/trainers';
import { shopPrice, sellPrice, itemDef } from '../../game/items';
import { eventDef } from '../../game/events';
import { miracleTrade } from '../../game/run';
import { useOn, equip } from '../../game/bag';
import { BattleController, type FeedEvent, type Action, type ControllerOutcome, type ControllerSave } from '../../game/battle/controller';
import { isFainted, type GrowthEvent } from '../../game/mon';
import { koSpecies } from '../../game/dex';
import { eul, eun, iga } from '../../game/battle/josa';
import { batch, rest } from './battleStream';
import type { RoomClient } from '../../net/room';
import { setMulti } from './store';

export const COOP_PARTY_MAX = 6;
export const COOP_BOX_MAX = 1;

export type CoopView =
  | { k: 'map' }
  | { k: 'node'; content: NodeContent }
  | { k: 'battle'; id: string; battle: BattleContent }
  | { k: 'rewards'; items: string[]; money: number }
  | { k: 'result'; text: string }
  | { k: 'stageclear'; name: string }
  | { k: 'end' };

export interface CoopState {
  run: Run;
  players: string[]; // [host, guest]
  view: CoopView;
  votes: Record<string, string>;
  ready: Record<string, boolean>;
  picks: Record<string, string | null>;
  notice: string;
  version: number;
  away?: string[]; // partners who left: 「혼자 계속」 decides without them until they send something again
}

export type CoopIntent =
  | { k: 'vote'; node: string }
  | { k: 'event'; choice: number; mon?: string }
  | { k: 'buy'; key: string; n?: number }
  | { k: 'sell'; key: string; n?: number }
  | { k: 'heal' }
  | { k: 'center-bonus'; kind: CenterBonus; mon: string; move?: string; replace?: number }
  | { k: 'trade'; mon: string }
  | { k: 'ready' }
  | { k: 'pick'; key: string | null }
  | { k: 'continue' }
  | { k: 'set-own'; party: Mon[]; box: Mon[] }
  | { k: 'use'; key: string; mon: string; extra?: string; mode?: 'use' | 'equip' }
  | { k: 'aug-pick'; key: string | null }
  | { k: 'aug-reroll'; slot: number }
  | { k: 'solo'; away: string };

export interface CoopSnapshot {
  state: CoopState;
  pendingBattle: BattleContent | null;
  pendingStageClear: boolean;
  battleSave?: ControllerSave | null; // the battle in progress, saved at the start of each turn
}
const saveKey = (code: string) => `pt:coop:${code}`;
export function saveCoop(code: string, snap: CoopSnapshot | null) {
  try {
    if (snap && snap.state.view.k !== 'end') localStorage.setItem(saveKey(code), JSON.stringify(snap));
    else localStorage.removeItem(saveKey(code));
  } catch {
    /* storage full or unavailable */
  }
}
export function loadCoop(code: string): CoopSnapshot | null {
  try {
    const snap = JSON.parse(localStorage.getItem(saveKey(code)) ?? 'null') as CoopSnapshot | null;
    A.cleanAugments(snap?.state?.run ?? undefined);
    return snap;
  } catch {
    return null;
  }
}

export const ownParty = (run: Run, me: string) => run.party.filter(m => m.owner === me);
export const ownBox = (run: Run, me: string) => run.box.filter(m => m.owner === me);

export class CoopHost {
  state: CoopState;
  room: RoomClient;
  ctl: BattleController | null = null;
  private off: () => void = () => undefined;
  stop() { this.off(); if (this.ctl) this.ctl.abandoned = true; this.ctl = null; } // its turn timer stops with it
  private battleSubs = new Set<(evs: FeedEvent[]) => void>();
  private thrower: string | null = null;
  onGrowth: ((events: GrowthEvent[]) => void) | null = null; // host's own growth prompts

  constructor(room: RoomClient, players: string[], options: RunOptions, seed: number, starters: Record<string, Mon[]>, saved?: CoopSnapshot) {
    this.room = room;
    if (saved) {
      this.state = saved.state;
      this.pendingBattle = saved.pendingBattle;
      this.pendingStageClear = saved.pendingStageClear;
      this.battleSave = saved.battleSave ?? null;
    } else {
      const host = players[0];
      const run = newRun(options, starters[host].map(m => ({ ...m, owner: host })), 'coop', seed);
      for (const p of players.slice(1)) run.party.push(...starters[p].map(m => ({ ...m, owner: p })));
      for (const m of run.party) markOrigin(m, '스타팅');
      run.bag.pokeball = 10;
      this.state = { run, players, view: { k: 'map' }, votes: {}, ready: {}, picks: {}, notice: '', version: 0 };
      if (options.augments) {
        A.initAugments(run, players);
        this.startAugPicks();
      }
    }
    this.off = room.on(m => {
      if (m.data.t === 'coop-intent') this.apply(m.from, m.data.intent as CoopIntent);
      if (m.data.t === 'battle-choose') this.battleChoose(m.from, m.data.slot as number, m.data.action as Action);
      if (m.data.t === 'coop-hello') this.publish();
      if (m.data.t === 'battle-ready' && m.data.id === this.battleId) {
        // A guest that (re)joins mid-battle gets everything that happened so far.
        const r = rest(this.battleLog, m.data.n);
        if (r) this.room.send({ t: 'battle-ev', id: this.battleId, ...r }, m.from);
        this.guestReady?.();
      }
    });
    // A battle interrupted by the host reloading starts over from its beginning.
    if (saved && this.state.view.k === 'battle') {
      const resume = this.battleSave;
      this.state.notice = resume ? '연결이 끊겨 중단된 턴부터 전투를 이어 간다.' : '연결이 끊겨 전투를 처음부터 다시 시작한다.';
      this.startBattle(this.state.view.battle, resume ?? undefined);
    }
    this.publish();
  }

  /** Everything needed to resume this game after the host reloads. */
  snapshot(): CoopSnapshot {
    return { state: this.state, pendingBattle: this.pendingBattle, pendingStageClear: this.pendingStageClear, battleSave: this.battleSave };
  }

  private startAugPicks() {
    const run = this.state.run;
    if (A.augMode(run)) withRng(run, rng => A.startPicks(rng, run));
  }
  /** Someone still choosing an augment: the map waits. */
  augPending() {
    const run = this.state.run;
    return A.augMode(run) && this.present().some(p => A.pendingPick(run, p));
  }

  get host() {
    return this.state.players[0];
  }
  get guest() {
    return this.state.players[1];
  }

  publish() {
    this.state.version++;
    // Guests keep what a new host would need to carry on (the rest of the snapshot rides along).
    this.room.send({ t: 'coop-state', state: this.state, snap: { pendingBattle: this.pendingBattle, pendingStageClear: this.pendingStageClear, battleSave: this.battleSave } });
    setMulti({ coop: structuredClone(this.state) });
    saveCoop(this.room.code, this.snapshot());
  }

  private both(flags: Record<string, unknown>) {
    return this.present().every(p => flags[p] !== undefined && flags[p] !== false);
  }
  /** The players whose choices count (a partner who left doesn't, once 「혼자 계속」 is pressed). */
  private present() { const away = this.state.away ?? []; return this.state.players.filter(p => !away.includes(p)); }
  private same(list: unknown[]) { return list.every(x => x === list[0]); }

  apply(from: string, it: CoopIntent) {
    const st = this.state;
    const run = st.run;
    if (!st.players.includes(from) || run.status !== 'active') return;
    if (st.away?.includes(from)) { st.away = st.away.filter(p => p !== from); if (!st.away.length) delete st.away; } // back
    switch (it.k) {
      case 'solo': {
        // The partner left: carry on alone. Whatever this player already chose now goes ahead.
        if (it.away === from || !st.players.includes(it.away)) return;
        st.away = [...new Set([...(st.away ?? []), it.away])];
        if (st.view.k === 'map' && st.votes[from]) { const node = st.votes[from]; delete st.votes[from]; this.apply(from, { k: 'vote', node }); return; }
        if (st.view.k === 'node' && st.view.content.type === 'event' && st.votes[from]) { const [c, mon] = st.votes[from].split(':'); delete st.votes[from]; this.apply(from, { k: 'event', choice: +c, ...(mon ? { mon } : {}) }); return; }
        if (st.view.k === 'node' && st.ready[from] && this.both(st.ready)) this.finishNode();
        else if (st.view.k === 'rewards' && this.both(st.picks)) this.afterRewards();
        break;
      }
      case 'aug-pick': {
        if (!A.pendingPick(run, from)) return;
        if (it.key) A.chooseAugment(run, from, it.key!);
        else A.skipPick(run, from);
        break;
      }
      case 'aug-reroll':
        withRng(run, rng => A.rerollSlot(rng, run, from, it.slot));
        break;
      case 'vote': {
        if (this.augPending()) return;
        if (st.view.k !== 'map' || ![...reachable(run.map, run.pos)].includes(it.node)) return;
        st.votes[from] = it.node;
        if (this.both(st.votes)) {
          const choices = this.present().map(p => st.votes[p]);
          const node = this.same(choices) ? choices[0] : withRng(run, rng => rng.pick(choices));
          st.notice = this.same(choices) ? '' : '의견이 갈려 무작위로 정해졌다!';
          st.votes = {};
          this.enter(node);
        }
        break;
      }
      case 'event': {
        if (st.view.k !== 'node' || st.view.content.type !== 'event') return;
        const choice = eventDef(st.view.content.event).choices[+it.choice];
        if (!choice || (choice.enabled && !choice.enabled(run))) return; // a stale, bad or unaffordable choice
        st.votes[from] = `${it.choice}:${it.mon ?? ''}`;
        if (this.both(st.votes)) {
          const picks = this.present().map(p => st.votes[p]);
          const chosen = this.same(picks) ? picks[0] : withRng(run, rng => rng.pick(picks));
          st.votes = {};
          const [c, monUid] = chosen.split(':');
          const ev = eventDef(st.view.content.event);
          if (!ev.choices[+c]) return; // a stale or bad choice: nothing happens
          const mon = run.party.find(m => m.uid === monUid);
          const res = withRng(run, rng => ev.choices[+c].run(run, rng, mon));
          if (res.gotMon) {
            const owner = mon?.owner ?? withRng(run, rng => rng.pick(st.players));
            this.place({ ...res.gotMon, owner });
          }
          if (res.growth?.length) this.sendGrowth(res.growth);
          if (res.battle) {
            withRng(run, rng => augmentBattle(run, rng, res.battle!));
            this.startBattle(res.battle);
            return;
          }
          if (res.next) {
            // The story goes on: the next step is another vote.
            const content: NodeContent = { type: 'event', event: res.next, intro: (this.same(picks) ? '' : '의견이 갈려 무작위로 정해졌다! ') + res.text };
            run.pending = { nodeId: run.pos!, kind: 'event', data: content };
            st.view = { k: 'node', content };
            break;
          }
          st.view = { k: 'result', text: (this.same(picks) ? '' : '의견이 갈려 무작위로 정해졌다! ') + res.text };
        }
        break;
      }
      case 'buy': {
        if (st.view.k !== 'node' || st.view.content.type !== 'shop' || !st.view.content.stock.includes(it.key)) return;
        const price = Math.round(shopPrice(it.key, run.options.ascension) * ((st.view.content.sale ?? []).includes(it.key) ? 0.5 : 1)); // the same sale as solo
        const n = Math.max(1, Math.min(99, Math.floor(Number(it.n) || 1)));
        if (run.money < price * n) return;
        run.money -= price * n;
        run.bag[it.key] = (run.bag[it.key] ?? 0) + n;
        break;
      }
      case 'sell': {
        if (st.view.k !== 'node' || st.view.content.type !== 'shop' || !run.bag[it.key]) return;
        if (itemDef(it.key).kind === 'key') return;
        const n = Math.max(1, Math.min(run.bag[it.key]!, Math.floor(Number(it.n) || 1)));
        run.money += sellPrice(it.key) * n;
        run.bag[it.key]! -= n;
        if (!run.bag[it.key]) delete run.bag[it.key];
        break;
      }
      case 'heal':
        if (st.view.k === 'node' && st.view.content.type === 'center' && !st.ready.healed) {
          healParty(run);
          st.ready.healed = true;
        }
        break;
      case 'center-bonus': {
        // Each player takes one visit bonus for one of their own Pokemon.
        if (st.view.k !== 'node' || st.view.content.type !== 'center') return;
        const c = st.view.content;
        const mon = run.party.find(m => m.uid === it.mon && m.owner === from);
        if (!mon || c.bonus?.[from]) return;
        if (it.kind === 'level') {
          const g = centerLevelUp(mon);
          c.bonus = { ...c.bonus, [from]: 'level' };
          if (g.length) this.sendGrowthTo(from, g);
        } else if (it.move && centerTeachEgg(mon, it.move, it.replace)) {
          c.bonus = { ...c.bonus, [from]: 'egg' };
        } else return;
        break;
      }
      case 'trade': {
        if (st.view.k !== 'node' || st.view.content.type !== 'trade' || st.ready[from]) return;
        const old = run.party.find(m => m.uid === it.mon && m.owner === from);
        if (!old) return;
        if (old.item) run.bag[old.item] = (run.bag[old.item] ?? 0) + 1;
        const got = miracleTrade(run, it.mon);
        if (got) {
          got.owner = from;
          st.notice = `${from}의 ${koSpecies(old.species)} → ${koSpecies(got.species)}`;
        }
        st.ready[from] = true;
        if (this.both(st.ready)) this.finishNode();
        break;
      }
      case 'ready':
        if (st.view.k !== 'node') return;
        st.ready[from] = true;
        if (this.both(st.ready)) this.finishNode();
        break;
      case 'pick': {
        if (st.view.k !== 'rewards' || st.picks[from] !== undefined) return;
        st.picks[from] = it.key;
        if (it.key && st.view.items.includes(it.key)) run.bag[it.key] = (run.bag[it.key] ?? 0) + 1;
        if (this.both(st.picks)) this.afterRewards();
        break;
      }
      case 'continue':
        if (st.view.k === 'result') this.finishNode();
        else if (st.view.k === 'stageclear') st.view = { k: 'map' };
        break;
      case 'set-own': {
        // Replace the sender's Pokemon (party order, EVs, items, moves) without touching the partner's.
        // Never during a battle (the battle writes back to the Pokemon it was built from); only Pokemon the sender has.
        if (st.view.k === 'battle' || this.ctl) return;
        const own = new Map([...run.party, ...run.box].filter(m => m.owner === from).map(m => [m.uid, m]));
        const fix = (list: Mon[], max: number, seen: Set<string>) => (Array.isArray(list) ? list : []).map(cleanMon).filter((m): m is Mon => !!m).filter(m => own.has(m.uid) && !seen.has(m.uid) && seen.add(m.uid)).slice(0, max).map(m => {
          const old = own.get(m.uid)!;
          // HP, status, level and exp stay the host's (a copy taken before a heal or a battle can't undo them).
          const keep = m.species === old.species ? { hp: old.hp, status: old.status } : {};
          return { ...m, ...keep, level: old.level, exp: old.exp, owner: from };
        });
        const seen = new Set<string>();
        const party = fix(it.party, COOP_PARTY_MAX, seen), box = fix(it.box, COOP_BOX_MAX, seen);
        if (!party.length) return;
        // Held items: ones taken off (or on released Pokemon) go back to the shared bag; new ones must come from it.
        const count = (ms: Mon[]) => { const c: Record<string, number> = {}; for (const m of ms) if (m.item) c[m.item] = (c[m.item] ?? 0) + 1; return c; };
        const before = count([...own.values()]), after = count([...party, ...box]);
        for (const [k, n] of Object.entries(before)) { const back = n - (after[k] ?? 0); if (back > 0) run.bag[k] = (run.bag[k] ?? 0) + back; }
        for (const m of [...party, ...box]) {
          if (!m.item) continue;
          const had = before[m.item] ?? 0;
          if (had > 0) { before[m.item] = had - 1; continue; }
          if (run.bag[m.item]) run.bag[m.item]--;
          else m.item = undefined;
        }
        run.party = [...run.party.filter(m => m.owner !== from), ...party];
        run.box = [...run.box.filter(m => m.owner !== from), ...box];
        break;
      }
      case 'use': {
        const mon = run.party.find(m => m.uid === it.mon && m.owner === from);
        if (!mon || !run.bag[it.key]) return;
        const res = it.mode === 'equip' ? equip(run, it.key, mon) : useOn(run, it.key, mon, it.extra);
        st.notice = res.text;
        if (res.growth?.length) this.sendGrowthTo(from, res.growth);
        break;
      }
    }
    this.publish();
  }

  private place(mon: Mon) {
    const run = this.state.run;
    const owner = mon.owner!;
    markOrigin(mon, `협동 · ${runPlace(run)}`);
    if (ownParty(run, owner).length < COOP_PARTY_MAX) run.party.push(mon);
    else if (ownBox(run, owner).length < COOP_BOX_MAX) run.box.push(mon);
    else this.state.notice = `${eun(koSpecies(mon.species))} 자리가 없어 놓아주었다.`;
  }

  private enter(nodeId: string) {
    const run = this.state.run;
    const content = enterNode(run, nodeId);
    this.state.ready = {};
    this.state.votes = {};
    if (content.type === 'battle') this.startBattle(content.battle);
    else this.state.view = { k: 'node', content };
  }

  private finishNode() {
    resolveNode(this.state.run);
    this.state.ready = {};
    this.state.votes = {};
    this.state.view = { k: 'map' };
  }

  // ---------------- battles ----------------
  /** Order the team so slot A holds the host's lead and slot B the guest's lead. */
  private battleTeam(): Mon[] {
    const run = this.state.run;
    const leads = this.state.players.map(p => run.party.find(m => m.owner === p && !isFainted(m))).filter(Boolean) as Mon[];
    return [...leads, ...run.party.filter(m => !leads.includes(m))];
  }

  private battleSave: ControllerSave | null = null;

  private startBattle(battle: BattleContent, resume?: ControllerSave) {
    const run = this.state.run;
    this.battleSave = resume ?? null;
    if (battle.kind === 'wild' && battle.wild && !battle.wild2) {
      const node = run.map.nodes[run.pos!];
      battle.wild2 = withRng(run, rng => makeWild(rng, node.biome, run.stage, node.row + 1, run.options, run.region));
    }
    // A resumed battle keeps the saved team order (team indexes must match the saved battle).
    if (!resume) run.party = this.battleTeam();
    this.ctl = new BattleController(climbBattle(run, battle, { coop: true, resume }));
    this.ctl.bag.p1 = run.bag;
    (globalThis as unknown as { __battle?: BattleController }).__battle = this.ctl; // for error reports
    const id = Math.random().toString(36).slice(2);
    this.battleLog = [];
    this.state.view = { k: 'battle', id, battle };
    this.thrower = null;
    const ctl = this.ctl;
    ctl.on((side, evs) => {
      if (side !== 'p1' || ctl !== this.ctl) return;
      const out = evs.map(e => (e.t === 'request' && e.req ? { ...e, req: { ...e.req, owners: this.owners(e.req.slots) } } : e));
      this.room.send({ t: 'battle-ev', id, ...batch(this.battleLog, out) });
      this.battleSubs.forEach(s => s(out));
      for (const e of out) if (e.t === 'end') this.endBattle(battle, e.outcome);
      // Save point at the start of every turn so a host reload continues from here.
      if (ctl === this.ctl && !ctl.done && out.some(e => e.t === 'request' && e.req)) {
        this.battleSave = ctl.snapshot();
        saveCoop(this.room.code, this.snapshot());
        this.room.send({ t: 'coop-save', battleSave: this.battleSave });
      }
    });
    // Start once the guest's battle screen is listening (or after a timeout if they are away).
    this.battleId = id;
    let started = false;
    const go = () => {
      if (started || ctl !== this.ctl) return;
      started = true;
      ctl.start();
      turnTimer(ctl);
    };
    this.guestReady = go;
    setTimeout(go, 4000);
  }

  /** Who picks for each active slot: the owner of the Pokemon in it, or the partner if the owner has nobody left. */
  owners(slots: number[]): Record<number, string> {
    const ctl = this.ctl!;
    const side = ctl.s.side('p1');
    const out: Record<number, string> = {};
    const hasBench = (p: string) => side.pokemon.some(x => !x.fainted && !x.isActive && ctl.cfg.p1[ctl.s.monIndex(x)].owner === p);
    const hasAny = (p: string) => side.pokemon.some(x => !x.fainted && ctl.cfg.p1[ctl.s.monIndex(x)].owner === p);
    for (const slot of slots) {
      const active = side.active[slot];
      const owner = active ? ctl.cfg.p1[ctl.s.monIndex(active)]?.owner ?? this.host : this.state.players[slot] ?? this.host;
      const partner = this.state.players.find(p => p !== owner) ?? owner;
      const forced = !!(ctl.s.request('p1') as { forceSwitch?: boolean[] } | null)?.forceSwitch;
      if (forced) out[slot] = hasBench(owner) ? owner : partner;
      else out[slot] = hasAny(owner) || !hasAny(partner) ? owner : partner;
    }
    return out;
  }

  private battleId = '';
  private battleLog: FeedEvent[] = [];
  private guestReady: (() => void) | null = null;

  /** The host's own battle screen: what the battle has shown so far first (it may open late, after the floor sign, or
   *  again after a reconnect), then the live events in order. */
  subscribeBattle(cb: (evs: FeedEvent[]) => void) {
    let live = true, caught = false;
    const past = [...this.battleLog];
    const held: FeedEvent[][] = [];
    const sub = (evs: FeedEvent[]) => { if (caught) cb(evs); else held.push(evs); };
    this.battleSubs.add(sub);
    // Next tick: a screen that unsubscribes at once (React's dev double mount) gets nothing twice.
    queueMicrotask(() => {
      if (!live) return;
      caught = true;
      if (past.length) cb(past);
      for (const evs of held) cb(evs);
    });
    return () => { live = false; this.battleSubs.delete(sub); };
  }

  battleChoose(from: string, slot: number, action: Action) {
    const ctl = this.ctl;
    if (!ctl || ctl.done) return;
    const req = ctl.requestFor('p1');
    if (!req) return;
    if (this.owners([slot])[slot] !== from) return;
    if (action.kind === 'ball') this.thrower = from;
    ctl.choose('p1', slot, action);
  }

  private endBattle(battle: BattleContent, o: ControllerOutcome) {
    const run = this.state.run;
    const enemy = battle.wild ? [battle.wild, ...(battle.wild2 ? [battle.wild2] : [])] : battle.trainer!.team;
    const outcome = {
      won: o.winner === 'p1' || !!o.caught,
      fled: o.fled,
      caught: o.caught ? enemy[o.caught.index] : undefined,
      defeated: o.defeated.filter(d => d.side === 'p2').map(d => ({ species: enemy[d.index].species, level: enemy[d.index].level })),
      participants: o.participants.filter(p => p.side === 'p1').map(p => run.party[p.index]?.uid).filter(Boolean),
      kos: (o.kos ?? []).filter(k => k.side === 'p1').map(k => run.party[k.index]?.uid).filter(Boolean),
    };
    this.ctl = null;
    this.battleSave = null;
    const res = afterBattle(run, battle, outcome);
    if (outcome.caught) {
      const owner = this.thrower ?? this.room.me; // (not saved: after a reload or takeover the one playing on)
      const mon = { ...outcome.caught, owner };
      this.place(mon);
      this.state.notice = `${iga(owner)} ${eul(koSpecies(outcome.caught.species))} 잡았다!`;
    }
    this.sendGrowth(res.growth);
    if (res.gameOver) {
      this.state.view = { k: 'end' };
      this.publish();
      return;
    }
    this.pendingBattle = battle;
    this.pendingStageClear = res.stageClear || (battle.kind === 'boss' && outcome.won);
    if (res.rewards.length || res.money) {
      this.state.picks = {};
      this.state.view = { k: 'rewards', items: res.rewards, money: res.money };
    } else this.afterRewards();
    this.publish();
  }
  private pendingBattle: BattleContent | null = null;
  private pendingStageClear = false;

  private afterRewards() {
    const battle = this.pendingBattle;
    this.state.picks = {};
    if (battle?.queue?.length) {
      this.startBattle({ ...battle, trainer: battle.queue[0], queue: battle.queue.slice(1) });
      return;
    }
    if (this.pendingStageClear) {
      const name = this.state.run.stage === 9 ? '사천왕' : battle?.trainer?.name ?? '';
      resolveNode(this.state.run);
      const more = nextStage(this.state.run);
      if (more) this.startAugPicks();
      this.state.view = more ? { k: 'stageclear', name } : { k: 'end' };
      this.pendingStageClear = false;
      return;
    }
    this.finishNode();
  }

  private sendGrowth(events: GrowthEvent[]) {
    const run = this.state.run;
    for (const p of this.state.players) {
      const mine = events.filter(e => run.party.find(m => m.uid === e.mon)?.owner === p);
      if (mine.length) this.sendGrowthTo(p, mine);
    }
  }
  private sendGrowthTo(player: string, events: GrowthEvent[]) {
    if (player === this.room.me) this.onGrowth?.(events); // the one running the host (after a takeover, not players[0])
    else this.room.send({ t: 'coop-growth', events }, player);
  }
}
