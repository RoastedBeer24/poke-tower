import { describe, expect, it } from 'vitest';
import { newVGame, tickVGame, snapOf, applySnap, readNetInput, mergeSounds, SNAP_LEN } from '../src/game/games/volleyMatch';
import { WIN_SCORE, type Input } from '../src/game/games/volley';

const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

describe('피카츄 배구 · 친구와 대전', () => {
  it('a guest drawing the host\'s snapshots sees exactly the host\'s match', () => {
    const r = seeded(11);
    const host = newVGame(false, r, false);
    const guest = newVGame(false, seeded(5), false);
    const rnd = (): Input => ({ x: (Math.floor(r() * 3) - 1) as Input['x'], y: (r() < 0.1 ? -1 : 0) as Input['y'], hit: r() < 0.05 });
    let points = 0;
    for (let k = 0; k < 4000; k++) {
      const t = tickVGame(host, [rnd(), rnd()]);
      if (t.scored) points++;
      const s = snapOf(host, t.snd);
      expect(s.length).toBe(SNAP_LEN);
      expect(applySnap(guest, JSON.parse(JSON.stringify(s)))).not.toBeNull();
      expect(guest.phase).toBe(host.phase);
      expect(guest.score).toEqual(host.score);
      for (const i of [0, 1] as const) for (const f of ['x', 'y', 'state', 'frame', 'dive'] as const) expect(guest.court.p[i][f]).toBe(host.court.p[i][f]);
      for (const f of ['x', 'y', 'rot', 'punchR', 'prevX', 'prev2Y', 'power'] as const) expect(guest.court.ball[f]).toBe(host.court.ball[f]);
      if (t.over) break;
    }
    expect(points).toBeGreaterThan(0);
  });
  it('two human sides: neither Pikachu is played by the computer', () => {
    const g = newVGame(false, seeded(3), false);
    expect(g.court.p.map(p => p.cpu)).toEqual([false, false]);
    // the match ends at WIN_SCORE
    g.score = [WIN_SCORE - 1, 0];
    for (let k = 0; k < 3000 && g.phase !== 'end'; k++) tickVGame(g, [{ x: 0, y: 0, hit: false }, { x: 0, y: 0, hit: false }]);
    expect(Math.max(...g.score)).toBe(WIN_SCORE);
  });
  it('bad snapshots and inputs are refused', () => {
    const g = newVGame(false);
    expect(applySnap(g, [1, 2, 3])).toBeNull();
    expect(applySnap(g, Array(SNAP_LEN).fill('x'))).toBeNull();
    expect(applySnap(g, [9, ...Array(SNAP_LEN - 1).fill(0)])).toBeNull();
    expect(readNetInput({ x: 2, y: 0, h: 0 }, 0)).toBeNull();
    expect(readNetInput({ x: 1, y: -1, h: 1.5 }, 0)).toBeNull();
    // a new press count = one hit, the same count again = none
    expect(readNetInput({ x: 1, y: 0, h: 3 }, 2)).toEqual({ input: { x: 1, y: 0, hit: true }, hits: 3 });
    expect(readNetInput({ x: 1, y: 0, h: 3 }, 3)!.input.hit).toBe(false);
    expect(mergeSounds({ pika: true }, { chu: true })).toEqual({ pika: true, chu: true });
  });
});
