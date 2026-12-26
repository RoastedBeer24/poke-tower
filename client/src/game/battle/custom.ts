// This game's own moves and abilities (owner's designs), added to the simulator's data for every battle: the climb,
// the facilities, PvP and 완전 운빨 대전 (its mod copies this data when it loads, and its random pools list every move and
// ability, so they are drawn there too). dex.ts imports this module first, so the data is in place before anything reads it.
/* eslint-disable @typescript-eslint/no-explicit-any */
import './champions'; // Pokemon Champions' changes first; this file's own changes go on top
export { REGION_FORMS, REGION_FORM_IDS } from './regionForms'; // the 포모나 regional forms
import { Battle, Dex, Pokemon, Side } from '@pkmn/sim';
import { NEW_MOVES, NEW_MOVE_KO, NEW_MOVE_DESC, NEW_LEVEL_MOVES, NEW_MACHINE_MOVES, noteTimeShots, rippedItem } from './newMoves';

const M = Dex.data.Moves as any;
const A = Dex.data.Abilities as any;
const P = Dex.data.Pokedex as any;
// The four Indigo Disk Paradox Pokemon come without the tag the other sixteen have (prices, team limits and the wild read it).
for (const id of ['gougingfire', 'ragingbolt', 'ironboulder', 'ironcrown']) P[id].tags = ['Paradox'];

