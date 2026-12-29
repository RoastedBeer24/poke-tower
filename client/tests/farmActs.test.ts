// What the farm's workers are seen to do (game/farm/acts.ts): only for the eye, but it must never send anybody where nobody may stand, nor end with a load still carried.
import { describe, expect, it } from 'vitest';
import { lasts, round, type At } from '../src/game/farm/acts';
import type { Task } from '../src/game/farm/types';

const JOBS = ['till', 'sow', 'water', 'pick', 'carry', 'fire', 'craft', 'care', 'gather', 'cool', 'mix', 'power', 'patrol', 'eat', 'sleep', 'idle'] as const;
const lcg = (s: number) => () => (s = (s * 48271) % 2147483647) / 2147483647;
describe('일꾼의 움직임', () => {
  it('every job has something to be seen, on free ground, and lays its load down', () => {
    const may = (x: number, y: number) => x >= 0 && y >= 0 && x < 20 && y < 20 && (x + y * 3) % 7 !== 0;
    for (const j of JOBS) for (let q = 0; q < 60; q++) {
      const k = { j, x: 9, y: 9, a: 0, m: 0, e: 100_000 } as unknown as Task, l = round({ k, at: [9, 10], e: q % 2 ? 80 : 10, may, rnd: lcg(q + 1), pile: [9, 13], good: 'tomato', store: [14, 9], gates: [[2, 2], [12, 12], [16, 4]], herd: [[5, 5]], mates: [[7, 9]] });
      expect(l.length, j).toBeGreaterThan(0); let load = '', busy = 0;
      for (const b of l) {
        if (b.to && !b.near && (b.to[0] !== 9 || b.to[1] !== 9) && !['carry', 'patrol'].includes(j)) expect(may(...(b.to as At)), `${j} ${b.to}`).toBe(true);
        if (b.load !== undefined) load = b.load; busy += (b.rest ?? 0) + (b.work ?? 0) * 1050 + (b.to ? 1 : 0);
      }
      expect(load, j).toBe(''); expect(busy, j).toBeGreaterThan(0);
    }
  });
  it('no new round is begun when the work is nearly over', () => { const k = { j: 'till', x: 0, y: 0, a: 0, m: 0, e: 10_000 } as unknown as Task; expect(lasts(k, 1000)).toBe(true); expect(lasts(k, 9000)).toBe(false); });
});
