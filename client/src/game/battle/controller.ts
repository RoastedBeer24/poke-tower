import { queenShielded } from './custom';
import { trainerLines } from './lines';
import { BattleSession, type SlotChoice, type SideId, type BattleConfig } from './engine';
import type { AugmentSides } from '../augments/battle';
import { chooseAI, type AiStyle } from './ai';
import { parseLog, type BEvent } from './text';
import type { Mon, Gimmick } from '../types';
import { Rng } from '../rng';
import { koSpecies, species } from '../dex';
import { itemDef, itemName } from '../items';
import { eun, eul, iga, gwa } from './josa';
import { installWildEscape } from './wildEscape';
import { emptySeen, noteSeen, type Seen, type KnownEvent } from './known';

/** Extra events for things that happen outside the simulator. */
/** Told when `BattleController.safely` had to recover from a simulator error: 'auto' = legal choices were
 * picked and the battle went on, 'judged' = it was ended by the HP left. The UI sends a bug report from it
 * (`ui/components/Report.tsx`); game code stays free of UI imports. */
export type RecoverHook = (info: { stage: 'auto' | 'judged'; error: unknown; ctl: BattleController }) => void;
let recoverHook: RecoverHook | null = null;
export const onBattleRecover = (f: RecoverHook | null) => { recoverHook = f; };

export type FeedEvent =
  | BEvent
  | { t: 'ball'; shakes: number; caught: boolean; key?: string; slot?: number }
  | { t: 'trainer'; side: SideId; show: boolean }
  | { t: 'request'; req: SideRequest | null }
  | { t: 'end'; outcome: ControllerOutcome }
  | KnownEvent; // a resumed battle: what this side had seen before the save (known.ts)

export interface SideRequest {
  forceSwitch?: boolean[];
  /** Revival Blessing: the forced "switch" picks a fainted Pokemon to bring back (it stays on the bench). */
  revive?: boolean;
  active?: {
    moves: { id: string; pp: number; maxpp: number; disabled?: boolean; target?: string }[];
    canMegaEvo?: boolean;
    canUltraBurst?: boolean;
    canZMove?: ({ move: string } | null)[];
    canDynamax?: boolean;
    maxMoves?: { maxMoves: { move: string; disabled?: boolean }[] };
    canTerastallize?: string;
    trapped?: boolean;
  }[];
  slots: number[]; // active slots that still need a choice
  /** Per active slot: foe slots it can't choose as a single target (여왕의광채, custom.ts queenShielded). Sent with the
   *  request, so the target picker of a remote player (PvP, co-op, rooms) leaves them out too. */
  noTarget?: number[][];
  owners?: Record<number, string>; // co-op: which player controls each slot
  /** chosen: another slot of this side is already sending this one in (doubles). */
  team: { index: number; hp: number; maxhp: number; fainted: boolean; active: boolean; status: string; chosen?: boolean; inSlot?: boolean }[];
}

export type Action = SlotChoice | { kind: 'item'; key: string; target: number } | { kind: 'ball'; key: string; target?: number } | { kind: 'flee' };

export interface TrainerInfo {
  name: string;
  title: string;
  sprite: string;
  /** Profile picture for the gimmick band: a player's avatar, or 'npc:<name>' for a character with their own bust.
   *  '' = a player without one (the trainer sprite is used, never a look-alike bust). */
  avatar?: string;
  augments?: string[]; // Augment Climb: shown as icons in battle
  boss?: boolean; // a VS splash before the battle
  intro?: string; // said when the battle starts / when they lose (else from game/battle/lines.ts)
  lose?: string;
  last?: string; // said once when they send out their last Pokemon (the final boss)
}

export interface ControllerConfig {
  p1: Mon[];
  p2: Mon[];
  kind: 'wild' | 'trainer' | 'pvp';
  doubles?: boolean;
  gimmicks: Record<Gimmick, boolean>;
  enemyGimmicks?: boolean;
  ai: { p1?: number; p2?: number }; // AI skill per side; absent = human
  aiStyle?: { p1?: AiStyle; p2?: AiStyle };
  trainers?: { p1?: TrainerInfo; p2?: TrainerInfo }; // shown as the opponent of the other side
  seed?: number;
  augments?: AugmentSides;
  /** 완전 운빨 대전 rules for one-Pokemon moves and abilities (battle/luckFormat.ts). */
  luck?: boolean;
  canForfeit?: boolean; // battle facilities: the player may give up a trainer battle (counts as a loss)
  resume?: ControllerSave; // continue a battle saved mid-way
  /** Multi battles: an AI partner on the human side controls the Pokemon with this owner. */
  allyAi?: { owner: string; skill: number; style?: AiStyle };
  install?: BattleConfig['install'];
  /** A wild Pokemon that runs away after this many turns (the roaming beasts). */
  wildFlees?: number;
  /** Healing items an AI trainer may use (gym leaders, bosses: I4): how many 고급상처약 per side. */
  aiPotions?: Partial<Record<SideId, number>>;
  /** An AI side whose view is still sent to the listeners (배틀 토토's spectators: both sides AI, one seen). Only what is
   *  shown changes, never a choice or a roll. */
  watch?: SideId;
}

/** A battle in progress, saved at the start of a turn. */
export interface ControllerSave {
  sim: object;
  rng: number;
  participants: string[];
  kos: { side: SideId; index: number }[];
  lastMover: Partial<Record<SideId, number>>;
  dmg?: Record<string, number>;
  dmgHp?: Record<string, number>;
  bigHit?: BigHit | null;
  /** What each side had seen (a foe's revealed ability, items, moves...), shown again after a resume. */
  seen?: Partial<Record<SideId, Seen>>;
  /** Last known HP fractions (the damage tally goes on from them), potions the AI has left, trainers who already said
   *  their last-Pokemon line, turns played (a roaming beast bolts after a few). */
  hpFrac?: Record<string, number>;
  aiPotions?: Partial<Record<SideId, number>>;
  lastSaid?: SideId[];
  turns?: number;
  lastMove?: Partial<Record<SideId, string>>;
}

export interface ControllerOutcome {
  winner: SideId | null;
  fled: boolean;
  caught?: { index: number; side: SideId };
  defeated: { side: SideId; index: number }[];
  participants: { side: SideId; index: number }[];
  kos?: { side: SideId; index: number }[]; // who landed each knockout (last mover on the other side)
  dmg?: { side: SideId; index: number; pct: number; hp: number }[]; // direct damage dealt: % of the targets' max HP, and HP
  bigHit?: BigHit; // the hardest single hit of the battle
}
export interface BigHit { side: SideId; index: number; move: string; pct: number; target: { side: SideId; index: number } }

type Listener = (side: SideId, ev: FeedEvent[]) => void;

