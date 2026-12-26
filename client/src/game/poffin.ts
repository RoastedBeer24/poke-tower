// 포핀 만들기 (owner's pick 13, Diamond / Pearl / Platinum's Poffin cooking): 1-4 different home-grown berries go into the pot
// and are stirred (ui/components/Poffin.tsx: follow the arrow's direction, keep the speed in the band: too fast spills, too slow
// burns). Each berry's five flavours (the games' own table, rounded) add up; like the games, each flavour is weakened by the next
// one, the stirring decides the level, and the same berry twice makes a bad poffin. Uses: a 포켓리프레 treat (more friendship
// than a farm treat, most when the Pokemon's nature likes its strongest flavour) and catch bait (game/catch.ts 'poffin').
import type { Meta } from './types';
import { gainXp } from './skills';
import { homeOf, haveGood, takeGood, BERRY_KINDS, type BerryKind, type GoodId } from './home';
import { FLAVORS, FLAVOR_KO, type Flavor } from './games/cafe';
import { noteStat } from './stats';
import { CHEF_XP, chefTune, noteCooked } from './chef';

type F5 = [number, number, number, number, number];   // spicy, dry, sweet, bitter, sour
/** The berries' flavours (Gen 4's Poffin table, our 26 farm berries). */
export const BERRY_FLAVOR: Record<BerryKind, F5> = {
  cheri: [10, 0, 0, 0, 0], chesto: [0, 10, 0, 0, 0], pecha: [0, 0, 10, 0, 0], rawst: [0, 0, 0, 10, 0], aspear: [0, 0, 0, 0, 10],
  leppa: [10, 0, 10, 10, 10], oran: [10, 10, 0, 10, 10], persim: [10, 10, 10, 0, 10], lum: [10, 10, 10, 10, 0], sitrus: [0, 10, 10, 10, 10],
  figy: [15, 0, 0, 0, 0], wepear: [0, 0, 0, 10, 10], mago: [0, 0, 15, 0, 0], aguav: [0, 0, 0, 15, 0], iapapa: [0, 0, 0, 0, 15],
  razz: [10, 10, 0, 0, 0], nanab: [0, 0, 10, 10, 0], pinap: [10, 0, 0, 0, 10], pomeg: [10, 0, 10, 10, 0], kelpsy: [0, 10, 0, 10, 10],
  qualot: [10, 0, 10, 0, 10], hondew: [10, 10, 0, 10, 0], grepa: [0, 10, 10, 0, 10], tamato: [20, 10, 0, 0, 0], cornn: [0, 20, 10, 0, 0],
  watmel: [0, 0, 30, 10, 0],
};
export const berryGood = (b: BerryKind) => `${b}berry` as GoodId;
export const POFFIN_MAX = 60;

export interface Poffin { id: string; name: string; f: Flavor[]; lv: number; at: number }
export interface Stir { /** 0-1: time spent stirring the right way at the right speed */ good: number; spills: number; burns: number; secs: number }

/** The poffin a pot makes (pure). */
export function cookPoffin(berries: BerryKind[], stir: Stir, rich = 1): { name: string; f: Flavor[]; lv: number; foul: boolean } {
  const foul = !berries.length || new Set(berries).size < berries.length || stir.good < 0.15;
  if (foul) return { name: '맛없는포핀', f: [], lv: 2, foul: true };
  const sum: number[] = [0, 0, 0, 0, 0];
  for (const b of berries) BERRY_FLAVOR[b].forEach((v, i) => { sum[i]! += v; });
  // each flavour is weakened by the next (spicy by dry, ..., sour by spicy), negatives taken from all the others
  let f = sum.map((v, i) => v - sum[(i + 1) % 5]!);
  const neg = f.filter(v => v < 0).length;
  f = f.map(v => Math.max(0, v - neg));
  // the stirring: faster, cleaner cooking = stronger (the games: by time and mistakes)
  const mult = Math.max(0.3, (0.6 + 1.1 * stir.good) * (1 - 0.06 * stir.spills - 0.04 * stir.burns) * (1 + 0.25 * (berries.length - 1))) * rich;
  f = f.map(v => Math.round(v * mult));
  const order = FLAVORS.map((fl, i) => [fl, f[i]!] as const).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const lv = Math.max(1, Math.min(99, order[0]?.[1] ?? 1));
  const kinds = order.length;
  const name = lv >= 50 ? '마일드포핀' : kinds >= 4 ? '오버리치포핀' : kinds === 3 ? '리치포핀'
    : kinds === 2 ? `${order.map(([fl]) => fl).sort((x, y) => FLAVORS.indexOf(x) - FLAVORS.indexOf(y)).map(fl => FLAVOR_KO[fl].replace('맛', '')).join('')}포핀`
    : kinds === 1 ? `${FLAVOR_KO[order[0]![0]].replace('맛', '')}포핀` : '맛없는포핀';
  return { name, f: order.slice(0, 2).map(([fl]) => fl), lv: kinds ? lv : 1, foul: !kinds };
}

