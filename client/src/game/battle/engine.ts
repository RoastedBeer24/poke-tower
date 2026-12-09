import { Battle, Teams, Side, State, Pokemon } from '@pkmn/sim';
import type { Pokemon as SimPokemon } from '@pkmn/sim';
import type { Gimmick, Mon } from '../types';
import { maxHp } from '../mon';
import { specMeta, Dex, toID } from '../dex';
import { installAugments, type AugmentSides } from '../augments/battle';
import { LUCK_FORMAT, LUCK_DOUBLES_FORMAT } from './luckFormat';

// Allow dynamax outside gen 8 when the battle enables it.
type GimmickSet = Record<Gimmick, boolean>;
const origCanDynamaxNow = Side.prototype.canDynamaxNow;
Side.prototype.canDynamaxNow = function (this: Side) {
  const g = (this.battle as unknown as { gimmicks?: GimmickSet }).gimmicks;
  if (!g) return origCanDynamaxNow.call(this);
  return g.dmax && !this.dynamaxUsed;
};

// The type a move has when this Pokemon uses it now, worked out by the simulator's own ModifyType handlers the way
// useMoveInner does before it picks a Z-Move / Max Move: the move's own change (Weather Ball, Revelation Dance, Terrain
// Pulse, plates, memories, drives, Raging Bull, Ivy Cudgel, Tera Blast...) and, for a Max Move, the user's -ate ability,
// Normalize or Liquid Voice (whose "not Weather Ball and the like" rule gives way to an active Max Move). Nothing in the
// battle changes: the active move is put back, and the random state too (handlers of equal priority are put in order with
// a random roll), so asking never shifts a later roll.
type SimBattle = Battle & { activeMove: unknown; prng: { getSeed(): string; setSeed(s: string): void } };
const typedMove = (p: SimPokemon, id: string, asMax: boolean) => {
  const b = p.battle as SimBattle;
  const move = b.dex.getActiveMove(id);
  const active = b.activeMove;
  const seed = b.prng.getSeed();
  try {
    if (asMax) b.activeMove = b.dex.getActiveMove('maxstrike'); // (only its isMax is read)
    b.singleEvent('ModifyType', move, null, p, null, move, move);
    if (asMax) b.runEvent('ModifyType', p, null, move, move);
  } finally {
    b.activeMove = active;
    b.prng.setSeed(seed);
  }
  return move;
};
// The menu's Max Moves follow that type, like the games (Revelation Dance by Lunala = Max Mindstorm, Weather Ball in sun =
// Max Flare, Hyper Voice with Pixilate = Max Starfall): the simulator works the request out from the move's base type and
// would offer Max Strike, while the move it really uses changes type first (useMoveInner).
type MaxReq = { maxMoves: { move: string; target: string; disabled?: boolean }[]; gigantamax?: string };
const origDynamaxRequest = Pokemon.prototype.getDynamaxRequest;
Pokemon.prototype.getDynamaxRequest = function (this: SimPokemon, skipChecks?: boolean) {
  const r = origDynamaxRequest.call(this, skipChecks) as MaxReq | undefined;
  if (!r || !skipChecks) return r as never;
  const actions = this.battle.actions;
  let k = 0;
  for (const slot of this.moveSlots) {
    const base = this.battle.dex.moves.get(slot.id);
    if (!actions.getMaxMove(base, this)) continue; // (the request skips these too)
    const entry = r.maxMoves[k++];
    if (!entry || base.category === 'Status' || base.id === 'struggle') continue;
    const max = actions.getMaxMove(typedMove(this, base.id, true) as never, this);
    if (max && max.id !== entry.move) Object.assign(entry, { move: max.id, target: max.target });
  }
  return r as never;
};
/** Z-Weather Ball takes the weather's type when used (the simulator's useMoveInner; other moves keep their base type for
 *  Z-Moves, -ate abilities included): the request would still name Breakneck Blitz. */
