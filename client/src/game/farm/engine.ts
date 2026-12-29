// 새 농장의 엔진: runs the farm from `f.t` up to a moment, one worker's job after another (what the screen shows IS this: each worker's task says where it goes, when it gets there and when it is done).
// Pure: the clock comes in as `to`, chance out of `f.r`; the same farm run in one go or in many small steps ends the same, on any device. Away time is run the same way (AWAY_MAX).
import { nightly } from './raid';
import { CROPS, PRICE, RECIPES, SEASON_EXTRA, SEASON_SPEED, FERTS, AGEABLE, dayOf, inSeason, seasonOfDay, stormOfDay, weatherOfDay, type CropId, type FarmWeather, type GoodId } from '../home';
import type { Ranks } from '../skills';
import { breedDone } from './breed';
import { BUILDS, LINE_CELLS, NODES, PLAN, ZONE_CELLS, barnMax, capOf, cellAt, craftLines, doorOf, levelOfXp, linesOf, lvOf, openZones, pileAt } from './build';
import { countAll, countGood, countKey, dearCrop, lotGood, lotGrade, lotKey, moveLots, put, runClock, spoil, takeAny } from './goods';
import { DEFAULT_RULE, TRIPS, factorOf, pressBack, ruleOf, sail, surplusOf } from './ship';
import type { BuildId, Cell, CraftLine, CrewCfg, FarmCfg, FarmSave, Grade, Job, Line, LogKind, Rule, SeedId, ShipRule, Task, Variety, Worker, ZoneId } from './types';
import { DAY, HOUR, MIN } from './time';
import { SPEED, type Skills } from './work';

export const AWAY_MAX = 7 * DAY;
export { MIN };
/** What the engine must know of a worker (from the box, `crewInfo` in farm.ts). */
export interface Who { u: string; s: Skills; night: boolean; awake: boolean; ab: string; good?: GoodId | null }
export interface Env { sk: Ranks; who: Map<string, Who>; /** the barn's Pokemon: what each gives */ gives: Map<string, GoodId>; /** TP there are: the farm's own buying never goes beyond */ purse?: number; /** farm level, and whether a 허수아비 stands there (raid.ts) */ level: number; scare?: boolean }
/** What came of a run: TP to pay in, TP spent by the farm itself, news. */
export interface Ran { tp: number; spent: number; picked: number; wilt: number }

// ---------- small things ----------
export const rnd = (f: FarmSave) => { f.r = (Math.imul(f.r, 1664525) + 1013904223) >>> 0; return f.r / 2 ** 32; };
const off = (t: number) => new Date(t).getTimezoneOffset() * MIN;
export const hourOf = (t: number) => Math.floor((t - off(t)) / HOUR);
export const clockOf = (t: number) => ((hourOf(t) % 24) + 24) % 24;
const hourEnd = (h: number, t: number) => (h + 1) * HOUR + off(t);
export function log(f: FarmSave, t: number, k: LogKind, a?: string, b?: string, n?: number) { f.log.push({ t, k, ...(a !== undefined ? { a } : {}), ...(b !== undefined ? { b } : {}), ...(n !== undefined ? { n } : {}) }); if (f.log.length > 120) f.log.splice(0, f.log.length - 120); }
const isVar = (s: SeedId): s is `v:${string}` => s.startsWith('v:');
export const varOf = (f: FarmSave, s: SeedId | undefined): Variety | undefined => (s && isVar(s) ? f.vars.find(v => v.id === s.slice(2)) : undefined);
export const cropOf = (f: FarmSave, s: SeedId): CropId | undefined => (isVar(s) ? varOf(f, s)?.c : (s as CropId));
const fx = (v: Variety | undefined, k: keyof Variety['fx']) => (v?.fx[k] ?? 0) / 100;
export const today = (f: FarmSave, d = dayOf(f.t)) => { let s = f.days[f.days.length - 1]; if (!s || s.d !== d) { s = { d, tp: 0, spent: 0, got: {}, min: {}, wilt: 0 }; f.days.push(s); if (f.days.length > 30) f.days.shift(); } return s; };
export function gainXp(f: FarmSave, n: number, t: number) { const a = levelOfXp(f.xp); f.xp += n; const b = levelOfXp(f.xp); if (b > a) log(f, t, 'level', undefined, undefined, b); }
export function first(f: FarmSave, id: string, n: number, t: number) { if (f.firsts.includes(id)) return; f.firsts.push(id); gainXp(f, n, t); }
export const newLine = (): Line => ({ c: [], m: 'fixed', goal: { k: 'none' }, at: 'next', no: 'buy', off: 'swap', f: 'none', pri: 1, pick: 'ripe', to: 'farm' });
export const lineAt = (c: FarmCfg, z: ZoneId, l: number): Line => c.lines[z]?.[l] ?? newLine();

// ---------- events of the day (63: 가뭄, 폭풍 뒤, 풍년; the same for everybody, shown by the forecast) ----------
export type FarmEvent = 'dry' | 'storm' | 'rich' | null;
export const dhash = (d: number, k: number) => { let x = Math.imul(d ^ (k * 7919), 0x9e3779b1); x ^= x >>> 15; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; return (x >>> 0) / 2 ** 32; };
export const eventOf = (d: number): FarmEvent => (stormOfDay(d - 1) ? 'storm' : weatherOfDay(d) ? null : dhash(d, 1) < 0.1 && seasonOfDay(d) === 'summer' ? 'dry' : dhash(d, 2) < 0.08 ? 'rich' : null);

