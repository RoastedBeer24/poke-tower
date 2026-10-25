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

import { activeRaids, raidById, NORMAL_COUNT, HARD_COUNT, EVENT_HOURS, NORMAL_RESPAWN_MS, HARD_RESPAWN_MS } from '../src/game/raid';
it('raid board: 10 normal (★1-5), 3 hard (★6-7), 1 event, always', () => {
  let seven = 0;
  for (let w = 0; w < 40; w++) {
    const t = Date.UTC(2026, 0, 1) + w * EVENT_HOURS * 3600_000 + 1000;
    const all = activeRaids(t);
    const n = all.filter(r => r.source === 'random'), h = all.filter(r => r.source === 'hard'), e = all.filter(r => r.source === 'event');
    expect([n.length, h.length, e.length]).toEqual([NORMAL_COUNT, HARD_COUNT, 1]);
    for (const r of n) expect(r.stars).toBeLessThanOrEqual(5);
    for (const r of h) expect(r.stars).toBeGreaterThanOrEqual(6);
    expect(new Set(h.map(r => r.species)).size).toBe(HARD_COUNT);
    for (const r of all) expect(raidById(r.id, t)).toMatchObject({ species: r.species, stars: r.stars, teraType: r.teraType });
    seven += h.filter(r => r.stars === 7).length;
  }
  expect(seven).toBeGreaterThan(0);
});

it('beaten raids: normal is replaced within a minute, hard comes back after 10 minutes', () => {
  const t = Date.UTC(2026, 0, 1, 0, 30);
  const meta = { bp: 0 } as Meta;
  const [n0] = activeRaids(t, meta);
  const h0 = activeRaids(t, meta).find(r => r.source === 'hard')!;
  clearRaid(meta, n0, t);
  clearRaid(meta, h0, t);
  const mid = activeRaids(t + 1000, meta);
  expect(mid[0].respawnAt).toBe(t + NORMAL_RESPAWN_MS);
  expect(mid.find(r => r.id.startsWith('h:'))!.respawnAt).toBe(t + HARD_RESPAWN_MS);
  const later = activeRaids(t + HARD_RESPAWN_MS, meta);
  expect(later[0].respawnAt).toBeUndefined();
  expect(later[0].id).not.toBe(n0.id);
  const h1 = later.find(r => r.id.startsWith('h:'))!;
  expect(h1.respawnAt).toBeUndefined();
  expect(h1.species).toBe(h0.species);
  expect(raidCleared(meta, h1)).toBe(false);
  expect(later.length).toBe(NORMAL_COUNT + HARD_COUNT + 1);
});
