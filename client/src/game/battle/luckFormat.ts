// 완전 운빨 대전's own rules for the moves and abilities that only work on one Pokemon, or fail without a condition
// (owner-reviewed list, docs: the 「운빨 대전 기술·특성 개편」 review sheet). They are a simulator mod ("gen9luck") with
// its own two formats, so the change can't leak into any other battle; the original Pokemon keep the original effect.
// Which of these can be drawn at all (some are left out, some only in doubles) is in facility/sets.ts `luckPools`.
// State that must outlive a switch lives on the Pokemon (`p.m`, saved with the battle); per-stay state in effectState.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Dex } from '@pkmn/sim';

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
      if (!p.m.luckHero || p.m.luckHeroShown) return;
      p.m.luckHeroShown = 1;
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

const RULES = ['Team Preview', 'Cancel Mod', 'Max Team Size = 24', 'Max Move Count = 24', 'Max Level = 9999', 'Default Level = 100'];
Dex.mod('gen9luck', { Scripts: { inherit: 'gen9', gen: 9 }, Abilities, Moves } as never);
if (!Dex.formats.get(LUCK_FORMAT).exists) {
  Dex.formats.extend([
    { name: '[Gen 9] Luck Custom Game', mod: 'gen9luck', debug: true, battle: { trunc: Math.trunc }, ruleset: RULES },
    { name: '[Gen 9] Luck Doubles Custom Game', mod: 'gen9luck', gameType: 'doubles', debug: true, battle: { trunc: Math.trunc }, ruleset: RULES },
  ] as never);
}
