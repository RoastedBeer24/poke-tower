// 완전 운빨 대전: fully random rentals, a 32-player tournament (5 rounds), and a random augment pick
// before every round (three options of one random tier). Solo runs live in the facility state;
// rooms with friends use the same pieces (ui/multi/luck.ts).
import type { Mon } from '../types';
import { Rng } from '../rng';
import { CONCEPTS, CONCEPT, augment, toSet, hasTier, type Tier } from '../augments/defs';
import type { AugmentSides } from '../augments/battle';
import { luckTeam, luckDraw, luckMoveOffer, luckAbilityOffer, luckItemOffer, randomEvs, GOLDEN_RATE } from './sets';
import type { FacilityLevel } from './rules';
import { STYLES, type Opponent } from './facility';
import { REGIONS } from '../regions';
import { species } from '../dex';
import { botTeam, botAugment, botAugSwap } from './luckBot';
import { upgradeOptions, rollUpgrade, type Upgrade } from './luckUpgrade';

export const LUCK_ROUNDS = ['32강', '16강', '8강', '4강', '결승'];
export const LUCK_SIZE = 32;

/** Every shared, enemy and luck-only augment (the climb's own player ones are left out). */
const POOL = CONCEPTS.filter(c => c.scope !== 'player').map(c => c.id);
/** The pool for one tier (a few ideas exist in one tier only). */
const poolOf = (tier: Tier) => POOL.filter(id => hasTier(CONCEPT[id], tier));

/** The augment tier of a round: random, but the same for everyone in that tournament round. */
export const roundTier = (seed: number, round: number): Tier => new Rng(seed * 31 + round * 977 + 5).pick([1, 2, 3] as Tier[]);

/** Tournament rules (room settings; a solo run only chooses singles or doubles). */
export interface LuckRules {
  doubles: boolean; // 4 against 4 in doubles (8 rentals to pick from)
  augTier: 0 | Tier; // 0: random each round
  golden: number; // 황금 뽑기 rate
  flip: boolean; // 운명의 동전
  coins: number; // 행운 코인 per tournament
  turnSec: number; // live battles' turn timer
  upgrade: boolean; // 랜덤 강화
  augSwap: boolean; // 증강 교체
}
export const LUCK_RULES: LuckRules = { doubles: false, augTier: 0, golden: GOLDEN_RATE, flip: true, coins: 1, turnSec: 120, upgrade: true, augSwap: true };
export const luckRules = (r?: Partial<LuckRules>): LuckRules => ({ ...LUCK_RULES, ...r });
/** Pokemon a team brings: 3, or 4 in doubles. */
export const luckSize = (r?: Partial<LuckRules>) => (r?.doubles ? 4 : 3);
/** This round's augment tier under the rules. */
export const tierOf = (seed: number, round: number, r?: Partial<LuckRules>): Tier => r?.augTier || roundTier(seed, round);
/** Keep only sane values from a room message. */
export function cleanRules(x: unknown): Partial<LuckRules> {
  const d = (x ?? {}) as Record<string, unknown>, out: Partial<LuckRules> = {};
  if (typeof d.doubles === 'boolean') out.doubles = d.doubles;
  if ([0, 1, 2, 3].includes(d.augTier as number)) out.augTier = d.augTier as LuckRules['augTier'];
  if ([0.02, 0.05, 0.1].includes(d.golden as number)) out.golden = d.golden as number;
  if (typeof d.flip === 'boolean') out.flip = d.flip;
  if ([0, 1, 2, 3].includes(d.coins as number)) out.coins = d.coins as number;
  if ([60, 120, 180].includes(d.turnSec as number)) out.turnSec = d.turnSec as number;
  if (typeof d.upgrade === 'boolean') out.upgrade = d.upgrade;
  if (typeof d.augSwap === 'boolean') out.augSwap = d.augSwap;
  return out;
}

