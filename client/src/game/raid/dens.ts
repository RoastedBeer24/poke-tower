// 레이드 존 (owner's plan of 2026-12-29): one den in each outdoor place, the plaza too. Each opens every half hour for fifteen minutes, a minute and a half after the one before it, so ten of the twenty are always open; who is in it is
// worked out from the clock, the same for everybody. Light: the town, the map app and the server's rooms read this; what the bosses do is in bosses.ts.
import { species } from '../dex';
import { WILD, WILD_PLACES, type WildPlace } from '../townLife';
import { LEGEND_BOSSES } from '../legend/list';
import { isCleared } from './cleared';
import { baseOf, GMAX_RAIDS, MEGA_RAIDS } from './second';
import { alwaysHard, COMMON_KINDS, RAID_KINDS, starsOf, type Stars } from './stars';

export const PERIOD = 30 * 60_000, OPEN = 15 * 60_000;
export const ZONES: readonly WildPlace[] = WILD_PLACES;
/** How often each grade comes, in a hundred. */
export const STAR_SHARE: Record<Stars, number> = { 3: 45, 4: 28, 5: 17, 6: 8, 7: 2 };
/** How often a boss of three or four stars is a 강적. */
export const HARD_SHARE = 0.2;
/** How often an opening is one of a Mega or of a giant (second.ts). */
export const MEGA_SHARE = 0.06, GMAX_SHARE = 0.06;
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0; };
const roll = (s: string) => hash(s) / 4294967296;

// ---- who may come where: where the Pokemon (or, for what only evolves, its line) is met outdoors; the few met nowhere by their type
const A = (...l: string[]) => l.map(k => (k === 'mauville' ? k : `asdal/${k}`) as WildPlace);
const BY_TYPE: Record<string, WildPlace[]> = {
  Normal: A('mauville', 'flowerhill'), Fire: A('volcano'), Water: A('beach', 'seafloor', 'island'), Electric: A('newmauville'), Grass: A('forest', 'flowerhill'), Ice: A('snowfield', 'icecave'), Fighting: A('mauville', 'desert'), Poison: A('swamp'), Ground: A('desert', 'underground'),
  Flying: A('skypillar', 'island'), Psychic: A('ruins', 'moonwood'), Bug: A('forest', 'swamp'), Rock: A('underground', 'ruins'), Ghost: A('moonwood', 'ruins'), Dragon: A('skypillar', 'crater_mid'), Dark: A('moonwood', 'trench'), Steel: A('newmauville', 'underground'), Fairy: A('flowerhill', 'moonwood'),
};
/** Places of their own for those the types would send wrong. */
const HOME: Record<string, WildPlace[]> = {
  koraidon: A('crater_low'), miraidon: A('crater_low'), terapagos: A('crater_low'), groudon: A('volcano', 'desert'), kyogre: A('trench', 'island'), rayquaza: A('skypillar'), mewtwo: A('newmauville', 'underground'), hooh: A('skypillar', 'volcano'), lugia: A('trench', 'island'), arceus: A('skypillar'), dialga: A('ruins', 'skypillar'), palkia: A('ruins', 'seafloor'), giratina: A('ruins', 'trench'),
  necrozma: A('ruins', 'crater_low'), eternatus: A('newmauville', 'crater_low'), lunala: A('moonwood', 'skypillar'), solgaleo: A('desert', 'skypillar'), zacian: A('forest', 'moonwood'), zamazenta: A('forest', 'ruins'), calyrex: A('snowfield', 'flowerhill'), xerneas: A('forest', 'flowerhill'), yveltal: A('swamp', 'moonwood'), zygarde: A('crater_mid', 'forest'), kyurem: A('icecave', 'snowfield'), regigigas: A('icecave', 'ruins'),
};
/** Those met in a second raid only. */
const ONLY: Record<string, WildPlace[]> = { pikachu: A('forest', 'mauville', 'newmauville'), eevee: A('mauville', 'flowerhill', 'snowfield'), meowth: A('mauville', 'island', 'moonwood'), duraludon: A('newmauville', 'underground', 'icecave'), urshifurapidstrike: A('beach', 'trench', 'island'), floetteeternal: A('flowerhill', 'crater_mid') };
let lists: Map<WildPlace, Map<Stars, string[]>> | null = null, seconds: Map<WildPlace, [string[], string[]]> | null = null, homes: Map<string, WildPlace[]> | null = null;
/** The places a kind's raid can open in. */
export function denZones(sp: string): WildPlace[] {
  if (!homes) {
    homes = new Map(); const wild = new Map<string, Set<WildPlace>>(); for (const w of WILD) { const s = wild.get(w.sp) ?? new Set<WildPlace>(); for (const p of w.where) s.add(p); wild.set(w.sp, s); }
    for (const k of RAID_KINDS) {
      const s = species(k), at = new Set(HOME[k] ?? wild.get(k) ?? []); if (!at.size && s.prevo) for (const p of wild.get(species(s.prevo).id) ?? []) at.add(p); if (!at.size) for (const p of BY_TYPE[s.types[0]!] ?? A('mauville')) at.add(p);
      homes.set(k, ZONES.filter(z => at.has(z)));
    }
  }
  const b = baseOf(sp); if (b !== sp) { const own = homes.get(b); return own?.length ? own : ONLY[b] ?? BY_TYPE[species(b).types[0]!] ?? A('mauville'); }
  return homes.get(sp) ?? [];
}
export function denKinds(z: WildPlace): Map<Stars, string[]> {
  if (!lists) { lists = new Map(ZONES.map(q => [q, new Map()])); for (const k of RAID_KINDS) for (const q of denZones(k)) { const m = lists.get(q)!, s = starsOf(k); m.set(s, [...(m.get(s) ?? []), k]); } }
  return lists.get(z)!;
}

