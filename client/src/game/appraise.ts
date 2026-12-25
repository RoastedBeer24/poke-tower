// 원석 감정 (ore appraisal): 원석 (`geode`, an ore kind in forge.ore) come now and then from veins (more in the deep rooms and
// a rift) and dug walls; at either smithy one is cracked open at a time in a short minigame (ui/components/Appraise.tsx):
// the stone shows three crack lines, one of them the true seam (it glints); the player picks a crack and strikes with the
// forge hammer's hold-and-release power (약 1 · 중 2 · 강 3), which should match the crack's depth (its thickness). Two
// strikes; the hit quality (0-1) and the miner's 감정사 / 원석 감별 ranks raise the odds of the better tiers (`weights`).
// Outcomes: plain stone (a little TP), iron / copper / coal, silver / gold, gems and the deep ores, an evolution stone (held
// item, meta.itemBag), rarely a fossil or treasure (the dig bag: the guide buys it). 「빠르게 감정」 = hit quality 0.
// No re-roll: starting takes the stone and saves a seed (forge.crack); the result is a pure function of (seed, quality,
// skills) and a reload before it is in settles it at quality 0 (settleCrack).
import type { Meta } from './types';
import { Rng } from './rng';
import { addTp } from './tp';
import { noteStat } from './stats';
import { forgeOf, ORES, type Ore } from './forge';
import { gainXp, ranksOf } from './skills';
import { STONES, itemName } from './items';
import { digOf, find } from './dig';

export interface CrackSave { seed: number; at: number }
export type Tier = 'dud' | 'common' | 'metal' | 'gem' | 'stone' | 'relic';
export const TIERS: Tier[] = ['dud', 'common', 'metal', 'gem', 'stone', 'relic'];
export const TIER_NAME: Record<Tier, string> = { dud: '평범한 돌', common: '흔한 광석', metal: '귀한 금속', gem: '보석 · 깊은 광석', stone: '진화의 돌', relic: '화석 · 보물' };
/** Tier weights at hit quality 0 and 1 (linear between). */
const W0: Record<Tier, number> = { dud: 40, common: 36, metal: 14, gem: 7, stone: 2.5, relic: 0.5 };
const W1: Record<Tier, number> = { dud: 8, common: 30, metal: 28, gem: 18, stone: 11, relic: 5 };
/** 감정사 / 원석 감별 (game/skills.ts tree 'miner') add to the hit quality the odds are read at. */
export const appraiseLuck = (meta: Meta) => { const r = ranksOf(meta, 'miner'); return 0.06 * (r.appraise ?? 0) + 0.08 * (r.gem ?? 0); };
export function weights(t: number): [Tier, number][] {
  const k = Math.max(0, Math.min(1, t));
  return TIERS.map(x => [x, W0[x] + (W1[x] - W0[x]) * k]);
}
export const tierOdds = (t: number): Record<Tier, number> => {
  const w = weights(t), sum = w.reduce((a, [, n]) => a + n, 0);
  return Object.fromEntries(w.map(([x, n]) => [x, n / sum])) as Record<Tier, number>;
};

export const EVO_STONES = STONES.filter(s => s !== 'ovalstone');
export const RELICS = ['helix_fossil', 'dome_fossil', 'claw_fossil', 'root_fossil', 'skull_fossil', 'armor_fossil', 'old_amber', 'rare_bone'];
export interface Outcome { tier: Tier; ore?: [Ore, number][]; item?: string; treasure?: string; tp?: number }

/** The result of a stone: a pure function of its seed and the hit quality (skills included in `t`). */
export function rollGeode(seed: number, t: number): Outcome {
  const rng = new Rng((seed ^ 0x5bd1e995) >>> 0);
  const tier = rng.weighted(weights(t));
  switch (tier) {
    case 'dud': return { tier, tp: 20 + rng.int(0, 20) };
    case 'common': { const o = rng.pick(['iron', 'copper', 'coal'] as Ore[]); return { tier, ore: [[o, o === 'coal' ? rng.int(4, 8) : rng.int(3, 6)]] }; }
    case 'metal': return rng.chance(0.35) ? { tier, ore: [['gold', rng.int(1, 2)]] } : { tier, ore: [['silver', rng.int(1, 3)]] };
    case 'gem': { const u = rng.next(); return { tier, ore: [u < 0.5 ? ['gem', rng.int(1, 2)] : u < 0.8 ? ['magma', rng.int(1, 2)] : ['moon', 1]] }; }
    case 'stone': return { tier, item: rng.pick(EVO_STONES) };
    default: return { tier: 'relic', treasure: rng.pick(RELICS) };
  }
}
export function outcomeText(o: Outcome): string {
  if (o.tp !== undefined) return `평범한 돌이었다… 돌 부스러기를 ${o.tp} TP에 팔았다.`;
  if (o.ore) return o.ore.map(([k, n]) => `${ORES[k].name} ${n}개`).join(', ');
  if (o.item) return `${itemName(o.item)} (가방의 지닌 물건으로)`;
  if (o.treasure) return `${find(o.treasure).name} (발굴장 안내원에게 팔 수 있다)`;
  return '';
}

// --- the crack lines: three per strike, laid out by the seed (the UI draws them over the stone) ---
export interface Crack { x: number; y: number; a: number; len: number; depth: 1 | 2 | 3; seam: boolean }
export const STRIKES = 2;
/** The cracks shown for strike `round` (0-based) of this stone: positions in the stone (0-1), angle, length, depth (the
 *  power it wants), one true seam. */
