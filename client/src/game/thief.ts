// 밭 서리꾼 (owner's pick 7, 2026-12): on a real night a wild Pokemon may sneak onto the farm and take ONE ripe tile (never a
// growing crop). Checked once a day in the morning (from 5 o'clock, the first time the farm settles that day: tick), seeded by
// the day and the player's salt, so two devices agree. The farm Pokemon change the odds (Dark / Fighting types and strong ones
// scare it), and watchful or protective abilities (위협, 날카로운눈, 통찰, 프레셔, 플라워베일, 리프가드, 프렌드가드) or a smithy
// 허수아비 on the farm keep it away altogether. A thief that came stays by the field until 10 o'clock: chase it off (it drops
// what it took) or catch it like an outdoor visitor. State: HomeSave.thief (saveSync 'newer').
import type { Meta, Mon } from './types';
import { Rng } from './rng';
import { homeOf, petsOf, plotIds, plotState, stealAt, plotXY, FARM, CROPS, giveItem, type HomeSave } from './home';
import { species } from './dex';

const hash = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };

export interface ThiefSave { /** the local day number it was checked on */ d: number; /** the tile it took (none = it didn't come) */ i?: number; sp?: string; good?: string; /** chased off / caught */ gone?: 1; /** what kept it away */ why?: string }
/** Final forms that raid fields (a caught one stays as it is). */
export const THIEVES = ['raticate', 'linoone', 'greedent', 'fearow', 'quagsire', 'thievul', 'liepard', 'sableye'];
export const THIEF_BASE = 0.35;
export const THIEF_MIN = 0.05;
/** Abilities that watch or protect: any farm Pokemon with one keeps the thief away. */
export const GUARD_ABILITIES: Record<string, string> = {
  intimidate: '위협', keeneye: '날카로운눈', frisk: '통찰', pressure: '프레셔', flowerveil: '플라워베일', leafguard: '리프가드', friendguard: '프렌드가드',
};
export const SCARECROW = 'decor_g_scarecrow';
/** The morning hours the thief is checked from and stays until. */
export const THIEF_FROM = 5, THIEF_UNTIL = 10;

const bst = (sp: string) => { const b = species(sp).baseStats; return b.hp + b.atk + b.def + b.spa + b.spd + b.spe; };
/** Tonight's odds and, if something keeps it away, what. */
export function thiefOdds(meta: Meta): { p: number; why?: string } {
  const h = homeOf(meta);
  if (h.placed.some(p => p.map === FARM && p.id === SCARECROW)) return { p: 0, why: '허수아비' };
  const pets: Mon[] = petsOf(meta);
  const guard = pets.find(m => GUARD_ABILITIES[m.ability]);
  if (guard) return { p: 0, why: `${guard.nickname || species(guard.species).name}의 ${GUARD_ABILITIES[guard.ability]}` };
  let p = THIEF_BASE;
  for (const m of pets) {
    const ts = species(m.species).types;
    if (ts.includes('Dark') || ts.includes('Fighting')) p -= 0.07;
    if (bst(m.species) >= 500) p -= 0.04;
  }
  return { p: Math.max(THIEF_MIN, p) };
}
const localDay = (t: number) => { const d = new Date(t); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 86_400_000); };
/** The morning check (once a day, from THIEF_FROM o'clock): maybe a tile was taken in the night. Returns the new state if it ran. */
export function thiefCheck(meta: Meta, now = Date.now()): ThiefSave | null {
  const h = homeOf(meta), d = localDay(now);
  if (new Date(now).getHours() < THIEF_FROM || h.thief?.d === d) return null;
  const o = thiefOdds(meta);
  const rng = new Rng(hash(`thief:${meta.wildSalt ?? 0}:${d}`));
  const roll = rng.next(), sp = rng.pick(THIEVES);
  const ripe = plotIds(h).filter(i => plotXY(i).map === FARM && plotState(h, i, now) === 'ripe').sort((a, b) => a - b);
  let t: ThiefSave = { d };
  if (o.why) t.why = o.why;
  else if (ripe.length && roll < o.p) {
    const i = ripe[rng.int(0, ripe.length - 1)]!, good = h.field[i]?.c;
    if (good && stealAt(h, i, now)) t = { d, i, sp, good };
  }
  h.thief = t;
  return t;
}
/** The thief still by the field this morning (for the farm), else null. */
export function thiefHere(h: HomeSave, now = Date.now()): (ThiefSave & { x: number; y: number }) | null {
  const t = h.thief;
  if (!t || t.i === undefined || t.gone || t.d !== localDay(now)) return null;
  const hr = new Date(now).getHours();
  if (hr < THIEF_FROM || hr >= THIEF_UNTIL) return null;
  const { x, y } = plotXY(t.i);
  return { ...t, x, y };
}
/** Chase it off: it runs and drops one of what it took. */
export function chaseThief(meta: Meta): string | null {
  const h = homeOf(meta), t = h.thief;
  if (!t || t.i === undefined || t.gone) return null;
  t.gone = 1;
  if (t.good && CROPS[t.good as keyof typeof CROPS]) { giveItem(h, `good:${t.good}` as never, 1); return t.good; }
  return '';
}
/** It was caught (catch.ts did the rest). */
export function thiefCaught(meta: Meta) { const t = homeOf(meta).thief; if (t) t.gone = 1; }
/** The catch id for this morning's thief (a visitor of the plaza for the catch rules). */
export const thiefId = (t: ThiefSave) => `thief:${t.sp}:${t.d}`;