/** Reorder the opening send-outs so the opponent's come first (with their trainer's line), then yours. */
function foeFirst(evs: FeedEvent[], foe: SideId): FeedEvent[] {
  // Only the send-outs trade places (each run of switch events, the foe's first); what follows them (entry abilities,
  // augments like 투지 and their boosts) stays after both, or your own send-out would come later and wipe those boosts.
  const out = [...evs];
  for (let i = 0; i < out.length;) {
    if (out[i].t !== 'switch') { i++; continue; }
    let j = i;
    while (j < out.length && out[j].t === 'switch') j++;
    const run = out.slice(i, j);
    out.splice(i, j - i, ...run.filter(e => (e as { side: SideId }).side === foe), ...run.filter(e => (e as { side: SideId }).side !== foe));
    i = j;
  }
  return out;
}

/** Runs one battle: the simulator, AI sides, items and balls, and produces per-side event feeds. */
export class BattleController {
  s: BattleSession;
  cfg: ControllerConfig;
  rng: Rng;
  private listeners = new Set<Listener>();
  private pending: Record<SideId, Map<number, Action>> = { p1: new Map(), p2: new Map() };
  private participants = new Set<string>();
  private lastMover: Partial<Record<SideId, number>> = {};
  private kos: { side: SideId; index: number }[] = [];
  private lastSaid = new Set<SideId>();
  private sentOut = false;
  private forfeit: SideId | null = null;
  /** Set when the simulator broke beyond repair: the side with more HP left is judged the winner. */
  private judged: SideId | null | undefined = undefined;
  private dmg: Record<string, number> = {}; // "p1:0" -> % of max HP dealt
  private dmgHp: Record<string, number> = {}; // "p1:0" -> HP dealt
  private bigHit: BigHit | null = null;
  private seen: Record<SideId, Seen> = { p1: emptySeen(), p2: emptySeen() };
  private hpFrac: Record<string, number> = {}; // "p2:1" -> last known HP fraction
  /** Who stands in each active slot as of the last log line read (to name Ally Switch's partner). */
  private pos: Record<SideId, number[]> = { p1: [], p2: [] };
  /** Illusion: a disguised Zoroark is logged under the name of the Pokemon it copies ("p2a" -> shown and real index). */
  private disguise: Record<string, { shown: number; real: number }> = {};
  private lastMove: Partial<Record<SideId, string>> = {};
  private caught?: { index: number; side: SideId };
  private caughtBall?: string;
  private fled = false;
  private allyRetry = false;
  /** The partner's slot was refused more than once this turn: what it tries next. */
  private allyQueue: SlotChoice[] | null = null;
  private turns = 0;
  done = false;
  /** Left behind by a host that stopped hosting (a takeover): its timers stop and it sends nothing more. */
  abandoned = false;
  outcome?: ControllerOutcome;
  bag: Record<SideId, Record<string, number> | undefined> = { p1: undefined, p2: undefined };

  constructor(cfg: ControllerConfig) {
    this.cfg = cfg;
    this.rng = new Rng(cfg.seed);
    const save = cfg.resume;
    if (save) {
      this.rng.state = save.rng;
      for (const p of save.participants) this.participants.add(p);
      this.kos = [...save.kos];
      this.dmg = { ...(save.dmg ?? {}) };
      this.dmgHp = { ...(save.dmgHp ?? {}) };
      this.bigHit = save.bigHit ?? null;
      for (const sd of ['p1', 'p2'] as const) if (save.seen?.[sd]) this.seen[sd] = structuredClone(save.seen[sd]!);
      this.lastMover = { ...save.lastMover };
      this.hpFrac = { ...(save.hpFrac ?? {}) };
      if (save.aiPotions) this.cfg.aiPotions = { ...save.aiPotions };
      for (const sd of save.lastSaid ?? []) this.lastSaid.add(sd);
      this.turns = save.turns ?? 0;
      this.lastMove = { ...(save.lastMove ?? {}) };
    }
    this.s = new BattleSession({
      player: cfg.p1,
      enemy: cfg.p2,
      gimmicks: cfg.gimmicks,
      enemyGimmicks: cfg.enemyGimmicks,
      // (A resumed battle has its simulator seed in the save: drawing one would shift every AI roll after a reload.)
      seed: save ? 0 : this.rng.int(1, 2 ** 30),
      kind: cfg.kind,
      doubles: cfg.doubles,
      augments: cfg.augments,
      luck: cfg.luck,
      // A lone wild Pokemon (no partner on either side): Roar, Dragon Tail and Teleport end the battle, as in the games.
      install: cfg.kind === 'wild' && !cfg.doubles ? (b, idx) => { cfg.install?.(b, idx); installWildEscape(b); } : cfg.install,
    }, save?.sim);
    for (const sd of ['p1', 'p2'] as const) this.pos[sd] = this.s.side(sd).active.map(p => (p ? this.s.monIndex(p) : -1));
    // A battle saved while an Illusion holds: the disguise is still on.
    for (const sd of this.s.battle.sides) sd.active.forEach((p, i) => {
      const ill = p && (p as unknown as { illusion?: typeof p | null }).illusion;
      if (ill) this.disguise[sd.id + 'abc'[i]] = { shown: this.s.monIndex(ill), real: this.s.monIndex(p) };
    });
  }

  /**
   * The log lines with a disguised Zoroark named as itself, to count what each Pokemon did (experience, knockouts,
   * damage); the display keeps the disguise. A disguise ends with the |replace| that breaks it, or when another Pokemon
   * comes into the slot; while it still holds at the end of these lines, the simulator says who is really there.
   */
  private unmask(lines: string[]): string[] {
    return lines.map((l, k) => {
      const sw = /^\|(switch|drag|replace)\|(p[12])([a-c]): m(\d+)/.exec(l);
      if (sw) {
        const slot = sw[2] + sw[3], shown = +sw[4];
        delete this.disguise[slot];
        if (sw[1] === 'replace') return l;
        // (A |split| line pair repeats the same switch: look past its twin.)
        const next = lines.slice(lines[k - 1]?.startsWith('|split|') ? k + 2 : k + 1).find(x => x.startsWith(`|switch|${slot}: `) || x.startsWith(`|drag|${slot}: `) || x.startsWith(`|replace|${slot}: `));
        let real = shown;
        if (next?.startsWith('|replace|')) real = +/: m(\d+)/.exec(next)![1];
        else if (!next) {
          const p = this.s.side(sw[2] as SideId).active[sw[3].charCodeAt(0) - 97];
          const ill = p && (p as unknown as { illusion?: typeof p | null }).illusion;
          if (p && ill && this.s.monIndex(ill) === shown) real = this.s.monIndex(p);
        }
        if (real !== shown) this.disguise[slot] = { shown, real };
      }
      return l.replace(/\b(p[12][a-c]): m(\d+)/g, (all, slot: string, i: string) => (this.disguise[slot]?.shown === +i ? `${slot}: m${this.disguise[slot].real}` : all));
    });
  }

