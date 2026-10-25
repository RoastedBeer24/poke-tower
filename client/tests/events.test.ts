import { it, expect } from 'vitest';
import { newRun, DEFAULT_OPTIONS } from '../src/game/run';
import { EVENTS } from '../src/game/events';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { REGION_IDS } from '../src/game/regions';

it('every event choice runs in every region it can appear in', () => {
  const rng = new Rng(3);
  for (const region of REGION_IDS) {
    for (const ev of EVENTS.filter(e => !e.regions || e.regions.includes(region))) {
      for (const ch of ev.choices) {
        for (const stage of [1, 5, 10]) {
          const run = newRun({ ...DEFAULT_OPTIONS, region }, createMon('pikachu', { level: 20, rng }), 'solo', 7);
          run.stage = stage;
          run.money = 99999;
          if (ch.enabled && !ch.enabled(run)) continue;
          ev.text(run);
          const res = ch.run(run, rng, ch.pickMon ? run.party[0] : undefined);
          expect(res.text.length, `${ev.id}`).toBeGreaterThan(0);
          if (res.battle) expect(res.battle.wild ?? res.battle.trainer).toBeTruthy();
        }
      }
    }
  }
});
