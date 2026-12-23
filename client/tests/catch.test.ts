// 야생 포획 (game/catch.ts)
import { describe, it, expect } from 'vitest';
import type { Meta } from '../src/game/types';
import { canCatch, catchChance, throwOf, throwBall, catchBlock, wildDone, throwsLeft, addBalls, ballCount, wildMon, catchClass, BASE_RATE, CATCH_TURNS, turnsOf } from '../src/game/catch';
import { WILD } from '../src/game/townLife';
import { storageOf, capOf } from '../src/game/storage';
import { finishCraft, findRecipe, BALL_MADE } from '../src/game/forge';
import { STALLS, buyWare } from '../src/game/bazaar';

const fresh = (): Meta => ({ tp: 10_000, works: { forge: { ore: {}, xp: 0, goods: [] }, flags: [] } } as unknown as Meta);
const base = { sp: 'gyarados', shiny: false, place: 'mauville' as const, w: 5, ball: 'poke' as const, t: 'great' as const, curve: false };

describe('야생 포획', () => {
  it('only fully evolved and legendary visitors can be caught', () => {
    expect(canCatch('gyarados')).toBe(true);
    expect(canCatch('magikarp')).toBe(false);
    expect(canCatch('mew')).toBe(true);
    expect(canCatch('tauros')).toBe(true); // no evolution at all
    expect(WILD.some(w => canCatch(w.sp))).toBe(true);
    expect(catchClass('mew', 'mauville')).toBe('legend');
  });
  it('the ring and the odds', () => {
    expect(throwOf(1.2, 0.5)).toBe('miss');
    expect(throwOf(0.9, 0.5)).toBe('hit');
    expect(throwOf(0.1, 0.1)).toBe('excellent');
    expect(throwOf(0.9, 1, true)).toBe('miss'); // a curve's circle is smaller
    expect(catchChance('common', 'poke', 'hit', false)).toBeCloseTo(BASE_RATE.common);
    expect(catchChance('common', 'ultra', 'excellent', true)).toBeLessThanOrEqual(0.95);
    expect(catchChance('legend', 'ultra', 'excellent', true)).toBeLessThanOrEqual(0.35);
    expect(catchChance('legend', 'poke', 'hit', false)).toBeGreaterThan(0);
    expect(catchChance('rare', 'poke', 'miss', true)).toBe(0);
  });
  it('a catch goes into the box once; the visitor is then gone for the window', () => {
    const m = fresh();
    expect(catchBlock(m, 'a', 5)).toMatch(/볼이 없다/);
    addBalls(m, 'poke', 5);
    expect(catchBlock(m, 'a', 5)).toBeNull();
    const r = throwBall(m, { id: 'a', ...base }, 0, 1)!;
    expect(r.kind).toBe('caught');
    expect(ballCount(m, 'poke')).toBe(4);
    const box = storageOf(m).mons;
    expect(box).toHaveLength(1);
    expect(box[0]!.species).toBe('gyarados');
    expect(box[0]!.rec?.from).toBe('야생 포획');
    expect(wildDone(m, 'a', 5)).toBe(true);
    expect(throwBall(m, { id: 'a', ...base }, 0, 1)).toBeNull();
    expect(wildDone(m, 'a', 6)).toBe(false); // a new window: a new visitor
  });
  it('the same visitor is the same Pokemon on every device', () => {
    expect(wildMon('x:1', 'gyarados', true)).toEqual(wildMon('x:1', 'gyarados', true));
    expect(wildMon('x:1', 'gyarados', true).shiny).toBe(true);
  });
  it('a visitor stays a few turns by class, then runs off; a break-out may run off', () => {
    const m = fresh();
    addBalls(m, 'poke', 10);
    const turns = turnsOf(base.sp, base.place);
    expect(turns).toBe(CATCH_TURNS[catchClass(base.sp, base.place)]);
    expect(throwBall(m, { id: 'b', ...base }, 0.99, 1)!.kind).toBe('broke');
    expect(throwBall(m, { id: 'b', ...base, t: 'miss' }, 0, 1)!.kind).toBe('miss');
    expect(throwsLeft(m, 'b', 5, base.sp, base.place)).toBe(turns - 2);
    for (let i = 2; i < turns - 1; i++) expect(throwBall(m, { id: 'b', ...base }, 0.99, 1)!.kind).toBe('broke');
    expect(throwBall(m, { id: 'b', ...base }, 0.99, 1)!.kind).toBe('out');
    expect(wildDone(m, 'b', 5)).toBe(true);
    expect(throwBall(m, { id: 'c', ...base }, 0.99, 0)!.kind).toBe('fled');
    expect(storageOf(m).mons).toHaveLength(0);
  });
  it('a full box blocks throwing', () => {
    const m = fresh();
    addBalls(m, 'poke', 1);
    const st = storageOf(m);
    for (let i = 0; i < capOf(st); i++) st.mons.push(wildMon(`f${i}`, 'gyarados', false));
    expect(catchBlock(m, 'z', 5)).toMatch(/박스가 가득/);
  });
  it('balls from the smithy and the tool stall', () => {
    const m = fresh();
    finishCraft(m, findRecipe('ball_poke')!, 0, () => 1);
    expect(ballCount(m, 'poke')).toBe(BALL_MADE.poke[0]);
    const tools = STALLS.find(s => s.id === 'tools')!;
    const w = tools.wares(m).find(x => x.id === 'ball:poke')!;
    expect(w).toBeTruthy();
    expect(buyWare(m, 'tools', 'ball:poke', 5)).toBe('');
    expect(ballCount(m, 'poke')).toBe(BALL_MADE.poke[0] + 5);
    expect(findRecipe('ball_great')!.needs.bar_silver).toBeGreaterThan(0);
  });
});
