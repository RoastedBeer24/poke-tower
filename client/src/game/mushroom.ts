// 버섯 재배장 (owner's pick 10, 2026-12): a sunless farm building (homeLots.ts 'mush', Emerald's Glass Workshop on Route 113) with
// logs that bear mushrooms again and again. No sun, no seasons, no watering: the room's HUMIDITY is what counts. It dries out by
// itself (slower on rain / snow days); 분무 raises it, 환기 lowers it. Each kind grows at full speed inside its own band, at half
// speed a little outside it and stops beyond. A log takes one of the farm's own mushroom seeds and bears FLUSHES times.
// Two box Pokemon that carry spores (Paras, Shroomish, Foongus... lines) may look after the room: better stars, and now and then
// they leave a spore (Scarlet / Violet's materials) that makes a log's next picking a gold one.
// Time is settled on a fixed 10-minute grid, so however often (or on whichever device) it is settled the result is the same.
// home.ts and this file import each other: nothing of home.ts may be read while this file loads.
import { noteUse } from './stats';
import type { Meta, Mon } from './types';
import { species } from './dex';
import { addLog, EXTRA_TEXT } from './farmLog';
import { CROPS, bagCount, bagTake, dayOf, farmLevel, homeOf, pay, tick, weatherOfDay, type Buy, type GoodId, type HomeSave } from './home';
import { leaveBarn } from './barn';

export const MUSHROOM_HOUSES = [
  { name: '', price: 0, level: 0, logs: 0 },
  { name: '버섯 재배장', price: 24000, level: 6, logs: 4 },
  { name: '큰 버섯 재배장', price: 48000, level: 11, logs: 8 },
];
export type ShroomId = 'mushroom' | 'bigmushroom' | 'balm';
export type SporeId = 'shroomspore' | 'foongspore';
/** Hours a picking takes, its humidity band (%), how many it gives. */
export const SHROOMS: Record<ShroomId, { hours: number; band: [number, number]; n: number }> = {
  mushroom: { hours: 3, band: [35, 65], n: 3 },
  bigmushroom: { hours: 7, band: [55, 80], n: 1 },
  balm: { hours: 16, band: [75, 95], n: 1 },
};
export const SHROOM_IDS = Object.keys(SHROOMS) as ShroomId[];
/** Pickings a log gives before it is used up. */
export const FLUSHES = 4;
export const KEEPERS = 2;
/** Outside the band by up to this much it still grows, at half speed. */
export const NEAR = 12;
export const HUM_START = 50, MIST = 10;
/** What the room loses in an hour: a dry day, a rain / snow day. */
export const DRY_HOUR = 2.4, WET_HOUR = 1;
export const CELL = 10 * 60_000;
const REPLAY = 21 * 86400_000;
export interface ShroomLog { id: string; c: ShroomId; /** grown (ms) towards the next picking */ g: number; /** pickings taken */ n: number; /** a spore was scattered: the next picking is a gold one */ sp?: 1; /** the last picking (homeSync.ts) */ last?: { g: GoodId; n: number } }

