import type { Pokemon as SimPokemon } from '@pkmn/sim';
import type { BattleSession, SlotChoice, SideId } from './engine';
import { Rng } from '../rng';
import { movePower, moveTypeOf, type CalcOpts, type Side } from './calc';
import { luckGuarded } from './luckFormat';

/** A Pokemon on the field as the damage preview sees it (the AI knows both sides fully). */
function calcSide(session: BattleSession, p: SimPokemon): Side | null {
  const mon = (p.side.id === 'p1' ? session.cfg.player : session.cfg.enemy)[session.monIndex(p)];
  if (!mon) return null;
  const dex = session.battle.dex;
  return {
    mon, species: p.species.name, types: p.getTypes(), tera: p.terastallized || null, boosts: { ...p.boosts },
    status: p.status || null, hpPct: p.hp / p.maxhp, ability: p.ability, item: p.item,
    conds: Object.keys(p.side.sideConditions).map(id => dex.conditions.get(id).name),
    team: p.side.pokemon.map(x => ({ species: x.species.id, fainted: x.fainted, status: x.status || null })),
    faints: p.side.totalFainted, timesHit: p.timesAttacked, dmax: !!p.volatiles['dynamax'],
    // 운빨 versions keep their state in the ability / the Pokemon (calc.ts luckStat reads these).
    vols: [...Object.keys(p.volatiles), ...(p.abilityState?.hangry ? ['luck:hangry'] : []), ...(p.abilityState?.blade ? ['luck:blade'] : []), ...((p as unknown as { m: Record<string, unknown> }).m?.luckHero ? ['luck:hero'] : [])],
  };
}
function calcOpts(session: BattleSession): CalcOpts {
  const f = session.battle.field;
  return { weather: f.effectiveWeather() || undefined, terrain: f.terrain || undefined, trickRoom: !!f.pseudoWeather['trickroom'], gravity: !!f.pseudoWeather['gravity'], doubles: session.battle.gameType === 'doubles', luck: !!session.cfg.luck };
}
/** The type a move has when this Pokemon uses it (Weather Ball, Hidden Power, Pixilate...). */
function typeOf(session: BattleSession, user: SimPokemon, moveId: string): string {
  const a = calcSide(session, user);
  const t = a ? moveTypeOf(moveId, a, calcOpts(session)).type : session.battle.dex.moves.get(moveId).type;
  return t === '???' || t === 'Stellar' ? session.battle.dex.moves.get(moveId).type : t;
}
/** The power a damaging move really has on this target (weight, speed, HP, status, items, weather...), from calc.ts:
 *  the simulator's own power callbacks write debug lines to the battle log. Two possible values: their mean. */
function powerOf(session: BattleSession, user: SimPokemon, moveId: string, target: SimPokemon): number {
  const move = session.battle.dex.moves.get(moveId);
  const a = calcSide(session, user), d = calcSide(session, target);
  if (!a || !d) return move.basePower;
  const p = movePower(moveId, a, d, calcOpts(session));
  if (p.fails) return 0;
  return p.bpHigh !== undefined ? (p.bp + p.bpHigh) / 2 : p.bp;
}