  /** Save point for a reload: call when a side is asked for its next choice. */
  snapshot(): ControllerSave {
    return { sim: this.s.snapshot(), rng: this.rng.state, participants: [...this.participants], kos: [...this.kos], lastMover: { ...this.lastMover }, dmg: { ...this.dmg }, dmgHp: { ...this.dmgHp }, bigHit: this.bigHit, seen: structuredClone(this.seen),
      hpFrac: { ...this.hpFrac }, ...(this.cfg.aiPotions ? { aiPotions: { ...this.cfg.aiPotions } } : {}), lastSaid: [...this.lastSaid], turns: this.turns, lastMove: { ...this.lastMove } };
  }

  /** After a resume, show the field as it is now (who is out, their HP, status, boosts, weather). */
  private resumeLines(): string[] {
    const b = this.s.battle;
    const lines: string[] = [];
    for (const sd of b.sides) {
      sd.active.forEach((p, i) => {
        if (!p || p.fainted) return;
        // A Zoroark whose Illusion holds is shown as the Pokemon it copies, as it was before the save.
        const shown = (p as unknown as { illusion?: typeof p | null }).illusion ?? p;
        const id = `${sd.id}${'abc'[i]}: ${shown.name}`;
        lines.push(`|switch|${id}|${shown.species.name}, L${shown.level}|${p.hp}/${p.maxhp}${p.status ? ' ' + p.status : ''}`);
        for (const [st, n] of Object.entries(p.boosts)) if (n) lines.push(`|${n > 0 ? '-boost' : '-unboost'}|${id}|${st}|${Math.abs(n)}`);
      });
    }
    const w = b.field.weather;
    if (w) lines.push(`|-weather|${b.dex.conditions.get(w).name}`);
    return lines;
  }

  /** Pokemon switched in during these log lines that came in behind a substitute nobody announced: Baton Pass copies
   *  the volatile without a `-start` line (Shed Tail does announce it). Read off the lines that follow the switch, and for
   *  the rest from the simulator, so it holds whatever happens later in the same chunk. */
  private passedSubs(lines: string[]): Set<string> {
    const out = new Set<string>();
    for (let k = 0; k < lines.length; k++) {
      const sw = /^\|switch\|(p[12])([a-c]): m(\d+)\|/.exec(lines[k]);
      if (!sw) continue;
      const [, side, letter, index] = sw, pos = `${side}${letter}: m${index}`;
      let found: boolean | undefined;
      let left = false;
      for (const l of lines.slice(k + 1)) {
        if (l.startsWith(`|-start|${pos}|Substitute`)) { found = false; break; }
        if (l.startsWith(`|-end|${pos}|Substitute`)) { found = true; break; }
        if (l.startsWith(`|switch|${side}${letter}: `) || l.startsWith(`|drag|${side}${letter}: `) || l.startsWith(`|faint|${pos}`)) { left = true; break; }
      }
      if (found === undefined && !left) {
        const p = this.s.side(side as SideId).active[letter.charCodeAt(0) - 97];
        const shown = p && ((p as unknown as { illusion?: typeof p | null }).illusion ?? p);
        found = !!p && !p.fainted && !!shown && this.s.monIndex(shown) === +index && !!p.volatiles['substitute'];
      }
      if (found) out.add(`${side}:${index}`); else out.delete(`${side}:${index}`);
    }
    return out;
  }

  on(l: Listener) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  private emit(side: SideId, ev: FeedEvent[]) {
    noteSeen(this.seen[side], side, ev, i => this.team(side)[i]?.ability);
    // A listener is the screen (saving, drawing): its failure must never stop the battle (the safety net in
    // `safely` would end it judged by HP).
    for (const l of this.listeners) { try { l(side, ev); } catch (e) { console.error('battle listener error', e); } }
  }
  private emitBoth(fn: (side: SideId) => FeedEvent[]) {
    for (const side of ['p1', 'p2'] as const) if (!this.cfg.ai[side] || this.cfg.watch === side) this.emit(side, fn(side));
  }

  team(side: SideId) {
    return side === 'p1' ? this.cfg.p1 : this.cfg.p2;
  }
  name(perspective: SideId, side: string, i: number) {
    const m = this.team(side as SideId)[i];
    if (!m) return '???';
    const nm = m.nickname ?? koSpecies(species(m.species).baseSpecies);
    if (side === perspective) return nm;
    return (this.cfg.kind === 'wild' ? '야생 ' : '상대 ') + nm;
  }

  start() {
    if (this.cfg.resume) this.sentOut = true;
    this.emitBoth(side => {
      const evs: FeedEvent[] = [];
      const foe = side === 'p1' ? 'p2' : 'p1';
      const t = this.cfg.trainers?.[foe];
      if (this.cfg.resume) {
        // Mid-battle: the trainer already sent their Pokemon out, so they are not standing on the field.
        if (t) evs.push({ t: 'trainer', side: foe, show: false });
        evs.push(...parseLog(this.resumeLines(), (sd, i) => this.name(side, sd, i), side));
        // Still Dynamaxed: big on the field and Max Moves in the menu (quietly, no second cut-in).
        for (const sd of this.s.battle.sides) sd.active.forEach((p, slot) => {
          if (!p || p.fainted) return;
          const index = this.s.monIndex((p as unknown as { illusion?: typeof p | null }).illusion ?? p);
          if (p.volatiles['dynamax']) evs.push({ t: 'forme', side: sd.id, slot, index, species: '', dynamax: true, ...(p.gigantamax ? { gmax: true } : {}) });
          if (p.volatiles['commanding']) evs.push({ t: 'vol', side: sd.id, index, name: 'Commander', on: true }); // inside Dondozo
          if (p.volatiles['substitute']) evs.push({ t: 'vol', side: sd.id, index, name: 'Substitute', on: true }); // behind its doll
          // Transformed: your own one has its target's ability for now.
          if ((p as unknown as { transformed?: boolean }).transformed && sd.id === side) evs.push({ t: 'ability', side: sd.id, index, ability: p.ability, temp: true, quiet: true });
          // Terastallized (no second Tera effect) or with changed types (Soak, Protean, Transform...).
          if (p.terastallized) evs.push({ t: 'forme', side: sd.id, slot, index, species: '', tera: p.terastallized });
          else if (!(p as unknown as { illusion?: unknown }).illusion) {
            const types = p.getTypes(true);
            if (types.join('/') !== p.species.types.join('/')) evs.push({ t: 'forme', side: sd.id, slot, index, species: '', types });
            if (p.addedType) evs.push({ t: 'forme', side: sd.id, slot, index, species: '', addType: p.addedType });
          }
        });
        // What this side had seen before the save (revealed abilities, items, moves): the info boxes stay the same.
        evs.push({ t: 'known', known: structuredClone(this.seen[side]) });
        evs.push({ t: 'msg', text: '중단된 곳부터 전투를 이어 간다!' });
        return evs;
      }
      if (t) {
        evs.push({ t: 'trainer', side: foe, show: true });
        evs.push({ t: 'msg', text: `${t.title} ${iga(t.name)} 승부를 걸어왔다!` });
        const said = t.intro ?? trainerLines(t.name, t.title)?.intro;
        if (said && this.cfg.kind !== 'pvp') evs.push({ t: 'msg', text: `${t.name}: 「${said}」` });
      }
      return evs;
    });
    this.safely(() => this.flush());
  }