const present = M.present.onModifyMove;
const attractStart = M.attract.condition.onStart;
/** New moves (ids, nums from 10001 so they never meet a real one) and changed ones. */
export const CUSTOM_MOVES: Record<string, any> = {
  // 유성연타: Surging Strikes as a Flying move (3 hits of 25, always critical, a punch).
  meteorbarrage: { ...M.surgingstrikes, num: 10001, name: 'Meteor Barrage', type: 'Flying', contestType: 'Cool' },
  // 러브웨이브 (Luvdisc): Water, special 70, 30% to infatuate whatever the genders.
  lovewave: {
    num: 10002, accuracy: 100, basePower: 70, category: 'Special', name: 'Love Wave', pp: 15, priority: 0,
    flags: { protect: 1, mirror: 1, metronome: 1 }, secondary: { chance: 30, volatileStatus: 'attract' }, target: 'normal', type: 'Water', contestType: 'Cute',
  },
  // 곡예춤 (Dewgong): a Water Dragon Dance.
  acrobaticdance: {
    num: 10003, accuracy: true, basePower: 0, category: 'Status', name: 'Acrobatic Dance', pp: 20, priority: 0,
    flags: { snatch: 1, dance: 1, metronome: 1 }, boosts: { atk: 1, spe: 1 }, secondary: null, target: 'self', type: 'Water', zMove: { effect: 'clearnegativeboost' }, contestType: 'Cool',
  },
  // 모래폭풍 (owner's design, for Flygon and sand Pokemon; not a signature move): Hurricane in Ground, which is Rock too
  // (Flying Press's rule: both types' matchups multiply, STAB from Ground only), sure to hit in a sandstorm, 30% to lower
  // accuracy, and it reaches a target underground (as Hurricane reaches one in the sky). A wind move, as Hurricane.
  sandtempest: {
    num: 10006, accuracy: 70, basePower: 110, category: 'Special', name: 'Sand Tempest', pp: 10, priority: 0,
    flags: { protect: 1, mirror: 1, metronome: 1, wind: 1 },
    onEffectiveness(this: any, typeMod: number, _t: any, type: string) { return typeMod + this.dex.getEffectiveness('Rock', type); },
    onModifyMove(move: any, _p: any, target: any) { if (target?.effectiveWeather() === 'sandstorm') move.accuracy = true; },
    secondary: { chance: 30, boosts: { accuracy: -1 } }, target: 'normal', type: 'Ground', contestType: 'Tough',
  },
  // 서리광격 (Mightyena-Pomona's own idea; owner's design): wrapped in cold, it lashes out at anything. While its user is
  // confused: power x2, it never hits itself that turn (the confusion condition below), and in doubles it flies at a random
  // foe instead of the chosen one. 20% Defense -1 (a secondary: Sheer Force trades it for x1.3).
  frostfrenzy: {
    num: 10050, accuracy: 100, basePower: 75, category: 'Physical', name: 'Frost Frenzy', pp: 10, priority: 0,
    flags: { contact: 1, protect: 1, mirror: 1, metronome: 1 },
    basePowerCallback(pokemon: any, _t: any, move: any) { return pokemon.volatiles['confusion'] ? move.basePower * 2 : move.basePower; },
    onModifyTarget(this: any, relay: any, pokemon: any, _t: any, move: any) {
      if (pokemon.volatiles['confusion'] && this.gameType !== 'singles') relay.target = this.getRandomTarget(pokemon, move);
    },
    secondary: { chance: 20, boosts: { def: -1 } }, target: 'normal', type: 'Ice', contestType: 'Tough',
  },
  // 퀸즈힐 (Tsareena-Pomona's signature; owner's design): a kick with its jewelled heels, Flower Trick's rule in Fairy
  // (always a critical hit) but it can miss.
  queensheels: {
    num: 10051, accuracy: 100, basePower: 70, category: 'Physical', name: "Queen's Heels", pp: 10, priority: 0,
    flags: { contact: 1, protect: 1, mirror: 1, metronome: 1 }, willCrit: true, secondary: null, target: 'normal', type: 'Fairy', contestType: 'Beautiful',
  },
  // 결전대비 (Lucario-Pomona's signature; owner's design): on its first turn out only (First Impression's rule), at the end of the
  // turn's order (priority -1), it spends a quarter of its max HP (Clangorous Soul's rule: fails at 1/4 or less) for +2 Attack,
  // Defense, Sp. Atk and Sp. Def. PP 1: once a battle.
  finalstand: {
    num: 10052, accuracy: true, basePower: 0, category: 'Status', name: 'Final Stand', pp: 1, noPPBoosts: true, priority: -1,
    flags: { snatch: 1, metronome: 1 },
    onTry(this: any, source: any) {
      if (source.activeMoveActions > 1) { this.hint('Final Stand only works on your first turn out.'); return false; }
      if (source.hp <= source.maxhp / 4 || source.maxhp === 1) return false;
    },
    onTryHit(this: any, _p: any, _t: any, move: any) {
      if (!this.boost(move.boosts)) return null;
      delete move.boosts;
    },
    onHit(this: any, pokemon: any) { this.directDamage(pokemon.maxhp / 4); },
    boosts: { atk: 2, def: 2, spa: 2, spd: 2 }, secondary: null, target: 'self', type: 'Ground', contestType: 'Tough',
  },
  // 트리플유닛 (Probopass): Triple Axel in Steel, fired by its Mini-Noses, so it never touches (owner's call).
  tripleunit: { ...M.tripleaxel, num: 10004, name: 'Triple Unit', type: 'Steel', flags: { protect: 1, mirror: 1, metronome: 1 }, contestType: 'Cool' },
  // 뎀프시롤 (Hitmonchan): at the start of the turn (priority +5, like Focus Punch's focusing) it weaves for +1 evasion,
  // then punches last (priority -3, power 125); hit before it punches and it fails, as Focus Punch does.
  dempseyroll: {
    num: 10005, accuracy: 100, basePower: 125, category: 'Physical', name: 'Dempsey Roll', pp: 10, priority: -3,
    flags: { ...M.focuspunch.flags },
    priorityChargeCallback(pokemon: any) { pokemon.addVolatile('dempseyroll'); },
    beforeMoveCallback(this: any, pokemon: any) {
      if (pokemon.volatiles['dempseyroll']?.lostFocus) {
        this.add('cant', pokemon, 'Dempsey Roll', 'Dempsey Roll');
        return true;
      }
    },
    condition: {
      duration: 1,
      onStart(this: any, pokemon: any) {
        this.add('-singleturn', pokemon, 'move: Dempsey Roll');
        this.boost({ evasion: 1 }, pokemon, pokemon);
      },
      onHit(this: any, _p: any, _s: any, move: any) { if (move.category !== 'Status') this.effectState.lostFocus = true; },
      onTryAddVolatile(status: any) { if (status.id === 'flinch') return null; },
    },
    target: 'normal', type: 'Fighting', contestType: 'Tough',
  },
  // 프레젠트: never misses; 산타의 자루 makes it always 120 power on a foe and always a heal on a partner.
  present: {
    ...M.present, accuracy: true,
    onModifyMove(this: any, move: any, user: any, target: any) {
      if (!user.hasAbility('santasack')) return present.call(this, move, user, target);
      if (target && target !== user && user.isAlly(target)) { move.heal = [1, 4]; move.infiltrates = true; } else move.basePower = 120;
    },
  },
  // 헤롱헤롱: 러브웨이브's ignores the genders.
  attract: {
    ...M.attract,
    condition: {
      ...M.attract.condition,
      onStart(this: any, p: any, source: any, effect: any) {
        if (effect?.id !== 'lovewave') return attractStart.call(this, p, source, effect);
        if (!this.runEvent('Attract', p, source)) return false;
        this.add('-start', p, 'Attract');
      },
    },
  },
};
/** New abilities. */
export const CUSTOM_ABILITIES: Record<string, any> = {
  // 유성권: punching moves use the user's Sp. Def instead of its Attack (Body Press style; the target still uses Defense).
  meteorfist: {
    num: 10001, name: 'Meteor Fist', rating: 3, flags: {},
    onModifyMove(move: any) { if (move.flags['punch'] && move.category !== 'Status') move.overrideOffensiveStat = 'spd'; },
  },
  // 산타의 자루 (Delibird): its Present (moves above).
  santasack: { num: 10002, name: 'Santa Sack', rating: 3, flags: {} },
  // 예리한 선율 (Kricketune): sound attacks always land a critical hit and do 30% more.
  sharpmelody: {
    num: 10003, name: 'Sharp Melody', rating: 3.5, flags: {},
    onModifyMove(move: any) { if (move.flags['sound'] && move.category !== 'Status') move.willCrit = true; },
    onBasePowerPriority: 23,
    onBasePower(this: any, _bp: number, _a: any, _d: any, move: any) { if (move.flags['sound']) return this.chainModify([5325, 4096]); },
  },
  // 화려한 날갯짓 (Beautifly): every Bug or Flying special move it uses raises its Speed.
  gorgeouswings: {
    num: 10004, name: 'Gorgeous Wings', rating: 3, flags: {},
    onAfterMove(this: any, user: any, _t: any, move: any) {
      if (user.hp && move.category === 'Special' && (move.type === 'Bug' || move.type === 'Flying')) this.boost({ spe: 1 }, user, user);
    },
  },
  // 모래정령 (Flygon): Levitate (Pokemon#isGrounded below) that also whips up a sandstorm on entry.
  sandspirit: {
    num: 10006, name: 'Sand Spirit', rating: 4, flags: { breakable: 1 },
    onStart(this: any) { this.field.setWeather('sandstorm'); },
  },
  // 난폭한엄니 (Mightyena): biting moves do double damage when it moves before the target (Fishious Rend's rule).
  savagefang: {
    num: 10007, name: 'Savage Fang', rating: 3.5, flags: {},
    onBasePowerPriority: 21,
    onBasePower(this: any, _bp: number, _a: any, target: any, move: any) {
      if (move.flags['bite'] && target && (target.newlySwitched || this.queue.willMove(target))) return this.chainModify(2);
    },
  },
  // 불꽃질주 (Rapidash): Gale Wings for Fire moves (at full HP).
  flamerush: {
    num: 10008, name: 'Flame Rush', rating: 4, flags: {},
    onModifyPriority(priority: number, user: any, _t: any, move: any) { if (move?.type === 'Fire' && user.hp === user.maxhp) return priority + 1; },
  },
  // 작열모피 (Flareon): its and its partners' Fire moves x1.3 (Steely Spirit style); contact moves other than Water ones do half,
  // Water moves double (like Fluffy's Fire weakness).
  blazingfur: {
    num: 10009, name: 'Blazing Fur', rating: 3.5, flags: { breakable: 1 },
    onAllyBasePowerPriority: 22,
    onAllyBasePower(this: any, _bp: number, _a: any, _d: any, move: any) { if (move.type === 'Fire') return this.chainModify([5325, 4096]); },
    onSourceModifyDamage(this: any, _d: number, _s: any, _t: any, move: any) {
      if (move.type === 'Water') return this.chainModify(2); // its weakness: Water moves do double (owner's call)
      if (move.flags['contact']) return this.chainModify(0.5);
    },
  },
  // 삼불원 (Simisage / Simisear / Simipour): Adaptability's rule at 1.8x (2.2x for a Tera into its own type), and
  // moves of its own types never miss.
  simianmastery: {
    num: 10010, name: 'Simian Mastery', rating: 4, flags: {},
    onModifySTAB(stab: number, source: any, _t: any, move: any) {
      if (move.forceSTAB || source.hasType(move.type)) return stab === 2 ? 2.2 : 1.8;
    },
    onModifyMove(move: any, pokemon: any) { if (move.forceSTAB || pokemon.hasType(move.type)) move.accuracy = true; },
  },
  // 협각 (Ariados): contact moves on a slower foe always land a critical hit.
  keenpincer: {
    num: 10011, name: 'Keen Pincer', rating: 3, flags: {},
    onModifyCritRatio(critRatio: number, source: any, target: any, move: any) {
      if (target && move?.flags['contact'] && target.getStat('spe') < source.getStat('spe')) return 5;
      return critRatio;
    },
  },
  // 여왕의명령 (Vespiquen): hazards do nothing to it (as with Heavy-Duty Boots: Pokemon#hasItem below); at full HP its
  // Defense and Sp. Def are x1.3.
  queenscommand: {
    num: 10012, name: "Queen's Command", rating: 3.5, flags: { breakable: 1 },
    onModifyDefPriority: 6,
    onModifyDef(this: any, _d: number, pokemon: any) { if (pokemon.hp >= pokemon.maxhp) return this.chainModify([5325, 4096]); },
    onModifySpDPriority: 6,
    onModifySpD(this: any, _d: number, pokemon: any) { if (pokemon.hp >= pokemon.maxhp) return this.chainModify([5325, 4096]); },
  },
  // 여왕의광채 (Tsareena-Pomona's hidden ability; owner's design): while a partner stands beside it, foes can't choose it as
  // the target of a single-target move (no ability lets them: Stalwart / Propeller Tail only beat redirection). Spread moves
  // still hit it, and so does a move chosen before the partner came in. Its item can't be taken or destroyed by others
  // (Sticky Hold's rule); items it uses up itself go as usual. The choice check: Battle#validTargetLoc below.
  queenlyradiance: {
    num: 10015, name: 'Queenly Radiance', rating: 3, flags: { breakable: 1 },
    onTakeItem(this: any, _item: any, pokemon: any, source: any) {
      if (!pokemon.hp || pokemon.item === 'stickybarb') return;
      if ((source && source !== pokemon) || this.activeMove?.id === 'knockoff') {
        this.add('-activate', pokemon, 'ability: Queenly Radiance');
        return false;
      }
    },
  },
  // 메일스트롬 (Mega Empoleon; owner's design): Drizzle on entry, and its Speed x1.1 in rain (any rain; x1.5 until the 2026-12 trim).
  maelstrom: {
    num: 10016, name: 'Maelstrom', rating: 4, flags: {},
    onStart(this: any) { this.field.setWeather('raindance'); },
    onModifySpe(this: any, _spe: number, pokemon: any) {
      if (['raindance', 'primordialsea'].includes(pokemon.effectiveWeather())) return this.chainModify(1.1);
    },
  },
  // 지탱의힘 (Mega Torterra; owner's design): super-effective hits do 0.8 (3/4 until the 2026-12 trim; Mold Breaker skips only this part),
  // and after any damaging move it heals 1/16 of its max HP, once per move (the first hit of a multi-hit move).
  sustainingpower: {
    num: 10017, name: 'Sustaining Power', rating: 3.5, flags: {},
    onSourceModifyDamage(this: any, _d: number, _source: any, target: any, move: any) {
      if (move.ignoreAbility) return;
      if (target.getMoveHitData(move).typeMod > 0) return this.chainModify(0.8);
    },
    onDamagingHit(this: any, _damage: number, target: any, _source: any, move: any) {
      if (!target.hp || (move.hit ?? 1) > 1) return;
      this.heal(target.baseMaxhp / 16, target, target);
    },
  },
  // 순환의고리 (Mega Serperior, Ouroboros; owner's design): a stat its OWN move lowered rises by twice the drop at the end of the
  // next turn, 1.5x rounded up (2x until the 2026-12 trim; Leaf Storm -2 -> +3 a turn later = +1); drops from foes / hazards don't count. It also heals 1/5 of every hit's damage
  // (was 1/3, trimmed 2026-12).
  // Pending rises live in p.m.cycle ([turn, boosts]) so a reload keeps them; leaving the field clears them.
  cyclering: {
    num: 10018, name: 'Cycle Ring', rating: 4.5, flags: {},
    onStart(this: any, pokemon: any) { pokemon.m.cycle = []; },
    onEnd(this: any, pokemon: any) { pokemon.m.cycle = []; },
    onTryBoost(this: any, _boost: any, target: any, source: any, effect: any) {
      target.m.cycleBefore = source === target && effect?.effectType === 'Move' ? { ...target.boosts } : null;
    },
    onAfterBoost(this: any, _boost: any, target: any) {
      const before = target.m.cycleBefore; target.m.cycleBefore = null;
      if (!before) return;
      const rise: Record<string, number> = {};
      for (const k of Object.keys(before)) if (target.boosts[k] < before[k]) rise[k] = Math.ceil((before[k] - target.boosts[k]) * 1.5);
      if (Object.keys(rise).length) (target.m.cycle ??= []).push([this.turn, rise]);
    },
    onResidualOrder: 28, onResidualSubOrder: 2,
    onResidual(this: any, pokemon: any) {
      const list: [number, Record<string, number>][] = pokemon.m.cycle ?? [];
      const due = list.filter(([t]) => t < this.turn);
      if (!due.length) return;
      pokemon.m.cycle = list.filter(([t]) => t >= this.turn);
      const sum: Record<string, number> = {};
      for (const [, b] of due) for (const k in b) sum[k] = (sum[k] ?? 0) + b[k];
      this.boost(sum, pokemon, pokemon);
    },
    onDamagingHit(this: any, damage: number, target: any) {
      if (target.hp && damage > 0) this.heal(Math.max(1, Math.floor(damage / 5)), target, target);
    },
  },
  // 뒤랑달 (Mega Samurott, Roland's unbreakable sword; owner's design): slicing moves x1.2 (x1.3 until the 2026-12 trim), and none of its stats can be lowered,
  // by foes (Clear Body's rule, Mold Breaker gets past it); its own moves' drops (Close Combat...) happen since the 2026-12 trim.
  durandal: {
    num: 10019, name: 'Durandal', rating: 4, flags: { breakable: 1 },
    onBasePowerPriority: 19,
    onBasePower(this: any, _bp: number, _p: any, _t: any, move: any) { if (move.flags.slicing) return this.chainModify([4915, 4096]); },
    onTryBoost(this: any, boost: any, target: any, source: any, effect: any) {
      let shown = false;
      if (source === target) return;
      if (source === target) return; // its own moves' drops do happen (since the 2026-12 trim)
      for (const k in boost) if (boost[k] < 0) {
        delete boost[k];
        if (source !== target && !effect?.secondaries && effect?.id !== 'octolock') shown = true;
      }
      if (shown) this.add('-fail', target, 'unboost', '[from] ability: Durandal', '[of] ' + target);
    },
  },
  // 기생 (Mega Parasect; owner's design): a foe that knocks it out with a move is taken over by the mushroom and loses 1/8 of its
  // max HP at the end of every turn until it leaves the field (not Baton Passed; Magic Guard takes none).
  parasitism: {
    num: 10020, name: 'Parasitism', rating: 3, flags: {},
    onFaint(this: any, target: any, source: any, effect: any) {
      if (!source || source === target || !source.hp || source.isAlly(target) || effect?.effectType !== 'Move') return;
      this.add('-ability', target, 'Parasitism');
      source.addVolatile('parasitism', target);
    },
    condition: {
      noCopy: true,
      onStart(this: any, pokemon: any) { this.add('-start', pokemon, 'Parasitism'); },
      onResidualOrder: 8, onResidualSubOrder: 1,
      onResidual(this: any, pokemon: any) { this.damage(pokemon.baseMaxhp / 8, pokemon, pokemon); },
    },
  },
  // 풍요의뿔 (Mega Tropius; owner's design): 1/16 of its max HP back every turn, 1/8 while Grassy Terrain reaches it (Grassy
  // Terrain's own healing comes on top).
  hornofplenty: {
    num: 10021, name: 'Horn of Plenty', rating: 3.5, flags: {},
    onResidualOrder: 5, onResidualSubOrder: 3,
    onResidual(this: any, pokemon: any) {
      const grassy = this.field.isTerrain('grassyterrain') && pokemon.isGrounded() && !pokemon.isSemiInvulnerable();
      this.heal(pokemon.baseMaxhp / (grassy ? 8 : 16), pokemon, pokemon);
    },
  },
  // 무아 (Mega Bronzong; owner's design): on entry every stat change on the field goes back to 0, and while it is there nobody's
  // stats change, its own and its partner's included (Mold Breaker doesn't get past it: it isn't aimed at anyone).
  selflessness: {
    num: 10022, name: 'Selflessness', rating: 4, flags: {},
    onStart(this: any, pokemon: any) {
      this.add('-ability', pokemon, 'Selflessness');
      const active = this.getAllActive();
      if (!active.some((p: any) => Object.values(p.boosts as Record<string, number>).some(n => n))) return;
      this.add('-clearallboost');
      for (const p of active) p.clearBoosts();
    },
    onAnyTryBoost(this: any, boost: any, target: any, _source: any, effect: any) {
      const keys = Object.keys(boost).filter(k => boost[k]);
      for (const k in boost) delete boost[k];
      // Said once for a move or ability that is about the change itself, not for a hit's side effect.
      if (keys.length && effect && !effect.secondaries && !(effect.effectType === 'Move' && effect.category !== 'Status')) {
        this.add('-activate', this.effectState.target, 'ability: Selflessness', target);
      }
    },
  },
  // 모래굳히기 (Mega Palossand; owner's design): 1/8 of its max HP back every turn of a sandstorm, which never hurts it.
  sandhardening: {
    num: 10023, name: 'Sand Hardening', rating: 3, flags: {},
    onWeather(this: any, target: any, _source: any, effect: any) {
      if (effect.id === 'sandstorm') this.heal(target.baseMaxhp / 8, target, target);
    },
    onImmunity(type: string) { if (type === 'sandstorm') return false; },
  },
  // 투시안광 (Luxray): its moves ignore evasion, Substitute and screens (Infiltrator's rule); contact hits raise its Speed.
  xrayvision: {
    num: 10013, name: 'X-ray Vision', rating: 3, flags: {},
    onModifyMove(move: any) { move.infiltrates = true; move.ignoreEvasion = true; },
    onDamagingHit(this: any, _d: number, target: any, source: any, move: any) {
      if (this.checkMoveMakesContact(move, source, target)) this.boost({ spe: 1 }, target, target);
    },
  },
  // 위빙 (Hitmonchan): each contact move a foe uses on it (missed or useless included, not one Protect-like moves
  // stopped) gives +1 evasion after that move; each move of a foe it dodges gives +1 Attack and Speed.
  // State: abilityState (survives a reload); a dodge is read from the log of that move.
  weaving: {
    num: 10014, name: 'Weaving', rating: 3.5, flags: {},
    onFoeBeforeMove(this: any) { this.effectState.mark = this.log.length; this.effectState.tried = false; },
    onTryHitPriority: -10, // after Protect / Wide Guard / Quick Guard (3-4): what they stop does not count
    onTryHit(this: any, target: any, source: any, move: any) {
      if (source !== target && !target.isAlly(source) && move.flags['contact']) this.effectState.tried = true;
    },
    onFoeAfterMove(this: any, source: any) {
      const me = this.effectState.target;
      const mark = this.effectState.mark;
      const tried = this.effectState.tried;
      this.effectState.mark = undefined;
      this.effectState.tried = false;
      if (!me?.hp || !me.isActive || typeof mark !== 'number') return;
      const dodged = this.log.slice(mark).some((l: string) => { const x = l.split('|'); return x[1] === '-miss' && x[2] === String(source) && x[3] === String(me); });
      if (tried) this.boost({ evasion: 1 }, me, me);
      if (dodged && me.hp) this.boost({ atk: 1, spe: 1 }, me, me);
    },
  },
  // 교활함 (Liepard, owner's design): status moves get +0.5 priority (after +1 moves, before 0 ones) and, like Prankster, fail
  // on a Dark-type foe (moves at allies and untargeted ones are fine). A contact move takes every positive stat stage of its
  // target the moment it is used: after the move's own checks (Fake Out after the first turn, Protect in a row: those fail
  // first) and before Protect, accuracy, immunity or Substitute; nothing when it cannot move (BeforeMove stops the move).
  cunning: {
    num: 10015, name: 'Cunning', rating: 4, flags: {},
    onModifyPriority(priority: number, _p: any, _t: any, move: any) {
      if (move?.category === 'Status') { move.cunningBoosted = true; return priority + 0.5; }
    },
    onSourceTryHitPriority: -10, // after Protect and the like (3-4), as Prankster's immunity comes after them
    onSourceTryHit(this: any, target: any, source: any, move: any) {
      if (!move.cunningBoosted || target === source || target.isAlly(source) || this.dex.getImmunity('prankster', target)) return;
      this.add('-immune', target);
      return null;
    },
    onPrepareHit(this: any, source: any, target: any, move: any) {
      if (!target || target === source || !move.flags['contact']) return;
      const boosts: Record<string, number> = {};
      for (const [stat, n] of Object.entries(target.boosts as Record<string, number>)) if (n > 0) boosts[stat] = n;
      if (!Object.keys(boosts).length) return;
      this.add('-ability', source, 'Cunning'); // "[레파르다스의 교활함]", then the theft (the boosts carry no second banner)
      this.add('-clearpositiveboost', target, source, 'ability: Cunning');
      this.boost(boosts, source, source, move);
      target.setBoost(Object.fromEntries(Object.keys(boosts).map(k => [k, 0])));
    },
  },
  // 맹독비늘 (Dustox): Flame Body with bad poison.
  toxicscales: {
    num: 10005, name: 'Toxic Scales', rating: 2, flags: {},
    onDamagingHit(this: any, _d: number, target: any, source: any, move: any) {
      if (this.checkMoveMakesContact(move, source, target) && this.randomChance(3, 10)) source.trySetStatus('tox', target);
    },
  },
};
/** Species changes: ability slots. */
export const ABILITY_SLOTS: Record<string, Record<string, string>> = {
  ledian: { H: 'Meteor Fist' },
  delibird: { H: 'Santa Sack' },
  kricketune: { 1: 'Technician', H: 'Sharp Melody' },
  beautifly: { H: 'Gorgeous Wings' },
  dustox: { H: 'Toxic Scales' },
  flygon: { H: 'Sand Spirit' },
  mightyena: { H: 'Savage Fang' },
  rapidash: { H: 'Flame Rush' },
  flareon: { H: 'Blazing Fur' },
  simisage: { H: 'Simian Mastery' }, simisear: { H: 'Simian Mastery' }, simipour: { H: 'Simian Mastery' },
  ariados: { H: 'Keen Pincer' },
  vespiquen: { H: "Queen's Command" },
  probopass: { H: 'Steelworker' },
  luxray: { H: 'X-ray Vision' },
  hitmonchan: { H: 'Weaving' },
  liepard: { H: 'Cunning' },
};
/** Moves taken away from originals (owner's calls): Curse from the Torterra line (Mega Torterra would wall everything with it). */
export const CUSTOM_DROP_MOVES: Record<string, string[]> = { turtwig: ['curse'], grotle: ['curse'], torterra: ['curse'] };
/** Moves added as machine moves (bought like any TM move; dex.ts merges them into the learnset table). 모래폭풍: the sand Pokemon. */
export const CUSTOM_MACHINE_MOVES: Record<string, string[]> = Object.fromEntries([
  'larvitar', 'pupitar', 'tyranitar', 'nosepass', 'probopass', 'sandygast', 'palossand', 'sandyshocks', 'cacnea', 'cacturne',
  'hippopotas', 'hippowdon', 'roggenrola', 'boldore', 'gigalith', 'silicobra', 'sandaconda',
].map(id => [id, ['sandtempest']]));
// 서리광격: wild biters and brawlers wrapped in cold (lore; Mightyena-Pomona learns it by level in regionForms.ts).
for (const id of ['sneasel', 'weavile', 'cubchoo', 'beartic', 'crabrawler', 'darumakagalar', 'darmanitangalar', 'glastrier']) (CUSTOM_MACHINE_MOVES[id] ??= []).push('frostfrenzy');
// Mega Samurott's swords (owner's call): the Oshawott line (not Hisuian Samurott) buys Aqua Cutter and Sacred Sword (King Sword is in newMoves.ts, Hisuian Samurott taken off it).
for (const id of ['oshawott', 'dewott', 'samurott']) (CUSTOM_MACHINE_MOVES[id] ??= []).push('aquacutter', 'sacredsword'); // King Sword: newMoves.ts
// The 2026-12 Megas (owner's call): 메가트로피우스 is Grass/Fairy and 메가파라섹트 Grass/Ghost, so the originals can buy attacks of those types.
for (const [id, moves] of Object.entries({ tropius: ['drainingkiss', 'dazzlinggleam'], paras: ['shadowclaw'], parasect: ['shadowclaw'] })) (CUSTOM_MACHINE_MOVES[id] ??= []).push(...moves);
for (const [id, moves] of Object.entries(NEW_MACHINE_MOVES)) CUSTOM_MACHINE_MOVES[id] = [...(CUSTOM_MACHINE_MOVES[id] ?? []), ...moves];
/** Base stat changes (added to the original). */
export const STAT_BUFFS: Record<string, Partial<Record<'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe', number>>> = {
  kricketune: { spa: 20, spe: 16 }, probopass: { atk: 20 }, luxray: { atk: 10 }, gumshoos: { atk: 5 },
};
/** Level-up moves added to the learnsets (dex.ts merges them into the compact table). */
export const CUSTOM_LEVEL_MOVES: Record<string, [number, string][]> = { ledian: [[45, 'meteorbarrage']], luvdisc: [[1, 'lovewave']], dewgong: [[40, 'acrobaticdance']],
  probopass: [[1, 'tripleunit']], hitmonchan: [[1, 'dempseyroll']],
  trapinch: [[32, 'sandtempest']], vibrava: [[32, 'sandtempest']], flygon: [[32, 'sandtempest']],
  barboach: [[14, 'bite']], whiscash: [[14, 'bite'], [39, 'jawlock']], // Mega Whiscash's Strong Jaw (owner's call; 드래곤팽: newMoves.ts)
};
for (const [id, moves] of Object.entries(NEW_LEVEL_MOVES)) CUSTOM_LEVEL_MOVES[id] = [...(CUSTOM_LEVEL_MOVES[id] ?? []), ...moves];