// ---------- what holds now: the settings with the rules laid over them ----------
export interface Live { line: (z: ZoneId, l: number) => Line; ship: (g: GoodId) => ShipRule; off: Set<Job>; boost: Set<Job>; craft: CraftLine[]; on: string[] }
export function holds(f: FarmSave, r: Rule, t: number): boolean {
  const w = r.if, d = dayOf(t);
  switch (w.k) {
    case 'stock': { const n = countGood(f.farm, w.g); return w.op === '<' ? n < w.n : n > w.n; }
    case 'price': { const p = Math.round(100 * priceNow(f, w.g, d)); return w.op === '<' ? p < w.n : p > w.n; }
    case 'weather': { const x: FarmWeather = weatherOfDay(d); return w.w === 'clear' ? !x : x === w.w; }
    case 'full': return countAll(f[w.s]) * 100 >= capOf(f, w.s) * w.n;
    case 'energy': return f.crew.some(c => c.e < w.n);
    case 'season': return seasonOfDay(d) === w.s;
    case 'hour': { const h = clockOf(t); return w.a <= w.b ? h >= w.a && h < w.b : h >= w.a || h < w.b; }
  }
}
const priceNow = (f: FarmSave, g: GoodId, d: number) => factorOf(f, g, d);
/** Which rules hold now; asked every hour (and when the settings change), so a run in small steps ends as one in a single go. */
export function judge(f: FarmSave, t: number) { f.on = f.cfg.rules.filter(r => r.on && holds(f, r, t)).map(r => r.id); }
export function liveOf(f: FarmSave): Live {
  const c = f.cfg, lines = new Map<string, Line>(), offJ = new Set<Job>(), boost = new Set<Job>(), jobs = new Set<Job>(), ships = new Map<GoodId, ShipRule>(), crafts = c.craft.map(x => ({ ...x })), cset = new Set<number>(), on: string[] = [];
  let cheap: number | null = null;
  for (const r of c.rules) {
    if (!r.on || !f.on.includes(r.id)) continue; const x = r.do; on.push(r.id);
    if (x.k === 'line' || x.k === 'rest') for (const l of x.l) { const k = `${x.z}:${l}`; if (!lines.has(k)) lines.set(k, x.k === 'rest' ? { ...lineAt(c, x.z, l), c: [] } : { ...lineAt(c, x.z, l), c: [x.c], m: 'fixed', goal: { k: 'none' } }); }
    else if (x.k === 'job') { if (!jobs.has(x.j)) { jobs.add(x.j); if (!x.on) offJ.add(x.j); } }
    else if (x.k === 'boost') boost.add(x.j);
    else if (x.k === 'craft') { if (!cset.has(x.n) && crafts[x.n]) { cset.add(x.n); crafts[x.n]!.on = x.on; } }
    else if (x.g === 'cheap') cheap ??= x.keep;
    else if (!ships.has(x.g)) ships.set(x.g, { ...DEFAULT_RULE(), ...(c.ship[x.g] ?? c.shipAll), m: 'over', keep: x.keep });
  }
  return { line: (z, l) => lines.get(`${z}:${l}`) ?? lineAt(c, z, l), off: offJ, boost, craft: crafts, on,
    ship: g => ships.get(g) ?? (cheap !== null && PRICE[g] < 120 && ruleOf(f, g).m !== 'never' ? { ...ruleOf(f, g), m: 'over', keep: Math.min(cheap, ruleOf(f, g).keep) } : ruleOf(f, g)) };
}

