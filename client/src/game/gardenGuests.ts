// 정원 손님 (owner's pick 1, 2026-12): wild Pokemon that visit the farm, drawn by the 야외 가구 placed there. Each piece calls
// some types more and keeps others off (LURES: 화단 풀 · 벌레 · 페어리, 분수 물, 장작불 불꽃 (얼음은 피한다), 바위 정원 바위 · 땅,
// 새 모이통 비행, 허수아비 = 비행 줄이기...), and a few pieces open other places' kinds (분수 = 해변 · 늪지, 장작불 = 화산, 바위 정원 =
// 사막). Only common and rare kinds come (no 600족, Ultra Beasts, Paradox or legends). Like the outdoor visitors they are a pure
// function of the clock and the player's own salt (meta.wildSalt), staggered slots coming and going; the farm keeps no list.
// A guest can be photographed (목격 도감), caught under the outdoor rules (catch.ts, as a visitor of the place it came from) and
// leaves a little gift once (kept with the day's dowsing finds: meta.dowse.got, id `<day>:guest:<guest id>`).
import type { Meta } from './types';
import { Rng } from './rng';
import { today } from './tp';
import { DECOR, homeOf, FARM, type HomeSave } from './home';
import { species } from './dex';
import { isRare } from './passives';
import { slotOf, wildPool, wildTier, wildWeights, wildWx, dowseOf, giveDowseLoot, type DowseLoot, type WildDef, type WildPlace } from './townLife';

const hash = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };

export interface Lure { /** type -> change of its weight (+0.5 = x1.5 with one piece) */ t: Record<string, number>; /** other places whose kinds it brings */ places?: WildPlace[]; /** what the window says */ note: string }
/** Per placed piece on the farm (decor id -> lure). Pieces add up (a type's weight = 1 + the sum, kept within 0.1-5). */
export const LURES: Record<string, Lure> = {
  decor_g_flower_red: { t: { grass: 0.25, bug: 0.25, fairy: 0.2 }, note: '풀 · 벌레 · 페어리 ↑' },
  decor_g_flower_pink: { t: { grass: 0.2, bug: 0.2, fairy: 0.3 }, note: '풀 · 벌레 · 페어리 ↑' },
  decor_g_flower_yellow: { t: { grass: 0.25, bug: 0.3, fairy: 0.15 }, note: '풀 · 벌레 · 페어리 ↑' },
  decor_g_flower_blue: { t: { grass: 0.2, bug: 0.25, fairy: 0.25 }, note: '풀 · 벌레 · 페어리 ↑' },
  decor_g_flowerbox: { t: { fairy: 0.3, bug: 0.2 }, note: '페어리 · 벌레 ↑' },
  decor_g_flowerbox_red: { t: { fairy: 0.3, bug: 0.2 }, note: '페어리 · 벌레 ↑' },
  decor_g_bush_round: { t: { bug: 0.3, normal: 0.2 }, note: '벌레 · 노말 ↑' },
  decor_g_bush: { t: { bug: 0.3, normal: 0.2 }, note: '벌레 · 노말 ↑' },
  decor_g_fence: { t: { normal: 0.15 }, note: '노말 ↑' },
  decor_g_fence_post: { t: { normal: 0.15 }, note: '노말 ↑' },
  decor_g_fountain: { t: { water: 0.8, fire: -0.3 }, places: ['asdal/beach', 'asdal/swamp'], note: '물 ↑↑ · 불꽃 ↓, 물가 포켓몬이 찾아온다' },
  decor_g_campfire: { t: { fire: 0.8, ice: -0.4, bug: -0.2 }, places: ['asdal/volcano'], note: '불꽃 ↑↑ · 얼음 · 벌레 ↓, 화산 포켓몬이 찾아온다' },
  decor_g_rocks: { t: { rock: 0.6, ground: 0.6 }, places: ['asdal/desert'], note: '바위 · 땅 ↑, 사막 포켓몬이 찾아온다' },
  decor_g_feeder: { t: { flying: 0.7, bug: -0.2 }, note: '비행 ↑↑ · 벌레 ↓' },
  decor_g_scarecrow: { t: { flying: -0.5 }, note: '비행 ↓, 밭 서리꾼을 막는다' },
  decor_copper_lantern: { t: { ghost: 0.3, fire: 0.2 }, note: '고스트 · 불꽃 ↑' },
  decor_weathervane: { t: { flying: 0.3, electric: 0.3 }, note: '비행 · 전기 ↑' },
};
/** The places every farm draws from (the plaza's park Pokemon, the forest and the flower hill). */
export const GUEST_BASE: WildPlace[] = ['mauville', 'asdal/forest', 'asdal/flowerhill'];
/** A guest stays this long (each slot on its own, staggered). */
export const GUEST_SEG = 10 * 60_000;
export const GUEST_FILL = 0.75;

