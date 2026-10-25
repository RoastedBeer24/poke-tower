import { it, expect } from 'vitest';
import { storageOf, deposit, expand, expandPrice, learnableMoves, buyMove, setMove, knows, buyItem, equip, release, changeAbility, abilityOptions, STORAGE_BASE } from '../src/game/storage';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import type { Meta } from '../src/game/types';

const newMeta = () => ({ bp: 1000, itemBag: {} } as unknown as Meta);

it('stores up to capacity, expands with BP, keeps items when released', () => {
  const meta = newMeta();
  const rng = new Rng(1);
  const mons = Array.from({ length: 20 }, () => createMon('pikachu', { level: 30, rng }));
  mons[0].hp = 0;
  expect(deposit(meta, mons)).toBe(STORAGE_BASE);
  expect(storageOf(meta).mons[0].hp).toBeGreaterThan(0);
  expect(deposit(meta, mons)).toBe(0);
  const p = expandPrice(storageOf(meta));
  expect(expand(meta)).toBe(true);
  expect(meta.bp).toBe(1000 - p);
  expect(deposit(meta, mons.slice(16))).toBe(4);

  const m = storageOf(meta).mons[0];
  expect(buyItem(meta, 'leftovers')).toBe(true);
  equip(meta, m, 'leftovers');
  expect(m.item).toBe('leftovers');
  expect(meta.itemBag!.leftovers).toBe(0);
  release(meta, m.uid);
  expect(meta.itemBag!.leftovers).toBe(1);
});

it('buys a learnable move once, then swaps it for free', () => {
  const meta = newMeta();
  deposit(meta, [createMon('charizard', { level: 50, rng: new Rng(2) })]);
  const m = storageOf(meta).mons[0];
  const tm = learnableMoves(m).find(x => x.source === 'tm' && !knows(m, x.id))!;
  const bp = meta.bp;
  expect(buyMove(meta, m, tm.id, tm.source)).toBe(true);
  expect(meta.bp).toBeLessThan(bp);
  setMove(m, 0, tm.id);
  expect(m.moves[0].id).toBe(tm.id);
  expect(buyMove(meta, m, tm.id, tm.source)).toBe(false);
  const other = abilityOptions(m).find(a => a.id !== m.ability)!;
  expect(changeAbility(meta, m, other.id)).toBe(true);
  expect(m.ability).toBe(other.id);
});
