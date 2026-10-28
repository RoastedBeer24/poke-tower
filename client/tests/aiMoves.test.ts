// The AI must not pick moves that are sure to fail right now (the simulator only says "하지만 실패했다!").
import { describe, it, expect } from 'vitest';
import { BattleController } from '../src/game/battle/controller';
import { createMon } from '../src/game/mon';
import type { Mon } from '../src/game/types';

type Spec = [string, string[], Partial<Mon>?];
const mk = (s: Spec) => Object.assign(createMon(s[0], { level: 50, moves: s[1], nature: 'hardy' }), { item: undefined }, s[2] ?? {});

/** The moves the AI side (p2, skill 3) used over a few turns, the player using move slot 0 every turn. */
function aiMoves(p1: Spec, p2: Spec, turns = 4, seed = 3): string[] {
  const ctl = new BattleController({ p1: [mk(p1)], p2: [mk(p2)], kind: 'trainer', gimmicks: {}, ai: { p2: 3 }, seed } as never);
  ctl.start();
  for (let t = 0; t < turns && !ctl.done; t++) ctl.choose('p1', 0, { kind: 'move', slot: 0 });
  const log = (ctl as unknown as { s: { battle: { log: string[] } } }).s.battle.log;
  return log.filter(l => l.startsWith('|move|p2a')).map(l => l.split('|')[3]);
}

describe('AI move choice', () => {
  it('no Dream Eater on a Pokemon that is awake', () => {
    for (const seed of [1, 2, 3]) expect(aiMoves(['blissey', ['splash']], ['hypno', ['dreameater', 'confusion']], 3, seed)).not.toContain('Dream Eater');
  });
  it('Fake Out only on the first turn out', () => {
    for (const seed of [1, 2, 3]) expect(aiMoves(['blissey', ['splash']], ['ambipom', ['fakeout', 'growl']], 4, seed).slice(1)).not.toContain('Fake Out');
  });
  it('no Sucker Punch on a Pokemon with only status moves', () => {
    for (const seed of [1, 2, 3]) expect(aiMoves(['blissey', ['splash', 'growl']], ['absol', ['suckerpunch', 'scratch']], 3, seed)).not.toContain('Sucker Punch');
  });
  it('no Counter on a foe with no physical moves, no Mirror Coat on one with no special moves', () => {
    for (const seed of [1, 2]) {
      expect(aiMoves(['alakazam', ['psychic']], ['hitmontop', ['counter', 'rapidspin']], 3, seed)).not.toContain('Counter');
      expect(aiMoves(['machamp', ['crosschop']], ['wobbuffet', ['mirrorcoat', 'charm', 'tackle']], 2, seed)).not.toContain('Mirror Coat');
    }
  });
  it('no Snore or Sleep Talk while awake, no Poltergeist on a Pokemon with no item', () => {
    for (const seed of [1, 2]) {
      expect(aiMoves(['blissey', ['splash']], ['snorlax', ['snore', 'tackle']], 3, seed)).not.toContain('Snore');
      expect(aiMoves(['slowbro', ['splash']], ['dusknoir', ['poltergeist', 'shadowsneak']], 3, seed)).not.toContain('Poltergeist');
    }
  });
  it('weight-based moves are scored by their real power: Low Kick and Heavy Slam only when they hit hard', () => {
    for (const seed of [1, 2, 3]) {
      // Low Kick on a 460 kg Snorlax has 120 power, on a 6 kg Pikachu 20 (its listed power is 0).
      expect(aiMoves(['snorlax', ['splash'], { level: 100 }], ['machamp', ['brickbreak', 'lowkick']], 1, seed), `seed ${seed}`).toEqual(['Low Kick']);
      expect(aiMoves(['pikachu', ['splash'], { level: 100 }], ['machamp', ['lowkick', 'rocksmash']], 1, seed), `seed ${seed}`).toEqual(['Rock Smash']);
      // Heavy Slam from a 460 kg Snorlax: 120 power on Pikachu, 40 on a 950 kg Groudon.
      expect(aiMoves(['pikachu', ['splash'], { level: 100 }], ['snorlax', ['smartstrike', 'heavyslam']], 1, seed), `seed ${seed}`).toEqual(['Heavy Slam']);
      expect(aiMoves(['groudon', ['splash'], { level: 100 }], ['snorlax', ['heavyslam', 'smartstrike']], 1, seed), `seed ${seed}`).toEqual(['Smart Strike']);
    }
  });
  it('Hidden Power is scored as the Dark move it is here (not a Normal move a Ghost is immune to)', () => {
    for (const seed of [1, 2, 3]) expect(aiMoves(['gengar', ['splash'], { level: 100 }], ['alakazam', ['dazzlinggleam', 'hiddenpower']], 1, seed), `seed ${seed}`).toEqual(['Hidden Power']);
  });
});