/** Three augments of the round's tier, none already held. */
export function augOffer(rng: Rng, owned: string[], tier: Tier = rng.pick([1, 2, 3] as Tier[])): string[] {
  const have = new Set(owned.map(k => k.split(':')[0]));
  return rng.shuffle(poolOf(tier).filter(id => !have.has(id))).slice(0, 3).map(id => `${id}:${tier}`);
}
/** A save from before augments were removed: drop the gone ones held, and refill gone options on offer. */
export function cleanLuckAugs(s: { seed: number; augs?: string[]; augOffer?: string[]; opponent?: { augs?: string[] } | null; swapAugs?: string[] }) {
  const ok = (k: string) => !!augment(k);
  if (s.augs) s.augs = s.augs.filter(ok);
  if (s.opponent?.augs) s.opponent.augs = s.opponent.augs.filter(ok);
  if (s.swapAugs) s.swapAugs = s.swapAugs.filter(ok);
  const offer = s.augOffer;
  if (offer?.length && !offer.every(ok)) {
    const tier = Number(offer[0]!.split(':')[1]) as Tier;
    const more = augOffer(new Rng(s.seed + 4099), [...(s.augs ?? []), ...offer.filter(ok)], [1, 2, 3].includes(tier) ? tier : 1);
    s.augOffer = offer.map(k => (ok(k) ? k : more.shift())).filter((k): k is string => !!k);
  }
}
/** Replace one option with another of the same tier. */
export function augReroll(rng: Rng, offer: string[], slot: number, owned: string[]): string[] {
  const tier = offer[slot].split(':')[1];
  const have = new Set([...owned, ...offer].map(k => k.split(':')[0]));
  const id = rng.pick(poolOf(Number(tier) as Tier).filter(x => !have.has(x)));
  const out = [...offer];
  if (id) out[slot] = `${id}:${tier}`;
  return out;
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
export function npcOpponent(seed: number, round: number, who: LuckNpc, level: FacilityLevel, key = 0, rules?: Partial<LuckRules>): Opponent & { augs: string[] } {
  const rule = luckRules(rules);
  const rng = new Rng(seed * 7919 + round * 104729 + key * 31 + 17);
  // Played like a player (luckBot.ts): a drafted team that grew every round it won, augments chosen by their worth.
  const team = botTeam(rng, round, level, luckSize(rule), rule.upgrade, rule.doubles);
  let augs: string[] = [];
  let swapped = !rule.augSwap;
  for (let r = 0; r <= round; r++) {
    // 증강 교체 with the team it beat last round (augments like its own: one a round), at most once.
    if (r > 0 && !swapped) {
      const beaten: string[] = [];
      for (let k = 0; k < r; k++) beaten.push(rng.pick(augOffer(rng, beaten, tierOf(seed, k, rule))));
      const next = botAugSwap(augs, beaten, team);
      if (next) { augs = next; swapped = true; }
    }
    augs.push(botAugment(augOffer(rng, augs, tierOf(seed, r, rule)), team, rng));
  }
  return { ...who, title: `${LUCK_ROUNDS[round]} · ${who.title}`, team, skill: round >= 2 ? 4 : 3, style: rng.pick(STYLES), augs };
}

/** After each won round: once per Pokemon, a new move, ability, held item, effort values OR Pokemon (one of three each). */
export type LuckRewardKind = 'move' | 'mon' | 'ability' | 'item' | 'evs' | 'upgrade';
export interface LuckReward { kind?: LuckRewardKind; i: number; moves?: string[]; mons?: Mon[]; abilities?: string[]; items?: string[]; evs?: Mon['evs'][]; upgrade?: Upgrade | null; upgradeOpts?: string[]; tried?: boolean; retries?: number }
export const newReward = (): LuckReward => ({ i: 0 });
/** 랜덤 강화 again after a miss, paid with a 행운 코인: a fresh (seeded) roll for the same Pokemon. */
export const retryUpgrade = (r: LuckReward, cur: Mon, seed: number): LuckReward => {
  const n = (r.retries ?? 0) + 1;
  return { ...r, retries: n, tried: false, upgrade: rollUpgrade(cur, seed + r.i * 7717 + n * 104729) };
};
/** Fill the offer for the Pokemon at reward.i. */
export function rewardOffer(r: LuckReward, team: Mon[], seed: number, level: FacilityLevel, golden: number = GOLDEN_RATE, doubles = false): LuckReward {
  const rng = new Rng(seed + r.i * 7717);
  if (r.kind === 'move') return { ...r, moves: luckMoveOffer(rng, team[r.i], doubles), mons: undefined };
  if (r.kind === 'ability') return { ...r, abilities: luckAbilityOffer(rng, team[r.i], doubles) };
  if (r.kind === 'item') return { ...r, items: luckItemOffer(rng, team[r.i], doubles) };
  if (r.kind === 'evs') return { ...r, evs: [0, 1, 2].map(() => randomEvs(rng)) };
  // 랜덤 강화: rolled now (seeded), shown when the player tries it.
  if (r.kind === 'upgrade') return { ...r, upgradeOpts: upgradeOptions(team[r.i]!).map(u => u.label), upgrade: rollUpgrade(team[r.i]!, seed + r.i * 7717) };
  // No two of a species in a team (forms count as one).
  const base = (sp: string) => species(sp).baseSpecies;
  const have = new Set(team.map(m => base(m.species)));
  const mons: Mon[] = [];
  while (mons.length < 3) { const m = luckDraw(rng, level, golden, doubles); if (!have.has(base(m.species))) { have.add(base(m.species)); mons.push(m); } }
  return { ...r, mons, moves: undefined };
}
/** Move on to the next Pokemon; null when everyone had their turn. */
export function nextReward(r: LuckReward, team: Mon[]): LuckReward | null {
  // Each Pokemon picks its own kind of reward.
  return r.i + 1 >= team.length ? null : { i: r.i + 1 };
}

// ---- 행운 코인: one per tournament, spent on a reroll (rentals, augments) or a retry of a missed 랜덤 강화; gone when the tournament ends.
export const LUCK_COINS = 1;
/** The opening rentals again, except the ones already chosen (they stay where they are). */
export function rerollRentals(offer: Mon[], keep: number[], seed: number, level: FacilityLevel, golden: number = GOLDEN_RATE, doubles = false): Mon[] {
  const kept = keep.map(i => offer[i]!);
  const fresh = luckTeam(new Rng(seed), offer.length - kept.length, level, golden, kept, doubles);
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
/** A coin rolled at the win, matched to the augments held when it is thrown (an 증강 교체 may have changed them since):
 * tails takes one you still have, heads never gives an idea you already hold. */
export function freshFlip(f: Flip, augs: string[]): Flip {
  const rng = new Rng(augs.length * 131 + (f.aug ?? f.lost ?? '').length * 7 + 9);
  if (!f.heads) return f.lost && augs.includes(f.lost) ? f : { ...f, lost: augs.length ? rng.pick(augs) : undefined };
  const have = new Set(augs.map(k => k.split(':')[0]));
  if (!f.aug || !have.has(f.aug.split(':')[0])) return f;
  return { ...f, aug: augOffer(rng, augs, +f.aug.split(':')[1] as Tier)[0] };
}
/** Apply a thrown coin to a set of augments (and keep this round's offer free of what you now have). */
// ---- 증강 교체: once a tournament, after a won round, in place of that round's swap: one of your augments for one of
// the beaten trainer's augments of the same tier.
export { augSwapChoices } from './luckBot';
export function applyAugSwap(augs: string[], mine: string, theirs: string): string[] {
  return augs.map(k => (k === mine ? theirs : k));
}
export function applyFlip(f: Flip, augs: string[], offer?: string[]): { augs: string[]; offer?: string[] } {
  const next = f.heads ? (f.aug ? [...augs, f.aug] : augs) : augs.filter(k => k !== f.lost);
  if (!offer || !f.aug) return { augs: next, offer };
  const have = f.aug.split(':')[0];
  const slot = offer.findIndex(k => k.split(':')[0] === have);
  return { augs: next, offer: slot < 0 ? offer : augReroll(new Rng(augs.length * 977 + 3), offer, slot, next) };
}