/** Rough damage estimate used to rank moves (not exact; the sim does the real math). */
function scoreMove(session: BattleSession, user: SimPokemon, moveId: string, target: SimPokemon | undefined): number {
  const dex = session.battle.dex;
  const move = dex.moves.get(moveId);
  if (!target) return 1;
  if (sureToFail(session, user, moveId, target)) return 0;
  if (move.category === 'Status') {
    // Prefer setup / status early when healthy, otherwise low.
    let s = 15;
    if (move.status && target.status) s = 0;
    if (move.boosts && move.target === 'self' && user.hp / user.maxhp < 0.5) s = 3;
    if (move.heal && user.hp / user.maxhp < 0.45) s = 60;
    if (move.heal && user.hp / user.maxhp > 0.8) s = 0;
    if (move.id === 'protect' || move.id === 'detect') s = 5;
    const smart = fieldMoveScore(session, user, moveId, target);
    return smart ?? s;
  }
  const type = typeOf(session, user, moveId);
  if (!dex.getImmunity(type, target.getTypes())) return 0;
  // Abilities and effects that take the hit (random sets give any Pokemon any of these).
  const breaks = user.hasAbility(['moldbreaker', 'teravolt', 'turboblaze']);
  if (type === 'Ground' && !target.isGrounded() && move.id !== 'thousandarrows') return 0;
  if (!breaks && (ABSORB[type] ?? []).some(a => target.hasAbility(a))) return 0;
  if (!breaks && ((move.flags.sound && target.hasAbility('soundproof')) || (move.flags.bullet && target.hasAbility('bulletproof')) || (move.flags.wind && target.hasAbility('windrider')))) return 0;
  if (!breaks && target.hasAbility('wonderguard') && dex.getEffectiveness(type, target.getTypes()) <= 0) return 0;
  // Fixed-damage and counter moves have no power of their own: a middling guess.
  let bp = move.damage || FIXED.has(move.id) ? 60 : powerOf(session, user, moveId, target);
  if (move.ohko) bp = 0;
  const eff = Math.pow(2, dex.getEffectiveness(type, target.getTypes()));
  const stab = user.hasType(type) ? 1.5 : 1;
  const atk = move.category === 'Physical' ? user.getStat('atk', false, true) : user.getStat('spa', false, true);
  const def = move.category === 'Physical' ? target.getStat('def', false, true) : target.getStat('spd', false, true);
  const acc = move.accuracy === true ? 1 : move.accuracy / 100;
  return bp * eff * stab * (atk / Math.max(1, def)) * acc;
}

/** Moves that cannot work right now: Dream Eater on a Pokemon that is awake, Fake Out after the first turn out, Sucker Punch
 *  on one with nothing but status moves... (what the AI can see: the foe's moves, status, item). */
function sureToFail(session: BattleSession, user: SimPokemon, moveId: string, target: SimPokemon): boolean {
  const dex = session.battle.dex;
  const foeMoves = target.moveSlots.map(m => dex.moves.get(m.id));
  const asleep = (p: SimPokemon) => p.status === 'slp' || p.hasAbility('comatose');
  // 운빨: a move 위험예지 / 예지몽 sensed does nothing to that side (it was announced, so the AI knows).
  if (session.cfg.luck && luckGuarded(target, toID(moveId))) return true;
  switch (toID(moveId)) {
    case 'fakeout': case 'firstimpression': case 'matblock': return user.activeMoveActions > 0;
    case 'dreameater': case 'nightmare': return !asleep(target);
    case 'snore': case 'sleeptalk': return !asleep(user);
    case 'suckerpunch': case 'thunderclap': return foeMoves.every(m => m.category === 'Status');
    case 'counter': return !foeMoves.some(m => m.category === 'Physical');
    case 'mirrorcoat': return !foeMoves.some(m => m.category === 'Special');
    case 'metalburst': case 'comeuppance': return foeMoves.every(m => m.category === 'Status');
    case 'poltergeist': return !target.item;
    case 'steelroller': return !session.battle.field.terrain;
    case 'burnup': return !user.hasType('Fire');
    case 'doubleshock': return !session.cfg.luck && !user.hasType('Electric');
    case 'spitup': case 'swallow': return !user.volatiles['stockpile'];
    case 'naturalgift': return !user.getItem().naturalGift;
    case 'fling': return !user.getItem().fling;
    case 'synchronoise': return !target.getTypes().some(t => user.hasType(t));
    case 'aurawheel': return !session.cfg.luck && user.baseSpecies.baseSpecies !== 'Morpeko';
    case 'futuresight': case 'doomdesire': return !!target.side.slotConditions[target.position]?.['futuremove'];
    case 'lowkick': case 'grassknot': case 'heavyslam': case 'heatcrash': return !!target.volatiles['dynamax'];
    case 'endeavor': return target.hp <= user.hp;
  }
  return false;
}
/** Damage that does not come from a power (fixed, halving, countering...). */
const FIXED = new Set(['counter', 'mirrorcoat', 'metalburst', 'comeuppance', 'bide', 'superfang', 'naturesmadness', 'ruination', 'endeavor', 'finalgambit', 'psywave', 'guardianofalola']);
const toID = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Abilities that absorb or ignore a type of move. */
const ABSORB: Record<string, string[]> = {
  Water: ['waterabsorb', 'stormdrain', 'dryskin'], Electric: ['voltabsorb', 'lightningrod', 'motordrive'], Fire: ['flashfire', 'wellbakedbody'],
  Grass: ['sapsipper'], Ground: ['eartheater'],
};
const WEATHER_TYPES: Record<string, string[]> = { sunnyday: ['Fire'], raindance: ['Water'], sandstorm: ['Rock', 'Ground', 'Steel'], snowscape: ['Ice'], hail: ['Ice'], chillyreception: ['Ice'] };
const WEATHER_ID: Record<string, string> = { sunnyday: 'sunnyday', raindance: 'raindance', sandstorm: 'sandstorm', snowscape: 'snow', hail: 'hail', chillyreception: 'snow' };
const TERRAIN_TYPES: Record<string, string> = { electricterrain: 'Electric', grassyterrain: 'Grass', psychicterrain: 'Psychic', mistyterrain: 'Fairy' };
const HAZARD_LAYERS: Record<string, number> = { stealthrock: 1, spikes: 3, toxicspikes: 2, stickyweb: 1 };
const STATUS_BLOCKERS = ['comatose', 'purifyingsalt', 'goodasgold', 'magicbounce', 'shieldsdown'];

