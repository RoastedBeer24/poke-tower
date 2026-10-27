import { it, expect, describe } from 'vitest';
import { storageOf, deposit, expand, expandPrice, learnableMoves, buyMove, setMove, knows, buyItem, equip, release, changeAbility, abilityOptions, STORAGE_BASE, moveBpPrice, keepLegalMoves, legalMoves } from '../src/game/storage';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import type { Meta } from '../src/game/types';

const newMeta = () => ({ bp: 1000, itemBag: {} } as unknown as Meta);

it('stores up to capacity, expands with BP, keeps items when released', () => {
  const meta = newMeta();
  const rng = new Rng(1);
  const mons = Array.from({ length: 6 }, () => createMon('pikachu', { level: 30, rng }));
  mons[0].hp = 0;
  expect(deposit(meta, mons)).toBe(STORAGE_BASE);
  expect(storageOf(meta).mons[0].hp).toBeGreaterThan(0);
  expect(deposit(meta, mons)).toBe(0);
  const p = expandPrice(storageOf(meta));
  expect(p).toBe(50);
  expect(expand(meta)).toBe(true);
  expect(meta.bp).toBe(1000 - p);
  expect(storageOf(meta).capacity).toBe(STORAGE_BASE + 1);
  expect(deposit(meta, mons.slice(2))).toBe(1);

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
  const price = moveBpPrice(tm.id, tm.source); // 20, or 18 while the stock market discount is on
  expect(buyMove(meta, m, tm.id, tm.source)).toBe(true);
  expect(meta.bp).toBe(bp - price);
  const lv = learnableMoves(m).find(x => x.source === 'level' && !knows(m, x.id));
  if (lv) { expect(buyMove(meta, m, lv.id, 'level')).toBe(true); expect(meta.bp).toBe(bp - price); }
  expect(buyMove(meta, m, 'spore', 'egg')).toBe(false);
  setMove(m, 0, tm.id);
  expect(m.moves[0].id).toBe(tm.id);
  expect(buyMove(meta, m, tm.id, tm.source)).toBe(false);
  const other = abilityOptions(m).find(a => a.id !== m.ability)!;
  const before = meta.bp;
  expect(changeAbility(meta, m, other.id)).toBe(true);
  expect(before - meta.bp).toBe(other.hidden ? 100 : 50);
  expect(m.ability).toBe(other.id);
});

describe('box keeps only learnable moves', () => {
  it('drops a move the species cannot learn, keeps prevo and TM moves', () => {
    const m = createMon('charizard', { level: 50 });
    m.moves = [{ id: 'flamethrower', pp: 15 }, { id: 'spore', pp: 15 }, { id: 'ember', pp: 25 }];
    m.learned = ['spore', 'flamethrower'];
    keepLegalMoves(m);
    expect(m.moves.map(x => x.id)).toEqual(['flamethrower', 'ember']);
    expect(m.learned).toEqual(['flamethrower']);
    expect(legalMoves('charizard').has('ember')).toBe(true);
  });
  it('gives level-up moves back when nothing legal is left', () => {
    const m = createMon('pikachu', { level: 30 });
    m.moves = [{ id: 'spore', pp: 15 }];
    keepLegalMoves(m);
    expect(m.moves.length).toBeGreaterThan(0);
    expect(m.moves.some(x => x.id === 'spore')).toBe(false);
  });
});
