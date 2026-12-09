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

function duelMove(move: string, aug: AugmentSides | undefined, seed = 5) {
  const rng = new Rng(1);
  const s = new BattleSession({
    player: [createMon('machamp', { level: 20, rng, moves: [move] })],
    enemy: [createMon('snorlax', { level: 50, rng, moves: ['splash'] }), createMon('snorlax', { level: 50, rng, moves: ['splash'] })],
    gimmicks: G, seed, kind: 'trainer', augments: aug,
  });
  s.submit('p1', [{ kind: 'move', slot: 0 }]);
  s.submit('p2', [{ kind: 'move', slot: 0 }]);
  const p = s.battle.p2.active[0];
  return p.maxhp - p.hp;
}

describe('augment fixes', () => {
  it('s27 자속 연마 boosts own-type moves only (the Prism tier costs the others 10%)', () => {
    // (compared with an augment that does nothing here: any augment set changes the random rolls)
    const none = { p1: [toSet(['s48:1'])] }; // gimmicks are off
    expect(duelMove('thunderpunch', { p1: [toSet(['s27:1'])] })).toBe(duelMove('thunderpunch', none));
    expect(duelMove('thunderpunch', { p1: [toSet(['s27:3'])] })).toBeLessThan(duelMove('thunderpunch', none));
    expect(duelMove('closecombat', { p1: [toSet(['s27:1'])] })).toBeGreaterThan(duelMove('closecombat', none));
  });
  it('s66 대기만성: nothing on the first turn out, the Prism tier -15% then', () => {
    const none = { p1: [toSet(['s48:1'])] }; // gimmicks are off
    expect(duelMove('closecombat', { p1: [toSet(['s66:1'])] })).toBe(duelMove('closecombat', none));
    expect(duelMove('closecombat', { p1: [toSet(['s66:3'])] })).toBeLessThan(duelMove('closecombat', none));
  });
});

