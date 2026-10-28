// Battle House NPC partner: when the simulator refuses its choice (twice, here every time: a pick it never accepts), only the
// partner's own slot is chosen again; the player's choice stands and the player is not told off for the partner's pick.
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/game/battle/ai', async orig => {
  const real = await orig<typeof import('../src/game/battle/ai')>();
  type Args = Parameters<typeof real.chooseAI>;
  // The partner (p1) always asks for a fourth move its Pokemon does not have; the foe plays as usual.
  return { ...real, chooseAI: (...a: Args) => (a[1] === 'p1' ? [{ kind: 'move', slot: 3, target: 1 }, { kind: 'move', slot: 3, target: 1 }] : real.chooseAI(...a)) };
});

import { harness, mon } from './switchHarness';

describe('a refused partner choice', () => {
  it("falls back on the partner's own slot only, without a message to the player", () => {
    const own = (m: ReturnType<typeof mon>, owner: string) => ({ ...m, owner });
    const p1 = [own(mon('snorlax', ['splash', 'bodyslam']), 'me'), own(mon('alakazam', ['psychic', 'calmmind']), 'npc')];
    const h = harness({ doubles: true, allyAi: { owner: 'npc', skill: 3 }, ai: { p2: 1 }, p1, p2: [mon('chansey', ['splash'], { level: 100 }), mon('chansey', ['splash'], { level: 100 })] });
    for (let t = 1; t <= 3; t++) {
      expect(h.req.p1?.slots, `turn ${t}`).toEqual([0]); // the player only ever chooses for their own Pokemon
      h.ctl.choose('p1', 0, { kind: 'move', slot: 1, target: 1 });
      expect(h.ctl.s.battle.turn, `turn ${t}`).toBe(t + 1);
    }
    const mine = h.log().filter(l => l.startsWith('|move|p1a: m0|'));
    expect(mine.map(l => l.split('|')[3])).toEqual(['Body Slam', 'Body Slam', 'Body Slam']); // not replaced by the simulator's pick
    expect(h.log().filter(l => l.startsWith('|move|p1b: m1|')).length).toBe(3); // the partner still acts (its first legal move)
    expect(h.msgs.p1).not.toContain('그 행동은 지금 할 수 없어!');
  });
});