const SPORE_OF: [string[], SporeId | null][] = [
  [['shroomish', 'breloom'], 'shroomspore'], [['foongus', 'amoonguss'], 'foongspore'],
  [['paras', 'parasect', 'morelull', 'shiinotic', 'toedscool', 'toedscruel', 'brutebonnet'], null],
];
/** Whether it may look after the room (null = no); the spore it leaves ('any' = either). */
export function keeperOf(m: Pick<Mon, 'species'>): SporeId | 'any' | null {
  const id = species(m.species).baseSpecies?.toLowerCase().replace(/[^a-z]/g, '') ?? m.species;
  const e = SPORE_OF.find(([l]) => l.includes(id));
  return e ? e[1] ?? 'any' : null;
}
export const mushLevel = (h: HomeSave) => Math.min(MUSHROOM_HOUSES.length - 1, Math.max(0, h.mush ?? 0));
export const mushSlots = (h: HomeSave) => MUSHROOM_HOUSES[mushLevel(h)]!.logs;
export const keepersOf = (meta: Meta): Mon[] => { const l = homeOf(meta).mushMons ?? []; return (meta.storage?.mons ?? []).filter(m => l.includes(m.uid)); };
/** The logs, one entry per place (null = empty). */
export function logsIn(h: HomeSave): (ShroomLog | null)[] {
  const n = mushSlots(h), out = (h.logs ?? []).slice(0, n);
  while (out.length < n) out.push(null);
  return out;
}
export const needMs = (c: ShroomId) => SHROOMS[c].hours * 3600_000;
/** A log's picture in the room (tools/pixtown/rooms/home_mush.mjs → chars/<it>.png): empty, sprouting, half grown, ripe; `s` = a spore was scattered. */
export const logPic = (l: Pick<ShroomLog, 'c' | 'g' | 'sp'> | null): string => (l ? `mush_${l.c}_${l.g >= needMs(l.c) ? 3 : l.g >= needMs(l.c) * 0.4 ? 2 : 1}${l.sp ? 's' : ''}` : 'mush_log');
export const logReady = (l: ShroomLog | null) => !!l && l.g >= needMs(l.c);
/** Growth speed at a humidity: 1 in the band, 0.5 near it, 0 beyond. */
export function growthAt(c: ShroomId, w: number): 0 | 0.5 | 1 {
  const [a, b] = SHROOMS[c].band;
  return w >= a && w <= b ? 1 : w >= a - NEAR && w <= b + NEAR ? 0.5 : 0;
}
export const humidity = (h: HomeSave) => h.hum?.w ?? HUM_START;

