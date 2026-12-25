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
import { JOB, petName } from './farmPets';
import { addLog, noteThief } from './farmLog';

const hash = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };

export interface ThiefSave { /** the local day number it was checked on */ d: number; /** the tile it took (none = it didn't come) */ i?: number; sp?: string; good?: string; /** chased off / caught */ gone?: 1; /** what kept it away */ why?: string; /** a thief that came but was driven off: its species, when, who did it and how (farmLog.ts CHASE_HOW), whose field */ by?: { sp: string; at: number; who: string; how: string; good: string } }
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
/** Abilities that keep a farm Pokemon up all night (불면 / 의기양양): each makes a visit this much rarer. */
const AWAKE = 0.1;
interface Watch { who: string; how: string }
/** Tonight's odds and, if something keeps it away, what (`why`); `watch` = the farm Pokemon that make it rarer. */
export function thiefOdds(meta: Meta): { p: number; why?: string; guard?: Watch; watch: Watch[] } {
  const h = homeOf(meta), pets: Mon[] = petsOf(meta);
  const guard = pets.find(m => GUARD_ABILITIES[m.ability]);
  if (guard) return { p: 0, why: `${petName(guard)}의 ${GUARD_ABILITIES[guard.ability]}`, guard: { who: petName(guard), how: guard.ability }, watch: [] };
  if (h.placed.some(p => p.map === FARM && p.id === SCARECROW)) return { p: 0, why: '허수아비', guard: { who: '허수아비', how: 'scarecrow' }, watch: [] };
  let p = THIEF_BASE;
  const watch: Watch[] = [];
  for (const m of pets) {
    const ts = species(m.species).types, dark = ts.includes('Dark'), who = petName(m);
    if (dark || ts.includes('Fighting')) { p -= JOB.dark; watch.push({ who, how: dark ? 'dark' : 'fighting' }); }
    if (m.ability === 'insomnia' || m.ability === 'vitalspirit') { p -= AWAKE; watch.push({ who, how: m.ability }); }
    if (bst(m.species) >= 500) { p -= 0.04; watch.push({ who, how: 'strong' }); }
  }
  return { p: Math.max(THIEF_MIN, p), watch };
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
  // The wild one comes (or doesn't) whatever lives here: with a guard, or with odds lowered below its roll, it is driven off.
  if (ripe.length && roll < THIEF_BASE) {
    const i = ripe[rng.int(0, ripe.length - 1)]!, good = h.field[i]?.c;
    const night = new Date(now); night.setHours(rng.int(1, 4), rng.int(0, 59), 0, 0);
    const at = night.getTime(), g = o.guard ?? (roll >= o.p && o.watch.length ? rng.pick(o.watch) : undefined);
    if (g && good) {
      t = { d, ...(o.why ? { why: o.why } : {}), by: { sp, at, who: g.who, how: g.how, good } };
      addLog(h, { id: `chase:${d}`, t: at, k: 'chase', sp, g: good, who: g.who, v: g.how });
      noteThief(h, sp, d, 'chased');
    } else if (good && stealAt(h, i, now)) {
      t = { d, i, sp, good };
      addLog(h, { id: `steal:${d}`, t: at, k: 'steal', sp, g: good });
      noteThief(h, sp, d, 'stole');
    }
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
export function thiefCaught(meta: Meta) {
  const h = homeOf(meta), t = h.thief;
  if (!t || t.gone) return;
  t.gone = 1;
  if (t.sp) noteThief(h, t.sp, t.d, 'caught');
}
/** The catch id for this morning's thief (a visitor of the plaza for the catch rules). */
export const thiefId = (t: ThiefSave) => `thief:${t.sp}:${t.d}`;