/**
 * Status, weather, terrain, screens, hazards and Trick Room: a value when the move does something
 * useful right now, 0 when it is redundant or blocked, undefined to keep the generic guess.
 */
function fieldMoveScore(session: BattleSession, user: SimPokemon, moveId: string, target: SimPokemon): number | undefined {
  const dex = session.battle.dex;
  const move = dex.moves.get(moveId);
  const field = session.battle.field;
  const mine = user.side;
  const theirs = target.side;
  const acc = move.accuracy === true ? 1 : move.accuracy / 100;
  const team = mine.pokemon.filter(p => !p.fainted);
  const teamHas = (types: string[]) => team.filter(p => p.getTypes().some(t => types.includes(t))).length;
  const stat = (p: SimPokemon, st: 'atk' | 'def' | 'spa' | 'spd' | 'spe') => p.getStat(st, false, true);
  const physical = (p: SimPokemon) => stat(p, 'atk') > stat(p, 'spa') * 1.1;
  const special = (p: SimPokemon) => stat(p, 'spa') > stat(p, 'atk') * 1.1;
  // It just failed (blocked by an ability, Safeguard...): do not repeat it forever.
  const last = user as unknown as { lastMove?: { id: string } | null; moveLastTurnResult?: unknown };
  const failed = last.lastMove?.id === move.id && last.moveLastTurnResult === false;

  // Major status on the target.
  if (move.status && move.target !== 'self') {
    const types = target.getTypes();
    if (failed || target.status || target.volatiles['substitute'] || STATUS_BLOCKERS.some(ab => target.hasAbility(ab))) return 0;
    if ((move.status === 'slp' && target.hasAbility(['insomnia', 'vitalspirit', 'sweetveil'])) || (move.status === 'par' && target.hasAbility('limber')) || (move.status === 'brn' && target.hasAbility(['waterveil', 'waterbubble', 'thermalexchange'])) || ((move.status === 'psn' || move.status === 'tox') && target.hasAbility(['immunity', 'pastelveil']))) return 0;
    if (!dex.getImmunity(move.type, types)) return 0; // e.g. Thunder Wave on Ground
    if (move.flags.powder && (types.includes('Grass') || target.hasAbility('overcoat'))) return 0;
    const st = move.status;
    if ((st === 'par' && types.includes('Electric')) || (st === 'brn' && types.includes('Fire')) || ((st === 'psn' || st === 'tox') && (types.includes('Poison') || types.includes('Steel')))) return 0;
    if (target.side.sideConditions['safeguard']) return 0;
    const grounded = target.isGrounded();
    if (grounded && (field.isTerrain('mistyterrain') || (st === 'slp' && field.isTerrain('electricterrain')))) return 0;
    if (st === 'slp' && target.side.pokemon.some(p => p.status === 'slp' && p !== target)) return 0; // sleep clause
    const healthy = target.hp / target.maxhp;
    let v = { slp: 70, par: speed(target) > speed(user) ? 55 : 35, brn: physical(target) ? 60 : 15, tox: 30 + 30 * healthy, psn: 20 }[st as 'slp'] ?? 15;
    v *= 0.5 + 0.5 * healthy;
    return v * acc;
  }
  if (failed && move.category === 'Status' && (WEATHER_TYPES[move.id] || TERRAIN_TYPES[move.id] || HAZARD_LAYERS[move.id] !== undefined || ['trickroom', 'tailwind', 'reflect', 'lightscreen', 'auroraveil'].includes(move.id))) return 0;
  // Weather.
  if (WEATHER_TYPES[move.id]) {
    if (field.effectiveWeather() === WEATHER_ID[move.id] || field.weather === WEATHER_ID[move.id]) return 0;
    const n = teamHas(WEATHER_TYPES[move.id]);
    return n >= 2 || (n && user.getTypes().some(t => WEATHER_TYPES[move.id].includes(t))) ? 30 + 8 * n : 4;
  }
  // Terrain.
  if (TERRAIN_TYPES[move.id]) {
    if (field.terrain === move.id) return 0;
    const n = teamHas([TERRAIN_TYPES[move.id]]);
    return n ? 25 + 8 * n : 4;
  }
  if (move.id === 'trickroom') {
    if (field.pseudoWeather['trickroom']) return 0; // would end it
    const slower = team.filter(p => speed(p) < speed(target)).length;
    return slower * 2 >= team.length ? 30 + 8 * slower : 0;
  }
  if (move.id === 'tailwind') {
    if (mine.sideConditions['tailwind']) return 0;
    return speed(user) < speed(target) || team.length >= 3 ? 40 : 15;
  }
  if (move.id === 'reflect' || move.id === 'lightscreen' || move.id === 'auroraveil') {
    if (mine.sideConditions[move.id] || (move.id !== 'auroraveil' && mine.sideConditions['auroraveil'])) return 0;
    if (move.id === 'auroraveil') return ['snow', 'hail'].includes(field.effectiveWeather()) ? 55 : 0;
    const fits = move.id === 'reflect' ? physical(target) : special(target);
    return fits ? 40 : 10;
  }
  if (HAZARD_LAYERS[move.id] !== undefined) {
    const cur = theirs.sideConditions[move.id] as { layers?: number } | undefined;
    if (cur && (cur.layers ?? 1) >= HAZARD_LAYERS[move.id]) return 0;
    const left = theirs.pokemon.filter(p => !p.fainted && !p.isActive).length;
    if (!left) return 0;
    if (move.id === 'toxicspikes' && theirs.pokemon.every(p => p.fainted || p.getTypes().some(t => t === 'Poison' || t === 'Steel'))) return 0;
    return (cur ? 18 : 28) + 9 * left;
  }
  return undefined;
}

