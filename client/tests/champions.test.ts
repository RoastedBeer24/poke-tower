// Pokemon Champions' balance (battle/champions.ts) and the new Mega Evolutions, game-wide.
import { describe, it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { Dex, koSpecies, koItem, koItemDesc, koAbility } from '../src/game/dex';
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
    expect(koItemDesc('meganiumite')).toBe('메가니움에게 지니게 하면 배틀할 때 메가진화할 수 있는 신비한 메가스톤의 일종.');
    expect(koItemDesc('zygardite')).toMatch(/^지가르데에게/);
    expect(koAbility('megasol')).toBe('메가솔라');
  });

  it('the new Megas only exist in battle (never drawn as a Pokemon of their own)', () => {
    for (const id of NEW_MEGAS) expect(Dex.species.get(id).battleOnly, id).toBeTruthy();
    for (const id of NEW_MEGAS) expect(Dex.species.get(id).isMega, id).toBe(true);
    expect(Dex.species.get('lucario').isMega).toBeFalsy();
    expect(Dex.mod('gen9luck').species.get('absolmegaz').isMega).toBe(true);
  });

  it('Meganium mega evolves in battle', () => {
    const s = new BattleSession({ player: [mon('meganium', 'overgrow', ['gigadrain'], 'meganiumite')], enemy: [mon('snorlax', 'thickfat', ['calmmind'])], gimmicks: { mega: true, z: false, dmax: false, tera: false }, seed: 1, kind: 'trainer' });
    s.battle.makeChoices('move 1 mega', 'move 1');
    expect(s.battle.p1.active[0]!.species.id).toBe('meganiummega');
  });

  const G = { mega: true, z: false, dmax: false, tera: false };
  it('new Mega abilities follow the latest data (파동의방호, 특상)', () => {
    expect(Dex.species.get('lucariomegaz').abilities[0]).toBe('Aura Guard');
    expect(Dex.species.get('tatsugiricurlymega').abilities[0]).toBe('Special Order');
    expect(Dex.species.get('garchompmegaz').abilities[0]).toBe('Levitate');
    expect(koAbility('auraguard')).toBe('파동의방호');
    expect(koAbility('specialorder')).toBe('특상');
    const lost = (ability: string) => {
      const s = new BattleSession({ player: [mon('snorlax', 'thickfat', ['bodyslam'])], enemy: [mon('lucario', ability, ['calmmind'])], gimmicks: G, seed: 2, kind: 'trainer' });
      s.battle.makeChoices('move 1', 'move 1');
      const t = s.battle.p2.active[0]!;
      return t.maxhp - t.hp;
    };
    expect(lost('auraguard')).toBeLessThan(lost('steadfast') * 0.65);
  });

  it('Rage Fist counts again after a switch', () => {
    const s = new BattleSession({ player: [mon('annihilape', 'defiant', ['bulkup']), mon('snorlax', 'thickfat', ['rest'])], enemy: [mon('snorlax', 'thickfat', ['crunch'])], gimmicks: G, seed: 1, kind: 'trainer' });
    s.battle.makeChoices('move 1', 'move 1');
    const a = s.battle.p1.pokemon.find(p => p.species.id === 'annihilape')!;
    expect(a.timesAttacked).toBe(1);
    s.battle.makeChoices('switch 2', 'move 1');
    expect(a.timesAttacked).toBe(0);
  });

  it('Mega Zygarde (after Power Construct): Core Enforcer becomes Nihil Light', () => {
    const s = new BattleSession({ player: [mon('zygarde', 'powerconstruct', ['coreenforcer', 'dragonpulse'], 'zygardite')], enemy: [mon('snorlax', 'thickfat', ['calmmind'])], gimmicks: G, seed: 1, kind: 'trainer' });
    const z = s.battle.p1.active[0]!;
    z.sethp(Math.floor(z.maxhp / 3));
    s.battle.makeChoices('move 2', 'move 1');
    expect(z.species.id).toBe('zygardecomplete');
    s.battle.makeChoices('move 2 mega', 'move 1');
    expect(z.species.id).toBe('zygardemega');
    expect(z.moves).toContain('nihillight');
    expect(z.baseMoves).toContain('nihillight');
    s.battle.makeChoices('move 1', 'move 1');
    expect(s.battle.log.join('\n')).toMatch(/\|move\|p1a: [^|]+\|Nihil Light/);
    const slot = z.moveSlots.find(m => m.id === 'nihillight')!;
    expect(slot.pp).toBeLessThan(slot.maxpp);
  });
});

describe('saves', () => {
  it('a kept Mega-Z form goes back to its base form', async () => {
    const { migrate } = await import('../src/ui/save');
    const mon = createMon('absol', { level: 50, ability: 'pressure', moves: ['suckerpunch'], rng: new Rng(1), shinyChance: 0 });
    const slot = { version: 99, character: {}, meta: { caught: [], storage: { capacity: 30, mons: [{ ...mon, species: 'absolmegaz' }, { ...mon, uid: 'b' }] }, scout: { list: [{ mon: { ...mon, species: 'lucariomegaz' } }] } } } as never;
    const out = migrate(slot) as unknown as { meta: { storage: { mons: { species: string }[] }; scout: { list: { mon: { species: string } }[] } } };
    expect(out.meta.storage.mons.map(m => m.species)).toEqual(['absol', 'absol']);
    expect(out.meta.scout.list[0].mon.species).toBe('lucario');
  });
});
