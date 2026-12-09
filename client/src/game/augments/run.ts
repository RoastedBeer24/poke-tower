// Augment Climb: what a run remembers about augments, the picks, enemy trainer augments and the
// lingering curse. Augments belong to a player ("owner"): in solo that is SOLO, in co-op the player's id.
// (The old economy / map / growth augments p01-p47, p50-p52 are gone: the climb's augments are battle ones.)
import type { Mon, Run, RunOptions } from '../types';
import { Rng } from '../rng';
import { CONCEPTS, CONCEPT, augment, toSet, hasTier, type Tier, type AugSet } from './defs';

export const SOLO = 'solo';
export const ownerKey = (m?: { owner?: string }) => m?.owner ?? SOLO;

export interface RunAugments {
  owned: Record<string, string[]>; // owner -> augment keys
  offers: Record<string, string[]>; // owner -> the 3 keys on offer right now
  rerolled?: Record<string, boolean[]>; // owner -> free reroll used per option of the current offer
  rerolls: Record<string, number>; // owner -> extra rerolls left (none are given any more; old saves may have some)
  tier: Tier; // tier of the latest pick; enemy trainers use the same tier
  curse?: number; // e30: battles left under a trainer's lingering curse
}

export const augMode = (run: Run | null | undefined): boolean => !!run?.options.augments && !!run.aug;
const all = (run: Run) => Object.values(run.aug?.owned ?? {}).flat();

/** Tier of a concept: for one owner, or the best any player has. */
export function pTier(run: Run, id: string, owner?: string): number {
  if (!run.aug) return 0;
  const keys = owner === undefined ? all(run) : run.aug.owned[owner] ?? [];
  return toSet(keys)[id] ?? 0;
}
export const pVal = (run: Run, id: string, owner?: string) => {
  const t = pTier(run, id, owner);
  return t ? CONCEPT[id].v[t - 1] : 0;
};

// ---------------- picks ----------------
/** Later stages roll higher tiers. Stage 0 is the opening pick. */
export function rollTier(rng: Rng, stage: number): Tier {
  const s = Math.max(1, stage);
  const prism = Math.min(45, 2 + s * 4.5);
  const gold = Math.min(50, 20 + s * 4);
  return rng.weighted<Tier>([[1, Math.max(10, 100 - prism - gold)], [2, gold], [3, prism]]);
}

/** Augments a player may be offered: shared + player-only, gimmick on, not owned yet. Everything is unlocked. */
export function offerPool(opts: RunOptions, tier: Tier, owned: string[]): string[] {
  const have = new Set(owned.map(k => k.split(':')[0]));
  return CONCEPTS.filter(c => (c.scope === 'shared' || c.scope === 'player') && hasTier(c, tier) && !have.has(c.id) && (!c.needs || opts.gimmicks[c.needs])).map(c => `${c.id}:${tier}`);
}

/** Roll a new offer of 3 for an owner. */
export function makeOffer(rng: Rng, run: Run, owner: string): string[] {
  return rng.shuffle(offerPool(run.options, run.aug!.tier, run.aug!.owned[owner] ?? [])).slice(0, 3);
}

export function initAugments(run: Run, owners: string[]) {
  run.aug = { owned: Object.fromEntries(owners.map(o => [o, []])), offers: {}, rerolled: {}, rerolls: Object.fromEntries(owners.map(o => [o, 0])), tier: 1 };
}

/** Start a pick for every owner (run start and every stage up). */
export function startPicks(rng: Rng, run: Run) {
  const aug = run.aug!;
  aug.tier = rollTier(rng, run.stage);
  for (const o of Object.keys(aug.owned)) {
    aug.offers[o] = makeOffer(rng, run, o);
    (aug.rerolled ??= {})[o] = aug.offers[o].map(() => false);
  }
}

export const pendingPick = (run: Run, owner: string) => (run.aug?.offers[owner]?.length ? run.aug.offers[owner] : null);

/** Can option `slot` be rerolled? Each option has one free reroll. */
export function canReroll(run: Run, owner: string, slot: number): boolean {
  const aug = run.aug;
  if (!aug?.offers[owner]?.[slot]) return false;
  return !aug.rerolled?.[owner]?.[slot] || (aug.rerolls[owner] ?? 0) > 0;
}
export function rerollSlot(rng: Rng, run: Run, owner: string, slot: number): boolean {
  const aug = run.aug!;
  if (!canReroll(run, owner, slot)) return false;
  const shown = new Set(aug.offers[owner]);
  const pool = offerPool(run.options, aug.tier, aug.owned[owner] ?? []).filter(k => !shown.has(k));
  if (!pool.length) return false;
  const used = (aug.rerolled ??= {})[owner] ??= aug.offers[owner].map(() => false);
  if (used[slot]) aug.rerolls[owner]--;
  else used[slot] = true;
  aug.offers[owner] = aug.offers[owner].map((k, i) => (i === slot ? rng.pick(pool) : k));
  return true;
}