/** Expected share of the target's current HP a move takes (rough damage formula, 0..many). */
function damageShare(session: BattleSession, user: SimPokemon, moveId: string, target: SimPokemon): number {
  const move = session.battle.dex.moves.get(moveId);
  if (move.category === 'Status' || !target.hp) return 0;
  const raw = scoreMove(session, user, moveId, target); // bp * mods * atk/def * acc
  const dmg = (((2 * user.level) / 5 + 2) * raw) / 50 + 2;
  return (dmg * 0.925) / target.hp;
}
const best = (xs: number[]) => (xs.length ? Math.max(...xs) : 0);
const speed = (p: SimPokemon) => p.getStat('spe', false, true);

/** Trainer personalities: how much they like attacking, stalling or setting up. */
export type AiStyle = 'balanced' | 'aggro' | 'stall' | 'setup';
export const AI_STYLE_KO: Record<AiStyle, string> = { balanced: '균형형', aggro: '공격형', stall: '견제형', setup: '설치기형' };

function styleBonus(session: BattleSession, user: SimPokemon, moveId: string, style: AiStyle, base: number): number {
  if (style === 'balanced') return base;
  const mv = session.battle.dex.moves.get(moveId);
  const hp = user.hp / user.maxhp;
  if (mv.category !== 'Status') return style === 'aggro' ? base * 1.15 : base;
  if (style === 'aggro') return base * 0.3;
  if (style === 'stall') {
    if (mv.heal && hp < 0.7) return 90;
    if (['protect', 'detect', 'kingsshield', 'spikyshield', 'banefulbunker'].includes(mv.id)) return 25;
    if (mv.status || mv.volatileStatus || mv.sideCondition) return base * 2.5 + 20;
    return base * 1.5;
  }
  // setup: boost while healthy and not boosted much yet
  const boosted = Object.values(user.boosts).reduce((a, b) => a + Math.max(0, b), 0);
  if (mv.boosts && mv.target === 'self' && hp > 0.6 && boosted < 2) return 160;
  if (mv.sideCondition && ['stealthrock', 'spikes', 'toxicspikes', 'stickyweb'].includes(mv.id)) return 70;
  return base;
}

