// 축사 (owner's pick 18, 2026-12): a farm building (homeLots.ts 'barn', the Day Care's house) for box Pokemon that give
// produce (home.ts PET_GOODS): 4 places, 8 once enlarged, apart from the six farm Pokemon (they do no farm jobs). Every
// local day each one leaves its produce there until you gather it; a portion of 사료 (ground from the farm's wheat) eaten that
// day gives it a chance of silver / gold stars. Everything is seeded by the day and the Pokemon, so two devices settle a
// day the same way (homeSync.ts pays back what both gathered or both fed). home.ts tick calls barnDaily.
// home.ts and this file import each other: nothing of home.ts may be read while this file loads.
import { noteUse } from './stats';
import type { Meta, Mon } from './types';
import { Rng } from './rng';
import { species } from './dex';
import { addLog, EXTRA_TEXT } from './farmLog';
import { today } from './tp';
import { leaveMush } from './mushroom';
import { DAY, PET_GOODS, dayOf, farmLevel, haveGood, homeOf, pay, takeGood, tick, type AnimalGood, type Buy, type HomeSave } from './home';

export const BARNS = [
  { name: '', price: 0, level: 0, slots: 0 },
  { name: '축사', price: 20000, level: 5, slots: 4 },
  { name: '큰 축사', price: 50000, level: 10, slots: 8 },
];
/** Portions one wheat makes; a Pokemon eats one a day. */
export const FODDER_PER_WHEAT = 3;
/** Days of produce that pile up while nobody comes. */
export const BARN_DAYS = 7;
/** Produce waiting: ordinary, silver, gold. */
export interface BarnOut { g: AnimalGood; q: [number, number, number] }
export const barnLevel = (h: HomeSave) => Math.min(BARNS.length - 1, Math.max(0, h.barn ?? 0));
export const barnSlots = (h: HomeSave) => BARNS[barnLevel(h)]!.slots;

/** What a Pokemon gives in the barn (null = it has no place there; 물건줍기 finds things only on the farm). */
export function produceOf(m: Pick<Mon, 'species' | 'ability'>): AnimalGood | null {
  const id = species(m.species).baseSpecies?.toLowerCase().replace(/[^a-z]/g, '') ?? m.species;
  return PET_GOODS.find(g => g.species.includes(id) || (g.ability && m.ability === g.ability))?.good ?? null;
}
export const barnMons = (meta: Meta): Mon[] => { const l = homeOf(meta).barnMons ?? []; return (meta.storage?.mons ?? []).filter(m => l.includes(m.uid)).sort((a, b) => l.indexOf(a.uid) - l.indexOf(b.uid)); };

export function buyBarn(meta: Meta): Buy {
  const h = homeOf(meta), next = BARNS[barnLevel(h) + 1];
  if (!next) return { ok: false, why: '더 늘릴 수 없어요.' };
  if (farmLevel(h.xp) < next.level) return { ok: false, why: `농사 레벨 ${next.level}부터 지을 수 있어요.` };
  const r = pay(meta, next.price);
  if (r.ok) { h.barn = barnLevel(h) + 1; h.barnDay ??= today(); }
  return r;
}
/** What `uid` left goes to the shed. */
function gatherOne(h: HomeSave, uid: string): BarnOut | null {
  const o = h.barnOut?.[uid];
  if (!o) return null;
  delete h.barnOut![uid];
  if (!Object.keys(h.barnOut!).length) delete h.barnOut;
  const n = o.q[0] + o.q[1] + o.q[2];
  if (!n) return null;
  h.goods[o.g] = (h.goods[o.g] ?? 0) + n;
  if (o.q[1] || o.q[2]) { const st = ((h.stars ??= {})[o.g] ??= [0, 0]); st[0] += o.q[1]; st[1] += o.q[2]; }
  // Remembered for the merge: the same produce gathered on two devices counts once.
  (h.barnTook ??= {})[uid] = { d: h.barnDay ?? 0, g: o.g, n };
  return o;
}
/** Who lives in the barn; one that leaves drops what it had left into the shed. Returns why not, or ''. */
export function setBarn(meta: Meta, uids: string[], now = Date.now()): string {
  const h = homeOf(meta), mons = new Map((meta.storage?.mons ?? []).filter(m => !m.trialDay && produceOf(m)).map(m => [m.uid, m]));
  if (!barnLevel(h)) return '먼저 축사를 지으세요.';
  const want = [...new Set(uids)].filter(u => mons.has(u));
  if (want.length > barnSlots(h)) return `축사에는 ${barnSlots(h)}마리까지 들어가요.`;
  tick(meta, now);
  for (const u of h.barnMons ?? []) if (!want.includes(u)) leaveBarn(h, u);
  h.barnMons = want;
  for (const u of want) leaveMush(h, u);
  h.pets = h.pets.filter(u => !want.includes(u));   // one home each
  return '';
}
export function leaveBarn(h: HomeSave, uid: string) {
  if (!h.barnMons?.includes(uid)) return;
  gatherOne(h, uid);
  if (h.barnTook) delete h.barnTook[uid];
  h.barnMons = h.barnMons.filter(u => u !== uid);
}
/** Wheat (ordinary ones first) ground into fodder. Returns why not, or ''. */
export function makeFodder(meta: Meta, n: number): string {
  const h = homeOf(meta), k = Math.floor(n);
  if (k < 1) return '몇 개를 갈지 정해 주세요.';
  if (haveGood(h, 'wheat') < k) return '밀이 모자라요.';
  takeGood(h, 'wheat', k);
  h.fodder = (h.fodder ?? 0) + k * FODDER_PER_WHEAT;
  return '';
}
/** Chance of [silver, gold] produce for one that ate: a close friend (친밀도) gives better. */
export const starOddsOf = (m: Pick<Mon, 'friendship'>): [number, number] => { const f = Math.min(255, m.friendship ?? 70) / 255; return [0.3 + 0.2 * f, 0.08 + 0.17 * f]; };

