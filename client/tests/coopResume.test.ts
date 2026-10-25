import { it, expect } from 'vitest';
import { CoopHost, loadCoop } from '../src/ui/multi/coop';
import { DEFAULT_OPTIONS } from '../src/game/run';
import { makeTrainer } from '../src/game/trainers';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import type { RoomClient } from '../src/net/room';

// Minimal localStorage for saveCoop / loadCoop.
const store: Record<string, string> = {};
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: k => store[k] ?? null, setItem: (k, v) => void (store[k] = v), removeItem: k => void delete store[k],
  clear: () => undefined, key: () => null, length: 0,
};
const room = { code: 'TEST', me: 'a', host: 'a', on: () => () => undefined, send: () => undefined } as unknown as RoomClient;

it('co-op host reload resumes the battle at the saved turn', () => {
  const rng = new Rng(3);
  const opts = { ...DEFAULT_OPTIONS, region: 'kanto' as const };
  const starters = { a: [createMon('charmander', { level: 30, rng }), createMon('pidgey', { level: 30, rng })], b: [createMon('squirtle', { level: 30, rng }), createMon('rattata', { level: 30, rng })] };
  const host = new CoopHost(room, ['a', 'b'], opts, 9, starters);
  const trainer = makeTrainer(rng, 'plains', 3, 5, opts, 'kanto', false, true);
  type Priv = { startBattle: (b: unknown) => void; guestReady: () => void };
  (host as unknown as Priv).startBattle({ kind: 'trainer', trainer, doubles: true });
  (host as unknown as Priv).guestReady();
  const ctl = host.ctl!;
  for (const slot of [0, 1]) host.battleChoose(slot === 0 ? 'a' : 'b', slot, { kind: 'move', slot: 0, target: 1 });
  const turn = ctl.s.battle.turn;
  expect(turn).toBeGreaterThanOrEqual(2);
  const saved = loadCoop('TEST')!;
  expect(saved.battleSave).toBeTruthy();
  const again = new CoopHost(room, ['a', 'b'], opts, 9, {}, saved);
  expect(again.ctl!.s.battle.turn).toBe(turn);
  expect(again.state.notice).toContain('이어 간다');
});
