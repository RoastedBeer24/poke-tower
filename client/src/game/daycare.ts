// 해송 키우미집 (Emerald's Day Care): leave up to two box Pokémon; they gain experience as you walk (up to the badge
// level cap), and a compatible pair now and then leaves an egg. Eggs travel in the egg case (meta.asdal.eggs, not the
// box, so they never end up in a battle) and hatch after enough steps into a level-5 Pokémon in the box. Steps are counted by the town (TownLobby `onMove`). State: meta.asdal.daycare.
import type { Meta, Mon } from './types';
import { species, baseForm, Dex } from './dex';
import { createMon, gainExp, evTotal } from './mon';
import { deposit, storageOf, boxFull } from './storage';

export interface Egg { species: string; steps: number; shiny?: boolean; from: string }
export interface DayCare { mons: Mon[]; steps: number; egg?: boolean; gained?: Record<string, number> }
export const EGG_CASE = 6;
export const STEPS_PER_EGG_ROLL = 256;

export const dayCareOf = (meta: Meta): DayCare => { const a = (meta.asdal ??= {}); return (a.daycare ??= { mons: [], steps: 0 }); };
export const eggsOf = (meta: Meta): Egg[] => { const a = (meta.asdal ??= {}); return (a.eggs ??= []); };

/** Can these two make an egg? (Egg groups, genders, Ditto; never the Undiscovered group.) */
export function compatible(a: Mon, b: Mon): number {
  const sa = species(a.species), sb = species(b.species);
  const ga = sa.eggGroups as string[], gb = sb.eggGroups as string[];
  if (ga.includes('Undiscovered') || gb.includes('Undiscovered')) return 0;
  const dittoA = sa.baseSpecies === 'Ditto', dittoB = sb.baseSpecies === 'Ditto';
  if (dittoA && dittoB) return 0;
  if (dittoA || dittoB) return sa.baseSpecies === sb.baseSpecies ? 0.5 : 0.25;
  if (!ga.some(g => gb.includes(g))) return 0;
  if (a.gender === 'N' || b.gender === 'N' || a.gender === b.gender) return 0;
  return sa.baseSpecies === sb.baseSpecies ? 0.5 : 0.25;
}
/** What a pair's egg hatches into: the mother's (or the non-Ditto's) first form. */
export function eggSpecies(a: Mon, b: Mon): string {
  const mother = species(a.species).baseSpecies === 'Ditto' ? b : species(b.species).baseSpecies === 'Ditto' ? a : a.gender === 'F' ? a : b;
  return baseForm(mother.species);
}
/** Steps to hatch: stronger species take longer. */
export function hatchSteps(sp: string): number {
  const s = species(sp);
  const bst = Object.values(s.baseStats).reduce((x, y) => x + y, 0);
  return Math.max(400, Math.min(1600, 400 + (bst - 300) * 3));
}

export function leave(meta: Meta, uid: string): boolean {
  const d = dayCareOf(meta), st = storageOf(meta);
  if (d.mons.length >= 2) return false;
  const i = st.mons.findIndex(m => m.uid === uid);
  if (i < 0) return false;
  d.mons.push(st.mons.splice(i, 1)[0]);
  (d.gained ??= {})[uid] = 0;
  return true;
}
/** Take one back: the experience it gained while you walked (capped), into the box. */
export function takeBack(meta: Meta, uid: string, cap: number): { mon: Mon; levels: number } | null {
  const d = dayCareOf(meta), st = storageOf(meta);
  const i = d.mons.findIndex(m => m.uid === uid);
  if (i < 0 || boxFull(st)) return null;
  const mon = d.mons.splice(i, 1)[0];
  const before = mon.level;
  const exp = d.gained?.[uid] ?? 0;
  if (mon.level < cap) gainExp(mon, exp);
  if (mon.level > cap) mon.level = Math.max(before, cap);
  delete d.gained?.[uid];
  mon.evBought ??= evTotal(mon.evs); // a boarder keeps its effort values (only new Pokemon start at zero)
  deposit(meta, [mon]);
  return { mon, levels: mon.level - before };
}
/** A walked step: experience for the boarders, an egg roll every 256 steps, the eggs in the case get closer. */
export function walk(meta: Meta, n = 1): { hatched: Mon[]; newEgg: boolean } {
  const d = dayCareOf(meta);
  const out = { hatched: [] as Mon[], newEgg: false };
  for (const m of d.mons) (d.gained ??= {})[m.uid] = (d.gained[m.uid] ?? 0) + n;
  const before = Math.floor(d.steps / STEPS_PER_EGG_ROLL);
  d.steps += n;
  if (d.mons.length === 2 && !d.egg && Math.floor(d.steps / STEPS_PER_EGG_ROLL) > before) {
    const chance = compatible(d.mons[0], d.mons[1]);
    if (chance && Math.random() < chance) { d.egg = true; out.newEgg = true; }
  }
  const eggs = eggsOf(meta);
  for (const e of eggs) e.steps -= n;
  for (const e of eggs.filter(x => x.steps <= 0)) {
    const mon = createMon(e.species, { level: 5, shinyChance: e.shiny ? 1 : 0 });
    mon.rec = { from: '해송 키우미집의 알', at: Date.now() };
    if (deposit(meta, [mon])) {
      out.hatched.push(mon);
      if (!meta.seen.includes(mon.species)) meta.seen.push(mon.species);
      if (!meta.caught.includes(mon.species)) meta.caught.push(mon.species);
    } else e.steps = 1;   // the box is full: it waits
  }
  (meta.asdal ??= {}).eggs = eggs.filter(x => x.steps > 0);
  return out;
}
/** Pick up the egg the old woman found. */
export function takeEgg(meta: Meta): Egg | null {
  const d = dayCareOf(meta), eggs = eggsOf(meta);
  if (!d.egg || d.mons.length < 2 || eggs.length >= EGG_CASE) return null;
  const sp = eggSpecies(d.mons[0], d.mons[1]);
  const egg: Egg = { species: sp, steps: hatchSteps(sp), shiny: Math.random() < 1 / 512, from: Dex.species.get(sp).name };
  eggs.push(egg);
  d.egg = false;
  return egg;
}
