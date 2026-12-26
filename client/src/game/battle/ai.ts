import { queenShielded } from './custom';
import type { Pokemon as SimPokemon } from '@pkmn/sim';
import type { BattleSession, SlotChoice, SideId } from './engine';
import { Rng } from '../rng';
import { movePower, moveTypeOf, type CalcOpts, type Side } from './calc';
import { luckGuarded } from './luckFormat';
import { healthScore, timeRecallBest, timeShot } from './newMoves';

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
const SINGLE = new Set(['normal', 'any', 'adjacentFoe']);

function scoreMove(session: BattleSession, user: SimPokemon, moveId: string, target: SimPokemon | undefined): number {
  const dex = session.battle.dex;
  const move = dex.moves.get(moveId);
  if (!target) return 1;
  if (sureToFail(session, user, moveId, target)) return 0;
  if (move.category === 'Status') {
    if (statusUseless(session, user, move, target)) return 0;
    // Prefer setup / status early when healthy, otherwise low.
    let s = 15;
    if (move.status && target.status) s = 0;
    if (move.boosts && move.target === 'self' && user.hp / user.maxhp < 0.5) s = 3;
    if (move.heal && user.hp / user.maxhp < 0.45) s = 60;
    if (move.heal && user.hp / user.maxhp > 0.8) s = 0;
    if (move.id === 'protect' || move.id === 'detect') s = 5;
    // 타임리콜: worth what it gives back (건강 점수 gained).
    if (move.id === 'timerecall') { const b = timeRecallBest(user); return b ? Math.min(90, healthScore(b) - healthScore(timeShot(user))) : 0; }
    const smart = fieldMoveScore(session, user, moveId, target);
    return smart ?? s;
  }
  const type = typeOf(session, user, moveId);
  const luck = !!session.cfg.luck;
  // 운빨 변색: the target's types change at random before anyone moves, so the types seen now say nothing.
  const shifting = luck && target.hasAbility('colorchange');
  // Type immunities: 운빨 과녁 (the user's) and the original Ring Target (the target's) switch them off.
  const ring = luck ? holds(user, 'ringtarget') : holds(target, 'ringtarget');
  if (!ring && !shifting && !dex.getImmunity(type, target.getTypes())) return 0;
  // Abilities and effects that take the hit (random sets give any Pokemon any of these).
  const breaks = user.hasAbility(['moldbreaker', 'teravolt', 'turboblaze']);
  if (!(luck && ring) && type === 'Ground' && !target.isGrounded() && move.id !== 'thousandarrows') return 0;
  if (!breaks && (ABSORB[type] ?? []).some(a => target.hasAbility(a))) return 0;
  if (luck && type === 'Water' && target.hasAbility('propellertail')) return 0; // 운빨 스크루지느러미 (not breakable: it is an onTryHit)
  if (!breaks && ((move.flags.sound && target.hasAbility('soundproof')) || (move.flags.bullet && target.hasAbility('bulletproof')) || (move.flags.wind && target.hasAbility('windrider')))) return 0;
  if (!breaks && target.hasAbility('wonderguard') && dex.getEffectiveness(type, target.getTypes()) <= 0) return 0;
  // Fixed-damage and counter moves have no power of their own: a middling guess.
  let bp = move.damage || FIXED.has(move.id) ? 60 : powerOf(session, user, moveId, target);
  if (move.ohko) bp = 0;
  const eff = shifting ? 1 : Math.pow(2, dex.getEffectiveness(type, target.getTypes()));
  const stab = user.hasType(type) ? (user.hasAbility('adaptability') ? 2 : user.hasAbility('simianmastery') ? 1.8 : 1.5) : 1;
  // The stat it attacks with: Body Press its Defense, 유성권 punches its Sp. Def (battle/custom.ts).
  const atkStat = move.overrideOffensiveStat === 'def' ? 'def' : move.flags.punch && user.hasAbility('meteorfist') ? 'spd' : move.category === 'Physical' ? 'atk' : 'spa';
  const atk = user.getStat(atkStat, false, true);
  const def = move.category === 'Physical' || move.overrideDefensiveStat === 'def' ? target.getStat('def', false, true) : target.getStat('spd', false, true);
  // Several hits (2-5 average a little over 3; Skill Link / Loaded Dice more) and sure critical hits.
  let hits = typeof move.multihit === 'number' ? move.multihit : Array.isArray(move.multihit) ? (user.hasAbility('skilllink') ? move.multihit[1] : holds(user, 'loadeddice') ? 4.5 : 3.1) : 1;
  if (move.id === 'tripleaxel' || move.id === 'triplekick' || move.id === 'tripleunit') hits = 1; // powerOf already counts them
  if (move.id === 'populationbomb' && !user.hasAbility('skilllink') && !holds(user, 'loadeddice')) hits = 6; // each hit can miss and end it
  const song = !!move.flags.sound && user.hasAbility('sharpmelody'); // 예리한 선율 (battle/custom.ts)
  if (song) bp *= 1.3;
  if ((move.willCrit || song) && !target.hasAbility(['battlearmor', 'shellarmor'])) bp *= 1.5;
  bp *= hits;
  let acc = move.accuracy === true || (user.hasAbility('simianmastery') && user.hasType(type)) ? 1 : move.accuracy / 100; // 삼불원: never misses
  if (move.id === 'sandtempest' && target.effectiveWeather() === 'sandstorm') acc = 1; // 모래폭풍: sure to hit in a sandstorm
  let mod = 1;
  if (luck) {
    const field = session.battle.getAllActive();
    const sun = SUN.includes(session.battle.field.effectiveWeather());
    if (type === 'Fire' && !sun && field.some(p => p.hasAbility('damp'))) mod *= 0.5; // 운빨 습기
    if (type === 'Ice' && !breaks && target.hasAbility('magmaarmor')) mod *= 0.5;   // 운빨 마그마의무장
    if (target.hasAbility('truant') && target.volatiles['truant']) mod *= 0.5;      // 운빨 게으름: it loafs this turn
    if (move.accuracy !== true && !move.ohko && field.some(p => p.hasAbility('illuminate'))) acc = 1; // 운빨 발광
    else if (move.accuracy !== true && user.hasAbility('keeneye')) acc = Math.min(1, acc + 0.15);
  }
  return bp * eff * stab * (atk / Math.max(1, def)) * acc * mod;
}

