// 완전 운빨 대전's own rules for the moves and abilities that only work on one Pokemon, or fail without a condition
// (owner-reviewed list, docs: the 「운빨 대전 기술·특성 개편」 review sheet). They are a simulator mod ("gen9luck") with
// its own two formats, so the change can't leak into any other battle; the original Pokemon keep the original effect.
// Which of these can be drawn at all (some are left out, some only in doubles) is in facility/sets.ts `luckPools`.
// State that must outlive a switch lives on the Pokemon (`p.m`, saved with the battle); per-stay state in effectState.
/* eslint-disable @typescript-eslint/no-explicit-any */
import './custom'; // this game's own moves / abilities, before the mod copies the data
import { Dex, toID } from '@pkmn/sim';
import { rippedItem } from './newMoves';
import { koMove } from '../dex';
import { eul } from './josa';

export const LUCK_FORMAT = 'gen9luckcustomgame';
export const LUCK_DOUBLES_FORMAT = 'gen9luckdoublescustomgame';

const O = Dex.data.Abilities as any;
const OM = Dex.data.Moves as any;
const SUN = ['sunnyday', 'desolateland'];
const base = (p: any) => p.baseSpecies.baseSpecies as string;
const typeChange = (b: any, p: any, types: string[], from: string) => {
  if (p.getTypes().join() === types.join() || !p.setType(types)) return;
  b.add('-start', p, 'typechange', types.join('/'), `[from] ability: ${from}`);
};
/** 「[X의 특성]」 then 「X는 <text>」 in the battle log (text.ts `kw.luck`): what a 운빨 version just did. */
const tell = (b: any, p: any, ability: string, text: string) => b.add('-activate', p, `ability: ${ability}`, `[luck] ${text}`);
const mod = (x: number) => [Math.round(x * 4096), 4096];
/** Stat modifiers for a non-original holder: `when(pokemon, effectState)` → multiplier or 1. */
const stats = (only: string, by: Partial<Record<'Atk' | 'Def' | 'SpA' | 'SpD' | 'Spe', (p: any, st: any) => number>>) => {
  const out: Record<string, unknown> = {};
  for (const [k, f] of Object.entries(by)) {
    out[`onModify${k}Priority`] = 5;
    out[`onModify${k}`] = function (this: any, _v: number, p: any) {
      if (base(p) === only) return;
      const x = f!(p, this.effectState);
      if (x !== 1) return this.chainModify(mod(x));
    };
  }
  return out;
};
const hitsSub = (b: any, target: any, move: any) => target.volatiles['substitute'] && !move.flags['bypasssub'] && !(move.infiltrates && b.gen >= 6);

const WEATHER_TYPE: Record<string, string> = { sunnyday: 'Fire', desolateland: 'Fire', raindance: 'Water', primordialsea: 'Water', snowscape: 'Ice', hail: 'Ice', sandstorm: 'Rock' };
const EMBODY: [string, string][] = [['embodyaspectteal', 'spe'], ['embodyaspecthearthflame', 'atk'], ['embodyaspectwellspring', 'spd'], ['embodyaspectcornerstone', 'def']];

