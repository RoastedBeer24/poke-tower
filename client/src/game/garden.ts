// 공중정원 텃밭 (B3): six soil plots in 니네베's hanging gardens. Plant a berry from the bag, water it once in each
// stage with the 물뿌리개 (rain in 니네베 waters it for you), and in 8 hours it bears 2-6 berries. Two different
// berries growing side by side may cross into a rarer one (MUTATIONS), found among the harvest.
import type { Meta } from './types';

export interface Plot { kind: string; at: number; watered: number }   // watered: a bit per stage (0-3)
export const STAGE_MS = 2 * 3600_000;
export const STAGES = ['흙', '새싹', '줄기', '꽃', '열매'] as const;
/** Plots and where they sit (니네베, tools/region/maps/nineveh.py): one row of six, neighbours side by side. */
export const PLOTS = [4, 5, 6, 7, 8, 9].map((x, i) => ({ id: `gd_${i + 1}`, x, y: 17 }));
/** [parent, parent, child]: grown next to each other, the pair may bear the child. */
export const MUTATIONS: [string, string, string][] = [
  ['cheri', 'chesto', 'razz'], ['pecha', 'rawst', 'wepear'], ['oran', 'pecha', 'persim'], ['chesto', 'rawst', 'figy'],
  ['aspear', 'cheri', 'aguav'], ['razz', 'wepear', 'mago'], ['oran', 'sitrus', 'lum'],
];
export const MUTATE_CHANCE = 0.35;

export const garden = (meta: Meta): Record<string, Plot> => meta.asdal?.garden ?? {};
export const stageOf = (p: Plot, now = Date.now()) => Math.min(4, Math.max(0, Math.floor((now - p.at) / STAGE_MS)));
/** Water a plot (now, or by rain): marks the stage it is in. Returns whether it was dry. */
export function water(p: Plot, now = Date.now()) {
  const s = stageOf(p, now);
  if (s >= 4 || p.watered & (1 << s)) return false;
  p.watered |= 1 << s;
  return true;
}
const bits = (n: number) => [0, 1, 2, 3].filter(i => n & (1 << i)).length;
export const yieldOf = (p: Plot) => 2 + bits(p.watered);

const near = (id: string) => {
  const me = PLOTS.find(q => q.id === id)!;
  return PLOTS.filter(q => Math.abs(q.x - me.x) + Math.abs(q.y - me.y) === 1).map(q => q.id);
};
const hash = (n: number) => { let x = (n | 0) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0; return (x ^ (x >>> 16)) >>> 0; };
/** What crossed into this plot's harvest, if anything: a neighbour (still growing or ripe) makes a pair. */
export function mutationOf(meta: Meta, id: string): string | null {
  const g = garden(meta), p = g[id];
  if (!p) return null;
  for (const n of near(id)) {
    const q = g[n];
    if (!q || q.kind === p.kind) continue;
    const m = MUTATIONS.find(([a, b]) => (a === p.kind && b === q.kind) || (b === p.kind && a === q.kind));
    if (m && hash(p.at + q.at) % 100 < MUTATE_CHANCE * 100) return m[2];
  }
  return null;
}

/** Pick a ripe plot: the berries (and any crossed one) into the bag, the plot back to soil. */
export function harvest(meta: Meta, id: string): { kind: string; n: number; extra: string | null } | null {
  const p = garden(meta)[id];
  if (!p || stageOf(p) < 4) return null;
  const extra = mutationOf(meta, id), n = yieldOf(p);
  const a = (meta.asdal ??= {}), bag = (a.bag ??= {});
  bag[`${p.kind}berry`] = (bag[`${p.kind}berry`] ?? 0) + n;
  if (extra) bag[`${extra}berry`] = (bag[`${extra}berry`] ?? 0) + 1;
  delete a.garden![id];
  return { kind: p.kind, n, extra };
}

export function plant(meta: Meta, id: string, kind: string, now = Date.now()): boolean {
  const a = (meta.asdal ??= {}), bag = (a.bag ??= {});
  if (!bag[`${kind}berry`] || garden(meta)[id]) return false;
  bag[`${kind}berry`]! -= 1;
  if (!bag[`${kind}berry`]) delete bag[`${kind}berry`];
  (a.garden ??= {})[id] = { kind, at: now, watered: 0 };
  return true;
}

/** The overworld sprite for a plot (tools/town/berries.py). */
export function plotGfx(p: Plot | undefined, now = Date.now()) {
  if (!p) return 'berry_dirt';
  return ['berry_dirt', 'berry_sprout', `berry_${p.kind}_bare`, `berry_${p.kind}_bloom`, `berry_${p.kind}`][stageOf(p, now)]!;
}