  /** Online battles: a side that let its turn time out gets a choice made for it. */
  timeOut(side: SideId) {
    if (this.done || !this.needs(side)) return;
    this.pending[side] = new Map();
    this.emitBoth(() => [{ t: 'msg', text: '시간이 다 되어 자동으로 행동을 골랐다.' }]);
    this.safely(() => { this.s.autoChoose(side); if (this.s.battle.allChoicesDone() || this.s.ended || !this.needs(side)) this.flush(); });
  }
  /** Online battles: a player who left gives up. */
  forfeitSide(side: SideId) {
    if (this.done) return;
    this.forfeit = side;
    this.emitBoth(() => [{ t: 'msg', text: '상대와의 연결이 끊겨 승부가 끝났다.' }]);
    this.finish();
  }

  /** Run a step of the battle; if the simulator throws (a broken effect), let it pick legal choices and go
   * on, and if even that fails, end the battle judged by the HP left, instead of freezing. */
  private safely<T>(f: () => T): T | null {
    try { return f(); } catch (e) {
      console.error('battle error', e);
      this.recovered('auto', e);
      try {
        for (const sd of ['p1', 'p2'] as const) if (this.needs(sd)) this.s.autoChoose(sd);
        this.pending = { p1: new Map(), p2: new Map() };
        this.flush();
        // A turn broken half-way can leave the simulator asking nobody anything: the battle would wait forever.
        if (!this.done && !this.s.ended && !this.needs('p1') && !this.needs('p2')) throw new Error('no side is asked for a choice');
        return null;
      } catch (e2) {
        console.error('battle error (recovery)', e2);
        this.recovered('judged', e2);
        const left = (sd: SideId) => this.s.side(sd).pokemon.reduce((n, p) => n + (p.fainted ? 0 : p.hp / p.maxhp), 0);
        this.judged = left('p1') >= left('p2') ? 'p1' : 'p2';
        this.emitBoth(() => [{ t: 'msg', text: '전투를 더 이어 갈 수 없어, 남은 체력으로 승부를 가렸다.' }]);
        return this.finish() as T | null;
      }
    }
  }

  private recovered(stage: 'auto' | 'judged', error: unknown) {
    try { recoverHook?.({ stage, error, ctl: this }); } catch { /* reporting must never break the battle */ }
  }

