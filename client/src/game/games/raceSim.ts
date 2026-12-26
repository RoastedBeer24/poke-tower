// 포켓몬 레이스: who runs and how a race goes. What decides it (owner's call, 2026-12): base stats, the ability and the
// race-like moves a Pokemon can learn (raceSkills.ts), on the track (raceTrack.ts); no types, no daily condition. The same
// step loop decides the result, estimates the crowd's opinion (many quick runs) and is what the screen shows.
import { eggMoves, levelMoves, ORIGINAL_SPECIES, species, tmMoves } from '../dex';
import { toID } from '@pkmn/sim';
import { Rng } from '../rng';
import { abilityMods, KINDS, noMods, SURFACE_STAT, type Card, type Ctx, type Mods, type StatId } from './raceTrack';
import { RACE_SKILLS, type RaceSkill } from './raceSkills';

export type Style = 0 | 1 | 2 | 3;
export const STYLE_KO = ['도주', '선행', '선입', '추입'] as const;
export const STYLE_NOTE = ['처음부터 앞에서 달아난다', '앞쪽에서 기회를 본다', '중간에서 힘을 아끼다 올라온다', '맨 뒤에서 막판에 몰아친다'] as const;
/** kg = the load it carries in a handicap race; skills = the moves it brings (up to SKILLS). */
export interface Runner { id: string; ability: string; style: Style; kg: number; skills: string[] }
export const SKILLS = 3;
export type Stats = Record<StatId, number>;
/** The five race stats from the base stats: 스피드 = Speed, 스태미나 = HP and Defence, 파워 = Attack, 근성 = both defences, 지능 = the special stats. */
export function raceStats(id: string): Stats {
  const b = species(id).baseStats;
  return { spe: b.spe, sta: Math.round(b.hp * 0.7 + b.def * 0.3), pow: b.atk, gut: Math.round((b.def + b.spd) / 2), wit: Math.round((b.spa + b.spd) / 2) };
}
const MEAN: Stats = { spe: 82, sta: 84, pow: 92, gut: 85, wit: 84 }, SD: Stats = { spe: 29, sta: 21, pow: 28, gut: 22, wit: 22 };
/** A stat in steps from the average, within -2.4..2.4 (one freak stat doesn't decide a race). */
const z = (k: StatId, n: number) => Math.max(-2.4, Math.min(2.4, (n - MEAN[k]) / SD[k]));
export const gradeOf = (n: number) => (n >= 120 ? 'S' : n >= 100 ? 'A' : n >= 80 ? 'B' : n >= 60 ? 'C' : n >= 45 ? 'D' : 'E');
export const ctxOf = (c: Card): Ctx => ({ surface: c.course.surface, weather: c.weather, heavy: c.going === 2, dist: c.dist, hilly: c.course.hills.some(h => h[2] > 0), hurdle: c.kind === 'hurdle' });
/** Where the hurdles stand (metres). */
export const hurdlesOf = (c: Card) => (c.kind === 'hurdle' ? Array.from({ length: Math.round(c.dist / 260) }, (_, i, ) => Math.round(((i + 1) * c.dist) / (Math.round(c.dist / 260) + 1))) : []);
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** How often its moves go off, and how often it runs wild (폭주), for the board and the run. */
export function headOf(c: Card, r: Pick<Runner, 'id' | 'ability'>): { skill: number; wild: number } {
  const w = z('wit', raceStats(r.id).wit), m = abilityMods(r.ability, ctxOf(c)) ?? {};
  return { skill: clamp(0.55 + 0.13 * w + (m.skill ?? 0), 0.2, 0.95), wild: m.calm ? 0 : clamp(0.17 - 0.075 * w + (c.weather === 'fog' ? 0.04 : 0) + (m.wild ?? 0), 0.02, 0.5) };
}