function typedZMoves(p: SimPokemon, zs: ({ move: string; target: string } | null)[] | undefined) {
  if (!zs) return zs;
  const actions = p.battle.actions as unknown as { Z_MOVES: Record<string, string> };
  p.moveSlots.forEach((slot, i) => {
    const z = zs[i];
    if (!z || slot.id !== 'weatherball') return;
    const type = typedMove(p, slot.id, false).type;
    const name = actions.Z_MOVES[type];
    if (type !== 'Normal' && name) zs[i] = { move: name, target: p.battle.dex.moves.get(name).target };
  });
  return zs;
}

// Copycat when no move has been used yet this battle fails, as in the games; the simulator does nothing and says nothing.
// (Its own handler is replaced, no event handler added, so random rolls stay as they were.)
const copycat = Dex.moves.get('copycat') as unknown as { onHit: (this: Battle, p: SimPokemon) => unknown; patched?: boolean };
if (!copycat.patched) {
  const hit = copycat.onHit;
  copycat.onHit = function (this: Battle, p: SimPokemon) { return this.lastMove ? hit.call(this, p) : false; };
  copycat.patched = true;
}

// Effects added from format handlers (augments, roulette, field weather...) keep the format as their source; the
// simulator's save cannot write a Format ("Unsupported type Format") and the save point every screen takes would throw.
// Save it as a reference like the simulator's own ("[Format]"), read back as the battle's format: the same effect
// with the same source after a resume. (Patched once, on the shared serializer.)
const S = State as unknown as { isReferable(o: object): boolean; toRef(o: object): string; fromRef(ref: string, b: Battle): unknown; ptFormatRef?: boolean };
if (!S.ptFormatRef) {
  S.ptFormatRef = true;
  const FormatClass = Dex.formats.get('gen9customgame').constructor;
  const isReferable = S.isReferable.bind(S), toRef = S.toRef.bind(S), fromRef = S.fromRef.bind(S);
  S.isReferable = o => o.constructor === FormatClass || isReferable(o);
  S.toRef = o => (o.constructor === FormatClass ? '[Format]' : toRef(o));
  S.fromRef = (ref, b) => (ref === '[Format]' ? b.format : fromRef(ref, b));
}

export type SideId = 'p1' | 'p2';

export interface BattleConfig {
  doubles?: boolean;
  player: Mon[];
  enemy: Mon[];
  gimmicks: GimmickSet;
  enemyGimmicks?: boolean; // whether the AI may use gimmicks (bosses)
  seed: number;
  kind: 'wild' | 'trainer' | 'pvp';
  /** PokeRogue-style passive abilities by team index, active alongside the normal ability. */
  passives?: { p1?: (string | undefined)[]; p2?: (string | undefined)[] };
  /** Augment Climb: augment sets by side and team index. */
  augments?: AugmentSides;
  /** 완전 운빨 대전: its own versions of moves and abilities that only work on one Pokemon (luckFormat.ts). */
  luck?: boolean;
  /** Extra rules for this battle (e.g. Battle Roulette effects); also re-run after a resume. */
  install?: (battle: Battle, monIndex: (p: SimPokemon) => number) => void;
}

export interface MoveChoice {
  kind: 'move';
  slot: number; // move index 0-3
  target?: number; // doubles: 1/2 foe, -1/-2 ally
  gimmick?: 'mega' | 'ultra' | 'zmove' | 'dynamax' | 'terastallize'; // ultra: Necrozma's Ultra Burst
}
export interface SwitchChoice {
  kind: 'switch';
  to: number; // index in side.pokemon
}
export interface PassChoice {
  kind: 'pass';
}
export type SlotChoice = MoveChoice | SwitchChoice | PassChoice;

/** Arceus with a Plate (Multitype) and Silvally with a Memory (RKS System) fight in the forme of its type, as the
 *  games show them; the simulator would keep the Normal forme's look while changing the type underneath. */
function itemForme(m: Mon): string {
  const s = Dex.species.get(m.species);
  const item = m.item ? Dex.items.get(m.item) : undefined;
  if (s.baseSpecies === 'Arceus' && toID(m.ability) === 'multitype') return item?.onPlate ? `Arceus-${item.onPlate}` : 'Arceus';
  if (s.baseSpecies === 'Silvally' && toID(m.ability) === 'rkssystem') return item?.onMemory ? `Silvally-${item.onMemory}` : 'Silvally';
  return s.name;
}

