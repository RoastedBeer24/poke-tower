// 2026-12 batch: bag tidy, forecast app, cask, GP / prize counter, capsule machine, poffins, roaming legends...
import { describe, it, expect } from 'vitest';
import type { Meta } from '../src/game/types';
import { newHome, homeOf, bagOf, bagAdd, bagSort, bagStoreAll, bagGoods, shipBag, shipPrice, HOTBAR, shedCount } from '../src/game/home';

const meta = (tp = 0) => ({ tp, home: newHome() } as unknown as Meta);

describe('가방 일괄 정리', () => {
  it('sorts below the hotbar, keeps the hotbar, joins stacks', () => {
    const m = meta(), h = homeOf(m), b = bagOf(h);
    b[0] = { id: 'tool:hoe', n: 1 };
    b[1] = { id: 'good:leek', n: 5 };
    b[HOTBAR + 3] = { id: 'decor:pikachu_doll', n: 1 };
    b[HOTBAR + 5] = { id: 'good:leek', n: 7 };
    b[HOTBAR + 7] = { id: 'seed:leek', n: 3 };
    bagSort(h);
    expect(b[0]).toEqual({ id: 'tool:hoe', n: 1 });
    expect(b[1]).toEqual({ id: 'good:leek', n: 12 });
    expect(b[HOTBAR]).toEqual({ id: 'seed:leek', n: 3 });
    expect(b[HOTBAR + 1]).toEqual({ id: 'decor:pikachu_doll', n: 1 });
    expect(b[HOTBAR + 2]).toBeNull();
  });
  it('stores all below the hotbar and ships the goods there', () => {
    const m = meta(), h = homeOf(m), b = bagOf(h);
    b[2] = { id: 'good:leek', n: 2 };
    b[HOTBAR] = { id: 'seed:leek', n: 4 };
    expect(bagStoreAll(h)).toBe(4);
    expect(shedCount(h, 'seed:leek')).toBe(4);
    b[HOTBAR + 1] = { id: 'good:leek', n: 10 };
    expect(bagGoods(h)).toEqual({ 'good:leek': 10 });
    const tp = shipBag(m);
    expect(tp).toBe(Math.round(shipPrice(m, 'leek') * 10));
    expect(m.tp).toBe(tp);
    expect(b[2]).toEqual({ id: 'good:leek', n: 2 });   // the hotbar's stays
    expect(bagAdd(h, 'good:leek', 1)).toBe(1);
  });
});

import { forecast, riftsAhead, daysToFullMoon } from '../src/game/forecast';
import { weatherOfDay, stormOfDay } from '../src/game/home';
describe('날씨 예보', () => {
  it('tells the same weather the farm will have', () => {
    const now = Date.UTC(2031, 5, 1, 3);
    const days = forecast(now, 7);
    expect(days.length).toBe(7);
    for (const c of days) {
      const w = weatherOfDay(c.day);
      expect(c.weather).toBe(stormOfDay(c.day) ? 'storm' : w ?? 'clear');
    }
    expect(days[1]!.day).toBe(days[0]!.day + 1);
    for (const r of riftsAhead(now, 24)) expect(r.end).toBeGreaterThan(now);
    expect(daysToFullMoon(now)).toBeGreaterThanOrEqual(0);
    expect(daysToFullMoon(now)).toBeLessThan(31);
  });
});

