// 마이 하우스 (the house: `meta.home`) in cloud saves (game/saveSync.ts): corrections once every field has followed its rule. The farm (`meta.farm`) has its own: game/farm/sync.ts.
import type { Meta } from './types';
import { HOME_V, HOUSE_LEVELS, normalizeHome, type HomeSave } from './home';

const homeIn = (s: unknown): HomeSave | undefined => ((s as { meta?: Meta } | null)?.meta?.home ?? undefined);
/** `base` is null for a two-way merge. Only touches `out.meta.home` and `out.meta.tp`. */
export function fixHomeMerge(base: unknown, local: unknown, remote: unknown, out: { meta?: Meta }, aNewer: boolean): void {
  const h = out.meta?.home, a = homeIn(local), b = homeIn(remote), o = homeIn(base);
  if (!h || !a || !b || !out.meta) return;
  // A copy from before the remake (game/farm/refund.ts) never mixes with one after it: the new one wins whole; both new over an old base = the newer copy's.
  const va = (a.v ?? 1) >= HOME_V, vb = (b.v ?? 1) >= HOME_V, vo = (o?.v ?? HOME_V) >= HOME_V;
  if (va !== vb || (va && vb && !vo)) { out.meta.home = structuredClone(va && (!vb || aNewer) ? a : b); return; }
  // The same enlargement bought on both devices is paid back once.
  let refund = 0;
  if ((base as { meta?: Meta } | null)?.meta) for (let l = o?.level ?? 0; l < Math.min(a.level, b.level); l++) refund += HOUSE_LEVELS[l + 1]?.price ?? 0;
  normalizeHome(h);
  if (refund) out.meta.tp = (out.meta.tp ?? 0) + refund;
}