// ---------- crops ----------
export const under = (z: ZoneId) => z === 'green' || z === 'mush';
/** The farm works round the clock, so crops take this much longer than in the old hand-kept farm (HOURS of the crop table x GROW). */
export const GROW = 1.6;
export function stageMs(f: FarmSave, z: ZoneId, c: Cell, t: number, sk: Ranks): number {
  const d = CROPS[c.c!], v = f.vars.find(x => x.id === c.v), whole = (c.r && d.regrow ? d.regrow * 3 : d.hours) * HOUR * GROW / 3, day = dayOf(t);
  let k = 1 + fx(v, 'speed');
  if (z === 'mush') k *= 1.2; else if (z === 'green' || inSeason(c.c!, seasonOfDay(day))) k *= SEASON_SPEED + fx(v, 'season');
  if (under(z)) k *= 1 + 0.08 * (sk.glass ?? 0);
  return whole / k;
}
/** Let a cell come up to `t`: stages end, rain waters what stands in the open. */
export function grow(f: FarmSave, z: ZoneId, c: Cell, t: number, sk: Ranks) {
  for (let guard = 0; guard < 8; guard++) {
    if (c.s === 2 && c.u! <= t) {
      const at = c.u!; if (c.r || c.st === 2) { c.s = 4; c.st = 2; c.u = at; return; }
      c.st = ((c.st ?? 0) + 1) as 1 | 2;
      const v = f.vars.find(x => x.id === c.v), stay = 0.08 * (sk.roots ?? 0) + fx(v, 'dry') + (z === 'mush' ? 0.15 : 0);
      if (rnd(f) < stay) c.u = at + stageMs(f, z, c, at, sk); else { c.s = 3; c.u = at; }
    } else if (c.s === 3 && !under(z)) {
      // the first rainy moment since it dried
      let d = dayOf(c.u!), at = c.u!; const last = dayOf(t); while (d <= last && weatherOfDay(d) !== 'rain') { d++; at = d * DAY + off(t); }
      if (d > last || at > t) return;
      c.s = 2; c.u = at + stageMs(f, z, c, at, sk);
    } else return;
  }
}
export const cellsOf = (f: FarmSave, z: ZoneId): Cell[] => (f.cells[z] ??= Array.from({ length: ZONE_CELLS }, (): Cell => ({ s: 0 })));
/** Has the line got what it was told to get of this crop? */
export function reached(f: FarmSave, z: ZoneId, l: number, L: Line, c: CropId): boolean {
  if (L.goal.k === 'none') return false;
  if (L.goal.k === 'total') return (f.done[`${z}:${l}`] ?? 0) >= L.goal.n;
  let n = countGood(f.farm, c); const p = f.piles[z]; if (p) for (const k in p[0]) if (lotGood(k) === c) n += p[0][k]!; return n >= L.goal.n;
}
export const seedsLeft = (f: FarmSave, s: SeedId) => f.seeds[s] ?? 0;
/** What a line should sow now (undefined = nothing). */
export function wants(f: FarmSave, z: ZoneId, l: number, L: Line, t: number): SeedId | undefined {
  const ok = (s: SeedId) => { const c = cropOf(f, s); return !!c && (z !== 'mush' || MUSHY.has(c)); };
  let list = L.c.filter(ok); if (!list.length) return undefined;
  const sea = seasonOfDay(dayOf(t)), good = (s: SeedId) => under(z) || inSeason(cropOf(f, s)!, sea);
  if (L.m === 'season') { const g = list.filter(good); if (g.length) list = g; }
  else if (L.m === 'fixed' && L.at !== 'next' && L.off === 'keep') list = list.slice(0, 1);
  const start = L.m === 'turn' ? (f.turn[`${z}:${l}`] ?? 0) % list.length : 0;
  const order = [...list.slice(start), ...list.slice(0, start)], open = order.filter(s => L.at === 'keep' || !reached(f, z, l, L, cropOf(f, s)!));
  if (!open.length) return undefined;
  const pool = L.at === 'rest' ? (reached(f, z, l, L, cropOf(f, order[0]!)!) ? [] : [order[0]!]) : open;
  const pick = (L.off !== 'keep' && L.m === 'fixed' ? pool.find(good) : undefined) ?? pool[0];
  if (!pick) return undefined;
  if (seedsLeft(f, pick) > 0) return pick;
  if (L.no === 'alt' && L.alt && ok(L.alt) && seedsLeft(f, L.alt) > 0) return L.alt;
  if (L.no === 'buy' && !isVar(pick)) return pick;   // sow() buys it if the budget lets it
  return L.no === 'alt' || L.m === 'turn' ? pool.find(s => seedsLeft(f, s) > 0) : undefined;
}
export const MUSHY = new Set<CropId>(['mushroom', 'bigmushroom', 'balm']);
export const seedCost = (c: CropId, sk: Ranks) => Math.round(CROPS[c].seed * (1 - 0.08 * (sk.seeds ?? 0)));
export const fertCost = (k: 'basic' | 'deluxe', sk: Ranks) => Math.round(FERTS[k].price * (1 - 0.08 * (sk.seeds ?? 0)));
/** The farm buys by itself, never beyond the day's budget. How many it got. */
function autoBuy(f: FarmSave, s: CropId, n: number, t: number, env: Env, out: Ran): number {
  const p = seedCost(s, env.sk), d = dayOf(t); if (!p) return 0; if (f.auto.d !== d) f.auto = { d, tp: 0 };
  const k = Math.min(n, Math.floor(Math.min(f.cfg.budget - f.auto.tp, (env.purse ?? Infinity) + out.tp - out.spent) / p)); if (k <= 0) return 0;
  f.auto.tp += k * p; out.spent += k * p; today(f, d).spent += k * p; f.seeds[s] = seedsLeft(f, s) + k; log(f, t, 'buy', s, undefined, k); return k;
}
/** Odds of silver, gold and prism for one picked crop. */
export function oddsOf(f: FarmSave, c: Cell, sk: Ranks, step: number, t: number): [number, number, number] {
  const lv = levelOfXp(f.xp), v = f.vars.find(x => x.id === c.v), fe = c.f ? FERTS[c.f] : null, rich = eventOf(dayOf(t)) === 'rich' ? 1.5 : 1;
  const sil = 0.05 + 0.004 * (lv - 1) + 0.03 * (sk.soil ?? 0) + (fe?.silver ?? 0) + 0.01 * step + fx(v, 'star'), gold = 0.006 + 0.0012 * (lv - 1) + 0.01 * (sk.soil ?? 0) + (fe?.gold ?? 0) * 0.6 + fx(v, 'star') / 2;
  return [Math.min(0.6, sil * rich), Math.min(0.4, gold * rich), Math.min(0.03, (0.0012 + 0.00008 * lv + (c.f === 'deluxe' ? 0.0015 : 0) + fx(v, 'star') / 20) * (1 + 0.3 * (sk.prism ?? 0)) * rich)];
}

// ---------- how long work takes (at speed 1) ----------
export const WORK: Record<Job, number> = { till: 330_000, sow: 165_000, water: 150_000, pick: 180_000, carry: 80_000, fire: 15 * MIN, craft: 15 * MIN, care: 14 * MIN, gather: 16 * MIN, cool: 14 * MIN, mix: 20 * MIN, power: 20 * MIN, patrol: 40 * MIN };
export const STEP_MS = 380;
const dist = (a: number, b: number, c: number, d: number) => Math.abs(a - c) + Math.abs(b - d);
/** Which work a recipe is: at the oven, by hand, or at the windmill. */
export const recipeJob = (p: keyof typeof RECIPES): Job => (RECIPES[p].mill ? 'carry' : ['jam', 'tea', 'bread', 'driedmush'].includes(p) ? 'fire' : 'craft');
export const craftMs = (p: keyof typeof RECIPES) => RECIPES[p].hours * 40 * MIN;
export function speedOf(f: FarmSave, w: Worker, who: Who, j: Job, t: number, sk: Ranks): number {
  const s = who.s[j]; let k = s ? SPEED[s]! : SPEED[0]! + 0.12 * (sk.versatile ?? 0);
  if (w.e <= 0) k *= 0.5; if (sk.chief) k *= 1.04;
  const h = clockOf(t); if (who.night && (h >= 20 || h < 6)) k *= 1 + 0.08 * (sk.night ?? 0);
  if ((j === 'fire' || j === 'craft') && f.power > t) k *= 1.3;
  if (j === 'fire' || j === 'craft') k *= 1 + 0.08 * (sk.process ?? 0);
  if (sk.teamwork && w.k.z && f.crew.some(o => o !== w && o.k.z === w.k.z)) k *= 1 + 0.04 * sk.teamwork;
  return k;
}
/** Sleeping hours: people of the day 22-5, of the night 9-15. */
export const asleepAt = (who: Who, h: number, shift?: CrewCfg['shift']) => { const night = shift === 'night' ? true : shift === 'day' ? false : who.night; return !who.awake && (night ? h >= 9 && h < 15 : h >= 22 || h < 5); };