  /** Parse new simulator log lines, send them to each human side, then ask for the next choices. */
  private flush(): null | void {
    const lines = this.s.takeLog();
    const real = this.unmask(lines);
    for (let k = 0; k < lines.length; k++) {
      const l = lines[k], t = real[k];
      const at = /^\|(?:switch|drag|replace)\|(p[12])([a-c]): m(\d+)/.exec(l);
      if (at) this.pos[at[1] as SideId][at[2].charCodeAt(0) - 97] = +at[3];
      // Ally Switch: the log names only the mover; add the partner it traded places with as [of].
      const sw = /^\|swap\|(p[12])([a-c]): m(\d+)\|(\d)/.exec(l);
      if (sw) {
        const row = this.pos[sw[1] as SideId], from = sw[2].charCodeAt(0) - 97, to = +sw[4];
        const partner = row[to];
        row[to] = +sw[3];
        row[from] = partner ?? -1;
        if (partner !== undefined && partner >= 0 && !l.includes('[of]')) lines[k] = `${l}|[of] ${sw[1]}${'abc'[to]}: m${partner}`;
      }
      const m = /^\|(?:switch|drag)\|(p[12])[a-c]: m(\d+)/.exec(t);
      if (m) this.participants.add(m[1] + ':' + m[2]);
      const mv = /^\|move\|(p[12])[a-c]: m(\d+)\|([^|]+)/.exec(t);
      if (mv) { this.lastMover[mv[1] as SideId] = +mv[2]; this.lastMove[mv[1] as SideId] = mv[3]; }
      // HP tracking for the damage tally: switch-ins set the baseline, direct damage is credited to the last mover.
      const hp = /^\|(switch|drag|-damage|-heal|-sethp)\|(p[12])[a-c]: m(\d+)\|(?:[^|]*\|)?(\d+)\/(\d+)/.exec(t) ?? /^\|(-damage|-heal)\|(p[12])[a-c]: m(\d+)\|(0) fnt/.exec(t);
      if (hp) {
        const key = hp[2] + ':' + hp[3];
        const frac = hp[5] ? +hp[4] / +hp[5] : 0;
        const prev = this.hpFrac[key] ?? 1;
        this.hpFrac[key] = frac;
        const by = (hp[2] === 'p1' ? 'p2' : 'p1') as SideId;
        if (hp[1] === '-damage' && !t.includes('[from]') && frac < prev && this.lastMover[by] !== undefined) {
          const pct = Math.round((prev - frac) * 100);
          const k = by + ':' + this.lastMover[by];
          this.dmg[k] = (this.dmg[k] ?? 0) + pct;
          const target = this.s.side(hp[2] as SideId).pokemon.find(p => this.s.monIndex(p) === +hp[3]);
          if (target) this.dmgHp[k] = (this.dmgHp[k] ?? 0) + Math.round((prev - frac) * target.maxhp);
          if (!this.bigHit || pct > this.bigHit.pct) this.bigHit = { side: by, index: this.lastMover[by]!, move: this.lastMove[by] ?? '', pct, target: { side: hp[2] as SideId, index: +hp[3] } };
        }
      }
      // Blown away by Roar, or gone with Teleport (wild battles): the battle ends like a flee.
      if (l.startsWith('|-escape|')) this.fled = true;
      const f = /^\|faint\|(p[12])/.exec(l);
      if (f) {
        const by = f[1] === 'p1' ? 'p2' : 'p1';
        if (this.lastMover[by] !== undefined) this.kos.push({ side: by, index: this.lastMover[by]! });
      }
    }
    // A trainer with a last-Pokemon line says it once, as their last one comes out.
    const lastNow = (['p1', 'p2'] as const).find(sd => {
      const t = this.cfg.trainers?.[sd];
      if (!t?.last || this.lastSaid.has(sd) || !lines.some(l => l.startsWith(`|switch|${sd}`))) return false;
      return this.s.side(sd).pokemon.filter(p => !p.fainted).length === 1;
    });
    if (lastNow) this.lastSaid.add(lastNow);
    // The very first send-outs: like the games, the opponent's Pokemon come out before yours.
    const opening = !this.sentOut && lines.some(l => l.startsWith('|switch|'));
    if (opening) this.sentOut = true;
    const subIn = this.passedSubs(lines);
    this.emitBoth(side => {
      const parsed: FeedEvent[] = parseLog(lines, (sd, i) => this.name(side, sd, i), side);
      const evs = opening ? foeFirst(parsed, side === 'p1' ? 'p2' : 'p1') : parsed;
      if (lastNow && lastNow !== side) { const t = this.cfg.trainers![lastNow]!; evs.push({ t: 'trainer', side: lastNow, show: true }, { t: 'msg', text: `${t.name}: 「${t.last}」` }, { t: 'trainer', side: lastNow, show: false }); }
      const foe = side === 'p1' ? 'p2' : 'p1';
      const t = this.cfg.trainers?.[foe];
      // Rewrite the opponent's send-out message for trainers.
      const out = evs.flatMap(ev => {
        // Dragged in (Roar, Dragon Tail, Red Card): nobody sent it out; "끌려나왔다" says it all.
        if (ev.t === 'switch' && (ev.drag || ev.replace)) return [ev];
        // Baton Pass: the substitute comes along silently (no -start line), so the doll is drawn from here.
        if (ev.t === 'switch' && subIn.has(`${ev.side}:${ev.index}`)) {
          const sub = { t: 'vol', side: ev.side, index: ev.index, name: 'Substitute', on: true } as FeedEvent;
          if (ev.side === foe && t) return [{ t: 'trainer', side: foe, show: false } as FeedEvent, ev, sub, { t: 'msg', text: `${t.title} ${eun(t.name)} ${eul(this.name(foe, foe, ev.index))} 내보냈다!` } as FeedEvent];
          return [ev, sub, ...(ev.side === side ? [{ t: 'msg', text: `가랏! ${this.name(side, side, ev.index)}!` } as FeedEvent] : [])];
        }
        if (ev.t === 'switch' && ev.side === foe && t) return [{ t: 'trainer', side: foe, show: false } as FeedEvent, ev, { t: 'msg', text: `${t.title} ${eun(t.name)} ${eul(this.name(foe, foe, ev.index))} 내보냈다!` } as FeedEvent];
        if (ev.t === 'switch' && ev.side === foe && this.cfg.kind === 'wild') return [ev, { t: 'msg', text: `앗! ${iga(this.name(side, foe, ev.index))} 나타났다!` } as FeedEvent];
        const mine = this.cfg.watch === side ? this.cfg.trainers?.[side] : undefined; // a spectator: the trainer sends it out
        if (ev.t === 'switch' && ev.side === side) return [ev, { t: 'msg', text: mine ? `${mine.title} ${eun(mine.name)} ${eul(this.name(side, side, ev.index))} 내보냈다!` : `가랏! ${this.name(side, side, ev.index)}!` } as FeedEvent];
        return [ev];
      });
      return out;
    });
    if (this.s.ended) return this.finish();
    // AI sides choose immediately.
    for (const side of ['p1', 'p2'] as const) {
      const skill = this.cfg.ai[side];
      if (skill && this.needs(side)) {
        const before = this.s.battle.log.length;
        // Like a gym leader in the games: a hurt Pokemon gets a potion instead of an attack, now and then.
        if (this.aiPotion(side)) {
          this.s.submit(side, [{ kind: 'pass' }]);
          if (this.s.ended || this.s.battle.log.length > before) return this.flush();
          continue;
        }
        // A choice the simulator refuses (a move Gravity, Taunt or a Choice item forbids...) must not stall the battle.
        if (this.s.submit(side, chooseAI(this.s, side, this.rng, skill, this.cfg.aiStyle?.[side]))) this.s.autoChoose(side);
        if (this.s.ended || this.s.battle.log.length > before) return this.flush();
      }
    }
    // A human side with nothing to choose (locked into Outrage, a charged Fly, a recharge...) goes on by itself.
    for (const side of ['p1', 'p2'] as const) {
      if (this.cfg.ai[side] || !this.needs(side) || this.requestFor(side)?.slots.length) continue;
      const before = this.s.battle.log.length;
      this.commit(side);
      if (this.done || this.s.ended || this.s.battle.log.length > before) return;
    }
    if (this.cfg.allyAi && !this.cfg.ai.p1 && this.allyChoose()) return;
    for (const side of ['p1', 'p2'] as const) if (!this.cfg.ai[side]) this.emit(side, [{ t: 'request', req: this.requestFor(side) }]);
  }

  /** An AI trainer with potions left heals a badly hurt active Pokemon (not the turn it was just sent out). */
  private aiPotion(side: SideId): boolean {
    const left = this.cfg.aiPotions?.[side] ?? 0;
    const req = this.s.request(side) as unknown as SideRequest | null;
    // Not while locked into a move: the potion's turn would cancel the second turn of Fly, Outrage...
    if (!left || !req || req.forceSwitch || this.cfg.doubles || this.autoSlots(side).size) return false;
    const act = this.s.side(side).active[0];
    if (!act || act.fainted || act.hp / act.maxhp > 0.3 || this.rng.next() > 0.6) return false;
    this.cfg.aiPotions![side] = left - 1;
    const idx = this.s.monIndex(act);
    this.s.heal(side, idx, 200);
    const who = this.cfg.trainers?.[side]?.name ?? '상대';
    this.emitBoth(p => [{ t: 'msg', text: `${eun(who)} 고급상처약을 사용했다!` }, { t: 'hp', side, slot: 0, index: idx, hp: act.hp, maxhp: act.maxhp }, { t: 'msg', text: `${this.name(p, side, idx)}의 체력이 회복되었다!` }]);
    return true;
  }

