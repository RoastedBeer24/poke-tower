import { it, expect } from 'vitest';
import { newRun, enterNode, nextStage, runEndRewards, DEFAULT_OPTIONS } from '../src/game/run';
import { ascensionDef, ASCENSIONS, MAX_ASCENSION } from '../src/game/meta';
import { makeGymLeader, makeEliteFour, makeFinalBoss, makeRegionNpc } from '../src/game/trainers';
import { generateMap } from '../src/game/map';
import { shopPrice } from '../src/game/items';
import { createMon, maxHp } from '../src/game/mon';
import { isLegendary } from '../src/game/dex';
import { Rng } from '../src/game/rng';
import type { Meta } from '../src/game/types';

it('has 21 cumulative levels', () => {
  expect(ASCENSIONS.length).toBe(MAX_ASCENSION + 1);
  expect(ascensionDef(0).healAfterBattle).toBe(0.1);
  expect(ascensionDef(3).healAfterBattle).toBe(0.05);
  expect(ascensionDef(10).healAfterBattle).toBe(0);
  expect(ascensionDef(5).budget).toBe(10);
  expect(ascensionDef(6).budget).toBe(9);
  expect(ascensionDef(14).budget).toBe(8);
  expect(ascensionDef(20).finalBoss).toBe(true);
  expect(ascensionDef(19).finalBoss).toBe(false);
});

it('applies boss, villain and shop rules', () => {
  const o = (ascension: number) => ({ ...DEFAULT_OPTIONS, ascension });
  const lv = (a: number) => Math.max(...makeGymLeader(new Rng(1), 'kanto', 0, 3, o(a)).team.map(m => m.level));
  expect(lv(4) - lv(3)).toBe(2);
  expect(makeGymLeader(new Rng(1), 'kanto', 0, 3, o(12)).team.length).toBe(makeGymLeader(new Rng(1), 'kanto', 0, 3, o(0)).team.length + 1);
  expect(makeGymLeader(new Rng(1), 'kanto', 0, 3, o(13)).money).toBeLessThan(makeGymLeader(new Rng(1), 'kanto', 0, 3, o(0)).money);
  // The champion already sits at the level-100 cap; the Elite Four get the +3.
  const e4 = (a: number) => Math.max(...makeEliteFour(new Rng(2), 'kanto', 0, o(a)).team.map(m => m.level));
  expect(e4(9) - e4(8)).toBe(3);
  expect(makeRegionNpc(new Rng(3), 'kanto', 5, 10, o(15)).team.length).toBeGreaterThan(makeRegionNpc(new Rng(3), 'kanto', 5, 10, o(0)).team.length);
  expect(makeGymLeader(new Rng(1), 'kanto', 0, 1, o(17)).team.every(m => Object.values(m.evs).reduce((a, b) => a + b, 0) >= 508)).toBe(true);
  expect(makeGymLeader(new Rng(1), 'kanto', 0, 1, o(19)).skill).toBe(4);
  expect(shopPrice('potion', 7)).toBe(Math.round(shopPrice('potion', 0) * 1.25));
  const fb = makeFinalBoss(new Rng(4), 'kanto', o(20));
  expect(fb.team.length).toBe(6);
  expect(fb.team.every(m => isLegendary(m.species))).toBe(true);
});

it('halves mid-map centers at ascension 5 but keeps the one before the boss', () => {
  let mid0 = 0, mid5 = 0;
  for (let i = 0; i < 40; i++) {
    const a = generateMap(new Rng(i), 1, 0), b = generateMap(new Rng(i), 1, 5);
    mid0 += a.rows[9].filter(id => a.nodes[id].type === 'center').length;
    mid5 += b.rows[9].filter(id => b.nodes[id].type === 'center').length;
    expect(b.rows[18].every(id => b.nodes[id].type === 'center')).toBe(true);
  }
  expect(mid5).toBeLessThan(mid0 * 0.7);
});

it('adds the final boss after the champion at ascension 20 and heals half between stages at 16', () => {
  const run = newRun({ ...DEFAULT_OPTIONS, ascension: 20, region: 'kanto' }, createMon('pikachu', { level: 50 }), 'solo', 9);
  for (let s = 1; s < 10; s++) nextStage(run);
  const boss = Object.values(run.map.nodes).find(n => n.type === 'boss')!;
  const c = enterNode(run, boss.id);
  expect(c.type === 'battle' && c.battle.queue?.length).toBe(1);

  const r2 = newRun({ ...DEFAULT_OPTIONS, ascension: 16, region: 'kanto' }, createMon('pikachu', { level: 50 }), 'solo', 9);
  r2.party[0].hp = 1;
  nextStage(r2);
  expect(r2.party[0].hp).toBe(Math.ceil(maxHp(r2.party[0]) * 0.5));
});

it('unlocks the next level and scales TP on a clear', () => {
  const meta = { tp: 0, bestStage: 0, clears: 0, ascensionCleared: 2 } as Meta;
  const run = newRun({ ...DEFAULT_OPTIONS, ascension: 3 }, createMon('pikachu', { level: 5 }), 'solo', 1);
  run.status = 'won';
  const bp = runEndRewards(run, meta);
  expect(meta.ascensionCleared).toBe(3);
  expect(bp).toBe(Math.round(18000 * 1.3));
});