import { buyCask, fillCask, emptyCask, agingOf, agedStar, CASKS, DAY } from '../src/game/home';
import { fixHomeMerge } from '../src/game/homeSync';
describe('숙성통', () => {
  it('ages to silver, then gold, and is taken once', () => {
    const meta = { tp: 100000, home: newHome() } as unknown as Meta;
    const h = meta.home!;
    h.xp = 999999;
    expect(buyCask(meta).ok).toBe(true);
    h.goods.farmcheese = 10;
    const t0 = 1_800_000_000_000;
    expect(fillCask(h, 0, 'farmcheese', 99, t0)).toBe('');
    expect(h.goods.farmcheese).toBe(10 - CASKS.hold);
    const a = agingOf(h)[0]!;
    expect(agedStar(a, t0 + DAY)).toBe(0);
    expect(agedStar(a, t0 + 2 * DAY)).toBe(1);
    expect(agedStar(a, t0 + 5 * DAY)).toBe(2);
    expect(fillCask(h, 0, 'farmcheese', 1, t0)).not.toBe('');
    expect(emptyCask(h, 0, t0 + 6 * DAY)).toEqual(['farmcheese', CASKS.hold, 2]);
    expect(h.goods.farmcheese).toBe(10);
    expect(h.stars?.farmcheese).toEqual([0, CASKS.hold]);
    expect(emptyCask(h, 0, t0 + 6 * DAY)).toBeNull();
  });
  it('a merge keeps one filling per cask and gives the other back', () => {
    const base = { meta: { tp: 0, home: { ...newHome(), casks: 1 } } } as unknown as { meta: Meta };
    const A = structuredClone(base), B = structuredClone(base);
    A.meta.home!.goods.jam = 0; B.meta.home!.goods.juice = 0;
    A.meta.home!.aging = [{ g: 'jam', n: 3, at: 1, id: 'a' }];
    B.meta.home!.aging = [{ g: 'juice', n: 2, at: 2, id: 'b' }];
    const out = structuredClone(A);
    fixHomeMerge(base, A, B, out, true);
    expect(out.meta.home!.aging![0]!.id).toBe('a');
    expect(out.meta.home!.goods.juice).toBe(2);
  });
});

import { roundGp, takePrize, spinCapsule, swapPieces, PRIZES, CAPSULE_GP, CAPSULE_SWAP, CAPSULE_DECOR, CORNER_DECOR, gpOf } from '../src/game/games/gp';
import { startPlay, payOut } from '../src/game/games/common';
import { decorOfDay } from '../src/game/bazaar';
import { hasWall } from '../src/game/boxWalls';
describe('게임 포인트 · 경품 · 캡슐', () => {
  it('rounds pay GP by stake or result; fishing / café none', () => {
    expect(roundGp('blackjack', 1000, 0)).toBe(10);
    expect(roundGp('blackjack', 10, 0)).toBe(1);
    expect(roundGp('picross', 0, 900)).toBe(3);
    expect(roundGp('fishing', 1000, 0)).toBe(0);
    const m = { tp: 5000, storage: { capacity: 30, mons: [] } } as unknown as Meta;
    startPlay(m, 'blackjack', 2000); payOut(m, 'blackjack', 0);
    expect(gpOf(m)).toBe(20);
  });
  it('prizes take GP, wallpapers once; corner dolls are never sold', () => {
    const m = { tp: 0, gp: 10000, home: newHome(), storage: { capacity: 30, mons: [] } } as unknown as Meta;
    const w = PRIZES.find(p => p.kind === 'wall')!;
    expect(takePrize(m, w.id)).toBe('');
    expect(hasWall(m, w.key)).toBe(true);
    expect(takePrize(m, w.id)).not.toBe('');
    expect(takePrize(m, 'd:treecko')).toBe('');
    expect(m.home!.decor.treecko_doll).toBe(1);
    for (let d = 0; d < 60; d++) for (const id of decorOfDay(d)) expect(CORNER_DECOR).not.toContain(id);
  });
  it('capsule: furniture, repeats become pieces, pieces buy a pick', () => {
    const m = { tp: 0, gp: CAPSULE_GP * 30, home: newHome() } as unknown as Meta;
    let seq = [0.1, 0];   // decor, first capsule decor
    const rnd = () => seq.shift() ?? 0;
    for (let i = 0; i < 12; i++) { seq = [0.1, 0]; spinCapsule(m, rnd); }
    expect(m.capsule!.got).toEqual([CAPSULE_DECOR[0]]);
    expect(m.capsule!.pieces).toBe(11);
    expect(swapPieces(m, CAPSULE_DECOR[3]!)).toBe('');
    expect(m.capsule!.pieces).toBe(11 - CAPSULE_SWAP);
    seq = [0.99];
    expect(spinCapsule(m, rnd)).toEqual({ k: 'miss' });
    m.gp = 0;
    expect(typeof spinCapsule(m)).toBe('string');
  });
});

