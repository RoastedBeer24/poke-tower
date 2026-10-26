// 완전 운빨 대전: fully random rentals, a 32-player tournament (5 rounds), and a random augment pick
// before every round (three options of one random tier). Solo runs live in the facility state;
// rooms with friends use the same pieces (ui/multi/luck.ts).
import type { Mon } from '../types';
import { Rng } from '../rng';
import { CONCEPTS, toSet, type Tier } from '../augments/defs';
import type { AugmentSides } from '../augments/battle';
import { luckTeam, luckSet, luckMoveOffer, luckAbilityOffer } from './sets';
import type { FacilityLevel } from './rules';
import { CLASSES, NAMES, STYLES, type Opponent } from './facility';

export const LUCK_ROUNDS = ['32강', '16강', '8강', '4강', '결승'];
export const LUCK_SIZE = 32;

/** Every augment that does something in a battle (economy / map ones are left out). */
const POOL = CONCEPTS.filter(c => c.scope !== 'player').map(c => c.id);

/** Three augments of one random tier, none already held. */
export function augOffer(rng: Rng, owned: string[]): string[] {
  const tier = rng.pick([1, 2, 3] as Tier[]);
  const have = new Set(owned.map(k => k.split(':')[0]));
  return rng.shuffle(POOL.filter(id => !have.has(id))).slice(0, 3).map(id => `${id}:${tier}`);
}
/** Replace one option with another of the same tier. */
export function augReroll(rng: Rng, offer: string[], slot: number, owned: string[]): string[] {
  const tier = offer[slot].split(':')[1];
  const have = new Set([...owned, ...offer].map(k => k.split(':')[0]));
  const id = rng.pick(POOL.filter(x => !have.has(x)));
  const out = [...offer];
  if (id) out[slot] = `${id}:${tier}`;
  return out;
}
/** An NPC's augments for a round: one per round so far, each of a random tier. */
export function npcAugs(rng: Rng, n: number): string[] {
  return rng.shuffle([...POOL]).slice(0, n).map(id => `${id}:${rng.pick([1, 2, 3])}`);
}
export function augSides(p1: Mon[], a1: string[], p2: Mon[], a2: string[]): AugmentSides {
  const s1 = toSet(a1), s2 = toSet(a2);
  return { p1: p1.map(() => s1), p2: p2.map(() => s2) };
}

/** An NPC entrant of the bracket. */
export interface LuckNpc { name: string; title: string; sprite: string }
export function npcEntrant(rng: Rng): LuckNpc {
  const [title, sprite] = rng.pick(CLASSES);
  return { name: rng.pick(NAMES), title, sprite };
}
/** The NPC's team and augments when you meet it in `round` (same on every client). */
export function npcOpponent(seed: number, round: number, who: LuckNpc, level: FacilityLevel, key = 0): Opponent & { augs: string[] } {
  const rng = new Rng(seed * 7919 + round * 104729 + key * 31 + 17);
  return { ...who, title: `${LUCK_ROUNDS[round]} · ${who.title}`, team: luckTeam(rng, 3, level), skill: round >= 3 ? 3 : 2, style: rng.pick(STYLES), augs: npcAugs(rng, round + 1) };
}

/** After each won round: once per Pokemon, a new move, a new ability OR a new Pokemon (one of three each). */
export interface LuckReward { kind?: 'move' | 'mon' | 'ability'; i: number; moves?: string[]; mons?: Mon[]; abilities?: string[] }
export const newReward = (): LuckReward => ({ i: 0 });
/** Fill the offer for the Pokemon at reward.i. */
export function rewardOffer(r: LuckReward, team: Mon[], seed: number, level: FacilityLevel): LuckReward {
  const rng = new Rng(seed + r.i * 7717);
  if (r.kind === 'move') return { ...r, moves: luckMoveOffer(rng, team[r.i]), mons: undefined };
  if (r.kind === 'ability') return { ...r, abilities: luckAbilityOffer(rng, team[r.i]) };
  const have = new Set(team.map(m => m.species));
  const mons: Mon[] = [];
  while (mons.length < 3) { const m = luckSet(rng, level); if (!have.has(m.species)) { have.add(m.species); mons.push(m); } }
  return { ...r, mons, moves: undefined };
}
/** Move on to the next Pokemon; null when everyone had their turn. */
export function nextReward(r: LuckReward, team: Mon[], seed: number, level: FacilityLevel): LuckReward | null {
  const n = { kind: r.kind, i: r.i + 1 };
  return n.i >= team.length ? null : rewardOffer(n, team, seed, level);
}