const Abilities: Record<string, any> = {
  // 기분파: any Pokemon takes the weather's type (no weather = its own types back).
  forecast: {
    inherit: true,
    onWeatherChange(this: any, p: any) {
      if (base(p) === 'Castform') return O.forecast.onWeatherChange.call(this, p);
      if (!p.isActive || !p.hp || p.terastallized || p.transformed) return;
      const t = WEATHER_TYPE[p.effectiveWeather()];
      typeChange(this, p, t ? [t] : [...p.species.types], 'Forecast');
    },
  },
  // 플라워기프트: sun boosts its side whoever holds it.
  flowergift: {
    inherit: true,
    onWeatherChange(this: any, p: any) {
      if (base(p) === 'Cherrim') return O.flowergift.onWeatherChange.call(this, p);
      if (!p.isActive || !p.hp) return;
      const sun = SUN.includes(p.effectiveWeather());
      if (sun === !!this.effectState.sun) return;
      this.effectState.sun = sun;
      tell(this, p, 'Flower Gift', sun ? '햇살을 받았다! 같은 편의 공격과 특수방어가 1.5배가 된다.' : '햇살이 사라져 원래대로 돌아왔다.');
    },
    onAllyModifyAtk(this: any, _a: number, p: any) { if (SUN.includes(p.effectiveWeather())) return this.chainModify(1.5); },
    onAllyModifySpD(this: any, _a: number, p: any) { if (SUN.includes(p.effectiveWeather())) return this.chainModify(1.5); },
  },
  // 꼬르륵스위치: full / hungry in turn, at half the strength of Morpeko's own (Atk·SpA x1.1 / Spe x1.25).
  hungerswitch: {
    inherit: true,
    onResidual(this: any, p: any) {
      if (base(p) === 'Morpeko') return O.hungerswitch.onResidual.call(this, p);
      if (p.terastallized || !p.hp) return;
      this.effectState.hangry = !this.effectState.hangry;
      tell(this, p, 'Hunger Switch', this.effectState.hangry ? '배고픈 모양이 되었다! 스피드가 1.25배가 된다.' : '배부른 모양이 되었다! 공격과 특수공격이 1.1배가 된다.');
    },
    onStart(this: any, p: any) {
      if (base(p) !== 'Morpeko' && !this.effectState.hangry) tell(this, p, 'Hunger Switch', '배부른 모양이다! 공격과 특수공격이 1.1배가 된다.');
    },
    ...stats('Morpeko', { Atk: (_p, st) => (st.hangry ? 1 : 1.1), SpA: (_p, st) => (st.hangry ? 1 : 1.1), Spe: (_p, st) => (st.hangry ? 1.25 : 1) }),
  },
  poisonpuppeteer: {
    inherit: true,
    onAnyAfterSetStatus(this: any, status: any, target: any, source: any, effect: any) {
      if (source !== this.effectState.target || target === source || effect.effectType !== 'Move') return;
      if ((status.id === 'psn' || status.id === 'tox') && !target.volatiles['confusion']) {
        tell(this, source, 'Poison Puppeteer', '독으로 상대를 조종한다!');
        target.addVolatile('confusion');
      }
    },
  },
  // 제로포밍: clears weather and terrain on the first entry and again on Terastallizing.
  teraformzero: {
    inherit: true,
    onStart(this: any, p: any) {
      if (base(p) === 'Terapagos' || p.m.luckZero) return;
      p.m.luckZero = 1;
      zeroField(this, p);
    },
    onAfterTerastallization(this: any, p: any) {
      if (base(p) === 'Terapagos') return O.teraformzero.onAfterTerastallization.call(this, p);
      zeroField(this, p);
    },
  },
  // 사령탑 / 그대로꿀꺽미사일: not drawn in 운빨 대전 (sets.ts). 혼연일체 / 절대안깸: unchanged, only drawn now.
  // 유대변화: any Pokemon, once.
  battlebond: {
    inherit: true,
    onSourceAfterFaint(this: any, _l: number, _t: any, source: any, effect: any) {
      if (source.bondTriggered || effect?.effectType !== 'Move') return;
      if (source.hp && !source.transformed && source.side.foePokemonLeft()) {
        this.boost({ atk: 1, spa: 1, spe: 1 }, source, source, this.effect);
        this.add('-activate', source, 'ability: Battle Bond');
        source.bondTriggered = true;
      }
    },
  },
  // 탈: the first damaging move does nothing, then 1/8 of max HP is lost.
  disguise: {
    inherit: true,
    onDamage(this: any, damage: number, target: any, source: any, effect: any) {
      if (base(target) === 'Mimikyu') return O.disguise.onDamage.call(this, damage, target, source, effect);
      if (effect?.effectType === 'Move' && !target.m.luckBusted) {
        this.add('-activate', target, 'ability: Disguise');
        target.m.luckBusted = 1;
        this.effectState.busted = true;
        return 0;
      }
    },
    onCriticalHit(this: any, target: any, source: any, move: any) {
      if (!target) return;
      if (base(target) === 'Mimikyu') return O.disguise.onCriticalHit.call(this, target, source, move);
      if (target.m.luckBusted || hitsSub(this, target, move) || !target.runImmunity(move)) return;
      return false;
    },
    onEffectiveness(this: any, typeMod: number, target: any, type: string, move: any) {
      if (!target || move.category === 'Status') return;
      if (base(target) === 'Mimikyu') return O.disguise.onEffectiveness.call(this, typeMod, target, type, move);
      if (target.m.luckBusted || hitsSub(this, target, move) || !target.runImmunity(move)) return;
      return 0;
    },
    onUpdate(this: any, p: any) {
      if (base(p) === 'Mimikyu') return O.disguise.onUpdate.call(this, p);
      if (!this.effectState.busted) return;
      this.effectState.busted = false;
      this.damage(p.baseMaxhp / 8, p, p);
    },
  },
  // 아이스페이스: the first physical hit does nothing; snow brings the face back.
  iceface: {
    inherit: true,
    onStart(this: any, p: any) {
      if (base(p) === 'Eiscue') return O.iceface.onStart.call(this, p);
      iceBack(this, p);
    },
    onDamage(this: any, damage: number, target: any, source: any, effect: any) {
      if (base(target) === 'Eiscue') return O.iceface.onDamage.call(this, damage, target, source, effect);
      if (effect?.effectType === 'Move' && effect.category === 'Physical' && !target.m.luckIce) {
        this.add('-activate', target, 'ability: Ice Face');
        target.m.luckIce = 1;
        return 0;
      }
    },
    onCriticalHit(this: any, target: any, type: any, move: any) {
      if (!target) return;
      if (base(target) === 'Eiscue') return O.iceface.onCriticalHit.call(this, target, type, move);
      if (move.category !== 'Physical' || target.m.luckIce || hitsSub(this, target, move) || !target.runImmunity(move)) return;
      return false;
    },
    onEffectiveness(this: any, typeMod: number, target: any, type: string, move: any) {
      if (!target) return;
      if (base(target) === 'Eiscue') return O.iceface.onEffectiveness.call(this, typeMod, target, type, move);
      if (move.category !== 'Physical' || target.m.luckIce || hitsSub(this, target, move) || !target.runImmunity(move)) return;
      return 0;
    },
    onUpdate(this: any, p: any) { if (base(p) === 'Eiscue') return O.iceface.onUpdate.call(this, p); },
    onWeatherChange(this: any, p: any, source: any, sourceEffect: any) {
      if (base(p) === 'Eiscue') return O.iceface.onWeatherChange.call(this, p, source, sourceEffect);
      if (sourceEffect?.suppressWeather || !p.hp) return;
      iceBack(this, p);
    },
  },
  // 멀티타입: the type of its Plate, or else of its first move.
  multitype: {
    inherit: true,
    onSwitchInPriority: 101,
    onStart(this: any, p: any) {
      if (base(p) === 'Arceus' || p.terastallized) return;
      const t = p.getItem().onPlate || (p.moveSlots[0] && this.dex.moves.get(p.moveSlots[0].id).type);
      if (t && t !== '???') typeChange(this, p, [t], 'Multitype');
    },
  },
  // AR시스템: the type of its attack that hits the current foe hardest.
  rkssystem: {
    inherit: true,
    onSwitchInPriority: 101,
    onStart(this: any, p: any) {
      if (base(p) === 'Silvally' || p.terastallized) return;
      const foe = p.foes()[0];
      if (!foe) return;
      let best: string | undefined, score = -Infinity;
      for (const ms of p.moveSlots) {
        const mv = this.dex.moves.get(ms.id);
        if (mv.category === 'Status' || mv.type === '???') continue;
        const e = this.dex.getImmunity(mv.type, foe.getTypes()) ? this.dex.getEffectiveness(mv.type, foe.getTypes()) : -9;
        if (e > score) { score = e; best = mv.type; }
      }
      if (best) typeChange(this, p, [best], 'RKS System');
    },
  },
  // 스웜체인지: the first time it is at half HP or less (end of a turn), it heals half its max HP. Zygarde: original.
  powerconstruct: {
    inherit: true,
    onResidual(this: any, p: any) {
      if (base(p) === 'Zygarde') return O.powerconstruct.onResidual.call(this, p);
      if (p.m.luckConstruct || !p.hp || p.hp > p.maxhp / 2) return;
      p.m.luckConstruct = 1;
      tell(this, p, 'Power Construct', '힘을 모아 HP를 크게 회복한다!');
      this.heal(p.maxhp / 2, p, p);
    },
  },
  // 어군: Atk·Def·SpA·SpD x1.1 while above a quarter of its HP.
  schooling: {
    inherit: true,
    onUpdate(this: any, p: any) {
      if (base(p) === 'Wishiwashi' || !p.hp) return;
      const on = p.hp > p.maxhp / 4;
      if (on === !!this.effectState.school) return;
      this.effectState.school = on;
      tell(this, p, 'Schooling', on ? '무리를 지었다! 공격·방어·특수공격·특수방어가 1.1배가 된다.' : '무리가 흩어졌다! 능력이 원래대로 돌아왔다.');
    },
    ...stats('Wishiwashi', Object.fromEntries((['Atk', 'Def', 'SpA', 'SpD'] as const).map(k => [k, (p: any) => (p.hp > p.maxhp / 4 ? 1.1 : 1)]))),
  },
  // 리밋실드: above half HP no status and Def·SpD x1.1; the first time at half or less, Speed +1.
  shieldsdown: {
    inherit: true,
    onSetStatus(this: any, status: any, target: any, source: any, effect: any) {
      if (base(target) === 'Minior') return O.shieldsdown.onSetStatus.call(this, status, target, source, effect);
      if (target.hp <= target.maxhp / 2) return;
      if (effect?.status) this.add('-immune', target, '[from] ability: Shields Down');
      return false;
    },
    onStart(this: any, p: any) {
      if (base(p) === 'Minior') return O.shieldsdown.onStart.call(this, p);
      if (p.hp > p.maxhp / 2) tell(this, p, 'Shields Down', '껍질에 싸여 있다! 방어·특수방어가 1.1배가 되고 상태이상에 걸리지 않는다.');
    },
    onTryAddVolatile(this: any, status: any, target: any) {
      if (base(target) === 'Minior') return O.shieldsdown.onTryAddVolatile.call(this, status, target);
      if (status.id !== 'yawn' || target.hp <= target.maxhp / 2) return;
      this.add('-immune', target, '[from] ability: Shields Down');
      return null;
    },
    onUpdate(this: any, p: any) {
      if (base(p) === 'Minior' || p.m.luckShield || !p.hp || p.hp > p.maxhp / 2) return;
      p.m.luckShield = 1;
      tell(this, p, 'Shields Down', '껍질이 깨졌다! 방어·특수방어 강화가 풀리고 스피드가 오른다.');
      this.boost({ spe: 1 }, p, p);
    },
    ...stats('Minior', { Def: p => (p.hp > p.maxhp / 2 ? 1.1 : 1), SpD: p => (p.hp > p.maxhp / 2 ? 1.1 : 1) }),
  },
  // 배틀스위치: shield (Def·SpD x1.1, Atk·SpA x0.9) until it attacks, blade (the other way round) until a status move.
  stancechange: {
    inherit: true,
    onModifyMove(this: any, move: any, attacker: any, defender: any) {
      if (base(attacker) === 'Aegislash') return O.stancechange.onModifyMove.call(this, move, attacker, defender);
      const blade = move.category !== 'Status';
      if (blade === !!this.effectState.blade) return;
      this.effectState.blade = blade;
      tell(this, attacker, 'Stance Change', blade ? '블레이드폼이 되었다! 공격·특수공격 1.1배, 방어·특수방어 0.9배.' : '실드폼이 되었다! 방어·특수방어 1.1배, 공격·특수공격 0.9배.');
    },
    onStart(this: any, p: any) {
      if (base(p) !== 'Aegislash') tell(this, p, 'Stance Change', '실드폼이다! 방어·특수방어 1.1배, 공격·특수공격 0.9배.');
    },
    ...stats('Aegislash', { Atk: (_p, st) => (st.blade ? 1.1 : 0.9), SpA: (_p, st) => (st.blade ? 1.1 : 0.9), Def: (_p, st) => (st.blade ? 0.9 : 1.1), SpD: (_p, st) => (st.blade ? 0.9 : 1.1) }),
  },
  // 테라체인지: the first time it comes in, Def and SpD each +1 at 50%.
  terashift: {
    inherit: true,
    onSwitchIn(this: any, p: any) {
      if (base(p) === 'Terapagos') return O.terashift.onSwitchIn.call(this, p);
      if (p.m.luckShift) return;
      p.m.luckShift = 1;
      const b: Record<string, number> = {};
      if (this.randomChance(1, 2)) b.def = 1;
      if (this.randomChance(1, 2)) b.spd = 1;
      if (Object.keys(b).length) this.boost(b, p, p);
      else tell(this, p, 'Tera Shift', '힘을 끌어내지 못했다… 능력이 오르지 않았다.');
    },
  },
  // 달마모드: at half HP or less, SpA·SpD x1.2 and Spe x0.8.
  zenmode: {
    inherit: true,
    onUpdate(this: any, p: any) {
      if (base(p) === 'Darmanitan' || !p.hp) return;
      const on = p.hp <= p.maxhp / 2;
      if (on === !!this.effectState.zen) return;
      this.effectState.zen = on;
      tell(this, p, 'Zen Mode', on ? '달마모드가 되었다! 특수공격·특수방어 1.2배, 스피드 0.8배.' : '달마모드가 풀렸다.');
    },
    ...stats('Darmanitan', { SpA: p => (p.hp <= p.maxhp / 2 ? 1.2 : 1), SpD: p => (p.hp <= p.maxhp / 2 ? 1.2 : 1), Spe: p => (p.hp <= p.maxhp / 2 ? 0.8 : 1) }),
  },
  // 마이티체인지: once it has been switched out, Atk·SpA x1.2 for the rest of the battle.
  zerotohero: {
    inherit: true,
    onSwitchOut(this: any, p: any) {
      if (base(p) === 'Palafin') return O.zerotohero.onSwitchOut.call(this, p);
      p.m.luckHero = 1;
    },
    onSwitchIn(this: any, p: any) {
      if (base(p) === 'Palafin') return O.zerotohero.onSwitchIn.call(this, p);
      if (!p.m.luckHero) return;
      tell(this, p, 'Zero to Hero', '마이티폼이 되었다! 공격과 특수공격이 1.2배가 된다.');
    },
    ...stats('Palafin', { Atk: p => (p.m.luckHero ? 1.2 : 1), SpA: p => (p.m.luckHero ? 1.2 : 1) }),
  },
  // --- abilities that only help a partner: their own effect too (doubles keep the partner one as well) ---
  telepathy: {
    inherit: true,
    onTryHit(this: any, target: any, source: any, move: any) {
      if (target === source) return;
      if (target.isAlly(source)) return O.telepathy.onTryHit.call(this, target, source, move);
      if (move.category === 'Status' && this.randomChance(3, 10)) {
        tell(this, target, 'Telepathy', '상대의 변화 기술을 미리 읽고 피했다!');
        return null;
      }
    },
  },
  healer: {
    inherit: true,
    onResidual(this: any, p: any) {
      O.healer.onResidual.call(this, p);
      if (p.hp && p.status && this.randomChance(3, 10)) {
        tell(this, p, 'Healer', '스스로 상태이상을 치유했다!');
        p.cureStatus();
      }
    },
  },
  // 리시버: coming in for a Pokemon of its own that just fainted, it takes that Pokemon's ability.
  receiver: {
    inherit: true,
    onStart(this: any, p: any) {
      const f = p.side.faintedThisTurn;
      if (!f || f === p) return;
      const ab = this.dex.abilities.get(f.ability || f.baseAbility);
      if (ab.flags['noreceiver'] || ab.id === 'noability') return;
      this.effectState.receive = ab.id;
    },
    onUpdate(this: any, p: any) {
      const id = this.effectState.receive;
      if (!id) return;
      this.effectState.receive = undefined;
      p.setAbility(id, p.side.faintedThisTurn ?? undefined);
    },
  },
  // 과학의힘: takes the ability of a foe it knocks out.
  powerofalchemy: {
    inherit: true,
    onSourceAfterFaint(this: any, _l: number, target: any, source: any, effect: any) {
      if (effect?.effectType !== 'Move' || source !== this.effectState.target || !source.hp) return;
      const ab = target.getAbility();
      if (ab.flags['noreceiver'] || ab.id === 'noability') return;
      source.setAbility(ab, target);
    },
  },
  powerspot: {
    inherit: true,
    onStart(this: any, p: any) { tell(this, p, 'Power Spot', '물리 기술의 위력이 1.2배가 된다!'); },
    onBasePowerPriority: 22,
    onBasePower(this: any, _bp: number, _a: any, _d: any, move: any) { if (move.category === 'Physical') return this.chainModify([4915, 4096]); },
  },
  // 협연: with no partner, it copies the foe's stat changes.
  costar: {
    inherit: true,
    onStart(this: any, p: any) {
      if (p.allies()[0]) return O.costar.onStart.call(this, p);
      const foe = p.foes()[0];
      if (!foe) return;
      for (const i in foe.boosts) p.boosts[i] = foe.boosts[i];
      this.add('-copyboost', p, foe, '[from] ability: Costar');
    },
  },
  // 플라워베일: the holder itself, of any type, keeps its stats against foes and can't be put to sleep.
  flowerveil: {
    inherit: true,
    onAllyTryBoost(this: any, boost: any, target: any, source: any, effect: any) {
      const me = target === this.effectState.target;
      if ((source && target === source) || (!me && !target.hasType('Grass'))) return;
      let showMsg = false;
      for (const i in boost) if (boost[i] < 0) { delete boost[i]; showMsg = true; }
      if (showMsg && !effect.secondaries) this.add('-block', target, 'ability: Flower Veil', `[of] ${this.effectState.target}`);
    },
    onAllySetStatus(this: any, status: any, target: any, source: any, effect: any) {
      if (target !== this.effectState.target || target.hasType('Grass')) return O.flowerveil.onAllySetStatus.call(this, status, target, source, effect);
      if (status.id !== 'slp' || !source || target === source || !effect || effect.id === 'yawn') return;
      if (effect.effectType === 'Move' && !effect.secondaries) this.add('-block', target, 'ability: Flower Veil', `[of] ${target}`);
      return null;
    },
    onAllyTryAddVolatile(this: any, status: any, target: any) {
      if (status.id !== 'yawn' || (target !== this.effectState.target && !target.hasType('Grass'))) return;
      this.add('-block', target, 'ability: Flower Veil', `[of] ${this.effectState.target}`);
      return null;
    },
  },
  // 도주: nothing traps it, and it heals 1/8 when it is switched out.
  runaway: {
    inherit: true,
    onTrapPokemonPriority: -10,
    onTrapPokemon(p: any) { p.trapped = false; },
    onMaybeTrapPokemonPriority: -10,
    onMaybeTrapPokemon(p: any) { p.maybeTrapped = false; },
    onStart(this: any, p: any) { tell(this, p, 'Run Away', '무엇에도 붙잡히지 않는다! 교체로 물러날 때 HP를 조금 회복한다.'); },
    onSwitchOut(this: any, p: any) {
      if (!p.hp || p.hp >= p.maxhp) return;
      tell(this, p, 'Run Away', '물러나며 HP를 조금 회복했다.');
      p.heal(p.baseMaxhp / 8);
    },
  },
};
for (const [id, stat] of EMBODY) {
  Abilities[id] = {
    inherit: true,
    onStart(this: any, p: any) {
      if (base(p) === 'Ogerpon') return O[id].onStart.call(this, p);
      if (p.m['luck' + id]) return;
      p.m['luck' + id] = 1;
      this.boost({ [stat]: 1 }, p, p);
    },
    onAfterTerastallization(this: any, p: any) {
      if (base(p) === 'Ogerpon' || p.m['luckT' + id]) return;
      p.m['luckT' + id] = 1;
      this.boost({ [stat]: 1 }, p, p);
    },
  };
}
function zeroField(b: any, p: any) {
  if (!b.field.weather && !b.field.terrain) return;
  b.add('-ability', p, 'Teraform Zero');
  b.field.clearWeather();
  b.field.clearTerrain();
}
function iceBack(b: any, p: any) {
  if (!p.m.luckIce || !b.field.isWeather(['hail', 'snowscape'])) return;
  b.add('-activate', p, 'ability: Ice Face', '[restored]');
  p.m.luckIce = 0;
}