/** The Megas and the giants of a place. */
export function secondKinds(z: WildPlace): [string[], string[]] { seconds ??= new Map(ZONES.map(q => [q, [MEGA_RAIDS.filter(k => denZones(k).includes(q)), GMAX_RAIDS.filter(k => denZones(k).includes(q))]])); return seconds.get(z)!; }

export interface Den { id: string; zone: WildPlace; epoch: number; sp: string; stars: Stars; hard: boolean; from: number; to: number }
const offset = (z: WildPlace) => ZONES.indexOf(z) * (PERIOD / ZONES.length);
export const epochOf = (z: WildPlace, t: number) => Math.floor((t - offset(z)) / PERIOD);
/** What opens in a place in one of its half hours. */
export function denOf(z: WildPlace, epoch: number): Den {
  const id = `${z}:${epoch}`, kinds = denKinds(z), stars = ([3, 4, 5, 6, 7] as Stars[]).filter(s => kinds.get(s)?.length); let r = roll(`${id}:s`) * 100, s = 3 as Stars;
  for (const k of [3, 4, 5, 6, 7] as Stars[]) { s = k; if ((r -= STAR_SHARE[k]) < 0) break; } if (!stars.includes(s)) s = [...stars].reverse().find(k => k < s) ?? stars[0]!;
  const l = kinds.get(s)!; let sp = l[hash(`${id}:k`) % l.length]!; if (l.length > 2) { const last = l[hash(`${z}:${epoch - 1}:k`) % l.length]!; if (last === sp) sp = l[(l.indexOf(sp) + 1) % l.length]!; }
  const m = roll(`${id}:m`), two = secondKinds(z)[m < MEGA_SHARE ? 0 : 1]; if (m < MEGA_SHARE + GMAX_SHARE && two.length) { sp = two[hash(`${id}:n`) % two.length]!; s = starsOf(sp); }
  const from = epoch * PERIOD + offset(z); return { id, zone: z, epoch, sp, stars: s, hard: alwaysHard(sp) || roll(`${id}:h`) < HARD_SHARE, from, to: from + OPEN };
}
/** What is open there and still waiting: nothing once somebody has won it (cleared.ts). */
export const denNow = (z: WildPlace, t = Date.now()): Den | null => { const d = denOf(z, epochOf(z, t)); return t < d.to && !isCleared(d.id) ? d : null; };
/** Won by somebody in the half hour it would still be open. */
export const denWon = (z: WildPlace, t = Date.now()): Den | null => { const d = denOf(z, epochOf(z, t)); return t < d.to && isCleared(d.id) ? d : null; };
/** The next one to open there (never the one that is open). */
export const denNext = (z: WildPlace, t = Date.now()): Den => denOf(z, epochOf(z, t) + 1);
export const densNow = (t = Date.now()): Den[] => ZONES.map(z => denNow(z, t)).filter((d): d is Den => !!d);
/** The next raid one can catch a kind in (its Mega's and its giant's too), `days` ahead at most. */
export function nextDenOf(sp: string, t = Date.now(), days = 7): Den | null {
  let best: Den | null = null; for (const z of denZones(sp)) for (let e = epochOf(z, t), end = e + days * 48; e < end; e++) { const d = denOf(z, e); if (baseOf(d.sp) === sp && d.to > t && !isCleared(d.id)) { if (!best || d.from < best.from) best = d; break; } } return best;
}
/** The den an id names, if it is one. */
export function denById(id: string): Den | null { const m = /^(mauville|asdal\/[a-z_]+):(\d{1,9})$/.exec(id); return m && ZONES.includes(m[1] as WildPlace) ? denOf(m[1] as WildPlace, Number(m[2])) : null; }
/** Shiny: decided for one host and one opening (owner's call: the host's odds, the same for all four, never drawn again by making the room anew). `mult` = the host's 빛나는부적. */
export const denShiny = (id: string, salt: number, mult: number) => roll(`${id}:${salt}:shiny`) < mult / 200;
/** The place a raid is fought in (data/raidplaces.json): a legend's own, anybody else's the outdoor place's. */
export const denGround = (sp: string, z?: WildPlace) => (LEGEND_BOSSES.includes(sp) ? sp : `z_${(z ?? denZones(sp)[0] ?? 'mauville').replace('asdal/', '')}`);
export { COMMON_KINDS };

