import { it, expect, describe } from 'vitest';
import { storageOf, deposit, expand, expandLeft, MAX_BOXES, BOX_SIZE, expandPrice, learnableMoves, buyMove, setMove, knows, buyItem, equip, toRanch, fromRanch, capOf, STORAGE_STEP, STORAGE_MAX, changeAbility, abilityOptions, STORAGE_BASE, moveBpPrice, keepLegalMoves, legalMoves, sortBox, markMany, boxFilterMatch, boxFilterOn, boxCount } from '../src/game/storage';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import type { Meta } from '../src/game/types';
import { today } from '../src/game/tp';

const newMeta = () => ({ tp: 10000, itemBag: {} } as unknown as Meta);

it('30 places (Pokemon Champions), +10 for TP up to 80, the ranch keeps what leaves the box', () => {
  const meta = newMeta();
  const rng = new Rng(1);
  const mons = Array.from({ length: 45 }, () => createMon('pikachu', { level: 30, rng }));
  mons[0].hp = 0;
  expect(deposit(meta, mons)).toBe(STORAGE_BASE);
  expect(STORAGE_BASE).toBe(30);
  expect(storageOf(meta).mons[0].hp).toBeGreaterThan(0);
  expect(deposit(meta, mons)).toBe(0);
  // a scout trial takes no place
  expect(deposit(meta, [{ ...createMon('eevee', { level: 50, rng }), trialDay: today() }])).toBe(1);
  expect(boxCount(storageOf(meta))).toBe(STORAGE_BASE);
  const p = expandPrice(storageOf(meta));
  expect(p).toBe(2500);
  expect(expand(meta)).toBe(true);
  expect(meta.tp).toBe(10000 - p);
  expect(capOf(storageOf(meta))).toBe(STORAGE_BASE + STORAGE_STEP);
  expect(deposit(meta, mons.slice(STORAGE_BASE))).toBe(STORAGE_STEP);
  // old saves: an 8-place box with 2 one-place expansions bought = 30 + 20
  expect(capOf({ capacity: 8 })).toBe(30);
  expect(capOf({ capacity: 10 })).toBe(50);
  expect(capOf({ capacity: 13 })).toBe(80);
  // on past the old 80 places, several at once, up to what the boxes hold
  expect(STORAGE_MAX).toBe(MAX_BOXES * BOX_SIZE);
  expect(capOf({ capacity: 500 })).toBe(STORAGE_MAX);
  { const rich = { ...structuredClone(meta), tp: 1e6 }; rich.storage!.capacity = 13; expect(expand(rich, 5)).toBe(true); expect(capOf(rich.storage!)).toBe(130); expect(rich.tp).toBe(1e6 - 12500); expect(expand(rich, expandLeft(rich.storage!) + 1)).toBe(false); expect(expand(rich, expandLeft(rich.storage!))).toBe(true); expect(capOf(rich.storage!)).toBe(STORAGE_MAX); expect(expand(rich)).toBe(false); }

  const m = storageOf(meta).mons[0];
  expect(buyItem(meta, 'leftovers')).toBe(true);
  equip(meta, m, 'leftovers');
  expect(toRanch(meta, m.uid)).toBe(true);
  expect(storageOf(meta).mons.some(x => x.uid === m.uid)).toBe(false);
  expect(storageOf(meta).ranch![0]).toMatchObject({ uid: m.uid, item: 'leftovers' });
  expect(fromRanch(meta, m.uid)).toBe(true);
  expect(storageOf(meta).ranch).toEqual([]);
  // a full box can't take one back
  toRanch(meta, m.uid);
  deposit(meta, [createMon('pikachu', { level: 30, rng })]);
  expect(fromRanch(meta, m.uid)).toBe(false);
});

it('buys a learnable move once, then swaps it for free', () => {
  const meta = newMeta();
  deposit(meta, [createMon('charizard', { level: 50, rng: new Rng(2) })]);
  const m = storageOf(meta).mons[0];
  // TM and egg moves cost 2,500 TP (nothing without TP).
  const tmOnly = learnableMoves(m).find(x => x.source === 'tm' && !knows(m, x.id))!;
  meta.tp = 0;
  expect(buyMove(meta, m, tmOnly.id, tmOnly.source)).toBe(false);
  expect(moveBpPrice(tmOnly.id, tmOnly.source)).toBe(2500);
  const tm = learnableMoves(m).find(x => x.source === 'egg' && !knows(m, x.id))!;
  meta.tp = 10000;
  const bp = meta.tp;
  const price = moveBpPrice(tm.id, tm.source);
  expect(price).toBe(2500);
  expect(buyMove(meta, m, tm.id, tm.source)).toBe(true);
  expect(meta.tp).toBe(bp - price);
  const lv = learnableMoves(m).find(x => x.source === 'level' && !knows(m, x.id));
  if (lv) { expect(buyMove(meta, m, lv.id, 'level')).toBe(true); expect(meta.tp).toBe(bp - price); }
  expect(buyMove(meta, m, 'spore', 'egg')).toBe(false);
  setMove(m, 0, tm.id);
  expect(m.moves[0].id).toBe(tm.id);
  expect(buyMove(meta, m, tm.id, tm.source)).toBe(false);
  const other = abilityOptions(m).find(a => a.id !== m.ability)!;
  meta.tp = 10000;
  const before = meta.tp;
  expect(changeAbility(meta, m, other.id)).toBe(true);
  expect(before - meta.tp).toBe(other.hidden ? 7500 : 1000);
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
    const mons = [make('charizard', 50, 0, 3), make('pikachu', 20, 1), make('bulbasaur', 70, 0, 1), make('mew', 5, 1), make('squirtle', 30, 0)];
    const ids = (l: typeof mons) => l.map(m => m.species);
    expect(ids(sortBox(mons, 0, 'dex'))).toEqual(['bulbasaur', 'pikachu', 'charizard', 'mew', 'squirtle']);
    expect(ids(sortBox(mons, 0, 'level'))).toEqual(['bulbasaur', 'pikachu', 'charizard', 'mew', 'squirtle']);
    // squirtle has no time: it stays right after bulbasaur (the one before it)
    expect(ids(sortBox(mons, 0, 'caught'))).toEqual(['bulbasaur', 'pikachu', 'squirtle', 'mew', 'charizard']);
    expect(ids(sortBox(mons, null, 'level'))).toEqual(['bulbasaur', 'pikachu', 'charizard', 'mew', 'squirtle']);
    expect(ids(sortBox(mons, 1, 'level'))).toEqual(ids(mons));
    expect(ids(mons)).toEqual(['charizard', 'pikachu', 'bulbasaur', 'mew', 'squirtle']); // a new array
    const named = [make('pikachu', 10), make('bulbasaur', 10)];
    named[1].nickname = '가람';
    expect(sortBox(named, 0, 'name').map(m => m.species)).toEqual(['bulbasaur', 'pikachu']); // 가람 < 피카츄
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
