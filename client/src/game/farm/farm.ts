// 새 농장, the player's side: the save made new, run up to now, and everything the player (or 상담, by orders.ts) may do. No UI.
import type { Meta, Mon } from '../types';
import { CROPS, FERTS, PET_GOODS, SHIPDEX_GIFTS, dayOf, type CropId, type FertId, type GoodId, type ProductId, RECIPES } from '../home';
import { addTp, payTp } from '../tp';
import { ranksOf, type Ranks } from '../skills';
import { noteStat } from '../stats';
import { BUILDS, BUILD_IDS, PLAN, ZONES, ZONE_LINES, barnMax, cellarMax, craftLines, crewMax, levelOfXp, lvOf } from './build';
import { AWAY_MAX, advance, agedGrade, fertCost, gainXp, first, hourOf, judge, log, newLine, seedCost, ship, today, type Env, type Ran, type Who } from './engine';
import { HOUR, capRoom, countKey, lotKey, newStore, put, sum, take } from './goods';
import { DEFAULT_RULE } from './ship';
import type { BuildId, FarmCfg, FarmSave, Grade, Job, ZoneId } from './types';
import { skillsOf, sleepless, worksAtNight } from './work';
import { FARM_MAP } from './flag';
import { guestMon, handBack } from './friend';
import { addGift } from '../inbox';
import { noteDiary } from '../diary';

/** The 사설 대장간's own price list, filled in by game/forge.ts (which reads home.ts as it loads, so it can't be imported from here). */
export const SMITHY: { block: (m: Meta) => string | null; buy: (m: Meta) => boolean; price: (lv: number) => number } = { block: () => '아직 지을 수 없어요.', buy: () => false, price: () => 0 };
export const newCfg = (): FarmCfg => ({ lines: {}, craft: [], ship: {}, shipAll: DEFAULT_RULE(), buy: {}, budget: 0, rules: [], plans: [], crew: {}, food: ['potato', 'leek', 'lettuce', 'mushroom', 'tomato'], cap: {} });
export function newFarm(now: number, seed = Math.floor(Math.random() * 2 ** 31)): FarmSave {
  const [a, b] = [PLAN.lots.farm, PLAN.lots.ship];
  return { v: 1, t: now, r: seed >>> 0, xp: 0, zones: 1, cells: {}, piles: {}, build: { farm: { lv: 1, x: a[0], y: a[1] }, ship: { lv: 1, x: b[0], y: b[1] } }, farm: newStore(), ship: newStore(), seeds: { leek: 12, potato: 12 }, fert: { basic: 4 },
    wood: 0, stone: 0, wilt: 0, bowl: 12, crew: [], barn: [], fodder: 0, craft: [], cellar: [], nodes: [], power: 0, guard: 0, vars: [], breed: null, press: {}, done: {}, turn: {}, now: [], cfg: newCfg(), presets: [], auto: { d: 0, tp: 0 },
    trips: [], days: [], log: [], shipped: {}, firsts: [], book: [], on: [], hour: hourOf(now) };
}
export const farmOf = (meta: Meta, now = Date.now()): FarmSave => (meta.farm ??= newFarm(now));
export const levelOf = (f: FarmSave) => levelOfXp(f.xp);
export const farmRanks = (meta: Meta): Ranks => ranksOf(meta, 'farm');
const giveOf = (m: Mon): GoodId | null => PET_GOODS.find(g => g.species.includes(m.species) || (g.ability && m.ability === g.ability))?.good ?? null;
export const produceOf = giveOf;
export const whoOf = (m: Mon, f: FarmSave): Who => ({ u: m.uid, s: skillsOf(m), night: worksAtNight(m, f.cfg.crew[m.uid]?.shift), awake: sleepless(m.ability), ab: m.ability });
export function envOf(meta: Meta, f = farmOf(meta)): Env {
  const box = new Map((meta.storage?.mons ?? []).map(m => [m.uid, m])), who = new Map<string, Who>(), gives = new Map<string, GoodId>();
  for (const g of f.guests ?? []) box.set(g.u, guestMon(g));
  for (const w of f.crew) { const m = box.get(w.u); if (m) who.set(w.u, whoOf(m, f)); }
  for (const b of f.barn) { const m = box.get(b.u), g = m && giveOf(m); if (g) gives.set(b.u, g); }
  return { sk: farmRanks(meta), who, gives, purse: meta.tp ?? 0, level: levelOf(f), scare: !!meta.home?.placed?.some(p => p.map === FARM_MAP && p.id === 'decor_g_scarecrow') };
}
/** Batches the craft lines ever finished. */
const madeAll = (f: FarmSave) => { let n = 0; for (const k in f.done) if (k.startsWith('craft:')) n += f.done[k]!; return n; };
/** Run the farm up to now and pay in what it earned. */
export function run(meta: Meta, now = Date.now()): Ran {
  const f = farmOf(meta, now), box = new Set([...(meta.storage?.mons ?? []).map(m => m.uid), ...(f.guests ?? []).map(g => g.u)]); handBack(meta, f, now);
  if (f.crew.some(w => !box.has(w.u))) f.crew = f.crew.filter(w => box.has(w.u)); if (f.barn.some(b => !box.has(b.u))) f.barn = f.barn.filter(b => box.has(b.u));
  const made = madeAll(f), o = advance(f, now, envOf(meta, f)); settle(meta, f, o); if (o.picked) noteStat(meta, 'harvest', o.picked); const n = madeAll(f) - made; if (n > 0) noteStat(meta, 'batch', n); return o;
}
/** 출하 도감: a gift in the 알림함 at each step of kinds ever shipped (home.ts SHIPDEX_GIFTS), once. */
export const dexCount = (f: FarmSave) => Object.values(f.shipped).filter(n => (n ?? 0) > 0).length;
function shipDex(meta: Meta, f: FarmSave) {
  const n = dexCount(f), was = f.dex ?? 0; if (n <= was) return;
  for (const [k, tp] of SHIPDEX_GIFTS) if (k > was && k <= n) addGift(meta, `shipdex:${k}`, `출하 도감 ${k}종 달성 보상`, tp);
  f.dex = n;
}
/** The farm's own buying was held to the TP there are; pay both ways. */
function settle(meta: Meta, f: FarmSave, o: Ran) {
  if (o.tp) { addTp(meta, o.tp, 'home'); noteStat(meta, 'shipTp', o.tp); shipDex(meta, f); }
  if (o.spent) { payTp(meta, Math.min(o.spent, meta.tp ?? 0), 'home'); f.book.push({ id: `buy:${f.t}:${o.spent}`, tp: -o.spent }); }
}
/** What `f` would be after `ms` with these settings (a copy is run: 상담, 일정표). */
export function foresee(f: FarmSave, env: Env, ms: number, cfg?: FarmCfg): { f: FarmSave; ran: Ran } { const c = structuredClone(f); if (cfg) { c.cfg = structuredClone(cfg); judge(c, c.t); } return { f: c, ran: advance(c, c.t + Math.min(ms, AWAY_MAX), env) }; }