/** Wraps a Showdown battle. Team member names are "m{index}" so log idents map back to our Mon objects. */
export class BattleSession {
  battle: Battle;
  cfg: BattleConfig;
  private logIndex = 0;
  /** False when a save was given but couldn't be read (the battle started over). */
  resumed = false;

  constructor(cfg: BattleConfig, saved?: object) {
    this.cfg = cfg;
    if (saved) {
      // Resume a battle saved mid-way: the simulator state comes back as it was; our hooks are added again.
      // A save that can't be read (e.g. made by an older build) starts the battle over instead.
      try {
        const { ptRequests, ...state } = saved as { ptRequests?: (object | null)[] };
        this.battle = Battle.fromJSON(state as never);
        // (Saves made before the log positions were cleared with the log.)
        const lb = this.battle as unknown as { lastMoveLine: number; sentLogPos: number };
        if (lb.lastMoveLine >= this.battle.log.length) lb.lastMoveLine = -1;
        if (lb.sentLogPos > this.battle.log.length) lb.sentLogPos = 0;
        // The requests as they were asked, with what a refused choice revealed (a hidden Shadow Tag trap, a move
        // Imprison blocks): the simulator would work them out afresh and forget that.
        this.battle.sides.forEach((sd, i) => { const r = ptRequests?.[i]; if (r && sd.activeRequest) sd.activeRequest = r as never; });
        this.installGimmicks();
        this.installHooks();
        this.logIndex = this.battle.log.length;
        this.resumed = true;
        return;
      } catch (e) {
        console.warn('battle save unreadable, starting over', e);
      }
    }
    const seedParts = [cfg.seed & 0xffff, (cfg.seed >>> 16) & 0xffff, 0x1234, 0x5678] as [number, number, number, number];
    this.battle = new Battle({ formatid: (cfg.luck ? (cfg.doubles ? LUCK_DOUBLES_FORMAT : LUCK_FORMAT) : cfg.doubles ? 'gen9doublescustomgame' : 'gen9customgame') as never, seed: seedParts as never });

    // Delay start() so stored HP/status apply before the leads switch in.
    this.installGimmicks();
    const battle = this.battle as unknown as { start: () => void };
    const start = battle.start;
    battle.start = () => {};
    this.battle.setPlayer('p1', { name: 'p1', team: Teams.pack(this.toSets(cfg.player)) });
    this.battle.setPlayer('p2', { name: 'p2', team: Teams.pack(this.toSets(cfg.enemy)) });
    this.applyState('p1', cfg.player);
    this.applyState('p2', cfg.enemy);
    // Gen 9 sides start with dynamaxUsed = true.
    for (const sd of this.battle.sides) sd.dynamaxUsed = !cfg.gimmicks.dmax || (sd.id === 'p2' && !cfg.enemyGimmicks && cfg.kind !== 'pvp');
    this.installHooks();
    battle.start = start;
    start.call(this.battle);
    // Custom game formats open with team preview; keep our own order (alive members first).
    for (const sid of ['p1', 'p2'] as const) {
      if (this.battle[sid].requestState === 'teampreview') {
        const order = this.battle[sid].pokemon.map((p, i) => [p, i] as const);
        order.sort((a, b) => Number(a[0].hp === 0) - Number(b[0].hp === 0));
        this.battle.choose(sid, 'team ' + order.map(([, i]) => i + 1).join(','));
      }
    }
    // Team preview resets the count of usable Pokemon; recount so Pokemon that start fainted do not count.
    for (const sd of this.battle.sides) sd.pokemonLeft = sd.pokemon.filter(p => !p.fainted && p.hp > 0).length;
  }

  /** Gimmick rules. Must run before the teams are added: Pokemon read them when they are created. */
  private installGimmicks() {
    const cfg = this.cfg;
    const b = this.battle as unknown as { gimmicks: GimmickSet };
    b.gimmicks = cfg.gimmicks;
    const actions = this.battle.actions;
    const origMega = actions.canMegaEvo.bind(actions);
    const origZ = actions.canZMove.bind(actions);
    const origTera = actions.canTerastallize.bind(actions);
    const origUltra = actions.canUltraBurst.bind(actions);
    actions.canMegaEvo = (p: SimPokemon) => (this.allowed(p, 'mega') ? origMega(p) : null);
    actions.canZMove = (p: SimPokemon) => (this.allowed(p, 'z') ? typedZMoves(p, origZ(p) as never) : undefined) as never;
    actions.canTerastallize = (p: SimPokemon) => (this.allowed(p, 'tera') ? origTera(p) : null);
    // Ultra Burst needs Ultranecrozium Z: it comes and goes with Z-Moves.
    actions.canUltraBurst = (p: SimPokemon) => (this.allowed(p, 'z') ? origUltra(p) : null);
  }