import { cookPoffin, makePoffin, poffinsOf, usePoffin, poffinGain } from '../src/game/poffin';
describe('포핀', () => {
  it('flavours weaken the next, names by kinds and level, repeats are bad', () => {
    const good = { good: 0.9, spills: 0, burns: 0, secs: 30 };
    const a = cookPoffin(['cheri'], good);
    expect(a.f).toEqual(['spicy']);
    expect(a.name).toBe('매운포핀');
    expect(cookPoffin(['cheri', 'cheri'], good).name).toBe('맛없는포핀');
    expect(cookPoffin(['cheri'], { ...good, good: 0.05 }).foul).toBe(true);
    expect(cookPoffin(['cheri', 'pecha', 'iapapa'], good).name).toBe('리치포핀');
    expect(cookPoffin(['cheri', 'chesto', 'tamato'], good).name).toBe('매운떫은포핀');
    expect(cookPoffin(['leppa', 'oran', 'persim', 'lum'], good).name).toBe('매운포핀');   // balanced mixes cancel out, as in the games
    expect(cookPoffin(['cheri'], { ...good, good: 0.3, spills: 3 }).lv).toBeLessThan(a.lv);
  });
  it('make takes the berries, use leaves a tombstone, gain follows taste', () => {
    const m = { tp: 0, home: newHome() } as unknown as Meta;
    m.home!.goods.cheriberry = 1;
    const p = makePoffin(m, ['cheri'], { good: 1, spills: 0, burns: 0, secs: 30 });
    expect(typeof p).toBe('object');
    expect(m.home!.goods.cheriberry ?? 0).toBe(0);
    expect(typeof makePoffin(m, ['cheri'], { good: 1, spills: 0, burns: 0, secs: 30 })).toBe('string');
    const id = (p as { id: string }).id;
    expect(usePoffin(m, id)).not.toBeNull();
    m.poffins = [p as never];   // a merged copy brought it back
    expect(poffinsOf(m)).toEqual([]);
    const pf = p as never as Parameters<typeof poffinGain>[0];
    expect(poffinGain(pf, 'spicy')).toBeGreaterThan(poffinGain(pf));
    expect(poffinGain(pf, undefined, 'spicy')).toBeLessThan(poffinGain(pf));
  });
});

import { roamersOn, roamAt, ROAMERS, ROAM_PLACES, roamTire, ROAM_THROWS } from '../src/game/roam';
import { beatAlpha, throwBall, turnsOf } from '../src/game/catch';
describe('배회 전설', () => {
  it('each roamer is somewhere of its own, personal by salt, hidden until 5 catches', () => {
    const t0 = Date.UTC(2026, 11, 24, 3);
    for (const r of ROAMERS) expect(ROAM_PLACES[r]).toContain(roamAt(r, t0, 1).place);
    const meta = { tp: 0, wildSalt: 1, stats: {} } as unknown as Meta;
    let shown = 0;
    for (let k = 0; k < 400; k++) for (const p of new Set(Object.values(ROAM_PLACES).flat())) shown += roamersOn(meta, p, t0 + k * 60_000, 50).length;
    expect(shown).toBe(0);
    meta.stats = { catch: 5 };
    for (let k = 0; k < 400; k++) for (const p of new Set(Object.values(ROAM_PLACES).flat())) shown += roamersOn(meta, p, t0 + k * 60_000, 50).length;
    expect(shown).toBeGreaterThan(0);
    const differ = ROAMERS.some(r => [0, 1, 2, 3, 4, 5].some(k => roamAt(r, t0 + k * 15 * 60_000, 1).place !== roamAt(r, t0 + k * 15 * 60_000, 2).place));
    expect(differ).toBe(true);
  });
  it('never runs off while it is there, tires with every throw; a catch ends its roaming', () => {
    const meta = { tp: 0, wildSalt: 1, stats: { catch: 5 }, catchBalls: { ultra: 20 }, storage: { mons: [], capacity: 0 } } as unknown as Meta;
    const id = 'roam:suicune:100';
    expect(turnsOf('suicune', 'asdal/beach', id)).toBe(ROAM_THROWS);
    const o = { id, sp: 'suicune', shiny: false, place: 'asdal/beach' as const, w: 1, ball: 'ultra' as const, t: 'great' as const, curve: false };
    expect(throwBall(meta, o, 0.99, 0)).toBeNull();   // its boss fight has to be won first
    beatAlpha(meta, id, 1); beatAlpha(meta, 'roam:suicune:101', 1);
    expect(throwBall(meta, o, 0.99, 0)!.kind).toBe('broke');   // never flees (staysPut)
    expect(throwBall(meta, o, 0.99, 0)!.kind).toBe('broke');
    expect(roamTire(meta, 'suicune')).toBeCloseTo(1.5);
    const r = throwBall(meta, { ...o, id: 'roam:suicune:101' }, 0, 1)!;
    expect(r.kind).toBe('caught');
    expect(meta.roam!.suicune!.c).toBe(1);
    expect(roamersOn(meta, 'asdal/beach', Date.now(), 50).some(x => x.sp === 'suicune')).toBe(false);
  });
});

