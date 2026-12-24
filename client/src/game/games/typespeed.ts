// 상성 스피드 퀴즈 (the Game Corner's 퍼즐 게임기; rules from pokequiz.app's type speed quiz, owner's call): 20 defending
// Pokemon, each with four attacking types to choose from; pick the one that hits hardest within 2.5 s (after a 0.5 s
// appearance). Score = the product of the chosen multipliers (no input / x0 count as x0.25); the ball grade comes from the
// accuracy (chosen / best, averaged). Daily = the same 20 rounds for everyone on a local day; 자유 = random.
import { species, TYPES } from '../dex';
import { Rng } from '../rng';
import { PEDIA_POOL, TYPE_ABILITIES, origAbilities, seedOf, typeMult, type BallGrade } from './pokepedia';
import { HOWTO, type HowToSection } from './howto';

export const TS_ROUNDS = 20;
/** ms: the appearance (timer stopped, answers count), the time limit, the result display, the countdown steps. */
export const TS_APPEAR = 500, TS_LIMIT = 2500, TS_REVEAL = 500, TS_COUNT = 500;
/** The 16 abilities that change one attacking type's matchup (no others are shown or used). */
export const TS_ABILITIES = Object.keys(TYPE_ABILITIES);

/** Rounded to two decimals, as judged and shown (0.125 → 0.13). */
export const round2 = (x: number) => Math.round(x * 100 + 1e-9) / 100;
/** An attacking type's multiplier on a Pokemon with the shown ability. */
export function speedMult(atk: string, mon: string, ability?: string): number {
  const m = typeMult(atk, species(mon).types);
  const f = ability ? TYPE_ABILITIES[ability] : undefined;
  return round2(f ? f(atk, m) : m);
}
/** Traps: types at x2 or more without the shown ability (or on one of the two types alone) that end below x2. */
export function trapsOf(mon: string, ability?: string): string[] {
  const types = species(mon).types;
  return TYPES.filter(t => {
    const now = speedMult(t, mon, ability);
    if (now >= 2) return false;
    if (typeMult(t, types) >= 2) return true;
    return types.length > 1 && types.some(x => typeMult(t, [x]) >= 2);
  });
}

export interface TsRound {
  mon: string;
  /** The one ability applied this round (shown as a badge), if the Pokemon has any of the 16. */
  ability?: string;
  options: string[];
  /** Each option's multiplier. */
  mults: number[];
  /** The best multiplier of all 18 types (always among the options). */
  best: number;
}

/** One round for this Pokemon, or null if its best type is already used up this run (keeps answers spread). */
export function makeRound(r: Rng, mon: string, used: Record<string, number>, maxUse: number): TsRound | null {
  const abil = origAbilities(mon).filter(a => TS_ABILITIES.includes(a));
  const ability = abil.length ? r.pick(abil) : undefined;
  const m: Record<string, number> = Object.fromEntries(TYPES.map(t => [t, speedMult(t, mon, ability)]));
  const best = Math.max(...TYPES.map(t => m[t]!));
  const bests = TYPES.filter(t => m[t] === best);
  const least = Math.min(...bests.map(t => used[t] ?? 0));
  if (least >= maxUse) return null;
  const right = r.pick(bests.filter(t => (used[t] ?? 0) === least));
  const traps = best >= 2 ? trapsOf(mon, ability) : [];
  const chosen = [right];
  if (traps.length) chosen.push(r.pick(traps));
  // the rest: not best, not another trap, from different multiplier steps where it can
  const rest = TYPES.filter(t => m[t] !== best && !traps.includes(t));
  const steps = new Map<number, string[]>();
  for (const t of rest) steps.set(m[t]!, [...(steps.get(m[t]!) ?? []), t]);
  for (const c of chosen) steps.delete(m[c]!);
  for (const k of r.shuffle([...steps.keys()])) { if (chosen.length >= 4) break; chosen.push(r.pick(steps.get(k)!)); }
  for (const t of r.shuffle(rest.slice())) { if (chosen.length >= 4) break; if (!chosen.includes(t)) chosen.push(t); }
  for (const t of r.shuffle(bests.slice())) { if (chosen.length >= 4) break; if (!chosen.includes(t)) chosen.push(t); } // rare: a tie
  const options = r.shuffle(chosen);
  return { mon, ability, options, mults: options.map(t => m[t]!), best };
}
/** A whole run: 20 different Pokemon (forms count apart), best types spread out. */
export function makeRun(seed: number): TsRound[] {
  const r = new Rng(seed);
  const used: Record<string, number> = {};
  const seen = new Set<string>();
  const out: TsRound[] = [];
  for (let tries = 0; out.length < TS_ROUNDS; tries++) {
    const mon = r.pick(PEDIA_POOL);
    if (seen.has(mon)) continue;
    const round = makeRound(r, mon, used, tries > 400 ? 99 : 2);
    if (!round) continue;
    seen.add(mon);
    const right = round.options.find((_, i) => round.mults[i] === round.best)!;
    used[right] = (used[right] ?? 0) + 1;
    out.push(round);
  }
  return out;
}
export const dailySeed = (day: number) => seedOf(`typespeed:${day}`);

