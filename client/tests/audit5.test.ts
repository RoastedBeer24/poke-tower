// 2026-12 full audit: regressions for the fixes (포켓리프레 treats, catch forms, merges, obstacles).
import { describe, it, expect } from 'vitest';
import type { Meta, Mon, SaveSlot } from '../src/game/types';
import { mergeSaves } from '../src/game/saveSync';
import { newHome, homeOf, giveItem, haveGood } from '../src/game/home';
import { refresh, REFRESH_DAY } from '../src/game/refresh';
import { createMon } from '../src/game/mon';
import { storageOf, deposit } from '../src/game/storage';
import { pickCatchForm } from '../src/game/catch';
import { hiddenOut, type Obstacle } from '../src/game/obstacles';

function save(meta: Partial<Meta> = {}): SaveSlot {
  return {
    slot: 0, character: { name: '레드', avatar: 'hero_m' }, updatedAt: 1000, version: 5,
    meta: { seen: [], caught: [], starters: ['bulbasaur'], eggMoves: [], tp: 100, achievements: [], clears: 0, bestStage: 0, dexRewards: 0, ...meta },
  } as SaveSlot;
}
const edit = (s: SaveSlot, at: number, fn: (s: SaveSlot) => void): SaveSlot => { const c = JSON.parse(JSON.stringify(s)) as SaveSlot; fn(c); c.updatedAt = at; return c; };

describe('포켓리프레: a treat is never used up for nothing', () => {
  it('keeps the treat once today is full or it is already best friends', () => {
    const m = { tp: 0, home: newHome() } as unknown as Meta;
    giveItem(homeOf(m), 'good:honey', 3);
    const mon = createMon('eevee', { level: 50 });
    mon.refresh = { d: 1, n: REFRESH_DAY };
    expect(refresh(m, mon, 'treat', 'honey', 1)).toBeNull();
    expect(haveGood(homeOf(m), 'honey')).toBe(3);
    mon.refresh = undefined; mon.friendship = 255;
    expect(refresh(m, mon, 'treat', 'honey', 1)).toBeNull();
    expect(haveGood(homeOf(m), 'honey')).toBe(3);
    mon.friendship = 100;
    expect(refresh(m, mon, 'treat', 'honey', 1)?.gain).toBeGreaterThan(0);
    expect(haveGood(homeOf(m), 'honey')).toBe(2);
  });
});

describe('a caught shiny’s chosen form', () => {
  it('comes with no stat points and its moves known', () => {
    const m = { tp: 0 } as unknown as Meta;
    const c = createMon('eevee', { level: 50 });
    c.uid = 'wild-x'; c.evoPick = ['vaporeon', 'jolteon'];
    deposit(m, [c]);
    expect(pickCatchForm(m, 'wild-x', 'jolteon')).toBe(true);
    const got = storageOf(m).mons.find(x => x.uid === 'wild-x') as Mon;
    expect(got.species).toBe('jolteon');
    expect(Object.values(got.evs).every(v => v === 0)).toBe(true);
    expect(got.spBought).toBe(0);
    expect(got.learned).toEqual(got.moves.map(x => x.id));
  });
});

describe('merges', () => {
  it('a visitor that fled on one device stays gone after the merge (tries kept from both)', () => {
    const base = save({ wildTried: { v: 2, w: 100, n: {}, done: [], ws: {} } });
    const a = edit(base, 2000, s => { s.meta.wildTried = { v: 2, w: 110, n: { 'wild:a': 5 }, done: ['wild:a'], ws: { 'wild:a': 105 } }; });
    const b = edit(base, 3000, s => { s.meta.wildTried = { v: 2, w: 112, n: { 'wild:b': 1 }, done: [], ws: { 'wild:b': 111 } }; });
    const t = mergeSaves(base, a, b).slot.meta.wildTried!;
    expect(t.done).toContain('wild:a');
    expect(t.n).toMatchObject({ 'wild:a': 5, 'wild:b': 1 });
  });
  it('ores found on both devices add up without a conflict', () => {
    const base = save({ works: { forge: { ore: { iron: 10 } } } } as unknown as Partial<Meta>);
    const a = edit(base, 2000, s => { (s.meta.works as { forge: { ore: Record<string, number> } }).forge.ore.iron = 15; });
    const b = edit(base, 3000, s => { (s.meta.works as { forge: { ore: Record<string, number> } }).forge.ore.iron = 13; });
    const r = mergeSaves(base, a, b);
    expect(r.clean).toBe(true);
    expect((r.slot.meta.works as { forge: { ore: Record<string, number> } }).forge.ore.iron).toBe(18);
  });
  it('a bike bought on both devices is paid back once', () => {
    const base = save({ tp: 20000 });
    const a = edit(base, 2000, s => { s.meta.tp = 14000; s.meta.bike = { own: ['mach'] }; });
    const b = edit(base, 3000, s => { s.meta.tp = 14000; s.meta.bike = { own: ['mach'] }; });
    const r = mergeSaves(base, a, b).slot.meta;
    expect(r.bike?.own).toEqual(['mach']);
    expect(r.tp).toBe(14000);   // paid once, as if bought on one device
  });
});

describe('field obstacles', () => {
  it('the Pokemon that came out keeps its kind all day', () => {
    const o = { id: '9:asdal/forest:0', kind: 'bush', x: 1, y: 1 } as unknown as Obstacle;
    const m = { dowse: { day: 9, got: [`${o.id}:w:bulbasaur`] } } as unknown as Meta;
    expect(hiddenOut(m, o, 'forest', 0)).toBe('bulbasaur');
    expect(hiddenOut(m, o, 'forest', Date.now())).toBe('bulbasaur');
  });
});