import { recordsOf, cleanRecords } from '../src/game/compare';
describe('친구 기록 비교', () => {
  it('summarises and cleans', () => {
    const meta = { tp: 0, fishDex: { magikarp: { n: 2, best: 71.24 } }, sightings: { pikachu: { n: 1, d: 1, c: 1, shiny: true } }, stats: { dig: 3 } } as unknown as Meta;
    const r = recordsOf(meta);
    expect(r.fish.kinds).toBe(1);
    expect(r.fish.best.magikarp).toBe(71.2);
    expect(r.sight).toEqual({ seen: 1, caught: 1, shiny: 1 });
    expect(cleanRecords(JSON.parse(JSON.stringify(r)))).toEqual(r);
    expect(cleanRecords({ fish: 1 })).toBeNull();
    const bad = cleanRecords({ ...r, dig: -5, fish: { ...r.fish, kinds: 'x' } })!;
    expect(bad.dig).toBe(0);
    expect(bad.fish.kinds).toBe(0);
  });
});

import { GARDEN, ART_PENDING, bagCount } from '../src/game/home';
import { STALLS } from '../src/game/bazaar';
describe('농장 꾸미기', () => {
  it('garden pieces are always at the 원예 stall, never in the day furniture', () => {
    for (let d = 0; d < 30; d++) expect(decorOfDay(20000 + d).some(id => id.startsWith('decor_g_'))).toBe(false);
    const meta = { tp: 10000, home: newHome() } as unknown as Meta;
    const wares = STALLS.find(s => s.id === 'garden')!.wares(meta);
    expect(GARDEN.filter(([k]) => !ART_PENDING.has(`decor_g_${k}`)).every(([k]) => wares.some(w => w.id === `decor:decor_g_${k}`))).toBe(true);
    expect(wares.find(w => w.id === 'decor:decor_g_fence')!.buy(meta, 5)).toBe('');
    expect(meta.home!.decor.decor_g_fence ?? bagCount(meta.home!, 'decor:decor_g_fence')).toBeGreaterThan(0);
  });
});