// --- the owner's 밸런스 약체 목록: weak abilities, items and moves get a 운빨 version (no species keeps an original here) ---
const HAZARDS = ['spikes', 'toxicspikes', 'stealthrock', 'stickyweb', 'gmaxsteelsurge'];
/** The higher of two stats (as built, before stages). */
const higher = (p: any, a: string, b: string) => (p.storedStats[a] >= p.storedStats[b] ? a : b);
const highest = (p: any) => ['atk', 'def', 'spa', 'spd', 'spe'].reduce((x, k) => (p.storedStats[k] > p.storedStats[x] ? k : x), 'atk');
const sunny = (b: any) => SUN.includes(b.field.effectiveWeather());
/** 위험예지 / 예지몽's guard: would this move do nothing to `target` (an ally of an active holder sensed it)? The AI avoids it. */
export function luckGuarded(target: any, moveId: string): boolean {
  return target.side.active.some((p: any) => p?.hp && !p.volatiles['gastroacid'] && (p.ability === 'anticipation' || p.ability === 'forewarn') && p.abilityState?.guard === moveId);
}
/** 위험예지 / 예지몽: the sensed move can't touch its side while it stays in. */
function senseGuard(name: string, pick: (b: any, p: any) => [any, any] | null) {
  return {
    inherit: true,
    onStart(this: any, p: any) {
      const got = pick(this, p);
      this.effectState.guard = got?.[0].id;
      if (got) tell(this, p, name, `${eul(koMove(got[0].id))} 감지했다! 이 포켓몬이 있는 동안 같은 편은 그 기술을 받지 않는다.`);
    },
    onAnyTryHit(this: any, target: any, source: any, move: any) {
      const me = this.effectState.target;
      if (!this.effectState.guard || move.id !== this.effectState.guard || !source || !target || source.isAlly(me) || !target.isAlly(me)) return;
      this.add('-immune', target, `[from] ability: ${name}`, `[of] ${me}`);
      return null;
    },
  };
}
/** 전투무장 / 조가비갑옷: a blocked critical hit also does half damage and raises a stat. */
function armor(name: string, stats: [string, string]) {
  return {
    inherit: true,
    onCriticalHit(this: any, target: any, _s: any, move: any) {
      if (target && move?.category !== 'Status') this.effectState.blocked = true;
      return false;
    },
    onSourceModifyDamage(this: any) {
      if (!this.effectState.blocked) return;
      this.effectState.blocked = false;
      this.effectState.raise = true;
      return this.chainModify(0.5);
    },
    onDamagingHit(this: any, _d: number, target: any) {
      if (!this.effectState.raise) return;
      this.effectState.raise = false;
      tell(this, target, name, '급소를 막아내고 피해를 절반으로 줄였다!');
      this.boost({ [higher(target, ...stats)]: 1 }, target, target);
    },
  };
}
const LUCK_TYPES = Dex.types.names().filter(t => t !== 'Stellar' && t !== '???');
function randomType(b: any, p: any) {
  if (!p.hp || p.terastallized || p.transformed) return;
  const one = b.sample(LUCK_TYPES);
  const types = b.randomChance(1, 2) ? [one] : [one, b.sample(LUCK_TYPES.filter(t => t !== one))];
  typeChange(b, p, types, 'Color Change');
}
const focusBoost = (b: any, p: any) => { tell(b, p, 'Inner Focus', '흔들리지 않고 힘을 끌어올렸다!'); b.boost({ [higher(p, 'atk', 'spa')]: 1 }, p, p); };
/** 라이트메탈: Speed +5% (light) .. +25% (heavy), by the Pokemon's own weight on a log scale (1 kg .. 1000 kg). */
const metalSpeed = (p: any) => 1 + (5 + 20 * Math.min(1, Math.max(0, Math.log10(Math.max(0.1, p.species.weightkg)) / 3))) / 100;
const phazedBy = (move: any) => move?.luckStalwart;

