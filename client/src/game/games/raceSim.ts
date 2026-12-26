// 포켓몬 레이스: who runs and how a race goes. Everything a runner does comes from its base stats, types, ability, today's
// condition, its running style and the track (raceTrack.ts); the same step loop decides the result, estimates the crowd's
// opinion (many quick runs) and is what the screen shows.
import { ORIGINAL_SPECIES, species } from '../dex';
import { toID } from '@pkmn/sim';
import { Rng } from '../rng';
import { abilityMods, APT, KINDS, noMods, type Card, type Ctx, type Mods } from './raceTrack';

export type Style = 0 | 1 | 2 | 3;
export const STYLE_KO = ['도주', '선행', '선입', '추입'] as const;
export const STYLE_NOTE = ['처음부터 앞에서 달아난다', '앞쪽에서 기회를 본다', '중간에서 힘을 아끼다 올라온다', '맨 뒤에서 막판에 몰아친다'] as const;
export const COND_KO = ['최악', '나쁨', '보통', '좋음', '최고'] as const;
/** cond -2..2; kg = the load it carries in a handicap race. */
export interface Runner { id: string; ability: string; style: Style; cond: number; kg: number }
const z = (n: number) => (n - 85) / 30;
export interface Stats { spe: number; pow: number; sta: number; gut: number }
/** The four race stats: speed = Speed, power = the better attack, stamina = HP with the bulk behind it, guts = both defences. */
export function raceStats(id: string): Stats {
  const b = species(id).baseStats;
  return { spe: b.spe, pow: Math.max(b.atk, b.spa), sta: Math.round(b.hp * 0.6 + (b.def + b.spd) * 0.2), gut: Math.round((b.def + b.spd) / 2) };
}
export const gradeOf = (n: number) => (n >= 120 ? 'S' : n >= 100 ? 'A' : n >= 80 ? 'B' : n >= 60 ? 'C' : n >= 45 ? 'D' : 'E');
/** How the surface suits it: -2..2. */
export const aptOf = (id: string, c: Card) => { const a = APT[c.course.surface]; return Math.max(-2, Math.min(2, species(id).types.reduce((n, t) => n + (a.good.includes(t) ? 1 : a.bad.includes(t) ? -1 : 0), 0))); };
export const ctxOf = (c: Card, r: Pick<Runner, 'id' | 'cond'>): Ctx => ({ surface: c.course.surface, weather: c.weather, heavy: c.going === 2, dist: c.dist, hilly: c.course.hills.some(h => h[2] > 0), hurdle: c.kind === 'hurdle', types: species(r.id).types, cond: r.cond });
/** Where the hurdles stand (metres). */
export const hurdlesOf = (c: Card) => (c.kind === 'hurdle' ? Array.from({ length: Math.round(c.dist / 260) }, (_, i, ) => Math.round(((i + 1) * c.dist) / (Math.round(c.dist / 260) + 1))) : []);