/** The lure pieces placed on the farm. */
export const lurePieces = (h: HomeSave) => h.placed.filter(p => p.map === FARM && LURES[p.id]);
/** How many guests can be there at once: none without a piece, then 1 / 2 / 3 by how many. */
export const guestSlots = (pieces: number) => (pieces <= 0 ? 0 : pieces < 5 ? 1 : pieces < 12 ? 2 : 3);
export interface LureSum { types: Record<string, number>; places: WildPlace[]; pieces: number }
export function lureOf(h: HomeSave): LureSum {
  const types: Record<string, number> = {}, places = new Set<WildPlace>(GUEST_BASE);
  const ps = lurePieces(h);
  for (const p of ps) {
    const l = LURES[p.id]!;
    for (const [t, d] of Object.entries(l.t)) types[t] = (types[t] ?? 0) + d;
    for (const pl of l.places ?? []) places.add(pl);
  }
  return { types, places: [...places], pieces: ps.length };
}
/** A kind's weight change from the lures: its types' changes added, kept within 0.1-5. */
export function typeMult(sp: string, types: Record<string, number>): number {
  let m = 1;
  for (const t of species(sp).types) m += types[t.toLowerCase()] ?? 0;
  return Math.max(0.1, Math.min(5, m));
}
/** The guests' pool now: common and rare kinds of the places the farm draws from, each once (its first place). */
export function guestPool(lure: LureSum, t: number): { def: WildDef; place: WildPlace }[] {
  const d = new Date(t), slot = slotOf(d.getHours()), month = d.getMonth() + 1;
  const seen = new Set<string>(), out: { def: WildDef; place: WildPlace }[] = [];
  for (const place of lure.places) {
    for (const def of wildPool(place, slot, wildWx(place, t), month)) {
      const tier = wildTier(def);
      if (tier === 'elite' || tier === 'legend' || isRare(def.sp) || def.fullMoon || seen.has(def.sp)) continue;
      seen.add(def.sp);
      out.push({ def, place });
    }
  }
  return out;
}
export interface GuestSpot { id: string; sp: string; place: WildPlace; x: number; y: number; shiny: boolean; w: number; slot: number }
/** The guests on the farm now for this player (salt): `tiles` = the open tiles near the lure pieces. */
export function gardenGuests(h: HomeSave, now: number, tiles: [number, number][], salt = 0, shinyMult = 1): GuestSpot[] {
  const lure = lureOf(h), k = guestSlots(lure.pieces);
  if (!k || !tiles.length) return [];
  const out: GuestSpot[] = [];
  for (let i = 0; i < k; i++) {
    const off = Math.floor((i * GUEST_SEG) / k);
    const seg = Math.floor((now - off) / GUEST_SEG), start = seg * GUEST_SEG + off;
    const rng = new Rng(hash(`guest:${salt}:${i}:${seg}`));
    const here = rng.next() < GUEST_FILL;
    const gap = rng.int(15, 60) * 1000;
    const pool = guestPool(lure, start);
    if (!pool.length) continue;
    const base = wildWeights(pool.map(p => p.def));
    const pick = rng.weighted(pool.map((p, j) => [p, base[j]! * typeMult(p.def.sp, lure.types)] as [typeof p, number]));
    const [x, y] = tiles[rng.int(0, tiles.length - 1)]!;
    const shiny = rng.next() < shinyMult / 200;
    if (!here || now < start + gap || out.some(o => o.sp === pick.def.sp)) continue;
    out.push({ id: `guest:${pick.def.sp}:${i}:${seg}`, sp: pick.def.sp, place: pick.place, x, y, shiny, w: Math.floor(start / 60_000), slot: i });
  }
  return out;
}
/** The gift a guest leaves (seeded by its id): berries the catch uses, honey, a pearl or a little TP. */
export function guestGift(id: string): DowseLoot {
  const rng = new Rng(hash(`guestgift:${id}`)), r = rng.next();
  if (r < 0.35) return { kind: 'item', key: `good:${rng.pick(['razzberry', 'nanabberry', 'pinapberry', 'oranberry', 'pechaberry'])}`, n: rng.int(1, 2) };
  if (r < 0.55) return { kind: 'item', key: 'good:honey', n: 1 };
  if (r < 0.75) return { kind: 'tp', n: rng.int(2, 5) * 100 };
  if (r < 0.92) return { kind: 'item', key: 'good:pearl', n: 1 };
  return { kind: 'item', key: 'good:nugget', n: 1 };
}
export const guestGiftId = (id: string, day = today()) => `${day}:guest:${id}`;
export const guestGiftTaken = (meta: Meta, id: string, day = today()) => (meta.dowse?.day === day && (meta.dowse.got ?? []).includes(guestGiftId(id, day)));
/** Take a guest's gift (once). */
export function takeGuestGift(meta: Meta, id: string, day = today()) {
  const d = dowseOf(meta, day), key = guestGiftId(id, day);
  if (d.got!.includes(key)) return null;
  return giveDowseLoot(meta, d, key, guestGift(id));
}
/** What the 야외 가구 placed now do, for the window (type -> change in %). */
export function lureSummary(meta: Meta): { pieces: number; slots: number; types: [string, number][] } {
  const l = lureOf(homeOf(meta));
  return { pieces: l.pieces, slots: guestSlots(l.pieces), types: Object.entries(l.types).filter(([, v]) => Math.abs(v) > 0.001).sort((a, b) => b[1] - a[1]) };
}
/** True if the decor id is a 야외 가구 piece that calls / keeps off guests. */
export const isLure = (id: string) => !!LURES[id] && !!DECOR[id];
