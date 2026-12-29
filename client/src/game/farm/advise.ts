// 기본 상담 (no API): looks at the farm, says what holds it back and offers plans, each tried out beforehand on a copy of the farm (farm.ts foresee), so what a plan promises is what the same engine worked out.
import type { Meta } from '../types';
import { eul, iga } from '../battle/josa';
import { CROPS, CROP_IDS, DAY, PRICE, RECIPES, SEASON_KO, dayOf, inSeason, seasonOfDay, weatherOfDay, type CropId, type GoodId, type ProductId } from '../home';
import { BUILDS, ZONES, barnMax, capOf, crewMax, levelOfXp, linesOf, lvOf, openZones, zoneName } from './build';
import { GROW, MUSHY, eventOf, lineAt, seedCost, under, type Env } from './engine';
import { buildBlock, craftMax, envOf, farmOf, farmRanks, foresee } from './farm';
import { countAll, countGood, lifeOf } from './goods';
import { marketOf } from './ship';
import { applyCfg, cleanOrder, type Order } from './orders';
import type { BuildId, FarmCfg, FarmSave, Job, ZoneId } from './types';
import { JOBS, JOB_IDS } from './work';

export type Aim = 'tp' | 'cook' | 'xp' | 'easy';
export const AIMS: Record<Aim, { ko: string; what: string }> = {
  tp: { ko: 'TP 벌기', what: '지금 계절과 시세에서 가장 많이 남는 구성' },
  cook: { ko: '재료 모으기', what: '요리와 가공에 쓸 재료를 골고루 쌓는 구성' },
  xp: { ko: '레벨 올리기', what: '농사 경험치를 많이 얻는 구성' },
  easy: { ko: '손 안 가게', what: '계절이 바뀌어도 알아서 돌아가는 구성' },
};
/** What a run of the farm came to, a day. */
export interface Outcome { tp: number; spent: number; net: number; xp: number; picked: number; wilt: number; got: Partial<Record<GoodId, number>> }
export const TRY_DAYS = 3;
/** The farm run ahead `days` with these settings. Selling is counted by what reached the stores too, so a farm that keeps everything is not worth nothing. */
export function outcome(f: FarmSave, env: Env, cfg?: FarmCfg, days = TRY_DAYS): Outcome {
  const had = stockWorth(f), r = foresee(f, { ...env, purse: 1e9 }, days * DAY, cfg), g = r.f, got: Outcome['got'] = {}; let wilt = 0;
  for (const s of g.days) if (s.d >= dayOf(f.t)) { for (const k in s.got) got[k as GoodId] = (got[k as GoodId] ?? 0) + s.got[k as GoodId]!; }
  for (const s of f.days) if (s.d >= dayOf(f.t)) for (const k in s.got) got[k as GoodId]! -= s.got[k as GoodId]!;
  wilt = r.ran.wilt; const d = (n: number) => Math.round(n / days), kept = (stockWorth(g) - had) * 0.8;
  for (const k in got) got[k as GoodId] = Math.round(got[k as GoodId]! / days * 10) / 10;
  return { tp: d(r.ran.tp), spent: d(r.ran.spent), net: d(r.ran.tp - r.ran.spent + kept), xp: d(g.xp - f.xp), picked: d(r.ran.picked), wilt: d(wilt), got };
}
function stockWorth(f: FarmSave) { let n = 0; for (const s of [f.farm, f.ship]) for (const k in s.lots) for (const l of s.lots[k]!) n += PRICE[k.split('+')[0] as GoodId] * l[1]; return n; }

/** A crop's own worth: TP a cell and hour of land, and TP a minute of work, at today's price. */
export function cropWorth(c: CropId, z: ZoneId, day: number, seed: number): { land: number; work: number; xp: number } {
  const d = CROPS[c], sea = z === 'green' || inSeason(c, seasonOfDay(day)), sp = sea ? 1.25 : z === 'mush' ? 1.2 : 1, y = (d.yield[0] + d.yield[1]) / 2 + (sea ? 0.4 : 0);
  const rounds = d.regrow ? 6 : 1, hours = ((d.hours + (rounds - 1) * (d.regrow ?? 0)) * GROW) / sp + rounds * 1.2, mins = 5.5 + 2.8 + rounds * (3 + 1) + (2.5 * (d.regrow ? 2 + rounds : 3)), tp = y * rounds * PRICE[c] * marketOf(c, day) * 1.08 - seed;
  return { land: tp / hours, work: tp / mins, xp: (d.xp * 0.75 * rounds) / hours };
}