/** Take one of the offered augments. */
export function chooseAugment(run: Run, owner: string, key: string): boolean {
  const aug = run.aug!;
  if (!aug.offers[owner]?.includes(key) || !augment(key)) return false;
  aug.owned[owner] = [...(aug.owned[owner] ?? []), key];
  aug.offers[owner] = [];
  return true;
}
/** A save from before augments were removed: drop the gone ones it owns, and put fresh options in place of gone ones on offer. */
export function cleanAugments(run: Run | undefined) {
  const aug = run?.aug;
  if (!run || !aug) return;
  const ok = (k: string) => !!augment(k);
  for (const o of Object.keys(aug.owned)) aug.owned[o] = aug.owned[o].filter(ok);
  for (const [o, offers] of Object.entries(aug.offers)) {
    if (!offers?.length || offers.every(ok)) continue;
    const rng = new Rng(run.rng);
    const pool = rng.shuffle(offerPool(run.options, aug.tier, aug.owned[o] ?? []).filter(k => !offers.includes(k)));
    aug.offers[o] = offers.map(k => (ok(k) ? k : pool.shift())).filter((k): k is string => !!k);
    run.rng = rng.state;
  }
}
export function skipPick(run: Run, owner: string) {
  if (run.aug) run.aug.offers[owner] = [];
}

/** e30 원한의 저주: count down the curse a beaten trainer left, and take a new one. Returns a note. */
export function curseAfterBattle(run: Run, trainerAugs: string[] | undefined, won: boolean): string | undefined {
  if (!augMode(run)) return undefined;
  const aug = run.aug!;
  if (aug.curse) aug.curse = aug.curse - 1 || undefined;
  const k = trainerAugs?.find(x => x.startsWith('e30:'));
  if (!k || !won) return undefined;
  aug.curse = Math.max(aug.curse ?? 0, Number(k.split(':')[1]) === 3 ? 2 : 1);
  return `[증강: 원한의 저주] 트레이너의 원한이 남았다... 다음 ${aug.curse === 2 ? '두' : '한'} 번의 전투 동안 포켓몬이 처음 나올 때 저주를 받는다.`;
}
// ---------------- enemy trainers ----------------
/** Shared augments that would only heal or are pointless for the AI are never given to enemies. */
const ENEMY_SKIP = new Set(['s33', 's39', 's40', 's45']);
export type EnemyKind = 'trainer' | 'elite' | 'npc' | 'gym' | 'e4' | 'champion' | 'final';

export function enemyAugCount(rng: Rng, kind: EnemyKind, stage: number): number {
  switch (kind) {
    case 'trainer': return rng.chance(Math.min(0.8, stage * 0.08)) ? 1 : 0;
    case 'elite': case 'npc': return 1;
    case 'gym': return 1 + Math.floor((stage - 1) / 3);
    case 'e4': return 3;
    case 'champion': return 4;
    case 'final': return 5;
  }
}
/** `gimmicks`: this trainer may use battle gimmicks (only bosses and NPCs do: `climbBattle` enemyGimmicks); else no augment needing one. */
export function rollEnemyAugments(rng: Rng, opts: RunOptions, tier: Tier, count: number, gimmicks = true): string[] {
  const pool = CONCEPTS.filter(c => (c.scope === 'enemy' || c.scope === 'shared') && hasTier(c, tier) && !ENEMY_SKIP.has(c.id) && (!c.needs || (gimmicks && opts.gimmicks[c.needs])));
  return rng.shuffle([...pool]).slice(0, count).map(c => `${c.id}:${tier}`);
}

/** Battle config: one augment set per team member (a lingering e30 curse rides along as `e30c`). */
export function partySets(run: Run, party: Mon[]): (AugSet | undefined)[] | undefined {
  if (!augMode(run)) return undefined;
  const cursed = (run.aug!.curse ?? 0) > 0;
  return party.map(m => {
    const s = toSet(run.aug!.owned[ownerKey(m)] ?? []);
    if (cursed) s.e30c = 1;
    return s;
  });
}
export const enemySets = (keys: string[] | undefined, team: Mon[]) => (keys?.length ? team.map(() => toSet(keys)) : undefined);
