// 작업 현황 · 한 번에 다시 돌리기 (owner's pick 21, 2026-12): the things that run in real time and wait to be taken (파견 원정, the private
// smithy's 제련로; the farm's own lines go round by themselves) on one page, and one button that takes what is done and starts the same again.
// What a finished batch was is kept where it is collected (forge.ts `resmelt`), because the smithy takes finished batches out by itself.
import type { Meta } from './types';
import { forgeOf, collectSmelt, startSmelt, smeltBlock, smeltSlots, ORES, BAR_OF } from './forge';
import { PLACES, activeTrips, readyTrips, resendTrip, haulText } from './expedition';

export function redoSmelts(meta: Meta, now = Date.now()) {
  const f = forgeOf(meta), free = smeltSlots(meta) - (f.smelt ?? []).filter(b => b.end > now).length;
  return free > 0 ? (f.resmelt ?? []).slice(-free) : [];
}

export interface RerunResult { got: string[]; started: string[]; failed: string[] }
const none = (): RerunResult => ({ got: [], started: [], failed: [] });

/** Finished batches out (their setups are remembered). */
export function takeDone(meta: Meta, now = Date.now()): string[] {
  return collectSmelt(meta, now).map(([o, n]) => `${ORES[o].name} ${n}개`);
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
export type RerunPart = 'trips' | 'smelts';
/** One kind only: take what is done of it and start the same again. */
export function rerunPart(meta: Meta, part: RerunPart, now = Date.now()): RerunResult {
  if (part === 'trips') return rerunTrips(meta, now);
  const got = takeDone(meta, now), r = rerunSmelts(meta, now);
  return { ...r, got: [...got, ...r.got] };
}
/** How many things of one kind wait. */
export const waitingPart = (meta: Meta, part: RerunPart, now = Date.now()) => part === 'trips' ? readyTrips(meta, now).length
  : meta.works?.forge ? redoSmelts(meta, now).length + (meta.works.forge.smelt ?? []).filter(b => b.end <= now).length : 0;
/** Take everything that is done and start the same again. */
export function rerunAll(meta: Meta, now = Date.now()): RerunResult {
  const got = takeDone(meta, now), parts = [rerunTrips(meta, now), rerunSmelts(meta, now)];
  return { got: [...got, ...parts.flatMap(p => p.got)], started: parts.flatMap(p => p.started), failed: parts.flatMap(p => p.failed) };
}
/** How many things wait for the button (the app's badge). */
export const waiting = (meta: Meta, now = Date.now()) =>
  readyTrips(meta, now).length
  + (meta.works?.forge ? redoSmelts(meta, now).length + (meta.works.forge.smelt ?? []).filter(b => b.end <= now).length : 0);
export const running = (meta: Meta, now = Date.now()) =>
  activeTrips(meta).filter(t => t.start + t.h * 3600_000 > now).length + (meta.works?.forge?.smelt ?? []).filter(b => b.end > now).length;