describe('augments', () => {
  it('has 299 augments (+ 완전 운빨 대전 only) with unique keys and Korean text', () => {
    expect(CONCEPTS.length).toBe(104);
    expect(ALL_AUGMENTS.length).toBe(299);
    expect(new Set(ALL_AUGMENTS.map(a => a.key)).size).toBe(299);
    expect(CONCEPTS.filter(c => c.scope === 'luck').length).toBe(4);
    expect(CONCEPTS.filter(c => c.scope === 'shared').length).toBe(58);
    expect(CONCEPTS.filter(c => c.scope === 'player').length).toBe(2);
    expect(CONCEPTS.filter(c => c.scope === 'enemy').length).toBe(40);
    for (const a of ALL_AUGMENTS) {
      expect(a.desc).not.toContain('우리 편');
      expect(a.desc).not.toMatch(/undefined|NaN|\(이\)|\(가\)|을\(를\)/);
    }
    // Tier-only ideas: no other tier exists.
    expect(augment('s77:1')).toBeUndefined();
    expect(augment('s76:3')).toBeUndefined();
    expect(augment('s77:3')?.tier).toBe(3);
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
  it('enemy damage reduction: 견고한 진형, 중압감 (every tier)', () => {
    const base = duel(undefined).dealt;
    expect(duel({ p2: [toSet(['e22:3']), toSet(['e22:3'])] }).dealt).toBeLessThan(base);
    const e25 = [1, 2, 3].map(t => duel({ p2: [toSet([`e25:${t}`]), toSet([`e25:${t}`])] }).dealt);
    expect(e25[0]).toBeLessThan(base);
    expect(e25[2]).toBeLessThan(e25[0]);
  });
  it('enemy opening hazards and screens', () => {
    const { s } = duel({ p2: [toSet(['e10:3', 'e11:2', 'e12:1'])] });
    expect(Object.keys(s.battle.p1.sideConditions)).toEqual(expect.arrayContaining(['stealthrock', 'spikes']));
    expect((s.battle.p1.sideConditions.spikes as unknown as { layers: number }).layers).toBe(3);
    expect(Object.keys(s.battle.p2.sideConditions)).toEqual(expect.arrayContaining(['reflect', 'lightscreen', 'tailwind']));
    for (const t of [1, 2]) {
      const { s: x } = duel({ p2: [toSet([`e10:${t}`])] });
      expect((x.battle.p1.sideConditions.spikes as unknown as { layers: number }).layers).toBe(t);
      expect(x.battle.p1.sideConditions.stealthrock).toBeUndefined();
    }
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
    expect(augment('s19:2')?.tier).toBe(2);
    // Removed by the owner's review: gone for good.
    for (const k of ['s05:2', 's58:1', 'p01:2', 'p45:1', 'e01:3', 'e39:2', 'l03:1', 's52:1', 's53:2', 's62:2', 's76:3']) expect(augment(k)).toBeUndefined();
    expect(augment('zz:1')).toBeUndefined();
  });
});

import { newRun, DEFAULT_OPTIONS, enterNode, withRng, afterBattle } from '../src/game/run';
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
    A.chooseAugment(run, A.SOLO, offer[0]);
    expect(run.aug!.owned[A.SOLO]).toEqual([offer[0]]);
    expect(A.pendingPick(run, A.SOLO)).toBeNull();
    // Each option rerolls once (extra rerolls are only left over in old saves).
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
  it('an old save loses its removed augments; removed options on offer are replaced', () => {
    const rng = new Rng(3);
    const run = newRun({ ...DEFAULT_OPTIONS, augments: true }, [createMon('pikachu', { level: 5, rng })], 'solo', 4);
    A.initAugments(run, [A.SOLO]);
    run.aug!.tier = 2;
    run.aug!.owned[A.SOLO] = ['p01:2', 's19:2', 's05:3'];
    run.aug!.offers[A.SOLO] = ['p13:2', 's20:2', 'e01:2'];
    A.cleanAugments(run);
    expect(run.aug!.owned[A.SOLO]).toEqual(['s19:2']);
    const offer = run.aug!.offers[A.SOLO];
    expect(offer.length).toBe(3);
    expect(offer[1]).toBe('s20:2');
    expect(offer.every(k => augment(k)?.tier === 2)).toBe(true);
    // Money is the trainer's own prize: no augment changes it any more.
    const t = { name: 'a', title: 'b', sprite: 'c', team: [createMon('rattata', { level: 3, rng })], money: 1000, skill: 1 };
    expect(afterBattle(run, { kind: 'trainer', trainer: t }, { won: true, defeated: [], participants: [] }).money).toBe(1000);
  });
});

