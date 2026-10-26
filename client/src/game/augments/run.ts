// Augment Climb: what a run remembers about augments, the picks, enemy trainer augments and the
// player-only effects that hook into the run (money, shop, exp, map...).
// Augments belong to a player ("owner"): in solo that is SOLO, in co-op the player's id. Run-wide
// effects (money, shop, map) use the best tier any player has; they do not stack between players.
import type { Mon, Run, RunOptions } from '../types';
import type { Rng } from '../rng';
import { CONCEPTS, CONCEPT, augment, toSet, type Tier, type AugSet } from './defs';
import { HELD, TM_POOL } from '../items';
import { maxHp } from '../mon';

export const SOLO = 'solo';
export const ownerKey = (m?: { owner?: string }) => m?.owner ?? SOLO;

export interface RunAugments {
  owned: Record<string, string[]>; // owner -> augment keys
  offers: Record<string, string[]>; // owner -> the 3 keys on offer right now
  rerolled?: Record<string, boolean[]>; // owner -> free reroll used per option of the current offer
  rerolls: Record<string, number>; // owner -> extra rerolls left (p20)
  tier: Tier; // tier of the latest pick; enemy trainers use the same tier
  shortcuts?: number; // p21 uses left this stage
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
  return CONCEPTS.filter(c => (c.scope === 'shared' || c.scope === 'player') && !have.has(c.id) && (!c.needs || opts.gimmicks[c.needs])).map(c => `${c.id}:${tier}`);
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

/** Can option `slot` be rerolled? Each option has one free reroll; p20 adds extra ones for the run. */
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

/** Take one of the offered augments. Some take effect right away. */
export function chooseAugment(rng: Rng, run: Run, owner: string, key: string): boolean {
  const aug = run.aug!;
  if (!aug.offers[owner]?.includes(key)) return false;
  aug.owned[owner] = [...(aug.owned[owner] ?? []), key];
  aug.offers[owner] = [];
  const a = augment(key)!;
  if (a.concept.id === 'p20') aug.rerolls[owner] = (aug.rerolls[owner] ?? 0) + a.value;
  if (a.concept.id === 'p21') aug.shortcuts = Math.max(aug.shortcuts ?? 0, a.value);
  stageGifts(rng, run, [key]);
  return true;
}
export function skipPick(run: Run, owner: string) {
  if (run.aug) run.aug.offers[owner] = [];
}

// ---------------- stage effects ----------------
const add = (run: Run, k: string, n: number) => void (run.bag[k] = (run.bag[k] ?? 0) + n);

/** Gifts at the start of each stage (p12, p13, p22). */
export function stageGifts(rng: Rng, run: Run, keys = all(run)): string[] {
  const got: string[] = [];
  for (const k of keys) {
    const a = augment(k);
    if (!a) continue;
    if (a.concept.id === 'p12') { const ball = ['', 'pokeball', 'greatball', 'ultraball'][a.tier]; add(run, ball, a.value); got.push(ball); }
    if (a.concept.id === 'p13') { add(run, 'rarecandy', a.value); got.push('rarecandy'); }
    if (a.concept.id === 'p22') for (let i = 0; i < a.value; i++) { const tm = 'tm:' + rng.pick(TM_POOL); add(run, tm, 1); got.push(tm); }
  }
  return got;
}

/** Called by nextStage: interest, gifts, shortcut uses. */
export function onStageUp(rng: Rng, run: Run) {
  if (!augMode(run)) return;
  const v = pVal(run, 'p25');
  if (v) run.money += Math.min(Math.floor(run.money * v), Math.round(v * 100000));
  stageGifts(rng, run);
  run.aug!.shortcuts = pVal(run, 'p21') || undefined;
}

// ---------------- economy and growth ----------------
export function moneyMult(run: Run, elite: boolean): number {
  if (!augMode(run)) return 1;
  let m = 1 + pVal(run, 'p01');
  if (pTier(run, 'p05') === 3) m *= 0.7;
  if (pTier(run, 'p07') === 3) m *= 0.75;
  const t16 = pTier(run, 'p16');
  if (elite && (t16 === 1 || t16 === 3)) m *= 1.5;
  return m;
}
export function shopMult(run: Run): number {
  if (!augMode(run)) return 1;
  return (1 - pVal(run, 'p02')) * (pTier(run, 'p01') === 3 ? 1.2 : 1);
}
/** Reroll price for the n-th reroll in one shop. */
export function shopRerollPrice(run: Run, n: number, base: (n: number) => number): number {
  const t = augMode(run) ? pTier(run, 'p03') : 0;
  if (t === 1) return Math.round(base(n) / 2);
  if (t >= 2) return n < CONCEPT.p03.v[t - 1] ? 0 : base(n - CONCEPT.p03.v[t - 1]);
  return base(n);
}
export function rewardBonus(run: Run, rng: Rng, elite: boolean): number {
  if (!augMode(run)) return 0;
  const t7 = pTier(run, 'p07');
  let n = t7 === 1 ? (rng.chance(0.3) ? 1 : 0) : t7 ? CONCEPT.p07.v[t7 - 1] : 0;
  const t16 = pTier(run, 'p16');
  if (elite && t16 >= 2) n += CONCEPT.p16.v[t16 - 1];
  return n;
}
/** Exp multiplier for one Pokemon (p05, p06). */
export function expMult(run: Run, m: Mon, party: Mon[]): number {
  if (!augMode(run)) return 1;
  const o = ownerKey(m);
  let x = 1 + pVal(run, 'p05', o);
  const v6 = pVal(run, 'p06', o);
  if (v6) x *= party.find(p => ownerKey(p) === o && p.hp > 0) === m ? 1 + v6 : 0.75;
  return x;
}
export const evoBonus = (run: Run, m: Mon) => (augMode(run) ? pVal(run, 'p14', ownerKey(m)) : 0);
export const healBonus = (run: Run) => (augMode(run) ? pVal(run, 'p10') : 0);
export const boxBonus = (run: Run) => (augMode(run) ? pVal(run, 'p15') : 0);
export const catchMult = (run: Run, owner?: string) => (augMode(run) ? 1 + pVal(run, 'p04', owner) : 1);
export const rareMult = (run: Run) => (augMode(run) ? pVal(run, 'p08') || 1 : 1);
export const shinyMult = (run: Run) => (augMode(run) ? pVal(run, 'p09') || 1 : 1);
export const eventLuck = (run: Run) => (augMode(run) ? pVal(run, 'p17') : 0);
export const tradeBonus = (run: Run) => (augMode(run) ? pVal(run, 'p18') : 0);
export const bossLevelCut = (run: Run) => (augMode(run) ? pVal(run, 'p23') : 0);
export const mapWeights = (run: Run) => {
  const v = augMode(run) ? pVal(run, 'p24') : 0;
  return v ? { event: v, shop: v } : undefined;
};

/** p19: a bonus held item after beating a trainer. */
export function bonusItem(run: Run, rng: Rng): string | null {
  const v = augMode(run) ? pVal(run, 'p19') : 0;
  if (!v || !rng.chance(v)) return null;
  const k = rng.pick(HELD);
  add(run, k, 1);
  return k;
}
/** p11: gifts when healing at a Pokemon Center. */
export function centerGifts(run: Run): string[] {
  const t = augMode(run) ? pTier(run, 'p11') : 0;
  if (!t) return [];
  const list = [[], ['potion', 'potion'], ['superpotion', 'superpotion', 'revive'], ['hyperpotion', 'hyperpotion', 'maxrevive']][t];
  for (const k of list) add(run, k, 1);
  return list;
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
export function rollEnemyAugments(rng: Rng, opts: RunOptions, tier: Tier, count: number): string[] {
  const pool = CONCEPTS.filter(c => (c.scope === 'enemy' || c.scope === 'shared') && !ENEMY_SKIP.has(c.id) && (!c.needs || opts.gimmicks[c.needs]));
  return rng.shuffle([...pool]).slice(0, count).map(c => `${c.id}:${tier}`);
}

/** Lower a trainer Pokemon's level (p23), keeping it at full health. */
export function lowerLevel(m: Mon, by: number) {
  if (!by) return;
  m.level = Math.max(2, m.level - by);
  m.hp = maxHp(m);
}

/** Battle config: one augment set per team member. */
export function partySets(run: Run, party: Mon[]): (AugSet | undefined)[] | undefined {
  if (!augMode(run)) return undefined;
  return party.map(m => toSet(run.aug!.owned[ownerKey(m)] ?? []));
}
export const enemySets = (keys: string[] | undefined, team: Mon[]) => (keys?.length ? team.map(() => toSet(keys)) : undefined);

/** p21: nodes on the next floor that are not connected but can be reached with a shortcut. */
export function shortcutTargets(run: Run): string[] {
  if (!augMode(run) || !(run.aug!.shortcuts! > 0) || run.pos === null) return [];
  const cur = run.map.nodes[run.pos];
  const row = run.map.rows[cur.row + 1] ?? [];
  return row.filter(id => !cur.next.includes(id));
}