export interface Tip { id: string; bad: 0 | 1 | 2; text: string; orders?: Order[]; go?: 'crew' | 'build' | 'seeds' | 'lines' | 'ship' | 'barn' }
/** What holds the farm back now, worst first. */
export function diagnose(meta: Meta): Tip[] {
  const f = farmOf(meta), env = envOf(meta, f), sk = farmRanks(meta), out: Tip[] = [], day = dayOf(f.t), sea = seasonOfDay(day);
  const add = (id: string, bad: Tip['bad'], text: string, more: Partial<Tip> = {}) => out.push({ id, bad, text, ...more });
  if (!f.crew.length) { add('nobody', 2, '일꾼이 없어요. 포켓몬을 배치해야 농사가 시작돼요.', { go: 'crew' }); return out; }
  const free = crewMax(f, sk) - f.crew.length; if (free > 0) add('room', 1, `일꾼 자리가 ${free}칸 남았어요.`, { go: 'crew' });
  const zones = openZones(f), idle: [ZoneId, number[]][] = []; let on = 0;
  for (const z of zones) { const l: number[] = []; for (let i = 0; i < linesOf(f, z); i++) if (lineAt(f.cfg, z, i).c.length) on++; else l.push(i); if (l.length) idle.push([z, l]); }
  if (idle.length) add('bare', on ? 1 : 2, `아무것도 심지 않는 라인이 ${idle.reduce((a, x) => a + x[1].length, 0)}줄 있어요. (${idle.map(([z, l]) => `${zoneName(z)} ${l.length}줄`).join(', ')})`, { go: 'lines' });
  // the work nobody is good at
  const need = new Set<Job>(on ? ['till', 'sow', 'water', 'pick', 'carry'] : []); if (f.cfg.craft.some(c => c.on)) { need.add('fire'); need.add('craft'); } if (lvOf(f, 'barn') && f.barn.length) need.add('care'); if (lvOf(f, 'compost')) need.add('mix'); if (lvOf(f, 'power')) need.add('power');
  const miss = JOB_IDS.filter(j => need.has(j) && ![...env.who.values()].some(w => w.s[j] > 0));
  if (miss.length) { add('apt', 1, `${miss.map(j => JOBS[j].ko).join(', ')} 적성이 있는 일꾼이 없어요. 적성 없는 일은 아주 느려요.`, { go: 'crew' }); }
  // how things stand after two days as they are
  const o = outcome(f, env, undefined, 2);
  for (const s of ['farm', 'ship'] as const) if (countAll(f[s]) >= capOf(f, s) * 0.92) add(`full:${s}`, 2, `${s === 'farm' ? '농사' : '출하'} 창고가 거의 찼어요. 가득 차면 거두기를 멈춰요.`, s === 'farm' ? { orders: [{ k: 'ship', g: 'all', rule: { ...f.cfg.shipAll, m: 'over', keep: Math.min(10, f.cfg.shipAll.keep) } }] } : { orders: [{ k: 'pelipper' }] });
  if (o.wilt >= 4) add('wilt', 1, `이대로 두면 하루에 ${o.wilt}개쯤 시들어요. 남기는 수량을 줄이거나, 식히기 적성 포켓몬을 배치해 보세요.`, { go: 'ship' });
  const off = zones.flatMap(z => (under(z) ? [] : Array.from({ length: linesOf(f, z) }, (_, l) => [z, l, lineAt(f.cfg, z, l)] as const))).filter(([, , L]) => L.c.length && L.c.every(c => !c.startsWith('v:') && !inSeason(c as CropId, sea)));
  if (off.length) add('season', 1, `제철이 아닌 작물을 심는 라인이 ${off.length}줄 있어요. 지금은 ${SEASON_KO[sea]}이라 제철 작물이 25% 빨리 자라요.`, { go: 'lines' });
  const dry = zones.flatMap(z => Array.from({ length: linesOf(f, z) }, (_, l) => lineAt(f.cfg, z, l))).flatMap(L => (L.c.length && L.no === 'rest' ? L.c : [])).filter(c => !(f.seeds[c] ?? 0));
  if (dry.length || (f.cfg.budget === 0 && on > 0 && Object.values(f.seeds).reduce((a, n) => a! + n!, 0)! < on * 3)) add('seeds', 1, f.cfg.budget ? '씨앗이 떨어져 쉬는 라인이 있어요.' : '씨앗이 곧 떨어져요. 자동 구매 예산을 정해 두면 알아서 채워요.', f.cfg.budget ? { go: 'seeds' } : { orders: [{ k: 'budget', tp: 1000 * zones.length }] });
  if (f.bowl <= 2 && !f.cfg.food.some(g => countGood(f.farm, g) > 0)) add('bowl', 1, '먹이통이 비어 가요. 기운이 없으면 일하는 속도가 절반이 돼요.', { orders: [{ k: 'food', g: ['potato', 'leek', 'lettuce', 'mushroom', 'tomato', 'cucumber', 'onion'] }] });
  if (lvOf(f, 'barn') && f.barn.length < barnMax(f)) add('barn', 0, `축사 자리가 ${barnMax(f) - f.barn.length}칸 비어 있어요.`, { go: 'barn' });
  // what could be built or opened
  const lv = levelOfXp(f.xp), z = ZONES[f.zones]; if (z && lv >= z.level && (meta.tp ?? 0) >= z.price) add('zone', 0, `${f.zones + 1}구역을 열 수 있어요.`, { go: 'build', orders: [{ k: 'zone' }] });
  for (const b of ['dorm', 'kitchen', 'farm', 'ship', 'compost', 'mill', 'barn', 'cellar', 'mush', 'green', 'power'] as BuildId[]) if (!buildBlock(meta, b)) { add(`b:${b}`, 0, `${eul(BUILDS[b].name)} ${lvOf(f, b) ? '늘릴' : '지을'} 수 있어요. (${BUILDS[b].steps[lvOf(f, b)]!.what})`, { go: 'build' }); break; }
  for (let d = day + 1; d <= day + 2; d++) { const e = eventOf(d); if (e) { add(`ev:${e}`, 0, `${d === day + 1 ? '내일' : '모레'} ${e === 'dry' ? '가뭄이 와요. 물 주기가 바빠져요.' : e === 'storm' ? '폭풍이 지나간 뒤라 밭갈이가 오래 걸려요. 대신 나무가 더 나와요.' : '풍년이에요. 별이 붙은 작물이 더 나와요.'}`); break; } }
  if (weatherOfDay(day + 1) === 'rain') add('rain', 0, '내일은 비가 와요. 야외 밭은 물을 주지 않아도 돼요.');
  return out.sort((a, b) => b.bad - a.bad);
}

