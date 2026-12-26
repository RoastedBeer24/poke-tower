// Battle fuzz for the Pokemon Champions layer and this game's own abilities (battle/champions.ts, battle/custom.ts):
// every new Mega Evolution (holding its stone) and every new / changed ability, in singles and doubles, saved +
// reloaded at every request (tests/fuzzHarness.ts).
import { describe, it, expect } from 'vitest';
import { check, seeds, ALL_ON, clone } from './fuzzHarness';
import type { ControllerConfig } from '../src/game/battle/controller';
import { Dex } from '../src/game/dex';
import { NEW_MEGAS } from '../src/game/battle/champions';
import { FAN_MEGAS } from '../src/game/battle/custom';
import { makeSet } from '../src/game/facility/sets';
import { Rng } from '../src/game/rng';
import { createMon } from '../src/game/mon';
import type { Mon } from '../src/game/types';

const ABILITIES = ['sandspirit', 'savagefang', 'flamerush', 'blazingfur', 'meteorfist', 'santasack', 'sharpmelody', 'gorgeouswings', 'toxicscales',
  'auraguard', 'specialorder', 'megasol', 'piercingdrill', 'dragonize', 'eelevate', 'firemane', 'spicyspray', 'unseenfist', 'emergencyexit', 'wimpout',
  'toxicboost', 'flashfire', 'naturalcure', 'regenerator', 'healer', 'stalwart', 'berserk', 'angershell', 'powerconstruct',
  'simianmastery', 'keenpincer', 'queenscommand', 'steelworker', 'xrayvision', 'weaving', 'cunning', 'parasitism', 'hornofplenty', 'selflessness', 'sandhardening'];

function megaMon(id: string, seed: number): Mon {
  const sp = Dex.species.get(id);
  const base = Dex.species.get((sp as { changesFrom?: string }).changesFrom ?? sp.baseSpecies); // e.g. Tatsugiri-Droopy, Meowstic-F
  const set = makeSet(new Rng(seed), base.id, 50);
  return { ...set, item: Dex.items.get(sp.requiredItem!).id };
}

describe('battle fuzz: Champions layer', () => {
  it('every new Mega Evolution and new ability saves, resumes and plays out the same', () => {
    const megas = [...NEW_MEGAS.filter(id => !/^zygarde/.test(id)), ...Object.keys(FAN_MEGAS)].map((id, i) => megaMon(id, 300 + i));
    megas.push(createMon('zygarde', { level: 50, ability: 'powerconstruct', moves: ['coreenforcer', 'thousandarrows', 'dragondance', 'substitute'], item: 'zygardite', rng: new Rng(9), shinyChance: 0 }));
    const abil = ABILITIES.map((a, i) => ({ ...makeSet(new Rng(500 + i), ['garchomp', 'urshifu', 'flygon', 'mightyena', 'rapidash', 'flareon', 'zangoose', 'blissey', 'golisopod', 'dewgong'][i % 10], 50), ability: a }));
    // The new signature moves, on their owners with the new abilities.
    abil.push(createMon('hitmonchan', { level: 50, ability: 'weaving', moves: ['dempseyroll', 'machpunch', 'drainpunch', 'bulkup'], rng: new Rng(3), shinyChance: 0 }));
    abil.push(createMon('flygon', { level: 50, ability: 'sandspirit', moves: ['sandtempest', 'dracometeor', 'dig', 'uturn'], rng: new Rng(5), shinyChance: 0 }));
    abil.push(createMon('probopass', { level: 50, ability: 'steelworker', moves: ['tripleunit', 'stealthrock', 'earthpower', 'protect'], item: 'loadeddice', rng: new Rng(4), shinyChance: 0 }));
    const problems: string[] = [];
    const rounds = seeds(1, 3);
    for (let r = 0; r < rounds; r++) {
      for (let i = 0; i < megas.length; i += 3) {
        const doubles = (i / 3 + r) % 2 === 1;
        const n = doubles ? 4 : 3;
        const p1 = [...megas.slice(i, i + 3), ...abil.slice((i + r) % abil.length, (i + r) % abil.length + 1)].slice(0, n);
        const p2 = [...abil.slice((i * 2 + r) % abil.length), ...abil].slice(0, n - 1).concat(megas[(i + 7) % megas.length]);
        const seed = 4000 + i * 11 + r;
        const make = (): ControllerConfig => ({ p1: clone(p1), p2: clone(p2), kind: 'trainer', doubles, seed, canForfeit: true, gimmicks: ALL_ON, enemyGimmicks: true, ai: { p2: 3 } });
        check(`champions ${p1.map(m => m.species).join(',')} vs ${p2.map(m => m.species).join(',')}${doubles ? ' (doubles)' : ''}`, { make }, seed, problems);
      }
    }
    expect(problems).toEqual([]);
  }, 300_000);
});