export const CUSTOM_KO = {
  // Names follow the official style: no spaces in move / ability names.
  moves: { meteorbarrage: '유성연타', lovewave: '러브웨이브', acrobaticdance: '곡예춤', nihillight: '니힐레이저', tripleunit: '트리플유닛', dempseyroll: '뎀프시롤', sandtempest: '모래폭풍', frostfrenzy: '서리광격', queensheels: '퀸즈힐', finalstand: '결전대비', ...NEW_MOVE_KO } as Record<string, string>,
  abilities: {
    meteorfist: '유성권', santasack: '산타의자루', sharpmelody: '예리한선율', gorgeouswings: '화려한날갯짓', toxicscales: '맹독비늘',
    sandspirit: '모래정령', savagefang: '난폭한엄니', flamerush: '불꽃질주', blazingfur: '작열모피',
    simianmastery: '삼불원', keenpincer: '협각', queenscommand: '여왕의명령', xrayvision: '투시안광', weaving: '위빙', cunning: '교활함', queenlyradiance: '여왕의광채', maelstrom: '메일스트롬', sustainingpower: '지탱의힘', cyclering: '순환의고리', durandal: '뒤랑달', parasitism: '기생', hornofplenty: '풍요의뿔', selflessness: '무아', sandhardening: '모래굳히기',
    // Legends Z-A / Champions abilities the name data lacks.
    eelevate: '천정부지', firemane: '불꽃의갈기', auraguard: '파동의방호', specialorder: '특상',
  } as Record<string, string>,
  moveDesc: {
    meteorbarrage: '별똥별처럼 3번 연속으로 주먹을 날린다. 반드시 급소에 맞는다.',
    lovewave: '사랑이 담긴 물결로 공격한다. 30% 확률로 성별과 관계없이 상대를 헤롱헤롱 상태로 만든다.',
    acrobaticdance: '물살을 타며 곡예처럼 춤을 춰서 자신의 공격과 스피드를 올린다.',
    tripleunit: '꼬마코 3개가 차례로 강철 빔을 쏜다. 맞을 때마다 위력이 올라간다. 3번 연속으로 공격하며 매번 명중 판정을 한다.',
    dempseyroll: '턴이 시작되자마자 몸을 흔들어 회피율을 올린 뒤, 마지막에 연타를 퍼붓는다. 그 전에 공격을 받으면 실패한다.',
    sandtempest: '거센 모래 폭풍으로 상대를 휘감아 공격한다. 땅타입이면서 바위타입이기도 하다. 모래바람일 때는 반드시 맞는다. 30% 확률로 상대의 명중률을 떨어뜨린다.',
    frostfrenzy: '차가운 기운을 온몸에 머금고 닥치는 대로 마구 공격한다. 자신이 혼란 상태일 때는 위력이 2배가 되고 혼란으로 자신을 공격하지 않지만, 공격할 상대를 고를 수 없다. 20% 확률로 상대의 방어를 떨어뜨린다.',
    queensheels: '장신구로 꾸민 굽으로 우아하게 걷어찬다. 반드시 급소에 맞는다.',
    finalstand: '자신의 체력을 최대 HP의 1/4만큼 깎아 결전에 대비한다. 스피드를 제외한 자신의 모든 능력이 크게 올라간다. 배틀에 나와서 바로 쓰지 않으면 성공할 수 없다. 우선도가 낮다.',
    ...NEW_MOVE_DESC,
    nihillight: '모든 것을 무로 되돌리는 빛을 내뿜어 상대 모두를 공격한다. 상대의 능력 변화와 페어리타입의 무효를 무시한다.',
  } as Record<string, string>,
  abilityDesc: {
    meteorfist: '펀치 기술의 피해를 공격 대신 자신의 특수방어로 계산한다.',
    santasack: '프레젠트가 상대에게는 항상 위력 120으로, 같은 편에게는 항상 회복으로 나간다.',
    sharpmelody: '소리 기술이 반드시 급소에 맞고 위력이 1.3배가 된다.',
    gorgeouswings: '벌레·비행 타입 특수 기술을 쓸 때마다 자신의 스피드가 1랭크 오른다.',
    toxicscales: '접촉한 상대를 30% 확률로 맹독 상태로 만든다.',
    sandspirit: '땅타입 기술을 받지 않는다(부유와 같다). 등장했을 때 모래바람을 일으킨다.',
    savagefang: '상대보다 먼저 공격하면 물기 기술의 위력이 2배가 된다.',
    flamerush: 'HP가 가득할 때 불꽃타입 기술을 먼저 쓸 수 있다.',
    simianmastery: '자신과 같은 타입의 기술 위력이 더욱 올라가고(1.5배 대신 1.8배), 반드시 맞는다.',
    keenpincer: '자신보다 느린 상대에게 쓰는 접촉 기술이 반드시 급소에 맞는다.',
    queenscommand: '바닥에 깔린 함정의 영향을 받지 않는다. HP가 가득할 때 방어와 특수방어가 1.3배가 된다.',
    xrayvision: '자신의 기술이 상대의 회피율 변화, 대타출동, 리플렉터·빛의장막·오로라베일을 무시한다. 접촉 기술에 맞으면 스피드가 오른다.',
    weaving: '상대가 자신에게 접촉 기술을 쓰면 회피율이 오른다. 상대의 기술을 피하면 공격과 스피드가 오른다.',
    cunning: '변화 기술을 조금 먼저 쓸 수 있다(우선도 +0.5, 악타입 상대에게는 통하지 않는다). 접촉 기술을 쓰면 명중 판정 전에 대상의 올라간 능력 변화를 빼앗는다.',
    maelstrom: '등장했을 때 비를 내리게 한다. 비가 내리는 동안 스피드가 1.1배가 된다.',
    sustainingpower: '효과가 굉장한 기술의 데미지를 0.8배로 줄여 받는다. 공격을 받으면 최대 HP의 1/16만큼 회복한다.',
    cyclering: '자신의 기술로 떨어진 능력이 다음 턴이 끝날 때 떨어진 만큼의 1.5배(올림)로 올라간다. 공격을 받으면 받은 데미지의 1/5만큼 HP를 회복한다.',
    durandal: '베는 기술의 위력이 1.2배가 된다. 상대에 의해 능력이 떨어지지 않는다.',
    parasitism: '자신을 기술로 쓰러뜨린 상대에게 기생한다. 기생당한 포켓몬은 교체할 때까지 매 턴 최대 HP의 1/8만큼 피해를 입는다.',
    hornofplenty: '매 턴 최대 HP의 1/16만큼 회복한다. 그래스필드의 영향을 받는 동안에는 1/8만큼 회복한다.',
    selflessness: '배틀에 나왔을 때 필드에 있는 모든 포켓몬의 능력 변화를 되돌린다. 이 포켓몬이 있는 동안에는 자신과 같은 편을 포함해 누구의 능력도 변하지 않는다.',
    sandhardening: '모래바람일 때 매 턴 최대 HP의 1/8만큼 회복한다. 모래바람의 피해를 입지 않는다.',
    queenlyradiance: '같은 편이 곁에 있는 동안 상대가 하나를 노리는 기술의 대상으로 고를 수 없다. 상대가 지닌 도구를 빼앗거나 없앨 수 없다.',
    blazingfur: '자신과 같은 편의 불꽃타입 기술 위력이 1.3배가 된다. 물타입이 아닌 접촉 기술로 받는 피해가 절반이 되지만, 물타입 기술로 받는 피해는 2배가 된다.',
    dragonize: '노말타입 기술이 드래곤타입이 되고 위력이 1.2배가 된다.',
    eelevate: '땅타입 기술과 바닥에 깔린 함정의 영향을 받지 않는다. 상대를 쓰러뜨리면 가장 높은 능력이 1랭크 오른다.',
    firemane: '불꽃타입 기술의 위력이 1.5배가 된다.',
    megasol: '자신의 기술은 항상 쾌청 상태인 것처럼 쓴다.',
    piercingdrill: '접촉 기술이 방어 같은 기술을 뚫고 원래의 1/4 피해를 준다.',
    spicyspray: '공격을 받으면 공격한 상대를 화상 상태로 만든다.',
    auraguard: '파동의 힘으로 몸을 지켜 접촉 기술로 받는 피해가 절반이 된다.',
    specialorder: '등장했을 때 특수공격이 1랭크 오른다.',
  } as Record<string, string>,
};
/** Changed moves whose own Korean description no longer fits. */
export const CUSTOM_MOVE_DESC_OVERRIDE: Record<string, string> = {
  powershift: '자신의 공격과 방어를 바꾼다.',
  present: '덫을 설치한 상자를 상대에게 건네어 공격한다. 반드시 맞는다. HP가 회복돼버릴 때도 있다.',
  // Pokemon Champions' changes (champions.ts).
  direclaw: '파괴적인 손톱으로 할퀸다. 30% 확률로 상대를 잠듦·독·마비 중 하나로 만든다.',
  freezedry: '상대를 급격히 차갑게 하여 공격한다. 물타입 포켓몬에게도 효과가 굉장해진다.',
  makeitrain: '대량의 동전을 던져 상대 모두를 공격한다. 공격한 뒤 자신의 특수공격이 2랭크 떨어진다.',
  toxicthread: '독이 섞인 실을 뿜어낸다. 상대를 독 상태로 만들고 스피드를 크게 떨어뜨린다.',
  saltcure: '매 턴 상대에게 최대 HP의 1/16 피해(강철·물 타입은 1/8).',
  milkdrink: '자신 또는 같은 편의 최대 HP 절반을 회복한다.',
  belch: '상대를 향해 트림을 하여 데미지를 준다.',
};
/** Abilities whose Korean description no longer fits (Pokemon Champions' changes). */
export const CUSTOM_ABILITY_DESC_OVERRIDE: Record<string, string> = {
  toxicboost: '독 상태가 되었을 때 물리 기술의 위력이 2배가 된다.',
  stalwart: '상대의 기술을 끌어모으는 특성이나 기술의 영향을 받지 않고, 대타출동도 무시하고 공격한다.',
  healer: '같은 편의 상태 이상을 50% 확률로 회복시킨다.',
  runaway: '교체를 막는 효과를 받지 않는다. 야생 포켓몬으로부터 반드시 도망칠 수 있다.',
  unseenfist: '접촉 기술이 방어 같은 기술을 뚫고 원래의 1/4 피해를 준다.',
};