export type Did = { ok: true } | { ok: false; why: string };
const no = (why: string): Did => ({ ok: false, why }), OK: Did = { ok: true };
function pay(meta: Meta, f: FarmSave, n: number, what: string): Did { f.act = Math.max(f.act ?? 0, f.t); if ((meta.tp ?? 0) < n) return no('TP가 모자라요.'); if (n) { payTp(meta, n, 'home'); f.book.push({ id: `${what}:${f.t}`, tp: -n }); today(f, dayOf(f.t)).spent += n; } return OK; }

// ---------- buying ----------
export function buySeed(meta: Meta, c: CropId, n: number): Did { const f = farmOf(meta), sk = farmRanks(meta); if (!CROPS[c] || CROPS[c].mutant || n < 1) return no('살 수 없는 씨앗이에요.'); const r = pay(meta, f, seedCost(c, sk) * n, `seed:${c}`); if (r.ok) f.seeds[c] = (f.seeds[c] ?? 0) + n; return r; }
export function buyFert(meta: Meta, k: FertId, n: number): Did { const f = farmOf(meta); if (!FERTS[k] || n < 1) return no('살 수 없는 비료예요.'); const r = pay(meta, f, fertCost(k, farmRanks(meta)) * n, `fert:${k}`); if (r.ok) f.fert[k] = (f.fert[k] ?? 0) + n; return r; }
export function openZone(meta: Meta): Did {
  const f = farmOf(meta), z = ZONES[f.zones]; if (!z) return no('모든 구역이 열려 있어요.'); if (levelOf(f) < z.level) return no(`농사 레벨 ${z.level}부터 열 수 있어요.`);
  const r = pay(meta, f, z.price, `zone:${f.zones}`); if (r.ok) { f.zones++; gainXp(f, 30 * f.zones, f.t); log(f, f.t, 'event', 'zone', undefined, f.zones); } return r;
}
export const buildCost = (b: BuildId, lv: number, sk: Ranks) => { const s = BUILDS[b].steps[lv], k = 1 - 0.1 * (sk.carpenter ?? 0); return s && { ...s, wood: Math.ceil(s.wood * k), stone: Math.ceil(s.stone * k) }; };
/** Why the next step of a building can't be built ('' = it can). */
export function buildBlock(meta: Meta, b: BuildId): string {
  if (b === 'smithy') return SMITHY.block(meta) ?? '';
  const f = farmOf(meta), s = buildCost(b, lvOf(f, b), farmRanks(meta)); if (!s) return '다 지었어요.';
  return levelOf(f) < s.level ? `농사 레벨 ${s.level}부터 지을 수 있어요.` : (meta.tp ?? 0) < s.tp ? 'TP가 모자라요.' : f.wood < s.wood || f.stone < s.stone ? '나무나 돌이 모자라요.' : '';
}
export function build(meta: Meta, b: BuildId, at?: [number, number]): Did {
  if (b === 'smithy') {   // its price and ores are the smithy's own (game/forge.ts SMITHIES)
    const f = farmOf(meta), lv = lvOf(f, b), why = SMITHY.block(meta) ?? (!lv && !at ? '놓을 자리를 골라 주세요.' : ''); if (why) return no(why); const tp = SMITHY.price(lv); SMITHY.buy(meta); if (tp) f.book.push({ id: `build:smithy:${lv + 1}:${f.t}`, tp: -tp });
    f.build.smithy = { lv: lv + 1, x: f.build.smithy?.x ?? at![0], y: f.build.smithy?.y ?? at![1] }; first(f, `build:smithy:${lv + 1}`, 40 * (lv + 1), f.t); changed(f); return OK;
  }
  const f = farmOf(meta), lv = lvOf(f, b), why = buildBlock(meta, b), s = buildCost(b, lv, farmRanks(meta)); if (why || !s) return no(why || '다 지었어요.'); if (!lv && !at) return no('놓을 자리를 골라 주세요.');
  const r = pay(meta, f, s.tp, `build:${b}:${lv + 1}`); if (!r.ok) return r; f.wood -= s.wood; f.stone -= s.stone;
  f.build[b] = { lv: lv + 1, x: f.build[b]?.x ?? at![0], y: f.build[b]?.y ?? at![1] }; first(f, `build:${b}:${lv + 1}`, 40 * (lv + 1), f.t); return OK;
}

