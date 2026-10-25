import { it, expect } from 'vitest';
import { BattleController } from '../src/game/battle/controller';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';

it('battle outcome tallies damage and the biggest hit', () => {
  const rng = new Rng(5);
  const ctl = new BattleController({
    p1: [createMon('garchomp', { level: 60, rng, moves: ['earthquake', 'dragonclaw'] }), createMon('pikachu', { level: 40, rng, moves: ['thunderbolt'] })],
    p2: ['rattata', 'zubat', 'geodude'].map(s => createMon(s, { level: 30, rng })),
    kind: 'trainer', gimmicks: { mega: false, z: false, dmax: false, tera: false }, ai: { p1: 2, p2: 1 },
  });
  let done = false;
  ctl.on((side, evs) => { if (side === 'p1') for (const e of evs) if (e.t === 'end') done = true; });
  ctl.start();
  for (let i = 0; i < 200 && !done; i++) void 0;
  const o = ctl.outcome!;
  expect(o).toBeTruthy();
  const mine = (o.dmg ?? []).filter(d => d.side === 'p1');
  expect(mine.reduce((a, d) => a + d.pct, 0)).toBeGreaterThanOrEqual(250); // three foes knocked out
  expect(o.bigHit?.pct).toBeGreaterThan(0);
  console.log(JSON.stringify(o.dmg), JSON.stringify(o.bigHit));
});