  /** The AI partner picks for its own slots. Returns true when that finished the turn. */
  private allyChoose(): boolean {
    const ally = this.cfg.allyAi!;
    const req = this.requestFor('p1');
    if (!req?.slots.length) return false;
    const side = this.s.side('p1');
    const ownerAt = (i: number) => this.cfg.p1[i]?.owner;
    const mine = req.slots.filter(slot => { const p = side.active[slot]; return p && ownerAt(this.s.monIndex(p)) === ally.owner; });
    if (!mine.length) return false;
    // Revival Blessing: the partner picks one of the fainted (its own first), like any forced switch otherwise.
    const bench = (who?: string) => side.pokemon.map((p, i) => ({ p, i })).filter(({ p }) => (req.revive ? p.fainted : !p.fainted) && !p.isActive && (!who || ownerAt(this.s.monIndex(p)) === who));
    // Not one the player's slot is already sending in.
    const taken = new Set<number>([...this.pending.p1.values()].flatMap(a => (a.kind === 'switch' ? [a.to] : [])));
    const full = req.forceSwitch ? [] : chooseAI(this.s, 'p1', this.rng, ally.skill, ally.style);
    for (const slot of mine) {
      let act: SlotChoice | undefined;
      if (req.forceSwitch) {
        const pick = [...bench(ally.owner), ...bench()].find(b => !taken.has(b.i));
        if (pick) { taken.add(pick.i); act = { kind: 'switch', to: pick.i }; }
        else act = { kind: 'pass' };
      } else {
        act = full[slot];
        // Never send in the player's Pokemon.
        if (act?.kind === 'switch' && ownerAt(this.s.monIndex(side.pokemon[act.to])) !== ally.owner) act = { kind: 'move', slot: 0, target: 1 };
      }
      this.pending.p1.set(slot, act ?? { kind: 'pass' });
    }
    const left = this.requestFor('p1');
    if (left && left.slots.length) return false;
    this.commit('p1');
    return true;
  }

  /** Choices the partner's slot falls back on when its own pick was refused twice: each of its moves the request still
   *  offers, in order (a forced switch: its own bench first), then a pass. */
  private allyFallbacks(slot: number): SlotChoice[] {
    const req = this.requestFor('p1');
    if (!req) return [];
    if (req.forceSwitch) {
      const side = this.s.side('p1');
      const own = (p: (typeof side.pokemon)[number]) => this.cfg.p1[this.s.monIndex(p)]?.owner === this.cfg.allyAi?.owner;
      const bench = side.pokemon.map((p, i) => ({ p, i })).filter(({ p }) => (req.revive ? p.fainted : !p.fainted) && !p.isActive);
      return [...bench.filter(b => own(b.p)), ...bench.filter(b => !own(b.p))].map(b => ({ kind: 'switch' as const, to: b.i }));
    }
    return (req.active?.[slot]?.moves ?? []).flatMap((m, i) => (m.disabled || m.pp === 0 ? [] : [{ kind: 'move' as const, slot: i, target: 1 }]));
  }

  needs(side: SideId) {
    const r = this.s.request(side);
    return !!r && !r.wait && !this.s.side(side).isChoiceDone();
  }

  /**
   * Slots with nothing to choose this turn, and what they do: a Pokemon locked into a move (Outrage, Uproar, Rollout,
   * Bide, the second turn of Fly / Solar Beam, a recharge) uses it, like the games where the turn just plays; a
   * Tatsugiri inside Dondozo (Commander) and a Pokemon held up by Sky Drop pass. Never asked, so no item or ball can cancel a charged move.
   */
  private autoSlots(side: SideId): Map<number, SlotChoice> {
    const out = new Map<number, SlotChoice>();
    const r = this.s.request(side) as unknown as { forceSwitch?: boolean[]; wait?: boolean; active?: { moves: { id: string; pp?: number }[]; commanding?: boolean }[] } | null;
    if (!r || r.wait || r.forceSwitch) return out;
    const simSide = this.s.side(side);
    (r.active ?? []).forEach((a, i) => {
      const p = simSide.active[i];
      if (!p || p.fainted) return;
      // Carried up by a foe's Sky Drop: it can do nothing until it falls.
      const carried = simSide.foe.active.some(f => f && !f.fainted && (f.volatiles['skydrop'] as { source?: unknown } | undefined)?.source === p);
      if (a.commanding || p.volatiles['commanding'] || carried) out.set(i, { kind: 'pass' });
      // A locked move is offered alone and without PP (Struggle, the other one-move request, has PP-less data too
      // but can be swapped for an item or a switch, so it is still asked).
      else if (a.moves.length === 1 && a.moves[0].pp === undefined && a.moves[0].id !== 'struggle') out.set(i, { kind: 'move', slot: 0 });
    });
    return out;
  }

  requestFor(side: SideId): SideRequest | null {
    if (this.done || !this.needs(side)) return null;
    const r = this.s.request(side) as unknown as SideRequest;
    const simSide = this.s.side(side);
    // A forced switch only asks for as many slots as there are Pokemon left to send out (doubles:
    // both fainted but one left on the bench -> one choice; the other slot passes).
    const revive = !!r.forceSwitch && simSide.active.some(p => p && simSide.slotConditions[p.position]?.revivalblessing);
    const bench = simSide.pokemon.filter(p => (revive ? p.fainted : !p.fainted) && !p.isActive).length;
    const forced = r.forceSwitch ? r.forceSwitch.map((f, i) => (f ? i : -1)).filter(i => i >= 0).slice(0, bench) : null;
    const auto = this.autoSlots(side);
    const slots = (forced ?? (r.active ?? []).map((_, i) => (simSide.active[i] && !simSide.active[i].fainted ? i : -1))).filter(i => i >= 0 && !this.pending[side].has(i) && !auto.has(i));
    // Doubles: a Pokemon another slot already chose to send in cannot be picked twice.
    const chosen = new Set([...this.pending[side].values()].flatMap(a => (a.kind === 'switch' ? [a.to] : [])));
    const foeActive = this.s.side(side === 'p1' ? 'p2' : 'p1').active;
    const noTarget = r.active ? simSide.active.map(me => foeActive.flatMap((p, i) => (me && queenShielded(p, me) ? [i] : []))) : undefined;
    return {
      forceSwitch: r.forceSwitch,
      ...(revive ? { revive } : {}),
      ...(noTarget?.some(x => x.length) ? { noTarget } : {}),
      active: r.active,
      slots,
      team: simSide.pokemon.map((p, i) => ({ index: this.s.monIndex(p), hp: p.hp, maxhp: p.maxhp, fainted: p.fainted, active: p.isActive, status: p.status as string, ...(chosen.has(i) ? { chosen: true } : {}), ...(p.fainted && simSide.active.includes(p) ? { inSlot: true } : {}) })),
    };
  }

