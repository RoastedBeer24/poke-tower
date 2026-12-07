import { describe, it, expect } from 'vitest';
import { BattleController, type FeedEvent, type SideRequest } from '../src/game/battle/controller';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { teamProblem, banned, limited } from '../src/game/facility/rules';
import { startFacility, winBattle, FACILITIES, makeOpponent, pickRentals } from '../src/game/facility/facility';
import type { Meta } from '../src/game/types';

const G = { mega: true, z: true, dmax: true, tera: true };

describe('facility rules', () => {
  it('bans restricted / mythical and limits 600-BST, sub-legendaries and rares to one', () => {
    expect(banned('mewtwo')).toBe(true);
    expect(banned('mew')).toBe(true);
    expect(banned('garchomp')).toBe(false);
    expect(limited('garchomp')).toBe(true);
    expect(limited('raikou')).toBe(true);
    expect(limited('pikachu')).toBe(false);
    const rng = new Rng(1);
    const mk = (s: string) => createMon(s, { level: 50, rng });
    expect(teamProblem([mk('garchomp'), mk('metagross'), mk('pikachu')], 3)).toMatch(/한 마리/);
    expect(teamProblem([mk('garchomp'), mk('pikachu'), mk('snorlax')], 3)).toBeNull();
    expect(teamProblem([mk('mewtwo'), mk('pikachu'), mk('snorlax')], 3)).toMatch(/초전설/);
    expect(teamProblem([mk('pikachu'), mk('raichu'), mk('pikachu')], 3)).toMatch(/같은 포켓몬/);
  });
  it('streak: opponents, bosses, BP and records', () => {
    const rng = new Rng(2);
    const own = ['garchomp', 'snorlax', 'starmie'].map(s => createMon(s, { level: 30, rng }));
    const st = startFacility('tower', 50, own, 0, 5);
    expect(st.team.every(m => m.level === 50)).toBe(true);
    expect(own.every(m => m.level === 30)).toBe(true);
    expect(st.opponent.team.length).toBe(3);
    const meta = { tp: 0 } as Meta;
    for (let i = 0; i < 20; i++) winBattle(st, meta);
    expect(st.opponent.boss).toBe(true);
    expect(st.opponent.title).toBe('타워 타이쿤');
    winBattle(st, meta);
    expect(meta.facilities!['tower:50'].silver).toBe(true);
    expect(meta.tp).toBeGreaterThan(60);
  });
  it('house: 4 opponents, 2 chatelaines as the boss; factory rentals', () => {
    const rng = new Rng(3);
    const own = ['garchomp', 'snorlax'].map(s => createMon(s, { level: 30, rng }));
    const h = startFacility('house', 100, own, 1, 9);
    expect(h.partner!.team.length).toBe(2);
    expect(h.opponent.team.length).toBe(4);
    const boss = makeOpponent({ ...h, wins: FACILITIES.house.bosses[0] - 1 });
    expect(boss.title).toBe('배틀샤틀레느');
    expect(boss.team.length).toBe(4);
    const f = startFacility('factory', 50, [], 0, 4);
    expect(f.rentalOffer!.length).toBe(6);
    pickRentals(f, [0, 2, 4]);
    expect(f.team.length).toBe(3);
    winBattle(f, { tp: 0 } as Meta);
    expect(f.swapOffer!.length).toBe(3);
  });
});

describe('multi battle with an AI partner', () => {
  it('finishes; the partner picks for its own slots', () => {
    const rng = new Rng(4);
    const me = ['pikachu', 'eevee'].map(s => ({ ...createMon(s, { level: 40, rng }), owner: 'me' }));
    const npc = ['charmander', 'squirtle'].map(s => ({ ...createMon(s, { level: 40, rng }), owner: 'npc' }));
    const ctl = new BattleController({ p1: [...me, ...npc].sort(() => 0).slice(0, 1).concat([npc[0], me[1], npc[1]]), p2: ['rattata', 'zubat', 'oddish', 'pidgey'].map(s => createMon(s, { level: 35, rng })), kind: 'trainer', doubles: true, gimmicks: G, ai: { p2: 2 }, allyAi: { owner: 'npc', skill: 2 } });
    const reqs: { r: SideRequest | null } = { r: null };
    let ended = false;
    const slotsAsked = new Set<number>();
    ctl.on((side, evs: FeedEvent[]) => { if (side !== 'p1') return; for (const e of evs) { if (e.t === 'request') reqs.r = e.req; if (e.t === 'end') ended = true; } });
    ctl.start();
    for (let i = 0; i < 3000 && !ended; i++) {
      const r = reqs.r;
      if (!r || !r.slots.length) continue;
      reqs.r = null;
      const slot = r.slots[0];
      slotsAsked.add(slot);
      if (r.forceSwitch) ctl.choose('p1', slot, { kind: 'switch', to: r.team.findIndex(x => !x.fainted && !x.active) });
      else ctl.choose('p1', slot, { kind: 'move', slot: 0, target: 1 });
    }
    expect(ended).toBe(true);
    // At the start the player controls slot 0 (pikachu) only; slot 1 (charmander) is the partner's.
    expect(slotsAsked.has(0)).toBe(true);
  });
});

describe('완전 운빨 대전 after a won tournament', () => {
  it('starts the next tournament with a fresh draw of rentals, and offers held items as a round reward', async () => {
    const { startFacility, winBattle, pickRentals } = await import('../src/game/facility/facility');
    const { rewardOffer } = await import('../src/game/facility/luck');
    const meta = { tp: 0, caught: [], seen: [] } as unknown as import('../src/game/types').Meta;
    const s = startFacility('luck', 50, [], 0, 1234);
    pickRentals(s, [0, 1, 2]);
    const first = s.team.map(m => m.uid);
    for (let i = 0; i < 4; i++) winBattle(s, meta);
    expect(s.team.map(m => m.uid)).toEqual(first);
    expect(s.luckReward).toBeTruthy();
    const r = rewardOffer({ kind: 'item', i: 0 }, s.team, 7, 50);
    expect(r.items?.length).toBe(3);
    winBattle(s, meta);   // the final
    expect(s.team.length).toBe(0);
    expect(s.rentalOffer?.length).toBe(6);
    expect(s.swapOffer).toBeUndefined();
    expect(s.luckReward).toBeUndefined();
  });
});