Object.assign(M, CUSTOM_MOVES, NEW_MOVES);
// 서리광격: a confused user never hits itself with it (the turn still counts down the confusion).
{
  const C = Dex.data.Conditions as any;
  const before = C.confusion.onBeforeMove;
  C.confusion = {
    ...C.confusion,
    onBeforeMove(this: any, pokemon: any, target: any, move: any) {
      if (move?.id !== 'frostfrenzy') return before.call(this, pokemon, target, move);
      const v = pokemon.volatiles['confusion'];
      if (!--v.time) { pokemon.removeVolatile('confusion'); return; }
      this.add('-activate', pokemon, 'confusion');
    },
  };
}
Object.assign(A, CUSTOM_ABILITIES);
/** The original ability in each replaced slot (the 고유 요소 도감 shows before → after). */
export const ABILITY_SLOTS_BEFORE: Record<string, Record<string, string | undefined>> = {};
for (const [id, slots] of Object.entries(ABILITY_SLOTS)) {
  ABILITY_SLOTS_BEFORE[id] = Object.fromEntries(Object.keys(slots).map(k => [k, P[id].abilities[k]]));
  P[id] = { ...P[id], abilities: { ...P[id].abilities, ...slots } };
}
for (const [id, add] of Object.entries(STAT_BUFFS)) {
  const bs = { ...P[id].baseStats };
  for (const [k, n] of Object.entries(add)) bs[k] += n!;
  P[id] = { ...P[id], baseStats: bs };
}
// Fan-made Mega Evolutions (owner's call; sprites from fan packs via tools/fanmega.py, credits in Settings): stats and
// abilities as their authors made them. Stones are sold like any Mega Stone.
export const FAN_MEGAS: Record<string, { base: string; stone: string; stoneName: string; types: string[]; baseStats: Record<string, number>; ability: string; num: number }> = {
  flygonmega: { base: 'flygon', stone: 'flygonite', stoneName: 'Flygonite', types: ['Bug', 'Dragon'], ability: 'Compound Eyes', num: 10101,
    baseStats: { hp: 105, atk: 90, def: 105, spa: 110, spd: 100, spe: 110 } }, // Articuno's Mega Flygon, Atk / SpA swapped (owner's call: special, Compound Eyes on inaccurate special moves); Spe 130 -> 120, HP 90 -> 100 (trimmed 2026-12)
  jumpluffmega: { base: 'jumpluff', stone: 'jumpluffite', stoneName: 'Jumpluffite', types: ['Grass', 'Flying'], ability: 'Wind Rider', num: 10102,
    baseStats: { hp: 75, atk: 85, def: 70, spa: 85, spd: 125, spe: 120 } }, // Pokémon Azabache's Mega Jumpluff
  // The owner's own (Sinnoh starters): Mega Empoleon as Poseidon, a mixed attacker; Mega Torterra as the Hindu world turtle, a slow wall.
  empoleonmega: { base: 'empoleon', stone: 'empoleonite', stoneName: 'Empoleonite', types: ['Water', 'Steel'], ability: 'Maelstrom', num: 10104,
    baseStats: { hp: 84, atk: 131, def: 98, spa: 126, spd: 106, spe: 85 } },
  torterramega: { base: 'torterra', stone: 'torterrite', stoneName: 'Torterrite', types: ['Grass', 'Ground'], ability: 'Sustaining Power', num: 10105,
    baseStats: { hp: 105, atk: 109, def: 155, spa: 75, spd: 125, spe: 56 } },
  // The owner's own (Unova starters): Mega Serperior as Ouroboros, a mid-speed special attacker; Mega Samurott as Roland with Durandal.
  serperiormega: { base: 'serperior', stone: 'serperiorite', stoneName: 'Serperiorite', types: ['Grass'], ability: 'Cycle Ring', num: 10106,
    baseStats: { hp: 75, atk: 80, def: 125, spa: 120, spd: 128, spe: 100 } },
  samurottmega: { base: 'samurott', stone: 'samurottite', stoneName: 'Samurottite', types: ['Water', 'Steel'], ability: 'Durandal', num: 10107,
    baseStats: { hp: 95, atk: 140, def: 110, spa: 90, spd: 93, spe: 100 } },
  // The owner's own: Mega Infernape as Sun Wukong, a fast physical attacker (sprites drawn with PixelLab, tools/fanmega.py).
  infernapemega: { base: 'infernape', stone: 'infernapite', stoneName: 'Infernapite', types: ['Fire', 'Fighting'], ability: 'Technician', num: 10103,
    baseStats: { hp: 76, atk: 144, def: 86, spa: 109, spd: 81, spe: 138 } },
  // The owner's own, for little-used Pokemon (docs/mega-ideas.md): pictures from the owner's Gemini sheets.
  parasectmega: { base: 'parasect', stone: 'parasectite', stoneName: 'Parasectite', types: ['Grass', 'Ghost'], ability: 'Parasitism', num: 10108,
    baseStats: { hp: 60, atk: 105, def: 115, spa: 70, spd: 125, spe: 30 } },
  tropiusmega: { base: 'tropius', stone: 'tropiusite', stoneName: 'Tropiusite', types: ['Grass', 'Fairy'], ability: 'Horn of Plenty', num: 10109,
    baseStats: { hp: 99, atk: 98, def: 113, spa: 82, spd: 112, spe: 56 } }, // trimmed from 128 / 122 bulk (docs/mega-balance.md)
  whiscashmega: { base: 'whiscash', stone: 'whiscashite', stoneName: 'Whiscashite', types: ['Water', 'Dragon'], ability: 'Strong Jaw', num: 10110,
    baseStats: { hp: 110, atk: 128, def: 88, spa: 76, spd: 86, spe: 80 } },
  bronzongmega: { base: 'bronzong', stone: 'bronzongite', stoneName: 'Bronzongite', types: ['Steel', 'Ghost'], ability: 'Selflessness', num: 10111,
    baseStats: { hp: 67, atk: 94, def: 156, spa: 99, spd: 151, spe: 33 } },
  torkoalmega: { base: 'torkoal', stone: 'torkoalite', stoneName: 'Torkoalite', types: ['Fire'], ability: 'Steam Engine', num: 10112,
    baseStats: { hp: 70, atk: 85, def: 145, spa: 155, spd: 95, spe: 20 } },
  palossandmega: { base: 'palossand', stone: 'palossandite', stoneName: 'Palossandite', types: ['Ghost', 'Ground'], ability: 'Sand Hardening', num: 10113,
    baseStats: { hp: 85, atk: 75, def: 150, spa: 130, spd: 105, spe: 35 } },
};
const I = Dex.data.Items as any;
const FD = Dex.data.FormatsData as any;
for (const [id, m] of Object.entries(FAN_MEGAS)) {
  const base = P[m.base];
  const name = `${base.name}-Mega`;
  P[id] = { num: base.num, name, baseSpecies: base.name, forme: 'Mega', types: m.types, genderRatio: base.genderRatio, gender: base.gender,
    baseStats: m.baseStats, abilities: { 0: m.ability }, heightm: base.heightm, weightkg: base.weightkg, color: base.color,
    eggGroups: base.eggGroups, requiredItem: m.stoneName, battleOnly: base.name, gen: 9 };
  P[m.base] = { ...base, otherFormes: [...(base.otherFormes ?? []), name], formeOrder: [...(base.formeOrder ?? [base.name]), name] };
  FD[id] = { tier: 'OU', isNonstandard: null };
  I[m.stone] = { name: m.stoneName, spritenum: 0, megaStone: { [base.name]: name }, itemUser: [base.name], num: m.num, gen: 9,
    onTakeItem(item: any, source: any) { return !item.megaStone?.[source.baseSpecies.baseSpecies]; } };
}