export function chooseAI(session: BattleSession, side: SideId, rng: Rng, skill: number, style: AiStyle = 'balanced'): SlotChoice[] {
  const s = session.side(side);
  const req = s.activeRequest as unknown as {
    forceSwitch?: boolean[];
    active?: { moves: { id: string; disabled?: boolean; pp: number }[]; canMegaEvo?: boolean; canTerastallize?: string; canDynamax?: boolean; canZMove?: unknown[] }[];
    wait?: boolean;
  };
  if (!req || req.wait) return [];
  const foes = s.foe.active.filter(p => p && !p.fainted);
  const bench = s.pokemon.map((p, i) => [p, i] as const).filter(([p]) => !p.fainted && !p.isActive);

  if (req.forceSwitch) {
    const used = new Set<number>();
    return req.forceSwitch.map((need, slot) => {
      if (!need) return { kind: 'pass' as const };
      // Revival Blessing: the "switch" names a fainted Pokemon to bring back (passing would waste the move).
      const revive = !!s.active[slot] && !!s.slotConditions[s.active[slot].position]?.['revivalblessing'];
      const pool = revive ? s.pokemon.map((p, i) => [p, i] as const).filter(([p]) => p.fainted) : bench;
      // Pick the bench member that hits the current foe hardest.
      let best = -1;
      let bestScore = -1;
      for (const [p, i] of pool) {
        if (used.has(i)) continue;
        const sc = Math.max(0, ...p.moveSlots.map(m => scoreMove(session, p, m.id, foes[0]))) + rng.next() * (40 / skill);
        if (sc > bestScore) {
          bestScore = sc;
          best = i;
        }
      }
      if (best < 0) return { kind: 'pass' as const };
      used.add(best);
      return { kind: 'switch' as const, to: best };
    });
  }

  return (req.active ?? []).map((a, slotIdx) => {
    const user = s.active[slotIdx];
    // Fainted, or a Tatsugiri inside Dondozo (Commander): nothing to choose.
    if (!user || user.fainted || (a as { commanding?: boolean }).commanding) return { kind: 'pass' as const };
    let bestSlot = 0;
    let bestScore = -1;
    let bestTarget = 1;
    // Danger right now: the strongest hit any foe has on this Pokemon (share of its HP).
    const danger = best(foes.map(f => best(f.moveSlots.map(m => damageShare(session, f, m.id, user)))));
    a.moves.forEach((m, i) => {
      if (m.disabled || m.pp <= 0) return;
      const mv = session.battle.dex.moves.get(m.id);
      foes.forEach((foe) => {
        const noise = 1 + (rng.next() - 0.5) * (1.2 / skill);
        let base = scoreMove(session, user, m.id, foe);
        if (mv.category === 'Status' && !mv.heal && mv.id !== 'protect' && mv.id !== 'detect') {
          // Weak trainers do not plan; better ones skip setup and status when about to be knocked out.
          if (skill <= 1) base = Math.min(base, 15);
          else if (danger >= 1) base *= 0.25;
        }
        const sc = styleBonus(session, user, m.id, style, base) * noise;
        if (sc > bestScore) {
          bestScore = sc;
          bestSlot = i;
          bestTarget = foe.position + 1;
        }
      });
    });
    const foe = foes[0];
    const singles = s.active.length === 1;
    const ra = a as { trapped?: boolean; maybeTrapped?: boolean };
    const trapped = !!(ra.trapped || ra.maybeTrapped || user.trapped || user.volatiles['partiallytrapped'] || user.volatiles['trapped']);
    const usable = a.moves.map((m, i) => [m, i] as const).filter(([m]) => !m.disabled && m.pp > 0);
    // Perish Song about to strike (count 1: it faints at the end of this turn): get out while it can.
    const perish = user.volatiles['perishsong'] as { duration?: number } | undefined;
    if (singles && !trapped && bench.length && perish?.duration === 1 && (skill >= 2 || rng.chance(0.5))) {
      const theirs = (p: SimPokemon) => (foe ? best(foe.moveSlots.map(m => damageShare(session, foe, m.id, p))) : 0);
      const pick = [...bench].sort((x, y) => theirs(x[0]) - theirs(y[0]))[0];
      return { kind: 'switch' as const, to: pick[1] };
    }
    if (singles && foe) {
      const myHits = (p: SimPokemon) => best(p.moveSlots.map(m => damageShare(session, p, m.id, foe)));
      const theirHits = (p: SimPokemon) => best(foe.moveSlots.map(m => damageShare(session, foe, m.id, p)));
      const iKo = myHits(user) >= 1;
      const fasterThanFoe = speed(user) > speed(foe);
      const threat = theirHits(user);

      // Finish: a move that knocks out first wins over everything; priority if we are slower and in danger.
      if (iKo && (fasterThanFoe || threat < 1)) {
        const ko = usable.filter(([m]) => damageShare(session, user, m.id, foe) >= 1).sort((x, y) => scoreMove(session, user, y[0].id, foe) - scoreMove(session, user, x[0].id, foe))[0];
        if (ko) { bestSlot = ko[1]; bestScore = Math.max(bestScore, 1); }
      } else if (skill >= 3 && !fasterThanFoe && threat >= 1) {
        const prio = usable.find(([m]) => { const mv = session.battle.dex.moves.get(m.id); return mv.priority > 0 && mv.category !== 'Status' && damageShare(session, user, m.id, foe) >= 1; });
        if (prio) return { kind: 'move' as const, slot: prio[1] };
      }

      // Switching: every trainer leaves a hopeless matchup sometimes; better trainers do it more and earlier.
      const base = [null, { ratio: 3, chance: 0.35 }, { ratio: 2.2, chance: 0.55 }, { ratio: 1.8, chance: 0.75 }, { ratio: 1.6, chance: 0.85 }][Math.min(4, Math.max(1, skill))]!;
      // Aggressive trainers stay in; stall trainers pivot more.
      const sw = style === 'aggro' ? { ratio: base.ratio * 1.5, chance: base.chance * 0.5 } : style === 'stall' ? { ratio: base.ratio * 0.8, chance: Math.min(0.95, base.chance * 1.2) } : base;
      if (!trapped && bench.length && !(iKo && fasterThanFoe) && threat > 0.5 && rng.chance(sw.chance)) {
        let pick = -1;
        let pickThreat = Infinity;
        for (const [p, i] of bench) {
          const t = theirHits(p);
          if (t < pickThreat && myHits(p) >= myHits(user) * 0.6) {
            pickThreat = t;
            pick = i;
          }
        }
        if (pick >= 0 && threat > pickThreat * sw.ratio) return { kind: 'switch' as const, to: pick };
      }

      // Skill 4 reads the opponent: when they are in a losing matchup they will probably switch,
      // so sometimes aim at the Pokemon most likely to come in instead of the one on the field.
      if (skill >= 4 && !iKo && myHits(user) > theirHits(user) && rng.chance(0.45)) {
        const theirBench = s.foe.pokemon.filter(p => !p.fainted && !p.isActive);
        const switchIn = theirBench
          .map(p => ({ p, takes: best(user.moveSlots.map(m => damageShare(session, user, m.id, p))) }))
          .sort((x, y) => x.takes - y.takes)[0]?.p;
        if (switchIn) {
          let pick = bestSlot;
          let pickScore = -1;
          for (const [m, i] of usable) {
            const sc = Math.min(scoreMove(session, user, m.id, foe), scoreMove(session, user, m.id, switchIn) * 1.2);
            if (sc > pickScore) { pickScore = sc; pick = i; }
          }
          bestSlot = pick;
        }
        // Protect to scout a likely gimmick or a slower hard hitter.
        const protect = usable.find(([m]) => ['protect', 'detect', 'spikyshield', 'kingsshield', 'banefulbunker', 'silktrap', 'burningbulwark'].includes(m.id));
        const lastMove = (user as unknown as { lastMove?: { id: string } }).lastMove?.id;
        if (protect && lastMove !== protect[0].id && threat >= 0.8 && rng.chance(0.3)) return { kind: 'move' as const, slot: protect[1] };
      }
    }
    const gimmick = chooseGimmick(session, user, a, bestSlot, foes[0], bench.length === 0, skill, rng);
    const doubles = s.active.length > 1;
    return { kind: 'move' as const, slot: bestSlot, target: doubles ? bestTarget : undefined, gimmick };
  });
}

