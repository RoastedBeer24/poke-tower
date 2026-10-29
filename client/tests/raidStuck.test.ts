// A raid seat's 1-vs-1 turn must resolve even when the simulator refuses both the chosen move and the fallback (a
// move Imprison, Encore or a Choice lock forbids): the seat's battle used to wait forever for a choice nobody made.
import { it, expect } from 'vitest';
import { RaidEngine } from '../src/game/raidEngine';
import { activeRaids } from '../src/game/raid';
import { createMon } from '../src/game/mon';
import type { BattleSession } from '../src/game/battle/engine';

it('a raid turn goes on when the trainer\'s move and the fallback are both refused', () => {
  const t0 = Date.UTC(2026, 9, 1);
  const boss = activeRaids(t0)[0]!;
  const me = createMon('snorlax', { level: boss.level, moves: ['tackle', 'rest'] });
  const eng = new RaidEngine(boss, [{ id: 'me', name: 'me', bot: false, mon: me }], t0, 1);
  const seat = (eng as unknown as { seats: { sim: BattleSession }[] }).seats[0]!;
  const sim = seat.sim, turn = sim.battle.turn;
  // Every choice this trainer sends is refused.
  const submit = sim.submit.bind(sim);
  sim.submit = (id, choices) => (id === 'p1' ? 'refused' : submit(id, choices));
  expect(eng.act('me', { kind: 'move', slot: 0 }, t0 + 5000)).toBe(true);
  expect(seat.sim !== sim || sim.ended || sim.battle.turn > turn).toBe(true);
});
