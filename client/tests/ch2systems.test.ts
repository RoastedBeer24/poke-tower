import { describe, it, expect } from 'vitest';
import { createMon } from '../src/game/mon';
import { blend, feed, condOf, contestMove, startContest, appealTurn, standings, finishContest, TURNS } from '../src/game/contest';
import { compatible, eggSpecies, leave, walk, takeEgg, takeBack, dayCareOf } from '../src/game/daycare';
import { habitats, asdalDex } from '../src/game/asdalDex';
import type { Meta } from '../src/game/types';

const meta = (): Meta => ({ bp: 0, caught: [], seen: [], storage: { capacity: 10, mons: [] }, asdal: {} } as unknown as Meta);

describe('Pokéblocks and contests', () => {
  it('a spicy berry makes a cool block, and feeding raises the condition until the sheen is full', () => {
    const b = blend(['cheriberry', 'cheriberry', 'cheriberry'], 1);
    expect(b.cool).toBeGreaterThan(0); expect(b.beauty).toBe(0);
    const m = createMon('pikachu', { level: 20 });
    let fed = 0;
    while (feed(m, b)) fed++;
    expect(fed).toBeGreaterThan(3);
    expect(condOf(m).cool).toBeGreaterThan(0);
    expect(condOf(m).sheen).toBe(255);
  });
  it('Emerald contest data: Thunderbolt is a cool move; newer moves fall back by type', () => {
    expect(contestMove('thunderbolt').cat).toBe('cool');
    expect(contestMove('moonblast').cat).toBe('beauty');
  });
  it('five appeal turns, then a ranking and a ribbon for the winner', () => {
    const m = createMon('pikachu', { level: 30, moves: ['thunderbolt', 'thunderwave', 'quickattack', 'charge'] });
    condOf(m).cool = 255;
    let won = 0;
    for (let i = 0; i < 30; i++) {
      const st = startContest(m, '나', 'cool', 0);
      for (let t = 0; t < TURNS; t++) appealTurn(st, ['charge', 'thunderbolt', 'quickattack', 'thunderbolt', 'thunderwave'][t]);
      expect(standings(st)).toHaveLength(4);
      const mt = meta();
      const r = finishContest(mt, m, st);
      if (r.place === 1) { won++; expect(r.ribbon).toContain('멋짐'); expect(mt.asdal!.contest!.cool).toBe(1); }
    }
    expect(won).toBeGreaterThan(10);   // a well-groomed Pokémon with a plan wins the normal rank most of the time
  });
});

describe('키우미집', () => {
  it('a compatible pair leaves an egg that hatches after walking', () => {
    const mt = meta();
    const a = createMon('pikachu', { level: 20 }); a.gender = 'M';
    const b = createMon('pikachu', { level: 20 }); b.gender = 'F';
    expect(compatible(a, b)).toBe(0.5);
    expect(eggSpecies(a, b)).toBe('pichu');
    mt.storage!.mons.push(a, b);
    expect(leave(mt, a.uid)).toBe(true); expect(leave(mt, b.uid)).toBe(true);
    let tries = 0;
    while (!dayCareOf(mt).egg && tries++ < 100) walk(mt, 256);
    expect(dayCareOf(mt).egg).toBe(true);
    expect(takeEgg(mt)?.species).toBe('pichu');
    expect(walk(mt, 6000).hatched.map(m => m.species)).toEqual(['pichu']);   // the egg hatches on the way
    const r = takeBack(mt, a.uid, 30);
    expect(r?.mon.level).toBeGreaterThan(20);
    expect(r!.mon.level).toBeLessThanOrEqual(30);
    expect(mt.storage!.mons.some(m => m.species === 'pichu')).toBe(true);
  });
  it('the same gender, or the Undiscovered egg group, makes no egg', () => {
    const a = createMon('pikachu', { level: 20 }); a.gender = 'M';
    const b = createMon('pikachu', { level: 20 }); b.gender = 'M';
    expect(compatible(a, b)).toBe(0);
    expect(compatible(createMon('pichu', { level: 5 }), createMon('ditto', { level: 5 }))).toBe(0);
  });
});

describe('서식지', () => {
  it('lists where and how a species is met', () => {
    const idx = { 'asdal/route4': { name: '4번 수로', surfwild: [{ species: 'tentacool', min: 24, max: 27 }], fish: [{ species: 'horsea', min: 25, max: 28, rod: 'good' }] } };
    expect(habitats(idx, 'tentacool')[0]).toMatchObject({ map: '4번 수로', how: '파도타기' });
    expect(habitats(idx, 'horsea')[0].how).toBe('좋은낚싯대');
    expect(asdalDex(idx).some(e => e.id === 'registeel')).toBe(true);
  });
});

describe('smithy: held items and repairs', () => {
  it('forging a held item puts more of it in the bag for better work', async () => {
    const { recipe, finishCraft, forgeOf } = await import('../src/game/forge');
    const m = meta();
    forgeOf(m).ore = { iron: 4, coal: 2 };
    finishCraft(m, recipe('f_hardstone'), 30);
    finishCraft(m, recipe('f_hardstone'), 95);
    expect(m.itemBag?.hardstone).toBe(4);
    expect(forgeOf(m).goods.length).toBe(0);
  });
  it('a day has three orders and two repair jobs; a poor repair pays less, once', async () => {
    const { ordersToday, finishRepair } = await import('../src/game/forge');
    const m = meta();
    const { list } = ordersToday(m);
    expect(list.length).toBe(5);
    const i = list.findIndex(o => o.repair);
    const bad = finishRepair(m, i, 10);
    expect(bad.ok).toBe(false);
    expect(bad.pay).toBeLessThan(list[i].reward);
    expect(finishRepair(m, i, 100).pay).toBe(0);
  });
});
