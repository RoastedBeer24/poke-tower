// 야생 포획 (game/catch.ts)
import { describe, it, expect } from 'vitest';
import type { Meta } from '../src/game/types';
import { MARKS, titledName } from '../src/game/marks';
import { ballMult, SPECIAL_BALLS, canCatch, catchChance, throwOf, throwBall, catchBlock, wildDone, throwsLeft, addBalls, ballCount, wildMon, catchClass, BASE_RATE, CATCH_TURNS, turnsOf } from '../src/game/catch';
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
    expect(throwOf(0.5, 0.9)).toBe('nice');      // inside a big ring = Nice (Pokemon GO)
    expect(throwOf(0.3, 0.5)).toBe('great');
    expect(throwOf(0.2, 0.25)).toBe('excellent');
    expect(throwOf(1.05, 0.5)).toBe('hit');      // the ball's edge on the white line still counts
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
    expect(wildDone(m, 'b', 6)).toBe(false); // another visitor (ids are unique per visitor)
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

describe('야생 포획 확장 (성격 · 열매 · 크기 · 증표)', () => {
  it('moods are seeded and change turns and chances', async () => {
    const { temperOf, TEMPERS, turnsOf } = await import('../src/game/catch');
    const ids = Array.from({ length: 400 }, (_, i) => `wild:mauville:${i}`);
    const seen = new Set(ids.map(temperOf));
    expect(seen.size).toBe(5);
    expect(temperOf('x1')).toBe(temperOf('x1'));
    const timid = ids.find(i => temperOf(i) === 'timid')!, curious = ids.find(i => temperOf(i) === 'curious')!;
    expect(turnsOf('gyarados', 'mauville', timid)).toBe(turnsOf('gyarados', 'mauville') - 1);
    expect(turnsOf('gyarados', 'mauville', curious)).toBe(turnsOf('gyarados', 'mauville') + 1);
    expect(TEMPERS.sleepy.chance).toBeGreaterThan(1);
  });
  it('a berry is fed without a turn, used up when a ball holds it, and a catch pays no TP', async () => {
    const { feedBerry, fedBerry, throwBall, addBalls, throwsLeft, temperOf } = await import('../src/game/catch');
    const { homeOf, giveItem } = await import('../src/game/home');
    const m = fresh();
    addBalls(m, 'poke', 5);
    const id = Array.from({ length: 200 }, (_, i) => `b${i}`).find(i => temperOf(i) === 'calm')!;
    expect(feedBerry(m, id, 5, 'razz')).toMatch(/없다/);
    giveItem(homeOf(m), 'good:razzberry', 1);
    giveItem(homeOf(m), 'good:pinapberry', 1);
    const left = throwsLeft(m, id, 5, 'gyarados', 'mauville');
    expect(feedBerry(m, id, 5, 'razz')).toBeNull();
    expect(feedBerry(m, id, 5, 'pinap')).toMatch(/이미/);
    expect(throwsLeft(m, id, 5, 'gyarados', 'mauville')).toBe(left);
    // a miss keeps the berry
    throwBall(m, { ...base, id, t: 'miss' }, 0.99, 0.99);
    expect(fedBerry(m, id, 5)).toBe('razz');
    // held but broke out: eaten
    throwBall(m, { ...base, id }, 0.99, 0.99);
    expect(fedBerry(m, id, 5)).toBeUndefined();
    expect(feedBerry(m, id, 5, 'pinap')).toBeNull();
    const tp = m.tp;
    const r = throwBall(m, { ...base, id }, 0, 0.99, new Date(2026, 5, 1, 13).getTime(), () => 0.99)!;
    expect(r.kind).toBe('caught');
    expect(m.tp).toBe(tp);
    expect(m.explorer?.xp ?? 0).toBeGreaterThan(0);
    expect(r.mon!.scale).toBeGreaterThanOrEqual(0);
  });
  it('sizes and marks', async () => {
    const { sizeKo, scaleOf, markOf } = await import('../src/game/catch');
    expect(sizeKo(0)).toBe('XXS');
    expect(sizeKo(128)).toBe('M');
    expect(sizeKo(255)).toBe('XXL');
    expect(scaleOf('abc')).toBe(scaleOf('abc'));
    expect(markOf(0, 'mauville', Date.now(), () => 0.5)).toBe('mini');
    expect(markOf(255, 'mauville', Date.now(), () => 0.5)).toBe('jumbo');
    expect(markOf(100, 'mauville', Date.now(), () => 0)).toBe('rare');
    expect(markOf(100, 'mauville', Date.now(), () => 0.99)).toBeUndefined();
    expect(markOf(100, 'mauville', Date.now(), () => 0.99, 1, true)).toBe('alpha');
    const { MARKS } = await import('../src/game/catch');
    expect(MARKS.rare!.name).toBe('본적없는증표');
    expect(MARKS.alpha!.name).toBe('우두머리의증표');
  });
});