// ---------- choosing work ----------
interface Pick { k: Omit<Task, 'a' | 'm' | 'e'>; score: number; ms: number }
function choose(f: FarmSave, w: Worker, who: Who, t: number, env: Env, live: Live, taken: Set<string>): Pick | null {
  const sk = env.sk, cfg = f.cfg.crew[w.u] ?? {}, day = dayOf(t); let best: Pick | null = null;
  const rank = (j: Job) => { const i = cfg.order?.indexOf(j) ?? -1; return i < 0 ? 0 : 200 - i * 40; }, can = (j: Job) => !cfg.off?.includes(j) && !live.off.has(j), tied = !!(cfg.z?.length || cfg.b?.length);
  const inZone = (z: ZoneId) => !tied || !!cfg.z?.includes(z), inB = (b: BuildId) => !tied || !!cfg.b?.includes(b);
  const at = (j: Job, x: number, y: number, base: number, why: Task['w'], k: Partial<Task>, ms: number) => {
    const s = who.s[j], score = base + (s ? s * 110 : -900) + rank(j) + (live.boost.has(j) ? 250 : 0) - dist(w.x, w.y, x, y) * 5;
    if (!best || score > best.score) best = { score, ms, k: { j, x, y, w: why, ...k } };
  };
  const room = capOf(f, 'farm') - countAll(f.farm) - pileAll(f), shipRoom = capOf(f, 'ship') - countAll(f.ship) - pileAll(f, 1);
  for (const z of openZones(f)) {
    if (!inZone(z)) continue; const cells = cellsOf(f, z), n = linesOf(f, z);
    for (let l = 0; l < n; l++) {
      const L = live.line(z, l); if (L.only?.length && !L.only.includes(w.u)) continue; if (L.not?.includes(w.u)) continue;
      const told = f.now.find(o => o.z === z && o.l === l), pri = (L.pri - 1) * 260, why: Task['w'] = told ? 1 : tied ? 2 : L.pri === 2 ? 3 : 5;
      let seed: SeedId | undefined, asked = false; const ask = () => { if (!asked) { asked = true; seed = wants(f, z, l, L, t); } return seed; };
      let ripe = 0, live4 = 0; if (L.pick === 'batch') for (let i = l * LINE_CELLS; i < (l + 1) * LINE_CELLS; i++) { const c = cells[i]!; grow(f, z, c, t, sk); if (c.c) live4++; if (c.s === 4) ripe++; }
      for (let i = l * LINE_CELLS; i < (l + 1) * LINE_CELLS; i++) {
        const c = cells[i]!; grow(f, z, c, t, sk); if (taken.has(`${z}:${i}`) || c.s === 2) continue;
        const [x, y] = cellAt(f, z, i), key = { z, i };
        if (told?.k === 'clear' && c.c) { if (can('till')) at('till', x, y, 900, 1, key, WORK.till / 2); continue; }
        if (c.s === 4) {
          if (!can('pick') || (L.pick === 'hand' && !told) || (L.pick === 'batch' && ripe < live4)) continue;
          if ((L.to === 'ship' ? shipRoom : room) < 1) continue;
          const idle = c.r !== undefined && L.at === 'rest' && reached(f, z, l, L, c.c!); if (idle) continue;
          at('pick', x, y, 130 + pri + Math.min(120, (t - c.u!) / HOUR * 20) + (told ? 900 : 0), told ? 1 : t - c.u! > 2 * HOUR ? 4 : why, key, WORK.pick);
        } else if (c.s === 3) {
          if (!can('water') || (L.at === 'rest' && c.r && reached(f, z, l, L, c.c!))) continue;
          at('water', x, y, 110 + pri + Math.min(140, (t - c.u!) / HOUR * 30), t - c.u! > HOUR ? 4 : why, key, WORK.water);
        } else if (c.s === 1) { if (can('sow') && ask()) at('sow', x, y, 60 + pri, why, key, WORK.sow); }
        else if (can('till') && ask()) at('till', x, y, 30 + pri, why, key, eventOf(day) === 'storm' ? WORK.till * 1.5 : WORK.till);
      }
    }
    // what was picked waits by the gate
    const pile = f.piles[z]; if (pile && can('carry')) for (const s of [0, 1] as const) {
      const k = Object.keys(pile[s])[0]; if (!k || taken.has(`p:${z}:${s}`)) continue; const [x, y] = pileAt(f, z), tot = Object.values(pile[s]).reduce<number>((a, q) => a + (q ?? 0), 0);
      at('carry', x, y, 60 + Math.min(160, tot * 5), tot > 25 ? 4 : 5, { z, n: s, to: s ? 'ship' : 'farm' }, WORK.carry);
    }
  }
  if (can('carry') && inB('ship') && shipRoom > 0 && !taken.has('move')) {
    let most: [string, number] | null = null; for (const k in f.farm.lots) { const g = lotGood(k), r = live.ship(g), s = surplusOf(f, g, day, r).find(q => q[0] === lotGrade(k)); if (s && (!most || s[1] > most[1])) most = [k, s[1]]; }
    if (most) { const [x, y] = doorOf(f, 'farm'); at('carry', x, y, 50 + Math.min(120, most[1] * 3), 5, { b: 'farm', g: most[0], q: most[1], to: 'ship' }, WORK.carry); }
  }
  // the kitchen and the windmill
  const lines = Math.min(craftLines(f, sk), live.craft.length);
  for (let n = 0; n < lines; n++) {
    const L = live.craft[n]!, run = f.craft[n], p = run?.p ?? L.p, j = recipeJob(p), b: BuildId = RECIPES[p].mill ? 'mill' : 'kitchen';
    if (!can(j) || !inB(b) || taken.has(`c:${n}`) || (L.only?.length && !L.only.includes(w.u)) || (RECIPES[p].mill && !lvOf(f, 'mill'))) continue;
    if (!run && !craftReady(f, L)) continue;
    const [x, y] = doorOf(f, b); at(j, x, y, 70, tied ? 2 : 5, { b, n }, Math.min(WORK.craft, run?.left ?? craftMs(p)));
  }
  if (lvOf(f, 'barn') && can('care') && inB('barn')) for (let n = 0; n < Math.min(f.barn.length, barnMax(f)); n++) if (f.barn[n]!.d < day && clockOf(t) >= 6 && !taken.has(`b:${n}`)) { const [x, y] = doorOf(f, 'barn'); at('care', x, y, 120, 5, { b: 'barn', n }, WORK.care); }
  if (can('cool') && who.s.cool) for (const s of ['farm', 'ship'] as const) if (inB(s) && f[s].cool < t + 30 * MIN && !taken.has(`k:${s}`) && Object.keys(f[s].lots).length) { const [x, y] = doorOf(f, s); at('cool', x, y, 90, 5, { b: s }, WORK.cool); }
  if (can('mix') && who.s.mix && inB('compost') && lvOf(f, 'compost') && !taken.has('mix') && (f.wilt >= 8 || f.breed)) { const [x, y] = doorOf(f, 'compost'); at('mix', x, y, f.breed ? 100 : 40, 5, { b: 'compost' }, WORK.mix); }
  if (can('craft') && f.breed && inB('compost') && !taken.has('mix')) { const [x, y] = doorOf(f, 'compost'); at('craft', x, y, 60, 5, { b: 'compost' }, WORK.mix); }
  if (can('power') && who.s.power && inB('power') && lvOf(f, 'power') && f.power < t + 30 * MIN && !taken.has('power') && f.craft.some(Boolean)) { const [x, y] = doorOf(f, 'power'); at('power', x, y, 95, 5, { b: 'power' }, WORK.power); }
  const h = clockOf(t); if (can('patrol') && who.s.patrol && (h >= 20 || h < 5) && f.guard < 6) { const q = PLAN.zones[Math.floor(rnd(f) * f.zones)]!; at('patrol', q.gate[0], q.gate[1], 105, 5, {}, WORK.patrol); }
  if (can('gather') && inB('farm')) for (let n = 0; n < NODES.length; n++) if ((f.nodes[n] ?? 0) <= t && !taken.has(`n:${n}`)) { const [x, y] = NODES[n]!.p; at('gather', x, y + 1, -40, 5, { n }, WORK.gather); }
  return best;
}
const pileAll = (f: FarmSave, s: 0 | 1 = 0) => { let n = 0; for (const z in f.piles) for (const k in f.piles[z as ZoneId]![s]) n += f.piles[z as ZoneId]![s][k]!; return n; };
/** The grade a batch would use, or -1: enough of one of its inputs beyond what the shipping rule keeps back is NOT asked (a craft line may use the kept ones: they are kept for use). */
export function craftReady(f: FarmSave, L: CraftLine): GoodId | null {
  if (!L.on) return null; const r = RECIPES[L.p]; if (!r) return null;
  if (L.goal.k === 'stock' && countGood(f.farm, L.p) >= L.goal.n) return null;
  if (L.goal.k === 'total' && (f.done[`craft:${L.p}`] ?? 0) >= L.goal.n) return null;
  if (countAll(f.farm) >= capOf(f, 'farm')) return null;
  for (const g of L.from ? [L.from] : r.from) if (countGood(f.farm, g) >= r.n) return g;
  return null;
}

