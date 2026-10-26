import { describe, it, expect } from 'vitest';
import { FACILITIES, isBossBattle, isRematch, makeOpponent, winBp } from '../src/game/facility/facility';

describe('frontier brain rematches', () => {
  it('come every 28 battles after the gold one, stronger', () => {
    const t = FACILITIES.tower;
    expect(isRematch(t, 48)).toBe(false);
    expect(isRematch(t, 76)).toBe(true);
    expect(isBossBattle(t, 104)).toBe(true);
    expect(isBossBattle(t, 77)).toBe(false);
    const o = makeOpponent({ id: 'tower', level: 50, seed: 1, wins: 76, team: [] });
    expect(o.title).toContain('재대결');
    expect(o.team.map(m => m.species)).toEqual(['metagross', 'garchomp', 'tyranitar']);
    expect(winBp(t, 77)).toBeGreaterThan(winBp(t, 76));
    const h = makeOpponent({ id: 'house', level: 50, seed: 3, wins: 76, team: [] });
    expect(h.team).toHaveLength(4);
  });
});
