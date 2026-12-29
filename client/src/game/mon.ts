import { Dex, species, koSpecies, defaultMoves, expForLevel, movesAtLevel, levelEvos, toID, evolutions, evoConditionMet } from './dex';
import type { Mon, Stats, StatId } from './types';
import { STAT_IDS } from './types';
import { Rng, uid } from './rng';
import { noteDiary } from './diary';

export const MAX_EV_TOTAL = 510;
export const MAX_EV_STAT = 252;
let shinyBase = 0.01;
/** The base shiny chance used by createMon (1%, or more after clearing ascension 20). */
export const setShinyBase = (rate: number) => void (shinyBase = rate);
export const zeroStats = (): Stats => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });

/** The automatic spread scaled down to a smaller total (trainers grow stronger by stage). */
export function scaledEvs(speciesId: string, total: number): Stats {
  const full = autoEvs(speciesId);
  const k = Math.max(0, Math.min(510, total)) / 510;
  const out = zeroStats();
  for (const st of Object.keys(full) as (keyof Stats)[]) out[st] = Math.floor((full[st] * k) / 4) * 4;
  return out;
}

/** Spread 510 EVs automatically toward the species' strongest stats. */
export function autoEvs(speciesId: string): Stats {
  const b = species(speciesId).baseStats;
  const phys = b.atk >= b.spa;
  const evs = zeroStats();
  evs[phys ? 'atk' : 'spa'] = 252;
  evs.spe = 252;
  evs.hp = 6;
  return evs;
}

export function maxPP(moveId: string): number {
  const m = Dex.moves.get(moveId);
  return m.noPPBoosts ? m.pp : Math.floor((m.pp * 8) / 5);
}

export interface CreateOpts {
  level: number;
  rng?: Rng;
  moves?: string[];
  nature?: string;
  ability?: string;
  shinyChance?: number;
  evs?: Stats;
  item?: string;
}

export function createMon(speciesId: string, opts: CreateOpts): Mon {
  const rng = opts.rng ?? new Rng();
  const s = species(speciesId);
  const abilities = Object.entries(s.abilities)
    .filter(([k, v]) => k !== 'H' && v)
    .map(([, v]) => toID(v as string));
  const hidden = s.abilities.H ? toID(s.abilities.H) : undefined;
  const ability = opts.ability ?? (hidden && rng.chance(0.08) ? hidden : rng.pick(abilities.length ? abilities : [toID(s.abilities[0])]));
  const gender: Mon['gender'] = s.gender ? (s.gender as 'M' | 'F' | 'N') : rng.chance(s.genderRatio.M) ? 'M' : 'F';
  const moveIds = opts.moves?.length ? opts.moves : defaultMoves(s.id, opts.level);
  const moves = moveIds.map(id => ({ id, pp: maxPP(id) }));
  const mon: Mon = {
    uid: uid(),
    species: s.id,
    level: opts.level,
    exp: expForLevel(s.id, opts.level),
    nature: opts.nature ?? rng.pick(Dex.natures.all()).id,
    ability,
    item: opts.item,
    moves,
    evs: opts.evs ?? autoEvs(s.id),
    hp: 1,
    teraType: rng.chance(0.8) ? rng.pick(s.types) : rng.pick(['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy']),
    gender,
    // Base shiny rate is 1%; some events raise it.
    shiny: rng.chance(Math.max(shinyBase, opts.shinyChance ?? 0)),
  };
  // Ogerpon (its mask's type) and Terapagos (Stellar) can only Terastallize into one type.
  const forced = (s as unknown as { requiredTeraType?: string; forceTeraType?: string }).requiredTeraType ?? (s as unknown as { forceTeraType?: string }).forceTeraType;
  if (forced) mon.teraType = forced;
  mon.hp = calcStats(mon).hp;
  return mon;
}

/** Gen 3+ stat formula with IVs fixed at 31. */
export function calcStats(mon: Pick<Mon, 'species' | 'level' | 'nature' | 'evs'>): Stats {
  const b = species(mon.species).baseStats;
  const n = Dex.natures.get(mon.nature);
  const out = zeroStats();
  for (const st of STAT_IDS) {
    const core = Math.floor(((2 * b[st] + 31 + Math.floor(mon.evs[st] / 4)) * mon.level) / 100);
    if (st === 'hp') {
      out.hp = species(mon.species).id === 'shedinja' ? 1 : core + mon.level + 10;
    } else {
      let v = core + 5;
      if (n.plus === st) v = Math.floor(v * 1.1);
      if (n.minus === st) v = Math.floor(v * 0.9);
      out[st] = v;
    }
  }
  return out;
}

export const maxHp = (m: Mon) => calcStats(m).hp;
export const isFainted = (m: Mon) => m.hp <= 0;

export function healMon(m: Mon) {
  m.hp = maxHp(m);
  m.status = undefined;
  for (const mv of m.moves) mv.pp = maxPP(mv.id);
}