const VB = 16.2; // m/s
/** What the runner brings to this race. `see` = how much of its ability is counted (the crowd underrates abilities a little). */
interface Ready { V: number; acc: number; tank: number; gut: number; noise: number; m: Mods; style: Style; trip: number }
function ready(c: Card, r: Runner, see = 1): Ready {
  const s = raceStats(r.id), m = noMods(), ctx = ctxOf(c, r), got = abilityMods(r.ability, ctx);
  if (got) for (const [k, v] of Object.entries(got) as [keyof Mods, number | boolean][]) {
    if (typeof v === 'boolean') (m as unknown as Record<string, unknown>)[k] = v;
    else if (k === 'noise' || k === 'hill') m[k] = 1 + (v - 1) * see; else (m[k] as number) = v * see;
  }
  const types = ctx.types, fly = types.includes('Flying');
  let v = 1.55 * z(s.spe) + 0.35 * z(s.pow) + 0.32 * r.cond - 0.14 * (r.kg - 54) + m.v; // in %
  let apt = aptOf(r.id, c) * 0.42;
  if (m.anySurface) apt = Math.max(apt, 0.42);
  if (apt < 0 && (m.noGround || fly)) apt = m.noGround ? 0 : apt / 2;
  v += apt;
  if (c.going && !m.noGround && !fly) v += (c.going === 2 ? 0.45 : 0.2) * (z(s.pow) - 0.3 + (types.includes('Water') || types.includes('Ground') ? 0.8 : 0));
  if (!m.noWeather) {
    if (c.weather === 'sand' && !types.some(t => t === 'Rock' || t === 'Ground' || t === 'Steel')) v -= 0.5;
    if (c.weather === 'snow' && !types.includes('Ice')) v -= 0.35;
    if (c.weather === 'rain') v += types.includes('Water') ? 0.35 : types.includes('Fire') ? -0.5 : 0;
    if (c.weather === 'clear') v += types.includes('Fire') ? 0.3 : 0;
  }
  const tight = c.course.turn - 0.35;
  v += tight * 1.6 * z(s.pow) - tight * 1.2 * z(s.spe);
  if (c.course.surface === 'water' && types.includes('Water')) v += 0.4;
  const trip = Math.max(0.01, 0.17 - 0.05 * z(s.spe) - 0.03 * z(s.pow) - 0.1 * m.jump) * (fly ? 0.3 : 1);
  return { V: VB * (1 + v / 100), acc: 1.5 + 0.22 * z(s.pow), tank: 1 + 0.085 * z(s.sta) + m.sta, gut: z(s.gut) + m.guts, noise: (c.weather === 'fog' ? 1.25 : 1) * (1 - 0.06 * z((species(r.id).baseStats.spa + species(r.id).baseStats.spd) / 2)) * m.noise, m, style: r.style, trip };
}
// speed by style in the first sixth / the middle / the final third
const COEF: [number, number, number][] = [[1.02, 1.0, 0.974], [1.006, 0.9985, 0.993], [0.994, 0.997, 1.0065], [0.984, 0.9955, 1.021]];
const need = (d: number) => 0.8 + (0.34 * (d - 1000)) / 2000; // the part of an average tank the distance takes

