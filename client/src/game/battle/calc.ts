// Damage preview for the move buttons: a standard damage formula on what the player can see
// (both Pokemon's stats, types, Tera, weather, burn, boosts, held item, and the attacker's own ability
// and passive). Not exact: the target's ability and most special cases are left out, so it is shown as an estimate.
import type { Mon } from '../types';
import { calcStats } from '../mon';
import { Dex, species, toID } from '../dex';
import { augDamageMult } from '../augments/battle';
import type { AugSet } from '../augments/defs';

export interface Side {
  mon: Mon;
  tera?: string | null;
  boosts?: Partial<Record<'atk' | 'def' | 'spa' | 'spd', number>>;
  status?: string | null;
  hpPct: number; // current HP as a share of max (0..1)
  augs?: AugSet; // augments held (public, so both sides count)
}
export interface Estimate {
  min: number; // share of the target's max HP
  max: number;
  /** Hits to KO from the target's current HP: [sure hits, possible hits]. */
  hits: [number, number];
  koChance: number; // chance the best case number of hits is enough (0..1), for the "난수" label
}

const stage = (n = 0) => (n >= 0 ? (2 + n) / 2 : 2 / (2 - n));

/** Base power of a move used as a Z-Move or Max Move (from the move it is built on). */
export function gimmickPower(baseMoveId: string, kind: 'zmove' | 'dynamax'): number | undefined {
  const b = Dex.moves.get(baseMoveId);
  if (!b.exists || b.category === 'Status') return undefined;
  return kind === 'zmove' ? b.zMove?.basePower : b.maxMove?.basePower;
}

