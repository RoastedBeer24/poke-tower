// Battle effects of augments. Every hook is registered once on the format and checks whether the
// Pokemon involved holds the augment (augment sets are given per side and team index, so co-op
// players and enemy trainers each have their own).
import type { Battle, Pokemon as P } from '@pkmn/sim';
import { CONCEPT, type AugSet } from './defs';
import { species } from '../dex';

export type AugmentSides = { p1?: (AugSet | undefined)[]; p2?: (AugSet | undefined)[] };

type B = Battle & { chainModify: (x: number) => number; onEvent: (ev: string, target: unknown, ...rest: unknown[]) => void };
type Move = { id: string; type: string; priority: number; multihit?: number | number[]; flags: Record<string, number>; category: string; accuracy: number | true; secondaries?: { chance?: number }[] | null; effectType?: string };
type Eff = { id?: string; effectType?: string } | null | undefined;

const val = (id: string, t: number) => CONCEPT[id].v[t - 1];
/** e09 회복약: potions per battle for the whole party, by tier. */
export const POTIONS = [0, 2, 2, 3];
const WEATHER: [string, string][] = [['Fire', 'sunnyday'], ['Water', 'raindance'], ['Rock', 'sandstorm'], ['Ground', 'sandstorm'], ['Ice', 'snow']];
const TERRAIN: [string, string][] = [['Electric', 'electricterrain'], ['Grass', 'grassyterrain'], ['Psychic', 'psychicterrain'], ['Fairy', 'mistyterrain']];

