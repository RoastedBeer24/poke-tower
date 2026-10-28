import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dailyTodo, todoBadge } from '../src/game/todo';
import { sparkling } from '../src/game/dig';
import { nightKey } from '../src/game/stars';
import { today as utcDay } from '../src/game/trail';
import { STAGE_MS } from '../src/game/garden';
import type { Meta, Mon } from '../src/game/types';
import type { RegionIndex } from '../src/ui/asdal';

const index = JSON.parse(readFileSync(join(__dirname, '../public/region/asdal/index.json'), 'utf8')) as RegionIndex;
const NOON = new Date(2026, 9, 28, 12, 0), NIGHT = new Date(2026, 9, 28, 22, 0);
const dayOf = (d: Date) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 86_400_000);

const meta = (asdal: NonNullable<Meta['asdal']>, extra: Partial<Meta> = {}): Meta =>
  ({ seen: [], caught: [], starters: [], eggMoves: [], bp: 0, achievements: [], clears: 0, bestStage: 0, dexRewards: 0, storage: { capacity: 60, mons: [] }, asdal: { starter: 'rowlet', ...asdal }, ...extra }) as Meta;
const item = (list: ReturnType<typeof dailyTodo>, id: string) => list.find(t => t.id === id);

describe('오늘 할 일', () => {
  it('shows only what is unlocked', () => {
    const l = dailyTodo(meta({ flags: [] }), index, { now: NOON });
    expect(item(l, 'quiz')?.done).toBe(false);
    for (const id of ['ore', 'forge', 'dig', 'garden', 'ranch', 'trail', 'stars', 'caravan']) expect(item(l, id), id).toBeUndefined();
    expect(dailyTodo({ ...meta({}), asdal: undefined }, index, { now: NOON }).find(t => t.id === 'quiz')).toBeUndefined();
  });

  it('counts the berry trees of visited maps', () => {
    const maps = Object.entries(index).filter(([, m]) => m.npcs.some(n => n.berry && !n.when)).map(([k]) => k);
    expect(maps.length).toBeGreaterThan(0);
    const key = maps[0];
    const trees = index[key].npcs.filter(n => n.berry && !n.when).map(n => n.id);
    const none = dailyTodo(meta({ flags: [`visit:${key}`] }), index, { now: NOON });
    expect(item(none, 'berry')?.note).toContain(`0/${trees.length}`);
    const all = dailyTodo(meta({ flags: [`visit:${key}`], berryDay: Object.fromEntries(trees.map(t => [t, dayOf(NOON)])) }), index, { now: NOON });
    expect(item(all, 'berry')?.done).toBe(true);
    const yesterday = dailyTodo(meta({ flags: [`visit:${key}`], berryDay: Object.fromEntries(trees.map(t => [t, dayOf(NOON) - 1])) }), index, { now: NOON });
    expect(item(yesterday, 'berry')?.done).toBe(false);
  });

  it('ore, smithy orders and today\'s sparkling walls', () => {
    const d = dayOf(NOON);
    const l = dailyTodo(meta({ flags: ['pickaxe', 'kit'], forge: { ore: {}, xp: 0, goods: [], orders: { day: d, done: [0, 1, 2, 3, 4] } } }), index, { now: NOON });
    expect(item(l, 'forge')?.done).toBe(true);
    expect(item(l, 'ore')?.done).toBe(false);
    const walls = index['asdal/underground'].npcs.filter(n => n.dig).map(n => n.id);
    const lit = [...sparkling(walls, d)];
    expect(item(l, 'dig')?.note).toContain(`0/${lit.length}`);
    const dug = dailyTodo(meta({ flags: ['kit'], dig: { day: Object.fromEntries(lit.map(id => [id, d])) } }), index, { now: NOON });
    expect(item(dug, 'dig')?.done).toBe(true);
    // An order list from yesterday counts as nothing done today.
    const old = dailyTodo(meta({ flags: ['pickaxe'], forge: { ore: {}, xp: 0, goods: [], orders: { day: d - 1, done: [0, 1, 2] } } }), index, { now: NOON });
    expect(item(old, 'forge')?.note).toMatch(/^0\//);
  });

  it('the garden nudges when a plot is ripe or dry', () => {
    const t = NOON.getTime();
    const ripe = dailyTodo(meta({ flags: ['pail'], garden: { gd_1: { kind: 'oran', at: t - 5 * STAGE_MS, watered: 15 } } }), index, { now: NOON });
    expect(item(ripe, 'garden')).toMatchObject({ done: false, nudge: true });
    expect(item(ripe, 'garden')?.note).toContain('수확 1칸');
    const dry = dailyTodo(meta({ flags: ['pail'], garden: { gd_1: { kind: 'oran', at: t - 1.5 * STAGE_MS, watered: 1 } } }), index, { now: NOON });
    expect(item(dry, 'garden')?.note).toContain('물 줄 칸 1');
    const fine = dailyTodo(meta({ flags: ['pail'], garden: { gd_1: { kind: 'oran', at: t - 1.5 * STAGE_MS, watered: 3 } } }), index, { now: NOON });
    expect(item(fine, 'garden')?.done).toBe(true);
    expect(todoBadge(ripe)).toBe(1);
    expect(todoBadge(fine)).toBe(0);
  });

  it('stars only nudge at night, trail and ranch by their day', () => {
    const day = dailyTodo(meta({ flags: ['visit:asdal/route6'] }), index, { now: NOON });
    expect(item(day, 'stars')).toMatchObject({ done: false, nudge: false });
    const night = dailyTodo(meta({ flags: ['visit:asdal/route6'] }), index, { now: NIGHT });
    expect(item(night, 'stars')).toMatchObject({ done: false, nudge: true });
    const read = dailyTodo(meta({ flags: ['visit:asdal/route6'], starNight: nightKey(NIGHT) }), index, { now: NIGHT });
    expect(item(read, 'stars')?.done).toBe(true);

    const met = dailyTodo(meta({ flags: ['ch1', `trail:${utcDay(NOON.getTime())}`] }), index, { now: NOON });
    expect(item(met, 'trail')?.done).toBe(true);
    const open = dailyTodo(meta({ flags: ['ch1'] }), index, { now: NOON });
    expect(item(open, 'trail')?.done).toBe(false);
    expect(item(open, 'trail')?.map).toMatch(/^asdal\//);

    const mons = Array.from({ length: 8 }, (_, i) => ({ uid: `m${i}`, species: 'pikachu', friendship: 70 }));
    const r = meta({ ranch: { uids: ['m7'], at: { m7: NOON.getTime() } } }, { storage: { capacity: 60, mons: mons as unknown as Mon[] } });
    expect(item(dailyTodo(r, index, { now: NOON }), 'ranch')?.done).toBe(false);
    r.asdal!.ranch!.gift = { m7: Math.floor(NOON.getTime() / 86_400_000) };
    expect(item(dailyTodo(r, index, { now: NOON }), 'ranch')?.done).toBe(true);
  });

  it('news lines carry no tick', () => {
    const l = dailyTodo(meta({ flags: [], badges: ['rock'] }), index, { now: NOON });
    expect(item(l, 'caravan')?.done).toBeUndefined();
    expect(item(l, 'caravan')?.note).toMatch(/^오늘은 .+에 머문다$/);
    const raid = dailyTodo(meta({}), index, { now: NOON, raids: { left: 0, total: 4 } });
    expect(item(raid, 'raid')?.done).toBe(true);
  });
});