export interface Run { time: number[]; order: number[]; /** metres, per runner per second */ pos?: number[][]; trips?: { i: number; at: number }[] }
/** One race, second by second. `keep` = also give the positions (the show). */
function go(c: Card, rs: Ready[], r: Rng, keep: boolean): Run {
  const n = rs.length, D = c.dist, x = new Float64Array(n), v = new Float64Array(n), e = new Float64Array(n), day = new Float64Array(n), sec = new Float64Array(n);
  const time: number[] = new Array(n).fill(0), rank = new Int32Array(n), first = new Int32Array(n).fill(-1), best = new Int32Array(n), stop = new Float64Array(n), hop = new Int32Array(n);
  const pos: number[][] | undefined = keep ? [new Array(n).fill(0)] : undefined, trips: { i: number; at: number }[] = [];
  const hur = hurdlesOf(c), burn = need(D) * (c.course.surface === 'mud' ? 1.05 : 1) * (c.going === 2 ? 1.04 : 1);
  const front = rs.reduce((a, q) => a + (q.style === 0 ? 1 : 0), 0), rush = front >= 3 ? 1 + 0.004 * (front - 2) : front === 1 ? 0.996 : 1; // several front runners push each other
  let foeStart = 0, foeSta = 0;
  for (const q of rs) { foeStart += q.m.foeStart; foeSta += q.m.foeSta; }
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
      if (t % 5 === 1) sec[i] = (1.15 * q.noise * g()) / 100;
      let k = f < 1 / 6 ? co[0] * (q.style === 0 ? rush : 1) * (1 + (m.start - (m.calm ? 0 : foeStart - m.foeStart)) / 100) : f < 2 / 3 ? co[1] * (1 + m.mid / 100) : co[2] * (1 + m.last / 100);
      k *= 1 + sec[i]! + (m.accum * f) / 100;
      if (f > 0.25 && first[i]! < 0) { first[i] = rank[i]!; best[i] = rank[i]!; }
      if (m.pass && first[i]! > 0) { if (rank[i]! < best[i]!) best[i] = rank[i]!; k *= 1 + (m.pass * Math.min(5, first[i]! - best[i]!)) / 100; }
      if (m.behind && rank[i]! > n / 2) k *= 1 + m.behind / 100;
      if (m.lead && rank[i] === 1) k *= 1 + m.lead / 100;
      if (m.weak && e[i]! < q.tank * 0.5) k *= 1 + m.weak / 100;
      for (const h of c.course.hills) if (f >= h[0] && f < h[1]) k *= h[2] > 0 ? 1 - 0.035 * h[2] * m.hill * (1 - 0.28 * (q.acc - 1.5) / 0.22) : 1 + 0.012;
      // the final third is run on what is left in the tank
      if (f >= 2 / 3) { const spare = e[i]! - burn * (1 - f); k *= 1 + Math.max(-0.075 + 0.008 * Math.min(4, q.gut), Math.min(0.03, spare * 0.16)); }
      const goal = q.V * day[i]! * k;
      v[i] = v[i]! + Math.max(-1.2, Math.min(q.acc, goal - v[i]!));
      if (m.rest && r.next() < 0.03) stop[i] = m.rest;
      if (hop[i]! < hur.length && x[i]! + v[i]! >= hur[hop[i]!]!) { if (r.next() < q.trip) { stop[i] = 1.1; if (keep) trips.push({ i, at: hur[hop[i]!]! }); } hop[i]!++; }
      let dt = 1;
      if (stop[i]! > 0) { const s = Math.min(0.7, stop[i]!); stop[i] = stop[i]! - s; dt = 1 - s; }
      const nx = x[i]! + v[i]! * dt, sheltered = lead - x[i]! > 1 && lead - x[i]! < 25 ? 0.975 : 1;
      e[i] = e[i]! - (burn * (v[i]! / q.V) ** 3 * q.V * dt * sheltered) / D;
      if (nx >= D) { time[i] = t - 1 + (D - x[i]!) / Math.max(0.1, nx - x[i]!); left--; }
      x[i] = nx;
    }
    if (pos) pos.push(Array.from(x));
  }
  return { time, order: rs.map((_, i) => i).sort((a, b) => time[a]! - time[b]!), ...(pos ? { pos, trips } : {}) };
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
function styleOf(id: string, ability: string, r: Rng): Style {
  if (ability === 'runaway' || ability === 'galewings' || ability === 'flamerush') return 0;
  if (ability === 'stakeout' || ability === 'analytic' || ability === 'slowstart' || ability === 'infiltrator') return 3;
  const s = raceStats(id), t = z(s.spe) - z(s.sta) * 0.8 + (r.next() - 0.5) * 2.2;
  return t > 1 ? 0 : t > 0.1 ? 1 : t > -0.8 ? 2 : 3;
}
/** A quick look at how good a runner is on this card (% of speed): used to keep a field close. */
export function rating(c: Card, x: Runner): number {
  const q = ready(c, x), m = q.m;
  return (q.V / VB - 1) * 100 + Math.max(-4, Math.min(2, (q.tank - need(c.dist)) * 9)) + (m.start + m.last * 2) / 6 + m.accum / 2;
}
export function makeField(c: Card): Runner[] {
  const r = new Rng(c.seed), pool = r.shuffle(poolOf(c).slice());
  const cand = pool.slice(0, Math.round(c.n * 2.4)).map((id): Runner => {
    const ability = r.pick(abilitiesOf(id));
    return { id, ability, style: styleOf(id, ability, r), cond: r.weighted([[-2, 1], [-1, 3], [0, 5], [1, 3], [2, 1]] as const), kg: 54 };
  });
  const rate = new Map(cand.map(x => [x, rating(c, { ...x, cond: 0 })]));
  cand.sort((a, b) => rate.get(b)! - rate.get(a)!);
  // neighbours in the ranking: a class of its own neither far above nor far below
  const span = Math.min(cand.length, c.n + Math.round(c.n * 0.35)), from = r.int(0, cand.length - span);
  const field = r.shuffle(cand.slice(from, from + span)).slice(0, c.n);
  if (c.kind === 'handicap') { const mid = field.reduce((a, x) => a + rate.get(x)!, 0) / field.length; for (const x of field) x.kg = Math.max(48, Math.min(62, Math.round(54 + (rate.get(x)! - mid) * 4.2))); }
  return r.shuffle(field);
}
