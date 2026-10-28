// Wild battles: Roar, Whirlwind, Dragon Tail and Circle Throw blow the target away and Teleport gets away, ending the battle
// like a flee, as in the games. Trainer battles and wild battles with a partner keep the usual switching.
import { describe, expect, it } from 'vitest';
import type { ControllerOutcome, FeedEvent } from '../src/game/battle/controller';
import { harness, mon, resumeFrom, type Harness } from './switchHarness';

const mv = (slot: number) => ({ kind: 'move' as const, slot });
const ended = (h: Harness) => h.evs.p1.find((e): e is Extract<FeedEvent, { t: 'end' }> => e.t === 'end')?.outcome as ControllerOutcome | undefined;
const fledLike = (o?: ControllerOutcome) => expect(o && { winner: o.winner, fled: o.fled, caught: o.caught, defeated: o.defeated }).toEqual({ winner: null, fled: true, caught: undefined, defeated: [] });

describe('phazing and Teleport end wild battles', () => {
  it("the player's Roar blows the wild Pokemon away (not when lower level, not in trainer battles)", () => {
    const h = harness({ kind: 'wild', ai: { p2: 1 }, p1: [mon('arcanine', ['roar']), mon('snorlax', ['tackle'])], p2: [mon('rattata', ['tackle'], { level: 20 })] });
    h.ctl.choose('p1', 0, mv(0));
    expect(h.msgs.p1).toContain('야생 꼬렛은 날려버려졌다!');
    expect(h.msgs.p1).not.toContain('하지만 실패했다!');
    expect(h.ctl.done).toBe(true);
    fledLike(ended(h));
    // Nothing more is asked once it is over: the end is the last thing the player sees.
    expect(h.evs.p1.at(-1)?.t).toBe('end');
    expect(h.ctl.requestFor('p1')).toBeNull();
    // The games' rule: it fails when the user is lower level than the wild Pokemon.
    const low = harness({ kind: 'wild', ai: { p2: 1 }, p1: [mon('growlithe', ['roar'], { level: 10 })], p2: [mon('rattata', ['tailwhip'], { level: 30 })] });
    low.ctl.choose('p1', 0, mv(0));
    expect(low.msgs.p1).toContain('하지만 실패했다!');
    expect(low.ctl.done).toBe(false);
    expect(low.req.p1?.slots).toEqual([0]);
    // Trainer battles drag the next Pokemon in, as before.
    const t = harness({ ai: { p2: 1 }, p1: [mon('arcanine', ['roar'])], p2: [mon('rattata', ['tailwhip'], { level: 20 }), mon('pidgey', ['tailwhip'], { level: 20 })] });
    t.ctl.choose('p1', 0, mv(0));
    expect(t.msgs.p1.some(m => m.endsWith('끌려나왔다!'))).toBe(true);
    expect(t.ctl.done).toBe(false);
  });

  it('Dragon Tail and Circle Throw hit first, then blow it away', () => {
    for (const move of ['dragontail', 'circlethrow']) {
      const h = harness({ kind: 'wild', ai: { p2: 1 }, p1: [mon('dragonite', [move])], p2: [mon('snorlax', ['tailwhip'], { level: 40 })] });
      h.ctl.choose('p1', 0, mv(0));
      const hit = h.log().findIndex(l => l.startsWith('|-damage|p2a: m0|') && !l.includes('[from]'));
      const away = h.log().findIndex(l => l.startsWith('|-escape|p2a: m0|blown'));
      expect(hit, move).toBeGreaterThan(0);
      expect(away, move).toBeGreaterThan(hit);
      expect(h.msgs.p1, move).toContain('야생 잠만보는 날려버려졌다!');
      fledLike(ended(h));
    }
  });

  it("a wild Pokemon's Roar or Dragon Tail blows the player's Pokemon away (bench or not)", () => {
    for (const move of ['roar', 'whirlwind', 'dragontail']) {
      const h = harness({ kind: 'wild', ai: { p2: 1 }, p1: [mon('snorlax', ['tailwhip'], { level: 40 }), mon('pikachu', ['tackle'])], p2: [mon('dragonite', [move])] });
      h.ctl.choose('p1', 0, mv(0));
      expect(h.msgs.p1, move).toContain('잠만보는 날려버려졌다!');
      expect(h.msgs.p1, move).not.toContain('피카츄는 끌려나왔다!');
      fledLike(ended(h));
    }
  });

  it('a wild Pokemon using Teleport flees', () => {
    const h = harness({ kind: 'wild', ai: { p2: 1 }, p1: [mon('snorlax', ['tailwhip'])], p2: [mon('abra', ['teleport'], { level: 10 })] });
    h.ctl.choose('p1', 0, mv(0));
    expect(h.msgs.p1).toContain('야생 캐이시는 도망쳤다!');
    fledLike(ended(h));
  });

  it("the player's Teleport escapes, unless trapped", () => {
    const h = harness({ kind: 'wild', ai: { p2: 1 }, p1: [mon('abra', ['teleport']), mon('snorlax', ['tackle'])], p2: [mon('rattata', ['tailwhip'], { level: 10 })] });
    h.ctl.choose('p1', 0, mv(0));
    expect(h.msgs.p1).toContain('무사히 도망쳤다!');
    expect(h.msgs.p1).not.toContain('가랏! 잠만보!');
    fledLike(ended(h));
    // Arena Trap holds it: Teleport fails and the battle goes on.
    const t = harness({ kind: 'wild', ai: { p2: 1 }, p1: [mon('abra', ['teleport'])], p2: [mon('diglett', ['tailwhip'], { ability: 'arenatrap', level: 10 })] });
    t.ctl.choose('p1', 0, mv(0));
    expect(t.msgs.p1).toContain('하지만 실패했다!');
    expect(t.ctl.done).toBe(false);
    // Co-op wild battles are doubles: Roar with nobody to drag in fails there, and so does Teleport without a bench.
    const d = harness({ kind: 'wild', doubles: true, ai: { p2: 1 }, p1: [mon('arcanine', ['roar']), mon('abra', ['teleport'])], p2: [mon('rattata', ['tailwhip'], { level: 20 }), mon('pidgey', ['tailwhip'], { level: 20 })] });
    d.ctl.choose('p1', 0, { kind: 'move', slot: 0, target: 1 } as never);
    d.ctl.choose('p1', 1, mv(0));
    expect(d.msgs.p1.filter(m => m === '하지만 실패했다!').length).toBe(2);
    expect(d.ctl.done).toBe(false);
  });

  it('still works after a battle is resumed from its save', () => {
    const h = harness({ kind: 'wild', ai: { p2: 1 }, p1: [mon('arcanine', ['tackle', 'roar'])], p2: [mon('snorlax', ['tailwhip'], { level: 30 })] });
    h.ctl.choose('p1', 0, mv(0));
    const r = resumeFrom(h, h.ctl.snapshot());
    r.ctl.choose('p1', 0, mv(1));
    expect(r.msgs.p1).toContain('야생 잠만보는 날려버려졌다!');
    fledLike(ended(r));
  });

});
