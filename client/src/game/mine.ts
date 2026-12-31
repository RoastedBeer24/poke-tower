// 지하 발굴장 (the remade mine): sparkling walls (the Platinum digging minigame, game/dig.ts) and ore veins (a timing
// strike, below). No daily limits: a spot once worked is gone and grows back after a while (RESPAWN_MS, rare ones in
// the deep rooms after RARE_RESPAWN_MS). Online the spots are shared (server/src/index.ts /mine*): someone working a
// spot claims it, the others no longer see it, and it is taken for everyone when they are done. The player's own
// takes are kept here too (meta.works.mine.taken), so the same rules hold offline and when the server can't be reached.
import type { Meta } from './types';
import { mealOn } from './sandwich';
import { forgeOf, type Ore } from './forge';
import { gainXp, ranksOf } from './skills';
import { noteUse } from './stats';
import { spotsAt } from './spots';

export const RESPAWN_MS = 10 * 60_000, RARE_RESPAWN_MS = 60 * 60_000;
/** Spots on the deep level: ids with `_r` (tools/pixtown/places/underground.mjs). */
export const isRare = (spot: string) => /_[rx]\d+$/.test(spot);
export const respawnOf = (spot: string) => (isRare(spot) ? RARE_RESPAWN_MS : RESPAWN_MS);

