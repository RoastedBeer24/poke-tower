// 작업 현황 · 한 번에 다시 돌리기 (owner's pick 21, 2026-12): the three things that run in real time (파견 원정, the farm's
// 가공기, the private smithy's 제련로) on one page, and one button that takes what is done and starts the same again.
// What a finished batch was is kept where it is collected (home.ts `redo`, forge.ts `resmelt`), because the farm and the
// smithy take finished batches out by themselves.
import type { Meta } from './types';
import { homeOf, collectBatches, startBatch, machineSlots, farmSkills, GOOD_NAME, RECIPES, type GoodId, type Redo } from './home';
import { forgeOf, collectSmelt, startSmelt, smeltBlock, smeltSlots, ORES, BAR_OF } from './forge';
import { PLACES, activeTrips, readyTrips, resendTrip, haulText } from './expedition';

/** The 가공기 setups that fit the free slots (the newest ones). */
export function redoBatches(meta: Meta, now = Date.now()): Redo[] {
  const h = homeOf(meta), free = machineSlots(h.level, farmSkills(meta)) - (h.machines ?? []).filter(b => b.end > now).length;
  return free > 0 ? (h.redo ?? []).slice(-free) : [];
}
export function redoSmelts(meta: Meta, now = Date.now()) {
  const f = forgeOf(meta), free = smeltSlots(meta) - (f.smelt ?? []).filter(b => b.end > now).length;
  return free > 0 ? (f.resmelt ?? []).slice(-free) : [];
}

export interface RerunResult { got: string[]; started: string[]; failed: string[] }
const none = (): RerunResult => ({ got: [], started: [], failed: [] });

/** Finished batches out (their setups are remembered). */
export function takeDone(meta: Meta, now = Date.now()): string[] {
  const got = Object.entries(collectBatches(homeOf(meta), now)).map(([g, n]) => `${GOOD_NAME[g as GoodId]} ${n}개`);
  for (const [o, n] of collectSmelt(meta, now)) got.push(`${ORES[o].name} ${n}개`);
  return got;
}
export function rerunBatches(meta: Meta, now = Date.now()): RerunResult {
  const r = none(), h = homeOf(meta);
  for (const x of redoBatches(meta, now)) {
    const ore = meta.works?.forge?.ore, burn = !!x.f && (ore?.coal ?? 0) > 0;
    const why = startBatch(h, x.p, x.g, now, farmSkills(meta), Math.random, burn);
    if (why) { r.failed.push(`${RECIPES[x.p].name}: ${why}`); continue; }
    if (burn) ore!.coal = ore!.coal! - 1;
    r.started.push(RECIPES[x.p].name);
  }
  return r;
}
export function rerunSmelts(meta: Meta, now = Date.now()): RerunResult {
  const r = none();
  for (const x of redoSmelts(meta, now)) {
    const why = smeltBlock(meta, x.metal, x.n), name = `${ORES[BAR_OF[x.metal]].name} ${x.n}개`;
    if (why || !startSmelt(meta, x.metal, x.n, now)) r.failed.push(`${name}: ${why ?? '넣을 수 없어요.'}`);
    else r.started.push(name);
  }
  return r;
}
export function rerunTrips(meta: Meta, now = Date.now()): RerunResult {
  const r = none();
  for (const t of readyTrips(meta, now)) {
    const x = resendTrip(meta, t.id, now);
    if (!x) continue;
    r.got.push(`${PLACES[t.place].name}: ${haulText(x.haul)}`);
    if (x.why) r.failed.push(`${PLACES[t.place].name}: ${x.why}`); else r.started.push(`${PLACES[t.place].name} ${t.h}시간`);
  }
  return r;
}
export type RerunPart = 'trips' | 'batches' | 'smelts';
/** One kind only: take what is done of it and start the same again. */
export function rerunPart(meta: Meta, part: RerunPart, now = Date.now()): RerunResult {
  if (part === 'trips') return rerunTrips(meta, now);
  const got = part === 'batches' ? Object.entries(collectBatches(homeOf(meta), now)).map(([g, n]) => `${GOOD_NAME[g as GoodId]} ${n}개`) : collectSmelt(meta, now).map(([o, n]) => `${ORES[o].name} ${n}개`);
  const r = part === 'batches' ? rerunBatches(meta, now) : rerunSmelts(meta, now);
  return { ...r, got: [...got, ...r.got] };
}
/** How many things of one kind wait. */
export const waitingPart = (meta: Meta, part: RerunPart, now = Date.now()) => part === 'trips' ? readyTrips(meta, now).length
  : part === 'batches' ? (meta.home ? redoBatches(meta, now).length + (meta.home.machines ?? []).filter(b => b.end <= now).length : 0)
  : meta.works?.forge ? redoSmelts(meta, now).length + (meta.works.forge.smelt ?? []).filter(b => b.end <= now).length : 0;
/** Take everything that is done and start the same again. */
export function rerunAll(meta: Meta, now = Date.now()): RerunResult {
  const got = takeDone(meta, now), parts = [rerunTrips(meta, now), rerunBatches(meta, now), rerunSmelts(meta, now)];
  return { got: [...got, ...parts.flatMap(p => p.got)], started: parts.flatMap(p => p.started), failed: parts.flatMap(p => p.failed) };
}
/** How many things wait for the button (the app's badge). */
export const waiting = (meta: Meta, now = Date.now()) =>
  readyTrips(meta, now).length + (meta.home ? redoBatches(meta, now).length + (meta.home.machines ?? []).filter(b => b.end <= now).length : 0)
  + (meta.works?.forge ? redoSmelts(meta, now).length + (meta.works.forge.smelt ?? []).filter(b => b.end <= now).length : 0);
export const running = (meta: Meta, now = Date.now()) =>
  activeTrips(meta).filter(t => t.start + t.h * 3600_000 > now).length + (meta.home?.machines ?? []).filter(b => b.end > now).length + (meta.works?.forge?.smelt ?? []).filter(b => b.end > now).length;