export function buyMush(meta: Meta): Buy {
  const h = homeOf(meta), next = MUSHROOM_HOUSES[mushLevel(h) + 1];
  if (!next) return { ok: false, why: '더 늘릴 수 없어요.' };
  if (farmLevel(h.xp) < next.level) return { ok: false, why: `농사 레벨 ${next.level}부터 지을 수 있어요.` };
  const r = pay(meta, next.price);
  if (r.ok) { h.mush = mushLevel(h) + 1; h.hum ??= { w: HUM_START, at: Math.floor(Date.now() / CELL) * CELL }; }
  return r;
}
/** The room up to `now`: it dries out cell by cell and every log grows by its humidity. `spore` = 포자 on the farm (15% faster). */
export function settleMush(h: HomeSave, now: number, spore = 0) {
  if (!mushLevel(h)) return;
  const end = Math.floor(now / CELL) * CELL, u = (h.hum ??= { w: HUM_START, at: end });
  if (u.at >= end) return;
  let t = Math.max(u.at, end - REPLAY), w = u.w, day = -1, wet = false;
  const k = (CELL * (spore ? 1.15 : 1)), logs = (h.logs ?? []).filter((l): l is ShroomLog => !!l);
  for (; t < end; t += CELL) {
    if (dayOf(t) !== day) { day = dayOf(t); wet = !!weatherOfDay(day); }
    for (const l of logs) l.g = Math.min(needMs(l.c), l.g + k * growthAt(l.c, w));
    w = Math.max(0, w - (wet ? WET_HOUR : DRY_HOUR) / 6);
    if (!w) break;   // bone dry: nothing more happens
  }
  h.hum = { w: Math.round(w * 1000) / 1000, at: end };
}
/** 분무 (+MIST) or 환기 (-MIST). Returns the humidity. */
export function mist(meta: Meta, up: boolean, now = Date.now()): number {
  const h = homeOf(meta);
  tick(meta, now);
  h.hum = { w: Math.max(0, Math.min(100, humidity(h) + (up ? MIST : -MIST))), at: h.hum?.at ?? Math.floor(now / CELL) * CELL };
  return h.hum.w;
}
export const seedsOf = (h: HomeSave, c: ShroomId) => bagCount(h, `seed:${c}`) + (h.seeds[c] ?? 0);
/** Put a seed into an empty log's place. Returns why not, or ''. */
export function plantLog(meta: Meta, i: number, c: ShroomId, now = Date.now()): string {
  const h = homeOf(meta), l = logsIn(h);
  if (i < 0 || i >= l.length) return '자리가 없어요.';
  if (l[i]) return '이미 버섯이 자라고 있어요.';
  if (farmLevel(h.xp) < CROPS[c].level) return `농사 레벨 ${CROPS[c].level}부터 기를 수 있어요.`;
  if (seedsOf(h, c) < 1) return `${CROPS[c].name} 씨앗이 없어요. 원예 노점이나 「씨앗」 탭에서 살 수 있어요.`;
  tick(meta, now);
  if ((h.seeds[c] ?? 0) > 0) { h.seeds[c] = h.seeds[c]! - 1; if (!h.seeds[c]) delete h.seeds[c]; } else bagTake(h, `seed:${c}`, 1);
  l[i] = { id: now.toString(36) + Math.floor(Math.random() * 46656).toString(36), c, g: 0, n: 0 };
  h.logs = l;
  return '';
}
export interface Picked { g: ShroomId; n: number; star: 0 | 1 | 2; spore?: SporeId; over: boolean; lvUp: boolean }
/** [silver, gold] odds of a picking: the farm level and each keeper. */
export const shroomOdds = (h: HomeSave, keepers: number): [number, number] => { const lv = Math.min(20, farmLevel(h.xp)); return [0.1 + 0.008 * lv + 0.1 * keepers, 0.02 + 0.005 * lv + 0.05 * keepers]; };
export const SPORE_CHANCE = 0.12;
/** Pick a ready log into the shed. */
export function pickLog(meta: Meta, i: number, r: () => number = Math.random): Picked | null {
  const h = homeOf(meta), l = logsIn(h), x = l[i];
  if (!x || !logReady(x)) return null;
  const keep = keepersOf(meta), [sv, gd] = shroomOdds(h, keep.length), q = r();
  const star = x.sp ? 2 : q < gd ? 2 : q < gd + sv ? 1 : 0, n = SHROOMS[x.c].n + (x.sp ? 1 : 0), lv = farmLevel(h.xp);
  h.goods[x.c] = (h.goods[x.c] ?? 0) + n;
  if (star) { const st = ((h.stars ??= {})[x.c] ??= [0, 0]); st[star - 1] += n; }
  let spore: SporeId | undefined;
  for (const m of keep) if (!spore && r() < SPORE_CHANCE) { const k = keeperOf(m); spore = k === 'any' || !k ? (r() < 0.5 ? 'shroomspore' : 'foongspore') : k; }
  if (spore) h.goods[spore] = (h.goods[spore] ?? 0) + 1;
  h.xp += Math.max(1, Math.round(CROPS[x.c].xp / 2));
  noteUse(meta, 'mush');
  const done = x.n + 1;
  // A used-up log leaves its place with its last picking noted: the same picking on two devices counts once.
  h.logs = l;
  if (done >= FLUSHES) { l[i] = null; h.logDone = [...(h.logDone ?? []), { id: x.id, g: x.c, n }].slice(-16); }
  else l[i] = { id: x.id, c: x.c, g: 0, n: done, last: { g: x.c, n } };
  return { g: x.c, n, star: star as 0 | 1 | 2, ...(spore ? { spore } : {}), over: done >= FLUSHES, lvUp: farmLevel(h.xp) > lv };
}
/** Scatter a spore on a log: its next picking is a gold one and one more. Returns why not, or ''. */
export function sporeLog(meta: Meta, i: number, s: SporeId): string {
  const h = homeOf(meta), l = logsIn(h), x = l[i];
  if (!x) return '버섯이 없는 자리예요.';
  if (x.sp) return '이미 포자를 뿌렸어요.';
  if ((h.goods[s] ?? 0) < 1) return '포자가 없어요.';
  h.goods[s] = h.goods[s]! - 1;
  if (!h.goods[s]) delete h.goods[s];
  l[i] = { ...x, sp: 1 };
  h.logs = l;
  return '';
}
/** Throw a log out (its seed is lost). */
export function dropLog(meta: Meta, i: number) { const h = homeOf(meta), l = logsIn(h); l[i] = null; h.logs = l; }
/** Who looks after the room (one home each). Returns why not, or ''. */
export function setKeepers(meta: Meta, uids: string[], now = Date.now()): string {
  const h = homeOf(meta), ok = new Set((meta.storage?.mons ?? []).filter(m => !m.trialDay && keeperOf(m)).map(m => m.uid));
  if (!mushLevel(h)) return '먼저 버섯 재배장을 지으세요.';
  const want = [...new Set(uids)].filter(u => ok.has(u));
  if (want.length > KEEPERS) return `버섯지기는 ${KEEPERS}마리까지예요.`;
  tick(meta, now);
  for (const u of want) leaveBarn(h, u);
  h.pets = h.pets.filter(u => !want.includes(u));
  h.mushMons = want;
  return '';
}
export const leaveMush = (h: HomeSave, uid: string) => { if (h.mushMons?.includes(uid)) h.mushMons = h.mushMons.filter(u => u !== uid); };
export const mushReady = (h: HomeSave) => logsIn(h).filter(logReady).length;

