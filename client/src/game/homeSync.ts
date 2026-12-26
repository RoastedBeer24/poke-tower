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
  BAG_PRICE, CANS, CASKS, GREENHOUSE, HIVES, MILL_PRICE, HOME_V, RESET_V, HOUSE_LEVELS, bagCount, bagTake, giveItem, upgradeField, LANDS, STORES, MAX_SPRINKLERS, MADE_KEPT, SPRINKLER_PRICE, batchKey, newHome, normalizeHome, sprinklersOwned,
  type Batch, type HomeSave, type PickRec, type Plot,
  goodId, agedStar, starsOf, type GoodId,
} from './home';
import { BARNS, fixBarnMerge } from './barn';
import { MUSHROOM_HOUSES, fixMushMerge } from './mushroom';

type Rec = Record<string, unknown>;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The field, plot by plot (see above): plot id -> plot (HOME_V 4; both copies already made tiles: upgradeField). */
export function mergeField(a: unknown, b: unknown, aNewer: boolean): Record<number, Plot> {
  const A = (a && typeof a === 'object' ? a : {}) as Record<number, Plot>, B = (b && typeof b === 'object' ? b : {}) as Record<number, Plot>;
  const out: Record<number, Plot> = {};
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) out[+k] = pickPlot(A[+k], B[+k], aNewer);
  return out;
}
/** The bag: every item's count changes on both copies add up (each pick / purchase / move happened on its device), laid
 *  out as the newer copy has it; what no longer fits goes to the shed, tools follow the owned flags (ensureTools). */
