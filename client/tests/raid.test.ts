import { it, expect } from 'vitest';
import { currentRaid, raidMon, clearRaid, raidCleared, RAID_HOURS } from '../src/game/raid';
import { isLegendary } from '../src/game/dex';
import type { Meta } from '../src/game/types';

it('picks the same boss within a window and a new one after it', () => {
  const t = Date.UTC(2026, 9, 25, 1, 0);
  const a = currentRaid(t), b = currentRaid(t + 60_000), c = currentRaid(t + RAID_HOURS * 3600_000);
  expect(a.id).toBe(b.id);
  expect(a.species).toBe(b.species);
  expect(c.id).not.toBe(a.id);
  for (let i = 0; i < 50; i++) {
    const r = currentRaid(t + i * RAID_HOURS * 3600_000);
    expect(isLegendary(r.species)).toBe(false);
    expect(raidMon(r).teraType).toBe(r.teraType);
    expect(raidMon(r).level).toBe(r.level);
  }
  const meta = { bp: 0 } as Meta;
  clearRaid(meta, a);
  expect(raidCleared(meta, a)).toBe(true);
  expect(meta.bp).toBeGreaterThan(0);
});

import { eventRaids, activeRaids, EVENT_COUNT, EVENT_HOURS } from '../src/game/raid';
it('event raids: several every 12 hours, up to 7 stars, legendaries allowed', () => {
  let seven = 0, legend = 0, six = 0;
  for (let w = 0; w < 60; w++) {
    const t = Date.UTC(2026, 0, 1) + w * EVENT_HOURS * 3600_000;
    const ev = eventRaids(t);
    expect(ev.length).toBe(EVENT_COUNT);
    expect(eventRaids(t + 3600_000).map(e => e.id)).toEqual(ev.map(e => e.id));
    for (const e of ev) {
      expect(e.stars).toBeGreaterThanOrEqual(4);
      if (e.stars === 7) { seven++; expect(isLegendary(e.species)).toBe(true); expect(e.level).toBe(100); }
      if (isLegendary(e.species)) legend++;
    }
    six += activeRaids(t).filter(r => r.source === 'random' && r.stars === 6).length;
  }
  expect(seven).toBeGreaterThan(0);
  expect(legend).toBeGreaterThan(seven);
  void six;
});