  /** A human chooses for one active slot. Resolves the turn once every slot on every side has chosen. */
  choose(side: SideId, slot: number, action: Action): string | null {
    if (this.done) return null;
    if (action.kind === 'flee' && this.cfg.kind !== 'wild' && this.cfg.canForfeit) {
      this.forfeit = side;
      this.emitBoth(s => [{ t: 'msg', text: s === side ? '승부를 포기했다...' : '상대가 승부를 포기했다!' }]);
      return this.finish();
    }
    if (action.kind === 'flee') {
      if (this.cfg.kind !== 'wild') return '도망칠 수 없다!';
      // Arena Trap, Shadow Tag, Mean Look, Fire Spin... keep you from running, as in the games (Ghost types are never
      // trapped; Run Away and a Smoke Ball always get away).
      const stuck = this.s.side(side).active.some(p => p && !p.fainted && p.trapped && !p.hasAbility('runaway') && !p.hasItem('smokeball'));
      if (stuck && this.needs(side)) {
        this.emit(side, [{ t: 'msg', text: '도망칠 수 없다!' }, { t: 'request', req: this.requestFor(side) }]);
        return '도망칠 수 없다!';
      }
      this.fled = true;
      this.emitBoth(() => [{ t: 'msg', text: '무사히 도망쳤다!' }]);
      return this.finish();
    }
    if (action.kind === 'switch' && [...this.pending[side]].some(([s, a]) => s !== slot && a.kind === 'switch' && a.to === action.to)) {
      const p = this.s.side(side).pokemon[action.to];
      this.emit(side, [{ t: 'msg', text: `${eun(p ? this.name(side, side, this.s.monIndex(p)) : '그 포켓몬')} 이미 내보내기로 했다!` }, { t: 'request', req: this.requestFor(side) }]);
      return 'already switching in';
    }
    this.pending[side].set(slot, action);
    const req = this.requestFor(side);
    if (req && req.slots.length) {
      this.emit(side, [{ t: 'request', req }]);
      return null;
    }
    return this.safely(() => this.commit(side));
  }

  /** Doubles: take back the choice made for a slot while the turn still waits for the other one. */
  unchoose(side: SideId, slot: number): boolean {
    if (this.done || !this.pending[side].has(slot)) return false;
    this.pending[side].delete(slot);
    const req = this.requestFor(side);
    if (req) this.emit(side, [{ t: 'request', req }]);
    return true;
  }

  private commit(side: SideId): string | null {
    const acts = this.pending[side];
    this.pending[side] = new Map();
    const r = this.s.request(side) as unknown as SideRequest;
    const count = r.forceSwitch ? r.forceSwitch.length : r.active?.length ?? 1;
    const choices: SlotChoice[] = [];
    const extra: FeedEvent[] = [];
    const auto = this.autoSlots(side);
    for (let i = 0; i < count; i++) {
      const a = auto.get(i) ?? acts.get(i);
      if (!a) {
        choices.push({ kind: 'pass' });
        continue;
      }
      if (a.kind === 'item') {
        extra.push(...this.applyItem(side, a.key, a.target));
        choices.push({ kind: 'pass' });
      } else if (a.kind === 'ball') {
        const res = this.throwBall(side, a.key, a.target);
        extra.push(...res.events);
        if (res.caught) {
          this.emit(side, extra);
          return this.finish();
        }
        choices.push({ kind: 'pass' });
      } else if (a.kind === 'flee') {
        choices.push({ kind: 'pass' });
      } else choices.push(a);
    }
    if (extra.length) this.emit(side, extra);
    const before = this.s.battle.log.length;
    const err = this.s.submit(side, choices);
    if (err) {
      // Only the refused slot is asked again: the choices before it stand (an item already used stays used: a pass).
      const failed = this.s.side(side).choice.actions.length;
      for (const [i, a] of acts) if (i !== failed && !auto.has(i)) this.pending[side].set(i, a.kind === 'item' || a.kind === 'ball' ? { kind: 'pass' } : a);
      if (!this.requestFor(side)?.slots.length) this.pending[side] = new Map(); // no telling which: ask for all of them
      // The partner AI's slot must not be left waiting on the player: it picks again from the corrected request
      // (a move Imprison turned out to block...); refused again, it tries its own moves one by one, then passes. Only its
      // own slot changes (the player's choice stands), and the refusal is its own: the player is told nothing.
      const ally = this.cfg.allyAi;
      const active = this.s.side(side).active[failed];
      if (side === 'p1' && ally && !this.cfg.ai.p1 && active && this.cfg.p1[this.s.monIndex(active)]?.owner === ally.owner) {
        if (this.allyRetry) {
          this.allyQueue ??= this.allyFallbacks(failed);
          this.pending.p1.set(failed, this.allyQueue.shift() ?? { kind: 'pass' });
          if (this.requestFor('p1')?.slots.length) { this.emit(side, [{ t: 'request', req: this.requestFor(side) }]); return err; }
          return this.commit('p1');
        }
        let went = false;
        this.allyRetry = true;
        try { went = this.allyChoose(); } finally { this.allyRetry = false; this.allyQueue = null; }
        if (!went) this.emit(side, [{ t: 'request', req: this.requestFor(side) }]);
        return err;
      }
      this.emit(side, [{ t: 'msg', text: translateError(err) }, { t: 'request', req: this.requestFor(side) }]);
      return err;
    }
    // Accepted: a partner retry (if any) is over before the next turn asks again.
    this.allyRetry = false;
    this.allyQueue = null;
    let resolved = this.s.battle.log.length > before || this.s.ended;
    // The AI side still owes a choice (it was refused earlier): let the simulator choose for it.
    const other = side === 'p1' ? 'p2' : 'p1';
    if (!resolved && this.cfg.ai[other] && this.needs(other)) { this.s.autoChoose(other); resolved = this.s.battle.log.length > before || this.s.ended; }
    if (!resolved) {
      // Waiting for the other human.
      this.emit(side, [{ t: 'msg', text: '상대의 선택을 기다리는 중...' }]);
      return null;
    }
    this.flush();
    // A roaming beast does not stay: after a few turns it bolts.
    this.turns++;
    if (this.cfg.kind === 'wild' && this.cfg.wildFlees && this.turns >= this.cfg.wildFlees && !this.done && !this.s.ended) {
      const foe = this.s.side('p2').active.find(p => p && !p.fainted);
      // Mean Look, Shadow Tag, Arena Trap or a binding move hold it, as in the games.
      if (foe && !foe.trapped) {
        this.fled = true;
        this.emitBoth(side => [{ t: 'msg', text: `${eun(this.name(side, 'p2', this.s.monIndex(foe)))} 재빨리 달아났다!` }]);
        return this.finish();
      }
    }
    return null;
  }

  private useBag(side: SideId, key: string): boolean {
    const bag = this.bag[side];
    if (!bag) return true;
    if (!bag[key]) return false;
    bag[key]--;
    if (bag[key] <= 0) delete bag[key];
    return true;
  }

