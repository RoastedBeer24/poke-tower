import { describe, it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { ALL_AUGMENTS, CONCEPTS, toSet, augment } from '../src/game/augments/defs';
import type { AugmentSides } from '../src/game/augments/battle';

const G = { mega: false, z: false, dmax: false, tera: false };
function duel(aug: AugmentSides | undefined, seed = 5) {
  const rng = new Rng(1);
  const s = new BattleSession({
    player: [createMon('machamp', { level: 20, rng, moves: ['closecombat'] })],
    enemy: [createMon('snorlax', { level: 50, rng, moves: ['splash'] }), createMon('snorlax', { level: 50, rng, moves: ['splash'] })],
    gimmicks: G, seed, kind: 'trainer', augments: aug,
  });
  s.submit('p1', [{ kind: 'move', slot: 0 }]);
  s.submit('p2', [{ kind: 'move', slot: 0 }]);
  const p = s.battle.p2.active[0];
  return { s, dealt: p.maxhp - p.hp };
}

describe('augments', () => {
  it('has 300 augments (+ 완전 운빨 대전 only) with unique keys and Korean text', () => {
    expect(CONCEPTS.length).toBe(106);
    expect(ALL_AUGMENTS.length).toBe(318);
    expect(CONCEPTS.filter(c => c.scope === 'luck').length).toBe(6);
    expect(CONCEPTS.filter(c => c.scope === 'shared').length).toBe(50);
    expect(CONCEPTS.filter(c => c.scope === 'player').length).toBe(25);
    expect(CONCEPTS.filter(c => c.scope === 'enemy').length).toBe(25);
    for (const a of ALL_AUGMENTS) expect(a.desc).not.toContain('우리 편');
  });
  it('회복약: potions count for the whole party, not per Pokemon', () => {
    const rng = new Rng(2);
    const foes = [0, 1, 2].map(() => createMon('chansey', { level: 30, rng, moves: ['splash'] }));
    const s = new BattleSession({
      player: [createMon('gengar', { level: 60, rng, moves: ['nightshade', 'seismictoss'] })],
      enemy: foes, gimmicks: G, seed: 3, kind: 'trainer',
      augments: { p2: foes.map(() => toSet(['e09:3'])) },   // one set per Pokemon, as enemySets builds them
    });
    // 60 fixed damage a hit: 199 → 139 → 79 → 19 (a potion, if any left) → down.
    for (let i = 0; i < 100 && !s.battle.ended; i++) {
      s.submit('p1', [{ kind: 'move', slot: i % 2 }]);
      if ((s.battle.p2.activeRequest as { forceSwitch?: boolean[] } | null)?.forceSwitch) s.submit('p2', [{ kind: 'switch', to: s.battle.p2.pokemon.findIndex(p => !p.fainted && !p.isActive) }]);
      else s.submit('p2', [{ kind: 'move', slot: 0 }]);
    }
    expect(s.battle.ended).toBe(true);
    expect(s.battle.log.filter(l => l.includes('augment: 회복약')).length).toBe(3);
  });
  it('attack augment raises damage, tiers in order', () => {
    const base = duel(undefined).dealt;
    const d = [1, 2, 3].map(t => duel({ p1: [toSet([`s19:${t}`])] }).dealt);
    expect(d[0]).toBeGreaterThan(base);
    expect(d[1]).toBeGreaterThan(d[0]);
    expect(d[2]).toBeGreaterThan(d[1]);
  });
  it('fighting mastery and enemy damage reduction', () => {
    const base = duel(undefined).dealt;
    expect(duel({ p1: [toSet(['s07:2'])] }).dealt).toBeGreaterThan(base);
    expect(duel({ p2: [toSet(['e22:3']), toSet(['e22:3'])] }).dealt).toBeLessThan(base);
  });
  it('enemy opening hazards and screens', () => {
    const { s } = duel({ p2: [toSet(['e10:3', 'e11:2', 'e12:1'])] });
    expect(Object.keys(s.battle.p1.sideConditions)).toEqual(expect.arrayContaining(['stealthrock', 'spikes']));
    expect(Object.keys(s.battle.p2.sideConditions)).toEqual(expect.arrayContaining(['reflect', 'lightscreen', 'tailwind']));
  });
  it('luck: 기적의 버팀 can keep a Pokemon at 1 HP', () => {
    let saved = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const rng = new Rng(2);
      const s = new BattleSession({
        player: [createMon('mewtwo', { level: 100, rng, moves: ['psystrike'] })],
        enemy: [createMon('caterpie', { level: 5, rng, moves: ['tackle'] }), createMon('caterpie', { level: 5, rng, moves: ['tackle'] })],
        gimmicks: G, seed, kind: 'trainer', augments: { p2: [toSet(['l02:3']), toSet([])] },
      });
      s.submit('p1', [{ kind: 'move', slot: 0 }]);
      s.submit('p2', [{ kind: 'move', slot: 0 }]);
      if (s.battle.p2.pokemon[0].hp === 1) saved++;
    }
    expect(saved).toBeGreaterThan(3);
    expect(saved).toBeLessThan(25);
  });
  it('prism endure keeps a Pokemon at 1 HP once', () => {
    const rng = new Rng(2);
    const s = new BattleSession({
      player: [createMon('mewtwo', { level: 100, rng, moves: ['psystrike'] })],
      enemy: [createMon('caterpie', { level: 5, rng, moves: ['tackle'] }), createMon('caterpie', { level: 5, rng, moves: ['tackle'] })],
      gimmicks: G, seed: 3, kind: 'trainer', augments: { p2: [toSet(['s38:3']), toSet([])] },
    });
    s.submit('p1', [{ kind: 'move', slot: 0 }]);
    s.submit('p2', [{ kind: 'move', slot: 0 }]);
    expect(s.battle.p2.pokemon[0].hp).toBe(1);
  });
  it('parses keys', () => {
    expect(augment('s05:2')?.tier).toBe(2);
    expect(augment('zz:1')).toBeUndefined();
  });
});

