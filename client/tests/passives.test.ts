import { it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { passiveOf, unlockPassive, passiveUnlocked } from '../src/game/passives';
import type { Meta } from '../src/game/types';

it('passives come from PokeRogue data and work next to the normal ability', () => {
  expect(passiveOf('charizard')).toBe('battlebond'); // PokeRogue gives each evolution its own passive
  expect(passiveOf('charmander')).toBe('sheerforce');
  const rng = new Rng(2);
  const me = createMon('pikachu', { level: 40, rng });
  me.passive = 'intimidate';
  const foe = createMon('eevee', { level: 40, rng });
  const s = new BattleSession({ player: [me, createMon('pidgey', { level: 40, rng })], enemy: [foe], gimmicks: { mega: false, z: false, dmax: false, tera: false }, seed: 3, kind: 'wild' });
  expect(s.side('p2').active[0]!.boosts.atk).toBe(-1);
  const meta = { tp: 5000, passives: [] } as unknown as Meta;
  expect(unlockPassive(meta, 'charmeleon')).toBe(true);
  expect(passiveUnlocked(meta, 'charizard')).toBe(true);
});
