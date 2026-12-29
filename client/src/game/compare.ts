// 친구 기록 비교 (owner's pick 22): a small summary of the collecting records, uploaded with the run history
// (ui/social.ts syncHistory) and shown beside your own on a friend's profile. No ranking, just the two side by side.
import type { Meta } from './types';
import { FISH, BOSSES } from './games/fishing';
import { WILD_PLACES, placeProgress, type WildPlace } from './townLife';
import { ROAMERS } from './roam';

export interface Records {
  /** fishing: kinds caught / all, bosses caught, the biggest of each kind (cm, only the kinds caught) */
  fish: { kinds: number; all: number; bosses: number; best: Record<string, number> };
  /** sighting dex: species seen, caught, shiny seen */
  sight: { seen: number; caught: number; shiny: number };
  /** each outdoor place: seen / caught / total */
  places: Partial<Record<WildPlace, [number, number, number]>>;
  roam: number;
  ship: number;
  /** 포획 크기 기록판: each kind caught = [biggest, smallest] scale (0-255) */
  /** [biggest, smallest] scale, then (newer pages) [heaviest, lightest] in tenths of a kg */
  size?: Record<string, number[]>;
  /** collecting stats (game/stats.ts) */
  dig: number; forge: number; poffin: number;
  /** 포켓몬 파티: [matches, firsts, ribbons, minigames won, boards won] (newer pages) */
  party?: number[];
}

export function recordsOf(meta: Meta): Records {
  const fd = meta.fishDex ?? {}, s = meta.sightings ?? {};
  const best: Record<string, number> = {};
  for (const [k, e] of Object.entries(fd)) if (e.n > 0 && e.best > 0) best[k] = Math.round(e.best * 10) / 10;
  const places: Records['places'] = {};
  for (const p of WILD_PLACES) { const r = placeProgress(meta, p); if (r.total) places[p] = [r.seen, r.caught, r.total]; }
  const size: Record<string, number[]> = {};
  // at most 500 kinds (the most caught first): the history upload is capped at 40,000 characters (server /history)
  for (const [sp, e] of Object.entries(s).filter(([, e]) => e.c && e.big !== undefined && e.small !== undefined).sort((a, b) => (b[1].c ?? 0) - (a[1].c ?? 0)).slice(0, 500)) size[sp] = e.heavy !== undefined && e.light !== undefined ? [e.big!, e.small!, e.heavy, e.light] : [e.big!, e.small!];
  return {
    fish: { kinds: FISH.filter(f => (fd[f.id]?.n ?? 0) > 0).length, all: FISH.length, bosses: BOSSES.filter(b => (fd[b.id]?.n ?? 0) > 0).length, best },
    sight: { seen: Object.values(s).filter(e => e.n > 0).length, caught: Object.values(s).filter(e => (e.c ?? 0) > 0).length, shiny: Object.values(s).filter(e => e.shiny).length },
    places,
    roam: ROAMERS.filter(r => meta.roam?.[r]?.c).length,
    ship: Object.keys(meta.farm?.shipped ?? {}).length,
    size,
    dig: meta.stats?.dig ?? 0, forge: meta.stats?.forge ?? 0, poffin: meta.stats?.poffin ?? 0,
    ...(meta.party?.plays ? { party: [meta.party.plays, meta.party.wins ?? 0, meta.party.rib ?? 0, Object.values(meta.party.mini ?? {}).filter(b => b.w > 0).length, Object.values(meta.party.board ?? {}).filter(b => b.w > 0).length] } : {}),
  };
}
/** A received summary checked field by field (anything odd = left out). */
export function cleanRecords(x: unknown): Records | null {
  if (!x || typeof x !== 'object') return null;
  const r = x as Records, n = (v: unknown) => (typeof v === 'number' && isFinite(v) && v >= 0 ? Math.min(v, 1e9) : 0);
  if (!r.fish || !r.sight) return null;
  const best: Record<string, number> = {};
  for (const [k, v] of Object.entries(r.fish.best ?? {}).slice(0, 300)) if (typeof k === 'string' && k.length < 40) best[k] = n(v);
  const places: Records['places'] = {};
  for (const p of WILD_PLACES) { const v = r.places?.[p]; if (Array.isArray(v) && v.length === 3) places[p] = [n(v[0]), n(v[1]), n(v[2])]; }
  const size: Record<string, number[]> = {}, sc = (v: unknown) => Math.min(255, Math.round(n(v))), kg = (v: unknown) => Math.max(1, Math.min(100000, Math.round(n(v))));
  for (const [k, v] of Object.entries(r.size ?? {}).slice(0, 1200)) {
    if (!/^[a-z0-9]{1,40}$/.test(k) || !Array.isArray(v)) continue;
    if (v.length === 2) size[k] = [sc(v[0]), sc(v[1])];
    else if (v.length === 4) size[k] = [sc(v[0]), sc(v[1]), kg(v[2]), kg(v[3])];
  }
  return {
    fish: { kinds: n(r.fish.kinds), all: n(r.fish.all), bosses: n(r.fish.bosses), best },
    sight: { seen: n(r.sight.seen), caught: n(r.sight.caught), shiny: n(r.sight.shiny) },
    places, roam: n(r.roam), ship: n(r.ship), size, dig: n(r.dig), forge: n(r.forge), poffin: n(r.poffin),
    ...(Array.isArray(r.party) && r.party.length === 5 ? { party: r.party.map(n) } : {}),
  };
}
