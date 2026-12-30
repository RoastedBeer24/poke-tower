// 레이드 존 already won (owner's rule, 2026-12-30): once anybody has beaten what waits in a den it is gone for everybody until it opens next; whoever is fighting there goes on to the end. Online the server keeps the list (`/raid`, ui/raidSync.ts);
// offline it is this save's own (`meta.raid.gone`). What is known on this page is kept here, so that everything that asks which dens are open (dens.ts `denNow`) agrees.
const known = new Set<string>();
export const isCleared = (den: string) => known.has(den);
/** Takes the word that these are gone; answers whether any of it is news. */
export function noteCleared(ids: readonly string[]): boolean { const n = known.size; for (const id of ids) if (typeof id === 'string' && id.length < 40) known.add(id); if (known.size > 400) [...known].slice(0, 200).forEach(id => known.delete(id)); return known.size > n; }
export const forgetCleared = () => known.clear();
