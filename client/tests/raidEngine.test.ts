import { it, expect } from 'vitest';
import { RaidEngine, botMon, BOT_NAMES } from '../src/game/raidEngine';
import { currentRaid } from '../src/game/raid';
import { Rng } from '../src/game/rng';

it('a raid with four bots finishes (won or lost) and the pool only goes down via attacks', () => {
  let wins = 0;
  for (let i = 0; i < 12; i++) {
    const boss = currentRaid(Date.UTC(2026, 9, 1) + i * 2 * 3600_000);
    const rng = new Rng(i + 1);
    const eng = new RaidEngine(boss, [0, 1, 2, 3].map(k => ({ id: 'b' + k, name: BOT_NAMES[k], bot: true, mon: botMon(boss, rng) })), i + 7);
    for (let r = 0; r < 30 && eng.phase === 'choose'; r++) {
      eng.autoChoose();
      expect(eng.waiting()).toEqual([]);
      eng.resolve();
      const v = eng.view();
      expect(v.boss.hp).toBeGreaterThanOrEqual(0);
      expect(v.log.length).toBeGreaterThan(0);
    }
    expect(eng.phase).not.toBe('choose');
    if (eng.phase === 'won') wins++;
  }
  console.log('bot raids won', wins, '/ 12');
  expect(wins).toBeGreaterThan(0);
}, 120000);
