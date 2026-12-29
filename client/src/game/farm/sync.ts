// 새 농장 in cloud saves: a farm run on two devices at once can't be mixed cell by cell (each ran on by itself), so ONE copy is kept whole: the one the player changed last, or the one run further. What the dropped copy earned and spent
// since the common base is undone through its book (its TP is already in the merged total), and what came into it from elsewhere (gifts, finds, things bought at the stalls) is put into the kept one.
import type { Meta } from '../types';
import { lotGood, put } from './goods';
import type { FarmSave, SeedId } from './types';

const farmIn = (s: unknown): FarmSave | undefined => (s as { meta?: Meta } | null)?.meta?.farm ?? undefined;
export const farmWins = (a: FarmSave, b: FarmSave) => ((a.act ?? 0) !== (b.act ?? 0) ? (a.act ?? 0) > (b.act ?? 0) : a.t !== b.t ? a.t > b.t : JSON.stringify(a) >= JSON.stringify(b));
/** Something from outside put on the farm: `good:leek+1`, `seed:leek`, `fert:basic`. */
export function putIn(f: FarmSave, id: string, n: number) {
  const k = id.indexOf(':'), kind = id.slice(0, k), key = id.slice(k + 1); if (n <= 0) return;
  if (kind === 'good') { if (lotGood(key)) put(f.farm, key, n); } else if (kind === 'seed') f.seeds[key as SeedId] = (f.seeds[key as SeedId] ?? 0) + n; else if (kind === 'fert') f.fert[key as 'basic'] = (f.fert[key as 'basic'] ?? 0) + n;
}
/** …and noted, so that a merge that drops this copy can hand it on. */
export function comeIn(f: FarmSave, id: string, n: number) { if (n <= 0) return; putIn(f, id, n); const c = (f.came ??= []), last = c[c.length - 1]; if (last?.k === id && last.id.startsWith(`${f.t}:`)) last.n += n; else c.push({ id: `${f.t}:${c.length}:${id}`, k: id, n }); if (c.length > 60) c.splice(0, c.length - 60); }

export function fixFarmMerge(base: unknown, local: unknown, remote: unknown, out: { meta?: Meta }) {
  const a = farmIn(local), b = farmIn(remote), m = out.meta; if (!m || (!a && !b)) return;
  if (!a || !b) { m.farm = structuredClone((a ?? b)!); return; }
  const win = farmWins(a, b) ? a : b, lose = win === a ? b : a, o = farmIn(base), f = (m.farm = structuredClone(win));
  if (JSON.stringify(a) === JSON.stringify(b)) return;
  if (o) {
    const seen = new Set(o.book.map(x => x.id)); const back = lose.book.filter(x => !seen.has(x.id)).reduce((s, x) => s + x.tp, 0); if (back) m.tp = Math.max(0, (m.tp ?? 0) - back);
    const had = new Set((o.came ?? []).map(x => x.id)); for (const c of lose.came ?? []) if (!had.has(c.id) && !(win.came ?? []).some(x => x.id === c.id)) putIn(f, c.k, c.n);
  }
  // the smithy stands on the farm and is known to the forge: the kept farm says how far it is built
  const g = m.works?.forge; if (g) g.home = f.build.smithy?.lv ?? 0;
}