const VB = 16.2; // m/s
/** What the runner brings to this race. `see` = how much of its ability is counted (the crowd underrates abilities a little). */
interface Ready { V: number; acc: number; tank: number; gut: number; noise: number; burn: number; m: Mods; style: Style; trip: number; sk: RaceSkill[]; ids: string[]; skill: number; wild: number; slow: number }
function ready(c: Card, r: Runner, see = 1): Ready {
  const s = raceStats(r.id), m = noMods(), ctx = ctxOf(c), got = abilityMods(r.ability, ctx), head = headOf(c, r);
  if (got) for (const [k, v] of Object.entries(got) as [keyof Mods, number | boolean][]) {
    if (typeof v === 'boolean') (m as unknown as Record<string, unknown>)[k] = v;
    else if (k === 'noise' || k === 'hill') m[k] = 1 + (v - 1) * see; else (m[k] as number) = v * see;
  }
  const q = { spe: z('spe', s.spe), sta: z('sta', s.sta), pow: z('pow', s.pow), gut: z('gut', s.gut), wit: z('wit', s.wit) };
  let v = 1.5 * q.spe + 0.4 * q.pow - 0.14 * (r.kg - 54) + m.v; // in %
  let ground = 0;
  for (const [k, w] of Object.entries(SURFACE_STAT[c.course.surface]) as [StatId, number][]) ground += w * q[k];
  if (m.anySurface) ground = Math.max(ground, 0.35); else if (m.noGround) ground = Math.max(ground, 0.1);
  v += ground;
  if (c.going && !m.noGround) v += (c.going === 2 ? 0.4 : 0.2) * q.pow;
  if (!m.noWeather && (c.weather === 'sand' || c.weather === 'snow')) v += (c.weather === 'sand' ? 0.35 : 0.25) * Math.min(0.5, q.gut);
  const tight = c.course.turn - 0.35;
  v += tight * 1.8 * q.pow - tight * 1.2 * q.spe;
  const trip = Math.max(0.01, 0.17 - 0.045 * q.spe - 0.03 * q.pow - 0.02 * q.wit - 0.1 * m.jump);
  return {
    V: VB * (1 + v / 100), acc: 1.5 + 0.22 * q.pow, tank: 1 + 0.085 * q.sta + m.sta, gut: q.gut + m.guts, noise: (c.weather === 'fog' ? 1.25 : 1) * (1 - 0.07 * q.wit) * m.noise, burn: 1 - 0.01 * q.wit,
    m, style: r.style, trip, sk: r.skills.map(k => RACE_SKILLS[k]!), ids: r.skills, skill: head.skill, wild: head.wild, slow: clamp(1 - q.spe * 0.7, 0, 2),
  };
}
// speed by style in the first sixth / the middle / the final third
const COEF: [number, number, number][] = [[1.021, 1.0015, 0.975], [1.006, 0.9985, 0.993], [0.994, 0.997, 1.0065], [0.984, 0.9955, 1.021]];
const need = (d: number) => 0.8 + (0.34 * (d - 1000)) / 2000; // the part of an average tank the distance takes