Object.assign(Abilities, {
  anticipation: senseGuard('Anticipation', (b, p) => {
    let best: [any, any][] = [], bp = -1;
    for (const foe of p.foes()) for (const ms of foe.moveSlots) {
      const m = b.dex.moves.get(ms.move);
      if (m.category === 'Status') continue;
      const t = m.id === 'hiddenpower' ? foe.hpType : m.type;
      if (!(m.ohko || (b.dex.getImmunity(t, p) && b.dex.getEffectiveness(t, p) > 0))) continue;
      const v = m.ohko ? 150 : m.basePower || 80;
      if (v > bp) { best = [[m, foe]]; bp = v; } else if (v === bp) best.push([m, foe]);
    }
    return best.length ? b.sample(best) : null;
  }),
  forewarn: senseGuard('Forewarn', (b, p) => {
    let best: [any, any][] = [], bp = 0;
    for (const foe of p.foes()) for (const ms of foe.moveSlots) {
      const m = b.dex.moves.get(ms.move);
      let v = m.ohko ? 150 : ['counter', 'metalburst', 'mirrorcoat'].includes(m.id) ? 120 : m.basePower;
      if (v === 1 || (!v && m.category !== 'Status')) v = 80;
      if (v > bp) { best = [[m, foe]]; bp = v; } else if (v === bp && v) best.push([m, foe]);
    }
    return best.length ? b.sample(best) : null;
  }),
  // 오라브레이크: also clears the field (terrain, rooms, hazards on its side) on entry (+1 to its best stat if it did) and ignores hazards.
  aurabreak: {
    inherit: true,
    onStart(this: any, p: any) {
      O.aurabreak.onStart.call(this, p);
      let any = false;
      if (this.field.terrain) { this.field.clearTerrain(); any = true; }
      for (const id of Object.keys(this.field.pseudoWeather)) { this.field.removePseudoWeather(id); any = true; }
      for (const id of HAZARDS) if (p.side.removeSideCondition(id)) any = true;
      if (!any) return;
      tell(this, p, 'Aura Break', '필드의 효과를 모두 걷어냈다!');
      this.boost({ [highest(p)]: 1 }, p, p);
    },
    onDamage(this: any, _d: number, _t: any, _s: any, effect: any) { if (effect && HAZARDS.includes(effect.id)) return false; },
    onSetStatus(this: any, _st: any, _t: any, _s: any, effect: any) { if (effect?.id === 'toxicspikes') return false; },
    onTryBoost(this: any, boost: any, _t: any, _s: any, effect: any) { if (effect?.id === 'stickyweb') delete boost.spe; },
  },
  battlearmor: armor('Battle Armor', ['def', 'spd']),
  shellarmor: armor('Shell Armor', ['atk', 'spa']),
  // 부풀린가슴: no Defense or Sp. Def drops from others; Def·SpD x1.2.
  bigpecks: {
    inherit: true,
    onTryBoost(this: any, boost: any, target: any, source: any, effect: any) {
      if (source && target === source) return;
      for (const [k, n] of [['def', 'Defense'], ['spd', 'Sp. Def']]) {
        if (!boost[k] || boost[k] >= 0) continue;
        delete boost[k];
        if (!effect.secondaries && effect.id !== 'octolock') this.add('-fail', target, 'unboost', n, '[from] ability: Big Pecks', `[of] ${target}`);
      }
    },
    ...stats('', { Def: () => 1.2, SpD: () => 1.2 }),
  },
  // 변색: a random type (one or two) on entry and at the start and end of every turn.
  colorchange: {
    inherit: true,
    onAfterMoveSecondary() {},
    onStart(this: any, p: any) { randomType(this, p); },
    onBeforeTurn(this: any, p: any) { randomType(this, p); },
    onResidual(this: any, p: any) { randomType(this, p); },
  },
  // 습기: Fire moves do half damage to everyone, Water moves +15 accuracy; switched off (explosions too) in sun.
  damp: {
    inherit: true,
    onAnyTryMove(this: any, target: any, source: any, effect: any) { if (!sunny(this)) return O.damp.onAnyTryMove.call(this, target, source, effect); },
    onAnyDamage(this: any, damage: number, target: any, source: any, effect: any) { if (!sunny(this)) return O.damp.onAnyDamage.call(this, damage, target, source, effect); },
    onAnyModifyDamage(this: any, _d: number, _s: any, _t: any, move: any) { if (move?.type === 'Fire' && !sunny(this)) return this.chainModify(0.5); },
    onAnyModifyAccuracy(this: any, acc: any, _t: any, _s: any, move: any) { if (typeof acc === 'number' && move?.type === 'Water' && !sunny(this)) return acc + 15; },
  },
  // 무기력: Atk·SpA x1.3 above half HP, x0.85 at half or less.
  defeatist: { inherit: true, ...stats('', { Atk: p => (p.hp > p.maxhp / 2 ? 1.3 : 0.85), SpA: p => (p.hp > p.maxhp / 2 ? 1.3 : 0.85) }) },
  // 헤비메탈: contact moves x1.15, Heavy Slam / Heat Crash x2 (and still twice as heavy).
  heavymetal: {
    inherit: true,
    onBasePowerPriority: 21,
    onBasePower(this: any, _bp: number, _a: any, _d: any, move: any) {
      if (move.id === 'heavyslam' || move.id === 'heatcrash') return this.chainModify(2);
      if (move.flags['contact']) return this.chainModify([4710, 4096]);
    },
  },
  // 발광: while it is in, every attack (not one-hit KO moves) counts as 100 accuracy.
  illuminate: {
    inherit: true,
    onAnyModifyAccuracyPriority: 10,
    onAnyModifyAccuracy(this: any, acc: any, _t: any, _s: any, move: any) { if (typeof acc === 'number' && move && move.category !== 'Status' && !move.ohko) return 100; },
  },
  // 정신력: no flinching or confusion; blocking one (or Intimidate) raises its better attacking stat.
  innerfocus: {
    inherit: true,
    onTryAddVolatile(this: any, status: any, p: any) {
      if (status.id !== 'flinch' && status.id !== 'confusion') return;
      if (status.id === 'confusion') this.add('-immune', p, 'confusion', '[from] ability: Inner Focus');
      focusBoost(this, p);
      return null;
    },
    onTryBoost(this: any, boost: any, target: any, _s: any, effect: any) {
      if (effect.name !== 'Intimidate' || !boost.atk) return;
      delete boost.atk;
      this.add('-fail', target, 'unboost', 'Attack', '[from] ability: Inner Focus', `[of] ${target}`);
      focusBoost(this, target);
    },
  },
  // 날카로운눈: +15 accuracy on all its moves.
  keeneye: {
    inherit: true,
    onSourceModifyAccuracyPriority: -1,
    onSourceModifyAccuracy(acc: any) { if (typeof acc === 'number') return acc + 15; },
  },
  // 서투름 / 긴장감 on foes' items: Scripts.pokemon.ignoringItem below.
  lightmetal: { inherit: true, ...stats('', { Spe: metalSpeed }) },
  // 원격: moves that make no contact anyway do 15% more.
  longreach: {
    inherit: true,
    onBasePowerPriority: 21,
    onBasePower(this: any, _bp: number, _a: any, _d: any, move: any) {
      if (move.category !== 'Status' && !this.dex.moves.get(move.id).flags['contact']) return this.chainModify([4710, 4096]);
    },
  },
  // 마그마의무장: Ice does half; a contact attacker is burned by magma half the time (Stealth Rock style, Fire effectiveness).
  magmaarmor: {
    inherit: true,
    onSourceModifyDamage(this: any, _d: number, _s: any, _t: any, move: any) { if (move.type === 'Ice') return this.chainModify(0.5); },
    onDamagingHit(this: any, _d: number, target: any, source: any, move: any) {
      if (!source?.hp || !this.checkMoveMakesContact(move, source, target) || !this.randomChance(1, 2)) return;
      const t = this.clampIntRange(source.runEffectiveness(this.dex.getActiveMove('flamethrower')), -6, 6);
      this.damage(source.maxhp * (2 ** t) / 8, source, target);
    },
  },
  // 스크루지느러미: Water moves can't hurt it; taking or using one raises Speed.
  propellertail: {
    inherit: true,
    onTryHit(this: any, target: any, source: any, move: any) {
      if (target === source || move.type !== 'Water') return;
      if (!this.boost({ spe: 1 })) this.add('-immune', target, '[from] ability: Propeller Tail');
      return null;
    },
    onAfterMove(this: any, source: any, _t: any, move: any) { if (move.type === 'Water' && source.hp) this.boost({ spe: 1 }, source, source); },
  },
  // 투쟁심: 30% more damage against a Pokemon with a higher base stat total.
  rivalry: {
    inherit: true,
    onBasePowerPriority: 24,
    onBasePower(this: any, _bp: number, a: any, d: any) { if (d && d.species.bst > a.species.bst) return this.chainModify(1.3); },
  },
  // 슬로스타트: 3 turns at half Atk·Def·SpA·SpD·Spe, then every one of them at the maximum.
  slowstart: {
    inherit: true,
    ...stats('', Object.fromEntries((['Atk', 'Def', 'SpA', 'SpD', 'Spe'] as const).map(k => [k, (_p: any, st: any) => (st.counter ? 0.5 : 1)]))),
    onStart(this: any, p: any) { this.add('-start', p, 'ability: Slow Start'); this.effectState.counter = 3; },
    onResidual(this: any, p: any) {
      if (!p.activeTurns || !this.effectState.counter || --this.effectState.counter) return;
      this.add('-end', p, 'Slow Start');
      delete this.effectState.counter;
      tell(this, p, 'Slow Start', '본래의 힘을 되찾았다! 모든 능력이 최대로 올랐다!');
      this.boost({ atk: 12, def: 12, spa: 12, spd: 12, spe: 12 }, p, p);
    },
  },
  // 시간벌기 (doubles only): partners are harder to hit (x0.8 accuracy against them).
  stall: {
    inherit: true,
    onAnyModifyAccuracy(this: any, acc: any, target: any, source: any) {
      const me = this.effectState.target;
      if (typeof acc !== 'number' || !target || target === me || !target.isAlly(me) || source?.isAlly(me)) return;
      return this.chainModify([3277, 4096]);
    },
  },
  // 굳건한신념: can't be forced out; after a forcing move its next attack never misses and does 30% more.
  stalwart: {
    inherit: true,
    onDragOutPriority: 1,
    onDragOut(this: any, p: any) {
      tell(this, p, 'Stalwart', '물러나지 않았다! 다음 공격은 반드시 맞고 위력이 오른다.');
      this.effectState.charged = true;
      return null;
    },
    onModifyMove(this: any, move: any, p: any) {
      O.stalwart.onModifyMove.call(this, move, p);
      if (!this.effectState.charged || move.category === 'Status') return;
      move.accuracy = true;
      move.luckStalwart = true;
    },
    onBasePowerPriority: 21,
    onBasePower(this: any, _bp: number, _a: any, _d: any, move: any) { if (phazedBy(move)) return this.chainModify(1.3); },
    onAfterMove(this: any, _s: any, _t: any, move: any) { if (phazedBy(move)) this.effectState.charged = false; },
  },
  // 흡반: blocking a forced switch raises its better defence; heals 1/16 every turn.
  suctioncups: {
    inherit: true,
    onDragOut(this: any, p: any) {
      this.add('-activate', p, 'ability: Suction Cups');
      this.boost({ [higher(p, 'def', 'spd')]: 1 }, p, p);
      return null;
    },
    onResidualOrder: 7,
    onResidual(this: any, p: any) { if (p.hp < p.maxhp) this.heal(p.baseMaxhp / 16, p, p); },
  },
  // 갈지자걸음: always harder to hit (x0.9 accuracy against it, like Bright Powder).
  tangledfeet: {
    inherit: true,
    onModifyAccuracy(this: any, acc: any) { if (typeof acc === 'number') return this.chainModify([3686, 4096]); },
  },
  // 게으름: on the turn it loafs it takes half damage and heals 1/8.
  truant: {
    inherit: true,
    onBeforeTurn(this: any, p: any) { this.effectState.rest = p.volatiles['truant'] ? this.turn : 0; },
    onBeforeMove(this: any, p: any) {
      if (p.removeVolatile('truant')) {
        this.add('cant', p, 'ability: Truant');
        this.effectState.rest = this.turn;
        this.heal(p.baseMaxhp / 8, p, p);
        return false;
      }
      p.addVolatile('truant');
    },
    onSourceModifyDamage(this: any) { if (this.effectState.rest === this.turn) return this.chainModify(0.5); },
  },
});