// 모래폭풍 reaches a Pokemon underground, as Earthquake and Magnitude do (it takes normal damage, not double).
const dig = M.dig.condition;
M.dig = { ...M.dig, condition: { ...dig, onInvulnerability(this: any, target: any, source: any, move: any) {
  if (move.id === 'sandtempest') return;
  return dig.onInvulnerability.call(this, target, source, move);
} } };

// 모래정령 floats like Levitate (the simulator names Levitate / Eelevate in Pokemon#isGrounded).
const grounded = (Pokemon.prototype as any).isGrounded;
(Pokemon.prototype as any).isGrounded = function (this: any, negateImmunity = false) {
  const g = grounded.call(this, negateImmunity);
  if (!g || !this.hasAbility('sandspirit') || this.battle.suppressingAbility(this)) return g;
  if ('gravity' in this.battle.field.pseudoWeather || this.volatiles['ingrain'] || this.volatiles['smackdown'] || (!this.ignoringItem() && this.item === 'ironball')) return g;
  return null;
};

// 여왕의명령 counts as Heavy-Duty Boots: the simulator's hazards ask Pokemon#hasItem('heavydutyboots') and nothing else does.
const hasItem = (Pokemon.prototype as any).hasItem;
(Pokemon.prototype as any).hasItem = function (this: any, item: string | string[]) {
  if (item === 'heavydutyboots' && this.hasAbility('queenscommand')) return true;
  return hasItem.call(this, item);
};