export function installAugments(battle: Battle, sets: AugmentSides, monIndex: (p: P) => number) {
  const b = battle as B;
  const any = [...(sets.p1 ?? []), ...(sets.p2 ?? [])].some(s => s && Object.keys(s).length);
  if (!any) return;
  const setOf = (p: P | null | undefined): AugSet | undefined => (p ? sets[p.side.id as 'p1' | 'p2']?.[monIndex(p)] : undefined);
  const lv = (p: P | null | undefined, id: string): number => setOf(p)?.[id] ?? 0;
  const sideLv = (side: { id: string }, id: string) => Math.max(0, ...(sets[side.id as 'p1' | 'p2'] ?? []).map(s => s?.[id] ?? 0));
  const isAce = (p: P) => monIndex(p) === p.side.pokemon.length - 1;
  const note = (p: P, id: string) => b.add('-activate', p, 'augment: ' + CONCEPT[id].name);
  const on = (ev: string, fn: (this: B, ...a: never[]) => unknown, priority?: number) =>
    priority === undefined ? b.onEvent(ev, b.format, fn) : b.onEvent(ev, b.format, priority, fn);
  const rnd = () => b.random();
  // Resumed battle: the openers already happened.
  if (b.turn > 0) for (const sd of b.sides) (sd as unknown as { augStarted?: boolean }).augStarted = true;

  // e16: the turn the Pokemon came in (only the lead's first turn on Silver).
  const surprise = (p: P) => !(p as unknown as { activeTurns: number }).activeTurns && (lv(p, 'e16') > 1 || (monIndex(p) === 0 && !p.m.augSurprised));
  on('ModifyPriority', function (pri: number, src: P) {
    if (!lv(src, 'e16') || !surprise(src)) return;
    return pri + 1;
  });
  on('AfterMove', function (src: P) {
    if (lv(src, 'e16')) src.m.augSurprised = true;
  });
  const higher = (p: P) => ((p.storedStats as Record<string, number>).atk >= (p.storedStats as Record<string, number>).spa ? 'atk' : 'spa');

  // ---- power ----
  on('BasePower', function (_bp: number, src: P, _tgt: P, move: Move) {
    const s = setOf(src);
    if (!s) return;
    let m = 1;
    // type mastery s01-s18
    let matched = false;
    let prismOther = false;
    for (let i = 1; i <= 18; i++) {
      const id = 's' + String(i).padStart(2, '0');
      const t = s[id];
      if (!t) continue;
      if (TYPE_BY_ID[id] === move.type) { m *= 1 + val(id, t); matched = true; }
      else if (t === 3) prismOther = true;
    }
    if (!matched && prismOther) m *= 0.9;
    if (s.s25) m *= [1, 1.05, 1.1, 1.2][s.s25];
    if (s.s26) m *= move.secondaries?.length ? [1, 1.1, 1.2, 1.3][s.s26] : s.s26 === 3 ? 0.95 : 1;
    if (s.s27 === 3 && !src.hasType(move.type)) m *= 0.9;
    if (s.s31) {
      const pm = src.m as { augChainTurn?: number; augChain?: number; augLast?: string };
      if (pm.augChainTurn !== this.turn) {
        pm.augChainTurn = this.turn;
        pm.augChain = pm.augLast === move.id ? Math.min(4, (pm.augChain ?? 0) + 1) : 0;
        pm.augLast = move.id;
      }
      m *= 1 + val('s31', s.s31) * (pm.augChain ?? 0);
    }
    if (s.s35) {
      const n = (src as unknown as { activeMoveActions: number }).activeMoveActions;
      if (n <= 1) m *= 1 + val('s35', s.s35);
      else if (s.s35 === 3) m *= 0.95;
    }
    if (s.s43 && this.field.effectiveWeather()) m *= 1 + val('s43', s.s43);
    if (s.s44 && this.field.terrain) m *= 1 + val('s44', s.s44);
    if (s.e01 && this.field.effectiveWeather()) m *= 1.1;
    if (s.e02 && this.field.terrain) m *= 1.1;
    const gim = src.volatiles['dynamax'] || src.terastallized || src.species.isMega;
    if (s.s48 && gim) m *= 1 + val('s48', s.s48);
    if (s.e21 && src.terastallized) m *= 1 + val('e21', s.e21);
    if (s.e16 === 3 && surprise(src)) m *= 1.2;
    if (s.l01) {
      if (rnd() < val('l01', s.l01)) { m *= 2; note(src, 'l01'); } else if (s.l01 === 3 && rnd() < 0.1) m *= 0.5;
    }
    if (m !== 1) return this.chainModify(m);
  });

  // ---- 완전 운빨 대전 (the rest is folded into the shared handlers: extra handlers on one event would
  // change how the simulator breaks ties, and so every random roll) ----
  on('Accuracy', function (acc: number | true, tgt: P, src: P, move: Move) {
    const t = lv(tgt, 'l06');
    if (!t || !src || src.side === tgt.side || move.category === 'Status') return;
    if (rnd() < val('l06', t)) { note(tgt, 'l06'); return false; }
    return acc;
  });

  // ---- stats ----
  const stat = (ev: string, fn: (s: AugSet, p: P) => number) =>
    on(ev, function (_x: number, p: P) {
      const s = setOf(p);
      if (!s) return;
      const m = fn(s, p);
      if (m !== 1) return this.chainModify(m);
    });
  const ace = (s: AugSet, p: P) => (s.e03 && isAce(p) ? 1 + val('e03', s.e03) : 1);
  const pinch = (s: AugSet, p: P) => (s.s36 && p.hp <= p.maxhp / 3 ? 1 + val('s36', s.s36) : 1);
  const guard = (s: AugSet) => (s.s23 === 3 ? 0.93 : 1) * (s.s33 === 3 ? 0.95 : 1);
  stat('ModifyAtk', (s, p) => (s.s19 ? 1 + val('s19', s.s19) : 1) * (s.s20 === 3 ? 0.9 : 1) * pinch(s, p) * ace(s, p));
  stat('ModifySpA', (s, p) => (s.s20 ? 1 + val('s20', s.s20) : 1) * (s.s19 === 3 ? 0.9 : 1) * pinch(s, p) * ace(s, p));
  stat('ModifyDef', (s, p) => (s.s21 ? 1 + val('s21', s.s21) : 1) * (s.s22 === 3 ? 0.92 : 1) * guard(s) * ace(s, p));
  stat('ModifySpD', (s, p) => (s.s22 ? 1 + val('s22', s.s22) : 1) * (s.s21 === 3 ? 0.92 : 1) * guard(s) * ace(s, p));
  stat('ModifySpe', (s, p) => (s.s23 ? 1 + val('s23', s.s23) : 1) * (s.e15 ? 1 + val('e15', s.e15) : 1) * ace(s, p));

  // ---- crit / accuracy / move shape ----
  on('ModifyCritRatio', function (crit: number, src: P) {
    const t = lv(src, 's24'), l = lv(src, 'l03');
    if (t || l) return crit + (t ? val('s24', t) : 0) + (l ? val('l03', l) : 0);
  });
  on('ModifyAccuracy', function (acc: number | true, _tgt: P, src: P) {
    if (typeof acc !== 'number') return;
    const s = setOf(src);
    if (!s) return;
    let m = 1;
    if (s.s25 && s.s25 < 3) m *= 1 + val('s25', s.s25);
    if (m !== 1) return this.chainModify(m);
  });
  on('ModifyMove', function (move: Move, src: P) {
    const s = setOf(src);
    if (!s) return;
    if (s.s25 === 3 && move.category !== 'Status') move.accuracy = true;
    if (s.s26 && move.secondaries) for (const sec of move.secondaries) if (sec.chance) sec.chance = Math.min(100, sec.chance * val('s26', s.s26));
  });
  on('ModifySTAB', function (stab: number, src: P) {
    const t = lv(src, 's27');
    if (t) return stab + val('s27', t);
  });

  // ---- damage dealt / taken ----
  on('ModifyDamage', function (_d: number, src: P, tgt: P, move: Move) {
    let m = 1;
    const s = setOf(src);
    const hit = tgt.getMoveHitData(move as never);
    if (s) {
      if (s.s28 && hit.typeMod > 0) m *= 1 + val('s28', s.s28);
      if (s.s24 === 3 && !hit.crit) m *= 0.95;
      if (s.s29 && hit.typeMod < 0) m *= 1 + val('s29', s.s29);
      if (s.s30 && src.side !== tgt.side) {
        if (src.speed > tgt.speed) m *= 1 + val('s30', s.s30);
        else if (src.speed < tgt.speed && s.s30 === 3) m *= 0.95;
      }
      if (s.s42 && tgt.hp <= tgt.maxhp / 2) m *= 1 + val('s42', s.s42);
      if (s.l03 === 2 && hit.crit) m *= 1.2;
      if (s.l03 === 3 && !hit.crit) m *= 0.9;
    }
    const d = setOf(tgt);
    if (d) {
      if (d.s37 && tgt.hp >= tgt.maxhp) m *= 1 - val('s37', d.s37);
      if (d.e22) m *= 1 - val('e22', d.e22);
      if (d.e25 === 3) m *= 0.95;
      if (d.l02 === 3) m *= 1.05;
    }
    if (m !== 1) return this.chainModify(m);
  });
  // Indirect damage and the once-per-battle endure run on the Damage event.
  on('Damage', function (dmg: number, tgt: P, _src: P, eff: Eff) {
    const s = setOf(tgt);
    if (!s || typeof dmg !== 'number') return;
    if (s.s32 && eff && eff.effectType !== 'Move') {
      if (s.s32 === 3) return false;
      const out = Math.floor(dmg * (1 - val('s32', s.s32)));
      return out > 0 ? out : false;
    }
    if (s.l02 && eff?.effectType === 'Move' && dmg >= tgt.hp && tgt.hp > 1 && rnd() < val('l02', s.l02)) { note(tgt, 'l02'); return tgt.hp - 1; }
    if (s.s38 && eff?.effectType === 'Move' && dmg >= tgt.hp && !tgt.m.augEndured) {
      const t = s.s38;
      const ok = t === 3 ? tgt.hp >= tgt.maxhp / 4 : tgt.hp === tgt.maxhp && (t === 2 || rnd() < val('s38', t));
      if (ok && tgt.hp > 1) {
        tgt.m.augEndured = true;
        note(tgt, 's38');
        return tgt.hp - 1;
      }
    }
  }, -30);
  on('DamagingHit', function (dmg: number, tgt: P, src: P, move: Move) {
    const d = setOf(tgt);
    if (d && src && src !== tgt && src.hp) {
      if (d.s34 && move.flags?.contact) this.damage(src.baseMaxhp / val('s34', d.s34), src, tgt);
      if (d.s50 && !tgt.hp && src.hp) { note(tgt, 's50'); this.damage(src.baseMaxhp / val('s50', d.s50), src, tgt); }
    }
    if (d && tgt.hp) {
      if (d.e14 && tgt.getMoveHitData(move as never).typeMod > 0) {
        const n = val('e14', d.e14);
        note(tgt, 'e14');
        this.boost(d.e14 === 3 ? { atk: n, spa: n, spe: 1 } : { atk: n, spa: n }, tgt, tgt);
      }
      if (d.e09 && tgt.hp <= tgt.maxhp / 4) {
        // Potions count for the trainer's whole party (sets are per Pokemon; one owner's are alike), not per Pokemon.
        // A plain object (not a Map): it rides along in Battle.toJSON when the battle is saved.
        const used = ((tgt.side as unknown as { augPotions?: Record<string, number> }).augPotions ??= {});
        const owner = Object.keys(d).sort().map(k => k + d[k]).join();
        if ((used[owner] ?? 0) < POTIONS[d.e09]!) {
          used[owner] = (used[owner] ?? 0) + 1;
          note(tgt, 'e09');
          this.heal(Math.floor(tgt.maxhp * val('e09', d.e09)), tgt, tgt);
        }
      }
      if (d.s39 && tgt.hp <= tgt.maxhp / 2 && !tgt.m.augAid) {
        tgt.m.augAid = true;
        note(tgt, 's39');
        this.heal(Math.floor(tgt.maxhp * val('s39', d.s39)), tgt, tgt);
      }
    }
    const s = setOf(src);
    if (s && src && src.side !== tgt.side) {
      if (s.s33 && src.hp && dmg > 0) this.heal(Math.max(1, Math.floor(dmg * val('s33', s.s33))), src, src);
      if (s.e18 && tgt.hp && !tgt.status && rnd() < val('e18', s.e18)) tgt.trySetStatus(['brn', 'par', 'psn'][Math.floor(rnd() * 3)] as never, src);
      if (s.l05) {
        const st = () => ['brn', 'par', 'psn', 'slp'][Math.floor(rnd() * 4)];
        if (tgt.hp && !tgt.status && rnd() < val('l05', s.l05)) tgt.trySetStatus(st() as never, src);
        if (s.l05 === 3 && src.hp && !src.status && rnd() < 0.05) src.trySetStatus(st() as never, src);
      }
    }
  });

  // ---- healing / status ----
  on('SetStatus', function (...[, tgt, src]: [unknown, P, P]) {
    const t = lv(tgt, 's41');
    if (t && src && src.side !== tgt.side && (t >= 2 || rnd() < val('s41', t))) {
      note(tgt, 's41');
      return false;
    }
  });
  on('TryBoost', function (boost: Record<string, number>, tgt: P, src: P) {
    if (lv(tgt, 's41') !== 3 || !src || src.side === tgt.side) return;
    for (const k in boost) if (boost[k] < 0) delete boost[k];
  });
  let residualTurn = -1;
  on('Residual', function () {
    if (this.turn === residualTurn) return;
    residualTurn = this.turn;
    for (const p of this.getAllActive()) {
      if (!p.hp || p.hp >= p.maxhp) continue;
      const s = setOf(p);
      const d = Math.min(...['s40', 'e23'].filter(id => s?.[id] && (id !== 'e23' || p.hp <= p.maxhp / 2)).map(id => val(id, s![id])));
      if (Number.isFinite(d)) this.heal(p.baseMaxhp / d, p, p);
      const l4 = s?.l04;
      if (l4 && p.hp < p.maxhp && rnd() < val('l04', l4)) { note(p, 'l04'); this.heal(p.baseMaxhp / 8, p, p); }
    }
  });
  on('SwitchOut', function (p: P) {
    const t = lv(p, 's45');
    if (t && p.hp && p.hp < p.maxhp) p.heal(p.baseMaxhp * val('s45', t));
  });

  on('AfterFaint', function (_n: number, tgt: P, src: P, eff: Eff) {
    if (tgt && sideLv(tgt.side, 'e08') && setOf(tgt)) (tgt.side as unknown as { augRevenge?: boolean }).augRevenge = true;
    if (!src || eff?.effectType !== 'Move' || !src.hp || src.side === tgt?.side) return;
    const t = lv(src, 's49');
    if (!t) return;
    this.boost(t === 1 ? { spe: 1 } : t === 2 ? { [higher(src)]: 1 } : { atk: 1, spa: 1, spe: 1 }, src, src);
  });

  // ---- entering the field ----
  on('SwitchIn', function (p: P) {
    const s = setOf(p);
    const side = p.side as unknown as { augStarted?: boolean; augRevenge?: boolean; augLast?: boolean } & typeof p.side;
    (p.m as { augLast?: string }).augLast = undefined;
    // Openers, once per side.
    if (!side.augStarted) {
      side.augStarted = true;
      opening.call(this, p);
    }
    if (s) {
      if (s.e04 && monIndex(p) === 0 && !p.m.augLead) {
        p.m.augLead = true;
        const st = p.storedStats as Record<string, number>;
        const order = ['atk', 'def', 'spa', 'spd', 'spe'].sort((a, c) => st[c] - st[a]);
        const boost: Record<string, number> = s.e04 === 1 ? { [order[0]]: 1 } : s.e04 === 2 ? { [order[0]]: 1, [order[1]]: 1 } : { [order[0]]: 2, spe: (order[0] === 'spe' ? 2 : 1) };
        note(p, 'e04');
        this.boost(boost, p, p);
      }
      if (side.augRevenge) {
        side.augRevenge = false;
        const t = sideLv(side, 'e08');
        if (t >= 2 || rnd() < 0.5) {
          note(p, 'e08');
          this.boost(t === 3 && rnd() < 0.5 ? { [higher(p)]: 1, spe: 1 } : { [higher(p)]: 1 }, p, p);
        }
      }
      const t19 = sideLv(side, 'e19');
      if (t19 && !side.augLast && side.pokemon.filter(x => !x.fainted && x.hp > 0).length === 1) {
        side.augLast = true;
        note(p, 'e19');
        this.boost(t19 === 1 ? { [higher(p)]: 1 } : t19 === 2 ? { atk: 1, spa: 1 } : { atk: 1, spa: 1, spe: 1 }, p, p);
      }
      if (s.e25 && (s.e25 > 1 || isAce(p)) && p.ability !== 'pressure' && !p.volatiles['ability:pressure']) p.addVolatile('ability:pressure' as never);
      if (s.s47 && (s.s47 === 3 || rnd() < val('s47', s.s47))) {
        note(p, 's47');
        this.boost(s.s47 === 3 ? { [higher(p)]: 1, spe: 1, def: -1, spd: -1 } : { [higher(p)]: 1 }, p, p);
      }
      const t46 = s.s46;
      if (t46) {
        for (const foe of p.foes()) {
          if (t46 === 1 && rnd() >= val('s46', 1)) continue;
          note(p, 's46');
          this.boost(t46 === 3 || (t46 === 2 && rnd() < 0.5) ? { atk: -1, spa: -1 } : { atk: -1 }, foe, p);
        }
      }
    }
    // Intimidate aura of the other side.
    const foeSide = p.side.foe;
    const t17 = sideLv(foeSide, 'e17');
    if (t17 && rnd() < val('e17', t17)) {
      const src = foeSide.active.find(x => x && !x.fainted);
      if (src) { note(src, 'e17'); this.boost({ atk: -1 }, p, src); }
    }
  }, -5);

  function opening(this: B, p: P) {
    const side = p.side;
    const types = side.pokemon.flatMap(x => x.species.types);
    const count = (t: string) => types.filter(x => x === t).length;
    const best = (table: [string, string][], dflt: string, own?: string[]) => {
      let pick = dflt;
      let n = 0;
      for (const [t, id] of table) {
        const c = own ? Number(own.includes(t)) : count(t);
        if (c > n) { n = c; pick = id; }
      }
      return pick;
    };
    const weather = (id: string, turns: number) => {
      this.field.setWeather(id, p);
      if (this.field.weatherState) this.field.weatherState.duration = turns;
    };
    const terrain = (id: string, turns: number) => {
      this.field.setTerrain(id, p);
      if (this.field.terrainState) this.field.terrainState.duration = turns;
    };
    const t1 = sideLv(side, 'e01');
    const w43 = lv(p, 's43');
    if (t1) weather(best(WEATHER, 'raindance'), val('e01', t1));
    else if (w43) weather(best(WEATHER, 'raindance', p.species.types), [0, 3, 5, 8][w43]);
    const t2 = sideLv(side, 'e02');
    const t44 = lv(p, 's44');
    if (t2) terrain(best(TERRAIN, 'grassyterrain'), val('e02', t2));
    else if (t44) terrain(best(TERRAIN, 'grassyterrain', p.species.types), [0, 3, 5, 8][t44]);
    const t10 = sideLv(side, 'e10');
    if (t10) {
      if (t10 >= 2) side.foe.addSideCondition('stealthrock', p);
      if (t10 === 3 || (t10 === 1 && rnd() < 0.5)) side.foe.addSideCondition('spikes', p);
    }
    const t11 = sideLv(side, 'e11');
    if (t11) {
      const foeStats = side.foe.pokemon.map(x => x.storedStats as Record<string, number>);
      const physical = foeStats.reduce((a, x) => a + x.atk - x.spa, 0) >= 0;
      for (const c of t11 === 1 ? [physical ? 'reflect' : 'lightscreen'] : ['reflect', 'lightscreen']) {
        side.addSideCondition(c, p);
        if (side.sideConditions[c]) side.sideConditions[c].duration = val('e11', t11);
      }
    }
    const t12 = sideLv(side, 'e12');
    if (t12) {
      // As if the move were used: Wind Power's Charge reads the active move's name and crashed with none set.
      const prev = this.activeMove;
      this.activeMove = prev ?? this.dex.getActiveMove('tailwind');
      try { side.addSideCondition('tailwind', p); } finally { this.activeMove = prev; }
      if (side.sideConditions.tailwind) side.sideConditions.tailwind.duration = val('e12', t12);
    }
    const t13 = sideLv(side, 'e13');
    if (t13) {
      const spe = (sd: typeof side) => sd.pokemon.reduce((a, x) => a + species(x.species.id).baseStats.spe, 0) / Math.max(1, sd.pokemon.length);
      if (spe(side) < spe(side.foe) && !this.field.pseudoWeather.trickroom) {
        this.field.addPseudoWeather('trickroom', p);
        const tr = this.field.pseudoWeather.trickroom as { duration?: number } | undefined;
        if (tr) tr.duration = val('e13', t13);
      }
    }
  }
}

