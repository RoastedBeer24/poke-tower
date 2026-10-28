import { it, expect, describe } from 'vitest';
import { storageOf, deposit, expand, expandPrice, learnableMoves, buyMove, setMove, knows, buyItem, equip, release, changeAbility, abilityOptions, STORAGE_BASE, moveBpPrice, keepLegalMoves, legalMoves, sortBox, markMany, boxFilterMatch, boxFilterOn, boxCount } from '../src/game/storage';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import type { Meta } from '../src/game/types';

const newMeta = () => ({ bp: 1000, itemBag: {} } as unknown as Meta);

it('stores up to capacity, expands with BP, keeps items when released', () => {
  const meta = newMeta();
  const rng = new Rng(1);
  const mons = Array.from({ length: 10 }, () => createMon('pikachu', { level: 30, rng }));
  mons[0].hp = 0;
  // The first six are the adventure party and take no box place.
  expect(deposit(meta, mons)).toBe(6 + STORAGE_BASE);
  expect(storageOf(meta).mons[0].hp).toBeGreaterThan(0);
  expect(deposit(meta, mons)).toBe(0);
  const p = expandPrice(storageOf(meta));
  expect(p).toBe(250);
  expect(expand(meta)).toBe(true);
  expect(meta.bp).toBe(1000 - p);
  expect(storageOf(meta).capacity).toBe(STORAGE_BASE + 1);
  expect(deposit(meta, mons.slice(2))).toBe(1);
  expect(boxCount(storageOf(meta))).toBe(STORAGE_BASE + 1);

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
  // TM moves can't be bought; egg moves can (250 BP).
  const tmOnly = learnableMoves(m).find(x => x.source === 'tm' && !knows(m, x.id))!;
  expect(buyMove(meta, m, tmOnly.id, tmOnly.source)).toBe(false);
  const tm = learnableMoves(m).find(x => x.source === 'egg' && !knows(m, x.id))!;
  meta.bp = 1000;
  const bp = meta.bp;
  const price = moveBpPrice(tm.id, tm.source);
  expect(price).toBe(250);
  expect(buyMove(meta, m, tm.id, tm.source)).toBe(true);
  expect(meta.bp).toBe(bp - price);
  const lv = learnableMoves(m).find(x => x.source === 'level' && !knows(m, x.id));
  if (lv) { expect(buyMove(meta, m, lv.id, 'level')).toBe(true); expect(meta.bp).toBe(bp - price); }
  expect(buyMove(meta, m, 'spore', 'egg')).toBe(false);
  setMove(m, 0, tm.id);
  expect(m.moves[0].id).toBe(tm.id);
  expect(buyMove(meta, m, tm.id, tm.source)).toBe(false);
  const other = abilityOptions(m).find(a => a.id !== m.ability)!;
  meta.bp = 1000;
  const before = meta.bp;
  expect(changeAbility(meta, m, other.id)).toBe(true);
  expect(before - meta.bp).toBe(other.hidden ? 750 : 100);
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

describe('box tools', () => {
  const make = (sp: string, level: number, box?: number, at?: number) => { const m = createMon(sp, { level, rng: new Rng(level) }); m.box = box; if (at) m.rec = { at }; return m; };
  it('sorts one box among its own places and leaves the others alone', () => {
    // Six in front are the adventure party: never sorted.
    const party = Array.from({ length: 6 }, (_, i) => make(i % 2 ? 'zubat' : 'ekans', 90 - i, 0, 100 + i));
    const mons = [...party, make('charizard', 50, 0, 3), make('pikachu', 20, 1), make('bulbasaur', 70, 0, 1), make('mew', 5, 1), make('squirtle', 30, 0)];
    const ids = (l: typeof mons) => l.slice(6).map(m => m.species);
    expect(sortBox(mons, null, 'level').slice(0, 6)).toEqual(party);
    expect(ids(sortBox(mons, 0, 'dex'))).toEqual(['bulbasaur', 'pikachu', 'charizard', 'mew', 'squirtle']);
    expect(ids(sortBox(mons, 0, 'level'))).toEqual(['bulbasaur', 'pikachu', 'charizard', 'mew', 'squirtle']);
    // squirtle has no time: it stays right after bulbasaur (the one before it)
    expect(ids(sortBox(mons, 0, 'caught'))).toEqual(['bulbasaur', 'pikachu', 'squirtle', 'mew', 'charizard']);
    expect(ids(sortBox(mons, null, 'level'))).toEqual(['bulbasaur', 'pikachu', 'charizard', 'mew', 'squirtle']);
    expect(ids(sortBox(mons, 1, 'level'))).toEqual(ids(mons));
    expect(ids(mons)).toEqual(['charizard', 'pikachu', 'bulbasaur', 'mew', 'squirtle']); // a new array
    const named = [...party, make('pikachu', 10), make('bulbasaur', 10)];
    named[7].nickname = '가람';
    expect(sortBox(named, 0, 'name').slice(6).map(m => m.species)).toEqual(['bulbasaur', 'pikachu']); // 가람 < 피카츄
  });
  it('marks many and filters', () => {
    const mons = [make('charizard', 50), make('pikachu', 20)];
    markMany(mons, [mons[0].uid, mons[1].uid], 3, true);
    markMany(mons, [mons[1].uid], 3, false);
    expect(mons.map(m => m.marks)).toEqual([8, undefined]);
    expect(boxFilterOn({})).toBe(false);
    expect(boxFilterOn({ minLv: 1, maxLv: 100 })).toBe(false);
    expect(mons.filter(m => boxFilterMatch(m, { type: 'Flying' })).length).toBe(1);
    expect(mons.filter(m => boxFilterMatch(m, { marks: 8 })).length).toBe(1);
    expect(mons.filter(m => boxFilterMatch(m, { minLv: 30 })).length).toBe(1);
    expect(mons.filter(m => boxFilterMatch(m, { maxLv: 19 })).length).toBe(0);
  });
});
