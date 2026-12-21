// 마이 하우스 in cloud saves (game/saveSync.ts): how two copies of `meta.home` played apart become one.
//
//  field     plot by plot: the copy whose plot has the later event (Plot.e: planted / watered / picked / pulled out)
//            wins; growth bookkeeping (g, u: brought up to date every minute) is no event, so a copy that only ticked
//            never undoes the other's planting or picking. Same event: the copy settled further.
//  machines  the 가공기's batches by key (Batch.id), from both copies, minus every batch either copy has taken
//            (`made`, merged as a set) or that was in the base and is gone from one copy.
//  afterwards (fixHomeMerge, on the merged save): what both copies did to the same thing counts once:
//            the same ripe crop picked on both (same PickRec) -> its goods and xp once; the same finished batch taken
//            on both -> its product once; a planting lost to the other copy's plot -> its seed back; the same house /
//            land / can / store / hive / greenhouse upgrade bought on both -> the second payment back; sprinklers bought on both all kept
//            (the newer copy's layout, the others spare, at most MAX_SPRINKLERS, any beyond refunded).
import type { Meta } from './types';
import {
  CANS, GREENHOUSE, HIVES, HOME_V, HOUSE_LEVELS, LANDS, STORES, MAX_SPRINKLERS, MADE_KEPT, SPRINKLER_PRICE, batchKey, newHome, normalizeHome, sprinklersOwned,
  type Batch, type HomeSave, type PickRec, type Plot,
} from './home';

type Rec = Record<string, unknown>;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The field, plot by plot (see above). */
export function mergeField(a: unknown, b: unknown, aNewer: boolean): Plot[] {
  const A = (Array.isArray(a) ? a : []) as Plot[], B = (Array.isArray(b) ? b : []) as Plot[];
  return Array.from({ length: Math.max(A.length, B.length) }, (_, i) => pickPlot(A[i], B[i], aNewer));
}
function pickPlot(pa: Plot | undefined, pb: Plot | undefined, aNewer: boolean): Plot {
  if (!pa || !pb) return (pa ?? pb ?? {}) as Plot;
  if (same(pa, pb)) return pa;
  const ea = pa.e ?? 0, eb = pb.e ?? 0;
  if (ea !== eb) return ea > eb ? pa : pb;
  const ua = pa.u ?? 0, ub = pb.u ?? 0;
  if (ua !== ub) return ua > ub ? pa : pb;
  return aNewer ? pa : pb;
}

/** The 가공기's batches (see above). */
export function mergeBatches(base: unknown, a: unknown, b: unknown, made: Set<string>, three: boolean): Batch[] {
  const list = (x: unknown) => (Array.isArray(x) ? x : []) as Batch[];
  const A = list(a), B = list(b), O = new Set(list(base).map(batchKey));
  const ka = new Set(A.map(batchKey)), kb = new Set(B.map(batchKey));
  const out: Batch[] = [], seen = new Set<string>();
  for (const x of [...A, ...B]) {
    const k = batchKey(x);
    if (seen.has(k) || made.has(k)) continue;
    if (three && O.has(k) && !(ka.has(k) && kb.has(k))) continue; // taken on one side (an older copy without `made`)
    seen.add(k);
    out.push(x);
  }
  return out;
}

const homeIn = (s: unknown): HomeSave | undefined => ((s as { meta?: Meta } | null)?.meta?.home ?? undefined);
const pickKey = (k: PickRec | undefined) => (k ? `${k.s}:${k.n}` : '');

/**
 * Corrections on the merged save `out` once every field has followed its rule (mergeSaves calls it). `base` is null
 * for a two-way merge. Only touches `out.meta.home` and `out.meta.tp`.
 */