  private applyItem(side: SideId, key: string, target: number): FeedEvent[] {
    const d = itemDef(key);
    // A Revive cannot bring back one still holding its empty doubles slot (engine.revive): keep the item.
    if (d.kind === 'revive') {
      const p = this.s.side(side).pokemon.find(x => this.s.monIndex(x) === target);
      if (!p?.fainted || p.side.active.includes(p)) return [{ t: 'msg', text: '그 포켓몬에게는 쓸 수 없다!' }];
    }
    if (!this.useBag(side, key)) return [];
    const nm = this.name(side, side, target);
    const sp = this.s.side(side).pokemon.find(p => this.s.monIndex(p) === target);
    const out: FeedEvent[] = [{ t: 'msg', text: `${eul(itemName(key))} 사용했다!` }];
    if (d.kind === 'heal') {
      this.s.heal(side, target, d.heal! >= 9999 ? 99999 : d.heal!);
      if (d.cure) this.s.cureStatus(side, target);
      out.push({ t: 'msg', text: `${nm}의 체력이 회복되었다!` });
    } else if (d.kind === 'status') {
      this.s.cureStatus(side, target);
      out.push({ t: 'msg', text: `${nm}의 상태이상이 나았다!` });
    } else if (d.kind === 'revive') {
      out.push({ t: 'msg', text: this.s.revive(side, target, d.revive!) ? `${eun(nm)} 기운을 되찾았다!` : '하지만 효과가 없었다!' });
    } else if (d.kind === 'pp') {
      this.s.restorePP(side, target, d.pp!);
      out.push({ t: 'msg', text: `${nm}의 PP가 회복되었다!` });
    }
    if (sp) {
      const slot = this.s.side(side).active.indexOf(sp);
      if (slot >= 0) out.push({ t: 'hp', side, slot, index: target, hp: sp.hp, maxhp: sp.maxhp }, { t: 'status', side, index: target, status: (sp.status as string) || null });
    }
    return out;
  }

  private throwBall(side: SideId, key: string, target?: number): { caught: boolean; events: FeedEvent[] } {
    const d = itemDef(key);
    if (this.cfg.kind !== 'wild') return { caught: false, events: [{ t: 'msg', text: '남의 포켓몬은 잡을 수 없어!' }] };
    if (!this.useBag(side, key)) return { caught: false, events: [] };
    const foe = side === 'p1' ? 'p2' : 'p1';
    const actives = this.s.side(foe).active.filter(p => p && !p.fainted);
    const tgt = actives.find(p => this.s.monIndex(p) === target) ?? actives[0];
    if (!tgt) return { caught: false, events: [] };
    const idx = this.s.monIndex(tgt);
    const chance = d.ball! >= 255 ? 1 : this.s.catchChance(idx, d.ball!);
    const ok = this.rng.next() < chance;
    const shakes = ok ? 3 : Math.min(2, Math.floor(this.rng.next() * 3 * Math.min(1, chance * 3)));
    const events: FeedEvent[] = [{ t: 'msg', text: `${eul(itemName(key))} 던졌다!` }, { t: 'ball', shakes, caught: ok, key, slot: Math.max(0, this.s.side(foe).active.indexOf(tgt)) }];
    if (ok) {
      this.caught = { index: idx, side: foe };
      this.caughtBall = key;
      events.push({ t: 'msg', text: `신난다! ${eul(this.name(foe, foe, idx))} 잡았다!` });
    } else events.push({ t: 'msg', text: ['앗! 볼에서 나와 버렸다!', '아쉽다! 조금만 더 하면 됐는데!', '아깝다! 거의 잡았는데!'][shakes] });
    return { caught: ok, events };
  }

  private finish(): null {
    if (this.done) return null;
    this.done = true;
    const winner = this.judged !== undefined ? this.judged : this.forfeit ? (this.forfeit === 'p1' ? 'p2' : 'p1') : this.caught ? 'p1' : this.fled ? null : this.s.winner === 'tie' ? null : this.s.winner;
    const defeated: ControllerOutcome['defeated'] = [];
    for (const side of ['p1', 'p2'] as const) for (const p of this.s.side(side).pokemon) if (p.fainted) defeated.push({ side, index: this.s.monIndex(p) });
    this.s.sync('p1', this.cfg.p1);
    this.s.sync('p2', this.cfg.p2);
    if (this.caught && this.caughtBall) { const m = this.cfg[this.caught.side][this.caught.index]; if (m) m.ball = this.caughtBall; }
    this.outcome = {
      winner,
      fled: this.fled,
      caught: this.caught,
      defeated,
      participants: [...this.participants].map(k => ({ side: k.slice(0, 2) as SideId, index: +k.slice(3) })),
      kos: this.kos,
      dmg: Object.entries(this.dmg).map(([k, pct]) => ({ side: k.slice(0, 2) as SideId, index: +k.slice(3), pct, hp: this.dmgHp[k] ?? 0 })),
      bigHit: this.bigHit ?? undefined,
    };
    this.emitBoth(side => {
      const evs: FeedEvent[] = [];
      const foe = side === 'p1' ? 'p2' : 'p1';
      const t = this.cfg.trainers?.[foe];
      const mine = this.cfg.watch === side ? this.cfg.trainers?.[side] : undefined;
      if (mine && t && winner) {
        // A spectator: just who won.
        const w = winner === side ? mine : t;
        evs.push({ t: 'trainer', side: foe, show: winner !== side }, { t: 'msg', text: `${w.title} ${w.name}의 승리!` });
      } else if (!this.fled && !this.caught) {
        if (winner === side && t) {
          evs.push({ t: 'trainer', side: foe, show: true }, { t: 'msg', text: `${t.title} ${gwa(t.name)}의 승부에서 이겼다!` });
          const said = t.lose ?? trainerLines(t.name, t.title)?.lose;
          if (said && this.cfg.kind !== 'pvp') evs.push({ t: 'msg', text: `${t.name}: 「${said}」` });
        }
        else if (winner === side && this.cfg.kind === 'pvp') evs.push({ t: 'msg', text: '승부에서 이겼다!' });
        else if (winner !== side) evs.push({ t: 'msg', text: this.cfg.kind === 'pvp' ? '승부에서 졌다...' : '눈앞이 캄캄해졌다...' });
      }
      evs.push({ t: 'end', outcome: this.outcome! });
      return evs;
    });
    return null;
  }
}

export function translateError(err: string): string {
  if (err.includes('trapped') || err.toLowerCase().includes("can't switch")) return '지금은 교체할 수 없어!';
  if (err.includes('disabled')) return '그 기술은 지금 쓸 수 없어!';
  if (err.includes('PP')) return 'PP가 부족해!';
  return '그 행동은 지금 할 수 없어!';
}
