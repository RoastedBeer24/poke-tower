// The 포모나 regional forms (game/battle/regionForms.ts): data, learnset, the night-only stone evolution, pools and a reload fuzz.
import { describe, it, expect } from 'vitest';
import { Dex, species, koSpecies, evolutions, levelMoves, tmMoves, ALL_SPECIES } from '../src/game/dex';
import { REGION_FORMS } from '../src/game/battle/custom';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { cleanMon } from '../src/game/validMon';
import { isNight } from '../src/game/daylight';
import { check, clone, seeds, ALL_ON } from './fuzzHarness';
import type { ControllerConfig } from '../src/game/battle/controller';

const mon = (sp: string, moves: string[], item?: string) => createMon(sp, { level: 50, moves, item, rng: new Rng(1), shinyChance: 0 });

describe('포모나 regional forms', () => {
  it('Musharna-Pomona: Ghost/Fire, the planned stats and abilities, Korean name', () => {
    const s = species('musharnapomona');
    expect(s.exists).toBe(true);
    expect(s.types).toEqual(['Ghost', 'Fire']);
    expect(s.baseStats).toEqual({ hp: 96, atk: 44, def: 55, spa: 117, spd: 106, spe: 69 });
    expect(s.abilities).toMatchObject({ 0: 'Cursed Body', 1: 'Oblivious', H: 'Levitate' });
    expect(s.baseSpecies).toBe('Musharna');
    expect(koSpecies('musharnapomona')).toContain('포모나');
    expect(Object.keys(REGION_FORMS)).toContain('musharnapomona');
  });
  it('learns 공포가스 and fire / ghost moves, not the psychic ones', () => {
    const lv = levelMoves('musharnapomona').map(([, m]) => m), tm = tmMoves('musharnapomona');
    const all = new Set([...lv, ...tm]);
    for (const m of ['terrorgas', 'hex', 'willowisp', 'mysticalfire', 'flamethrower', 'shadowball']) expect(all.has(m), m).toBe(true);
    for (const m of ['psybeam', 'psychicterrain', 'expandingforce', 'moonblast']) expect(all.has(m), m).toBe(false);
    for (const m of all) expect(Dex.moves.get(m).exists, m).toBe(true);
  });
  it('Munna becomes it with a Moon Stone, at night only', () => {
    const evos = evolutions('munna');
    expect(evos.find(e => e.to === 'musharna')).toMatchObject({ by: 'item', item: 'moonstone' });
    expect(evos.find(e => e.to === 'musharnapomona')).toMatchObject({ by: 'item', item: 'moonstone', night: true });
    expect(isNight(new Date(2026, 0, 1, 23, 0))).toBe(true);
    expect(isNight(new Date(2026, 0, 1, 13, 0))).toBe(false);
  });
  it('is drawn like any species and passes the team check', () => {
    expect(ALL_SPECIES).toContain('musharnapomona');
    const m = mon('musharnapomona', ['terrorgas', 'hex', 'mysticalfire', 'calmmind']);
    expect(cleanMon(clone(m))?.species).toBe('musharnapomona');
  });
  it('battle fuzz: saves, resumes and plays out the same', () => {
    const team = [
      mon('musharnapomona', ['terrorgas', 'hex', 'mysticalfire', 'willowisp'], 'leftovers'),
      mon('musharnapomona', ['shadowball', 'flamethrower', 'nastyplot', 'destinybond'], 'lifeorb'),
      mon('garchomp', ['earthquake', 'dragonclaw', 'swordsdance', 'firefang']),
      mon('tyranitar', ['crunch', 'stoneedge', 'dragondance', 'earthquake'], 'choicescarf'),
    ];
    const problems: string[] = [];
    for (let r = 0; r < seeds(2, 6); r++) for (const doubles of [false, true]) {
      const n = doubles ? 4 : 3;
      const p1 = [...team.slice(r % 4), ...team].slice(0, n), p2 = [...team.slice((r + 2) % 4), ...team].slice(0, n);
      const seed = 8100 + r * 7 + (doubles ? 1 : 0);
      const make = (): ControllerConfig => ({ p1: clone(p1), p2: clone(p2), kind: 'trainer', doubles, seed, canForfeit: true, gimmicks: ALL_ON, enemyGimmicks: true, ai: { p2: 3 } });
      check(`pomona ${doubles ? 'doubles' : 'singles'} ${r}`, { make }, seed, problems);
    }
    expect(problems).toEqual([]);
  }, 300_000);
});