export interface Advice { aim: Aim; title: string; why: string[]; orders: Order[]; now: Outcome; then: Outcome }
/** Which crops suit an aim, best first, for a zone. */
function ranked(aim: Aim, z: ZoneId, day: number, sk: Record<string, number>, busy: boolean): CropId[] {
  const pool = CROP_IDS.filter(c => !CROPS[c].mutant && (z !== 'mush' || MUSHY.has(c)) && (z === 'mush' ? true : c !== 'balm' || inSeason(c, seasonOfDay(day)) || z === 'green'));
  const v = (c: CropId) => { const w = cropWorth(c, z, day, seedCost(c, sk)); return aim === 'xp' ? w.xp * 10 : aim === 'cook' ? (CROPS[c].berry ? 0.2 : 1) * Math.sqrt(Math.max(0.1, w.land)) * (inSeason(c, seasonOfDay(day)) ? 1.5 : 1) : busy ? w.work : w.land; };
  return pool.sort((a, b) => v(b) - v(a));
}
/** One plan for an aim: `busy` = hands are short (choose by work), `wide` = how many kinds share the land (much of one kind lowers its price). */
function planFor(meta: Meta, aim: Aim, busy: boolean, wide: number): Order[] {
  const f = farmOf(meta), sk = farmRanks(meta), day = dayOf(f.t), out: Order[] = []; let at = 0;
  for (const z of openZones(f)) {
    const list = ranked(aim, z, day, sk, busy), n = linesOf(f, z), used: CropId[] = []; const many = openZones(f).length >= 4; for (let l = 0; l < n; l++) { used.push(list[at % Math.min(wide, list.length)]!); if (!many || l % 2) at++; }   // a big farm: two lines of a kind side by side, easier to keep an eye on
    if (aim === 'easy') { const set = under(z) ? [list[0]!] : yearList(z, day, sk); out.push({ k: 'line', z, l: Array.from({ length: n }, (_, i) => i), set: { c: set, m: 'season', goal: { k: 'none' }, at: 'next', no: 'buy', off: 'swap', pick: 'ripe', to: 'farm', f: 'none' } }); continue; }
    for (const c of new Set(used)) { const l = used.flatMap((x, i) => (x === c ? [i] : [])); out.push({ k: 'line', z, l, set: { c: [c], m: 'fixed', goal: { k: 'none' }, at: 'next', no: 'buy', off: 'swap', pick: 'ripe', to: 'farm', f: aim === 'tp' && lvOf(f, 'compost') ? 'dear' : 'none' } }); }
  }
  const lines = craftMax(meta);
  if (lines) { const p = crafts(meta, out, aim).slice(0, lines); p.forEach((x, n) => out.push({ k: 'craft', n, set: { p: x, goal: aim === 'cook' ? { k: 'stock', n: 20 } : { k: 'none' }, on: true, to: 'farm' } })); }
  out.push({ k: 'budget', tp: Math.max(f.cfg.budget, Math.min(30_000, 1500 * openZones(f).length * (levelOfXp(f.xp) >= 10 ? 2 : 1))) });
  out.push({ k: 'ship', g: 'all', rule: { keep: aim === 'cook' ? 40 : aim === 'tp' ? 6 : 15, m: 'over', min: 1, s: [true, true, true, false] } });
  return out;
}
/** A crop for every season (`easy`): the best of each. */
function yearList(z: ZoneId, day: number, sk: Record<string, number>): CropId[] {
  const out: CropId[] = []; for (const s of ['spring', 'summer', 'autumn', 'winter'] as const) { let d = day; while (seasonOfDay(d) !== s && d < day + 366) d += 10; const c = CROP_IDS.filter(x => !CROPS[x].mutant && CROPS[x].seasons.includes(s)).sort((a, b) => cropWorth(b, z, d, seedCost(b, sk)).work - cropWorth(a, z, d, seedCost(a, sk)).work)[0]; if (c && !out.includes(c)) out.push(c); }
  return out;
}
/** What is worth making out of what these orders grow. */
function crafts(meta: Meta, orders: Order[], aim: Aim): ProductId[] {
  const f = farmOf(meta), have = new Set<GoodId>(orders.flatMap(o => (o.k === 'line' ? (o.set.c as GoodId[]) : []))); for (const g of envOf(meta, f).gives.values()) have.add(g); if (have.has('wheat') && lvOf(f, 'mill')) have.add('flour');
  const can = (Object.keys(RECIPES) as ProductId[]).filter(p => RECIPES[p].from.some(g => have.has(g) || countGood(f.farm, g) >= RECIPES[p].n * 3) && (!RECIPES[p].mill || lvOf(f, 'mill')));
  const gain = (p: ProductId) => (PRICE[p] - Math.min(...RECIPES[p].from.map(g => PRICE[g])) * RECIPES[p].n) / RECIPES[p].hours; return can.sort((a, b) => (aim === 'cook' ? 0 : gain(b) - gain(a)));
}
/** Only what an order changes: settings that already are so are left out (short to read, nothing said twice). */
export function news(cfg: FarmCfg, o: Order): Order[] {
  if (o.k === 'line') { const set = { ...o.set }; for (const k of Object.keys(set) as (keyof typeof set)[]) if (o.l.every(l => JSON.stringify(lineAt(cfg, o.z, l)[k]) === JSON.stringify(set[k]))) delete set[k]; return Object.keys(set).length ? [{ ...o, set }] : []; }
  return JSON.stringify(applyCfg(cfg, o)) === JSON.stringify(cfg) ? [] : [o];
}
const score = (aim: Aim, o: Outcome, now: Outcome) => (aim === 'xp' ? o.xp * 12 + o.net * 0.2 : aim === 'cook' ? Object.values(o.got).reduce((a, n) => a + Math.sqrt(Math.max(0, n ?? 0)), 0) * 100 + o.net * 0.1 : o.net) - Math.max(0, o.wilt - now.wilt) * 10;
/** 상담 on an aim: several ways to set the farm are run three days ahead and the best is offered. `tick` lets the screen breathe between them. */
export async function advise(meta: Meta, aim: Aim, tick: (done: number, all: number) => Promise<void> = async () => {}): Promise<Advice> {
  const f = structuredClone(farmOf(meta)), env = envOf(meta, farmOf(meta)), days = f.crew.length > 8 ? 2 : TRY_DAYS, now = outcome(f, env, undefined, days);
  const tries = aim === 'easy' ? [planFor(meta, aim, true, 1)] : [[true, 2], [false, 3], [true, 4], [false, 6]].map(([b, w]) => planFor(meta, aim, b as boolean, w as number));
  let best: { o: Order[]; r: Outcome } | null = null, n = 0;
  for (const t of tries) { await tick(n++, tries.length); const ok = t.map(o => cleanOrder(meta, o)).flatMap(x => ('ok' in x ? [x.ok] : [])).flatMap(o => news(f.cfg, o)), cfg = ok.reduce(applyCfg, f.cfg), r = outcome(f, env, cfg, days); if (!best || score(aim, r, now) > score(aim, best.r, now)) best = { o: ok, r }; }
  const b = best!, same = JSON.stringify(b.o.reduce(applyCfg, f.cfg)) === JSON.stringify(f.cfg);
  return { aim, title: AIMS[aim].ko, orders: same ? [] : b.o, now, then: b.r, why: reasons(meta, aim, b.o, now, b.r) };
}
function reasons(meta: Meta, aim: Aim, orders: Order[], now: Outcome, then: Outcome): string[] {
  const f = farmOf(meta), day = dayOf(f.t), sea = seasonOfDay(day), out: string[] = [], crops = [...new Set(orders.flatMap(o => (o.k === 'line' ? (o.set.c as CropId[]) : [])))];
  const inS = crops.filter(c => inSeason(c, sea)); if (inS.length && aim !== 'easy') out.push(`${iga(inS.map(c => CROPS[c].name).slice(0, 4).join(', '))} 지금 제철이라 빨리 자라고 더 많이 나와요.`);
  const up = crops.filter(c => marketOf(c, day) >= 1.1); if (up.length && aim === 'tp') out.push(`오늘 시세가 높은 작물: ${up.map(c => `${CROPS[c].name} ${Math.round(marketOf(c, day) * 100)}%`).join(', ')}`);
  if (crops.length > 2 && aim === 'tp') out.push('한 가지만 많이 팔면 값이 내려가서 몇 가지로 나눴어요.');
  if (aim === 'easy') out.push('계절마다 알맞은 작물을 목록에 넣어 두어, 계절이 바뀌면 알아서 갈아 심어요.');
  const soon = crops.filter(c => lifeOf(c) <= 72); if (soon.length) out.push(`${CROPS[soon[0]!].name}처럼 빨리 시드는 작물이 있어서 바로 팔도록 남기는 수량을 줄였어요.`);
  if (then.net < now.net && aim !== 'tp') out.push(`대신 하루 수입은 ${(now.net - then.net).toLocaleString()} TP쯤 줄어들어요.`);
  return out;
}