// ---- where the dens stand: the middle of the south row of a ring 5 cells wide and 4 deep of standing stones, and what country they are cut from (tools/pixtown/prefabs/den.mjs). Open ground, off every way (tests/dens.test.ts).
export type DenLook = 'wood' | 'shore' | 'rock' | 'sand' | 'lava' | 'marsh' | 'snow' | 'sea' | 'steel' | 'sky' | 'crystal';
export const DEN_AT: Record<WildPlace, readonly [number, number, DenLook]> = {
  mauville: [59, 50, 'rock'], 'asdal/beach': [34, 20, 'shore'], 'asdal/underground': [28, 32, 'rock'], 'asdal/forest': [59, 12, 'wood'], 'asdal/desert': [35, 33, 'sand'], 'asdal/volcano': [45, 15, 'lava'], 'asdal/swamp': [25, 9, 'marsh'], 'asdal/ruins': [20, 31, 'rock'], 'asdal/skypillar': [30, 19, 'sky'],
  'asdal/snowfield': [34, 46, 'snow'], 'asdal/icecave': [25, 29, 'snow'], 'asdal/island': [26, 13, 'shore'], 'asdal/moonwood': [47, 38, 'wood'], 'asdal/flowerhill': [62, 29, 'wood'], 'asdal/seafloor': [33, 43, 'sea'], 'asdal/trench': [40, 8, 'sea'], 'asdal/newmauville': [38, 31, 'steel'],
  'asdal/crater_top': [17, 44, 'wood'], 'asdal/crater_mid': [46, 26, 'rock'], 'asdal/crater_low': [24, 22, 'crystal'],
};
/** The cells a den stands on (`rim` = and those round it, where nothing is put and nobody spawns). */
export function denCells(z: WildPlace, rim = 0): [number, number][] { const [x, y] = DEN_AT[z], l: [number, number][] = []; for (let b = y - 3 - rim; b <= y + rim; b++) for (let a = x - 2 - rim; a <= x + 2 + rim; a++) l.push([a, b]); return l; }
export const clockText = (t: number) => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const leftText = (ms: number) => (ms >= 60_000 ? `${Math.ceil(ms / 60_000)}분` : `${Math.max(0, Math.ceil(ms / 1000))}초`);