describe('augment twists in battle', () => {
  const one = (player: ReturnType<typeof createMon>[], enemy: ReturnType<typeof createMon>[], aug: AugmentSides, turns = 1, seed = 3) => {
    const s = new BattleSession({ player, enemy, gimmicks: G, seed, kind: 'trainer', augments: aug });
    for (let i = 0; i < turns && !s.battle.ended; i++) {
      for (const sd of ['p1', 'p2'] as const) {
        const side = s.battle[sd];
        if ((side.activeRequest as { forceSwitch?: boolean[] } | null)?.forceSwitch) s.submit(sd, [{ kind: 'switch', to: side.pokemon.findIndex(p => !p.fainted && !p.isActive) }]);
        else if (!(side.activeRequest as { wait?: boolean } | null)?.wait) s.submit(sd, [{ kind: 'move', slot: 0 }]);
      }
    }
    return s;
  };
  const rng = new Rng(4);
  it('변환자재 changes the type to the move used; 연타 hits twice', () => {
    const s = one([createMon('snorlax', { level: 25, rng, moves: ['earthquake'] })], [createMon('blissey', { level: 50, rng, moves: ['splash'] })], { p1: [toSet(['s52:3', 's63:2'])] });
    expect(s.battle.log.some(l => /-start\|p1a: m0\|typechange\|Ground/.test(l))).toBe(true);
    expect(s.battle.log.some(l => /-hitcount\|p2a?: m0\|2/.test(l))).toBe(true);
  });
  it('불사조 brings a Pokemon back once; 두 번째 목숨 refills the last one', () => {
    const s = one([createMon('mewtwo', { level: 100, rng, moves: ['psystrike'] })], [createMon('caterpie', { level: 5, rng, moves: ['tackle'] }), createMon('caterpie', { level: 5, rng, moves: ['tackle'] })], { p2: [toSet(['s77:3']), toSet(['s77:3'])] });
    const c = s.battle.p2.pokemon.find(p => p.isActive)!;
    expect(c.hp).toBe(Math.floor(c.maxhp * 0.8));
    expect(s.battle.p2.pokemon.every(p => !p.fainted)).toBe(true);
    const t = one([createMon('mewtwo', { level: 100, rng, moves: ['psystrike'] })], [createMon('caterpie', { level: 5, rng, moves: ['tackle'] })], { p2: [toSet(['e52:3'])] });
    expect(t.battle.p2.active[0].hp).toBe(t.battle.p2.active[0].maxhp);
    expect(t.battle.p2.active[0].boosts.atk).toBe(-1);
  });
  it('구원 요청 revives the first fallen when the last comes out', () => {
    const foes = [0, 1].map(() => createMon('caterpie', { level: 5, rng, moves: ['tackle'] }));
    const s = one([createMon('mewtwo', { level: 100, rng, moves: ['psystrike'] })], foes, { p2: foes.map(() => toSet(['e27:2'])) }, 3);
    expect(s.battle.log.some(l => l.includes('Revival Blessing'))).toBe(true);
    expect(s.battle.ended).toBe(false);
  });
  it('거대화, 철갑 and 운명 공동체 change how much a hit takes', () => {
    const big = one([createMon('snorlax', { level: 50, rng, moves: ['splash'] })], [createMon('machamp', { level: 50, rng, moves: ['splash'] })], { p2: [toSet(['e36:2'])] });
    const m = big.battle.p2.active[0];
    expect(m.maxhp).toBe(Math.floor(m.baseMaxhp * 1.5));
    const capped = one([createMon('mewtwo', { level: 100, rng, moves: ['psystrike'] })], [createMon('snorlax', { level: 50, rng, moves: ['splash'] })], { p2: [toSet(['e37:1'])] });
    const sn = capped.battle.p2.active[0];
    expect(sn.hp).toBeGreaterThanOrEqual(sn.maxhp - Math.floor(sn.maxhp * 0.6));
    const team = [createMon('snorlax', { level: 50, rng, moves: ['splash'] }), createMon('blissey', { level: 50, rng, moves: ['splash'] })];
    const shared = one(team, [createMon('machamp', { level: 60, rng, moves: ['closecombat'] })], { p1: team.map(() => toSet(['s68:3'])) });
    const benchMon = shared.battle.p1.pokemon.find(p => !p.isActive)!;
    expect(benchMon.hp).toBeLessThan(benchMon.maxhp);
  });
  it('결계 traps the other side; 메아리 echoes at the end of the turn', () => {
    const s = one([createMon('snorlax', { level: 50, rng, moves: ['tackle'] }), createMon('pikachu', { level: 50, rng, moves: ['splash'] })], [createMon('blissey', { level: 50, rng, moves: ['splash'] })], { p1: [toSet(['s54:3']), toSet(['s54:3'])], p2: [toSet(['e34:3'])] });
    expect((s.battle.p1.activeRequest as { active?: { trapped?: boolean }[] }).active?.[0]?.trapped).toBe(true);
    expect(s.battle.log.some(l => l.includes('augment: 메아리'))).toBe(true);
  });
});