/** Every local day since the last time (BARN_DAYS at most): each one eats a portion if there is any and leaves its produce. */
export function barnDaily(meta: Meta, h: HomeSave, now: number) {
  if (!barnLevel(h)) return;
  const d = dayOf(now), last = h.barnDay ?? d;
  h.barnDay = Math.max(last, d);
  if (d <= last) return;
  const mons = barnMons(meta);
  let made = 0;
  for (let day = Math.max(last + 1, d - BARN_DAYS + 1); day <= d; day++) {
    let ate = 0;
    for (const m of mons) {
      const g = produceOf(m)!, rng = new Rng(hash(`barn:${m.uid}:${day}`));
      const o = ((h.barnOut ??= {})[m.uid] ??= { g, q: [0, 0, 0] });
      const n = (m.friendship ?? 70) >= 200 && rng.chance(0.3) ? 2 : 1, r = rng.next(), [sv, gd] = starOddsOf(m);
      const fed = (h.fodder ?? 0) > 0;
      if (fed) { h.fodder = h.fodder! - 1; ate++; }
      if (o.q[0] + o.q[1] + o.q[2] >= BARN_DAYS * 2) continue;
      o.q[fed && r < gd ? 2 : fed && r < gd + sv ? 1 : 0] += n;
      made += n;
    }
    if (ate) (h.fed ??= {})[day] = ate;
  }
  if (h.fed) for (const k of Object.keys(h.fed)) if (Number(k) <= d - BARN_DAYS * 2) delete h.fed[Number(k)];
  if (made) addLog(h, { id: `barn:${d}`, t: Math.max(d * DAY, now), k: 'barn', n: made });
}
const hash = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };
/** How full the trough looks: 0 empty, 1 a little, 2 three days and more for whoever lives there. */
export const feedLevel = (h: HomeSave): 0 | 1 | 2 => { const f = h.fodder ?? 0; return f <= 0 ? 0 : f < Math.max(1, h.barnMons?.length ?? 0) * 3 ? 1 : 2; };
export const barnReady = (h: HomeSave) => Object.values(h.barnOut ?? {}).reduce((a, o) => a + o.q[0] + o.q[1] + o.q[2], 0);
/** Gather one's produce (or everybody's) into the shed: [good, ordinary, silver, gold] per kind. */
export function gatherBarn(meta: Meta, uid?: string): [AnimalGood, number, number, number][] {
  const h = homeOf(meta), out = new Map<AnimalGood, [number, number, number]>();
  for (const u of uid ? [uid] : Object.keys(h.barnOut ?? {})) {
    const o = gatherOne(h, u);
    if (!o) continue;
    const t = out.get(o.g) ?? [0, 0, 0];
    out.set(o.g, [t[0] + o.q[0], t[1] + o.q[1], t[2] + o.q[2]]);
  }
  noteUse(meta, 'barn', [...out.values()].reduce((a, q) => a + q[0] + q[1] + q[2], 0));
  return [...out].map(([g, q]) => [g, ...q]);
}
/** 쓰다듬기 in the barn: friendship once a day each (the farm Pokemon's own day mark). How many were glad. */
export function brushBarn(meta: Meta, uid?: string): number {
  const h = homeOf(meta), d = today();
  let n = 0;
  for (const m of barnMons(meta)) if ((!uid || m.uid === uid) && h.petDay[m.uid] !== d) { h.petDay[m.uid] = d; m.friendship = Math.min(255, (m.friendship ?? 70) + 3); n++; }
  return n;
}
EXTRA_TEXT.barn = e => `축사의 포켓몬들이 생산물 ${e.n ?? 0}개를 내놓았다.`;

/** homeSync.ts: what both copies settled or gathered since the base counts once. */
export function fixBarnMerge(h: HomeSave, a: HomeSave, b: HomeSave, o: HomeSave | undefined, take: (g: string, n: number) => void) {
  for (const [d, n] of Object.entries(a.fed ?? {})) { const m = b.fed?.[Number(d)]; if (m && !o?.fed?.[Number(d)]) h.fodder = (h.fodder ?? 0) + Math.min(n, m); }
  for (const [u, x] of Object.entries(a.barnTook ?? {})) {
    const y = b.barnTook?.[u], z = o?.barnTook?.[u];
    if (y && y.g === x.g && (!z || (x.d > z.d && y.d > z.d))) take(x.g, Math.min(x.n, y.n));
  }
  // Gathered on one copy since the base while the other (the winner of `barnOut`) still shows the very same pile.
  for (const u of Object.keys(h.barnOut ?? {})) {
    const p = o?.barnOut?.[u], q = h.barnOut![u]!;
    if (!p) continue;
    const took = [a, b].some(c => { const x = c.barnTook?.[u], z = o?.barnTook?.[u]; return x && (!z || x.d > z.d || x.n !== z.n) && !c.barnOut?.[u]; });
    if (took) { const left = q.q.map((n, i) => Math.max(0, n - p.q[i]!)) as [number, number, number]; if (left.some(Boolean)) q.q = left; else delete h.barnOut![u]; }
  }
  if (h.barnOut && !Object.keys(h.barnOut).length) delete h.barnOut;
}