export function evTotal(evs: Stats) {
  return STAT_IDS.reduce((s, k) => s + evs[k], 0);
}
export function setEv(m: Mon, stat: StatId, value: number) {
  const others = evTotal(m.evs) - m.evs[stat];
  const v = Math.max(0, Math.min(MAX_EV_STAT, value, MAX_EV_TOTAL - others));
  const before = maxHp(m);
  m.evs[stat] = v;
  if (stat === 'hp' && m.hp > 0) m.hp = Math.max(1, m.hp + maxHp(m) - before);
}

/** Events produced while applying exp; the UI resolves them one at a time. */
export type GrowthEvent =
  | { kind: 'level'; mon: string; level: number }
  | { kind: 'learn'; mon: string; move: string; paid?: GrowthPaid }
  | { kind: 'evolve'; mon: string; options: string[]; paid?: GrowthPaid };
/** What a bag item cost to start this prompt (a TM, a stone, Linking Cord): given back when the player declines. */
export interface GrowthPaid { item: string; money?: number; held?: string }

export const FRIEND_EVOLVE = 160;
/** Give a ribbon once. */
export function addRibbon(m: Mon, r: string) {
  if ((m.ribbons ?? []).includes(r)) return;
  m.ribbons = [...(m.ribbons ?? []), r];
  noteDiary(m, 'ribbon', r);
}

export function gainExp(m: Mon, amount: number, evoBonus = 0): GrowthEvent[] {
  const events: GrowthEvent[] = [];
  if (m.level >= 100 || m.hp <= 0) return events;
  m.exp += amount;
  while (m.level < 100 && m.exp >= expForLevel(m.species, m.level + 1)) {
    const before = maxHp(m);
    m.level++;
    m.hp = Math.min(maxHp(m), m.hp + maxHp(m) - before);
    events.push({ kind: 'level', mon: m.uid, level: m.level });
    for (const mv of movesAtLevel(m.species, m.level)) {
      if (!m.moves.some(x => x.id === mv)) events.push({ kind: 'learn', mon: m.uid, move: mv });
    }
  }
  if (events.length) m.friendship = Math.min(255, (m.friendship ?? 70) + 2 * events.filter(e => e.kind === 'level').length);
  if (events.length && !m.noEvolve) {
    // Friendship evolutions need a close bond (160+), like the games.
    const evos = levelEvos(m.species, m.level + evoBonus).filter(to => {
      const e = evolutions(m.species).find(x => x.to === to);
      return e?.by !== 'friendship' || ((m.friendship ?? 70) >= FRIEND_EVOLVE && evoConditionMet(e, m, false));
    });
    if (evos.length) events.push({ kind: 'evolve', mon: m.uid, options: evos });
  }
  return events;
}

export function setLevel(m: Mon, level: number): GrowthEvent[] {
  if (level <= m.level) return [];
  return gainExp(m, expForLevel(m.species, level) - m.exp);
}

export function evolve(m: Mon, to: string): GrowthEvent[] {
  const before = maxHp(m);
  const oldAbilities = Object.values(species(m.species).abilities).map(a => toID(a as string));
  const slot = Math.max(0, oldAbilities.indexOf(m.ability));
  m.species = species(to).id;
  const newAbilities = Object.values(species(to).abilities).map(a => toID(a as string));
  m.ability = newAbilities[slot] ?? newAbilities[0];
  m.hp = Math.max(m.hp > 0 ? 1 : 0, m.hp + maxHp(m) - before);
  // Moves learned on evolution (level 0 entries in the learnset).
  return movesAtLevel(to, 0)
    .filter(mv => !m.moves.some(x => x.id === mv))
    .map(mv => ({ kind: 'learn' as const, mon: m.uid, move: mv }));
}

export function learnMove(m: Mon, move: string, replace?: number) {
  if (m.moves.some(x => x.id === move)) return;
  const slot = { id: move, pp: maxPP(move) };
  if (m.moves.length < 4) m.moves.push(slot);
  else if (replace !== undefined) {
    remember(m, m.moves[replace].id);
    m.moves[replace] = slot;
  }
  remember(m, move);
}
/** Moves a Pokemon has known can be remembered later at a Pokemon Center. */
export function remember(m: Mon, move: string) {
  if (!(m.learned ?? []).includes(move)) m.learned = [...(m.learned ?? []), move];
}
export function forget(m: Mon, slot: number) {
  if (m.moves.length <= 1) return;
  remember(m, m.moves[slot].id);
  m.moves.splice(slot, 1);
}

/** Exp yield for defeating `target` (gen 5+ style, no level scaling). */
export function expYield(baseExp: number, enemyLevel: number, trainer: boolean): number {
  return Math.floor(((baseExp * enemyLevel) / 5) * (trainer ? 1.5 : 1));
}
/** What a Pokemon is called: its nickname, else its species. */
export const petName = (m: Pick<Mon, 'nickname' | 'species'>) => m.nickname || koSpecies(m.species);
