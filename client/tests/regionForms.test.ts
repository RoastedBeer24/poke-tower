// The 포모나 regional forms (game/battle/regionForms.ts): data, learnset, the night-only stone evolution, pools and a reload fuzz.
import { describe, it, expect } from 'vitest';
import { Dex, species, koSpecies, evolutions, evoConditionMet, evoConditionText, levelMoves, tmMoves, ALL_SPECIES } from '../src/game/dex';
import { afterBattle, newRun } from '../src/game/run';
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
  it('Starmie-Pomona: Dark/Psychic shuriken with 기습수리검, from a Staryu that fainted 10 times + a Water Stone', () => {
    const s = species('starmiepomona');
    expect(s.types).toEqual(['Dark', 'Psychic']);
    expect(s.baseStats).toEqual({ hp: 60, atk: 100, def: 85, spa: 65, spd: 85, spe: 125 });
    expect(s.abilities).toMatchObject({ 0: 'Mimicry', 1: 'Color Change', H: 'Protean' });
    expect(koSpecies('starmiepomona')).toContain('포모나');
    const lv = levelMoves('starmiepomona').map(([, m]) => m), all = new Set([...lv, ...tmMoves('starmiepomona')]);
    expect(lv).toContain('throwshuriken');
    for (const m of ['knockoff', 'nightslash', 'psychocut', 'uturn', 'psychic', 'rapidspin']) expect(all.has(m), m).toBe(true);
    for (const m of ['hydropump', 'surf', 'scald', 'icebeam', 'thunderbolt']) expect(all.has(m), m).toBe(false);
    const e = evolutions('staryu').find(x => x.to === 'starmiepomona')!;
    expect(e).toMatchObject({ by: 'item', item: 'waterstone', faints: 10 });
    expect(evoConditionMet(e, { faints: 9 }, true)).toBe(false);
    expect(evoConditionMet(e, { faints: 10 }, false)).toBe(true);
    expect(evoConditionText(e)).toBe('10번 이상 기절한 뒤');
    expect(evoConditionMet(evolutions('staryu').find(x => x.to === 'starmie')!, {}, false)).toBe(true);
  });
  it('Noctowl-Pomona: Grass/Fairy druid with 포레스트랩, from Hoothoot with a Leaf Stone', () => {
    const s = species('noctowlpomona');
    expect(s.types).toEqual(['Grass', 'Fairy']);
    expect(s.baseStats).toEqual({ hp: 120, atk: 105, def: 60, spa: 31, spd: 95, spe: 41 });
    expect(s.abilities).toMatchObject({ 0: 'Keen Eye', 1: 'Harvest', H: 'Grassy Surge' });
    const lv = levelMoves('noctowlpomona').map(([, m]) => m), all = new Set([...lv, ...tmMoves('noctowlpomona')]);
    expect(lv).toContain('forestrap');
    for (const m of ['hornleech', 'woodhammer', 'playrough', 'leechseed', 'hypnosis', 'roost']) expect(all.has(m), m).toBe(true);
    for (const m of ['airslash', 'hurricane', 'bravebird', 'psychic', 'extrasensory']) expect(all.has(m), m).toBe(false);
    const e = evolutions('hoothoot').find(x => x.to === 'noctowlpomona')!;
    expect(e).toMatchObject({ by: 'item', item: 'leafstone' });
    expect(evoConditionMet(e, {}, false)).toBe(true);
    expect(evolutions('hoothoot').find(x => x.to === 'noctowl')).toMatchObject({ by: 'level', level: 20 });
  });
  it('Mightyena-Pomona: Psychic/Ice, from Poochyena with a Dawn Stone at night', () => {
    const s = species('mightyenapomona');
    expect(s.types).toEqual(['Psychic', 'Ice']);
    expect(s.baseStats).toEqual({ hp: 60, atk: 105, def: 60, spa: 30, spd: 60, spe: 105 });
    expect(s.abilities).toMatchObject({ 0: 'Magic Mirror', 1: 'Sheer Force', H: 'Tangled Feet' });
    const lv = levelMoves('mightyenapomona').map(([, m]) => m), all = new Set([...lv, ...tmMoves('mightyenapomona')]);
    for (const m of ['icefang', 'psychicfangs', 'iciclecrash', 'crunch', 'suckerpunch']) expect(all.has(m), m).toBe(true);
    expect(all.has('firefang')).toBe(false);
    const e = evolutions('poochyena').find(x => x.to === 'mightyenapomona')!;
    expect(e).toMatchObject({ by: 'item', item: 'dawnstone', night: true });
    expect(evoConditionText(e)).toBe('밤에');
  });
  it('a climb counts faints of Pokemon that fought and went down', () => {
    const a = mon('staryu', ['tackle']), b = mon('pikachu', ['tackle']), c = mon('eevee', ['tackle']);
    a.hp = 0; c.hp = 0; // c was down before the battle and did not take part
    const run = newRun({ ascension: 0, region: 'kanto', gimmicks: { mega: false, z: false, dmax: false, tera: false }, faint: 'revive', exp: 'all' }, [a, b, c]);
    afterBattle(run, { kind: 'wild', wild: mon('rattata', ['tackle']) } as never, { won: true, participants: [a.uid, b.uid], defeated: [] } as never);
    expect(run.party.find(m => m.uid === a.uid)?.faints).toBe(1);
    expect(run.party.find(m => m.uid === b.uid)?.faints).toBeUndefined();
    expect(run.party.find(m => m.uid === c.uid)?.faints).toBeUndefined();
  });
  it('is drawn like any species and passes the team check', () => {
    expect(ALL_SPECIES).toContain('musharnapomona');
    expect(ALL_SPECIES).toContain('starmiepomona');
    expect(ALL_SPECIES).toContain('noctowlpomona');
    expect(ALL_SPECIES).toContain('mightyenapomona');
    const m = mon('musharnapomona', ['terrorgas', 'hex', 'mysticalfire', 'calmmind']);
    expect(cleanMon(clone(m))?.species).toBe('musharnapomona');
  });
  it('battle fuzz: saves, resumes and plays out the same', () => {
    const team = [
      mon('musharnapomona', ['terrorgas', 'hex', 'mysticalfire', 'willowisp'], 'leftovers'),
      mon('musharnapomona', ['shadowball', 'flamethrower', 'nastyplot', 'destinybond'], 'lifeorb'),
      mon('starmiepomona', ['throwshuriken', 'knockoff', 'psychocut', 'uturn'], 'lifeorb'),
      mon('noctowlpomona', ['forestrap', 'hornleech', 'playrough', 'spikyshield'], 'sitrusberry'),
      mon('mightyenapomona', ['iciclecrash', 'psychicfangs', 'suckerpunch', 'iceshard'], 'choiceband'),
      mon('tyranitar', ['crunch', 'stoneedge', 'dragondance', 'earthquake'], 'choicescarf'),
    ];
    const problems: string[] = [];
    for (let r = 0; r < seeds(2, 6); r++) for (const doubles of [false, true]) {
      const n = doubles ? 4 : 3;
      const p1 = [...team.slice(r % team.length), ...team].slice(0, n), p2 = [...team.slice((r + 2) % team.length), ...team].slice(0, n);
      const seed = 8100 + r * 7 + (doubles ? 1 : 0);
      const make = (): ControllerConfig => ({ p1: clone(p1), p2: clone(p2), kind: 'trainer', doubles, seed, canForfeit: true, gimmicks: ALL_ON, enemyGimmicks: true, ai: { p2: 3 } });
      check(`pomona ${doubles ? 'doubles' : 'singles'} ${r}`, { make }, seed, problems);
    }
    expect(problems).toEqual([]);
  }, 300_000);
});
