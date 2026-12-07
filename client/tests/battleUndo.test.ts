// Doubles: a slot's choice can be taken back before the turn runs.
import { describe, it, expect } from 'vitest';
import { BattleController, type FeedEvent } from '../src/game/battle/controller';
import { Rng } from '../src/game/rng';
import { luckTeam } from '../src/game/facility/sets';

describe('doubles undo', () => {
  it('takes back slot 0 and asks for it again; the turn runs only when both are chosen', () => {
    const rng = new Rng(3);
    const ctl = new BattleController({ p1: luckTeam(rng, 4, 50), p2: luckTeam(rng, 4, 50), kind: 'trainer', doubles: true, gimmicks: { mega: false, z: false, dmax: false, tera: false }, ai: { p2: 2 } } as never);
    const reqs: number[][] = [];
    let turns = 0, moves = 0;
    ctl.on((s, evs: FeedEvent[]) => { if (s !== 'p1') return; for (const e of evs) { if (e.t === 'request' && e.req) reqs.push(e.req.slots); if (e.t === 'turn') turns++; if (e.t === 'move') moves++; } });
    ctl.start();
    const t0 = turns;
    expect(reqs.at(-1)).toEqual([0, 1]);
    ctl.choose('p1', 0, { kind: 'move', slot: 0, target: 1 } as never);
    expect(reqs.at(-1)).toEqual([1]);
    expect(ctl.unchoose('p1', 0)).toBe(true);
    expect(reqs.at(-1)).toEqual([0, 1]);
    expect(ctl.unchoose('p1', 0)).toBe(false); // nothing left to take back
    ctl.choose('p1', 0, { kind: 'move', slot: 1, target: 1 } as never);
    expect(turns).toBe(t0);
    expect(moves).toBe(0);
    ctl.choose('p1', 1, { kind: 'move', slot: 0, target: 1 } as never);
    // The turn ran (moves were used); it may stop at a forced switch before the next turn starts.
    expect(moves > 0 || turns > t0 || ctl.done).toBe(true);
  });
});