// ---------- finishing work ----------
function finish(f: FarmSave, w: Worker, who: Who, t: number, env: Env, live: Live, out: Ran) {
  const k = w.k, sk = env.sk, d = dayOf(t); w.x = k.x; w.y = k.y;
  if (k.j === 'idle') return;
  if (k.j === 'sleep') { w.e = 100; return; }
  if (k.j === 'eat') { if (f.bowl > 0) { f.bowl--; w.e = Math.min(100, w.e + 35 * (1 + 0.15 * (sk.meal ?? 0))); } return; }
  const mins = (k.e - k.m) / MIN, st = today(f, d); st.min[w.u] = Math.round((st.min[w.u] ?? 0) + mins); w.e = Math.max(0, w.e - mins / 60 * 9 * (1 - 0.08 * (sk.shift ?? 0)));
  switch (k.j) {
    case 'till': { const c = cellsOf(f, k.z!)[k.i!]!, l = Math.floor(k.i! / LINE_CELLS); if (c.c && f.now.some(o => o.z === k.z && o.l === l && o.k === 'clear')) f.cells[k.z!]![k.i!] = { s: 1 }; else if (c.s === 0) c.s = 1; doneNow(f, k.z!, l); break; }
    case 'sow': {
      const l = Math.floor(k.i! / LINE_CELLS), L = live.line(k.z!, l), c = cellsOf(f, k.z!)[k.i!]!; if (c.s !== 1) break;
      const s = wants(f, k.z!, l, L, t); if (!s) break;
      if (seedsLeft(f, s) <= 0 && (isVar(s) || !autoBuy(f, s, LINE_CELLS, t, env, out))) { if (!f.log.some(x => x.k === 'seed' && x.a === s && x.t > t - 6 * HOUR)) log(f, t, 'seed', s, k.z); break; }
      const v = varOf(f, s), crop = v?.c ?? (s as CropId); f.seeds[s] = seedsLeft(f, s) - 1; if (!f.seeds[s]) delete f.seeds[s];
      const want = L.f === 'dear' ? (dearCrop(crop) ? 'deluxe' : 'none') : L.f, fe = want !== 'none' && (f.fert[want] ?? 0) > 0 ? want : undefined; if (fe) f.fert[fe]!--;
      f.cells[k.z!]![k.i!] = { s: 3, c: crop, st: 0, u: t, ...(v ? { v: v.id } : {}), ...(fe ? { f: fe } : {}) };
      if (L.m === 'turn' && k.i! % LINE_CELLS === LINE_CELLS - 1) f.turn[`${k.z}:${l}`] = ((f.turn[`${k.z}:${l}`] ?? 0) + 1) % Math.max(1, L.c.length);
      break;
    }
    case 'water': { const c = cellsOf(f, k.z!)[k.i!]!; if (c.s === 3) { c.s = 2; c.u = t + stageMs(f, k.z!, c, t, sk) * (eventOf(d) === 'dry' && !under(k.z!) ? 1.1 : 1); } break; }
    case 'pick': harvest(f, k.z!, k.i!, who, t, env, live, out); break;
    case 'carry': {
      const cap = Math.round(14 * (1 + who.s.carry * 0.5) * (1 + 0.15 * (sk.swift ?? 0)));
      if (k.b === 'mill') { craftWork(f, k, who, w, t, env, live); break; }
      if (k.z) { const p = f.piles[k.z]?.[k.n as 0 | 1]; if (!p) break; let left = cap; const to = k.to!; for (const g of Object.keys(p)) { if (left <= 0) break; const n = Math.min(left, p[g]!); put(f[to], g, n); left -= n; p[g]! -= n; if (p[g]! <= 0) delete p[g]; } }
      else if (k.g) moveLots(f.farm, f.ship, k.g, Math.min(k.q!, cap, Math.max(0, capOf(f, 'ship') - countAll(f.ship))));
      [w.x, w.y] = doorOf(f, k.to!); break;
    }
    case 'fire': case 'craft':
      if (k.b === 'compost') { if (f.breed) breedWork(f, (k.e - k.m) * SPEED[who.s.craft]!, t, sk); break; }
      craftWork(f, k, who, w, t, env, live); break;
    case 'care': { const b = f.barn[k.n!]; if (!b || b.d >= d) break; b.d = d; const g = env.gives.get(b.u); if (!g) break; let s: Grade = 0; if (f.fodder > 0) { f.fodder--; const r = rnd(f); s = r < 0.08 ? 2 : r < 0.35 ? 1 : 0; } put(f.farm, lotKey(g, s), 1); st.got[g] = (st.got[g] ?? 0) + 1; first(f, `got:${g}`, 20, t); gainXp(f, 4, t); break; }
    case 'gather': { if (rnd(f) > mins / (WORK.gather / MIN / speedOf(f, w, who, 'gather', t, sk))) break; /* only a stretch of the work: the tree still stands */ const nd = NODES[k.n!]!, n = 1 + (rnd(f) < 0.25 * who.s.gather ? 1 : 0) + (eventOf(d) === 'storm' && nd.k === 'wood' ? 1 : 0); f[nd.k] += n; f.nodes[k.n!] = t + 4 * HOUR; break; }
    case 'cool': f[k.b as 'farm' | 'ship'].cool = Math.max(t, f[k.b as 'farm' | 'ship'].cool) + (1.5 + who.s.cool) * HOUR; break;
    case 'mix': if (f.breed) breedWork(f, (k.e - k.m) * SPEED[who.s.mix]!, t, sk); else if (f.wilt >= 8) { f.wilt -= 8; const fine = lvOf(f, 'compost') >= 2 && rnd(f) < 0.12 * who.s.mix; const id = fine ? 'deluxe' : 'basic'; f.fert[id] = (f.fert[id] ?? 0) + 2; } break;
    case 'power': f.power = Math.max(t, f.power) + (1 + who.s.power) * HOUR; break;
    case 'patrol': f.guard += (0.5 + 0.25 * who.s.patrol) * (mins / 40); break;
  }
}
/** An order (「지금 거두기」, 「갈아엎기」) is over once nothing of it is left in its line. */
function doneNow(f: FarmSave, z: ZoneId, l: number) { f.now = f.now.filter(o => o.z !== z || o.l !== l || cellsOf(f, z).slice(l * LINE_CELLS, (l + 1) * LINE_CELLS).some(c => (o.k === 'clear' ? !!c.c : c.s === 4))); }
export function harvest(f: FarmSave, z: ZoneId, i: number, who: Who, t: number, env: Env, live: Live, out: Ran) {
  const cells = cellsOf(f, z), c = cells[i]!, sk = env.sk; if (c.s !== 4 || !c.c) return;
  const l = Math.floor(i / LINE_CELLS), L = live.line(z, l), d = CROPS[c.c], v = f.vars.find(x => x.id === c.v), day = dayOf(t), sea = z === 'green' || inSeason(c.c, seasonOfDay(day));
  let n = d.yield[0] + Math.floor(rnd(f) * (d.yield[1] - d.yield[0] + 1)); if (sea && rnd(f) < SEASON_EXTRA + 0.1 * (sk.season ?? 0)) n++;
  const more = 0.02 * who.s.pick + (sk.grandfarm ? 0.12 : 0) + fx(v, 'yield') + (who.ab === 'harvest' || (who.ab === 'ripen' && d.berry) ? 0.15 : 0); if (rnd(f) < more) n++;
  const o = oddsOf(f, c, sk, who.s.craft, t), pile = (f.piles[z] ??= [{}, {}])[L.to === 'ship' ? 1 : 0], st = today(f, day);
  for (let q = 0; q < n; q++) { const r = rnd(f), s: Grade = r < o[2] ? 3 : r < o[2] + o[1] ? 2 : r < o[2] + o[1] + o[0] ? 1 : 0; if (s === 3) { log(f, t, 'prism', c.c); } const k = s === 3 && c.v ? `${c.c}+3` : lotKey(c.c, s); (s === 3 ? (f.piles[z]![0]) : pile)[k] = ((s === 3 ? f.piles[z]![0] : pile)[k] ?? 0) + 1; if (s === 3 && c.v) f.done[`pv:${c.v}`] = (f.done[`pv:${c.v}`] ?? 0) + 1; }
  // a variety keeps itself going: one seed of its own out of every plant that is sown anew
  if (v && !d.regrow) f.seeds[`v:${v.id}`] = seedsLeft(f, `v:${v.id}`) + 1;
  const had = st.got[c.c] ?? 0; st.got[c.c] = had + n; out.picked += n; f.done[`${z}:${l}`] = (f.done[`${z}:${l}`] ?? 0) + n;
  first(f, `got:${c.c}`, 15 + d.hours, t); gainXp(f, d.xp * 0.75 * (had > 150 ? 0.3 : had > 60 ? 0.6 : 1) * (1 + fx(v, 'xp')), t);
  const next = wants(f, z, l, L, t), swap = next !== undefined && next !== (c.v ? `v:${c.v}` : c.c) && (L.off === 'swap' ? !sea || reached(f, z, l, L, c.c) || L.m === 'turn' : reached(f, z, l, L, c.c));
  if (d.regrow && !swap) cells[i] = { s: 3, c: c.c, st: 2, u: t, r: 1, ...(c.v ? { v: c.v } : {}), ...(c.f ? { f: c.f } : {}) };
  else cells[i] = { s: rnd(f) < 0.2 * (sk.double ?? 0) ? 1 : 0 };
  doneNow(f, z, l);
}
function craftWork(f: FarmSave, k: Task, who: Who, w: Worker, t: number, env: Env, live: Live) {
  const n = k.n!, L = live.craft[n], sk = env.sk; let run = f.craft[n] ?? null;
  if (!run) { if (!L) return; const g = craftReady(f, L); if (!g) return; const r = RECIPES[L.p], need = Math.max(1, r.n - (r.n > 1 && rnd(f) < 0.1 * (sk.thrift ?? 0) ? 1 : 0)); takeAny(f.farm, g, need); run = f.craft[n] = { p: L.p, left: craftMs(L.p), s: 0 }; }
  const j = recipeJob(run.p); run.left -= (k.e - k.m) * speedOf(f, w, who, j, k.m, sk);
  if (run.left > 0) return;
  const r = rnd(f), up = 0.04 * who.s.craft + 0.08 * (sk.taste ?? 0), s: Grade = r < up / 5 ? 2 : r < up ? 1 : 0, to = L?.p === run.p && L.to === 'ship' && countAll(f.ship) < capOf(f, 'ship') ? f.ship : f.farm;
  put(to, lotKey(run.p, s), sk.plant && rnd(f) < 0.12 ? 2 : 1); const st = today(f, dayOf(t)); st.got[run.p] = (st.got[run.p] ?? 0) + 1; f.done[`craft:${run.p}`] = (f.done[`craft:${run.p}`] ?? 0) + 1;
  first(f, `got:${run.p}`, 40, t); gainXp(f, RECIPES[run.p].hours * 5, t); f.craft[n] = null;
}

