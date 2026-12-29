import { describe, expect, it } from 'vitest';
import { sameHome, HOME_MAPS } from '../src/game/home';

describe('players on the home maps', () => {
  it('two players each in their own home do not see each other', () => {
    for (const m of [...HOME_MAPS, 'asdal/home_in']) expect(sameHome(m, 'red', 'blue')).toBe(false);
  });
  it('a visitor and the owner (or two visitors) see each other', () => {
    expect(sameHome('asdal/home_farm', 'red', 'red')).toBe(true);
    expect(sameHome('asdal/home_1f', 'Red', 'red')).toBe(true);
  });
  it('an unknown home is never shown', () => {
    expect(sameHome('asdal/home_farm', undefined, 'red')).toBe(false);
    expect(sameHome('asdal/home_farm', undefined, undefined)).toBe(false);
  });
  it('other maps go by the map alone', () => {
    expect(sameHome('mauville', undefined, 'red')).toBe(true);
    expect(sameHome('asdal/forest', undefined, undefined)).toBe(true);
  });
});
