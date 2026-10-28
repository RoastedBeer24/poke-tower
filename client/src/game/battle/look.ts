// How a Pokemon looks on the field when the simulator's log alone would show it wrong (battle screen).
import { species, toID } from '../dex';

/** As it comes out: Minior with Shields Down is in its shell while above half HP. The simulator names its core in the
 *  switch-in and turns it into Minior-Meteor right after, which would flash the core first; the games show the shell. */
export function fieldLook(sp: string, hp: number, maxhp: number, ability?: string): string {
  const s = species(sp);
  return s.baseSpecies === 'Minior' && s.forme !== 'Meteor' && toID(ability ?? '') === 'shieldsdown' && maxhp > 0 && hp > maxhp / 2 ? 'miniormeteor' : sp;
}

/** Whether a forme change shows at once. Zero to Hero turns Palafin into its Hero forme just before it is recalled: like
 *  the games, the Hero forme first shows when it comes back in (that switch-in names it). */
export function formeShows(now: string | undefined, next: string): boolean {
  return !(now && species(now).id === 'palafin' && species(next).id === 'palafinhero');
}
