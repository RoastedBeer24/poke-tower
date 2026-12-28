// 포켓몬 배틀 토토: eight AI trainers play a 3-on-3 singles knockout (quarter-finals, semi-finals, final) at level 50.
// Entrants come from 배틀팩토리's pool. Bet on the champion before it starts and on each match before its round. The odds
// come from a model fitted on 2,973 simulated battles between such teams (logistic regression on how the nine one-on-ones
// look and the pool's quality scores: calibrated within a few points in every band), less the house's share. Battles are the real simulator with both
// sides played by the AI, seeded: the same tournament seed always gives the same battles, so a match watched in the
// battle view (`playMatch(..., true)`, its events recorded) ends exactly like the one decided without a picture.
import type { Mon } from '../types';
import { Rng } from '../rng';
import { Dex } from '../dex';
import { calcStats } from '../mon';
import { factoryTeam } from '../facility/factoryPool';
import { rentalInfo } from '../facility/factoryView';
import { CLASSES, NAMES } from '../facility/facility';
import { estimateDamage } from '../battle/calc';
import { BattleController, type FeedEvent, type TrainerInfo } from '../battle/controller';

export const TOTO_EDGE = 0.9; // the player's expected return per TP bet
export const TOTO_SKILL = 3;
export const ROUND_KO = ['8강', '4강', '결승'] as const;
const NO_GIMMICKS = { mega: false, z: false, dmax: false, tera: false };

export interface TotoTrainer { name: string; title: string; sprite: string; team: Mon[] }
export interface Toto {
  seed: number;
  trainers: TotoTrainer[];
  /** Winner (trainer index) of every match: round 0 has 4, round 1 has 2, round 2 has 1. */
  results: number[][];
}

/** Match `m` of round `r`: its two trainers (from the results of the round before). */
export function pairOf(t: Pick<Toto, 'results'>, r: number, m: number): [number, number] {
  if (r === 0) return [m * 2, m * 2 + 1];
  return [t.results[r - 1]![m * 2]!, t.results[r - 1]![m * 2 + 1]!];
}
export const matchesIn = (r: number) => 4 >> r;

// ---- The odds model ----
/** The best expected share of b's HP one of a's moves takes (accuracy counted). */
function bestHit(a: Mon, b: Mon): number {
  let best = 0;
  for (const mv of a.moves) {
    const e = estimateDamage(mv.id, { mon: a, hpPct: 1 }, { mon: b, hpPct: 1, ability: b.ability, item: b.item });
    if (!e) continue;
    const acc = Dex.moves.get(mv.id).accuracy;
    best = Math.max(best, ((e.min + e.max) / 2) * (acc === true ? 1 : acc / 100));
  }
  return best;
}
/** a against b alone: 1 a wins (fewer hits to KO), 0 b wins; the same hits: the faster one mostly. */
function duel(a: Mon, b: Mon): number {
  const da = bestHit(a, b), db = bestHit(b, a);
  const ta = da > 0 ? Math.ceil(1 / da) : 99, tb = db > 0 ? Math.ceil(1 / db) : 99;
  if (ta !== tb) return ta < tb ? 1 : 0;
  const sa = calcStats(a).spe, sb = calcStats(b).spe;
  return sa > sb ? 0.75 : sa < sb ? 0.25 : 0.5;
}
/** The team's quality by the pool's own measure (factoryPool.ts `qualityOf`). */
const qualityOfTeam = (team: Mon[]) => team.reduce((s, m) => s + (rentalInfo(m)?.q ?? 430), 0);
/** Chance team a beats team b (the fitted model; tests/toto.test.ts checks it against simulated battles). */
export function winChance(a: Mon[], b: Mon[]): number {
  let pw = 0;
  for (const x of a) for (const y of b) pw += duel(x, y);
  const z = 2.467 * (pw / (a.length * b.length) - 0.5) + 0.484 * ((qualityOfTeam(a) - qualityOfTeam(b)) / 100);
  return 1 / (1 + Math.exp(-z));
}
/** Odds (what comes back per TP) for a chance p. */
export const oddsFor = (p: number) => Math.max(1.05, Math.floor((TOTO_EDGE / Math.min(0.95, Math.max(0.02, p))) * 10) / 10);
/** Each trainer's chance to win the whole bracket. */
export function champChances(trainers: TotoTrainer[]): number[] {
  const n = trainers.length;
  const p = (i: number, j: number) => winChance(trainers[i]!.team, trainers[j]!.team);
  const pp: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0.5 : 0)));
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const x = p(i, j); pp[i]![j] = x; pp[j]![i] = 1 - x; }
  let reach = trainers.map(() => 1);
  for (let size = 2; size <= n; size *= 2) {
    const next = reach.map(() => 0);
    for (let i = 0; i < n; i++) {
      const block = Math.floor(i / size) * size, half = size / 2;
      const mineLow = i - block < half;
      const lo = block + (mineLow ? half : 0);
      let s = 0;
      for (let j = lo; j < lo + half; j++) s += reach[j]! * pp[i]![j]!;
      next[i] = reach[i]! * s;
    }
    reach = next;
  }
  return reach;
}