export function fixHomeMerge(base: unknown, local: unknown, remote: unknown, out: { meta?: Meta }, aNewer: boolean): void {
  const h = out.meta?.home, a = homeIn(local), b = homeIn(remote);
  if (!h || !a || !b || !out.meta) return;
  // The 2026-12 reset (home.ts HOME_V): a copy from before it never mixes with one after it; the reset copy wins whole
  // (both reset: the newer one, as their common base is the old home).
  const va = (a.v ?? 1) >= HOME_V, vb = (b.v ?? 1) >= HOME_V, vo = (homeIn(base)?.v ?? HOME_V) >= HOME_V;
  if (va !== vb || (va && vb && !vo)) { out.meta.home = structuredClone(va && (!vb || aNewer) ? a : b); return; }
  const three = !!(base as { meta?: Meta } | null)?.meta;
  // A base from before the home existed: both copies started from newHome() (its starting seeds counted twice).
  const o = homeIn(base) ?? (three ? newHome() : undefined);
  if (three && !homeIn(base)) for (const [c, n] of Object.entries(o!.seeds)) {
    const v = Math.max(0, (h.seeds[c as keyof typeof h.seeds] ?? 0) - (n ?? 0));
    if (v) h.seeds[c as keyof typeof h.seeds] = v; else delete h.seeds[c as keyof typeof h.seeds];
  }
  // The field and the 가공기 (their RULES entries only hold a placeholder).
  h.field = mergeField(a.field, b.field, aNewer);
  const made = [...new Set([...(a.made ?? []), ...(b.made ?? [])])];
  h.machines = mergeBatches(three ? o?.machines : undefined, a.machines, b.machines, new Set(made), three);
  if (made.length) h.made = made.slice(-MADE_KEPT); else delete h.made;
  if (!h.machines.length && !a.machines && !b.machines) delete h.machines;
  const take = (g: string, n: number) => {
    const goods = h.goods as Rec;
    const v = Math.max(0, ((goods[g] as number) ?? 0) - n);
    if (v) goods[g] = v; else delete goods[g];
  };
  let refund = 0;
  if (three) {
    // The field: the same crop picked on both copies; a planting that lost to the other copy's plot.
    const n = Math.max(a.field.length, b.field.length);
    for (let i = 0; i < n; i++) {
      const pa = a.field[i] ?? {}, pb = b.field[i] ?? {}, p0 = o?.field[i] ?? {}, won = h.field[i] ?? {};
      const ka = pickKey(pa.k), kb = pickKey(pb.k);
      if (ka && ka === kb && ka !== pickKey(p0.k)) {
        const q = Math.min(pa.k!.q, pb.k!.q);
        take(pa.k!.g, q);
        h.xp = Math.max(0, h.xp - pa.k!.x);
      }
      for (const lost of [pa, pb]) {
        if (same(lost, won) || !lost.c || lost.s === undefined || lost.s <= (p0.e ?? 0) || lost.s === won.s) continue;
        // Planted since the base on that copy, and the merged plot is something else: its seed comes back
        // (unless that same planting was picked meanwhile, which the merged plot's pick record shows).
        if (won.k && won.k.s === lost.s) continue;
        h.seeds[lost.c] = (h.seeds[lost.c] ?? 0) + 1;
      }
    }
    // The 가공기: a batch taken on both copies since the base.
    const madeA = new Set(a.made ?? []), madeB = new Set(b.made ?? []), made0 = new Set(o?.made ?? []);
    for (const x of o?.machines ?? []) {
      const k = batchKey(x);
      if (madeA.has(k) && madeB.has(k) && !made0.has(k)) take(x.p, 1);
    }
    // A house Pokemon talked to on both copies the same day since the base: its gift came twice (keep the newer copy's).
    for (const [u, d] of Object.entries(a.petDay ?? {})) {
      if (b.petDay?.[u] !== d || o?.petDay?.[u] === d) continue;
      const g = (aNewer ? b : a).petGot?.[u];
      if (g) take(g, 1);
    }
    // Upgrades bought on both copies: the merged level is the higher one, the steps both bought are paid back once.
    const lv0 = o?.level ?? 0, land0 = o?.land ?? 0, can0 = o?.can ?? 0;
    for (let l = lv0; l < Math.min(a.level, b.level); l++) refund += HOUSE_LEVELS[l + 1]?.price ?? 0;
    for (let l = land0; l < Math.min(a.land ?? 0, b.land ?? 0); l++) refund += LANDS[l + 1]?.price ?? 0;
    for (let c = can0; c < Math.min(a.can, b.can); c++) refund += CANS[c + 1]?.price ?? 0;
    for (let k = o?.store ?? 0; k < Math.min(a.store ?? 0, b.store ?? 0); k++) refund += STORES[k + 1]?.price ?? 0;
    for (let k = o?.hives ?? 0; k < Math.min(a.hives ?? 0, b.hives ?? 0); k++) refund += HIVES.price;
    if (!o?.green && a.green && b.green) refund += GREENHOUSE.price;
  }
  // Sprinklers: every one bought on either copy stays (the layout is the newer copy's, the rest are spare).
  const own0 = o ? sprinklersOwned(o) : 0, ownA = sprinklersOwned(a), ownB = sprinklersOwned(b);
  let owned = three ? own0 + (ownA - own0) + (ownB - own0) : Math.max(ownA, ownB);
  if (owned > MAX_SPRINKLERS) { refund += (owned - MAX_SPRINKLERS) * SPRINKLER_PRICE; owned = MAX_SPRINKLERS; }
  h.sprinklers = (h.sprinklers ?? []).slice(0, owned);
  h.sprSpare = owned - h.sprinklers.length;
  if (!h.sprSpare) delete h.sprSpare;
  normalizeHome(h);
  if (refund) out.meta.tp = (out.meta.tp ?? 0) + refund;
}
