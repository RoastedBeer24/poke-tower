import { describe, expect, it } from 'vitest';
import { RaidEngine } from '../src/game/raidEngine';
import { newAdventure, rentals, chamberBoss, cleared, helperMon, bpFor, CHAMBERS, LEVEL } from '../src/game/pyramid';

describe('피라미드 탐사', () => {
  it('rentals and forks are at the adventure level', () => {
    const r = rentals(5);
    expect(r.length).toBe(3);
    expect(r.every(m => m.level === LEVEL)).toBe(true);
    const a = newAdventure(5, r[0]!);
    expect(a.forks.length).toBe(CHAMBERS);
    expect(a.forks.every(f => f.length === 2)).toBe(true);
  });
  it('a Dynamax chamber can be won by four helpers', () => {
    const a = newAdventure(9, rentals(9)[0]!);
    let wins = 0;
    for (let k = 0; k < 3; k++) {
      const boss = chamberBoss(a, a.forks[0]![k % 2]!.species);
      let now = 1_000_000;
      const e = new RaidEngine(boss, [0, 1, 2, 3].map(i => ({ id: `b${i}`, name: `b${i}`, bot: true, mon: helperMon(9 + k, i) })), now, 42 + k, { max: true, ms: 300_000 });
      while (e.phase === 'fight' && now < 1_000_000 + 400_000) { now += 400; e.tick(now); }
      expect(e.phase).not.toBe('fight');
      if (e.phase === 'won') wins++;
      expect(e.log.some(l => l.text.includes('다이맥스'))).toBe(true);
    }
    expect(wins).toBeGreaterThan(0);
  }, 60_000);
  it('clearing every chamber and the legend wins the adventure', () => {
    const a = newAdventure(3, rentals(3)[0]!);
    for (let i = 0; i <= CHAMBERS; i++) cleared(a, i < CHAMBERS ? a.forks[i]![0]!.species : a.legend);
    expect(a.over).toBe('won');
    expect(a.beaten.length).toBe(CHAMBERS + 1);
    expect(bpFor(a)).toBeGreaterThan(20);
  });
});