export const poffinsOf = (meta: Meta) => (meta.poffins ??= []).filter(p => !(meta.poffinUsed ?? []).includes(p.id));
/** Cook with berries from the bag / shed: takes one of each, keeps the poffin(s). Returns the poffin or why not. 요리사 (chef.ts):
 *  진한 반죽 raises the level, 넉넉한 반죽 may bake a second one, 재료 아끼기 may keep a berry; `out` hears what happened. */
export function makePoffin(meta: Meta, berries: BerryKind[], stir: Stir, now = Date.now(), rnd: () => number = Math.random, out: { twin?: boolean; lv?: number; first?: boolean } = {}): Poffin | string {
  if (!berries.length || berries.length > 4) return '열매를 1~4개 골라 주세요.';
  const h = homeOf(meta);
  for (const b of berries) if (haveGood(h, berryGood(b)) < berries.filter(x => x === b).length) return '열매가 모자라요.';
  if (poffinsOf(meta).length >= POFFIN_MAX) return `포핀은 ${POFFIN_MAX}개까지 가질 수 있어요.`;
  const k = chefTune(meta);
  for (const b of berries) if (!(k.save && rnd() < k.save)) takeGood(h, berryGood(b), 1);
  const r = cookPoffin(berries, stir, k.poffinLv);
  const p: Poffin = { id: now.toString(36) + Math.floor(Math.random() * 46656).toString(36), name: r.name, f: r.f, lv: r.lv, at: now };
  meta.poffins = [...poffinsOf(meta), p];
  if (!r.foul && k.twin && rnd() < k.twin && meta.poffins.length < POFFIN_MAX) { meta.poffins.push({ ...p, id: p.id + 'b' }); out.twin = true; }
  noteStat(meta, 'poffin');
  if (r.foul) gainXp(meta, 'chef', 1);
  else { const c = noteCooked(meta, `poffin:${p.name}`, CHEF_XP.poffin + Math.floor(p.lv / 8)); out.lv = c.lv; out.first = c.first; }
  return p;
}
/** Use one up (eaten in 포켓리프레 or by a wild Pokemon); its id is kept so a merged copy can't bring it back. */
export function usePoffin(meta: Meta, id: string): Poffin | null {
  const p = poffinsOf(meta).find(x => x.id === id);
  if (!p) return null;
  meta.poffins = poffinsOf(meta).filter(x => x.id !== id);
  meta.poffinUsed = [...(meta.poffinUsed ?? []), id].slice(-200);
  return p;
}
/** The best one (highest level) for catch bait. */
export const bestPoffin = (meta: Meta) => [...poffinsOf(meta)].sort((a, b) => b.lv - a.lv)[0];
/** 포켓리프레 friendship from a poffin: by level, x1.6 if the nature likes its strongest flavour, x0.5 if it dislikes it. */
export function poffinGain(p: Poffin, likes?: Flavor, dislikes?: Flavor): number {
  const base = p.f.length ? 6 + Math.floor(p.lv / 6) : 2;
  return Math.round(base * (p.f[0] && p.f[0] === likes ? 1.6 : p.f[0] && p.f[0] === dislikes ? 0.5 : 1));
}
/** Catch bait: the next ball's odds x (1.15 - 1.45 by level) and it sways less. */
export const poffinCatchMult = (lv: number) => 1.15 + Math.min(0.3, lv / 200);
export const POFFIN_BERRIES = BERRY_KINDS;
