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
  it('has 531 augments (+ 완전 운빨 대전 only) with unique keys and Korean text', () => {
    expect(CONCEPTS.length).toBe(187);
    expect(ALL_AUGMENTS.length).toBe(549);
    expect(new Set(ALL_AUGMENTS.map(a => a.key)).size).toBe(549);
    expect(CONCEPTS.filter(c => c.scope === 'luck').length).toBe(6);
    expect(CONCEPTS.filter(c => c.scope === 'shared').length).toBe(77);
    expect(CONCEPTS.filter(c => c.scope === 'player').length).toBe(52);
    expect(CONCEPTS.filter(c => c.scope === 'enemy').length).toBe(52);
    for (const a of ALL_AUGMENTS) {
      expect(a.desc).not.toContain('우리 편');
      expect(a.desc).not.toMatch(/undefined|NaN|\(이\)|\(가\)|을\(를\)/);
    }
    // Tier-only ideas: no other tier exists.
    expect(augment('s77:1')).toBeUndefined();
    expect(augment('s76:2')).toBeUndefined();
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

import { newRun, DEFAULT_OPTIONS, enterNode, withRng, nextStage, afterBattle, addCaught } from '../src/game/run';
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
    const s = one([createMon('snorlax', { level: 25, rng, moves: ['earthquake'] })], [createMon('blissey', { level: 50, rng, moves: ['splash'] })], { p1: [toSet(['s52:2', 's63:2'])] });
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

describe('augment twists in the climb', () => {
  const start = (keys: string[], seed = 4) => {
    const rng = new Rng(seed);
    const run = newRun({ ...DEFAULT_OPTIONS, augments: true }, [createMon('pikachu', { level: 20, rng }), createMon('eevee', { level: 10, rng })], 'solo', seed);
    A.initAugments(run, [A.SOLO]);
    run.aug!.owned[A.SOLO] = keys;
    return { run, rng };
  };
  const trainer = (rng: Rng) => ({ name: 'a', title: 'b', sprite: 'c', team: [createMon('rattata', { level: 3, rng })], money: 1000, skill: 1 });
  it('도약 reaches two floors up; spending it uses one leap', () => {
    const { run } = start(['p29:1']);
    run.aug!.leaps = 1;
    const first = run.map.rows[0][0];
    enterNode(run, first);
    const up2 = A.shortcutTargets(run).filter(id => run.map.nodes[id].row === 2);
    expect(up2.length).toBeGreaterThan(0);
    run.pending = undefined;
    enterNode(run, up2[0]);
    expect(run.aug!.leaps).toBe(0);
    expect(A.shortcutTargets(run)).toEqual([]);
  });
  it('도박사 and 연승 행진 change the prize; a faint ends the streak', () => {
    const { run, rng } = start(['p43:3']);
    const party = run.party;
    afterBattle(run, { kind: 'trainer', trainer: trainer(rng) }, { won: true, defeated: [], participants: [party[0].uid] });
    const res = afterBattle(run, { kind: 'trainer', trainer: trainer(rng) }, { won: true, defeated: [], participants: [party[0].uid] });
    expect(res.money).toBe(Math.round(1000 * 1.24));
    party[0].hp = 0;
    afterBattle(run, { kind: 'trainer', trainer: trainer(rng) }, { won: true, defeated: [], participants: [party[0].uid, party[1].uid] });
    expect(run.aug!.streak).toBe(0);
    const g = start(['p26:3']);
    const moneys = new Set([0, 1, 2, 3, 4, 5, 6, 7].map(() => afterBattle(g.run, { kind: 'trainer', trainer: trainer(g.rng) }, { won: true, defeated: [], participants: [] }).money));
    expect([...moneys].every(x => x === 3000 || x === 300)).toBe(true);
  });
  it('즉전력 levels a catch up; 야전 의무병 gets a fainted one back up', () => {
    const { run, rng } = start(['p27:2', 'p52:1']);
    const caught = createMon('rattata', { level: 3, rng });
    addCaught(run, caught);
    expect(caught.level).toBe(15);
    run.party[0].hp = 0;
    afterBattle(run, { kind: 'wild', wild: createMon('rattata', { level: 3, rng }) }, { won: true, defeated: [], participants: [run.party[1].uid] });
    expect(run.party[0].hp).toBeGreaterThan(0);
  });
  it('원한의 저주 lingers into the next battle', () => {
    const { run, rng } = start([]);
    const res = afterBattle(run, { kind: 'trainer', trainer: { ...trainer(rng), augments: ['e30:3'] } }, { won: true, defeated: [], participants: [] });
    expect(res.augNotes?.some(n => n.includes('원한의 저주'))).toBe(true);
    expect(A.partySets(run, run.party)![0]!.e30c).toBe(1);
    afterBattle(run, { kind: 'wild', wild: createMon('rattata', { level: 3, rng }) }, { won: true, defeated: [], participants: [] });
    afterBattle(run, { kind: 'wild', wild: createMon('rattata', { level: 3, rng }) }, { won: true, defeated: [], participants: [] });
    expect(A.partySets(run, run.party)![0]!.e30c).toBeUndefined();
  });
  it('암시장 and 떨이 시장 change the shop; 마스터의 손길 Prism sells no balls', () => {
    const { run, rng } = start(['p32:3', 'p31:2', 'p28:3']);
    const shop = { stock: ['pokeball', 'potion', 'revive', 'ether'], sale: undefined as string[] | undefined };
    A.shopTwist(rng, run, shop);
    expect(shop.stock).not.toContain('pokeball');
    expect(shop.stock.length).toBe(3 + 4);
    expect(shop.sale!.length).toBe(3);
    expect(A.shopMult(run)).toBeCloseTo(1.15);
  });
  it('변이 증강 turns into a Gold or Prism augment at the next stage; 악마의 계약 pays at once', () => {
    const { run, rng } = start([]);
    run.aug!.offers[A.SOLO] = ['p45:1'];
    A.chooseAugment(rng, run, A.SOLO, 'p45:1');
    nextStage(run);
    const k = run.aug!.owned[A.SOLO][0];
    expect(k.startsWith('p45')).toBe(false);
    expect(['2', '3']).toContain(k.split(':')[1]);
    run.aug!.offers[A.SOLO] = ['p46:3'];
    const money = run.money;
    A.chooseAugment(rng, run, A.SOLO, 'p46:3');
    expect(run.money).toBe(money + 10000);
    expect(run.bag.masterball).toBeGreaterThanOrEqual(1);
  });
  it('포획 경험치 gives exp for a catch', () => {
    const { run, rng } = start(['p35:3']);
    const caught = createMon('snorlax', { level: 30, rng });
    const before = run.party[0].exp;
    const res = afterBattle(run, { kind: 'wild', wild: caught }, { won: true, caught, defeated: [], participants: [run.party[0].uid] });
    expect(run.party[0].exp + res.growth.length).toBeGreaterThan(before);
  });
  it('노력의 결실, 약자 우대, 홀로서기, 무결점: growth and prize for how the battle went', () => {
    const { run, rng } = start(['p33:3', 'p34:2', 'p41:1', 'p42:1']);
    const [a, b] = run.party;
    const evs = Object.values(a.evs).reduce((x, y) => x + y, 0);
    expect(A.expMult(run, b, run.party)).toBe(2); // eevee is the lowest level
    const res = afterBattle(run, { kind: 'trainer', trainer: trainer(rng) }, { won: true, defeated: [], participants: [a.uid] });
    expect(Object.values(a.evs).reduce((x, y) => x + y, 0)).toBe(Math.min(510, evs + 48));
    expect(res.money).toBe(Math.round(1000 * 1.3 * 1.2));
  });
  it('스카우트, 보물 사냥꾼, 모험담, 복권, 투사의 길', () => {
    const { run, rng } = start(['p47:3', 'p50:2', 'p51:1', 'p44:3', 'p30:3']);
    let joined = 0;
    for (let i = 0; i < 20; i++) {
      const res = afterBattle(run, { kind: 'trainer', trainer: trainer(rng) }, { won: true, defeated: [], participants: [] });
      if (res.recruit) { joined++; expect(run.party.concat(run.box)).toContain(res.recruit); }
    }
    expect(joined).toBeGreaterThan(0);
    expect(A.wildReward(run)).toEqual({ chance: 1, count: 3 });
    const before = run.money;
    expect(A.eventFind(run, rng)).toContain('모험담');
    expect(run.money).toBe(before + run.stage * 300);
    const money = run.money;
    A.lottery(rng, run);
    expect(run.money).toBe(money - 2000);
    expect(A.mapWeights(run)).toMatchObject({ elite: 3, center: 0.5 });
  });
});