// ---------- 품종 ----------
export const BREED_MS = 3 * HOUR, SEED_MS = 40 * MIN;
function breedWork(f: FarmSave, ms: number, t: number, sk: Ranks) { const b = f.breed!; b.left -= ms; if (b.left <= 0) { f.breed = null; breedDone(f, b, t, sk); } }

// ---------- the hour ----------
function hourly(f: FarmSave, h: number, t: number, env: Env, out: Ran) {
  const sk = env.sk, d = dayOf(t), hh = clockOf(t);
  for (const s of ['farm', 'ship'] as const) for (const [g, n] of spoil(f[s])) { f.wilt += n; out.wilt += n; today(f, d).wilt += n; if (n >= 3) log(f, t, 'wilt', g, s, n); }
  const trip = TRIPS.indexOf(hh); if (trip >= 0) ship(f, t, env, out, `${d}:${trip}`);
  if (hh === 0) {
    for (const g in f.press) { const k = g as GoodId, v = f.press[k]! * (1 - pressBack(sk)); if (v < 0.01) delete f.press[k]; else f.press[k] = v; }
    for (const p of f.cfg.plans.filter(q => q.d <= d)) { for (const l of p.l) { const ls = (f.cfg.lines[p.z] ??= [newLine(), newLine(), newLine(), newLine()]); ls[l] = { ...(ls[l] ?? newLine()), ...p.set }; if (p.set.c || p.set.goal) f.done[`${p.z}:${l}`] = 0; } log(f, t, 'plan', p.z, p.l.join(',')); }
    f.cfg.plans = f.cfg.plans.filter(q => q.d > d);
    judge(f, t); const live = liveOf(f); for (const z of openZones(f)) if (!under(z)) for (let l = 0; l < linesOf(f, z); l++) { const L = live.line(z, l); if (L.off !== 'now') continue; for (let i = l * LINE_CELLS; i < (l + 1) * LINE_CELLS; i++) { const c = cellsOf(f, z)[i]!; if (c.c && c.s !== 4 && !inSeason(c.c, seasonOfDay(d))) f.cells[z]![i] = { s: 0 }; } }
  }
  nightly(f, t, env, dayOf); if (hh === 8) f.guard = 0;
  if (f.guests?.some(g => g.end <= t)) { const gone = new Set(f.guests.filter(g => g.end <= t).map(g => g.u)); f.guests = f.guests.filter(g => !gone.has(g.u)); f.crew = f.crew.filter(w => !gone.has(w.u)); }
  // standing orders for seeds
  for (const c in f.cfg.buy) { const r = f.cfg.buy[c as CropId]!, have = seedsLeft(f, c as CropId); if (have < r.at && r.to > have) autoBuy(f, c as CropId, r.to - have, t, env, out); }
  // the bowl
  if (f.bowl < 6) { for (const g of f.cfg.food) { if (f.bowl >= 12) break; f.bowl += takeAny(f.farm, g, 12 - f.bowl) * (PRICE[g] >= 100 ? 2 : 1); } }
  // most of one good
  for (const g in f.cfg.cap) { const m = f.cfg.cap[g as GoodId]!, n = countGood(f.farm, g as GoodId); if (m > 0 && n > m) for (const s of [0, 1, 2] as const) { const over = countGood(f.farm, g as GoodId) - m; if (over <= 0) break; moveLots(f.farm, f.ship, lotKey(g as GoodId, s), Math.min(over, countKey(f.farm, lotKey(g as GoodId, s)), Math.max(0, capOf(f, 'ship') - countAll(f.ship)))); } }
  if (countAll(f.farm) >= capOf(f, 'farm') && !f.log.some(x => x.k === 'full' && x.t > t - 12 * HOUR)) log(f, t, 'full', 'farm');
  judge(f, t); f.hour = h;
}
/** Pelipper comes: everything in the shipping store is sold. */
export function ship(f: FarmSave, t: number, env: Env, out: Ran, id: string) {
  if (f.trips.some(x => x.id === id)) return null;
  const tr = sail(f, t, dayOf(t), id, env.sk); if (!tr) return null;
  f.trips.push(tr); if (f.trips.length > 30) f.trips.shift(); out.tp += tr.tp; f.book.push({ id: `trip:${id}`, tp: tr.tp }); if (f.book.length > 120) f.book.shift();
  today(f, dayOf(t)).tp += tr.tp; log(f, t, 'ship', String(tr.rows.length), undefined, tr.tp); gainXp(f, tr.tp / 60, t);
  for (const [k] of tr.rows) first(f, `ship:${lotGood(k)}`, 10, t); return tr;
}
/** Ageing: what the cellar's things are now. */
export function agedGrade(g: GoodId, s: Grade, from: number, t: number, cool = 1): Grade { const a = AGEABLE[g]; if (!a) return s; const d = (t - from) / DAY * cool; return Math.max(s, d >= a[1] * 2 ? 3 : d >= a[1] ? 2 : d >= a[0] ? 1 : 0) as Grade; }

