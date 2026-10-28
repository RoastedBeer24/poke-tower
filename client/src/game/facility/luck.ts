// 완전 운빨 대전: fully random rentals, a 32-player tournament (5 rounds), and a random augment pick
// before every round (three options of one random tier). Solo runs live in the facility state;
// rooms with friends use the same pieces (ui/multi/luck.ts).
import type { Mon } from '../types';
import { Rng } from '../rng';
import { maxPP } from '../mon';
import { CONCEPTS, toSet, type Tier } from '../augments/defs';
import type { AugmentSides } from '../augments/battle';
import { luckTeam, luckSet, luckDraw, luckMoveOffer, luckAbilityOffer, luckItemOffer, randomEvs } from './sets';
import type { FacilityLevel } from './rules';
import { STYLES, type Opponent } from './facility';
import { REGIONS } from '../regions';
import { species } from '../dex';

export const LUCK_ROUNDS = ['32강', '16강', '8강', '4강', '결승'];
export const LUCK_SIZE = 32;

/** Every augment that does something in a battle (economy / map ones are left out). */
// Left out too: trainer augments that only rebuild a climb trainer's team before the battle (items, levels,
// EVs, an extra Pokemon, passives) and so would do nothing here.
const TEAM_ONLY = new Set(['e05', 'e06', 'e07', 'e20', 'e24']);
const POOL = CONCEPTS.filter(c => c.scope !== 'player' && !TEAM_ONLY.has(c.id)).map(c => c.id);

/** The augment tier of a round: random, but the same for everyone in that tournament round. */
export const roundTier = (seed: number, round: number): Tier => new Rng(seed * 31 + round * 977 + 5).pick([1, 2, 3] as Tier[]);