type GimmickReq = { moves: { id: string }[]; canMegaEvo?: boolean; canUltraBurst?: boolean; canTerastallize?: string; canDynamax?: boolean; canZMove?: unknown[] };

/** Damage share `foe` would deal to `user` if `user` had these defensive types. */
function threatAs(session: BattleSession, foe: SimPokemon, user: SimPokemon, types: string[]): number {
  const dex = session.battle.dex;
  const now = user.getTypes();
  return best(foe.moveSlots.map(m => {
    const mv = dex.moves.get(m.id);
    const type = typeOf(session, foe, m.id);
    if (mv.category === 'Status' || !dex.getImmunity(type, types)) return 0;
    // damageShare already includes the current typing; swap its effectiveness for the new one.
    const share = scoreMove(session, foe, m.id, user) ? damageShare(session, foe, m.id, user) : 0;
    const before = dex.getImmunity(type, now) ? Math.pow(2, dex.getEffectiveness(type, now)) : 0;
    const after = Math.pow(2, dex.getEffectiveness(type, types));
    return before ? (share * after) / before : 0;
  }));
}

/**
 * When to use a gimmick. Mega right away. Z-move, Tera and Dynamax for the ace (last Pokemon), or,
 * for good trainers, when it changes the exchange: a KO it secures, or a weakness Tera removes.
 */
