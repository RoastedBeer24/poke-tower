// 최대어 기록 (B7): every Pokemon caught on a rod is measured; the biggest of each species is kept, and the
// 낚시꾼 on 3번 도로 pays for records he has not seen yet.
import { species } from './dex';
import type { Meta } from './types';

export interface FishRec { cm: number; kg: number; paid?: boolean }
export const RECORD_PRIZE = 1500;

/** Size of one catch: the species' height and weight times a factor, mostly near 1, now and then a giant. */
export function measure(id: string, rnd: () => number = Math.random): { cm: number; kg: number } {
  const sp = species(id);
  const r = (rnd() + rnd() + rnd()) / 3;                 // bell-shaped 0..1
  const f = 0.7 + r * 0.6 + (rnd() < 0.03 ? 0.4 + rnd() * 0.3 : 0);
  return { cm: Math.max(1, Math.round((sp.heightm || 1) * 100 * f)), kg: Math.max(0.1, Math.round((sp.weightkg || 1) * f * f * 10) / 10) };
}

/** Keep the catch if it beats the record (by length). Returns true for a new record. */
export function addRecord(meta: Meta, id: string, size: { cm: number; kg: number }): boolean {
  const recs = ((meta.asdal ??= {}).fishRec ??= {});
  const old = recs[id];
  if (old && old.cm >= size.cm) return false;
  recs[id] = { ...size, paid: false };
  return true;
}

/** Records the fisherman has not paid for yet. */
export const unpaid = (meta: Meta) => Object.entries(meta.asdal?.fishRec ?? {}).filter(([, r]) => !r.paid);
