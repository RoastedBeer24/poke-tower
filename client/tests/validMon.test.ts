import { describe, expect, it } from 'vitest';
import { cleanMon, cleanTeam } from '../src/game/validMon';

const good = { uid: 'a1', species: 'pikachu', level: 50, exp: 0, nature: 'timid', ability: 'static', item: 'lightball', moves: [{ id: 'thunderbolt', pp: 24 }], evs: { hp: 0, atk: 0, def: 0, spa: 252, spd: 4, spe: 252 }, hp: 100, teraType: 'Electric', gender: 'M', shiny: false };

describe('sent Pokemon are cleaned', () => {
  it('keeps a normal one', () => {
    const m = cleanMon(good)!;
    expect(m.species).toBe('pikachu');
    expect(m.moves.map(x => x.id)).toEqual(['thunderbolt']);
    expect(m.evs.spa + m.evs.spe + m.evs.spd).toBe(508);
  });
  it('clamps or refuses broken ones', () => {
    expect(cleanMon({ ...good, species: 'missingno' })).toBeNull();
    expect(cleanMon({ ...good, moves: [{ id: 'notamove', pp: 5 }] })).toBeNull();
    const m = cleanMon({ ...good, level: 999, evs: { hp: 999, atk: 252, def: 252, spa: 252, spd: 252, spe: 252 }, item: 'fakeitem', nature: 'x', ability: 'nope', moves: Array(8).fill(0).map((_, i) => ({ id: ['tackle', 'growl', 'thunderbolt', 'surf', 'fly', 'cut', 'tackle', 'agility'][i], pp: 99 })) })!;
    expect(m.level).toBe(100);
    expect(Object.values(m.evs).every(v => v <= 252)).toBe(true);
    expect(Object.values(m.evs).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(516);
    expect(m.item).toBeUndefined();
    expect(m.nature).toBe('serious');
    expect(m.ability).toBe('static');
    expect(m.moves.length).toBe(4);
    expect(cleanTeam([good, { ...good, species: '' }], 6)).toBeNull();
    expect(cleanTeam('x', 6)).toBeNull();
    expect(cleanTeam([good, good, good], 2)!.length).toBe(2);
  });
});