// ---------- running ----------
const keyOf = (k: Task): string | null => (k.j === 'carry' && k.z ? `p:${k.z}:${k.n}` : k.j === 'carry' && k.g ? 'move' : k.z ? `${k.z}:${k.i}` : k.j === 'gather' ? `n:${k.n}` : k.j === 'care' ? `b:${k.n}` : k.j === 'cool' ? `k:${k.b}` : k.b === 'compost' ? 'mix' : k.j === 'power' ? 'power' : k.b === 'kitchen' || k.b === 'mill' ? `c:${k.n}` : null);
function next(f: FarmSave, w: Worker, t: number, env: Env, live: Live) {
  const who = env.who.get(w.u), cfg = f.cfg.crew[w.u], rest = PLAN.rest, spot = (): [number, number] => [rest.x + Math.floor(rnd(f) * rest.w), rest.y + Math.floor(rnd(f) * rest.h)];
  const go = (k: Omit<Task, 'a' | 'm' | 'e'>, ms: number) => { const m = t + dist(w.x, w.y, k.x, k.y) * STEP_MS / (1 + 0.15 * (env.sk.swift ?? 0)); w.k = { ...k, a: t, m, e: Math.round(m + ms) }; };
  if (!who) { go({ j: 'idle', x: w.x, y: w.y }, HOUR); return; }
  const h = clockOf(t);
  if (asleepAt(who, h, cfg?.shift)) { const [x, y] = lvOf(f, 'dorm') ? doorOf(f, 'dorm') : spot(); let until = hourEnd(hourOf(t), t), q = h; while (asleepAt(who, (q + 1) % 24, cfg?.shift)) { until += HOUR; q = (q + 1) % 24; } go({ j: 'sleep', x, y }, Math.max(MIN, until - t)); w.k.e = Math.max(w.k.m + MIN, until); return; }
  if (w.e < 30 && f.bowl > 0) { go({ j: 'eat', x: rest.bowl[0], y: rest.bowl[1] }, 8 * MIN); return; }
  if (w.e < 12 && who.awake) { const [x, y] = spot(); go({ j: 'sleep', x, y }, 90 * MIN); return; }
  const taken = new Set<string>(); for (const o of f.crew) if (o !== w) { const k = keyOf(o.k); if (k) taken.add(k); }
  const p = choose(f, w, who, t, env, live, taken);
  if (!p) { const [x, y] = rnd(f) < 0.5 ? spot() : [w.x, w.y]; go({ j: 'idle', x, y }, 4 * MIN); return; }
  const j = p.k.j as Job; let ms = p.ms / speedOf(f, w, who, j, t, env.sk); if (j === 'gather') ms = Math.min(ms, 6 * MIN); /* in short stretches, so that field work is seen to at once */
  if (j === 'carry' && p.k.to) { const [x, y] = doorOf(f, p.k.to); ms += dist(p.k.x, p.k.y, x, y) * STEP_MS * 1.6; }
  go(p.k, ms);
}
/** Run the farm up to `to`. */
export function advance(f: FarmSave, to: number, env: Env): Ran {
  const out: Ran = { tp: 0, spent: 0, picked: 0, wilt: 0 }; if (to <= f.t) return out;
  if (to - f.t > AWAY_MAX) shiftTime(f, to - f.t - AWAY_MAX);
  const slow = 0.08 * (env.sk.fresh ?? 0); let live = liveOf(f), guard = 0;
  const jump = (t: number) => { if (t > f.t) { runClock(f.farm, f.t, t, slow); runClock(f.ship, f.t, t, slow); f.t = t; } };
  while (guard++ < 2_000_000) {
    let w: Worker | null = null; for (const c of f.crew) if (!w || c.k.e < w.k.e) w = c;
    const hr = hourEnd(f.hour, f.t), at = Math.min(hr, w?.k.e ?? Infinity); if (at > to) break;
    jump(at);
    if (hr <= (w?.k.e ?? Infinity)) { hourly(f, f.hour + 1, Math.max(f.t, hr), env, out); live = liveOf(f); continue; }
    const who = env.who.get(w!.u); if (who) finish(f, w!, who, f.t, env, live, out); next(f, w!, f.t, env, live);
  }
  jump(to); return out;
}
/** Time nobody saw and that is too long ago to run: everything is moved on as it stands. */
function shiftTime(f: FarmSave, ms: number) {
  f.t += ms; for (const w of f.crew) { w.k.a += ms; w.k.m += ms; w.k.e += ms; } for (const z in f.cells) for (const c of f.cells[z as ZoneId]!) if (c.u !== undefined) c.u += ms;
  f.nodes = f.nodes.map(n => n + ms); for (const s of ['farm', 'ship'] as const) f[s].cool += ms; f.power += ms; f.hour = hourOf(f.t);
}
export const siteName = (b: BuildId) => BUILDS[b].name;