/** An item that also goes off when its holder uses or is hit by a move of one type (even one it is immune to). */
function typeItem(type: string) {
  return {
    inherit: true,
    onAnyAfterMove(this: any, user: any, target: any, move: any) {
      const me = this.effectState.target;
      if (move?.type !== type || !me.hp || !me.isActive) return;
      const spread = user !== me && ((move.target === 'allAdjacentFoes' && !user.isAlly(me)) || move.target === 'allAdjacent');
      if (user === me || target === me || spread) me.useItem();
    },
  };
}
const tellItem = (b: any, p: any, item: string, text: string) => b.add('-activate', p, `item: ${item}`, `[luck] ${text}`);
const Items: Record<string, any> = {
  absorbbulb: typeItem('Water'),
  cellbattery: typeItem('Electric'),
  electricseed: typeItem('Electric'),
  grassyseed: typeItem('Grass'),
  mistyseed: typeItem('Fairy'),
  psychicseed: typeItem('Psychic'),
  luminousmoss: typeItem('Water'),
  snowball: typeItem('Ice'),
  // 겨냥표적: the holder's attacks ignore the target's type immunities (instead of the holder losing its own).
  ringtarget: {
    inherit: true,
    onNegateImmunity() {},
    onModifyMove(move: any) { if (move.category !== 'Status') move.ignoreImmunity = true; },
  },
  // 아름다운허물: heals 1/8 when it is switched out.
  shedshell: {
    inherit: true,
    onSwitchOut(this: any, p: any) {
      if (!p.hp || p.hp >= p.maxhp) return;
      tellItem(this, p, 'Shed Shell', '허물을 벗으며 HP를 조금 회복했다.');
      p.heal(p.baseMaxhp / 8);
    },
  },
};
/** 화염구슬 / 맹독구슬: the Pokemon that brought it into battle shrugs off burn / bad poison (it keeps the status for Guts and the like). */
const orbHolder = (p: any, item: string) => toID(p.set?.item ?? '') === item;
const OC = Dex.data.Conditions as any;
const Conditions: Record<string, any> = {
  brn: {
    inherit: true,
    onResidual(this: any, p: any) { if (!orbHolder(p, 'flameorb')) return OC.brn.onResidual.call(this, p); },
    onModifyDamage(this: any, _d: number, source: any, _t: any, move: any) {
      if (orbHolder(source, 'flameorb') && move.category === 'Physical' && !source.hasAbility('guts') && move.id !== 'facade') return this.chainModify(2);
    },
  },
  tox: {
    inherit: true,
    onResidual(this: any, p: any) { if (!orbHolder(p, 'toxicorb')) return OC.tox.onResidual.call(this, p); },
  },
};
/** 서투름: foes' held items do nothing while it is in (berries still work; Fling still works). 긴장감: foes' items do nothing at all.
 *  Raw ability checks (no hasAbility): hasAbility asks hasItem('abilityshield'), which would ask this again. */
