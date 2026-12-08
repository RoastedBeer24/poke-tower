// This game's own moves and abilities (game/battle/custom.ts): 유성권 and 유성연타 for Ledian, in every battle and in 운빨.
import { describe, it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { Dex, koMove, koAbility, koMoveDesc, koAbilityDesc, levelMoves, species } from '../src/game/dex';
import { luckPools } from '../src/game/facility/sets';
import { estimateDamage } from '../src/game/battle/calc';

const G = { mega: false, z: false, dmax: false, tera: false };
const mon = (sp: string, ability: string, moves: string[]) => createMon(sp, { level: 50, ability, moves, rng: new Rng(1), shinyChance: 0 });
const lost = (ability: string, move: string, luck = false) => {
  const s = new BattleSession({ player: [mon('ledian', ability, [move])], enemy: [mon('blissey', 'naturalcure', ['calmmind'])], gimmicks: G, seed: 4, kind: 'trainer', luck });
  s.battle.makeChoices('move 1', 'move 1');
  const b = s.battle.p2.active[0]!;
  return { dmg: b.maxhp - b.hp, log: s.battle.log.join('\n') };
};

describe('this game\'s own moves and abilities', () => {
  it('data, Korean text, Ledian\'s hidden ability and level-up move', () => {
    expect(Dex.moves.get('meteorbarrage')).toMatchObject({ exists: true, type: 'Flying', basePower: 25, multihit: 3, willCrit: true, category: 'Physical' });
    expect(Dex.moves.get('meteorbarrage').flags.punch).toBeTruthy();
    expect(koMove('meteorbarrage')).toBe('유성연타');
    expect(koAbility('meteorfist')).toBe('유성권');
    expect(koMoveDesc('meteorbarrage')).toMatch(/3번/);
    expect(koAbilityDesc('meteorfist')).toMatch(/특수방어/);
    expect(species('ledian').abilities.H).toBe('Meteor Fist');
    expect(levelMoves('ledian')).toContainEqual([45, 'meteorbarrage']);
  });

  it('유성권: punches hit with Sp. Def (110) instead of Attack (35); other moves are unchanged', () => {
    for (const luck of [false, true]) {
      const fist = lost('meteorfist', 'drainpunch', luck).dmg, plain = lost('swarm', 'drainpunch', luck).dmg;
      expect(fist).toBeGreaterThan(plain * 2);
      expect(lost('meteorfist', 'aerialace', luck).dmg).toBe(lost('swarm', 'aerialace', luck).dmg);
    }
  });

  it('유성연타: three critical Flying hits', () => {
    const { log, dmg } = lost('swarm', 'meteorbarrage');
    expect(dmg).toBeGreaterThan(0);
    expect(log.match(/-crit\|p2a/g)?.length).toBe(3);
    expect(log).toMatch(/-hitcount\|p2a: [^|]+\|3/);
  });

  it('운빨 대전 draws them like any other move / ability', () => {
    for (const d of [false, true]) {
      expect(luckPools(d).moves).toContain('meteorbarrage');
      expect(luckPools(d).abilities).toContain('meteorfist');
    }
    const s = new BattleSession({ player: [mon('snorlax', 'meteorfist', ['meteorbarrage'])], enemy: [mon('blissey', 'naturalcure', ['calmmind'])], gimmicks: G, seed: 4, kind: 'trainer', luck: true });
    s.battle.makeChoices('move 1', 'move 1');
    expect(s.battle.log.join('\n')).toMatch(/-hitcount\|p2a: [^|]+\|3/);
  });

  it('the damage preview uses Sp. Def for 유성권 punches', () => {
    const side = (ability: string) => ({ mon: mon('ledian', ability, ['icepunch']), ability, item: '', hpPct: 1 });
    const foe = { mon: mon('snorlax', 'thickfat', ['rest']), ability: 'immunity', item: '', hpPct: 1 };
    const a = estimateDamage('icepunch', side('meteorfist'), foe)!, b = estimateDamage('icepunch', side('swarm'), foe)!;
    expect(a.max).toBeGreaterThan(b.max * 2);
  });
});
