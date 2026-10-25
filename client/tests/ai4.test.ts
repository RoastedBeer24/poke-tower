import { it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { chooseAI } from '../src/game/battle/ai';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { ALL_SPECIES } from '../src/game/dex';

it('the switching AI (skill 4) finishes battles and does switch', () => {
  const rng = new Rng(11);
  let switches = 0;
  for (let b = 0; b < 60; b++) {
    const team = () => Array.from({ length: 4 }, () => createMon(rng.pick(ALL_SPECIES), { level: 50, rng }));
    const s = new BattleSession({ player: team(), enemy: team(), gimmicks: { mega: true, z: true, dmax: true, tera: true }, seed: b + 1, kind: 'trainer', enemyGimmicks: true });
    let t = 0;
    for (; t < 400 && !s.ended; t++) {
      for (const side of ['p1', 'p2'] as const) {
        const c = chooseAI(s, side, rng, side === 'p2' ? 4 : 2);
        if (side === 'p2' && c.some(x => x.kind === 'switch') && !(s.side('p2').activeRequest as { forceSwitch?: unknown })?.forceSwitch) switches++;
        if (c.length) expect(s.submit(side, c)).toBeFalsy();
      }
      s.takeLog();
    }
    expect(s.ended).toBe(true);
  }
  expect(switches).toBeGreaterThan(0);
}, 120000);