function sealedByFoe(p: any, fling: boolean) {
  if (!p.item) return false;
  for (const foe of p.side.foe.active) {
    if (!foe?.hp || foe.volatiles['gastroacid']) continue;
    if (foe.ability === 'unnerve') return true;
    if (foe.ability === 'klutz' && !fling && !p.getItem().isBerry) return true;
  }
  return false;
}
const ScriptsPokemon = {
  ignoringItem(this: any, isFling = false) {
    if (rippedItem(this)) return true; // 잡아뜯기
    if (this.getItem().isPrimalOrb) return false;
    if (!this.isActive) return true;
    if (this.volatiles['embargo'] || this.battle.field.pseudoWeather['magicroom']) return true;
    if (isFling ? this.hasAbility('klutz') : !this.getItem().ignoreKlutz && this.hasAbility('klutz')) return true;
    return sealedByFoe(this, isFling);
  },
};

const Moves: Record<string, any> = {
  // 오라휠: anyone; the user's first type (Morpeko: original).
  aurawheel: {
    inherit: true,
    onTry() {},
    onModifyType(this: any, move: any, p: any) {
      if (p.species.baseSpecies === 'Morpeko') return OM.aurawheel.onModifyType.call(this, move, p);
      const t = p.getTypes()[0];
      if (t && t !== '???') move.type = t;
    },
  },
  // 이차원러시: anyone but plain Hoopa (which keeps its original message).
  hyperspacefury: {
    inherit: true,
    onTry(this: any, source: any) { if (source.species.name === 'Hoopa') return OM.hyperspacefury.onTry.call(this, source); },
  },
  // 전광쌍격: a non-Electric user loses 3 Attack stages instead of failing.
  doubleshock: {
    inherit: true,
    onTryMove() {},
    self: {
      onHit(this: any, p: any) {
        if (p.hasType('Electric')) return OM.doubleshock.self.onHit.call(this, p);
        this.boost({ atk: -3 }, p, p);
      },
    },
  },
};

Object.assign(Moves, {
  // 록온: lasts until either Pokemon leaves the field.
  lockon: { inherit: true, condition: { ...OM.lockon.condition, duration: undefined } },
});

const RULES = ['Team Preview', 'Cancel Mod', 'Max Team Size = 24', 'Max Move Count = 24', 'Max Level = 9999', 'Default Level = 100'];
Dex.mod('gen9luck', { Scripts: { inherit: 'gen9', gen: 9, pokemon: ScriptsPokemon }, Abilities, Moves, Items, Conditions } as never);
if (!Dex.formats.get(LUCK_FORMAT).exists) {
  Dex.formats.extend([
    { name: '[Gen 9] Luck Custom Game', mod: 'gen9luck', debug: true, battle: { trunc: Math.trunc }, ruleset: RULES },
    { name: '[Gen 9] Luck Doubles Custom Game', mod: 'gen9luck', gameType: 'doubles', debug: true, battle: { trunc: Math.trunc }, ruleset: RULES },
  ] as never);
}