function chooseGimmick(session: BattleSession, user: SimPokemon, a: GimmickReq, slot: number, foe: SimPokemon | undefined, lastOne: boolean, skill: number, rng: Rng): 'mega' | 'ultra' | 'zmove' | 'dynamax' | 'terastallize' | undefined {
  if (a.canMegaEvo) return 'mega';
  if (a.canUltraBurst) return 'ultra'; // Necrozma: right away, like Mega Evolution
  const moveId = a.moves[slot]?.id;
  const share = foe && moveId ? damageShare(session, user, moveId, foe) : 0;
  const myBest = foe ? best(user.moveSlots.map(m => damageShare(session, user, m.id, foe))) : 0;
  const threat = foe ? best(foe.moveSlots.map(m => damageShare(session, foe, m.id, user))) : 0;
  const smart = skill >= 2;
  // A Z-move hits about 1.6x as hard as the move it is based on.
  if (a.canZMove && a.canZMove[slot] && (lastOne || !smart || (share < 1 && share * 1.6 >= 1))) return 'zmove';
  if (a.canTerastallize) {
    if (lastOne) return 'terastallize';
    if (smart && foe) {
      const tera = a.canTerastallize;
      const mv = moveId ? session.battle.dex.moves.get(moveId) : null;
      // Offence: Tera adds STAB to the chosen move and turns it into a KO.
      const offence = !!mv && mv.type === tera && !user.hasType(tera) && share < 1 && share * 1.5 >= 1;
      // Defence: the foe's best hit stops being a KO, or gets much weaker.
      const after = threatAs(session, foe, user, [tera]);
      const defence = threat >= 0.6 && after < threat * 0.5 && (threat < 1 || after < 1);
      if ((offence || defence) && (skill >= 3 || rng.chance(0.5))) return 'terastallize';
    }
  }
  if (a.canDynamax) {
    if (lastOne) return 'dynamax';
    if (smart && foe) {
      const hp = user.hp / user.maxhp;
      // Ahead (healthy, out of KO range) or a Max Move (~1.3x) that secures the KO.
      const ahead = hp > 0.7 && threat < 0.6 && myBest >= 0.4;
      const secure = myBest < 1 && myBest * 1.3 >= 1 && threat < 1;
      if ((ahead || secure) && (skill >= 3 || rng.chance(0.4))) return 'dynamax';
    }
  }
  return undefined;
}
