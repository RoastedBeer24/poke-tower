// Battle effects of augments. Every hook is registered once on the format and checks whether the
// Pokemon involved holds the augment (augment sets are given per side and team index, so co-op
// players and enemy trainers each have their own).
// One handler per event: a second handler on the same event would change how the simulator breaks ties,
// and so every random roll. New effects are folded into the handler of their event.
import type { Battle, Pokemon as P } from '@pkmn/sim';
import { CONCEPT, type AugSet } from './defs';
import { species, Dex, TYPES } from '../dex';

export type AugmentSides = { p1?: (AugSet | undefined)[]; p2?: (AugSet | undefined)[] };

type B = Battle & { chainModify: (x: number) => number; onEvent: (ev: string, target: unknown, ...rest: unknown[]) => void };
type Move = { id: string; type: string; priority: number; multihit?: number | number[]; multihitType?: string; hit?: number; target?: string; flags: Record<string, number>; category: string; accuracy: number | true; secondaries?: { chance?: number; self?: unknown }[] | null; effectType?: string; isZ?: unknown; isMax?: unknown; callsMove?: unknown; augBond?: boolean };
type Eff = { id?: string; effectType?: string } | null | undefined;
type Boosts = Record<string, number>;
/** Per-side memory of the augments (plain data: it rides along when the battle is saved). */
type SideMem = {
  augStarted?: boolean; augRevenge?: boolean; augLast?: boolean; augPotions?: Record<string, number>;
  augLegacy?: { t: number; boosts: Boosts }; augSwaps?: number; augSplitUsed?: boolean; augRecycled?: number; augAftershock?: { t: number; by: string };
  augEscaped?: boolean; augPhoenix?: boolean; augFirstFaint?: number; augRescued?: boolean; augNemesis?: number;
  augSeen?: Record<string, number>; augTera?: number; augRoar?: number; augRage?: number; augLastStand?: boolean;
};

const val = (id: string, t: number) => CONCEPT[id].v[t - 1];
/** e09 회복약: potions per battle for the whole party, by tier. */
export const POTIONS = [0, 2, 2, 3];
const WEATHER: [string, string][] = [['Fire', 'sunnyday'], ['Water', 'raindance'], ['Rock', 'sandstorm'], ['Ground', 'sandstorm'], ['Ice', 'snow']];
const TERRAIN: [string, string][] = [['Electric', 'electricterrain'], ['Grass', 'grassyterrain'], ['Psychic', 'psychicterrain'], ['Fairy', 'mistyterrain']];
/** s58 기상 조종: the weathers it calls and the move type each favours. */
const SEASONS: [string, string][] = [['sunnyday', 'Fire'], ['raindance', 'Water'], ['sandstorm', 'Rock'], ['snow', 'Ice']];
/** The weather that suits a Pokemon's attacks best (its own types break ties). */
function suitWeather(p: P): string | undefined {
  let best: string | undefined;
  let score = 0;
  for (const [w, t] of SEASONS) {
    const n = p.moveSlots.filter(ms => { const mv = Dex.moves.get(ms.id); return mv.category !== 'Status' && mv.type === t; }).length * 2 + (p.hasType(t) ? 1 : 0);
    if (n > score) { score = n; best = w; }
  }
  return best;
}
const eff = (atk: string, types: string[]) => (Dex.getImmunity(atk, types) ? Dex.getEffectiveness(atk, types) : -9);

/** The type that takes `atk` best when added to (or replacing) `types`; null if nothing resists it. */
function resistType(atk: string[], types: string[], replace: boolean, immune: boolean): string | null {
  let best: string | null = null;
  let score = Infinity;
  for (const t of TYPES) {
    if (!replace && types.includes(t)) continue;
    const now = replace ? [t] : [...types, t];
    const each = atk.map(a => eff(a, now));
    if (!immune && each.some(e => e === -9)) continue;
    const sc = each.reduce((a, e) => a + Math.max(-3, e), 0);
    if (sc < score) { score = sc; best = t; }
  }
  return best !== null && score < atk.reduce((a, x) => a + Math.max(-3, eff(x, types)), 0) ? best : replace ? best : null;
}
/** A type weak to `atk` that is not one of `types` (s67 약점 각인). */
function weakType(atk: string, types: string[]): string | null {
  let best: string | null = null;
  let score = -Infinity;
  for (const t of TYPES) {
    if (types.includes(t) || !Dex.getImmunity(atk, [...types, t])) continue;
    if (Dex.getEffectiveness(atk, [t]) <= 0) continue;
    const sc = Dex.getEffectiveness(atk, [...types, t]);
    if (sc > score) { score = sc; best = t; }
  }
  return best;
}

