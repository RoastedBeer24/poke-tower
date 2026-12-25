// 탐험가 · 샌드위치 · 우두머리 · 농장 일손 · 장소별 날씨 (owner's picks 4, 8, 9, 11, 21)
import { describe, it, expect } from 'vitest';
import type { Meta } from '../src/game/types';
import { throwBall, chanceExtra, isAlpha, beatAlpha, alphaBeaten, catchBlock, wildMon, ALPHA_RATE } from '../src/game/catch';
import { exploreTune, gainXp, levelIn, learnSkill, TREES } from '../src/game/skills';
import { SANDWICHES, makeSandwich, mealMult, mealNow, canMake } from '../src/game/sandwich';
import { homeOf, giveItem, farmTeam, shipPrice, PRICE } from '../src/game/home';
import { placeWeather, wildWx, wildPool, noteSighting } from '../src/game/townLife';
import { storageOf } from '../src/game/storage';
import { createMon } from '../src/game/mon';

const fresh = (): Meta => ({ tp: 10_000, works: { forge: { ore: {}, xp: 0, goods: [] }, flags: [] } } as unknown as Meta);

describe('탐험가', () => {
  it('photos, catches and dowsing give experience; skills change the catch', () => {
    const m = fresh();
    noteSighting(m, 'pikachu', 1);
    expect(m.explorer?.xp).toBe(6);
    noteSighting(m, 'pikachu', 2);
    expect(m.explorer?.xp).toBe(8);
    gainXp(m, 'explorer', 500);
    expect(levelIn(m, 'explorer')).toBeGreaterThan(5);
    const before = chanceExtra(m, 'wild:x:1', 1);
    expect(learnSkill(m, 'explorer', 'grip')).toBe(true);
    expect(chanceExtra(m, 'wild:x:1', 1)).toBeCloseTo(before * 1.06);
    expect(exploreTune(m).chance).toBeCloseTo(1.06);
    expect(TREES.explorer).toHaveLength(4);
  });
  it('a catch pays explorer experience', () => {
    const m = fresh();
    (m as { catchBalls?: Record<string, number> }).catchBalls = { poke: 5 };
    const r = throwBall(m, { id: 'wild:gyarados:9', sp: 'gyarados', shiny: false, place: 'mauville', w: 9, ball: 'poke', t: 'excellent', curve: false }, 0, 0.99, Date.now(), () => 0.5);
    expect(r?.kind).toBe('caught');
    expect(m.explorer?.xp ?? 0).toBeGreaterThanOrEqual(8);
  });
});

describe('우두머리 포켓몬', () => {
  it('some visitors are 우두머리; they must be beaten first; a caught one keeps the flag and the biggest size', () => {
    let n = 0;
    for (let i = 0; i < 2000; i++) if (isAlpha(`wild:gyarados:${i}`, 'gyarados', 'mauville')) n++;
    expect(n / 2000).toBeGreaterThan(ALPHA_RATE * 0.5);
    expect(n / 2000).toBeLessThan(ALPHA_RATE * 1.6);
    expect(isAlpha('wild:mew:1', 'mew', 'mauville')).toBe(false); // legends never
    const m = fresh();
    expect(catchBlock(m, 'wild:a:1', 3, true)).toMatch(/배틀/);
    beatAlpha(m, 'wild:a:1', 3);
    expect(alphaBeaten(m, 'wild:a:1', 3)).toBe(true);
    expect(alphaBeaten(m, 'wild:b:1', 3)).toBe(false);
    const mon = wildMon('wild:a:1', 'gyarados', false, true);
    expect(mon.alpha).toBe(true);
    expect(mon.scale).toBe(255);
  });
});

describe('샌드위치', () => {
  it('uses the goods and gives a power for 30 minutes', () => {
    const m = fresh();
    const d = SANDWICHES.find(x => x.id === 'blt')!;
    expect(canMake(m, d)).toBe(false);
    for (const [g, n] of Object.entries(d.needs)) giveItem(homeOf(m), `good:${g}` as never, n!);
    expect(makeSandwich(m, 'blt', 1000)).toBe(true);
    expect(mealNow(m, 1000 + 29 * 60_000)?.p).toBe('catch');
    expect(mealNow(m, 1000 + 31 * 60_000)).toBeNull();
    expect(mealMult(m, 'catch', 2000)).toBe(1.25);
    expect(mealMult(m, 'sparkle', 2000)).toBe(1);
    expect(canMake(m, d)).toBe(false); // used up
  });
});

describe('농장 일손', () => {
  it('fire / flying / rock pets count by type', () => {
    const m = fresh();
    const mons = ['charmander', 'pidgey', 'geodude', 'onix'].map(sp => createMon(sp, { level: 50 }));
    storageOf(m).mons.push(...mons);
    homeOf(m).pets = mons.map(x => x.uid);
    expect(farmTeam(m).n).toMatchObject({ Fire: 1, Flying: 1, Rock: 2 });
    expect(shipPrice(m, 'tomato')).toBe(Math.round(PRICE.tomato * 1.04));
  });
});

describe('장소별 날씨', () => {
  it('the desert / volcano heat and the forest fog are days of their own; wild pools follow', () => {
    const days = Array.from({ length: 60 }, (_, i) => new Date(2026, 6, 1 + i, 13).getTime());
    expect(days.some(t => placeWeather('asdal/volcano', t) === 'heat')).toBe(true);
    expect(days.some(t => placeWeather('asdal/desert', t) === 'heat')).toBe(true);
    const mornings = Array.from({ length: 60 }, (_, i) => new Date(2026, 3, 1 + i, 9).getTime());
    expect(mornings.some(t => placeWeather('asdal/forest', t) === 'fog')).toBe(true);
    expect(placeWeather('asdal/underground')).toBeNull();
    expect(wildPool('asdal/forest', 'morning', ['clear', 'fog'], 4).some(w => w.sp === 'misdreavus')).toBe(true);
    expect(wildPool('asdal/forest', 'morning', ['clear'], 4).some(w => w.wx?.includes('fog'))).toBe(false);
    expect(wildWx('mauville').length).toBeGreaterThan(0);
  });
});

describe('장소별 도감 보상', () => {
  it('photographing a quarter of a place pays once through the inbox', async () => {
    const { placeKinds, placeProgress, PLACE_STEPS } = await import('../src/game/townLife');
    const m = fresh();
    const ks = placeKinds('asdal/volcano');
    const need = Math.ceil(ks.length * PLACE_STEPS[0]![0]);
    ks.slice(0, need).forEach((k, i) => noteSighting(m, k, 100 + i));
    expect(placeProgress(m, 'asdal/volcano').seen).toBe(need);
    const gifts = (m.inbox ?? []).filter(i => i.id.startsWith('gift:placedex:asdal/volcano'));
    expect(gifts.map(g => g.gift)).toEqual([PLACE_STEPS[0]![1]]);
    noteSighting(m, ks[0]!, 999);
    expect((m.inbox ?? []).filter(i => i.id.startsWith('gift:placedex:asdal/volcano'))).toHaveLength(1);
  });
});