import { newRun, DEFAULT_OPTIONS, enterNode, withRng, nextStage, afterBattle } from '../src/game/run';
import * as A from '../src/game/augments/run';

describe('augment climb run', () => {
  it('offers 3 unlocked augments of one tier, and enemy trainers get augments', () => {
    const rng = new Rng(9);
    const run = newRun({ ...DEFAULT_OPTIONS, augments: true }, [createMon('pikachu', { level: 5, rng })], 'solo', 4);
    A.initAugments(run, [A.SOLO]);
    withRng(run, r => A.startPicks(r, run));
    const offer = A.pendingPick(run, A.SOLO)!;
    expect(offer.length).toBe(3);
    expect(new Set(offer.map(k => k.split(':')[1])).size).toBe(1);
    expect(offer.every(k => !k.startsWith('e'))).toBe(true);
    withRng(run, r => A.chooseAugment(r, run, A.SOLO, offer[0]));
    expect(run.aug!.owned[A.SOLO]).toEqual([offer[0]]);
    expect(A.pendingPick(run, A.SOLO)).toBeNull();
    // Each option rerolls once; a second reroll of the same option needs p20.
    withRng(run, r => A.startPicks(r, run));
    const before = [...A.pendingPick(run, A.SOLO)!];
    expect(withRng(run, r => A.rerollSlot(r, run, A.SOLO, 1))).toBe(true);
    const after = A.pendingPick(run, A.SOLO)!;
    expect(after[0]).toBe(before[0]);
    expect(after[1]).not.toBe(before[1]);
    expect(A.canReroll(run, A.SOLO, 1)).toBe(false);
    expect(A.canReroll(run, A.SOLO, 2)).toBe(true);
    run.aug!.rerolls[A.SOLO] = 1;
    expect(A.canReroll(run, A.SOLO, 1)).toBe(true);
    A.skipPick(run, A.SOLO);
    // Gym leader: at least one augment of the current tier.
    run.aug!.tier = 2;
    const boss = Object.values(run.map.nodes).find(n => n.type === 'boss')!;
    const c = enterNode(run, boss.id);
    expect(c.type === 'battle' && c.battle.trainer!.augments!.length).toBeGreaterThanOrEqual(1);
    expect(c.type === 'battle' && c.battle.trainer!.augments!.every(k => k.endsWith(':2'))).toBe(true);
  });
  it('base unlocks exist and economy augments apply', () => {
    const rng = new Rng(3);
    const run = newRun({ ...DEFAULT_OPTIONS, augments: true }, [createMon('pikachu', { level: 5, rng })], 'solo', 4);
    A.initAugments(run, [A.SOLO]);
    run.aug!.owned[A.SOLO] = ['p01:2', 'p13:2'];
    const t = { name: 'a', title: 'b', sprite: 'c', team: [createMon('rattata', { level: 3, rng })], money: 1000, skill: 1 };
    const res = afterBattle(run, { kind: 'trainer', trainer: t }, { won: true, defeated: [], participants: [] });
    expect(res.money).toBe(1300);
    const candies = run.bag.rarecandy ?? 0;
    nextStage(run);
    expect(run.bag.rarecandy).toBe(candies + 2);
  });
});