import { obstaclesOn, clearObstacle, obstacleCleared, hiddenOut, rockBand, needleAt, pushStep, bushSeq, PUSH_SECS, BUSH_LEN } from '../src/game/obstacles';
describe('필드 장애물', () => {
  const tiles: [number, number][] = Array.from({ length: 400 }, (_, i) => [i % 20, Math.floor(i / 20)]);
  it('a few a day per outdoor map, the same for everyone, none in the plaza', () => {
    const a = obstaclesOn('asdal/forest', tiles, 20000), b = obstaclesOn('asdal/forest', tiles, 20000);
    expect(a).toEqual(b);
    expect(a.length).toBe(2);
    expect(a.every(o => ['bush', 'boulder'].includes(o.kind))).toBe(true);
    expect(obstaclesOn('mauville', tiles, 20000)).toEqual([]);
  });
  it('clears once with a find; a hidden Pokemon stays out', () => {
    const meta = { tp: 0, home: newHome() } as unknown as Meta;
    let got = 0, mons = 0;
    for (let d = 0; d < 40; d++) for (const o of obstaclesOn('asdal/forest', tiles, 20000 + d)) {
      const r = clearObstacle(meta, o, 'asdal/forest', 20000 + d);
      expect(r).not.toBeNull();
      expect(clearObstacle(meta, o, 'asdal/forest', 20000 + d)).toBeNull();
      expect(obstacleCleared(meta, o.id)).toBe(true);
      got++;
      if (r!.mon) { mons++; expect(hiddenOut(meta, o, 'asdal/forest')).toBeTruthy(); }
    }
    expect(got).toBe(80);
    expect(mons).toBeGreaterThan(5);
    expect(mons).toBeLessThan(45);
  });
  it('minigame rules', () => {
    const [a, b] = rockBand('x', 0); expect(b - a).toBeCloseTo(0.16); expect(a).toBeGreaterThan(0); expect(b).toBeLessThan(1);
    expect(needleAt(0.5, 1)).toBeCloseTo(0.5); expect(needleAt(1.5, 1)).toBeCloseTo(0.5);
    // ~9 pushes a second wins in time, ~3 doesn't
    const run = (rate: number) => { let v = 0; for (let t = 0; t < PUSH_SECS; t += 0.05) { v = pushStep(v, 0.05, Math.floor((t + 0.05) * rate) - Math.floor(t * rate)); if (v >= 1) return true; } return false; };
    expect(run(10)).toBe(true); expect(run(2)).toBe(false);
    expect(bushSeq('y')).toHaveLength(BUSH_LEN); expect(bushSeq('y')).toEqual(bushSeq('y'));
  });
});

import { BIKES, buyBike, ownsBike, riding, toggleBike } from '../src/game/bike';
import { mergeSaves } from '../src/game/saveSync';
describe('bikes', () => {
  it('buys, rides, swaps, remembers the last one', () => {
    const m = meta(20000);
    expect(toggleBike(m)).toBeNull();
    expect(buyBike(m, 'mach')).toBe('');
    expect(buyBike(m, 'mach')).not.toBe('');
    expect(m.tp).toBe(20000 - BIKES.mach.price);
    expect(toggleBike(m)).toBe('mach');
    expect(riding(m)).toBe('mach');
    expect(buyBike(m, 'acro')).toBe('');
    expect(toggleBike(m, 'acro')).toBe('acro');
    expect(toggleBike(m, 'acro')).toBeNull();
    expect(toggleBike(m)).toBe('acro');
    expect(ownsBike(m, 'acro') && ownsBike(m, 'mach')).toBe(true);
    expect(BIKES.mach.ms).toBeLessThan(BIKES.acro.ms);
    expect(BIKES.acro.hop && !BIKES.mach.hop).toBe(true);
    const poor = meta(10);
    expect(buyBike(poor, 'acro')).not.toBe('');
    expect(riding(poor)).toBeNull();
  });
  it('bikes bought on two devices both stay', () => {
    const mk = (bike?: object, tp = 20000) => ({ slot: 0, updatedAt: 1, meta: { tp, ...(bike ? { bike } : {}) } }) as never;
    const r = mergeSaves(mk(), mk({ own: ['mach'], on: 'mach' }, 14000), mk({ own: ['acro'] }, 14000));
    expect([...(r.slot.meta.bike!.own ?? [])].sort()).toEqual(['acro', 'mach']);
    expect(r.slot.meta.tp).toBe(8000);
  });
});