/** Three augments of the round's tier, none already held. */
export function augOffer(rng: Rng, owned: string[], tier: Tier = rng.pick([1, 2, 3] as Tier[])): string[] {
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
/** An NPC's augments: one per round so far, each of that round's tier (random tiers without a seed). */
export function npcAugs(rng: Rng, n: number, seed?: number): string[] {
  return rng.shuffle([...POOL]).slice(0, n).map((id, r) => `${id}:${seed === undefined ? rng.pick([1, 2, 3]) : roundTier(seed, r)}`);
}
export function augSides(p1: Mon[], a1: string[], p2: Mon[], a2: string[]): AugmentSides {
  const s1 = toSet(a1), s2 = toSet(a2);
  return { p1: p1.map(() => s1), p2: p2.map(() => s2) };
}

/** An NPC entrant of the bracket. */
export interface LuckNpc { name: string; title: string; sprite: string; team?: string[] }
/** Every named trainer of the series (gym leaders, Elite Four, champions, rivals...). */
const NAMED: LuckNpc[] = Object.values(REGIONS).flatMap(r => [...r.leaders, ...r.elite4, r.champion, ...r.npcs].map(b => ({ name: b.name, title: `${r.name} ${b.title}`, sprite: b.sprite, team: b.team })));
/** A named trainer; within one bracket (same seed) the first ${NAMED.length} picks never repeat. */
export function namedTrainer(seed: number, i: number): LuckNpc {
  const order = new Rng(seed * 17 + 3).shuffle([...NAMED]);
  return order[i % order.length];
}
export function npcEntrant(rng: Rng): LuckNpc {
  return rng.pick(NAMED);
}
/** The NPC's team and augments when you meet it in `round` (same on every client). */
export function npcOpponent(seed: number, round: number, who: LuckNpc, level: FacilityLevel, key = 0): Opponent & { augs: string[] } {
  const rng = new Rng(seed * 7919 + round * 104729 + key * 31 + 17);
  const team = luckTeam(rng, 3, level);
  npcRewards(rng, team, round, level);
  return { ...who, title: `${LUCK_ROUNDS[round]} · ${who.title}`, team, skill: round >= 3 ? 3 : 2, style: rng.pick(STYLES), augs: npcAugs(rng, round + 1, seed) };
}

/** After each won round: once per Pokemon, a new move, ability, held item, effort values OR Pokemon (one of three each). */
export type LuckRewardKind = 'move' | 'mon' | 'ability' | 'item' | 'evs';
export interface LuckReward { kind?: LuckRewardKind; i: number; moves?: string[]; mons?: Mon[]; abilities?: string[]; items?: string[]; evs?: Mon['evs'][] }
export const newReward = (): LuckReward => ({ i: 0 });
/** Fill the offer for the Pokemon at reward.i. */
export function rewardOffer(r: LuckReward, team: Mon[], seed: number, level: FacilityLevel): LuckReward {
  const rng = new Rng(seed + r.i * 7717);
  if (r.kind === 'move') return { ...r, moves: luckMoveOffer(rng, team[r.i]), mons: undefined };
  if (r.kind === 'ability') return { ...r, abilities: luckAbilityOffer(rng, team[r.i]) };
  if (r.kind === 'item') return { ...r, items: luckItemOffer(rng, team[r.i]) };
  if (r.kind === 'evs') return { ...r, evs: [0, 1, 2].map(() => randomEvs(rng)) };
  // No two of a species in a team (forms count as one).
  const base = (sp: string) => species(sp).baseSpecies;
  const have = new Set(team.map(m => base(m.species)));
  const mons: Mon[] = [];
  while (mons.length < 3) { const m = luckDraw(rng, level, true); if (!have.has(base(m.species))) { have.add(base(m.species)); mons.push(m); } }
  return { ...r, mons, moves: undefined };
}
/** Move on to the next Pokemon; null when everyone had their turn. */
export function nextReward(r: LuckReward, team: Mon[]): LuckReward | null {
  // Each Pokemon picks its own kind of reward.
  return r.i + 1 >= team.length ? null : { i: r.i + 1 };
}
/** NPCs get the same upgrades: one random reward per Pokemon for every round already played. */
export function npcRewards(rng: Rng, team: Mon[], rounds: number, level: FacilityLevel) {
  for (let r = 0; r < rounds; r++) {
    team.forEach((m, i) => {
      const kind = rng.pick(['move', 'ability', 'mon', 'item'] as const);
      if (kind === 'item') { m.item = rng.pick(luckItemOffer(rng, m)) ?? m.item; return; }
      if (kind === 'mon') { team[i] = luckSet(rng, level); return; }
      if (kind === 'ability') { m.ability = rng.pick(luckAbilityOffer(rng, m)) ?? m.ability; return; }
      const id = rng.pick(luckMoveOffer(rng, m));
      if (id) m.moves[rng.int(0, m.moves.length - 1)] = { id, pp: maxPP(id) };
    });
  }
}

// ---- 행운 코인: one per tournament, spent on one of two rerolls; unused, it is gone when the tournament ends.
export const LUCK_COINS = 1;
/** The opening rentals again, except the ones already chosen (they stay where they are). */
export function rerollRentals(offer: Mon[], keep: number[], seed: number, level: FacilityLevel): Mon[] {
  const kept = keep.map(i => offer[i]!);
  const fresh = luckTeam(new Rng(seed), offer.length - kept.length, level, true, kept);
  return offer.map((m, i) => (keep.includes(i) ? m : fresh.shift()!));
}
/** All three augment options again (same tier, none of the ones on offer or owned). */
export function rerollAllAugs(seed: number, offer: string[], owned: string[]): string[] {
  const tier = Number(offer[0]?.split(':')[1] ?? 1) as Tier;
  return augOffer(new Rng(seed), [...owned, ...offer], tier);
}

// ---- 운명의 동전: between rounds (after a won round that is not the final), 20%. Heads: a random augment of a
// random tier; tails: one of the augments you have is lost (none, nothing happens). Fixed when it appears.
export const FLIP_RATE = 0.2;
export interface Flip { heads: boolean; aug?: string; lost?: string; thrown?: boolean } // thrown: applied and saved (a reload shows the result)
export function rollFlip(seed: number, owned: string[]): Flip | undefined {
  const rng = new Rng(seed * 13 + 4421);
  if (!rng.chance(FLIP_RATE)) return undefined;
  if (rng.chance(0.5)) return { heads: true, aug: augOffer(rng, owned, rng.pick([1, 2, 3] as Tier[]))[0] };
  return { heads: false, lost: owned.length ? rng.pick(owned) : undefined };
}
/** Apply a thrown coin to a set of augments (and keep this round's offer free of what you now have). */
export function applyFlip(f: Flip, augs: string[], offer?: string[]): { augs: string[]; offer?: string[] } {
  const next = f.heads ? (f.aug ? [...augs, f.aug] : augs) : augs.filter(k => k !== f.lost);
  if (!offer || !f.aug) return { augs: next, offer };
  const have = f.aug.split(':')[0];
  const slot = offer.findIndex(k => k.split(':')[0] === have);
  return { augs: next, offer: slot < 0 ? offer : augReroll(new Rng(augs.length * 977 + 3), offer, slot, next) };
}
