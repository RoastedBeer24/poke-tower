import { it, expect } from 'vitest';
import { RaidEngine, botMon, BOT_NAMES } from '../src/game/raidEngine';
import { regularRaid, activeRaids } from '../src/game/raid';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';

/** Run a raid on a simulated clock until it ends. */
function play(eng: RaidEngine, t0: number, human?: (now: number) => void) {
  let now = t0;
  while (eng.phase === 'fight' && now < t0 + 15 * 60_000) {
    now += 250;
    human?.(now);
    eng.tick(now);
  }
  return now;
}

it('real-time raids end by victory or the clock, and bots win most easy raids', () => {
  const res: Record<number, [number, number]> = {};
  for (let i = 0; i < 16; i++) {
    const t0 = Date.UTC(2026, 9, 1) + i * 2 * 3600_000;
    const boss = regularRaid(t0);
    const rng = new Rng(i + 1);
    const eng = new RaidEngine(boss, [0, 1, 2, 3].map(k => ({ id: 'b' + k, name: BOT_NAMES[k], bot: true, mon: botMon(boss, rng) })), t0, i + 7);
    const end = play(eng, t0);
    expect(eng.phase).not.toBe('fight');
    if (eng.phase === 'lost') expect(end).toBeGreaterThanOrEqual(eng.view().endsAt);
    const x = (res[boss.stars] ??= [0, 0]);
    x[0]++;
    if (eng.phase === 'won') x[1]++;
  }
  console.log('regular', JSON.stringify(res));
  const easy = Object.entries(res).filter(([s]) => +s <= 3).reduce((a, [, [n, w]]) => [a[0] + n, a[1] + w], [0, 0]);
  expect(easy[1]).toBeGreaterThanOrEqual(easy[0] * 0.7);
}, 300000);

it('a human acts on their own clock and fainting costs time', () => {
  const t0 = Date.UTC(2026, 0, 2);
  const boss = activeRaids(t0).find(r => r.source === 'hard')!;
  const rng = new Rng(4);
  const weak = createMon('magikarp', { level: 5, rng, moves: ['splash'] });
  const eng = new RaidEngine(boss, [{ id: 'me', name: 'me', bot: false, mon: weak }, ...[1, 2, 3].map(k => ({ id: 'b' + k, name: BOT_NAMES[k], bot: true, mon: botMon(boss, rng) }))], t0, 3);
  const before = eng.view().endsAt;
  let acted = 0;
  play(eng, t0, now => { if (eng.ready('me', now) && eng.act('me', { kind: 'move', slot: 0 }, now)) acted++; });
  expect(acted).toBeGreaterThan(0);
  expect(eng.view().endsAt).toBeLessThan(before);
}, 300000);
