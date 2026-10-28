import { species } from '../src/game/dex';
import { describe, it, expect } from 'vitest';
import { BattleController, type FeedEvent } from '../src/game/battle/controller';
import { Rng } from '../src/game/rng';
import { luckTeam, luckItemOffer } from '../src/game/facility/sets';
import { startFacility, winBattle, pickRentals } from '../src/game/facility/facility';
import { EFFECTS } from '../src/game/facility/roulette';
import { augSides, npcAugs, rewardOffer, nextReward } from '../src/game/facility/luck';
import { LuckHost } from '../src/ui/multi/luck';
import type { Battle } from '@pkmn/sim';
import type { Meta, Mon } from '../src/game/types';

const G = { mega: true, z: true, dmax: true, tera: true };
function fight(p1: Mon[], p2: Mon[], doubles = false, install?: (b: Battle) => void, augs?: [string[], string[]]) {
  const ctl = new BattleController({ p1, p2, kind: 'trainer', doubles, gimmicks: G, enemyGimmicks: true, ai: { p1: 2, p2: 2 }, install, augments: augs ? augSides(p1, augs[0], p2, augs[1]) : undefined } as never);
  let ended = false;
  ctl.on((_s, evs: FeedEvent[]) => { if (evs.some(e => e.t === 'end')) ended = true; });
  ctl.start();
  return ended || ctl.done;
}

describe('완전 운빨 대전', () => {
  it('sets: fully evolved, all 508 EVs in steps of 4, at most 252 each', () => {
    const rng = new Rng(21);
    for (const m of luckTeam(rng, 30, 50)) {
      const ev = Object.values(m.evs);
      expect(ev.reduce((a, b) => a + b, 0)).toBe(508);
      expect(ev.every(v => v % 4 === 0 && v <= 252)).toBe(true);
      expect(species(m.species).evos?.filter(e => species(e).exists && !species(e).isNonstandard) ?? []).toEqual([]);
    }
  });
  it('random sets battle to the end (singles and multi)', () => {
    const rng = new Rng(11);
    for (let i = 0; i < 60; i++) {
      const d = i % 3 === 0;
      const a = luckTeam(rng, d ? 4 : 3, 50), b = luckTeam(rng, d ? 4 : 3, 50);
      expect(fight(a, b, d, undefined, [npcAugs(rng, 1 + (i % 5)), npcAugs(rng, 1 + (i % 5))])).toBe(true);
    }
  });
  it('solo tournament: 5 rounds from 32, an augment pick each round, swap offer, BP', () => {
    const st = startFacility('luck', 50, [], 0, 3);
    expect(st.rentalOffer!.length).toBe(6);
    expect(st.augOffer!.length).toBe(3);
    expect(new Set(st.augOffer!.map(k => k.split(':')[1])).size).toBe(1);
    pickRentals(st, [0, 1, 2]);
    expect(st.opponent.title).toMatch(/^32강/);
    expect(st.opponent.augs!.length).toBe(1);
    // You and the NPC get augments of the same tier each round.
    expect(st.opponent.augs![0].split(':')[1]).toBe(st.augOffer![0].split(':')[1]);
    const meta = { bp: 0 } as Meta;
    for (let i = 0; i < 4; i++) {
      st.augs!.push(st.augOffer![0]);
      winBattle(st, meta);
      expect(st.opponent.augs!.map(k => k.split(':')[1]).sort()).toEqual([...st.augs!, st.augOffer![0]].map(k => k.split(':')[1]).sort());
    }
    expect(st.opponent.title).toMatch(/^결승/);
    expect(st.opponent.augs!.length).toBe(5);
    winBattle(st, meta);
    expect(st.augs!.length).toBe(0); // a new tournament
    expect(meta.bp).toBeGreaterThanOrEqual(30);
    expect(st.swapOffer).toBeUndefined(); // after the final: a fresh draw of rentals instead
    expect(st.rentalOffer!.length).toBe(6);
  });
  it('random held items are battle items only', () => {
    const team = luckTeam(new Rng(4), 3, 50);
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) luckItemOffer(new Rng(i), team[0]).forEach(id => seen.add(id));
    for (let i = 0; i < 60; i++) luckTeam(new Rng(i), 3, 50).forEach(m => m.item && seen.add(m.item));
    for (const bad of ['powerlens', 'powerweight', 'machobrace', 'firestone', 'luckyegg', 'expshare', 'nugget', 'everstone', 'lightball', 'strawberrysweet', 'dubiousdisc'])
      expect(seen.has(bad), bad).toBe(false);
    for (const good of ['leftovers', 'choicescarf', 'sitrusberry', 'lifeorb', 'heavydutyboots', 'lightclay', 'ironball', 'laggingtail', 'stickybarb']) expect(seen.has(good), good).toBe(true);
  });
  it('round reward: a move or a Pokemon, once per Pokemon', () => {
    const team = luckTeam(new Rng(4), 3, 50);
    let r = rewardOffer({ kind: 'move', i: 0 }, team, 7, 50);
    expect(r.moves!.length).toBe(3);
    expect(r.moves!.some(id => team[0].moves.some(x => x.id === id))).toBe(false);
    const ab = rewardOffer({ kind: 'ability', i: 0 }, team, 7, 50);
    expect(ab.abilities!.length).toBe(3);
    expect(ab.abilities!.includes(team[0].ability)).toBe(false);
    const ev = rewardOffer({ kind: 'evs', i: 0 }, team, 7, 50);
    expect(ev.evs!.length).toBe(3);
    for (const e of ev.evs!) {
      expect(Object.values(e).reduce((a, b) => a + b, 0)).toBe(508);
      expect(Math.max(...Object.values(e))).toBeLessThanOrEqual(252);
    }
    expect(JSON.stringify(ev.evs![0])).not.toBe(JSON.stringify(ev.evs![1]));
    r = rewardOffer({ kind: 'mon', i: 0 }, team, 7, 50);
    expect(r.mons!.length).toBe(3);
    let n: typeof r | null = r;
    let steps = 0;
    while (n) { n = nextReward(n, team); steps++; }
    expect(steps).toBe(3);
    const st = startFacility('luck', 50, [], 0, 3);
    pickRentals(st, [0, 1, 2]);
    winBattle(st, { bp: 0 } as Meta);
    expect(st.luckReward).toEqual({ i: 0 });
  });
  it('room host: players and NPCs, results, forfeits, a champion', () => {
    const sent: unknown[] = [];
    const room = { me: 'a', on: () => () => undefined, send: (d: unknown) => sent.push(d) } as never;
    const h = new LuckHost(room, 'A');
    h.handle('b', { t: 'lk-hello', name: 'B' });
    h.handle('a', { t: 'lk-start' });
    h.stop();
    expect(h.state.bracket.length).toBe(32);
    expect(h.state.matches.length).toBe(16);
    // Two players meeting: both send their teams, the host starts a live battle.
    const pm = h.state.matches.find(x => x.pvp);
    if (pm) {
      const rng = new Rng(9);
      h.handle('a', { t: 'lk-ready', team: luckTeam(rng, 3, 50), augs: ['s01:1'] });
      h.handle('b', { t: 'lk-ready', team: luckTeam(rng, 3, 50), augs: ['s02:3'] });
      expect(pm.started).toBe(true);
      expect(sent.some(d => (d as { t: string }).t === 'lk-match')).toBe(true);
    }
    for (let guard = 0; guard < 20 && h.state.phase === 'play'; guard++) {
      for (const m of h.state.matches.filter(x => x.winner === undefined)) {
        const ua = h.state.bracket[m.a].user, ub = h.state.bracket[m.b].user;
        if (m.pvp) h.handle('b', { t: 'lk-forfeit' });
        else h.handle((ua ?? ub)!, { t: 'lk-result', id: m.id, won: true });
      }
    }
    expect(h.state.phase).toBe('done');
    expect(h.state.history.length).toBeGreaterThanOrEqual(5);
  });
});