export function mergeBag(h: HomeSave, o: HomeSave | undefined, a: HomeSave, b: HomeSave, aNewer: boolean) {
  const count = (x: HomeSave | undefined) => {
    const m = new Map<string, number>();
    for (const s of x?.bag ?? []) if (s && !s.id.startsWith('tool:')) m.set(s.id, (m.get(s.id) ?? 0) + s.n);
    return m;
  };
  const A = count(a), B = count(b), O = count(o);
  h.bag = structuredClone((aNewer ? a : b).bag ?? []);
  h.bagLv = Math.max(a.bagLv ?? 0, b.bagLv ?? 0);
  const lay = count(h);
  for (const id of new Set([...A.keys(), ...B.keys(), ...O.keys()])) {
    const want = o ? Math.max(0, (A.get(id) ?? 0) + (B.get(id) ?? 0) - (O.get(id) ?? 0)) : Math.max(A.get(id) ?? 0, B.get(id) ?? 0);
    const d = want - (lay.get(id) ?? 0);
    if (d > 0) giveItem(h, id, d);
    else if (d < 0) bagTake(h, id, -d);
  }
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
  const h = out.meta?.home, a0 = homeIn(local), b0 = homeIn(remote);
  if (!h || !a0 || !b0 || !out.meta) return;
  // Both copies (and the base) with their field as tiles (HOME_V 4), whatever version each was saved by.
  const up = (x: HomeSave) => { const c = structuredClone(x); if ((c.v ?? 1) >= RESET_V) upgradeField(c, 0); return c; };
  const a = up(a0), b = up(b0);
  // The 2026-12 reset (home.ts HOME_V): a copy from before it never mixes with one after it; the reset copy wins whole
  // (both reset: the newer one, as their common base is the old home).
  const va = (a.v ?? 1) >= RESET_V, vb = (b.v ?? 1) >= RESET_V, vo = (homeIn(base)?.v ?? HOME_V) >= RESET_V;
  if (va !== vb || (va && vb && !vo)) { out.meta.home = structuredClone(va && (!vb || aNewer) ? a : b); return; }
  const three = !!(base as { meta?: Meta } | null)?.meta;
  // A base from before the home existed: both copies started from newHome() (its starting seeds counted twice).
  const ob = homeIn(base), o = ob ? up(ob) : three ? newHome() : undefined;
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
  // Each grade's count in the shed: both copies' changes add up, as the goods' own do (home.ts goodId: a grade is an item of its own).
  if (three) {
    h.stars = {};
    for (const g of new Set([a, b, o].flatMap(c => Object.keys(c?.stars ?? {}))) as Set<GoodId>) {
      const [x, y, z] = [starsOf(a, g), starsOf(b, g), o ? starsOf(o, g) : [0, 0]];
      h.stars[g] = [0, 1].map(k => Math.max(0, x[k]! + y[k]! - z[k]!)) as [number, number];
    }
  }
  /** Goods that came twice go out again; `star` = their grade (unknown = that good's grades stay as the newer copy has them). */
  const take = (g: string, n: number, star?: number) => {
    const st = h.stars?.[g as GoodId];
    if (star && st) st[star - 1] = Math.max(0, st[star - 1]! - n);
    else if (star === undefined && st) { const w = starsOf(aNewer ? a : b, g as GoodId); h.stars![g as GoodId] = [Math.min(st[0], w[0]), Math.min(st[1], w[1])]; }
    const goods = h.goods as Rec;
    const v = Math.max(0, ((goods[g] as number) ?? 0) - n);
    if (v) goods[g] = v; else delete goods[g];
  };
  // The bag (each copy's picks went in it).
  mergeBag(h, three ? o : undefined, a, b, aNewer);
  /** A double pick taken back from the bag first (where picks go), then the shed. */
  const takeBag = (g: GoodId, n: number, star: number) => { const k = bagTake(h, goodId(g, star), n); if (k < n) take(g, n - k, star); };
  let refund = 0;
  if (three) {
    // The field: the same crop picked on both copies; a planting that lost to the other copy's plot.
    for (const k of new Set([...Object.keys(a.field), ...Object.keys(b.field)])) {
      const i = +k;
      const pa = a.field[i] ?? {}, pb = b.field[i] ?? {}, p0 = o?.field[i] ?? {}, won = h.field[i] ?? {};
      const ka = pickKey(pa.k), kb = pickKey(pb.k);
      if (ka && ka === kb && ka !== pickKey(p0.k)) {
        // (each copy rolled its own: the better pick stays, the other one goes)
        const [l] = [pa.k!, pb.k!].sort((x, y) => (x.st ?? 0) - (y.st ?? 0) || x.q - y.q);
        takeBag(l!.g, l!.q, l!.st ?? 0);
        h.xp = Math.max(0, h.xp - pa.k!.x);
      }
      for (const lost of [pa, pb]) {
        if (same(lost, won) || !lost.c || lost.s === undefined || lost.s <= (p0.e ?? 0) || lost.s === won.s) continue;
        // Planted since the base on that copy, and the merged plot is something else: its seed comes back
        // (unless that same planting was picked meanwhile, which the merged plot's pick record shows).
        if (won.k && won.k.s === lost.s) continue;
        giveItem(h, `seed:${lost.c}`, 1);
      }
    }
    // The 가공기: a batch taken on both copies since the base.
    const madeA = new Set(a.made ?? []), madeB = new Set(b.made ?? []), made0 = new Set(o?.made ?? []);
    for (const x of o?.machines ?? []) {
      const k = batchKey(x);
      if (madeA.has(k) && madeB.has(k) && !made0.has(k)) take(x.p, 1);
    }
    // 숙성통: the same cask emptied on both copies since the base: its goods came twice.
    for (const x of o?.aging ?? []) {
      const k = x ? `cask:${x.id}` : '';
      if (k && madeA.has(k) && madeB.has(k) && !made0.has(k)) take(x!.g, x!.n, agedStar(x!, Date.now()));
    }
    // A house Pokemon talked to on both copies the same day since the base: its gift came twice (keep the newer copy's).
    for (const [u, d] of Object.entries(a.petDay ?? {})) {
      if (b.petDay?.[u] !== d || o?.petDay?.[u] === d) continue;
      const g = (aNewer ? b : a).petGot?.[u];
      if (g) take(g, 1);
    }
    fixBarnMerge(h, a, b, o, take);
    for (let l = o?.barn ?? 0; l < Math.min(a.barn ?? 0, b.barn ?? 0); l++) refund += BARNS[l + 1]?.price ?? 0;
    for (let l = o?.mush ?? 0; l < Math.min(a.mush ?? 0, b.mush ?? 0); l++) refund += MUSHROOM_HOUSES[l + 1]?.price ?? 0;
    if (!o?.mill && a.mill && b.mill) refund += MILL_PRICE;
    // Upgrades bought on both copies: the merged level is the higher one, the steps both bought are paid back once.
    const lv0 = o?.level ?? 0, land0 = o?.land ?? 0, can0 = o?.can ?? 0;
    for (let l = lv0; l < Math.min(a.level, b.level); l++) refund += HOUSE_LEVELS[l + 1]?.price ?? 0;
    for (let l = land0; l < Math.min(a.land ?? 0, b.land ?? 0); l++) refund += LANDS[l + 1]?.price ?? 0;
    for (let c = can0; c < Math.min(a.can, b.can); c++) refund += CANS[c + 1]?.price ?? 0;
    for (let k = o?.store ?? 0; k < Math.min(a.store ?? 0, b.store ?? 0); k++) refund += STORES[k + 1]?.price ?? 0;
    for (let k = o?.hives ?? 0; k < Math.min(a.hives ?? 0, b.hives ?? 0); k++) refund += HIVES.price;
    for (let k = o?.casks ?? 0; k < Math.min(a.casks ?? 0, b.casks ?? 0); k++) refund += CASKS.price;
    if (!o?.green && a.green && b.green) refund += GREENHOUSE.price;
    for (let k = o?.bagLv ?? 0; k < Math.min(a.bagLv ?? 0, b.bagLv ?? 0); k++) refund += BAG_PRICE;
  }
  // 숙성통: cask by cask, a filling neither copy took (made) stays; two different fillings of one cask = the newer copy's,
  // the other's goods back to the shed (they were taken from it).
  {
    const madeAll = new Set(h.made ?? []), live = (x: unknown) => { const v = x as { id?: string } | null | undefined; return v?.id && !madeAll.has(`cask:${v.id}`) ? v : null; };
    const n = Math.max(a.casks ?? 0, b.casks ?? 0), out2: (typeof h.aging extends (infer T)[] | undefined ? T : never)[] = [];
    for (let i = 0; i < n; i++) {
      const ea = live(a.aging?.[i]) as NonNullable<typeof out2[number]> | null, eb = live(b.aging?.[i]) as NonNullable<typeof out2[number]> | null;
      if (ea && eb && ea.id !== eb.id) {
        const [win, lose] = aNewer ? [ea, eb] : [eb, ea];
        out2.push(win);
        if (!o?.aging?.some(x => x?.id === lose.id)) (h.goods as Rec)[lose.g] = (((h.goods as Rec)[lose.g] as number) ?? 0) + lose.n;
      } else out2.push(ea ?? eb ?? null);
    }
    if (n) h.aging = out2; else delete h.aging;
  }
  fixMushMerge(h, a, b, three ? o : undefined, aNewer, three ? take : () => undefined, c => { if (three) giveItem(h, `seed:${c}`, 1); });
  // Sprinklers: every one bought on either copy stays (the layout is the newer copy's, the rest are spare).
  const own0 = o ? sprinklersOwned(o) : 0, ownA = sprinklersOwned(a), ownB = sprinklersOwned(b);
  let owned = three ? own0 + (ownA - own0) + (ownB - own0) : Math.max(ownA, ownB);
  if (owned > MAX_SPRINKLERS) { refund += (owned - MAX_SPRINKLERS) * SPRINKLER_PRICE; owned = MAX_SPRINKLERS; }
  h.sprinklers = (h.sprinklers ?? []).slice(0, owned);
  const inBag = bagCount(h, 'spr');
  h.sprSpare = owned - h.sprinklers.length - inBag;
  if (h.sprSpare < 0) { bagTake(h, 'spr', -h.sprSpare); h.sprSpare = 0; }
  if (!h.sprSpare) delete h.sprSpare;
  normalizeHome(h);
  if (refund) out.meta.tp = (out.meta.tp ?? 0) + refund;
}
