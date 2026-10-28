import { it, expect } from 'vitest';
import { monAtlas, fieldKey } from '../src/ui/assets';
import { fieldLook, formeShows } from '../src/game/battle/look';

it('Minior shows its core out of battle and its own colour’s shell on the field', () => {
  // Showdown's "minior" is the red core: the box shows the core, as the games do.
  expect(monAtlas('minior')[0]).toMatch(/\/pokemon\/774-red$/);
  expect(monAtlas('miniororange')[0]).toMatch(/\/pokemon\/774-orange$/);
  // Minior-Meteor is one forme for every colour: the sprite follows the Pokemon's own core.
  expect(fieldKey('miniormeteor', 'miniororange')).toBe('774-orange-meteor');
  expect(fieldKey('miniormeteor', 'minior')).toBe('774-red-meteor');
  expect(fieldKey('minior', 'minior')).toBeUndefined();
  expect(monAtlas('miniormeteor', { back: true, key: fieldKey('miniormeteor', 'miniorblue') })[0]).toMatch(/\/pokemon\/back\/774-blue-meteor$/);
  // Comes out in its shell above half HP (Shields Down), as its core below it or with another ability.
  expect(fieldLook('miniororange', 261, 261, 'shieldsdown')).toBe('miniormeteor');
  expect(fieldLook('miniororange', 100, 261, 'shieldsdown')).toBe('miniororange');
  expect(fieldLook('minior', 60, 100, 'Shields Down')).toBe('miniormeteor');
  expect(fieldLook('minior', 60, 100, 'pressure')).toBe('minior');
  expect(fieldLook('garchomp', 100, 100, 'shieldsdown')).toBe('garchomp');
});

it('Palafin’s Hero forme waits until it comes back in', () => {
  expect(formeShows('palafin', 'palafinhero')).toBe(false);
  expect(formeShows('darmanitan', 'darmanitanzen')).toBe(true);
  expect(formeShows('miniormeteor', 'miniororange')).toBe(true);
});
