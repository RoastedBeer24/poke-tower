// Pokemon Champions' balance (battle/champions.ts) and the new Mega Evolutions, game-wide.
import { describe, it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { Dex, koSpecies, koItem, koAbility } from '../src/game/dex';
import { NEW_MEGAS, CHAMPIONS_SKIPPED } from '../src/game/battle/champions';

const mon = (sp: string, ability: string, moves: string[], item = '') => createMon(sp, { level: 50, ability, moves, item, rng: new Rng(1), shinyChance: 0 });

describe('Pokemon Champions', () => {
  it('moves / abilities follow the latest patch (1.3.0)', () => {
    expect(Dex.moves.get('rockslide')).toMatchObject({ accuracy: 95 });
    expect(Dex.moves.get('rockslide').secondary?.chance).toBe(20);
    expect(Dex.moves.get('freezedry').exists).toBe(true);
    expect(CHAMPIONS_SKIPPED.length).toBeLessThanOrEqual(1);
  });

  it('Toxic Boost doubles physical moves', () => {
    const hit = (ability: string) => {
      const a = mon('zangoose', ability, ['facade']);
      const s = new BattleSession({ player: [a], enemy: [mon('snorlax', 'thickfat', ['calmmind'])], gimmicks: { mega: false, z: false, dmax: false, tera: false }, seed: 3, kind: 'trainer' });
      s.battle.p1.active[0]!.setStatus('psn');
      s.battle.makeChoices('move 1', 'move 1');
      const t = s.battle.p2.active[0]!;
      return t.maxhp - t.hp;
    };
    expect(hit('toxicboost') / hit('immunity')).toBeGreaterThan(1.8);
  });

  it('paralysis stops a turn about 1 in 8', () => {
    let full = 0, n = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const s = new BattleSession({ player: [mon('snorlax', 'thickfat', ['calmmind'])], enemy: [mon('blissey', 'naturalcure', ['calmmind'])], gimmicks: { mega: false, z: false, dmax: false, tera: false }, seed, kind: 'trainer' });
      s.battle.p1.active[0]!.setStatus('par');
      s.battle.makeChoices('move 1', 'move 1');
      n++;
      if (/cant\|p1a: [^|]+\|par/.test(s.battle.log.join('\n'))) full++;
    }
    expect(full / n).toBeLessThan(0.22);
  });

  it('the new Mega Evolutions are usable, with Korean names', () => {
    expect(NEW_MEGAS.length).toBeGreaterThanOrEqual(45);
    for (const id of ['meganiummega', 'darkraimega', 'zeraoramega', 'magearnamega', 'zygardemega', 'starmiemega']) {
      const sp = Dex.species.get(id);
      expect(sp.exists, id).toBe(true);
      expect(sp.isNonstandard ?? null, id).toBe(null);
      expect(koSpecies(id), id).not.toMatch(/[A-Za-z]{3}/);
    }
    expect(Dex.items.get('meganiumite').isNonstandard ?? null).toBe(null);
    expect(koItem('meganiumite')).not.toBe('');
    expect(koAbility('megasol')).toBe('메가솔라');
  });

  it('Meganium mega evolves in battle', () => {
    const s = new BattleSession({ player: [mon('meganium', 'overgrow', ['gigadrain'], 'meganiumite')], enemy: [mon('snorlax', 'thickfat', ['calmmind'])], gimmicks: { mega: true, z: false, dmax: false, tera: false }, seed: 1, kind: 'trainer' });
    s.battle.makeChoices('move 1 mega', 'move 1');
    expect(s.battle.p1.active[0]!.species.id).toBe('meganiummega');
  });
});