// ---- The battles ----
export const trainerInfo = (t: TotoTrainer): TrainerInfo => ({ name: t.name, title: t.title, sprite: t.sprite, avatar: '' });
const matchSeed = (seed: number, r: number, m: number) => ((seed * 7919 + r * 104729 + m * 1299709) >>> 0) % 2 ** 30;
/** One match, played by the AI on both sides; with `watch`, the battle as the first trainer's side sees it. */
export function playMatch(t: Pick<Toto, 'seed' | 'trainers'>, r: number, m: number, a: number, b: number, watch = false): { winner: number; events: FeedEvent[]; turns: number } {
  const A = t.trainers[a]!, B = t.trainers[b]!;
  const ctl = new BattleController({
    p1: structuredClone(A.team), p2: structuredClone(B.team), kind: 'trainer', gimmicks: NO_GIMMICKS, enemyGimmicks: false,
    ai: { p1: TOTO_SKILL, p2: TOTO_SKILL }, seed: matchSeed(t.seed, r, m), trainers: { p1: trainerInfo(A), p2: trainerInfo(B) },
    ...(watch ? { watch: 'p1' as const } : {}),
  });
  const events: FeedEvent[] = [];
  if (watch) ctl.on((side, evs) => { if (side === 'p1') events.push(...evs); });
  ctl.start();
  // A battle the simulator could not finish (never seen): the stronger-looking team goes through.
  const w = ctl.outcome?.winner;
  const winner = w === 'p1' ? a : w === 'p2' ? b : winChance(A.team, B.team) >= 0.5 ? a : b;
  return { winner, events, turns: ctl.s.battle.turn };
}

/** Who enters: 배틀팩토리's pool (sound builds only, no gimmick items), from its first set to its fourth, so a bracket has
 *  favourites and outsiders. */
export const entrantTeam = (rng: Rng, used: string[] = []): Mon[] => factoryTeam(rng, 3, rng.weighted([[0, 3], [1, 3], [2, 3], [3, 2]] as const), 50, used);
/** A fresh tournament: eight trainers of mixed strength, all matches decided. */
export function makeToto(seed = Math.floor(Math.random() * 2 ** 30)): Toto {
  const rng = new Rng(seed);
  const names = rng.shuffle([...NAMES]);
  const trainers: TotoTrainer[] = [];
  const used: string[] = [];
  for (let i = 0; i < 8; i++) {
    const [title, sprite] = rng.pick(CLASSES);
    const team = entrantTeam(rng, used);
    used.push(...team.map(m => m.species));
    trainers.push({ name: names[i]!, title, sprite, team });
  }
  const t: Toto = { seed, trainers, results: [] };
  for (let r = 0; r < 3; r++) {
    t.results.push([]);
    for (let m = 0; m < matchesIn(r); m++) {
      const [a, b] = pairOf(t, r, m);
      t.results[r]!.push(playMatch(t, r, m, a, b).winner);
    }
  }
  return t;
}

// ---- Bets ----
export interface TotoBets {
  champ?: { pick: number; amt: number; odds: number };
  /** Per round, per match: the trainer picked, the stake and the odds when the bet was made. */
  rounds: { pick: number; amt: number; odds: number }[][];
}
/** What the bets placed so far return once the tournament is over (the results are already decided). */
export function betsReturn(t: Toto, bets: TotoBets, upToRound = 2): number {
  let out = 0;
  bets.rounds.forEach((rb, r) => { if (r <= upToRound) rb.forEach((b, m) => { if (b && t.results[r]![m] === b.pick) out += Math.floor(b.amt * b.odds); }); });
  if (bets.champ && upToRound >= 2 && t.results[2]![0] === bets.champ.pick) out += Math.floor(bets.champ.amt * bets.champ.odds);
  return out;
}
