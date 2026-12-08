import { species } from '../src/game/dex';
import { describe, it, expect, vi } from 'vitest';
import { BattleController, type FeedEvent } from '../src/game/battle/controller';
import { Rng } from '../src/game/rng';
import { luckTeam, luckItemOffer } from '../src/game/facility/sets';
import { startFacility, winBattle, pickRentals } from '../src/game/facility/facility';
import { EFFECTS } from '../src/game/facility/roulette';
import { augSides, augOffer, rewardOffer, nextReward, rerollRentals, rerollAllAugs, rollFlip, applyFlip } from '../src/game/facility/luck';
import { oddAbility, oddMove, OddTracker, recordOdd, ODD_BP } from '../src/game/facility/oddities';
import { createMon } from '../src/game/mon';
import { LuckHost } from '../src/ui/multi/luck';
import type { Battle } from '@pkmn/sim';
import type { Meta, Mon } from '../src/game/types';

const augsFor = (rng: Rng, n: number) => { const out: string[] = []; for (let r = 0; r < n; r++) out.push(rng.pick(augOffer(rng, out))); return out; };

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
      expect(fight(a, b, d, undefined, [augsFor(rng, 1 + (i % 5)), augsFor(rng, 1 + (i % 5))])).toBe(true);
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
    const meta = { tp: 0 } as Meta;
    for (let i = 0; i < 4; i++) {
      st.augs!.push(st.augOffer![0]);
      winBattle(st, meta);
      expect(st.opponent.augs!.map(k => k.split(':')[1]).sort()).toEqual([...st.augs!, st.augOffer![0]].map(k => k.split(':')[1]).sort());
    }
    expect(st.opponent.title).toMatch(/^결승/);
    expect(st.opponent.augs!.length).toBe(5);
    winBattle(st, meta);
    expect(st.augs!.length).toBe(0); // a new tournament
    expect(meta.tp).toBeGreaterThanOrEqual(30);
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
    for (const good of ['leftovers', 'choicescarf', 'sitrusberry', 'lifeorb', 'heavydutyboots', 'protectivepads', 'ringtarget', 'flameorb', 'absorbbulb']) expect(seen.has(good), good).toBe(true);
    for (const gone of ['lightclay', 'ironball', 'laggingtail', 'stickybarb', 'oranberry', 'blacksludge']) expect(seen.has(gone), gone).toBe(false);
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
    winBattle(st, { tp: 0 } as Meta);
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
      h.handle('a', { t: 'lk-ready', team: luckTeam(rng, 3, 50), augs: ['s19:1'] });
      h.handle('b', { t: 'lk-ready', team: luckTeam(rng, 3, 50), augs: ['s20:3'] });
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