export function estimateDamage(moveId: string, atk: Side, def: Side, opts: { weather?: string; terrain?: boolean; gimmick?: boolean; mult?: number; bp?: number } = {}): Estimate | null {
  const mv = Dex.moves.get(moveId);
  if (!mv.exists || mv.category === 'Status') return null;
  const a = calcStats(atk.mon);
  const d = calcStats(def.mon);
  const defHp = d.hp;
  // Fixed damage moves.
  if (mv.damage === 'level') return finish(atk.mon.level / defHp, atk.mon.level / defHp, def.hpPct);
  if (typeof mv.damage === 'number') return finish(mv.damage / defHp, mv.damage / defHp, def.hpPct);
  if (mv.id === 'superfang' || mv.id === 'naturesmadness' || mv.id === 'ruination') return finish(def.hpPct / 2, def.hpPct / 2, def.hpPct);
  let bp = opts.bp ?? mv.basePower;
  if (!bp) return null;
  const physical = mv.category === 'Physical';
  // The attacker's own abilities (its ability and its passive) are known, so they count.
  const ab = new Set([atk.mon.ability, atk.mon.passive].filter(Boolean).map(x => toID(x!)));
  const has = (id: string) => ab.has(id);
  // -ate abilities turn Normal moves into their type with a 1.2x boost.
  let moveType = mv.type;
  const ATE: Record<string, string> = { aerilate: 'Flying', pixilate: 'Fairy', refrigerate: 'Ice', galvanize: 'Electric' };
  for (const [k, t] of Object.entries(ATE)) if (has(k) && mv.type === 'Normal') { moveType = t; bp *= 1.2; }
  if (has('normalize')) { moveType = 'Normal'; bp *= 1.2; }
  const hpLow = atk.hpPct <= 1 / 3;
  const PINCH: Record<string, string> = { blaze: 'Fire', torrent: 'Water', overgrow: 'Grass', swarm: 'Bug' };
  for (const [k, t] of Object.entries(PINCH)) if (has(k) && hpLow && moveType === t) bp *= 1.5;
  if (has('technician') && bp <= 60) bp *= 1.5;
  if (has('ironfist') && mv.flags.punch) bp *= 1.2;
  if (has('strongjaw') && mv.flags.bite) bp *= 1.5;
  if (has('megalauncher') && mv.flags.pulse) bp *= 1.5;
  if (has('sharpness') && mv.flags.slicing) bp *= 1.5;
  if (has('toughclaws') && mv.flags.contact) bp *= 1.3;
  if (has('punkrock') && mv.flags.sound) bp *= 1.3;
  if (has('reckless') && (mv.recoil || mv.hasCrashDamage)) bp *= 1.2;
  if (has('sheerforce') && (mv.secondary || mv.secondaries)) bp *= 1.3;
  if (has('waterbubble') && moveType === 'Water') bp *= 2;
  if (has('steelworker') && moveType === 'Steel') bp *= 1.5;
  if (has('transistor') && moveType === 'Electric') bp *= 1.3;
  if (has('dragonsmaw') && moveType === 'Dragon') bp *= 1.5;
  if (has('rockypayload') && moveType === 'Rock') bp *= 1.5;
  if (has('sandforce') && opts.weather === 'sandstorm' && ['Rock', 'Ground', 'Steel'].includes(moveType)) bp *= 1.3;
  let atkMod = 1;
  if (physical && (has('hugepower') || has('purepower'))) atkMod *= 2;
  if (physical && (has('hustle') || has('gorillatactics'))) atkMod *= 1.5;
  if (physical && has('guts') && atk.status) atkMod *= 1.5;
  if (!physical && has('solarpower') && (opts.weather === 'sunnyday' || opts.weather === 'desolateland')) atkMod *= 1.5;
  if (physical && has('toxicboost') && (atk.status === 'psn' || atk.status === 'tox')) bp *= 1.5;
  if (!physical && has('flareboost') && atk.status === 'brn') bp *= 1.5;
  const atkStat = (physical ? a.atk : a.spa) * stage(atk.boosts?.[physical ? 'atk' : 'spa']) * atkMod;
  const defStat = (physical || mv.overrideDefensiveStat === 'def' ? d.def : d.spd) * stage(def.boosts?.[physical ? 'def' : 'spd']);
  const dTypes0 = def.tera ? [def.tera] : species(def.mon.species).types;
  let defStat2 = defStat;
  if (opts.weather === 'sandstorm' && !physical && dTypes0.includes('Rock')) defStat2 *= 1.5;
  if (opts.weather === 'snow' && physical && dTypes0.includes('Ice')) defStat2 *= 1.5;
  const item = atk.mon.item;
  if (item === 'choiceband' && physical) bp *= 1.5;
  if (item === 'choicespecs' && !physical) bp *= 1.5;
  const base = Math.floor(Math.floor((Math.floor((2 * atk.mon.level) / 5 + 2) * bp * atkStat) / defStat2) / 50) + 2;
  let m = 1;
  // STAB (Tera keeps the original types' STAB).
  const types = species(atk.mon.species).types;
  if (types.includes(moveType) || atk.tera === moveType) m *= types.includes(moveType) && atk.tera === moveType ? 2 : has('adaptability') ? 2 : 1.5;
  // Tera: a move of the Tera type hits at least 60 base power (the Tera STAB rule).
  if (atk.tera === moveType && bp < 60 && !mv.multihit && mv.priority <= 0) bp = 60;
  // Type effectiveness.
  const dTypes = def.tera ? [def.tera] : species(def.mon.species).types;
  if (!Dex.getImmunity(moveType, dTypes)) return { min: 0, max: 0, hits: [0, 0], koChance: 0 };
  m *= Math.pow(2, Dex.getEffectiveness(moveType, dTypes));
  // Weather.
  if (opts.weather === 'sunnyday' || opts.weather === 'desolateland') m *= moveType === 'Fire' ? 1.5 : moveType === 'Water' ? 0.5 : 1;
  if (opts.weather === 'raindance' || opts.weather === 'primordialsea') m *= moveType === 'Water' ? 1.5 : moveType === 'Fire' ? 0.5 : 1;
  if (physical && atk.status === 'brn' && !has('guts')) m *= 0.5;
  if (has('tintedlens') && Dex.getEffectiveness(moveType, dTypes) < 0) m *= 2;
  if (item === 'lifeorb') m *= 1.3;
  if (item === 'expertbelt' && Dex.getEffectiveness(moveType, dTypes) > 0) m *= 1.2;
  m *= opts.mult ?? 1;
  if (atk.augs || def.augs) {
    m *= augDamageMult({
      atk: atk.augs, def: def.augs, moveType, physical, secondaries: !!(mv.secondary || mv.secondaries?.length), stab: types.includes(moveType) || atk.tera === moveType,
      eff: Dex.getEffectiveness(moveType, dTypes), atkHpPct: atk.hpPct, defHpPct: def.hpPct, weather: !!opts.weather, terrain: !!opts.terrain, gimmick: !!opts.gimmick || !!atk.tera, tera: !!atk.tera,
    });
  }
  // Multi-hit moves: count the usual number of hits.
  const hitsPerUse = Array.isArray(mv.multihit) ? (mv.multihit[0] + mv.multihit[1]) / 2 : mv.multihit ?? 1;
  const max = (base * m * hitsPerUse) / defHp;
  return finish(max * 0.85, max, def.hpPct);
}

function finish(min: number, max: number, hpPct: number): Estimate {
  if (max <= 0) return { min: 0, max: 0, hits: [0, 0], koChance: 0 };
  const sure = Math.ceil(hpPct / Math.max(min, 1e-6));
  const best = Math.ceil(hpPct / max);
  // Chance the low roll still lands the KO in `best` hits (rolls are spread evenly between min and max).
  const need = hpPct / best;
  const koChance = sure === best ? 1 : Math.max(0, Math.min(1, (max - need) / Math.max(max - min, 1e-6)));
  return { min, max, hits: [Math.min(sure, 99), Math.min(best, 99)], koChance };
}

/** "확정 1타", "난수 2타 (약 40%)", ... */
export function koLabel(e: Estimate): string {
  if (e.max <= 0) return '효과 없음';
  const [sure, best] = e.hits;
  if (sure === best) return `확정 ${sure}타`;
  return `난수 ${best}타 (약 ${Math.round(e.koChance * 100)}%)`;
}