  /** Passives and augments (added again after a resume). */
  private installHooks() {
    const cfg = this.cfg;
    // Passives: give the Pokemon its second ability as a volatile each time it enters the field.
    const passives = cfg.passives ?? { p1: cfg.player.map(m => m.passive), p2: cfg.enemy.map(m => m.passive) };
    if ([...(passives.p1 ?? []), ...(passives.p2 ?? [])].some(Boolean)) {
      const onEvent = (this.battle as unknown as { onEvent: (ev: string, target: unknown, ...rest: unknown[]) => void }).onEvent.bind(this.battle);
      onEvent('SwitchIn', this.battle.format, -10, (p: SimPokemon) => {
        const id = passives[p.side.id as 'p1' | 'p2']?.[this.monIndex(p)];
        if (id && toID(id) !== toID(p.ability) && !p.volatiles['ability:' + id]) p.addVolatile(('ability:' + id) as never);
      });
    }
    if (cfg.augments) installAugments(this.battle, cfg.augments, p => this.monIndex(p));
    cfg.install?.(this.battle, p => this.monIndex(p));
  }

  /** Everything needed to rebuild this battle later (plain JSON). */
  snapshot(): object {
    // Our onEvent hooks live in battle.events; they are added again on resume, so leave them out.
    const b = this.battle as unknown as { events: unknown };
    const events = b.events;
    b.events = null;
    try {
      const json = JSON.parse(JSON.stringify(this.battle.toJSON()));
      // The text log is only for display and grows every turn; a resumed battle starts a fresh one.
      json.log = [];
      json.inputLog = [];
      // Positions in that log go with it: the simulator would annotate (or check for runaway loops against) a line
      // that is no longer there ("Cannot read properties of undefined (reading 'startsWith')" in attrLastMove).
      json.lastMoveLine = -1;
      json.sentLogPos = 0;
      json.ptRequests = this.battle.sides.map(sd => sd.activeRequest ?? null);
      return JSON.parse(JSON.stringify(json));
    } finally {
      b.events = events;
    }
  }

  private allowed(p: SimPokemon, g: Gimmick): boolean {
    if (!this.cfg.gimmicks[g]) return false;
    if (p.side.id === 'p2' && !this.cfg.enemyGimmicks && this.cfg.kind !== 'pvp') return false;
    return true;
  }

  private toSets(mons: Mon[]) {
    return mons.map((m, i) => ({
      name: 'm' + i,
      species: itemForme(m),
      item: m.item ? Dex.items.get(m.item).name : '',
      ability: Dex.abilities.get(m.ability).name,
      moves: m.moves.map(x => Dex.moves.get(x.id).name),
      nature: Dex.natures.get(m.nature).name,
      gender: m.gender === 'N' ? '' : m.gender,
      evs: { ...m.evs },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      level: m.level,
      shiny: m.shiny,
      // Ogerpon and Terapagos have one Tera type whatever an older save says.
      teraType: (Dex.species.get(itemForme(m)) as unknown as { requiredTeraType?: string }).requiredTeraType ?? m.teraType,
      gigantamax: !!m.gmax,
      happiness: m.friendship ?? 255,
    }));
  }

