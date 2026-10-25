import { it, expect } from 'vitest';
import { newRun, DEFAULT_OPTIONS } from '../src/game/run';
import { EVENTS, pickEvent } from '../src/game/events';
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

it('story follow-ups exist, are never picked at random, and every region has its own events', () => {
  const ids = new Set(EVENTS.map(e => e.id));
  expect(ids.size).toBe(EVENTS.length);
  const rng = new Rng(5);
  for (const ev of EVENTS) {
    for (const ch of ev.choices) {
      for (let i = 0; i < 20; i++) {
        const run = newRun({ ...DEFAULT_OPTIONS, region: ev.regions?.[0] ?? 'kanto' }, createMon('pikachu', { level: 20, rng }), 'solo', i);
        run.stage = 5;
        run.money = 99999;
        run.bag.potion = 3;
        if (ch.enabled && !ch.enabled(run)) continue;
        const res = ch.run(run, rng, run.party[0]);
        if (res.next) expect(EVENTS.find(e => e.id === res.next)?.followUp, `${ev.id} -> ${res.next}`).toBe(true);
      }
    }
  }
  for (const region of REGION_IDS) {
    expect(EVENTS.filter(e => e.regions?.includes(region)).length, region).toBeGreaterThanOrEqual(2);
    const run = newRun({ ...DEFAULT_OPTIONS, region }, createMon('pikachu', { level: 20, rng }), 'solo', 1);
    run.stage = 10;
    for (let i = 0; i < 300; i++) expect(EVENTS.find(e => e.id === pickEvent(rng, run))?.followUp).toBeFalsy();
  }
});