export interface Run { time: number[]; order: number[]; /** metres, per runner per second */ pos?: number[][]; trips?: { i: number; at: number }[]; /** moves used and runners gone wild: i at second t */ events?: RaceEvent[] }
/** How long the show takes, in seconds (without the slower finish). */
export const showSecs = (d: number) => 11 + d / 230;
export interface RaceEvent { i: number; t: number; /** the move, or nothing when it runs wild */ id?: string; s: number }
/** One race, second by second. `keep` = also give the positions (the show). */
function go(c: Card, rs: Ready[], r: Rng, keep: boolean): Run {
  const n = rs.length, D = c.dist, x = new Float64Array(n), v = new Float64Array(n), e = new Float64Array(n), day = new Float64Array(n), sec = new Float64Array(n);
  const time: number[] = new Array(n).fill(0), rank = new Int32Array(n), first = new Int32Array(n).fill(-1), best = new Int32Array(n), stop = new Float64Array(n), hop = new Int32Array(n);
  const pos: number[][] | undefined = keep ? [new Array(n).fill(0)] : undefined, trips: { i: number; at: number }[] = [], events: RaceEvent[] = [];
  const hur = hurdlesOf(c), burn = need(D) * (c.course.surface === 'mud' ? 1.05 : 1) * (c.going === 2 ? 1.04 : 1);
  const front = rs.reduce((a, q) => a + (q.style === 0 ? 1 : 0), 0), rush = front >= 3 ? 1 + 0.004 * (front - 2) : front === 1 ? 0.996 : 1; // several front runners push each other
  let foeStart = 0, foeSta = 0;
  for (const q of rs) { foeStart += q.m.foeStart; foeSta += q.m.foeSta; }
  // each runner's moves (which will go off is settled at the start by its wits), the burst it is in, what rivals did to it, its wild spell
  const plan: number[][] = rs.map(q => q.sk.map(() => (r.next() < q.skill ? r.next() : -1))), upV = new Float64Array(n), upT = new Float64Array(n), air = new Float64Array(n), dnV = new Float64Array(n), dnT = new Float64Array(n), wildT = new Float64Array(n);
  const wildAt = rs.map(q => (r.next() < q.wild ? 0.1 + r.next() * 0.42 : 9));
  const goWild = (i: number, t: number, s: number) => { if (rs[i]!.m.calm || wildT[i]! > 0) return; wildT[i] = s; if (keep) events.push({ i, t, s }); };
  const WHEN = (q: Ready, i: number, on: RaceSkill['on'], f: number, w: number): boolean => {
    switch (on) {
      case 'start': return f > 0.02 && f < 0.17;
      case 'mid': return f > 0.2 + 0.36 * w;
      case 'late': return f > 0.68 + 0.14 * w;
      case 'hill': return c.course.hills.some(h => h[2] > 0 && f >= h[0] && f < h[1]);
      case 'tired': return f > 0.4 && e[i]! < q.tank * 0.45;
      case 'back': return f > 0.25 + 0.4 * w && rank[i]! > n * 0.5;
      case 'front': return f > 0.25 + 0.4 * w && rank[i]! <= Math.max(1, n * 0.4);
      case 'hurdle': return hop[i]! < hur.length && f > 0.7 * w && hur[hop[i]!]! - x[i]! < 22;
      default: return false; // calm: used when it is about to run wild
    }
  };
  const use = (i: number, k: number, t: number) => {
    const q = rs[i]!, a = q.sk[k]!; plan[i]![k] = -1;
    if (keep) events.push({ i, t, id: q.ids[k]!, s: a.s ?? 3 });
    if (a.v) { upV[i] = a.v * (a.slow ? q.slow : 1); upT[i] = a.s ?? 5; }
    if (a.air) air[i] = a.s ?? 5;
    if (a.tank) e[i] = e[i]! + a.tank;
    if (a.leap) x[i] = x[i]! + a.leap;
    if (a.stop) stop[i] = a.stop;
    if (a.wild) wildT[i] = 0.01; // runs wild once the burst is over
    if (a.foe) { const w = a.foe.who; for (let j = 0; j < n; j++) if (j !== i && !time[j] && !rs[j]!.m.calm && (w === 'all' || (w === 'lead' ? rank[j] === 1 : w === 'ahead' ? rank[j]! < rank[i]! && rank[j]! >= rank[i]! - 4 : rank[j]! > rank[i]! && rank[j]! <= rank[i]! + 5))) { if (a.foe.wild) goWild(j, t, 14); else { dnV[j] = a.foe.v!; dnT[j] = a.foe.s!; } } }
  };
  const g = () => (r.next() + r.next() + r.next() - 1.5) * 2; // sd 1
  for (let i = 0; i < n; i++) { const q = rs[i]!; e[i] = q.tank - (foeSta - q.m.foeSta); day[i] = 1 + (0.78 * q.noise * g()) / 100; x[i] = 0; v[i] = 6 + r.next() * 2 + Math.max(0, q.m.start) * 0.6; }
  let left = n;
  for (let t = 1; left > 0 && t < 600; t++) {
    let lead = 0;
    for (let i = 0; i < n; i++) if (x[i]! > lead) lead = x[i]!;
    for (let i = 0; i < n; i++) { let k = 1; for (let j = 0; j < n; j++) if (x[j]! > x[i]!) k++; rank[i] = k; }
    for (let i = 0; i < n; i++) {
      if (time[i]) { x[i] = x[i]! + v[i]!; continue; }
      const q = rs[i]!, m = q.m, f = x[i]! / D, co = COEF[q.style]!;
      if (f >= wildAt[i]!) { wildAt[i] = 9; const k = q.sk.findIndex((a, j) => a.on === 'calm' && plan[i]![j]! >= 0); if (k >= 0) use(i, k, t); else goWild(i, t, 16); }
      if (upT[i]! <= 0) for (let k = 0; k < q.sk.length; k++) { const w = plan[i]![k]!; if (w >= 0 && WHEN(q, i, q.sk[k]!.on, f, w)) { use(i, k, t); break; } }
      if (t % 5 === 1) sec[i] = (1.15 * q.noise * g()) / 100;
      let k = f < 1 / 6 ? co[0] * (q.style === 0 ? rush : 1) * (1 + (m.start - (m.calm ? 0 : foeStart - m.foeStart)) / 100) : f < 2 / 3 ? co[1] * (1 + m.mid / 100) : co[2] * (1 + m.last / 100);
      k *= 1 + sec[i]! + (m.accum * f) / 100;
      if (f > 0.25 && first[i]! < 0) { first[i] = rank[i]!; best[i] = rank[i]!; }
      if (m.pass && first[i]! > 0) { if (rank[i]! < best[i]!) best[i] = rank[i]!; k *= 1 + (m.pass * Math.min(5, first[i]! - best[i]!)) / 100; }
      if (upT[i]! > 0) { k *= 1 + upV[i]! / 100; upT[i] = upT[i]! - 1; } else if (wildT[i]! > 0) { if (wildT[i] === 0.01) { wildT[i] = 0; goWild(i, t, 10); } k *= 1.012; }
      if (dnT[i]! > 0) { k *= 1 - dnV[i]! / 100; dnT[i] = dnT[i]! - 1; }
      if (air[i]! > 0) air[i] = air[i]! - 1;
      if (m.behind && rank[i]! > n / 2) k *= 1 + m.behind / 100;
      if (m.lead && rank[i] === 1) k *= 1 + m.lead / 100;
      if (m.weak && e[i]! < q.tank * 0.5) k *= 1 + m.weak / 100;
      for (const h of c.course.hills) if (f >= h[0] && f < h[1]) k *= h[2] > 0 ? 1 - (air[i]! > 0 ? 0 : 0.035 * h[2] * m.hill * Math.max(0.2, 1 - 0.28 * (q.acc - 1.5) / 0.22)) : 1 + 0.012;
      // the final third is run on what is left in the tank
      if (f >= 2 / 3) { const spare = e[i]! - burn * (1 - f); k *= 1 + Math.max(-0.075 + 0.008 * Math.min(4, q.gut), Math.min(0.03, spare * 0.16)); }
      const goal = q.V * day[i]! * k;
      v[i] = v[i]! + Math.max(-1.2, Math.min(q.acc, goal - v[i]!));
      if (m.rest && r.next() < 0.03) stop[i] = m.rest;
      if (hop[i]! < hur.length && x[i]! + v[i]! >= hur[hop[i]!]!) { if (r.next() < (air[i]! > 0 ? 0 : q.trip)) { stop[i] = 1.1; if (keep) trips.push({ i, at: hur[hop[i]!]! }); } hop[i]!++; }
      let dt = 1;
      if (stop[i]! > 0) { const s = Math.min(0.7, stop[i]!); stop[i] = stop[i]! - s; dt = 1 - s; }
      const nx = x[i]! + v[i]! * dt, sheltered = lead - x[i]! > 1 && lead - x[i]! < 25 ? 0.975 : 1;
      let eat = (burn * q.burn * (v[i]! / q.V) ** 3 * q.V * dt * sheltered) / D;
      if (upT[i]! > 0) eat = (burn * q.burn * q.V * dt * sheltered) / D; // a move's own burst is not paid for in breath
      if (wildT[i]! > 0) { wildT[i] = Math.max(0, wildT[i]! - 1); if (!m.wildSave) eat *= 1.45; else k = 1; }
      e[i] = e[i]! - eat;
      if (nx >= D) { time[i] = t - 1 + (D - x[i]!) / Math.max(0.1, nx - x[i]!); left--; }
      x[i] = nx;
    }
    if (pos) pos.push(Array.from(x));
  }
  return { time, order: rs.map((_, i) => i).sort((a, b) => time[a]! - time[b]!), ...(pos ? { pos, trips, events } : {}) };
}
/** The race itself, to show and to settle. */
export const runRace = (c: Card, rs: readonly Runner[], seed: number): Required<Run> => go(c, rs.map(r => ready(c, r)), new Rng(seed), true) as Required<Run>;
/** Chances to finish 1st / 2nd / 3rd over `k` quick runs. */
export function estimate(c: Card, rs: readonly Runner[], k: number, seed: number, see = 1): number[][] {
  const q = rs.map(r => ready(c, r, see)), r = new Rng(seed), out = rs.map(() => [0, 0, 0]);
  for (let t = 0; t < k; t++) { const o = go(c, q, r, false).order; for (let p = 0; p < 3; p++) out[o[p]!]![p]!++; }
  return out.map(a => a.map(x => x / k));
}