// 여왕의광채: while a foe chooses its move, a Pokemon with it and a partner beside it is no valid single target. Only the
// choice is checked (Side#chooseMove), so a move chosen earlier still lands, and the simulator's own retargeting is untouched.
export function queenShielded(target: any, source?: any): boolean {
  if (!target || target.fainted || !target.isActive || (source && target.isAlly(source))) return false;
  if (!target.hasAbility('queenlyradiance')) return false;
  // The partner must be one it can hide behind: two of them side by side don't hide each other.
  return target.allies().some((a: any) => !a.fainted && !a.hasAbility('queenlyradiance'));
}
const SINGLE_TARGET = new Set(['normal', 'any', 'adjacentFoe']);
const chooseMove = (Side.prototype as any).chooseMove;
(Side.prototype as any).chooseMove = function (this: any, ...args: any[]) {
  this.battle.choosingFor = this;
  try { return chooseMove.apply(this, args); } finally { delete this.battle.choosingFor; }
};
const validTargetLoc = (Battle.prototype as any).validTargetLoc;
(Battle.prototype as any).validTargetLoc = function (this: any, targetLoc: number, source: any, targetType: string) {
  if (!validTargetLoc.call(this, targetLoc, source, targetType)) return false;
  if (!this.choosingFor || !targetLoc || !SINGLE_TARGET.has(targetType)) return true;
  return !queenShielded(source.getAtLoc(targetLoc), source);
};

// 잡아뜯기: a torn item does nothing for the rest of the battle (완전 운빨 대전's own ignoringItem asks the same: luckFormat.ts).
const ignoringItem = (Pokemon.prototype as any).ignoringItem;
(Pokemon.prototype as any).ignoringItem = function (this: any, isFling = false) {
  return rippedItem(this) || ignoringItem.call(this, isFling);
};
// 타임리콜: every turn's end, sides with a user remember their active Pokemon's state (kept in the battle: p.m.timeLog).
const endTurn = (Battle.prototype as any).endTurn;
(Battle.prototype as any).endTurn = function (this: any) {
  noteTimeShots(this);
  return endTurn.call(this);
};

// Forget anything read before the data changed (here and in champions.ts).
const dexAny = Dex as any;
for (const [table, cache] of [['moves', 'moveCache'], ['abilities', 'abilityCache'], ['items', 'itemCache'], ['conditions', 'conditionCache'], ['species', 'speciesCache']]) {
  dexAny[table][cache]?.clear?.();
  dexAny[table].allCache = null;
}