// ---------- 일꾼 ----------
/** Who works, and the friends' hands beside them. */
export function setCrewRaw(f: FarmSave, list: string[]) {
  const old = new Map(f.crew.map(w => [w.u, w])), r = PLAN.rest, all = [...new Set([...list, ...(f.guests ?? []).map(g => g.u)])];
  f.crew = all.map((u, i) => old.get(u) ?? { u, e: 100, x: r.x + (i % r.w), y: r.y + 1, k: { j: 'idle' as const, x: r.x + (i % r.w), y: r.y + 1, a: f.t, m: f.t, e: f.t + 1000 * (i + 1) } });
}
/** The box and the friends' hands, by uid. */
export const crewBox = (meta: Meta): Map<string, Mon> => { const b = new Map((meta.storage?.mons ?? []).map(m => [m.uid, m])); for (const g of meta.farm?.guests ?? []) b.set(g.u, guestMon(g)); return b; };
/** My own workers (the friends' hands take no place). */
export const ownCrew = (f: FarmSave) => f.crew.filter(w => !f.guests?.some(g => g.u === w.u));
/** Put these Pokemon to work (box Pokemon; a barn one leaves the barn). */
export function setCrew(meta: Meta, uids: string[]): Did {
  const f = farmOf(meta), max = crewMax(f, farmRanks(meta)), box = new Set((meta.storage?.mons ?? []).filter(m => !m.trialDay).map(m => m.uid)), list = [...new Set(uids)].filter(u => box.has(u));
  if (list.length > max) return no(`일꾼은 ${max}마리까지예요.`);
  if (f.lent && list.includes(f.lent.u)) return no('친구 농장에 일손으로 가 있는 포켓몬이에요.');
  for (const m of meta.storage?.mons ?? []) if (list.includes(m.uid) && !f.crew.some(w => w.u === m.uid) && !m.diary?.some(e => e.k === 'home')) noteDiary(m, 'home');
  f.act = Math.max(f.act ?? 0, f.t); setCrewRaw(f, list);
  f.barn = f.barn.filter(b => !list.includes(b.u)); return OK;
}
export function setBarn(meta: Meta, uids: string[]): Did {
  const f = farmOf(meta), max = barnMax(f), mons = new Map((meta.storage?.mons ?? []).map(m => [m.uid, m])); const list = [...new Set(uids)].filter(u => { const m = mons.get(u); return m && giveOf(m); });
  if (list.length > max) return no(`축사에는 ${max}마리까지예요.`); f.barn = list.map(u => f.barn.find(b => b.u === u) ?? { u, d: dayOf(f.t) }); f.crew = f.crew.filter(w => !list.includes(w.u)); return OK;
}
/** A Pokemon leaves the box (ranch, trade): it leaves the farm too. */
export function leaveFarm(meta: Meta, u: string) { const f = meta.farm; if (!f) return; f.crew = f.crew.filter(w => w.u !== u); f.barn = f.barn.filter(b => b.u !== u); delete f.cfg.crew[u]; }
export const FODDER = 3;
export function makeFodder(f: FarmSave, n: number): Did { const got = Math.min(n, countKey(f.farm, 'wheat')); if (got < 1) return no('밀이 없어요.'); take(f.farm, 'wheat', got); f.fodder += got * FODDER; return OK; }

