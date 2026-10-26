import { describe, it, expect } from 'vitest';
import { BattleController, type FeedEvent } from '../src/game/battle/controller';
import { Rng } from '../src/game/rng';
import { luckTeam } from '../src/game/facility/sets';
import { startFacility, winBattle, pickRentals } from '../src/game/facility/facility';
import { EFFECTS } from '../src/game/facility/roulette';
import type { Battle } from '@pkmn/sim';
import type { Meta, Mon } from '../src/game/types';

const G = { mega: true, z: true, dmax: true, tera: true };
function fight(p1: Mon[], p2: Mon[], doubles = false, install?: (b: Battle) => void) {
  const ctl = new BattleController({ p1, p2, kind: 'trainer', doubles, gimmicks: G, enemyGimmicks: true, ai: { p1: 2, p2: 2 }, install } as never);
  let ended = false;
  ctl.on((_s, evs: FeedEvent[]) => { if (evs.some(e => e.t === 'end')) ended = true; });
  ctl.start();
  return ended || ctl.done;
}

describe('완전 운빨 대전', () => {
  it('random sets battle to the end (singles and multi)', () => {
    const rng = new Rng(11);
    for (let i = 0; i < 30; i++) {
      const d = i % 3 === 0;
      expect(fight(luckTeam(rng, d ? 4 : 3, 50), luckTeam(rng, d ? 4 : 3, 50), d)).toBe(true);
    }
  });
  it('tournament: rounds, swap offer, BP', () => {
    const st = startFacility('luck', 50, [], 0, 3, true);
    expect(st.rentalOffer!.length).toBe(6);
    expect(st.partner!.team.length).toBe(2);
    pickRentals(st, [0, 1]);
    expect(st.opponent.title).toMatch(/^8강/);
    const meta = { bp: 0 } as Meta;
    winBattle(st, meta); winBattle(st, meta);
    expect(st.opponent.title).toMatch(/^결승/);
    winBattle(st, meta);
    expect(meta.bp).toBeGreaterThanOrEqual(19);
    expect(st.swapOffer!.length).toBe(4);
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