describe('augments after the owner review', () => {
  const rng = new Rng(6);
  const fight = (player: ReturnType<typeof createMon>[], enemy: ReturnType<typeof createMon>[], aug: AugmentSides, seed = 3, turns = 1) => {
    const s = new BattleSession({ player, enemy, gimmicks: G, seed, kind: 'trainer', augments: aug });
    for (let i = 0; i < turns && !s.battle.ended; i++) {
      s.submit('p1', [{ kind: 'move', slot: 0 }]);
      if ((s.battle.p2.activeRequest as { forceSwitch?: boolean[] } | null)?.forceSwitch) s.submit('p2', [{ kind: 'switch', to: s.battle.p2.pokemon.findIndex(p => !p.fainted && !p.isActive) }]);
      else s.submit('p2', [{ kind: 'move', slot: 0 }]);
    }
    return s;
  };
  it('마무리 finishes off a foe left at a sliver, past Sturdy', () => {
    // Magnezone (Sturdy) at full HP: a hit that would leave it under 1/4 knocks it out on Prism.
    const mk = () => [createMon('magnezone', { level: 50, rng, ability: 'sturdy', moves: ['splash'] }), createMon('snorlax', { level: 50, rng, moves: ['splash'] })];
    const plain = fight([createMon('garchomp', { level: 62, rng, moves: ['earthquake'] })], mk(), {});
    expect(plain.battle.p2.pokemon[0].hp).toBe(1);
    const fin = fight([createMon('garchomp', { level: 62, rng, moves: ['earthquake'] })], mk(), { p1: [toSet(['s42:3'])] });
    expect(fin.battle.p2.pokemon[0].fainted || fin.battle.p2.pokemon[0].hp === 0).toBe(true);
    expect(fin.battle.log.some(l => l.includes('augment: 마무리'))).toBe(true);
  });
  it('적응 turns into a type that resists the hit before it lands', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const s = fight([createMon('raichu', { level: 50, rng, moves: ['thunderbolt'] })], [createMon('gyarados', { level: 50, rng, moves: ['splash'] })], { p2: [toSet(['s53:3'])] }, seed);
      const g = s.battle.p2.active[0];
      const types = g.getTypes();
      expect(types.length).toBe(1);
      expect(['Electric', 'Grass', 'Dragon', 'Ground']).toContain(types[0]);
      if (types[0] === 'Ground') expect(g.hp).toBe(g.maxhp);
    }
  });
  it('승기 raises the stats by tier after a knock-out', () => {
    const boosts = [1, 2, 3].map(t => {
      const s = fight([createMon('mewtwo', { level: 100, rng, moves: ['psystrike'] })], [createMon('caterpie', { level: 5, rng, moves: ['tackle'] }), createMon('caterpie', { level: 5, rng, moves: ['tackle'] })], { p1: [toSet([`s49:${t}`])] });
      return { ...s.battle.p1.active[0].boosts };
    });
    expect(boosts[0]).toMatchObject({ spe: 1, spa: 0, atk: 0 });
    expect(boosts[1]).toMatchObject({ spa: 1, spe: 0, def: 0 });
    expect(boosts[2]).toMatchObject({ atk: 1, spa: 1, spe: 1, def: 0, spd: 0 });
  });
  it('날렵한 발놀림 and 기습: fractional priority above +1 moves', () => {
    // Slow Snorlax with the augment against a Quick Attack: on a +1.5 roll Snorlax goes first.
    let first = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = fight([createMon('snorlax', { level: 50, rng, moves: ['tackle'] })], [createMon('rattata', { level: 50, rng, moves: ['quickattack'] })], { p1: [toSet(['s76:1'])] }, seed);
      const moves = s.battle.log.filter(l => l.startsWith('|move|'));
      if (moves[0]?.startsWith('|move|p1a')) first++;
    }
    expect(first).toBeGreaterThan(3);
    expect(first).toBeLessThan(18);
    // 기습 Silver (+1.5): the lead's first move beats Quick Attack.
    const s = fight([createMon('rattata', { level: 50, rng, moves: ['quickattack'] })], [createMon('snorlax', { level: 50, rng, moves: ['tackle'] })], { p2: [toSet(['e16:1'])] });
    expect(s.battle.log.filter(l => l.startsWith('|move|'))[0]).toMatch(/^\|move\|p2a/);
  });
  it('기믹 공명 counts each gimmick on at once', async () => {
    const { gimmicks } = await import('../src/game/augments/battle');
    expect(gimmicks({ volatiles: {}, species: {} })).toBe(0);
    expect(gimmicks({ volatiles: { dynamax: {} }, terastallized: 'Fire', species: { isMega: false } })).toBe(2);
    expect(gimmicks({ volatiles: { dynamax: {} }, terastallized: 'Fire', species: { isMega: true } })).toBe(3);
  });
  it('지휘관: the ace itself is a quarter weaker while out', () => {
    const team = () => [createMon('snorlax', { level: 50, rng, moves: ['splash'] })];
    const base = fight([createMon('machamp', { level: 30, rng, moves: ['closecombat'] })], team(), {}).battle.p2.active[0];
    const ace = fight([createMon('machamp', { level: 30, rng, moves: ['closecombat'] })], team(), { p2: [toSet(['e46:3'])] }).battle.p2.active[0];
    expect(ace.maxhp - ace.hp).toBeGreaterThan(base.maxhp - base.hp);
  });
  it('리듬 is weaker off the beat on every tier', () => {
    const base = duel(undefined).dealt;
    for (const t of [1, 2, 3]) expect(duel({ p1: [toSet([`s56:${t}`])] }).dealt).toBeLessThan(base); // turn 1 is off the beat
  });
  it('날씨 활용 Prism calls the weather a move does better in', () => {
    const s = fight([createMon('charizard', { level: 50, rng, moves: ['flamethrower'] })], [createMon('snorlax', { level: 50, rng, moves: ['splash'] })], { p1: [toSet(['s43:3'])] });
    expect(s.battle.field.weather).toBe('sunnyday');
    const t = fight([createMon('charizard', { level: 50, rng, moves: ['flamethrower'] })], [createMon('snorlax', { level: 50, rng, moves: ['splash'] })], { p1: [toSet(['s43:2'])] });
    expect(t.battle.log.some(l => l.includes('-weather|SunnyDay'))).toBe(true);
  });
});

