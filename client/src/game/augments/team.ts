// Enemy augments that change the trainer's team before the battle (items, levels, EVs, extra
// Pokemon, Tera type, passives) or its AI.
import type { Mon, RunOptions } from '../types';
import type { Rng } from '../rng';
import type { TrainerData } from '../trainers';
import { toSet } from './defs';
import { CONCEPT } from './defs';
import { createMon, scaledEvs, evTotal, maxHp } from '../mon';
import { ALL_SPECIES, Dex, TYPES, species, isLegendary, defaultMoves, relearnable, tmMoves } from '../dex';
import { HELD } from '../items';
import { passiveOf } from '../passives';

const STRONG = ['lifeorb', 'leftovers', 'focussash', 'expertbelt', 'assaultvest', 'choiceband', 'choicespecs', 'choicescarf'];
const v = (id: string, t: number) => CONCEPT[id].v[t - 1];

function strongItem(rng: Rng, m: Mon): string {
  const b = species(m.species).baseStats;
  if (b.atk >= b.spa + 20) return rng.pick(['lifeorb', 'choiceband', 'expertbelt', 'leftovers']);
  if (b.spa >= b.atk + 20) return rng.pick(['lifeorb', 'choicespecs', 'expertbelt', 'leftovers']);
  return rng.pick(STRONG);
}

/** Tera type that leaves the ace with the fewest weaknesses to the types that hit it now. */
export function shieldTera(m: Mon): string {
  const now = species(m.species).types;
  const threats = TYPES.filter(a => Dex.getEffectiveness(a, now) > 0 && Dex.getImmunity(a, now));
  let best = now[0];
  let score = Infinity;
  for (const t of TYPES) {
    const sc = threats.filter(a => Dex.getEffectiveness(a, [t]) > 0).length * 2 - threats.filter(a => Dex.getEffectiveness(a, [t]) < 0 || !Dex.getImmunity(a, [t])).length;
    if (sc < score) { score = sc; best = t; }
  }
  return best;
}

function extraMon(rng: Rng, team: Mon[], level: number): Mon {
  const types = new Set(team.flatMap(m => species(m.species).types));
  const pool = ALL_SPECIES.filter(id => {
    const s = species(id);
    return !s.forme && !s.isNonstandard && !isLegendary(id) && !s.evos?.length && s.types.some(t => types.has(t));
  });
  const m = createMon(rng.pick(pool), { level, rng, evs: scaledEvs(team[0].species, evTotal(team[0].evs)) });
  m.moves = defaultMoves(m.species, m.level).map(id => ({ id, pp: Dex.moves.get(id).pp }));
  return m;
}

/** The other side's strongest Pokemon: level x base stat total. */
export function strongest(team: Mon[]): Mon | undefined {
  const score = (m: Mon) => m.level * species(m.species).bst;
  return team.reduce<Mon | undefined>((a, m) => (!a || score(m) > score(a) ? m : a), undefined);
}

/** e39 약점 연구: a move the Pokemon can learn that hits `target` super-effectively, in place of its weakest attack. */
export function learnCounter(m: Mon, target: Mon): string | null {
  const foeTypes = species(target.species).types;
  const own = species(m.species);
  const known = new Set(m.moves.map(x => x.id));
  let best: string | null = null;
  let score = 0;
  for (const id of new Set([...relearnable(m.species, m.level), ...tmMoves(m.species)])) {
    const mv = Dex.moves.get(id);
    if (known.has(mv.id) || mv.category === 'Status' || !mv.basePower || mv.isNonstandard || mv.flags.charge || mv.flags.recharge || mv.selfdestruct) continue;
    if (!Dex.getImmunity(mv.type, foeTypes) || Dex.getEffectiveness(mv.type, foeTypes) <= 0) continue;
    const power = Math.min(120, mv.basePower) * (mv.accuracy === true ? 1 : mv.accuracy / 100) * 2 ** Dex.getEffectiveness(mv.type, foeTypes)
      * (own.types.includes(mv.type) ? 1.5 : 1) * (mv.category === 'Physical' ? own.baseStats.atk : own.baseStats.spa);
    if (power > score) { score = power; best = mv.id; }
  }
  if (!best) return null;
  const slot = { id: best, pp: Dex.moves.get(best).pp };
  if (m.moves.length < 4) m.moves.push(slot);
  else {
    // The weakest attack (or a status move if it has no attack weaker than the new one) makes room.
    const worth = (id: string) => (Dex.moves.get(id).category === 'Status' ? 50 : Dex.moves.get(id).basePower);
    const i = m.moves.reduce((a, x, j) => (worth(x.id) < worth(m.moves[a]!.id) ? j : a), 0);
    m.moves[i] = slot;
  }
  return best;
}

/** Apply team-building enemy augments to a trainer in place. `foes`: the team it will face, when known. */
export function applyTeamAugments(rng: Rng, t: TrainerData, opts: RunOptions, foes?: Mon[]) {
  const s = toSet(t.augments ?? []);
  const team = t.team;
  if (s.e20) {
    const lv = Math.max(2, Math.max(...team.map(m => m.level)) - v('e20', s.e20));
    // The extra Pokemon goes before the ace so the ace stays last.
    if (team.length < 6) team.splice(Math.max(0, team.length - 1), 0, extraMon(rng, team, lv));
  }
  if (s.e06) for (const m of team) { m.level = Math.min(100, m.level + v('e06', s.e06)); m.hp = maxHp(m); }
  if (s.e07) for (const m of team) { const now = evTotal(m.evs); m.evs = scaledEvs(m.species, now + (510 - now) * v('e07', s.e07)); m.hp = maxHp(m); }
  if (s.e05) team.forEach((m, i) => {
    const strong = s.e05 === 3 || (s.e05 === 2 && i % 2 === 1);
    if (strong && (!m.item || HELD.includes(m.item))) m.item = strongItem(rng, m);
    else if (!m.item) m.item = rng.pick(HELD);
  });
  if (s.e21 && opts.gimmicks.tera) team[team.length - 1].teraType = shieldTera(team[team.length - 1]);
  if (s.e24) {
    const n = s.e24 === 1 ? 1 : s.e24 === 2 ? Math.ceil(team.length / 2) : team.length;
    for (const m of team.slice(-n)) m.passive = passiveOf(m.species) ?? m.passive;
  }
  if (s.e15 === 3) t.skill = Math.min(4, t.skill + 1);
  const best = foes?.length ? strongest(foes) : undefined;
  if (s.e39 && best) {
    const n = s.e39 === 1 ? 1 : team.length;
    for (const m of team.slice(-n)) learnCounter(m, best);
  }
}
