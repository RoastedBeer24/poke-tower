import { describe, it, expect } from 'vitest';
import { newHome, homeOf, startBatch, collectBatches, takeGood, haveGood } from '../src/game/home';
import { forgeOf, startSmelt } from '../src/game/forge';
import { rerunAll, waiting, redoBatches } from '../src/game/rerun';
import { startTrip, activeTrips } from '../src/game/expedition';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { STEPS, claimGuide, guideNext, guideOver, stepState, FINISH_TICKETS } from '../src/game/guide';
import { mergeSaves } from '../src/game/saveSync';
import { UPDATES } from '../src/data/updates';
import type { Meta, SaveSlot } from '../src/game/types';

const H = 3600_000, T = 1_800_000_000_000;
const base = (): Meta => ({ tp: 0, achievements: [], history: [], seen: [], caught: [], home: newHome(), works: { flags: [] }, storage: { capacity: 0, mons: [], ranch: [] } } as unknown as Meta);

describe('한 번에 다시 돌리기', () => {
  it('takes what is done and starts the same again: trips, batches, smelting', () => {
    const m = base();
    const mons = ['pikachu', 'bulbasaur', 'snorlax'].map((s, i) => createMon(s, { level: 50, rng: new Rng(i + 1) }));
    m.storage!.mons = mons as never;
    expect(startTrip(m, 'ridge', mons.map(x => x.uid), 1, T)).toBeTruthy();
    const h = homeOf(m), f = forgeOf(m);
    h.goods.leek = 40; f.ore = { iron: 40, coal: 40 }; f.fac = { furnace: 1 }; f.home = 1;
    expect(startBatch(h, 'pickle', 'leek', T, {}, () => 1, true)).toBe('');
    expect(startSmelt(m, 'iron', 3, T)).toBe(true);
    expect(waiting(m, T + 1000)).toBe(0);
    const later = T + 30 * H;
    expect(waiting(m, later)).toBe(3);
    const r = rerunAll(m, later);
    expect(r.failed).toEqual([]);
    expect(r.started).toHaveLength(3);
    expect(activeTrips(m)).toHaveLength(1);
    expect(h.machines).toHaveLength(1);
    expect(h.machines![0]!.f).toBe(1);
    expect(f.smelt).toHaveLength(1);
    expect(f.ore.bar_iron).toBe(3);
    expect(waiting(m, later + 1000)).toBe(0);
  });
  it('a setup short of its crop stays for later; starting it by hand clears it', () => {
    const m = base(), h = homeOf(m);
    h.goods.leek = 40;
    startBatch(h, 'pickle', 'leek', T, {}, () => 1);
    takeGood(h, 'leek', haveGood(h, 'leek'));
    collectBatches(h, T + 40 * H);
    expect(redoBatches(m, T + 40 * H)).toHaveLength(1);
    const r = rerunAll(m, T + 40 * H);
    expect(r.failed).toHaveLength(1);
    expect(h.redo).toHaveLength(1);
    h.goods.leek = 40;
    startBatch(h, 'pickle', 'leek', T + 41 * H, {}, () => 1);
    expect(h.redo).toBeUndefined();
  });
});

describe('시작 길잡이', () => {
  it('starts with the scout, pays each step once and tickets at the end', () => {
    const m = base();
    expect(guideNext(m)?.id).toBe('scout');
    m.stats = { scout: 1 };
    expect(claimGuide(m).tp).toBe(STEPS[0]!.tp);
    expect(claimGuide(m).tp).toBe(0);
    // the first reward buys the first tools
    expect(STEPS[0]!.tp).toBeGreaterThanOrEqual(3000);
    m.works!.flags = ['tool:hoe', 'tool:can'];
    m.home!.xp = 5; m.works!.mine = { xp: 3 } as never;
    m.sightings = { pidgeot: { n: 1, d: 1, w: 1, c: 1 } } as never;
    m.fishDex = { magikarp: { n: 1, best: 1 } } as never;
    m.stats = { scout: 1, forge: 1, trip: 1, 'play:race': 1, climbRuns: 1 };
    expect(guideNext(m)).toBeNull();
    expect(claimGuide(m).tickets).toBe(FINISH_TICKETS);
    expect(guideOver(m)).toBe(true);
    expect(STEPS.every(s => stepState(m, s) === 'got')).toBe(true);
  });
  it('a step paid on both devices counts once after a merge', () => {
    const slot = (m: Meta, at: number) => ({ slot: 0, character: { name: 'a' }, version: 5, updatedAt: at, meta: m } as unknown as SaveSlot);
    const o = base(), a = base(), b = base();
    for (const x of [a, b]) { x.stats = { scout: 1 }; claimGuide(x); }
    const r = mergeSaves(slot(o, 1), slot(a, 2), slot(b, 3));
    expect(r.slot.meta.tp).toBe(STEPS[0]!.tp);
  });
});

it('업데이트 목록: newest first, dates and lines filled in', () => {
  const d = UPDATES.map(u => u.date);
  expect([...d].sort().reverse()).toEqual(d);
  expect(new Set(d).size).toBe(d.length);
  for (const u of UPDATES) { expect(u.date).toMatch(/^\d{4}-\d\d-\d\d$/); expect(u.lines.length).toBeGreaterThan(0); }
});