// --- 깊은 균열: now and then (a pure function of the clock, the same for everyone) a rift opens in the middle deep room
// for RIFT_MS with three rich veins (ids `ore_x<i>`); once its time is up they are gone until the next rift. ---
export const RIFT_HOUR = 3600_000, RIFT_MS = 15 * 60_000, RIFT_CHANCE = 0.45;
/** Where its veins stand: along the crack in the deep level's middle bay, off every path (the map script names the cells: data/spots.json). */
export const RIFT_SPOTS: [number, number][] = spotsAt('asdal/underground', 'rift');
export const RIFT_ORES: Ore[] = ['gold', 'silver', 'silver', 'gem'];   // silver twice: gems a third of the non-gold strikes
const riftHash = (n: number) => { let x = (n * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967296; };
/** The rift of hour `w` (hours since the epoch): when it opens and closes, or null if that hour has none. */
export function riftOfHour(w: number): { w: number; start: number; end: number } | null {
  if (riftHash(w * 7 + 3) >= RIFT_CHANCE) return null;
  const start = w * RIFT_HOUR + Math.floor(riftHash(w * 13 + 5) * (RIFT_HOUR - RIFT_MS));
  return { w, start, end: start + RIFT_MS };
}
/** The rift open at `now`, if any. */
export function riftAt(now: number) { const r = riftOfHour(Math.floor(now / RIFT_HOUR)); return r && now >= r.start && now < r.end ? r : null; }
/** The next rift to open after `now`. */
export function nextRift(now: number) {
  for (let w = Math.floor(now / RIFT_HOUR); w < Math.floor(now / RIFT_HOUR) + 48; w++) { const r = riftOfHour(w); if (r && r.start > now) return r; }
  return null;
}
/** A rift vein is open while its rift is and nobody took it during this rift (a take counts only inside its window). */
export function riftVeinOpen(meta: Meta, spot: string, now: number, shared?: SharedSpot): boolean {
  const r = riftAt(now);
  if (!r || shared?.busy) return false;
  return Math.max(meta.works?.mine?.taken?.[spot] ?? 0, shared?.takenAt ?? 0) < r.start;
}

/** xp = 채광 experience (game/skills.ts). */
export interface MineSave { taken?: Record<string, number>; veins?: number; best?: number; xp?: number }
export function mineOf(meta: Meta): MineSave { const a = (meta.works ??= {}); return (a.mine ??= {}); }
/** What the server says about a spot: when it was last taken, and whether someone else is working it now. */
export interface SharedSpot { takenAt: number; busy: boolean }

/** When the spot can be worked again (0 = now), from your own takes and the shared state. */
export function readyAt(meta: Meta, spot: string, shared?: SharedSpot): number {
  const last = Math.max(meta.works?.mine?.taken?.[spot] ?? 0, shared?.takenAt ?? 0);
  return last ? last + respawnOf(spot) : 0;
}
export const isOpen = (meta: Meta, spot: string, now: number, shared?: SharedSpot) => !shared?.busy && readyAt(meta, spot, shared) <= now;
/** You start working a spot: it is used up for you at once (leaving early does not bring it back sooner). */
export function markTaken(meta: Meta, spot: string, now: number) { (mineOf(meta).taken ??= {})[spot] = now; }
/** "다시 생기기까지 n분" */
export function waitText(ms: number): string {
  const m = Math.max(1, Math.ceil(ms / 60_000));
  return m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}` : `${m}분`;
}

// ---------------------------------------------------------------------------------------------------
// The ore vein: a needle sweeps a gauge; strike while it is in the lit band. Each strike wears the vein down by how
// close it was (perfect / good / ok) and may knock ore loose; a miss cracks the vein, and three cracks bring it down.
// Strike well in a row for a combo (perfect strikes in a combo knock two ores loose). Wear the vein out to clear it:
// a last haul of ore (more with the smithy's 광맥 감각). After each strike the band moves and the needle speeds up.
// ---------------------------------------------------------------------------------------------------
export type Quality = 'perfect' | 'good' | 'ok' | 'miss';
export const CRACKS = 3;
export interface Vein {
  kinds: Ore[]; rare: boolean;
  hp: number; max: number; cracks: number; combo: number; best: number; strikes: number;
  /** The lit band: centre and half width (0-1 along the gauge); `perfect` is the bright middle part. */
  zone: { c: number; w: number };
  /** Needle sweeps per second (one sweep = one end to the other). */
  speed: number;
  got: Partial<Record<Ore, number>>;
  end?: 'out' | 'cracked' | 'left';
  /** Cracks it takes to bring the vein down (CRACKS, one more with 단단한 곡괭이). */
  crackMax?: number;
}
/** The 채광 skills a vein reads (game/skills.ts tree 'miner'). */
export interface VeinOpts { aim?: number; calm?: number; tough?: number; haul?: number; gold?: number; rhythm?: number; sift?: number; gem?: number }
export const veinSkills = (meta: Meta): VeinOpts => {
  const r = ranksOf(meta, 'miner'), pick = pickTier(meta);
  // the smithy's pickaxes (forge.ts TOOLS): 강철 = a wider band, 금 = one more ore at the end, 명장 = one more crack
  const lord = r.veinlord ? 1 : 0;   // 광맥의 주인: one crack more and one more in the last haul
  const eng = meta.works?.forge?.engrave?.pickaxe;   // 각인 (forge.ts ENGRAVES): 행운 = gold odds, 강인 = one more crack
  return { aim: (r.aim ?? 0) + (pick >= 1 ? 1 : 0), calm: r.calm ?? 0, tough: (r.tough ?? 0) + lord + (pick >= 3 ? 1 : 0) + (eng === 'p_tough' ? 1 : 0), haul: (r.haul ?? 0) + lord + (pick >= 2 ? 1 : 0), gold: (r.gold ?? 0) + (eng === 'p_luck' ? 1 : 0) + (mealOn(meta, 'ore') ? 1 : 0),   /* 광맥 파워 (game/sandwich.ts) */ rhythm: r.rhythm ?? 0, sift: r.sift ?? 0, gem: r.gem ?? 0 };
};
/** The pickaxe's tier made at the smithy (0 = the one 투발 장인 gave). */
export const pickTier = (meta: Meta) => meta.works?.forge?.tools?.pickaxe ?? 0;
export const cracksOf = (v: Vein) => v.crackMax ?? CRACKS;
const DAMAGE: Record<Quality, number> = { perfect: 30, good: 20, ok: 10, miss: 0 };
/** Of the band's half width: inside PERFECT x w = perfect, inside w = good, inside OK x w = ok. */
export const PERFECT = 0.3, OK = 1.7;

export function newVein(kinds: Ore[], rare: boolean, rnd: () => number = Math.random, o: VeinOpts = {}): Vein {
  const max = rare ? 130 : 100;
  const w = (rare ? 0.09 : 0.11) * (1 + 0.08 * (o.aim ?? 0)), speed = (rare ? 0.9 : 0.75) * (1 - 0.1 * (o.calm ?? 0));
  return { kinds, rare, hp: max, max, cracks: 0, combo: 0, best: 0, strikes: 0, zone: { c: 0.25 + rnd() * 0.5, w }, speed, got: {}, ...(o.tough ? { crackMax: CRACKS + o.tough } : {}) };
}
/** The needle's place (0-1) t seconds after the sweep began: back and forth, starting at the left. */
export function needleAt(speed: number, t: number): number {
  const u = (t * speed) % 2;
  return u < 1 ? u : 2 - u;
}
export function quality(v: Vein, pos: number): Quality {
  const d = Math.abs(pos - v.zone.c);
  return d <= v.zone.w * PERFECT ? 'perfect' : d <= v.zone.w ? 'good' : d <= v.zone.w * OK ? 'ok' : 'miss';
}
/** Which ore comes loose: gold only now and then where there is any (more often in the deep rooms, and half as often
 *  again per rank of 금맥 찾기), else any of the vein's other kinds. */
/** How often a deep-room vein's strike knocks loose a 화산석 / 월장석 instead of its own kinds. */
export const DEEP_ORE = { magma: 0.1, moon: 0.04 };
export function pickOre(v: Vein, goldRank: number, rnd: () => number = Math.random): Ore {
  const pool = v.kinds.filter(k => k !== 'gold');
  const gold = (v.rare ? 0.3 : 0.12) * (1 + 0.5 * goldRank);
  const hasGold = v.kinds.includes('gold');
  const u = hasGold && pool.length ? rnd() : -1;
  if (hasGold && (!pool.length || u < gold)) return 'gold';
  if (v.rare) {   // the deep rooms: 화산석 and 월장석 now and then, whatever the vein holds (the same draw, so the rest keep their odds)
    const r = u >= 0 ? (u - gold) / (1 - gold) : rnd();
    if (r < DEEP_ORE.magma) return 'magma';
    if (r < DEEP_ORE.magma + DEEP_ORE.moon) return 'moon';
  }
  return pool[Math.floor(rnd() * pool.length)];
}
const add = (v: Vein, o: Ore, n = 1) => { v.got[o] = (v.got[o] ?? 0) + n; };

/** One strike with the needle at `pos`. Returns its quality and the ores it knocked loose (also counted in v.got). */
export function strikeVein(v: Vein, pos: number, opts: VeinOpts = {}, rnd: () => number = Math.random): { q: Quality; ores: Ore[] } {
  if (v.end) return { q: 'miss', ores: [] };
  const q = quality(v, pos), ores: Ore[] = [];
  v.strikes++;
  if (q === 'miss') { v.cracks++; v.combo = 0; }
  else {
    v.combo = q === 'ok' ? 0 : v.combo + 1;
    v.best = Math.max(v.best, v.combo);
    v.hp = Math.max(0, v.hp - DAMAGE[q] - (v.combo >= 3 ? 5 : 0));
    const sift = 0.1 * (opts.sift ?? 0);
    const drops = q === 'perfect' ? (v.combo >= 3 ? 2 : 1)
      : q === 'good' ? (opts.rhythm && v.combo >= 2 ? 1 : rnd() < 0.6 + sift ? 1 : 0) : (rnd() < 0.25 + sift ? 1 : 0);
    for (let i = 0; i < drops; i++) ores.push(pickOre(v, opts.gold ?? 0, rnd));
  }
  if (v.hp <= 0) {
    v.end = 'out';
    for (let i = 0; i < 1 + (opts.haul ?? 0); i++) ores.push(pickOre(v, opts.gold ?? 0, rnd));   // the last haul
  } else if (v.cracks >= cracksOf(v)) v.end = 'cracked';
  // 원석 감별: now and then an ore comes loose twice (no roll without the skill).
  if (opts.gem) for (const o of [...ores]) if (rnd() < 0.08 * opts.gem) ores.push(o);
  for (const o of ores) add(v, o);
  // The band moves on and narrows a little; the needle speeds up.
  if (!v.end) v.zone = { c: 0.15 + rnd() * 0.7, w: Math.max(v.rare ? 0.06 : 0.07, v.zone.w * 0.96) };
  v.speed = Math.min(2.2, v.speed * (1.07 - 0.015 * (opts.calm ?? 0)));
  return { q, ores };
}
/** Bank the ores of a strike straight into the smithy's stock (each strike is kept the moment it lands). */
export function bankOres(meta: Meta, ores: Ore[]) {
  const f = forgeOf(meta);
  for (const o of ores) f.ore[o] = (f.ore[o] ?? 0) + 1;
}
/** 채광 experience for a finished vein: 2, +2 when worn out, +1 in the deep rooms, +1 for a combo of 5. */
export const veinXp = (v: Vein) => 2 + (v.end === 'out' ? 2 : 0) + (v.rare ? 1 : 0) + (v.best >= 5 ? 1 : 0);
/** A finished vein: counted for the records, experience. Returns the new 채광 level if it went up (else 0). */
export function noteVein(meta: Meta, v: Vein): number {
  const m = mineOf(meta);
  m.veins = (m.veins ?? 0) + 1;
  noteUse(meta, 'vein');
  m.best = Math.max(m.best ?? 0, v.best);
  return gainXp(meta, 'miner', veinXp(v));
}
