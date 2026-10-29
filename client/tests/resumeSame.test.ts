// A resumed battle must behave like the one that was saved (found by tests/fuzzBattles, which plays every battle
// twice, reloaded at every request and never reloaded, and compares them).
import { it, expect } from 'vitest';
import { harness, resumeFrom, mon } from './switchHarness';
import { rouletteBattle } from '../src/game/facility/roulette';
import type { Mon } from '../src/game/types';
import type { ControllerConfig } from '../src/game/battle/controller';

const roulette = (id: string, p1: Mon[], p2: Mon[]): Partial<ControllerConfig> => rouletteBattle({ roulette: { board: [], result: id }, seed: 1, wins: 0, level: 50 }, p1, p2);

it('the AI rolls the same after a reload (resuming does not draw a new simulator seed from its generator)', () => {
  const h = harness({ p1: [mon('machamp', ['tackle'])], p2: [mon('snorlax', ['tackle', 'rest', 'curse', 'bodyslam'])], ai: { p2: 3 } });
  h.ctl.choose('p1', 0, { kind: 'move', slot: 0 });
  const save = h.ctl.snapshot();
  const r = resumeFrom(h, save);
  expect(r.ctl.rng.state).toBe(save.rng);
});

it('roulette: a side condition laid at the start is not laid again at a switch-in after a reload', () => {
  const p1 = [mon('machamp', ['bulkup']), mon('snorlax', ['curse'])], p2 = [mon('blissey', ['softboiled'])];
  const play = (reload: boolean) => {
    let h = harness({ p1, p2, ai: { p2: 1 }, ...roulette('self:tailwind', p1, p2) });
    for (let t = 0; t < 3; t++) h.ctl.choose('p1', 0, { kind: 'move', slot: 0 });
    if (reload) h = resumeFrom(h, h.ctl.snapshot());
    h.ctl.choose('p1', 0, { kind: 'switch', to: 1 });
    return (h.ctl.s.battle.p1.sideConditions.tailwind as { duration?: number } | undefined)?.duration ?? 0;
  };
  expect(play(true)).toBe(play(false));
});

it('roulette: boosts given when a Pokemon first comes in are not given again after a reload', () => {
  const p1 = [mon('machamp', ['bulkup']), mon('snorlax', ['curse'])], p2 = [mon('blissey', ['softboiled'])];
  let h = harness({ p1, p2, ai: { p2: 1 }, ...roulette('self:spe', p1, p2) });
  expect(h.ctl.s.battle.p1.active[0].boosts.spe).toBe(2);
  h.ctl.choose('p1', 0, { kind: 'switch', to: 1 });
  h = resumeFrom(h, h.ctl.snapshot());
  h.ctl.choose('p1', 0, { kind: 'switch', to: 1 }); // Machamp (now second in the side's order) comes back
  const back = h.ctl.s.battle.p1.active[0];
  expect(back.species.id).toBe('machamp');
  expect(back.boosts.spe).toBe(0);
});

it('a trap revealed by a refused switch (Shadow Tag) is still shown after a reload', () => {
  const h = harness({ p1: [mon('machamp', ['bulkup']), mon('snorlax', ['curse'])], p2: [mon('wobbuffet', ['counter'], { ability: 'shadowtag' })], ai: { p2: 1 } });
  expect(h.ctl.requestFor('p1')!.active![0].trapped).toBeFalsy(); // hidden until tried
  h.ctl.choose('p1', 0, { kind: 'switch', to: 1 });
  expect(h.ctl.requestFor('p1')!.active![0].trapped).toBe(true);
  const r = resumeFrom(h, h.ctl.snapshot());
  expect(r.ctl.requestFor('p1')!.active![0].trapped).toBe(true);
});

it('an effect whose source is the format (augments, roulette) keeps that source after a reload', () => {
  const h = harness({ p1: [mon('machamp', ['bulkup'])], p2: [mon('blissey', ['softboiled'])], ai: { p2: 1 } });
  const b = h.ctl.s.battle;
  b.p2.active[0].addVolatile('healblock', b.p1.active[0], b.format as never);
  const save = JSON.parse(JSON.stringify(h.ctl.snapshot()));
  const r = resumeFrom(h, save);
  const v = r.ctl.s.battle.p2.active[0].volatiles['healblock'] as { sourceEffect?: unknown } | undefined;
  expect(v).toBeTruthy();
  expect(v!.sourceEffect).toBe(r.ctl.s.battle.format);
});