/** Moves that cannot work right now: Dream Eater on a Pokemon that is awake, Fake Out after the first turn out, Sucker Punch
 *  on one with nothing but status moves... (what the AI can see: the foe's moves, status, item). */
/** The move's priority for this user: Prankster, 교활함, Triage, Gale Wings and 불꽃질주 (battle/custom.ts). */
function movePriority(user: SimPokemon, move: Move) {
  const full = user.hp === user.maxhp;
  return move.priority
    + (move.category === 'Status' && user.hasAbility('prankster') ? 1 : 0)
    + (move.category === 'Status' && user.hasAbility('cunning') ? 0.5 : 0)
    + (move.flags.heal && user.hasAbility('triage') ? 3 : 0)
    + (full && move.type === 'Flying' && user.hasAbility('galewings') ? 1 : 0)
    + (full && move.type === 'Fire' && user.hasAbility('flamerush') ? 1 : 0);
}

function sureToFail(session: BattleSession, user: SimPokemon, moveId: string, target: SimPokemon): boolean {
  const dex = session.battle.dex;
  const foeMoves = target.moveSlots.map(m => dex.moves.get(m.id));
  const asleep = (p: SimPokemon) => p.status === 'slp' || p.hasAbility('comatose');
  // 운빨: a move 위험예지 / 예지몽 sensed does nothing to that side (it was announced, so the AI knows).
  if (session.cfg.luck && luckGuarded(target, toID(moveId))) return true;
  const move = dex.moves.get(moveId);
  const breaks = user.hasAbility(['moldbreaker', 'teravolt', 'turboblaze']);
  const foe = !target.isAlly(user);
  const aims = AIMED.has(move.target);
  // Priority moves at a foe: blocked by 비비드바디 / 여왕의위엄 / 테일아머 on its side, and by Psychic Terrain on a grounded target.
  const prio = movePriority(user, move);
  if (prio > 0 && foe && aims) {
    if (!breaks && target.side.active.some(p => p && !p.fainted && p.hasAbility(['dazzling', 'queenlymajesty', 'armortail']))) return true;
    if (session.battle.field.isTerrain('psychicterrain') && target.isGrounded()) return true;
  }
  // Prankster status moves do nothing to Dark types.
  if (move.category === 'Status' && foe && aims && user.hasAbility(['prankster', 'cunning']) && target.hasType('Dark')) return true;
  // 습기: no explosions (운빨: except in sun).
  if (BOOM.has(move.id) && !breaks && session.battle.getAllActive().some(p => p.hasAbility('damp')) && !(session.cfg.luck && SUN.includes(session.battle.field.effectiveWeather()))) return true;
  switch (toID(moveId)) {
    case 'fakeout': case 'firstimpression': case 'matblock': case 'suddeneater': return user.activeMoveActions > 0;
    case 'finalstand': return user.activeMoveActions > 0 || user.hp <= user.maxhp / 4;
    case 'dreameater': case 'nightmare': return !asleep(target);
    case 'snore': case 'sleeptalk': return !asleep(user);
    case 'suckerpunch': case 'thunderclap': case 'insightstrike': return foeMoves.every(m => m.category === 'Status');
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
const SUN = ['sunnyday', 'desolateland'];
const BOOM = new Set(['explosion', 'selfdestruct', 'mistyexplosion', 'mindblown']);
/** Move targets that aim at one Pokemon (or every foe next to the user), so the target's own defences apply. */
const AIMED = new Set(['normal', 'any', 'adjacentFoe', 'allAdjacentFoes', 'allAdjacent', 'randomNormal']);
/** It holds this item and the item works (Klutz, Embargo, Magic Room, 운빨 긴장감 / 서투름 switch items off). */
const holds = (p: SimPokemon, id: string) => p.item === id && !p.ignoringItem();
type Move = ReturnType<BattleSession['battle']['dex']['moves']['get']>;

/**
 * A status move that would do nothing (or only help the foe) right now, from what the AI can see: it failed last turn,
 * a Substitute, Magic Bounce, Good as Gold, Soundproof, Overcoat, a confusion / Taunt / Encore that is already there,
 * stat drops a Clear Body or Mist stops (or Defiant / Contrary / Mirror Armor turn around), boosts already at +6,
 * Roar on a Pokemon that cannot be moved, and the 운빨 versions (정신력, 부풀린가슴, 플라워베일, 굳건한신념...).
 */
export function statusUseless(session: BattleSession, user: SimPokemon, move: Move, target: SimPokemon): boolean {
  const luck = !!session.cfg.luck;
  const field = session.battle.field;
  const breaks = user.hasAbility(['moldbreaker', 'teravolt', 'turboblaze']);
  const ab = (p: SimPokemon, ids: string | string[]) => !breaks && p.hasAbility(ids);
  const last = user as unknown as { lastMove?: { id: string } | null; moveLastTurnResult?: unknown };
  if (last.lastMove?.id === move.id && last.moveLastTurnResult === false) return true; // it just failed: do not repeat it
  // 타임리콜: nothing healthier to go back to. 밤의장막: both rooms already up. 스텔스틸: already laid.
  if (move.id === 'timerecall') return !timeRecallBest(user); // the AI aims it at itself
  if (move.id === 'nightveil') return !!field.pseudoWeather['wonderroom'] && !!field.pseudoWeather['magicroom'];
  if (move.id === 'stealsteel') return !!target.side.sideConditions['gmaxsteelsurge'];
  // 무아 on the field: nobody's stats change, so a move that only changes stats does nothing.
  if (session.battle.getAllActive().some(p => p.hasAbility('selflessness'))) {
    if (['bellydrum', 'acupressure', 'filletaway', 'clangoroussoul', 'noretreat', 'stuffcheeks'].includes(move.id) || (move.id === 'curse' && !user.hasType('Ghost'))) return true;
    if (move.boosts && !move.heal && !move.status && !move.volatileStatus && !move.selfSwitch && !move.sideCondition) return true;
  }
  // The user's own moves.
  if (move.target === 'self' || move.target === 'adjacentAllyOrSelf') {
    if (move.boosts && Object.entries(move.boosts).every(([k, n]) => (n ?? 0) <= 0 || (user.boosts[k as keyof typeof user.boosts] ?? 0) >= 6)) return true;
    if (move.id === 'substitute') return !!user.volatiles['substitute'] || user.hp <= user.maxhp / 4;
    if (move.id === 'rest') return user.hp >= user.maxhp || user.status === 'slp' || user.hasAbility(['insomnia', 'vitalspirit', 'comatose', 'purifyingsalt']) || (luck && user.hasAbility('flowerveil'));
    if (move.heal && user.hp >= user.maxhp) return true;
    if (move.volatileStatus && user.volatiles[move.volatileStatus]) return true; // Focus Energy, Aqua Ring, Ingrain... twice
    return false;
  }
  // Hazards bounced straight back.
  if (move.target === 'foeSide' && move.flags.reflectable && target.side.active.some(p => p && !p.fainted && ab(p, 'magicbounce'))) return true;
  if (!AIMED.has(move.target) || target.isAlly(user)) return false;
  // What stops any status move aimed at it.
  if (target.volatiles['substitute'] && !move.flags.bypasssub && !move.flags.sound && !user.hasAbility(['infiltrator', 'xrayvision'])) return true;
  if (move.flags.reflectable && ab(target, 'magicbounce')) return true;
  if (ab(target, 'goodasgold')) return true;
  if (move.flags.sound && ab(target, 'soundproof')) return true;
  if (move.flags.powder && (target.hasType('Grass') || ab(target, 'overcoat') || holds(target, 'safetygoggles'))) return true;
  if (target.volatiles['dynamax'] && ['roar', 'whirlwind', 'encore', 'disable', 'torment'].includes(move.id)) return true;
  // Volatile conditions it already has (Taunt, Torment, Leech Seed, Yawn, Embargo, Heal Block...).
  if (move.volatileStatus && target.volatiles[move.volatileStatus]) return true;
  const grounded = target.isGrounded();
  const misty = field.isTerrain('mistyterrain') && grounded;
  // 괴상한등불: burns and confuses; useless when neither can land.
  if (move.id === 'strangelamp' && (target.volatiles['confusion'] || ab(target, 'owntempo')) && (target.status || target.hasType('Fire') || ab(target, ['waterveil', 'waterbubble', 'thermalexchange', 'comatose', 'purifyingsalt']))) return true;
  if (move.volatileStatus === 'confusion' && (ab(target, 'owntempo') || (luck && ab(target, 'innerfocus')) || misty || target.side.sideConditions['safeguard'])) return true;
  const aroma = target.side.active.some(p => p && !p.fainted && ab(p, 'aromaveil'));
  if (['taunt', 'encore', 'torment', 'disable', 'healblock', 'attract'].includes(move.id) && aroma) return true;
  if ((move.id === 'taunt' || move.id === 'attract' || move.id === 'captivate') && ab(target, 'oblivious')) return true;
  if (move.id === 'attract' && (!user.gender || !target.gender || user.gender === target.gender)) return true;
  if ((move.id === 'encore' || move.id === 'disable') && !(target as unknown as { lastMove?: unknown }).lastMove) return true;
  if (move.id === 'leechseed' && target.hasType('Grass')) return true;
  if (move.id === 'yawn' && (target.status || ab(target, ['insomnia', 'vitalspirit', 'sweetveil', 'comatose', 'purifyingsalt']) || (luck && ab(target, 'flowerveil')) || misty || (field.isTerrain('electricterrain') && grounded) || target.side.sideConditions['safeguard'])) return true;
  // Forcing it out: 흡반, 뿌리박기, 굳건한신념 (운빨), 파수견, or nobody left to come in.
  if (move.forceSwitch) {
    if (ab(target, ['suctioncups', 'guarddog']) || target.volatiles['ingrain'] || (luck && ab(target, 'stalwart'))) return true;
    if (!target.side.pokemon.some(p => !p.fainted && !p.isActive)) return true;
  }
  // Stat drops.
  const drops = move.boosts ? Object.entries(move.boosts).filter(([, n]) => (n ?? 0) < 0).map(([k]) => k) : [];
  if (drops.length && drops.length === Object.keys(move.boosts!).length) {
    if (target.side.sideConditions['mist'] || ab(target, ['clearbody', 'whitesmoke', 'mirrorarmor', 'contrary', 'defiant', 'competitive', 'durandal']) || target.hasAbility('fullmetalbody')) return true;
    if (luck && ab(target, 'flowerveil')) return true;
    const blocked = (k: string) =>
      (target.boosts[k as keyof typeof target.boosts] ?? 0) <= -6 ||
      (k === 'atk' && ab(target, 'hypercutter')) ||
      (k === 'def' && ab(target, 'bigpecks')) || (luck && k === 'spd' && ab(target, 'bigpecks')) ||
      (k === 'accuracy' && ab(target, ['keeneye', 'illuminate', 'mindseye']));
    if (drops.every(blocked)) return true;
  }
  return false;
}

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
    // 운빨 오라브레이크: it clears its side's hazards whenever it comes in (and never takes them).
    const breaker = session.cfg.luck && theirs.pokemon.some(p => !p.fainted && p.hasAbility('aurabreak'));
    return ((cur ? 18 : 28) + 9 * left) * (breaker ? 0.3 : 1);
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
  // A move that does nothing stays at nothing, whatever the trainer likes (a stall trainer's Confuse Ray on Own Tempo...).
  if (style === 'balanced' || base <= 0) return base;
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
        if (SINGLE.has(mv.target) && queenShielded(foe, user)) return; // 여왕의광채: it can't be chosen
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
        const prio = usable.find(([m]) => { const mv = session.battle.dex.moves.get(m.id); return movePriority(user, mv) > 0 && mv.category !== 'Status' && damageShare(session, user, m.id, foe) >= 1; });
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
    // A move for itself or a partner (타임리콜, Acupressure...): aimed at itself, not at a foe.
    const selfish = session.battle.dex.moves.get(a.moves[bestSlot]?.id ?? '').target === 'adjacentAllyOrSelf';
    return { kind: 'move' as const, slot: bestSlot, target: doubles ? (selfish ? -(user.position + 1) : bestTarget) : undefined, gimmick };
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