describe('luck room: host reload', () => {
  it('a new host on the same room code picks the bracket up again', () => {
    const store: Record<string, string> = {};
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } };
    const room = { me: 'a', code: 'ABCDE', on: () => () => undefined, send: () => undefined } as never;
    const h = new LuckHost(room, 'A');
    h.handle('b', { t: 'lk-hello', name: 'B' });
    h.handle('a', { t: 'lk-start' });
    h.stop();
    const h2 = new LuckHost(room, 'A');
    h2.stop();
    expect(h2.state.phase).toBe('play');
    expect(h2.state.bracket.map(e => e.name)).toEqual(h.state.bracket.map(e => e.name));
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });
});

describe('luck room: host handover', () => {
  it('a guest who becomes host carries on from the last shared state', () => {
    const room = { me: 'a', code: 'HAND1', on: () => () => undefined, send: () => undefined } as never;
    const h = new LuckHost(room, 'A');
    h.handle('b', { t: 'lk-hello', name: 'B' });
    h.handle('a', { t: 'lk-start' });
    h.stop();
    const room2 = { me: 'b', code: 'HAND1', on: () => () => undefined, send: () => undefined } as never;
    const h2 = new LuckHost(room2, 'B', 'luck', structuredClone(h.state));
    h2.stop();
    expect(h2.state.phase).toBe('play');
    expect(h2.state.bracket.map(e => e.name)).toEqual(h.state.bracket.map(e => e.name));
  });
});

describe('roulette effects', () => {
  it('every effect runs a battle', () => {
    const rng = new Rng(5);
    for (const e of EFFECTS) {
      if (e.walkover) continue;
      const a = luckTeam(rng, 3, 50), b = luckTeam(rng, 3, 50);
      e.teams?.(a, b, rng, 50, 1);
      expect(fight(a, b, false, e.battle ? (bt => e.battle!(bt as never, 'p1')) : undefined), e.id).toBe(true);
    }
  });
});