describe('운빨 대전 extras', () => {
  it('행운 코인: rerolled rentals keep the chosen ones, every other slot is new', () => {
    const offer = luckTeam(new Rng(5), 6, 50, true);
    const next = rerollRentals(offer, [1, 4], 99, 50);
    expect(next[1]).toBe(offer[1]);
    expect(next[4]).toBe(offer[4]);
    for (const i of [0, 2, 3, 5]) expect(next[i]!.uid).not.toBe(offer[i]!.uid);
    expect(new Set(next.map(m => species(m.species).baseSpecies)).size).toBe(6);
    const augs = rerollAllAugs(3, ['s19:2', 's20:2', 's21:2'], ['s22:1']);
    expect(augs).toHaveLength(3);
    expect(augs.every(k => k.endsWith(':2') && !['s19', 's20', 's21', 's22'].includes(k.split(':')[0]))).toBe(true);
    const st = startFacility('luck', 50, [], 0, 3);
    expect(st.coins).toBe(1);
  });
  it('황금 뽑기: about 2% of the player draws are restricted legendaries; NPC teams never', () => {
    let gold = 0, n = 0;
    for (let i = 0; i < 300; i++) for (const m of luckTeam(new Rng(i), 6, 50, true)) { n++; if (m.golden) { gold++; expect(species(m.species).tags).toContain('Restricted Legendary'); } }
    expect(gold / n).toBeGreaterThan(0.008);
    expect(gold / n).toBeLessThan(0.04);
    for (let i = 0; i < 200; i++) expect(luckTeam(new Rng(i), 3, 50).some(m => m.golden)).toBe(false);
  });
  it('운명의 동전: 20% between rounds; heads adds an augment, tails takes one (or nothing)', () => {
    const flips = Array.from({ length: 2000 }, (_, i) => rollFlip(i, ['s19:1', 's20:2']));
    const shown = flips.filter(Boolean).length / flips.length;
    expect(shown).toBeGreaterThan(0.16);
    expect(shown).toBeLessThan(0.24);
    const heads = flips.find(f => f?.heads)!, tails = flips.find(f => f && !f.heads)!;
    expect(applyFlip(heads, ['s19:1', 's20:2']).augs).toHaveLength(3);
    expect(applyFlip(tails, ['s19:1', 's20:2']).augs).toHaveLength(1);
    expect(applyFlip({ heads: false }, []).augs).toEqual([]);
    // The coin's augment is never also on this round's offer.
    const r = applyFlip({ heads: true, aug: 's23:3' }, [], ['s23:1', 's24:1', 's25:1']);
    expect(r.offer!.some(k => k.startsWith('s23:'))).toBe(false);
  });
  it('기묘한 조합 도감: funny pairings, only from Pokemon that fought (moves only when used)', () => {
    expect(oddAbility('magikarp', 'hugepower')).toBeTruthy();
    expect(oddAbility('vanilluxe', 'flamebody')).toBeTruthy();
    expect(oddAbility('azumarill', 'hugepower')).toBeNull();   // its own ability
    expect(oddMove({ species: 'magikarp', level: 50 }, 'vcreate')).toBeTruthy();
    expect(oddMove({ species: 'pikachu', level: 50 }, 'thunderbolt')).toBeNull();
    const team = [createMon('magikarp', { level: 50, moves: ['vcreate', 'splash'], ability: 'hugepower' }), createMon('vanilluxe', { level: 50, ability: 'flamebody' })];
    const t = new OddTracker('p1');
    t.see([{ t: 'switch', side: 'p1', slot: 0, index: 0, species: 'magikarp', hp: 1, maxhp: 1 }, { t: 'move', side: 'p1', slot: 0, index: 0, move: 'vcreate' }] as never);
    const finds = t.finds(team);
    expect(finds.map(f => f.label)).toEqual(['천하장사 잉어킹', 'V제너레이트를 쓰는 잉어킹']);
    const meta = { tp: 0 } as Meta;
    expect(recordOdd(meta, finds)).toHaveLength(2);
    expect(meta.tp).toBe(2 * ODD_BP);
    expect(recordOdd(meta, finds)).toHaveLength(0);
  });
  it('드래프트 방: random order every lap, three each, then the bracket with the picked teams', () => {
    vi.useFakeTimers();
    const room = { me: 'a', on: () => () => undefined, send: () => undefined } as never;
    const h = new LuckHost(room, 'A');
    h.handle('b', { t: 'lk-hello', name: 'B' });
    h.handle('a', { t: 'lk-draft', on: true });
    h.handle('a', { t: 'lk-start' });
    const st = () => h.state;
    expect(st().phase).toBe('draft');
    expect(st().pool).toHaveLength(12);
    // Out of turn: ignored.
    const wrong = st().order![1]!;
    h.handle(wrong, { t: 'lk-pick', i: 0 });
    expect(st().picks![wrong]).toHaveLength(0);
    const first = st().order![0]!;
    h.handle(first, { t: 'lk-pick', i: 0 });
    h.handle(st().order![1]!, { t: 'lk-pick', i: 0 });    // taken: ignored
    expect(st().turn).toBe(1);
    // The clock picks for whoever sits idle.
    vi.advanceTimersByTime(61_000);
    expect(st().lap).toBe(1);
    for (let k = 0; k < 10 && st().phase === 'draft'; k++) vi.advanceTimersByTime(61_000);
    expect(st().phase).toBe('play');
    expect(st().picks!.a).toHaveLength(3);
    expect(st().picks!.b).toHaveLength(3);
    expect(new Set([...st().picks!.a!, ...st().picks!.b!]).size).toBe(6);
    expect(st().bracket).toHaveLength(32);
    h.stop();
    vi.useRealTimers();
  });
});