const TYPE_BY_ID: Record<string, string> = Object.fromEntries(
  ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'].map((t, i) => ['s' + String(i + 1).padStart(2, '0'), t]),
);

/** For the damage preview: the augment multipliers the battle hooks above would apply to one hit
 * (augments are public, so both sides count). Turn-dependent ones (chains, first move, speed) are left out. */
export function augDamageMult(o: {
  atk?: AugSet; def?: AugSet; moveType: string; physical: boolean; secondaries: boolean; stab: boolean; eff: number;
  atkHpPct: number; defHpPct: number; weather: boolean; terrain: boolean; gimmick: boolean; tera: boolean;
}): number {
  let m = 1;
  const s = o.atk, d = o.def;
  if (s) {
    let matched = false, prismOther = false;
    for (let i = 1; i <= 18; i++) {
      const id = 's' + String(i).padStart(2, '0');
      const t = s[id];
      if (!t) continue;
      if (TYPE_BY_ID[id] === o.moveType) { m *= 1 + val(id, t); matched = true; } else if (t === 3) prismOther = true;
    }
    if (!matched && prismOther) m *= 0.9;
    if (s.s25) m *= [1, 1.05, 1.1, 1.2][s.s25];
    if (s.s26) m *= o.secondaries ? [1, 1.1, 1.2, 1.3][s.s26] : s.s26 === 3 ? 0.95 : 1;
    if (s.s27 === 3 && !o.stab) m *= 0.9;
    if (s.s27 && o.stab) m *= (1.5 + val('s27', s.s27)) / 1.5;
    if (s.s43 && o.weather) m *= 1 + val('s43', s.s43);
    if (s.s44 && o.terrain) m *= 1 + val('s44', s.s44);
    if (s.e01 && o.weather) m *= 1.1;
    if (s.e02 && o.terrain) m *= 1.1;
    if (s.s48 && o.gimmick) m *= 1 + val('s48', s.s48);
    if (s.e21 && o.tera) m *= 1 + val('e21', s.e21);
    // attacking stat
    if (o.physical) m *= (s.s19 ? 1 + val('s19', s.s19) : 1) * (s.s20 === 3 ? 0.9 : 1);
    else m *= (s.s20 ? 1 + val('s20', s.s20) : 1) * (s.s19 === 3 ? 0.9 : 1);
    if (s.s36 && o.atkHpPct <= 1 / 3) m *= 1 + val('s36', s.s36);
    if (s.s28 && o.eff > 0) m *= 1 + val('s28', s.s28);
    if (s.s24 === 3) m *= 0.95;
    if (s.s29 && o.eff < 0) m *= 1 + val('s29', s.s29);
    if (s.s42 && o.defHpPct <= 0.5) m *= 1 + val('s42', s.s42);
  }
  if (d) {
    const guard = (d.s23 === 3 ? 0.93 : 1) * (d.s33 === 3 ? 0.95 : 1);
    const defMod = o.physical ? (d.s21 ? 1 + val('s21', d.s21) : 1) * (d.s22 === 3 ? 0.92 : 1) : (d.s22 ? 1 + val('s22', d.s22) : 1) * (d.s21 === 3 ? 0.92 : 1);
    m /= defMod * guard;
    if (d.s37 && o.defHpPct >= 1) m *= 1 - val('s37', d.s37);
    if (d.e22) m *= 1 - val('e22', d.e22);
    if (d.e25 === 3) m *= 0.95;
  }
  return m;
}