/** homeSync.ts: place by place, the log further on stays (more pickings, then more grown); a picking both copies made counts once;
 *  a log planted in the same place on both: the newer copy's, the other's seed back. */
export function fixMushMerge(h: HomeSave, a: HomeSave, b: HomeSave, o: HomeSave | undefined, aNewer: boolean, take: (g: string, n: number) => void, seedBack: (c: string) => void) {
  const n = MUSHROOM_HOUSES[Math.max(mushLevel(a), mushLevel(b))]!.logs;
  if (!n) return;
  const doneA = a.logDone ?? [], doneB = b.logDone ?? [], had = new Set((o?.logDone ?? []).map(x => x.id));
  const gone = new Set([...doneA, ...doneB].map(x => x.id)), out: (ShroomLog | null)[] = [];
  // the last picking of a log on both
  for (const x of doneA) { const y = doneB.find(z => z.id === x.id); if (y && !had.has(x.id)) take(x.g, Math.min(x.n, y.n)); }
  for (let i = 0; i < n; i++) {
    const x = a.logs?.[i] ?? null, y = b.logs?.[i] ?? null, z = o?.logs?.[i] ?? null;
    const dx = x && !gone.has(x.id) ? x : null, dy = y && !gone.has(y.id) ? y : null;
    if (x && y && x.id === y.id) {
      const n0 = z?.id === x.id ? z.n : 0, both = Math.min(x.n, y.n) - n0;
      if (both > 0) take(x.last?.g ?? x.c, both * Math.min(x.last?.n ?? 1, y.last?.n ?? 1));
      out.push(!dx ? null : x.n !== y.n ? (x.n > y.n ? x : y) : { ...(x.g >= y.g ? x : y), ...(x.sp && y.sp ? { sp: 1 as const } : {}) });
      continue;
    }
    // thrown out or used up on one copy, untouched on the other
    if (!dx !== !dy) { const l = (dx ?? dy)!; out.push(z?.id === l.id ? null : l); continue; }
    if (!dx || !dy) { out.push(null); continue; }
    const [win, lose] = z?.id === dx.id ? [dy, dx] : z?.id === dy.id ? [dx, dy] : aNewer ? [dx, dy] : [dy, dx];
    if (z?.id !== lose.id) seedBack(lose.c);
    out.push(win);
  }
  h.logs = out;
  const all = new Map([...doneA, ...doneB].map(x => [x.id, x]));
  if (all.size) h.logDone = [...all.values()].slice(-16); else delete h.logDone;
}
EXTRA_TEXT.mush = e => `버섯 재배장에서 버섯 ${e.n ?? 0}개를 거뒀다.`;
export const noteMush = (h: HomeSave, n: number, now = Date.now()) => addLog(h, { id: `mush:${dayOf(now)}`, t: now, k: 'mush', n });
