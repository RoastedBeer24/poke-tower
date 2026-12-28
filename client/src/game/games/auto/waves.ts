// 오토배틀: the rounds of a game and who comes in each. The foes are the shared battle's (front foes.ts: how each walks, flies,
// shoots or blows up is theirs); a game draws its own few kinds, its elites and its three 우두머리 at the start, so the player can
// plan for them. A round's wave is a pure function of the game's seed and the round.
import { Rng } from '../../rng';
import { FOE_LIST, FOES, type Wave as FrontWave } from '../front';

export const ROUNDS = 12, HIDDEN_ROUND = 13;
export type RoundKind = 'pack' | 'elite' | 'boss';
/** Each round: its kind and the seconds after which whoever is still on the road counts as through. */
export const ROUND: { kind: RoundKind; limit: number }[] = [
  { kind: 'pack', limit: 0 }, { kind: 'pack', limit: 60 }, { kind: 'pack', limit: 60 }, { kind: 'pack', limit: 70 }, { kind: 'elite', limit: 80 }, { kind: 'pack', limit: 80 }, { kind: 'boss', limit: 110 },
  { kind: 'pack', limit: 90 }, { kind: 'elite', limit: 95 }, { kind: 'pack', limit: 100 }, { kind: 'pack', limit: 100 }, { kind: 'elite', limit: 110 }, { kind: 'boss', limit: 130 }, { kind: 'boss', limit: 130 },
];
/** 빠른 판: six rounds, each as strong as a later one of the ordinary game (`as`), with its own number of foes and a 우두머리 (the ordinary game's last) at the end. */
export const QUICK_ROUNDS = 6;
export const QUICK: { kind: RoundKind; limit: number; as: number; pts: number }[] = [
  { kind: 'pack', limit: 0, as: 1, pts: 0 }, { kind: 'pack', limit: 55, as: 2, pts: 7 }, { kind: 'pack', limit: 60, as: 4, pts: 11 }, { kind: 'elite', limit: 70, as: 6, pts: 15 }, { kind: 'pack', limit: 75, as: 8, pts: 20 }, { kind: 'elite', limit: 85, as: 10, pts: 22 }, { kind: 'boss', limit: 110, as: 11, pts: 11 },
];
const QUICK_BOSS = { hp: 0.43, atk: 0.33 };
export const roundsIn = (quick?: boolean) => (quick ? QUICK_ROUNDS : ROUNDS);
export const roundKind = (r: number, quick?: boolean) => (quick ? QUICK : ROUND)[r]?.kind ?? 'pack';
/** The ordinary game's round a round is like (its own, but in a 빠른 판). */
export const asRound = (r: number, quick?: boolean) => (quick ? QUICK[r]?.as ?? r : r);
/** HP lost for each foe that gets through, by its tier (ordinary, elite, 우두머리); outside 우두머리 rounds a round costs LEAK_CAP at most. */
export const LEAK_CAP = 10, LEAK = [0, 1, 3, 12];
export interface FoeSet { packs: string[]; elites: string[]; bosses: [string, string, string] }
const plain = (sp: string) => { const f = FOES[sp]!; return !f.fly && !f.range && !Object.keys(f.k).length; };
/** A game's foes: six ordinary kinds (the first two plain walkers, one that flies and one that shoots among the rest), three elites, and the 우두머리 of rounds 6, 12 and the hidden one. */
export function drawFoes(rng: Rng): FoeSet {
  const t1 = rng.shuffle(FOE_LIST.filter(f => f.tier === 1).map(f => f.sp)), t2 = rng.shuffle(FOE_LIST.filter(f => f.tier === 2).map(f => f.sp)), t3 = FOE_LIST.filter(f => f.tier === 3);
  const first = t1.filter(plain).slice(0, 2), fly = t1.find(sp => FOES[sp]!.fly)!, far = t1.find(sp => FOES[sp]!.range > 0 && !FOES[sp]!.fly)!;
  const rest = t1.filter(sp => !first.includes(sp) && sp !== fly && sp !== far).slice(0, 2), packs = [...first, ...rng.shuffle([fly, far, ...rest])];
  const small = rng.shuffle(t3.filter(f => !f.k.big).map(f => f.sp)), big = rng.shuffle(t3.filter(f => f.k.big).map(f => f.sp));
  return { packs, elites: t2.slice(0, 3), bosses: [small[0] ?? big[2]!, big[0]!, big[1] ?? small[1]!] };
}
/** How strong a round's foes are, as factors on their own numbers. */
export const foeHp = (r: number, level: number) => HP0 * HP_UP ** (r - 1) * (1 + 0.1 * (level - 1));
export const foeAtk = (r: number, level: number) => ATK0 * ATK_UP ** (r - 1) * (1 + 0.05 * (level - 1));
const HP0 = 0.55, HP_UP = 1.245, ATK0 = 0.6, ATK_UP = 1.17;
/** How many ordinary foes' worth come in a round (an elite counts ELITE_PTS), and how a 우두머리's own HP and attack are set against the round's. */
const POINTS = [0, 5, 7, 10, 10, 15, 10, 19, 18, 24, 26, 24, 11, 20], ELITE_PTS = 3, BOSS_HP: Record<number, number> = { 6: 1, 12: 0.36, 13: 0.6 }, BOSS_ATK: Record<number, number> = { 6: 0.7, 12: 0.3, 13: 0.36 };
export interface RoundWave { round: number; kind: RoundKind; limit: number; boss?: string; waves: FrontWave[]; hp: number; atk: number; total: number }
/** A field with a long road gets more time: who is still walking at the limit counts as through, and a road of 30 cells takes that much longer than one of 15. */
export const WALK_BASE = 16, WALK_SECS = 1.2, WALK_MORE = 0.014; // ...and more of them come: a long road is that much longer under fire
export const limitOf = (round: number, walk = WALK_BASE, quick?: boolean) => (quick ? QUICK : ROUND)[round]!.limit + Math.round(Math.max(0, walk - WALK_BASE) * WALK_SECS);
/** 협동 (coop.ts): how many more foes come, and how much tougher they are, against two players' teams; `alone` = once one of the two has left. */
export const CREW = { two: { pts: 1.3, hp: 1.3 }, alone: { pts: 1.15, hp: 1.1 } };
/** The wave of a round. `routes` = how many ways in the field has, `walk` = cells of its longest road. */
export function waveOf(seed: number, round: number, foes: FoeSet, routes: number, level = 1, rules: string[] = [], walk = WALK_BASE, quick?: boolean, crew = { pts: 1, hp: 1 }): RoundWave {
  const rng = new Rng((seed ^ Math.imul(round, 0x9e3779b1)) >>> 0), kind = roundKind(round, quick), limit = limitOf(round, walk, quick), waves: FrontWave[] = [], span = (quick ? QUICK : ROUND)[round]!.limit * 0.4, as = asRound(round, quick);
  let pts = Math.round((quick ? QUICK[round]!.pts : POINTS[round]!) * (rules.includes('horde') ? 1.2 : 1) * (1 + Math.max(0, walk - WALK_BASE) * WALK_MORE) * crew.pts);
  const boss = kind === 'boss' ? foes.bosses[quick || round === ROUNDS ? 1 : round === 6 ? 0 : 2] : undefined, route = () => rng.int(0, routes - 1);
  if (kind === 'elite') { const n = as >= 11 ? 3 : as >= 8 ? 2 : 1; for (let i = 0; i < n; i++) { waves.push({ t: Math.round(span * (0.3 + 0.28 * i)), sp: foes.elites[(i + round) % foes.elites.length]!, n: 1, gap: 1, route: route(), x: { leak: LEAK[2] } }); pts -= ELITE_PTS; } }
  const open = foes.packs.slice(0, Math.min(foes.packs.length, 2 + Math.floor(as / 2))), groups = Math.max(1, Math.min(open.length, round <= 2 ? 1 + (round - 1) : 2 + Math.floor(as / 4)));
  const kinds = rng.shuffle([...open]).slice(0, groups); if (rules.includes('storm') && round >= 3) { const f = foes.packs.find(sp => FOES[sp]!.fly); if (f && !kinds.includes(f)) kinds.push(f); }
  const share = Math.max(1, Math.round(Math.max(0, pts) / kinds.length));
  kinds.forEach((sp, i) => { const n = Math.max(1, i === kinds.length - 1 ? Math.max(1, pts - share * (kinds.length - 1)) : share); if (pts <= 0 && i > 0) return; waves.push({ t: Math.round((1.5 + (span * i) / kinds.length) * 10) / 10, sp, n, gap: Math.max(0.7, Math.min(2.4, (span / kinds.length / n) * 1.4)), route: route() }); });
  if (boss) waves.push({ t: 6, sp: boss, n: 1, gap: 1, route: route(), x: { leak: LEAK[3], hp: quick ? QUICK_BOSS.hp : BOSS_HP[round] ?? 1, atk: quick ? QUICK_BOSS.atk : BOSS_ATK[round] ?? 1 } });
  waves.sort((a, b) => a.t - b.t);
  return { round, kind, limit, boss, waves, hp: foeHp(as, level) * crew.hp, atk: foeAtk(as, level), total: waves.reduce((a, w) => a + w.n, 0) };
}