// ---- the field ----
const POOLS = new Map<string, string[]>();
const CROWNED = /Restricted Legendary|Mythical/;
function poolOf(c: Card): string[] {
  const key = c.kind + (c.type ?? ''), k = KINDS[c.kind];
  let p = POOLS.get(key);
  // (마휘핑 is the one species without a walking sprite)
  if (!p) POOLS.set(key, p = ORIGINAL_SPECIES.filter(id => {
    const s = species(id);
    if (id === 'alcremie' || !!s.nfe !== !!k.nfe || s.bst < k.bst[0] || s.bst > k.bst[1] || (k.nfe && s.prevo && s.bst > 360)) return false;
    if (s.tags.length && !(k.legend && (c.kind === 'g1' || !s.tags.some(t => CROWNED.test(t))))) return false;
    return !c.type || s.types.includes(c.type as never);
  }));
  return p;
}
const abilitiesOf = (id: string) => [...new Set(Object.values(species(id).abilities).filter(Boolean).map(a => toID(a)))];
const MOVES = new Map<string, [string, number][]>();
/** The race moves a Pokemon can learn, each with how readily it is brought (level-up moves are its own; machine moves less so). */
export function raceMovesOf(id: string): [string, number][] {
  let l = MOVES.get(id);
  if (!l) {
    const own = new Set(levelMoves(id).map(x => x[1])), egg = new Set(eggMoves(id)), tm = new Set(tmMoves(id));
    MOVES.set(id, l = Object.entries(RACE_SKILLS).flatMap(([k, a]): [string, number][] => (own.has(k) ? [[k, 3 * (a.w ?? 1)]] : egg.has(k) ? [[k, 1.3 * (a.w ?? 1)]] : tm.has(k) ? [[k, a.w ?? 1]] : [])));
  }
  return l;
}
const ORDER = ['start', 'calm', 'mid', 'back', 'front', 'hill', 'hurdle', 'tired', 'late'];
/** Up to SKILLS moves for this race, of use here, no two for the same moment. */
function skillsOf(c: Card, id: string, r: Rng): string[] {
  const ctx = ctxOf(c), out: string[] = [];
  let left = raceMovesOf(id).filter(([k]) => RACE_SKILLS[k]!.ok?.(ctx) ?? true);
  while (out.length < SKILLS && left.length) { const k = r.weighted(left); out.push(k); left = left.filter(([m]) => RACE_SKILLS[m]!.on !== RACE_SKILLS[k]!.on); }
  return out.sort((a, b) => ORDER.indexOf(RACE_SKILLS[a]!.on) - ORDER.indexOf(RACE_SKILLS[b]!.on)); // as they come in the race
}
/** Its running style follows from its ability, stats and moves (no luck in it). */
function styleOf(id: string, ability: string, skills: readonly string[]): Style {
  if (ability === 'runaway' || ability === 'galewings' || ability === 'flamerush') return 0;
  if (ability === 'stakeout' || ability === 'analytic' || ability === 'slowstart' || ability === 'infiltrator') return 3;
  const s = raceStats(id), has = (w: string) => skills.filter(k => RACE_SKILLS[k]!.on === w).length;
  const t = z('spe', s.spe) * 0.8 - z('sta', s.sta) * 0.5 + z('pow', s.pow) * 0.2 - z('gut', s.gut) * 0.25 + 0.7 * (has('start') + has('front')) - 0.7 * (has('late') + has('back'));
  return t > 0.75 ? 0 : t > -0.3 ? 1 : t > -1.3 ? 2 : 3;
}
/** A quick look at how good a runner is on this card (% of speed): used to keep a field close. */
export function rating(c: Card, x: Runner): number {
  const q = ready(c, x), m = q.m;
  return (q.V / VB - 1) * 100 + Math.max(-4, Math.min(2, (q.tank - need(c.dist)) * 9)) + (m.start + m.last * 2) / 6 + m.accum / 2 + q.sk.length * q.skill * 0.35 - q.wild * 1.2;
}
export function makeField(c: Card): Runner[] {
  const r = new Rng(c.seed), pool = r.shuffle(poolOf(c).slice());
  const cand = pool.slice(0, Math.round(c.n * 2.4)).map((id): Runner => {
    const ability = r.pick(abilitiesOf(id)), skills = skillsOf(c, id, r);
    return { id, ability, skills, style: styleOf(id, ability, skills), kg: 54 };
  });
  const rate = new Map(cand.map(x => [x, rating(c, x)]));
  cand.sort((a, b) => rate.get(b)! - rate.get(a)!);
  // neighbours in the ranking: a class of its own neither far above nor far below
  const span = Math.min(cand.length, c.n + Math.round(c.n * 0.35)), from = r.int(0, cand.length - span);
  const field = r.shuffle(cand.slice(from, from + span)).slice(0, c.n);
  if (c.kind === 'handicap') { const mid = field.reduce((a, x) => a + rate.get(x)!, 0) / field.length; for (const x of field) x.kg = Math.max(48, Math.min(62, Math.round(54 + (rate.get(x)! - mid) * 4.2))); }
  return r.shuffle(field);
}