export function cracksFor(seed: number, round: number): Crack[] {
  const rng = new Rng((seed + 0x9e3779b9 * (round + 1)) >>> 0);
  const seam = rng.int(0, 2), spots: [number, number][] = [[0.3, 0.32], [0.68, 0.38], [0.48, 0.7]];
  rng.shuffle(spots);
  return spots.map(([x, y], i) => ({
    x: x + (rng.next() - 0.5) * 0.1, y: y + (rng.next() - 0.5) * 0.1, a: rng.next() * Math.PI, len: 0.16 + rng.next() * 0.1,
    depth: (1 + rng.int(0, 2)) as 1 | 2 | 3, seam: i === seam,
  }));
}
/** One strike's quality (0-1): on the seam 1 / another crack 0.55 / bare stone 0.15, times how well the power matches the
 *  crack's depth (exact 1, one off 0.45, two off 0.1; bare stone 0.5 whatever the power). */
export function strikeScore(c: Crack | null | undefined, power: 1 | 2 | 3): number {
  if (!c) return 0.15 * 0.5;
  return (c.seam ? 1 : 0.55) * ([1, 0.45, 0.1][Math.abs(power - c.depth)] ?? 0.1);
}

// --- drops: veins and walls (called by Vein.tsx / Dig.tsx when one ends) ---
/** A rift vein holds gems (game/mine.ts RIFT_ORES); no ordinary vein does. */
export const isRiftVein = (kinds: Ore[]) => kinds.includes('gem');
/** 원석 from a finished vein: worn out 18% (deep 30%, rift 55% and 25% a second one), crumbled half that; 원석 감별 +4%p a rank. */
export function veinGeodes(end: 'out' | 'cracked', rare: boolean, rift: boolean, gemRank = 0, rnd: () => number = Math.random): number {
  const k = end === 'out' ? 1 : 0.5, p = ((rift ? 0.55 : rare ? 0.3 : 0.18) + 0.04 * gemRank) * k;
  let n = rnd() < p ? 1 : 0;
  if (rift && rnd() < 0.25 * k) n++;
  return n;
}
/** 원석 from a dug wall: 12% + 4%p per treasure dug out, x1.6 deep in the mine, half if it caved in. */
export function wallGeodes(found: number, rare: boolean, caved: boolean, rnd: () => number = Math.random): number {
  const p = (0.12 + 0.04 * found) * (rare ? 1.6 : 1) * (caved ? 0.5 : 1);
  return rnd() < p ? 1 : 0;
}
export function addGeodes(meta: Meta, n: number) {
  if (n <= 0) return;
  const f = forgeOf(meta);
  f.ore.geode = (f.ore.geode ?? 0) + n;
}

// --- the appraisal itself ---
export const geodes = (meta: Meta) => meta.works?.forge?.ore.geode ?? 0;
/** Start cracking a stone: it is taken and its seed saved. Returns the seed (null = no stone, or one already open). */
export function startCrack(meta: Meta, now = Date.now(), seed = Math.floor(Math.random() * 2 ** 31)): number | null {
  const f = forgeOf(meta);
  if (f.crack) return f.crack.seed;   // one left open (the window was closed mid-way on another tab): go on with it
  if ((f.ore.geode ?? 0) < 1) return null;
  f.ore.geode = (f.ore.geode ?? 0) - 1;
  f.crack = { seed, at: now };
  return seed;
}
/** Apply a stone's result (hit quality h 0-1). */
function apply(meta: Meta, seed: number, h: number): Outcome {
  const o = rollGeode(seed, h + appraiseLuck(meta)), f = forgeOf(meta);
  if (o.tp) addTp(meta, o.tp, 'forge');
  for (const [k, n] of o.ore ?? []) f.ore[k] = (f.ore[k] ?? 0) + n;
  if (o.item) { const bag = (meta.itemBag ??= {}); bag[o.item] = (bag[o.item] ?? 0) + 1; }
  if (o.treasure) { const d = digOf(meta); (d.treasure ??= {})[o.treasure] = (d.treasure[o.treasure] ?? 0) + 1; }
  noteStat(meta, 'appraise');
  if (o.tier === 'stone' || o.tier === 'relic') noteStat(meta, 'appraiseRare');
  return o;
}
/** 채광 experience for a stone: 1, +1 for a good crack (0.7+), +1 for a stone or a relic. */
export const crackXp = (h: number, o: Outcome) => 1 + (h >= 0.7 ? 1 : 0) + (o.tier === 'stone' || o.tier === 'relic' ? 1 : 0);
/** The stone opened: its result (and the miner's level-up, 0 if none). */
export function finishCrack(meta: Meta, h: number): { o: Outcome; lv: number } | null {
  const f = forgeOf(meta), c = f.crack;
  if (!c) return null;
  delete f.crack;
  const q = Math.max(0, Math.min(1, h)), o = apply(meta, c.seed, q);
  return { o, lv: gainXp(meta, 'miner', crackXp(q, o)) };
}
/** A stone a reload left open: opened at quality 0. */
export function settleCrack(meta: Meta): Outcome | null {
  return meta.works?.forge?.crack ? finishCrack(meta, 0)?.o ?? null : null;
}
/** 「빠르게 감정」: n stones at quality 0, one after another (each its own seed). */
export function quickCrack(meta: Meta, n: number, rnd: () => number = Math.random): { list: Outcome[]; lv: number } {
  const list: Outcome[] = [];
  let lv = 0;
  for (let i = 0; i < n && geodes(meta) > 0 && !meta.works?.forge?.crack; i++) {
    startCrack(meta, Date.now(), Math.floor(rnd() * 2 ** 31));
    const r = finishCrack(meta, 0)!;
    list.push(r.o);
    lv = r.lv || lv;
  }
  return { list, lv };
}