describe('augment twists in the climb', () => {
  const start = (keys: string[], seed = 4) => {
    const rng = new Rng(seed);
    const run = newRun({ ...DEFAULT_OPTIONS, augments: true }, [createMon('pikachu', { level: 20, rng }), createMon('eevee', { level: 10, rng })], 'solo', seed);
    A.initAugments(run, [A.SOLO]);
    run.aug!.owned[A.SOLO] = keys;
    return { run, rng };
  };
  const trainer = (rng: Rng) => ({ name: 'a', title: 'b', sprite: 'c', team: [createMon('rattata', { level: 3, rng })], money: 1000, skill: 1 });
  it('원한의 저주 lingers into the next battle', () => {
    const { run, rng } = start([]);
    const res = afterBattle(run, { kind: 'trainer', trainer: { ...trainer(rng), augments: ['e30:3'] } }, { won: true, defeated: [], participants: [] });
    expect(res.augNotes?.some(n => n.includes('원한의 저주'))).toBe(true);
    expect(A.partySets(run, run.party)![0]!.e30c).toBe(1);
    afterBattle(run, { kind: 'wild', wild: createMon('rattata', { level: 3, rng }) }, { won: true, defeated: [], participants: [] });
    afterBattle(run, { kind: 'wild', wild: createMon('rattata', { level: 3, rng }) }, { won: true, defeated: [], participants: [] });
    expect(A.partySets(run, run.party)![0]!.e30c).toBeUndefined();
  });
});

