// 지하 발굴장 (the remade mine): sparkling walls (the Platinum digging minigame, game/dig.ts) and ore veins (a timing
// strike, below). No daily limits: a spot once worked is gone and grows back after a while (RESPAWN_MS, rare ones in
// the deep rooms after RARE_RESPAWN_MS). Online the spots are shared (server/src/index.ts /mine*): someone working a
// spot claims it, the others no longer see it, and it is taken for everyone when they are done. The player's own
// takes are kept here too (meta.works.mine.taken), so the same rules hold offline and when the server can't be reached.
import type { Meta } from './types';
import { forgeOf, rank, type Ore } from './forge';
import { noteUse } from './stats';

export const RESPAWN_MS = 10 * 60_000, RARE_RESPAWN_MS = 60 * 60_000;
/** Spots in the deep rooms: ids with `_r` (tools/region/maps/underground.py). */
export const isRare = (spot: string) => /_r\d+$/.test(spot);
export const respawnOf = (spot: string) => (isRare(spot) ? RARE_RESPAWN_MS : RESPAWN_MS);

export interface MineSave { taken?: Record<string, number>; veins?: number; best?: number }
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
  end?: 'out' | 'cracked';
}
const DAMAGE: Record<Quality, number> = { perfect: 30, good: 20, ok: 10, miss: 0 };
/** Of the band's half width: inside PERFECT x w = perfect, inside w = good, inside OK x w = ok. */
export const PERFECT = 0.3, OK = 1.7;

export function newVein(kinds: Ore[], rare: boolean, rnd: () => number = Math.random): Vein {
  const max = rare ? 130 : 100;
  return { kinds, rare, hp: max, max, cracks: 0, combo: 0, best: 0, strikes: 0, zone: { c: 0.25 + rnd() * 0.5, w: rare ? 0.09 : 0.11 }, speed: rare ? 0.9 : 0.75, got: {} };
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
/** Which ore comes loose: gold only now and then where there is any (more often in the deep rooms, and twice as often
 *  with 금맥 찾기), else any of the vein's other kinds. */
export function pickOre(v: Vein, goldvein: boolean, rnd: () => number = Math.random): Ore {
  const pool = v.kinds.filter(k => k !== 'gold');
  const gold = (v.rare ? 0.3 : 0.12) * (goldvein ? 2 : 1);
  if (v.kinds.includes('gold') && (!pool.length || rnd() < gold)) return 'gold';
  return pool[Math.floor(rnd() * pool.length)];
}
const add = (v: Vein, o: Ore, n = 1) => { v.got[o] = (v.got[o] ?? 0) + n; };

/** One strike with the needle at `pos`. Returns its quality and the ores it knocked loose (also counted in v.got). */
export function strikeVein(v: Vein, pos: number, opts: { goldvein?: boolean; vein?: number } = {}, rnd: () => number = Math.random): { q: Quality; ores: Ore[] } {
  if (v.end) return { q: 'miss', ores: [] };
  const q = quality(v, pos), ores: Ore[] = [];
  v.strikes++;
  if (q === 'miss') { v.cracks++; v.combo = 0; }
  else {
    v.combo = q === 'ok' ? 0 : v.combo + 1;
    v.best = Math.max(v.best, v.combo);
    v.hp = Math.max(0, v.hp - DAMAGE[q] - (v.combo >= 3 ? 5 : 0));
    const drops = q === 'perfect' ? (v.combo >= 3 ? 2 : 1) : q === 'good' ? (rnd() < 0.6 ? 1 : 0) : (rnd() < 0.25 ? 1 : 0);
    for (let i = 0; i < drops; i++) ores.push(pickOre(v, !!opts.goldvein, rnd));
  }
  if (v.hp <= 0) {
    v.end = 'out';
    for (let i = 0; i < 1 + (opts.vein ?? 0); i++) ores.push(pickOre(v, !!opts.goldvein, rnd));   // the last haul
  } else if (v.cracks >= CRACKS) v.end = 'cracked';
  for (const o of ores) add(v, o);
  // The band moves on and narrows a little; the needle speeds up.
  if (!v.end) v.zone = { c: 0.15 + rnd() * 0.7, w: Math.max(v.rare ? 0.06 : 0.07, v.zone.w * 0.96) };
  v.speed = Math.min(2.2, v.speed * 1.07);
  return { q, ores };
}
/** Bank the ores of a strike straight into the smithy's stock (each strike is kept the moment it lands). */
export function bankOres(meta: Meta, ores: Ore[]) {
  const f = forgeOf(meta);
  for (const o of ores) f.ore[o] = (f.ore[o] ?? 0) + 1;
}
/** The smithy skills a vein reads. */
export const veinSkills = (meta: Meta) => { const f = forgeOf(meta); return { goldvein: rank(f, 'goldvein') > 0, vein: rank(f, 'vein') }; };
/** A finished vein: counted for the records. */
export function noteVein(meta: Meta, v: Vein) {
  const m = mineOf(meta);
  m.veins = (m.veins ?? 0) + 1;
  noteUse(meta, 'vein');
  m.best = Math.max(m.best ?? 0, v.best);
}