import { rockTune, obstacleBlock, ROCK_HITS, ROCK_MISSES, obstacleLoot } from '../src/game/obstacles';
describe('obstacle rocks read the pickaxe and 채광', () => {
  it('needs a pickaxe, scales with tier / skills / engraving, pays ore and mining xp', () => {
    const m = meta() as Meta;
    expect(obstacleBlock(m, 'rock')).toMatch(/곡괭이/);
    expect(obstacleBlock(m, 'bush')).toBeNull();
    const base = rockTune(m);
    expect(base.hits).toBe(ROCK_HITS);
    expect(base.misses).toBe(ROCK_MISSES);
    m.works = { flags: ['tool:pickaxe'], forge: { ore: {}, xp: 0, goods: [], tools: { pickaxe: 3 }, engrave: { pickaxe: 'p_tough' } } } as never;
    m.skills = { miner: { aim: 2, calm: 1, haul: 2 } } as never;
    expect(obstacleBlock(m, 'rock')).toBeNull();
    const k = rockTune(m);
    expect(k.hits).toBe(ROCK_HITS - 1);
    expect(k.misses).toBeGreaterThanOrEqual(ROCK_MISSES + 2);
    expect(k.band).toBeGreaterThan(base.band);
    expect(k.speed).toBeLessThan(1);
    expect(k.push).toBeGreaterThan(base.push);
    expect(rockBand('x', 0, k.band)[1] - rockBand('x', 0, k.band)[0]).toBeGreaterThan(rockBand('x', 0)[1] - rockBand('x', 0)[0]);
    // a rock with a common-ore find gives more of it, and 채광 experience
    const day = 20500;
    let o: { id: string; kind: 'rock'; x: number; y: number } | undefined;
    for (let i = 0; i < 200 && !o; i++) { const id = `${day}:obs:asdal/desert:${i}`; const l = obstacleLoot(id, 'rock'); if (l.kind === 'ore' && ['iron', 'copper', 'coal'].includes(l.key)) o = { id, kind: 'rock', x: 1, y: 1 }; }
    const plain = obstacleLoot(o!.id, 'rock') as { n: number };
    const r = clearObstacle(m, o!, 'asdal/desert', day)!;
    expect((r.loot as { n: number }).n).toBeGreaterThanOrEqual(plain.n);
    expect((m.works as { mine?: { xp?: number } }).mine?.xp ?? 0).toBeGreaterThan(0);
  });
});

import { taxiFare, taxiBlock, rideTaxi, hops, TAXI_BASE, TAXI_ISLAND_MIN } from '../src/game/taxi';
describe('아머까오 택시', () => {
  it('fares by distance, the island floor, moonwood by night, paid with a confirm-free rule call', () => {
    expect(hops('mauville', 'asdal/forest')).toBe(1);
    expect(hops('mauville', 'asdal/skypillar')).toBeGreaterThan(2);
    expect(taxiFare('mauville', 'asdal/forest')).toBe(TAXI_BASE);
    expect(taxiFare('towerlobby', 'asdal/skypillar')).toBeGreaterThan(TAXI_BASE);
    expect(taxiFare('mauville', 'asdal/island')).toBeGreaterThanOrEqual(TAXI_ISLAND_MIN);
    const m = meta(1000);
    expect(taxiBlock(m, 'mauville', 'asdal/moonwood', false)).toMatch(/밤/);
    expect(taxiBlock(m, 'mauville', 'asdal/moonwood', true)).toBeNull();
    expect(taxiBlock(m, 'mauville', 'mauville', false)).toMatch(/이미/);
    expect(taxiBlock(m, 'towerlobby', 'mauville', false)).toBeNull();
    expect(taxiBlock(m, 'mauville', 'asdal/home', false)).toBeNull();   // the ride home (free: tests/quickSearch.test.ts)
    expect(taxiBlock(m, 'mauville', 'asdal/nowhere', false)).toMatch(/갈 수 없/);
    expect(rideTaxi(m, 'mauville', 'asdal/forest', false)).toBe(true);
    expect(m.tp).toBe(1000 - TAXI_BASE);
    expect(rideTaxi(meta(10), 'mauville', 'asdal/forest', false)).toBe(false);
  });
});