describe('조건부 볼', () => {
  it('each ball works by its main-game rule', () => {
    const noon = new Date(2026, 6, 1, 12).getTime(), midnight = new Date(2026, 6, 1, 0, 30).getTime();
    expect(ballMult('quick', 'gyarados', 'mauville', noon, 1)).toBe(5);
    expect(ballMult('quick', 'gyarados', 'mauville', noon, 2)).toBe(1);
    expect(ballMult('timer', 'gyarados', 'mauville', noon, 1)).toBe(1);
    expect(ballMult('timer', 'gyarados', 'mauville', noon, 9)).toBe(4);
    expect(ballMult('dusk', 'gyarados', 'mauville', noon)).toBe(1);
    expect(ballMult('dusk', 'gyarados', 'mauville', midnight)).toBe(3);
    expect(ballMult('dusk', 'gyarados', 'asdal/underground', noon)).toBe(3);
    expect(ballMult('net', 'gyarados', 'mauville')).toBe(3.5);
    expect(ballMult('net', 'tauros', 'mauville')).toBe(1);
    expect(ballMult('dive', 'tauros', 'asdal/beach')).toBe(3.5);
    expect(ballMult('heavy', 'snorlax', 'mauville')).toBe(3);
    expect(ballMult('heavy', 'pikachu', 'mauville')).toBe(0.5);
    expect(ballMult('moon', 'clefable', 'mauville')).toBe(4);
    expect(ballMult('moon', 'wigglytuff', 'mauville')).toBe(4);
    expect(ballMult('moon', 'tauros', 'mauville')).toBe(1);
  });
  it('the stall sells them and the smithy makes them', () => {
    const m = fresh();
    const stall = STALLS.find(s => s.id === 'tools')!;
    for (const b of SPECIAL_BALLS) {
      expect(stall.wares(m).some(w => w.id === `ball:${b}`)).toBe(true);
      expect(findRecipe(`ball_${b}`)?.ball).toBe(b);
      expect(BALL_MADE[b].length).toBe(4);
    }
  });
});

describe('증표 칭호', () => {
  it('every mark has the games\' own title, shown before the name', () => {
    for (const k of Object.keys(MARKS)) expect(MARKS[k]!.title.length).toBeGreaterThan(0);
    expect(MARKS.lunch!.title).toBe('배가 고픈');
    expect(titledName({ wmark: 'lunch' }, '피카츄')).toBe('배가 고픈 피카츄');
    expect(titledName({ wmark: 'lunch', titleOff: true }, '피카츄')).toBe('피카츄');
    expect(titledName({}, '피카츄')).toBe('피카츄');
  });
  it('explorer skills: 관찰 일지 helps a photographed visitor, 우두머리 사냥꾼 gives an alpha one more throw', async () => {
    const { chanceExtra, throwsLeft } = await import('../src/game/catch');
    const m = fresh();
    const plain = chanceExtra(m, 'v1', 7, 'common', false, 'gyarados');
    m.skills = { explorer: { photo: 1, fieldnote: 2, alphamaster: 1 } } as never;
    expect(chanceExtra(m, 'v1', 7, 'common', false, 'gyarados')).toBeCloseTo(plain);
    m.sightings = { gyarados: { n: 1, d: 1, w: 7 } } as never;
    expect(chanceExtra(m, 'v1', 7, 'common', false, 'gyarados')).toBeCloseTo(plain * 1.16);
    expect(throwsLeft(m, 'v1', 7, 'gyarados', 'mauville', true)).toBe(throwsLeft(m, 'v1', 7, 'gyarados', 'mauville') + 1);
  });
});