// ---------- goods ----------
export function callPelipper(meta: Meta): Did { const f = farmOf(meta), o: Ran = { tp: 0, spent: 0, picked: 0, wilt: 0 }, tr = ship(f, f.t, envOf(meta, f), o, `call:${f.t}`); if (!tr) return no('출하 창고가 비어 있어요.'); settle(meta, f, o); return OK; }
/** Move goods between the two stores by hand. */
export function moveGoods(f: FarmSave, k: string, n: number, to: 'farm' | 'ship'): number { const a = to === 'ship' ? f.farm : f.ship, b = to === 'ship' ? f.ship : f.farm, q = Math.min(n, capRoom(f, to)), l = take(a, k, q); for (const [born, m] of l) put(b, k, m, b.clock - (a.clock - born)); return sum(l); }
export function toCellar(f: FarmSave, g: GoodId, s: Grade, n: number): Did { if (f.cellar.length >= cellarMax(f)) return no('숙성고가 가득 찼어요.'); const got = sum(take(f.farm, lotKey(g, s), Math.min(12, n))); if (!got) return no('넣을 것이 없어요.'); f.cellar.push({ g, s, n: got, t: f.t }); return OK; }
export function fromCellar(f: FarmSave, i: number): [GoodId, Grade, number] | null { const a = f.cellar[i]; if (!a) return null; f.cellar.splice(i, 1); const s = agedGrade(a.g, a.s, a.t, f.t); put(f.farm, lotKey(a.g, s), a.n); if (s > a.s) gainXp(f, 3 * a.n * (s - a.s), f.t); return [a.g, s, a.n]; }
export function feed(f: FarmSave, g: GoodId, n: number): number { const m = sum(take(f.farm, g, n)); f.bowl += m; return m; }

// ---------- settings ----------
/** After any change of the settings: the rules are judged again and idle workers look up at once. */
export function changed(f: FarmSave) { f.act = Math.max(f.act ?? 0, f.t); judge(f, f.t); for (const w of f.crew) if (w.k.j === 'idle' || w.k.j === 'gather') w.k.e = Math.max(w.k.m, f.t); }
export const linesFor = (f: FarmSave, z: ZoneId) => (f.cfg.lines[z] ??= Array.from({ length: ZONE_LINES }, newLine));
export const newCraft = (p: ProductId): FarmCfg['craft'][number] => ({ p, goal: { k: 'stock', n: 20 }, to: 'farm', on: true, from: RECIPES[p].from[0] });
export const craftMax = (meta: Meta) => craftLines(farmOf(meta), farmRanks(meta));
export type { Job }; export { BUILD_IDS, HOUR };