export function installAugments(battle: Battle, sets: AugmentSides, monIndex: (p: P) => number) {
  const b = battle as B;
  const any = [...(sets.p1 ?? []), ...(sets.p2 ?? [])].some(s => s && Object.keys(s).length);
  if (!any) return;
  const setOf = (p: P | null | undefined): AugSet | undefined => (p?.side ? sets[p.side.id as 'p1' | 'p2']?.[monIndex(p)] : undefined);
  const lv = (p: P | null | undefined, id: string): number => setOf(p)?.[id] ?? 0;
  const sideLv = (side: { id: string }, id: string) => Math.max(0, ...(sets[side.id as 'p1' | 'p2'] ?? []).map(s => s?.[id] ?? 0));
  const isAce = (p: P) => monIndex(p) === p.side.pokemon.length - 1;
  const note = (p: P, id: string, extra?: string) => (extra ? b.add('-activate', p, 'augment: ' + CONCEPT[id].name, extra) : b.add('-activate', p, 'augment: ' + CONCEPT[id].name));
  const on = (ev: string, fn: (this: B, ...a: never[]) => unknown, priority?: number) =>
    priority === undefined ? b.onEvent(ev, b.format, fn) : b.onEvent(ev, b.format, priority, fn);
  const rnd = () => b.random();
  const mem = (side: unknown) => side as SideMem;
  const ref = (p: P) => `${p.side.id}:${monIndex(p)}`;
  const byRef = (r: string): P | undefined => {
    const [sd, i] = r.split(':');
    return b.sides.find(s => s.id === sd)?.pokemon.find(x => monIndex(x) === +i!);
  };
  const left = (side: P['side']) => side.pokemon.filter(x => !x.fainted && x.hp > 0).length;
  const bench = (side: P['side']) => side.pokemon.filter(x => !x.isActive && !x.fainted && x.hp > 0);
  const holderOn = (side: P['side'], id: string) => side.active.find(x => x && !x.fainted && x.hp && lv(x, id)) ?? side.active.find(x => x && !x.fainted);
  /** Party shape (p36 / p37): types shared by the whole party, and how many types it has. */
  const common = (side: P['side']) => side.pokemon.reduce((acc, x) => acc.filter(t => x.species.types.includes(t)), [...side.pokemon[0]!.species.types]);
  const typeCount = (side: P['side']) => new Set(side.pokemon.flatMap(x => x.species.types)).size;
  /** e29 천적 연구: the strongest Pokemon of the other side (level x base stat total), fixed when first needed. */
  const nemesis = (holderSide: P['side']): number => {
    const m = mem(holderSide);
    if (m.augNemesis === undefined) {
      const foes = holderSide.foe.pokemon;
      const score = (x: P) => x.level * species(x.species.id).bst;
      m.augNemesis = monIndex(foes.reduce((a, x) => (score(x) > score(a) ? x : a), foes[0]!));
    }
    return m.augNemesis;
  };
  let syncing = false;
  let mirroring = false;
  let copying = false;
  // Resumed battle: the openers already happened.
  if (b.turn > 0) for (const sd of b.sides) mem(sd).augStarted = true;

  // e16: the turn the Pokemon came in (only the lead's first turn on Silver).
  const surprise = (p: P) => !(p as unknown as { activeTurns: number }).activeTurns && (lv(p, 'e16') > 1 || (monIndex(p) === 0 && !p.m.augSurprised));
  on('ModifyPriority', function (pri: number, src: P, _tgt: P, move: Move) {
    let out = pri;
    if (lv(src, 'e16') && surprise(src)) out += 1;
    // s55 선수필승: status moves first.
    const t55 = lv(src, 's55');
    if (t55 && move?.category === 'Status' && (t55 > 1 || !src.m.augStatusUsed)) out += 1;
    if (out !== pri) return out;
  });
  on('AfterMove', function (src: P, tgt: P, move: Move) {
    if (lv(src, 'e16')) src.m.augSurprised = true;
    if (!move) return;
    if (move.category === 'Status') {
      if (lv(src, 's55')) { src.m.augStatusUsed = true; src.m.augCharged = true; }
    } else {
      src.m.augCharged = false;
      src.m.augBondUsed = true;
      src.m.augRage = false;
    }
    // e33 포효: every few turns the trainer's Pokemon roars after its move and drags the foe out.
    const t33 = lv(src, 'e33');
    const sm = mem(src.side);
    if (t33 && src.hp && this.turn % val('e33', t33) === 0 && sm.augRoar !== this.turn && (t33 < 3 || rnd() < 0.5)) {
      const foe = tgt && tgt.side !== src.side && tgt.isActive && tgt.hp ? tgt : src.foes()[0];
      if (foe && foe.hp && this.canSwitch(foe.side)) {
        sm.augRoar = this.turn;
        note(src, 'e33');
        if (this.actions.dragIn(foe.side, foe.position) && t33 === 3) {
          const inn = foe.side.active[foe.position];
          if (inn && inn.hp) this.damage(inn.baseMaxhp / 8, inn, src);
        }
      }
    }
  });
  const higher = (p: P) => ((p.storedStats as Record<string, number>).atk >= (p.storedStats as Record<string, number>).spa ? 'atk' : 'spa');
  // s76 날렵한 발놀림: sometimes first within the same priority.
  on('FractionalPriority', function (fp: number, src: P) {
    const t = lv(src, 's76');
    if (t && fp <= 0 && rnd() < val('s76', t)) { note(src, 's76'); return 0.1; }
  });

  // ---- power ----
  on('BasePower', function (_bp: number, src: P, tgt: P, move: Move) {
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
    if (s.e31 && src.terastallized) m *= 1 + val('e31', s.e31);
    if (s.e16 === 3 && surprise(src)) m *= 1.2;
    if (s.l01) {
      if (rnd() < val('l01', s.l01)) { m *= 2; note(src, 'l01'); } else if (s.l01 === 3 && rnd() < 0.1) m *= 0.5;
    }
    // ---- battle twists ----
    if (s.s54 === 3) m *= 0.95;
    if (s.s55 && move.category !== 'Status') {
      if (src.m.augCharged) { note(src, 's55'); m *= [1, 1.2, 1.3, 1.5][s.s55]; }
    }
    if (s.s56) {
      const beat = s.s56 === 3 ? this.turn % 2 === 0 : this.turn % 3 === 0;
      if (beat) { note(src, 's56'); m *= 1 + val('s56', s.s56); } else if (s.s56 === 3) m *= 0.95;
    }
    if (s.s58) {
      const w = this.field.effectiveWeather();
      if (SEASONS.find(([id]) => id === w)?.[1] === move.type) m *= 1 + val('s58', s.s58);
    }
    if (move.augBond && s.s63) m *= (move.hit ?? 1) > 1 ? val('s63', s.s63) / 0.25 : s.s63 === 3 ? 0.9 : 1;
    if (s.s65 && tgt) {
      const mine = left(src.side), theirs = left(src.side.foe);
      if (mine < theirs) m *= 1 + val('s65', s.s65);
    }
    if (s.s66) {
      const turns = (src as unknown as { activeTurns: number }).activeTurns;
      m *= 1 + val('s66', s.s66) * Math.min(5, turns);
      if (s.s66 === 3 && !turns) m *= 0.85;
    }
    if (s.e45 && src.m.augRage) m *= 1 + val('e45', s.e45);
    if (s.p36 && common(src.side).length) m *= 1 + val('p36', s.p36);
    if (s.p37) m *= 1 + val('p37', s.p37) * Math.min(10, typeCount(src.side));
    if (s.p39) m *= 1 + val('p39', s.p39) * bench(src.side).length;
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
  // Party shape and position (p38 소수 정예, p40 미진화의 잠재력, p48 선봉장, e46 지휘관).
  const shape = (s: AugSet, p: P, attack: boolean) => {
    let m = 1;
    if (s.p38) m *= p.side.pokemon.length <= 3 ? 1 + val('p38', s.p38) : s.p38 === 3 ? 0.9 : 1;
    if (s.p40 && attack) m *= p.species.nfe ? 1 + val('p40', s.p40) : s.p40 === 3 ? 0.9 : 1;
    if (s.p48) m *= monIndex(p) === 0 ? 1 + val('p48', s.p48) : s.p48 === 3 ? 0.95 : 1;
    if (s.e46) {
      const boss = p.side.pokemon.find(x => isAce(x));
      if (boss && boss !== p && !boss.isActive && !boss.fainted && boss.hp > 0) m *= 1 + val('e46', s.e46);
    }
    return m;
  };
  stat('ModifyAtk', (s, p) => (s.s19 ? 1 + val('s19', s.s19) : 1) * (s.s20 === 3 ? 0.9 : 1) * pinch(s, p) * ace(s, p) * shape(s, p, true));
  stat('ModifySpA', (s, p) => (s.s20 ? 1 + val('s20', s.s20) : 1) * (s.s19 === 3 ? 0.9 : 1) * pinch(s, p) * ace(s, p) * shape(s, p, true));
  stat('ModifyDef', (s, p) => (s.s21 ? 1 + val('s21', s.s21) : 1) * (s.s22 === 3 ? 0.92 : 1) * guard(s) * ace(s, p) * shape(s, p, false));
  stat('ModifySpD', (s, p) => (s.s22 ? 1 + val('s22', s.s22) : 1) * (s.s21 === 3 ? 0.92 : 1) * guard(s) * ace(s, p) * shape(s, p, false));
  stat('ModifySpe', (s, p) => (s.s58 === 3 && SEASONS.some(([w]) => w === b.field.effectiveWeather()) ? 1.5 : 1) * (s.s23 ? 1 + val('s23', s.s23) : 1) * (s.e15 ? 1 + val('e15', s.e15) : 1) * ace(s, p)
 * (s.p48 ? (monIndex(p) === 0 ? 1 + val('p48', s.p48) : s.p48 === 3 ? 0.95 : 1) : 1));

  // ---- crit / accuracy / move shape ----
  on('ModifyCritRatio', function (crit: number, src: P) {
    const t = lv(src, 's24'), l = lv(src, 'l03');
    const berserk = src.m.augBerserk ? lv(src, 's59') : 0;
    let c = crit + (t ? val('s24', t) : 0) + (l ? val('l03', l) : 0);
    if (berserk === 1) c += 2;
    else if (berserk > 1) c = Math.max(c, 4);
    if (c !== crit) return c;
  });
  // e47 보호 결계: no critical hits, no secondary effects.
  on('CriticalHit', function (tgt: P) {
    if (tgt?.side && lv(tgt, 'e47')) return false;
  });
  on('ModifySecondaries', function (secs: { self?: unknown }[], tgt: P, src: P) {
    if (!tgt?.side || !src?.side) return;
    if (lv(tgt, 'e47') >= 2 && src.side !== tgt.side) return secs.filter(x => !!x.self);
  });
  on('ModifyAccuracy', function (acc: number | true, _tgt: P, src: P) {
    if (typeof acc !== 'number') return;
    const s = setOf(src);
    let m = 1;
    if (s?.s25 && s.s25 < 3) m *= 1 + val('s25', s.s25);
    // e51 도발꾼: a taunted Pokemon aims worse.
    if (src?.side && src.volatiles['taunt'] && sideLv(src.side.foe, 'e51')) m *= 0.9;
    if (m !== 1) return this.chainModify(m);
  });
  on('ModifyMove', function (move: Move, src: P) {
    const s = setOf(src);
    if (!s) return;
    if (s.s25 === 3 && move.category !== 'Status') move.accuracy = true;
    if (s.s26 && move.secondaries) for (const sec of move.secondaries) if (sec.chance) sec.chance = Math.min(100, sec.chance * val('s26', s.s26));
    // s52 변환자재: the Pokemon becomes the type of the move it uses.
    if (s.s52 && move.type && move.type !== '???' && !move.callsMove) {
      src.m.augProtean = true;
      if (src.getTypes().join() !== move.type && src.setType(move.type)) {
        note(src, 's52');
        this.add('-start', src, 'typechange', move.type);
      }
    }
    // s63 연타: one-hit moves hit twice (Parental Bond).
    if (s.s63 && move.category !== 'Status' && !move.multihit && !move.flags.charge && !move.flags.futuremove && !move.flags.noparentalbond
      && !move.isZ && !move.isMax && !(this.activePerHalf > 1 && ['allAdjacent', 'allAdjacentFoes'].includes(move.target ?? '')) && (s.s63 > 1 || !src.m.augBondUsed)) {
      move.multihit = 2;
      move.multihitType = 'parentalbond';
      move.augBond = true;
    }
  });
  on('ModifySTAB', function (stab: number, src: P) {
    const t = lv(src, 's27');
    const t52 = lv(src, 's52');
    const p = t52 > 1 ? val('s52', t52) - 1.5 : 0;
    if (t || p) return stab + (t ? val('s27', t) : 0) + p;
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
      if (s.s71 && src.side !== tgt.side && !(tgt as unknown as { activeTurns: number }).activeTurns) m *= 1 + val('s71', s.s71);
      if (s.e29 && src.side !== tgt.side && monIndex(tgt) === nemesis(src.side)) m *= 1 + val('e29', s.e29);
      if (s.e39 === 3 && src.side !== tgt.side && hit.typeMod > 0 && monIndex(tgt) === nemesis(src.side)) m *= 1.5;
      if (s.s67 && tgt.m.augBrandedBy === src.side.id) m *= 1 + val('s67', s.s67);
    }
    const d = setOf(tgt);
    if (d) {
      if (d.s37 && tgt.hp >= tgt.maxhp) m *= 1 - val('s37', d.s37);
      if (d.e22) m *= 1 - val('e22', d.e22);
      if (d.e25 === 3) m *= 0.95;
      if (d.l02 === 3) m *= 1.05;
      if (d.s52 === 3 && hit.typeMod > 0) m *= 1.1;
      if (d.s53 && hit.typeMod > 0 && !tgt.m.augAdapted && src.side !== tgt.side) { tgt.m.augAdapted = true; m *= 1 - val('s53', d.s53); }
      if (d.p46) m *= 1 + val('p46', d.p46);
      if (d.p36 === 3 && common(tgt.side).length) m *= 0.9;
      if (d.s65 === 3 && left(tgt.side) < left(tgt.side.foe)) m *= 0.75;
      if (src.side !== tgt.side) {
        if (d.e29 === 3 && monIndex(src) === nemesis(tgt.side)) m *= 0.75;
        if (d.e38) {
          const seen = Math.min(3, mem(tgt.side).augSeen?.[move.id] ?? 0);
          if (seen) { note(tgt, 'e38'); m *= 1 - val('e38', d.e38) * seen; }
        }
        if (d.e47 && !tgt.m.augHitOnce) m *= 1 - val('e47', d.e47);
      }
    }
    if (m !== 1) return this.chainModify(m);
  });
  // Indirect damage and the once-per-battle endure run on the Damage event.
  on('Damage', function (dmg: number, tgt: P, _src: P, eff: Eff) {
    const s = setOf(tgt);
    if (!s || typeof dmg !== 'number') return;
    if (s.s58 && eff && ['sandstorm', 'hail'].includes(eff.id ?? '')) return false;
    if (s.s32 && eff && eff.effectType !== 'Move') {
      if (s.s32 === 3) return false;
      const out = Math.floor(dmg * (1 - val('s32', s.s32)));
      return out > 0 ? out : false;
    }
    if (eff?.effectType !== 'Move') return;
    let out = dmg;
    // e37 철갑: no single hit takes more than a share of the Pokemon's HP.
    if (s.e37 && (s.e37 === 3 || isAce(tgt))) {
      const cap = Math.max(1, Math.floor(tgt.maxhp * val('e37', s.e37)));
      if (out > cap) { note(tgt, 'e37'); out = cap; }
    }
    // s68 운명 공동체: the benched Pokemon take part of the hit (never down to 0).
    if (s.s68) {
      const rest = tgt.side.pokemon.filter(x => !x.isActive && !x.fainted && x.hp > 1);
      if (rest.length) {
        // The bench takes only part of what it carries off: half, a third on Prism.
        const share = Math.floor(out * val('s68', s.s68));
        const keep = s.s68 === 3 ? 0.4 : 0.5;
        const each = Math.ceil((share * keep) / rest.length);
        let taken = 0;
        for (const x of rest) {
          const a = Math.min(each, x.hp - 1);
          if (a > 0) { x.hp -= a; taken += a; }
        }
        const off = Math.min(share, Math.round(taken / keep));
        if (off > 0 && out - off > 0) { note(tgt, 's68'); out -= off; }
      }
    }
    if (s.l02 && out >= tgt.hp && tgt.hp > 1 && rnd() < val('l02', s.l02)) { note(tgt, 'l02'); return tgt.hp - 1; }
    if (s.s38 && out >= tgt.hp && !tgt.m.augEndured) {
      const t = s.s38;
      const ok = t === 3 ? tgt.hp >= tgt.maxhp / 4 : tgt.hp === tgt.maxhp && (t === 2 || rnd() < val('s38', t));
      if (ok && tgt.hp > 1) {
        tgt.m.augEndured = true;
        note(tgt, 's38');
        return tgt.hp - 1;
      }
    }
    if (out !== dmg) return out;
  }, -30);
  on('DamagingHit', function (dmg: number, tgt: P, src: P, move: Move) {
    const d = setOf(tgt);
    const foeHit = !!src && src !== tgt && src.side !== tgt.side;
    if (d && src && src !== tgt && src.hp) {
      if (d.s34 && move.flags?.contact) this.damage(src.baseMaxhp / val('s34', d.s34), src, tgt);
      if (d.s50 && !tgt.hp && src.hp) { note(tgt, 's50'); this.damage(src.baseMaxhp / val('s50', d.s50), src, tgt); }
    }
    if (d && tgt.hp) {
      const typeMod = tgt.getMoveHitData(move as never).typeMod;
      if (d.e14 && typeMod > 0) {
        const n = val('e14', d.e14);
        note(tgt, 'e14');
        this.boost(d.e14 === 3 ? { atk: n, spa: n, spe: 1 } : { atk: n, spa: n }, tgt, tgt);
      }
      if (d.e09 && tgt.hp <= tgt.maxhp / 4) {
        // Potions count for the trainer's whole party (sets are per Pokemon; one owner's are alike), not per Pokemon.
        // A plain object (not a Map): it rides along in Battle.toJSON when the battle is saved.
        const used = (mem(tgt.side).augPotions ??= {});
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
      if (foeHit) {
        // s53 적응: a super-effective hit turns the Pokemon into a type that takes it.
        if (d.s53 && typeMod > 0) {
          const to = resistType([move.type], tgt.getTypes(), true, d.s53 === 3);
          if (to && tgt.setType(to)) {
            note(tgt, 's53');
            this.add('-start', tgt, 'typechange', to);
            if (d.s53 === 3) this.heal(tgt.baseMaxhp / 4, tgt, tgt);
          }
        }
        // s59 폭주
        if (d.s59 && tgt.hp <= tgt.maxhp / 2 && !tgt.m.augBerserk) {
          tgt.m.augBerserk = true;
          note(tgt, 's59');
          if (d.s59 === 3) this.boost({ spe: 1 }, tgt, tgt);
        }
        // s64 고통 분담
        if (d.s64 && !tgt.m.augSplit && src.hp > tgt.hp && tgt.hp <= tgt.maxhp / val('s64', d.s64)) {
          tgt.m.augSplit = true;
          const avg = Math.floor((tgt.hp + src.hp) / 2);
          note(tgt, 's64');
          tgt.sethp(avg);
          this.add('-sethp', tgt, tgt.getHealth, '[from] move: Pain Split', '[silent]');
          src.sethp(avg);
          this.add('-sethp', src, src.getHealth, '[from] move: Pain Split');
        }
        // e26 2페이즈
        if (d.e26 && isAce(tgt) && tgt.hp <= tgt.maxhp / 2 && !tgt.m.augPhase) {
          tgt.m.augPhase = true;
          note(tgt, 'e26');
          if (tgt.status) tgt.cureStatus();
          const neg = Object.entries(tgt.boosts as Boosts).filter(([, n]) => n < 0);
          if (neg.length) { for (const [k] of neg) (tgt.boosts as Boosts)[k] = 0; this.add('-clearnegativeboost', tgt); }
          if (d.e26 > 1) this.heal(Math.floor(tgt.maxhp * val('e26', d.e26)), tgt, tgt);
          const st = tgt.storedStats as Record<string, number>;
          const top = ['atk', 'def', 'spa', 'spd', 'spe'].sort((a, c) => st[c]! - st[a]!)[0]!;
          this.boost(d.e26 === 3 ? { atk: 1, spa: 1, spe: 1 } : { [top]: 1 }, tgt, tgt);
        }
        // e42 봉인의 비늘
        if (d.e42 && src.hp && !src.volatiles['disable'] && move.id !== 'struggle' && !move.isMax && (d.e42 === 3 || rnd() < [0, 0.5, 0.7][d.e42]!)) {
          note(tgt, 'e42');
          src.addVolatile('disable', tgt);
          if (src.hp) this.damage(src.baseMaxhp / val('e42', d.e42), src, tgt);
        }
        if (d.e45 && !tgt.m.augRage) { tgt.m.augRage = true; note(tgt, 'e45'); }
      }
      // s74 비상 탈출: retreat, patched up a little.
      const t74 = d.s74;
      const sm = mem(tgt.side);
      if (t74 && foeHit && !tgt.m.augEscaped && tgt.hp <= tgt.maxhp * (t74 === 1 ? 1 / 3 : 0.5)
        && !tgt.switchFlag && !tgt.forceSwitchFlag && this.canSwitch(tgt.side)) {
        tgt.m.augEscaped = true;
        sm.augEscaped = true;
        note(tgt, 's74');
        this.heal(Math.floor(tgt.maxhp * val('s74', t74)), tgt, tgt);
        tgt.switchFlag = true;
      }
    }
    if (d && foeHit) {
      if (d.e38 && move.category !== 'Status') { const seen = (mem(tgt.side).augSeen ??= {}); seen[move.id] = (seen[move.id] ?? 0) + 1; }
      if (d.e47) tgt.m.augHitOnce = true;
      // e30 원한의 저주: the one who knocked it out is cursed.
      if (d.e30 && !tgt.hp && src.hp && !src.m.augCursed) {
        note(tgt, 'e30');
        src.m.augCursed = val('e30', d.e30);
        this.add('-start', src, 'Curse');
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
      // s54 메아리: remembered for the end of the turn.
      if (s.s54 && dmg > 0 && tgt.hp) {
        const tm = tgt.m as { augEcho?: number; augEchoTurn?: number; augEchoBy?: string };
        if (tm.augEchoTurn !== this.turn) tm.augEcho = 0;
        tm.augEcho = (tm.augEcho ?? 0) + dmg * val('s54', s.s54);
        tm.augEchoTurn = this.turn;
        tm.augEchoBy = ref(src);
      }
      // s67 약점 각인
      if (s.s67 && tgt.hp && !tgt.m.augBranded && move.type && move.type !== '???') {
        tgt.m.augBranded = true;
        tgt.m.augBrandedBy = src.side.id;
        const t = weakType(move.type, tgt.getTypes());
        if (t && tgt.addType(t)) { note(src, 's67'); this.add('-start', tgt, 'typeadd', t); }
      }
      // s73 여진: the next foe to come in is hit.
      if (s.s73 && !tgt.hp) mem(tgt.side).augAftershock = { t: s.s73, by: ref(src) };
    }
  });

  // ---- healing / status ----
  on('SetStatus', function (...[status, tgt, src]: [{ id: string }, P, P]) {
    const t = lv(tgt, 's41');
    if (t && src && src.side !== tgt.side && (t >= 2 || rnd() < val('s41', t))) {
      note(tgt, 's41');
      return false;
    }
    // s70 동기화: the one who did it gets the same.
    const t70 = lv(tgt, 's70');
    if (t70 && src && src.side !== tgt.side && src.hp && !src.status && !syncing && ['brn', 'par', 'psn', 'tox'].includes(status?.id) && (t70 > 1 || rnd() < val('s70', t70))) {
      syncing = true;
      note(tgt, 's70');
      src.trySetStatus(status.id as never, tgt);
      syncing = false;
    }
  });
  on('TryBoost', function (boost: Boosts, tgt: P, src: P) {
    if (lv(tgt, 's41') === 3 && src && src.side !== tgt.side) for (const k in boost) if (boost[k]! < 0) delete boost[k];
    // s57 거울: drops bounce back to whoever made them...
    const t57 = lv(tgt, 's57');
    if (t57 && src && src.side !== tgt.side && src.hp && !mirroring) {
      const back: Boosts = {};
      for (const k in boost) if (boost[k]! < 0 && (t57 > 1 || rnd() < val('s57', t57))) { back[k] = boost[k]!; delete boost[k]; }
      if (Object.keys(back).length) {
        note(tgt, 's57');
        mirroring = true;
        this.boost(back, src, tgt, null, true);
        mirroring = false;
      }
    }
    // ...and on Prism a foe raising its own stats is copied.
    if (src === tgt && !copying) {
      const ups: Boosts = {};
      for (const k in boost) if (boost[k]! > 0) ups[k] = boost[k]!;
      if (Object.keys(ups).length) for (const foe of tgt.foes()) {
        if (lv(foe, 's57') !== 3 || !foe.hp) continue;
        copying = true;
        note(foe, 's57');
        this.boost({ ...ups }, foe, foe);
        copying = false;
      }
    }
  });
  let residualTurn = -1;
  on('Residual', function () {
    if (this.turn === residualTurn) return;
    residualTurn = this.turn;
    for (const p of this.getAllActive()) {
      if (!p.hp || p.hp >= p.maxhp) continue;
      const s = setOf(p);
      const d = Math.min(...['s40', 'e23', 'e44', 'e48'].filter(id => s?.[id] && (id !== 'e23' || p.hp <= p.maxhp / 2) && (id !== 'e48' || s[id] === 3)).map(id => (id === 'e44' ? [0, 24, 16, 10][s![id]!]! : id === 'e48' ? 16 : val(id, s![id]))));
      if (Number.isFinite(d)) this.heal(p.baseMaxhp / d, p, p);
      const l4 = s?.l04;
      if (l4 && p.hp < p.maxhp && rnd() < val('l04', l4)) { note(p, 'l04'); this.heal(p.baseMaxhp / 8, p, p); }
    }
    for (const p of this.getAllActive()) {
      if (!p.hp) continue;
      const s = setOf(p);
      const pm = p.m as { augEcho?: number; augEchoTurn?: number; augEchoBy?: string; augCursed?: number; augHpMark?: number };
      // s54 메아리
      if (pm.augEchoTurn === this.turn && (pm.augEcho ?? 0) >= 1) {
        const amount = Math.floor(pm.augEcho!);
        const by = byRef(pm.augEchoBy ?? '');
        pm.augEcho = 0;
        note(by ?? p, 's54');
        this.damage(amount, p, by ?? null);
      }
      // e30 원한의 저주 (also the one carried over from the last battle in a climb)
      if (pm.augCursed && p.hp) this.damage(p.baseMaxhp / pm.augCursed, p, null, this.dex.conditions.get('curse') as never);
      if (!s || !p.hp) continue;
      // s59 폭주 (Prism): the rage burns.
      if (s.s59 === 3 && p.m.augBerserk) { note(p, 's59'); this.damage(p.baseMaxhp / 16, p, p); }
      // s70 동기화 (Prism): shrug it off.
      if (s.s70 === 3 && p.status && !p.m.augShrug && p.hp) { p.m.augShrug = true; note(p, 's70'); p.cureStatus(); }
      // s69 재활용
      if (s.s69 && !p.item && p.hp) {
        const sm = mem(p.side);
        const used = (p.m.augRecycled as number | undefined) ?? 0;
        if (s.s69 === 1 ? !(sm.augRecycled ?? 0) : used < val('s69', s.s69)) {
          sm.augRecycled = (sm.augRecycled ?? 0) + 1;
          p.m.augRecycled = used + 1;
          note(p, 's69');
          p.setItem(p.lastItem || 'sitrusberry');
          p.lastItem = '';
          this.add('-item', p, p.getItem(), '[from] move: Recycle');
        }
      }
      // s75 시간 역행
      if (s.s75 && !p.m.augRewound && pm.augHpMark !== undefined && pm.augHpMark - p.hp > p.maxhp / (s.s75 === 3 ? 3 : 2)) {
        p.m.augRewound = true;
        note(p, 's75');
        this.heal(Math.floor((pm.augHpMark - p.hp) * val('s75', s.s75)), p, p);
      }
    }
    // Field-wide patterns, once per side.
    for (const side of this.sides) {
      const holder = (id: string) => side.active.find(x => x && x.hp && lv(x, id));
      // s58 기상 조종: the weather is called again every 3 turns.
      const h58 = holder('s58');
      const w58 = h58 && this.turn % 3 === 0 ? suitWeather(h58) : undefined;
      if (h58 && w58) {
        if (this.field.weather !== w58) { note(h58, 's58'); this.field.setWeather(w58, h58); }
        if (this.field.weatherState) this.field.weatherState.duration = lv(h58, 's58') === 3 ? 5 : 4;
      }
      // e32 격노
      const h32 = holder('e32');
      if (h32) {
        const t = lv(h32, 'e32'), at = val('e32', t);
        if (t === 3 ? this.turn >= at && this.turn % at === 0 : this.turn === at) {
          for (const x of side.active) if (x && x.hp) { note(x, 'e32'); this.boost(t === 1 ? { atk: 1, spa: 1 } : { atk: 1, spa: 1, spe: 1 }, x, x); }
        }
      }
      // e35 정화의 안개
      const h35 = holder('e35');
      if (h35) {
        const t = lv(h35, 'e35');
        if (this.turn % val('e35', t) === 0) {
          for (const foe of side.foe.active) {
            if (!foe || !foe.hp) continue;
            const ups: Boosts = {};
            for (const [k, n] of Object.entries(foe.boosts as Boosts)) if (n > 0) ups[k] = -n;
            if (Object.keys(ups).length) { note(h35, 'e35'); this.boost(ups, foe, h35); }
          }
          for (const x of side.active) {
            if (!x || !x.hp) continue;
            const neg = Object.entries(x.boosts as Boosts).filter(([, n]) => n < 0);
            if (neg.length) { note(x, 'e35'); for (const [k] of neg) (x.boosts as Boosts)[k] = 0; this.add('-clearnegativeboost', x); }
            if (t >= 2 && x.status) { note(x, 'e35'); x.cureStatus(); }
            if (x.hp < x.maxhp) { note(x, 'e35'); this.heal(x.baseMaxhp / [0, 12, 12, 10][t]!, x, x); }
          }
        }
      }
      // e40 진동파
      const h40 = holder('e40');
      if (h40) {
        const t = lv(h40, 'e40');
        if (this.turn % (t === 3 ? 2 : 3) === 0) for (const foe of side.foe.active) {
          if (!foe || !foe.hp) continue;
          note(h40, 'e40');
          this.damage(foe.baseMaxhp / val('e40', t), foe, h40);
        }
      }
      // e34 결계: the barrier burns the trapped.
      const h34 = holder('e34');
      if (h34) {
        const t = lv(h34, 'e34');
        for (const foe of side.foe.active) {
          if (!foe || !foe.hp || !foe.runStatusImmunity('trapped') || (t === 1 && foe.hp <= foe.maxhp / 2)) continue;
          note(h34, 'e34');
          this.damage(foe.baseMaxhp / val('e34', t), foe, h34);
        }
      }
      // e48 후방 치료: the bench rests.
      const t48 = sideLv(side, 'e48');
      if (t48) for (const x of bench(side)) {
        if (x.hp >= x.maxhp || !setOf(x)?.e48) continue;
        x.hp = Math.min(x.maxhp, x.hp + Math.floor(x.maxhp / val('e48', t48)));
        x.m.augBenchHealed = true;
      }
    }
    // s75: where the HP stands at the start of the next turn.
    for (const p of this.getAllActive()) (p.m as { augHpMark?: number }).augHpMark = p.hp;
  });
  on('SwitchOut', function (p: P) {
    const t = lv(p, 's45');
    if (t && p.hp && p.hp < p.maxhp) p.heal(p.baseMaxhp * val('s45', t));
    p.m.augCursed = 0;
  });

  // A Pokemon about to faint: s77 불사조, e52 두 번째 목숨.
  on('BeforeFaint', function (tgt: P) {
    const sm = mem(tgt.side);
    const revive = (hp: number) => {
      tgt.faintQueued = false;
      tgt.hp = Math.max(1, Math.floor(hp));
      this.add('-heal', tgt, tgt.getHealth);
      return false;
    };
    if (lv(tgt, 's77') && !sm.augPhoenix) {
      sm.augPhoenix = true;
      note(tgt, 's77');
      return revive(tgt.maxhp * val('s77', 3));
    }
    if (lv(tgt, 'e52') && !tgt.m.augSecondLife && left(tgt.side) === 0) {
      tgt.m.augSecondLife = true;
      note(tgt, 'e52');
      revive(tgt.maxhp);
      this.boost({ atk: -1, spa: -1 }, tgt, tgt);
      return false;
    }
  });
  // A Pokemon fainting (boosts still there): s51 유산, e27's first fallen, e50 유언의 함정.
  on('Faint', function (tgt: P) {
    const sm = mem(tgt.side);
    const t51 = lv(tgt, 's51');
    if (t51) {
      const boosts: Boosts = {};
      if (t51 >= 2) for (const [k, n] of Object.entries(tgt.boosts as Boosts)) if (n > 0) boosts[k] = n;
      sm.augLegacy = { t: t51, boosts };
    }
    if (sideLv(tgt.side, 'e27') && sm.augFirstFaint === undefined) sm.augFirstFaint = monIndex(tgt);
    const t50 = lv(tgt, 'e50');
    if (t50) {
      const foe = tgt.side.foe;
      note(tgt, 'e50');
      if (t50 >= 2 && !foe.sideConditions['stealthrock']) foe.addSideCondition('stealthrock', tgt);
      foe.addSideCondition('spikes', tgt);
      if (t50 === 3) foe.addSideCondition('toxicspikes', tgt);
    }
  });
  on('AfterFaint', function (_n: number, tgt: P, src: P, eff: Eff) {
    if (tgt && sideLv(tgt.side, 'e08') && setOf(tgt)) mem(tgt.side).augRevenge = true;
    if (!src || eff?.effectType !== 'Move' || !src.hp || src.side === tgt?.side) return;
    const t = lv(src, 's49');
    if (!t) return;
    this.boost(t === 1 ? { spe: 1 } : t === 2 ? { [higher(src)]: 1 } : { atk: 1, spa: 1, spe: 1 }, src, src);
  });
  // e31 테라 군단: Terastallization stays open for the rest of the party.
  on('AfterTerastallization', function (p: P) {
    const t = sideLv(p.side, 'e31');
    if (!t || !setOf(p)) return;
    const sm = mem(p.side);
    sm.augTera = (sm.augTera ?? 0) + 1;
    if (t === 3) { note(p, 'e31'); this.heal(p.baseMaxhp / 4, p, p); }
    if (t === 1 && sm.augTera >= 2) return;
    for (const x of p.side.pokemon) if (x !== p && !x.terastallized && !x.fainted) x.canTerastallize = this.actions.canTerastallize(x);
  });
  // e34 결계: the other side cannot switch out.
  on('TrapPokemon', function (p: P) {
    const t = sideLv(p.side.foe, 'e34');
    if (!t) return;
    if (t > 1 || p.hp > p.maxhp / 2) p.tryTrap();
  });

  // ---- entering the field ----
  on('SwitchIn', function (p: P) {
    const s = setOf(p);
    const side = mem(p.side);
    const pm = p.m as Record<string, unknown>;
    pm.augLast = undefined;
    // Things that last one stay on the field.
    pm.augProtean = false; pm.augStatusUsed = false; pm.augCharged = false; pm.augBondUsed = false; pm.augRage = false; pm.augHitOnce = false;
    pm.augHpMark = p.hp;
    // Openers, once per side.
    if (!side.augStarted) {
      side.augStarted = true;
      opening.call(this, p);
    }
    const foes = p.foes().filter(x => x && x.hp);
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
        const t = sideLv(p.side, 'e08');
        if (t >= 2 || rnd() < 0.5) {
          note(p, 'e08');
          this.boost(t === 3 && rnd() < 0.5 ? { [higher(p)]: 1, spe: 1 } : { [higher(p)]: 1 }, p, p);
        }
      }
      const t19 = sideLv(p.side, 'e19');
      if (t19 && !side.augLast && p.side.pokemon.filter(x => !x.fainted && x.hp > 0).length === 1) {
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
      // ---- battle twists ----
      // s51 유산
      if (side.augLegacy && s.s51) {
        const { t, boosts } = side.augLegacy;
        side.augLegacy = undefined;
        note(p, 's51');
        if (p.status) p.cureStatus();
        if (p.hp < p.maxhp) this.heal(Math.floor(p.maxhp * val('s51', t)), p, p);
        if (t === 3 && rnd() < 0.5) boosts.spe = (boosts.spe ?? 0) + 1;
        if (Object.keys(boosts).length) this.boost(boosts, p, p);
      }
      // s58 기상 조종: the weather that suits the one coming in.
      const w58 = s.s58 ? suitWeather(p) : undefined;
      if (w58 && this.field.weather !== w58) {
        note(p, 's58');
        this.field.setWeather(w58, p);
        if (this.field.weatherState) this.field.weatherState.duration = s.s58 === 3 ? 5 : 3;
      }
      // s60 속도 역전
      const foe = foes[0];
      if (s.s60 && foe && ((side.augSwaps ?? 0) < [0, 1, 1, 9][s.s60]!) && p.getStat('spe') < foe.getStat('spe') && (s.s60 > 1 || rnd() < val('s60', 1))) {
        side.augSwaps = (side.augSwaps ?? 0) + 1;
        const st = p.storedStats as Record<string, number>, ft = foe.storedStats as Record<string, number>;
        [st.spe, ft.spe] = [ft.spe!, st.spe!];
        note(p, 's60');
        this.add('-activate', p, 'move: Speed Swap', '[of] ' + foe);
        if (s.s60 > 1) this.boost({ spe: -1 }, foe, p);
      }
      // s61 동전 던지기
      if (s.s61) {
        const heads = rnd() < 0.5;
        note(p, 's61', heads ? '앞면!' : '뒷면...');
        const t = s.s61;
        if (heads) this.boost(t === 1 ? { [higher(p)]: 1 } : t === 2 ? { [higher(p)]: 2 } : { [higher(p)]: 2, spe: 1 }, p, p);
        else this.boost(t === 1 ? { def: -1 } : t === 2 ? { def: -1, spd: -1 } : { def: -2, spd: -1, spe: -1 }, p, p);
      }
      // s62 분신술
      const cost62 = s.s62 ? p.maxhp / val('s62', s.s62) : 0;
      if (s.s62 && !p.volatiles['substitute'] && !p.m.augDecoy && (s.s62 > 1 || monIndex(p) === 0) && p.hp > cost62) {
        p.m.augDecoy = true;
        note(p, 's62');
        this.directDamage(Math.floor(cost62), p);
        p.addVolatile('substitute');
      }
      // s72 힘 나누기: attack stats (and on Prism defences) averaged with a stronger foe (Power Split / Guard Split).
      if (s.s72 && foe) {
        const st = p.storedStats as Record<string, number>, ft = foe.storedStats as Record<string, number>;
        const want = (a: string, b: string) => ft[a]! + ft[b]! > st[a]! + st[b]!;
        const split = (a: string, b: string, move: string) => {
          for (const k of [a, b]) st[k] = ft[k] = Math.floor((st[k]! + ft[k]!) / 2);
          this.add('-activate', p, 'move: ' + move, '[of] ' + foe);
        };
        const atk = want('atk', 'spa'), def = s.s72 >= 2 && want('def', 'spd');
        if (atk || def) {
          note(p, 's72');
          side.augSplitUsed = true;
          if (atk) split('atk', 'spa', 'Power Split');
          if (def) split('def', 'spd', 'Guard Split');
          if (s.s72 === 3 && ft.spe! > st.spe!) { st.spe = ft.spe = Math.floor((st.spe! + ft.spe!) / 2); note(p, 's72', '스피드도 나눠 가졌다!'); }
        }
      }
      // p49 최후의 보루
      if (s.p49 && !side.augLastStand && left(p.side) === 1) {
        side.augLastStand = true;
        note(p, 'p49');
        if (p.hp < p.maxhp) this.heal(Math.floor(p.maxhp * val('p49', s.p49)), p, p);
        if (s.p49 > 1) this.boost(s.p49 === 3 ? { [higher(p)]: 1, spe: 1 } : { [higher(p)]: 1 }, p, p);
      }
      // e36 거대화
      if (s.e36 && isAce(p) && !p.m.augTitan) {
        p.m.augTitan = true;
        const r = val('e36', s.e36);
        p.maxhp = Math.floor(p.maxhp * r);
        p.hp = Math.floor(p.hp * r);
        note(p, 'e36');
        this.add('-heal', p, p.getHealth, '[silent]');
        if (s.e36 === 3) this.boost({ spe: -1 }, p, p);
      }
      // e43 대비책: a type against the Pokemon it faces.
      if (s.e43 && foe && (s.e43 > 1 || (monIndex(p) === 0 && !p.m.augCounter)) && (s.e43 !== 2 || rnd() < val('e43', 2))) {
        p.m.augCounter = true;
        const atk = foe.getTypes();
        const to = resistType(atk, p.getTypes(true), false, false);
        if (to && p.addType(to)) { note(p, 'e43'); this.add('-start', p, 'typeadd', to); }
      }
      // e49 기선 위협: the foe flinches on the turn this one comes in.
      if (s.e49 && (s.e49 === 3 || !p.m.augFakeOut) && (s.e49 > 1 || (monIndex(p) === 0 && this.turn === 0)) && rnd() < val('e49', s.e49)) {
        p.m.augFakeOut = true;
        for (const f of foes) { note(p, 'e49'); f.addVolatile('flinch'); }
      }
      // e51 도발꾼
      if (s.e51) for (const f of foes) {
        if (f.volatiles['taunt']) continue;
        note(p, 'e51');
        f.addVolatile('taunt');
        const tv = f.volatiles['taunt'] as { duration?: number } | undefined;
        if (tv) tv.duration = val('e51', 1);
      }
      // e27 구원 요청: the last one calls the first fallen back.
      if (sideLv(p.side, 'e27') && !side.augRescued && side.augFirstFaint !== undefined && left(p.side) === 1) {
        const x = p.side.pokemon.find(y => monIndex(y) === side.augFirstFaint && y.fainted);
        if (x) {
          side.augRescued = true;
          note(p, 'e27');
          p.side.pokemonLeft++;
          x.fainted = false;
          x.faintQueued = false;
          x.subFainted = false;
          x.status = '' as never;
          x.hp = Math.max(1, Math.floor(x.maxhp * val('e27', sideLv(p.side, 'e27'))));
          this.add('-heal', x, x.getHealth, '[from] move: Revival Blessing');
        }
      }
      // e31 테라 군단: all in on Terastallization, the moment each one comes in.
      const t31 = sideLv(p.side, 'e31');
      if (t31 && s.e31 && p.canTerastallize && !p.terastallized && (t31 > 1 || (side.augTera ?? 0) < 2)) {
        // Into its own main type: the moves it was built around hit harder.
        (p as unknown as { teraType: string }).teraType = p.species.types[0]!;
        this.actions.terastallize(p);
      }
      // e48 후방 치료: say so when a rested one comes in.
      if (p.m.augBenchHealed) { p.m.augBenchHealed = false; note(p, 'e48'); }
    }
    // e30's curse carried over from the last battle of a climb (on the cursed side's own set).
    if (s?.e30c && !p.m.augCurseLinger) {
      p.m.augCurseLinger = true;
      p.m.augCursed = 16;
      this.add('-start', p, 'Curse');
    }
    // Effects of the other side on the one coming in.
    const foeSide = p.side.foe;
    const by = (id: string) => holderOn(foeSide, id);
    // Intimidate aura of the other side.
    const t17 = sideLv(foeSide, 'e17');
    if (t17 && rnd() < val('e17', t17)) {
      const src = foeSide.active.find(x => x && !x.fainted);
      if (src) { note(src, 'e17'); this.boost({ atk: -1 }, p, src); }
    }
    // e43 대비책 (Prism): the other side's Pokemon adapt to the one coming in.
    for (const x of foeSide.active) {
      if (!x || !x.hp || lv(x, 'e43') !== 3 || !p.hp) continue;
      const to = resistType(p.getTypes(), x.getTypes(true), false, false);
      if (to && to !== x.addedType && x.addType(to)) { note(x, 'e43'); this.add('-start', x, 'typeadd', to); }
    }
    // s73 여진
    const shock = mem(p.side).augAftershock;
    if (shock) {
      mem(p.side).augAftershock = undefined;
      const src = byRef(shock.by);
      if (src) { note(src, 's73'); this.damage(p.baseMaxhp / val('s73', shock.t), p, src); }
    }
    const t28 = sideLv(foeSide, 'e28');
    if (t28 && p.hp && (t28 > 1 || !p.m.augEmbargoed) && !p.volatiles['embargo']) {
      p.m.augEmbargoed = true;
      const src = by('e28');
      if (src) note(src, 'e28');
      p.addVolatile('embargo');
      const v = p.volatiles['embargo'] as { duration?: number } | undefined;
      if (v) { if (t28 === 3) delete v.duration; else v.duration = val('e28', t28); }
    }
    const t41 = sideLv(foeSide, 'e41');
    if (t41 && p.hp && !p.volatiles['confusion'] && rnd() < val('e41', t41)) {
      const src = by('e41');
      if (src) note(src, 'e41');
      p.addVolatile('confusion');
    }
    const t44 = sideLv(foeSide, 'e44');
    if (t44 && p.hp && (t44 > 1 || !p.m.augHealBlocked) && !p.volatiles['healblock']) {
      p.m.augHealBlocked = true;
      const src = by('e44');
      if (src) note(src, 'e44');
      p.addVolatile('healblock');
      const v = p.volatiles['healblock'] as { duration?: number } | undefined;
      if (v) { if (t44 === 3) delete v.duration; else v.duration = val('e44', t44); }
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
    // e34 결계: said once, as the battle starts.
    if (sideLv(side, 'e34')) note(p, 'e34');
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
    if (s.s52 && s.s52 > 1 && o.stab) m *= val('s52', s.s52) / 1.5;
    if (s.s43 && o.weather) m *= 1 + val('s43', s.s43);
    if (s.s44 && o.terrain) m *= 1 + val('s44', s.s44);
    if (s.e01 && o.weather) m *= 1.1;
    if (s.e02 && o.terrain) m *= 1.1;
    if (s.s48 && o.gimmick) m *= 1 + val('s48', s.s48);
    if (s.e21 && o.tera) m *= 1 + val('e21', s.e21);
    if (s.s54 === 3) m *= 0.9;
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
    if (d.s52 === 3 && o.eff > 0) m *= 1.1;
    if (d.p46) m *= 1 + val('p46', d.p46);
  }
  return m;
}
