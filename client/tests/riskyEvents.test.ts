import { it, expect } from 'vitest';
import { EVENTS } from '../src/game/events';
import { newRun, DEFAULT_OPTIONS } from '../src/game/run';
import { Rng } from '../src/game/rng';
import { createMon } from '../src/game/mon';

// Every choice of the new risk/reward events runs without throwing and says something.
it('risk events run', () => {
  const ids = ['bloodaltar', 'coinflip', 'trialcave', 'heavychest', 'oddspring', 'mysteryegg', 'storm', 'luckycat', 'wandertutor', 'gauntlet'];
  for (const id of ids) {
    const ev = EVENTS.find(e => e.id === id)!;
    expect(ev, id).toBeTruthy();
    for (const c of ev.choices) {
      for (let seed = 0; seed < 5; seed++) {
        const run = newRun({ ...DEFAULT_OPTIONS }, [createMon('bulbasaur', { level: 20 }), createMon('pikachu', { level: 20 })], 'solo', seed);
        run.money = 5000; run.stage = 5; run.bag = { potion: 2, rarecandy: 1 };
        if (c.enabled && !c.enabled(run)) continue;
        const res = c.run(run, new Rng(seed), run.party[0]);
        expect(res.text.length, `${id}/${c.label}`).toBeGreaterThan(3);
        expect(res.text).not.toMatch(/\(를\)|\(가\)|\(는\)|\(으\)로|undefined/);
      }
    }
  }
});