  /** Copy current HP / status / PP onto the simulator's Pokemon before the first switch-in resolves. */
  private applyState(side: SideId, mons: Mon[]) {
    const simSide = this.battle[side];
    simSide.pokemon.forEach((p, i) => {
      const m = mons[i];
      p.hp = Math.min(p.maxhp, Math.max(0, Math.round((m.hp / maxHp(m)) * p.maxhp)));
      if (m.hp > 0 && p.hp === 0) p.hp = 1;
      if (m.status) {
        p.status = m.status as never;
        p.statusState = { id: m.status, target: p, effectOrder: 0 } as never;
        if (m.status === 'slp') (p.statusState as unknown as { time: number; startTime: number }).time = 2;
        if (m.status === 'tox') (p.statusState as unknown as { stage: number }).stage = 0;
      }
      p.moveSlots.forEach((s, j) => {
        if (m.moves[j]) s.pp = Math.min(s.maxpp, m.moves[j].pp);
      });
      if (p.hp === 0) {
        p.fainted = true;
        p.status = 'fnt' as never;
        simSide.pokemonLeft--;
      }
    });
  }

  side(id: SideId) {
    return this.battle[id];
  }

  /** Index into our Mon array from a sim pokemon. */
  monIndex(p: SimPokemon): number {
    return +p.name.slice(1);
  }

  request(id: SideId) {
    return this.battle[id].activeRequest;
  }

  get ended() {
    return this.battle.ended;
  }

  get winner(): SideId | 'tie' | null {
    if (!this.battle.ended) return null;
    if (this.battle.winner === 'p1') return 'p1';
    if (this.battle.winner === 'p2') return 'p2';
    return 'tie';
  }

  /** Submit choices for one side. `pass` entries are pushed directly so the slot skips its turn (used for items / balls). */
  submit(id: SideId, choices: SlotChoice[]): string | null {
    const side = this.battle[id];
    const req = side.activeRequest;
    if (!req || req.wait) return null;
    side.clearChoice();
    const forceSwitch = (req as { forceSwitch?: boolean[] }).forceSwitch;
    for (let i = 0; i < choices.length; i++) {
      const c = choices[i];
      if (forceSwitch && !forceSwitch[i]) {
        side.choosePass();
        continue;
      }
      let ok = true;
      if (c.kind === 'move') {
        const g = c.gimmick;
        // Read the move from the request, not the move slots: a Pokemon locked into Outrage, Uproar or
        // Struggle is offered just that one move, and such moves take no target.
        const offered = (req as { active?: { moves: { id: string; target?: string }[] }[] }).active?.[i]?.moves?.[c.slot];
        const tgt = offered?.target ?? (offered ? this.battle.dex.moves.get(offered.id).target : 'self');
        const needsTarget = side.active.length > 1 && ['normal', 'any', 'adjacentFoe', 'adjacentAlly', 'adjacentAllyOrSelf'].includes(tgt);
        ok = !!side.chooseMove(c.slot + 1, needsTarget ? c.target ?? 1 : 0, (g ?? '') as never);
        if (!ok && /target/i.test(side.choice.error ?? '')) {
          // Max and Z moves of spread moves (Explosion, Earthquake...) hit one target, and the other way
          // round: try the other targeting before giving up, then the move without its gimmick.
          side.choice.error = '';
          ok = !!side.chooseMove(c.slot + 1, needsTarget ? 0 : c.target ?? 1, (g ?? '') as never);
        }
        // A gimmick that cannot be used (already used this battle, the partner took it): plain move instead.
        if (!ok && g) { side.choice.error = ''; ok = !!side.chooseMove(c.slot + 1, needsTarget ? c.target ?? 1 : 0); }
        if (!ok && g && /target/i.test(side.choice.error ?? '')) { side.choice.error = ''; ok = !!side.chooseMove(c.slot + 1, needsTarget ? 0 : c.target ?? 1); }
        // Still stuck (an ally-only move with no ally left): any target that works, then any other move.
        for (const t of [-1, -2, 1, 2, 0]) { if (ok || !/target/i.test(side.choice.error ?? '')) break; side.choice.error = ''; ok = !!side.chooseMove(c.slot + 1, t); }
        for (let j = 1; !ok && j <= 4 && /target/i.test(side.choice.error ?? ''); j++) {
          if (j === c.slot + 1) continue;
          for (const t of [1, 2, 0, -1]) { side.choice.error = ''; ok = !!side.chooseMove(j, t); if (ok || !/target/i.test(side.choice.error ?? '')) break; }
        }
      } else if (c.kind === 'switch') {
        ok = !!side.chooseSwitch(String(c.to + 1));
      } else {
        const idx = side.choice.actions.length;
        const pokemon = side.active[idx];
        if (pokemon && !pokemon.fainted && !forceSwitch) {
          side.choice.actions.push({ choice: 'pass' } as never);
        } else ok = !!side.choosePass();
      }
      if (!ok || side.choice.error) return side.choice.error || 'invalid choice';
    }
    if (this.battle.allChoicesDone()) this.battle.commitChoices();
    return null;
  }