export interface TsState {
  mode: 'daily' | 'free';
  day?: number;
  seed: number;
  rounds: TsRound[];
  /** The option picked in each round so far (null = no input). */
  picks: (number | null)[];
  /** The round whose Pokemon has appeared (left unanswered by a reload = no input). */
  shown: number;
  done?: boolean;
  paid?: number;
  counted?: boolean;
}
export function newRun(mode: 'daily' | 'free', day: number, seed = dailySeed(day)): TsState {
  return { mode, ...(mode === 'daily' ? { day } : {}), seed, rounds: makeRun(seed), picks: [], shown: -1 };
}
/** A state loaded after a reload: a round that had appeared but not been answered counts as no input. */
export function resumeRun(s: TsState): TsState {
  if (s.done || s.shown !== s.picks.length || s.picks.length >= TS_ROUNDS) return s;
  return finishIfLast({ ...s, picks: [...s.picks, null] });
}
const finishIfLast = (s: TsState): TsState => (s.picks.length >= TS_ROUNDS ? { ...s, done: true } : s);
/** Answer the current round (null = time ran out). */
export function answer(s: TsState, pick: number | null): TsState {
  if (s.done || s.picks.length >= TS_ROUNDS) return s;
  return finishIfLast({ ...s, picks: [...s.picks, pick] });
}
/** What a round's pick counts: its multiplier, x0.25 for no input or x0. */
export const pickMult = (round: TsRound, pick: number | null) => (pick === null || !round.mults[pick] ? 0.25 : round.mults[pick]!);
/** chosen / best (0 for no input or x0). */
export const pickRate = (round: TsRound, pick: number | null) => (pick === null ? 0 : (round.mults[pick] ?? 0) / round.best);
export const isRight = (round: TsRound, pick: number | null) => pick !== null && round.mults[pick] === round.best;
export const tsScore = (s: TsState) => s.picks.reduce<number>((p, k, i) => p * pickMult(s.rounds[i]!, k), 1);
/** Accuracy 0-1 over all 20 rounds (rounds not played yet count as 0). */
export const tsAccuracy = (s: TsState) => s.picks.reduce<number>((a, k, i) => a + pickRate(s.rounds[i]!, k), 0) / TS_ROUNDS;
/** 100% 마스터볼, 90%+ 울트라볼, 80%+ 하이퍼볼, 70%+ 슈퍼볼, else 몬스터볼. */
export function tsGrade(acc: number): BallGrade {
  const a = acc + 1e-9; // float sums of ratios land a hair under a bound
  return a >= 1 ? 'masterball' : a >= 0.9 ? 'beastball' : a >= 0.8 ? 'ultraball' : a >= 0.7 ? 'greatball' : 'pokeball';
}
export const TS_PAY: Record<BallGrade, number> = { masterball: 360, beastball: 270, ultraball: 190, greatball: 130, pokeball: 70 };   // 2026-12 economy pass (a run is under a minute)
/** TP for a finished run; 몬스터볼 pays by accuracy (an idle run pays nothing). The daily pays half again as much. */
export function tsPay(s: TsState): number {
  const acc = tsAccuracy(s), g = tsGrade(acc);
  const base = g === 'pokeball' ? TS_PAY.pokeball * acc : TS_PAY[g];
  return Math.round(base * (s.mode === 'daily' ? 1.5 : 1));
}
/** The score as shown: 1 or more = a whole number with commas; less = up to 4 significant digits, never an exponent. */
export function scoreText(x: number): string {
  if (x >= 1) return Math.round(x).toLocaleString('ko-KR');
  if (x <= 0) return '0';
  const e = Math.floor(Math.log10(x));
  return x.toFixed(Math.min(100, 3 - e)).replace(/0+$/, '').replace(/\.$/, '');
}
/** A multiplier as shown (×0.13, ×2.5, ×4). */
export const multText = (m: number) => `×${round2(m)}`;

export const TYPESPEED_HOWTO: HowToSection[] = HOWTO.typespeed;