  /** Let the simulator pick a legal choice for a side (when ours was refused), so a battle never stalls. */
  autoChoose(id: SideId) {
    const side = this.battle[id];
    if (!side.activeRequest || side.activeRequest.wait) return;
    side.clearChoice();
    side.choice.error = '';
    try { side.autoChoose(); } catch { /* nothing left to choose */ }
    if (this.battle.allChoicesDone()) this.battle.commitChoices();
  }

  /** Raw log lines produced since the last call. */
  takeLog(): string[] {
    const lines = this.battle.log.slice(this.logIndex);
    this.logIndex = this.battle.log.length;
    return lines;
  }

  /** Write HP, status, PP and held item back to our Mon objects. */
  sync(side: SideId, mons: Mon[]) {
    for (const p of this.battle[side].pokemon) {
      const m = mons[this.monIndex(p)];
      if (!m) continue;
      const max = maxHp(m);
      m.hp = p.fainted || p.hp <= 0 ? 0 : Math.max(1, Math.round((p.hp / p.maxhp) * max));
      if (p.volatiles['dynamax']) m.hp = Math.max(1, Math.round((p.hp / (p.maxhp)) * max));
      const st = p.status as string;
      m.status = st && st !== 'fnt' ? st : undefined;
      p.baseMoveSlots.forEach((s, j) => {
        if (m.moves[j]) m.moves[j].pp = s.pp;
      });
      const item = p.item as string;
      m.item = item || undefined;
    }
  }

  /** Apply out-of-band HP change (potion etc.) on the sim side. */
  heal(side: SideId, index: number, amount: number) {
    const p = this.battle[side].pokemon.find(x => this.monIndex(x) === index);
    if (!p || p.fainted) return;
    p.sethp(Math.min(p.maxhp, p.hp + amount));
  }
  cureStatus(side: SideId, index: number) {
    const p = this.battle[side].pokemon.find(x => this.monIndex(x) === index);
    if (p) p.cureStatus(true);
  }
  /** False when nothing happened: not fainted, or fainted but still holding an empty slot of a doubles field (no one was
   *  left to send in): the simulator cannot take it back into that slot, and the battle would never end. */
  revive(side: SideId, index: number, fraction: number): boolean {
    const p = this.battle[side].pokemon.find(x => this.monIndex(x) === index);
    if (!p || !p.fainted || p.side.active.includes(p)) return false;
    p.fainted = false;
    p.faintQueued = false;
    p.subFainted = false;
    p.status = '' as never;
    p.hp = Math.max(1, Math.floor(p.maxhp * fraction));
    p.side.pokemonLeft++;
    return true;
  }
  restorePP(side: SideId, index: number, amount: number) {
    const p = this.battle[side].pokemon.find(x => this.monIndex(x) === index);
    if (!p) return;
    for (const s of p.moveSlots) s.pp = Math.min(s.maxpp, s.pp + amount);
  }

  /** Catch probability (gen 5+ formula with Showdown HP). */
  catchChance(index: number, ballBonus: number): number {
    const p = this.battle.p2.pokemon.find(x => this.monIndex(x) === index);
    if (!p || p.fainted) return 0;
    const rate = specMeta(p.species.id).catchRate;
    let status = 1;
    if (p.status === 'slp' || p.status === 'frz') status = 2.5;
    else if (p.status) status = 1.5;
    const a = ((3 * p.maxhp - 2 * p.hp) * rate * ballBonus * status) / (3 * p.maxhp);
    if (a >= 255) return 1;
    const b = 65536 / Math.pow(255 / a, 0.1875);
    return Math.pow(b / 65536, 4);
  }

  /** Forfeit / flee: ends the battle immediately. */
  end(winner: SideId) {
    if (!this.battle.ended) this.battle.win(winner);
  }
}
