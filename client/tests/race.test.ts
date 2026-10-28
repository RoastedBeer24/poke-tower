import { describe, expect, it } from 'vitest';
import { COURSES, aiInput, newRace, places, step, LENGTH } from '../src/game/race';

const run = (id: (typeof COURSES)[number]['id'], seed: number, me?: number) => {
  const st = newRace(id, seed);
  if (me !== undefined) st.racers[0]!.skill = me;
  let s = seed;
  const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 0x100000000; };
  for (let i = 0; i < 60 * 120 && !st.over; i++) step(st, 1 / 60, st.racers.map(r => aiInput(st, r, rnd)));
  return st;
};

describe('전차 경주', () => {
  it('every course ends in 20-60 seconds', () => {
    for (const c of COURSES) for (let seed = 1; seed < 8; seed++) {
      const st = run(c.id, seed);
      expect(st.over).toBe(true);
      const t = st.racers[0]!.time!;
      expect(t).toBeGreaterThan(20); expect(t).toBeLessThan(60);
      expect(new Set(places(st)).size).toBe(4);
    }
  });
  it('a careful racer beats a careless one most of the time', () => {
    for (const c of COURSES) {
      let wins = 0;
      for (let seed = 1; seed < 41; seed++) { const st = run(c.id, seed, 1); if (places(st)[0]! <= 1) wins++; }
      expect(wins).toBeGreaterThan(14);
    }
  });
  it('obstacles stay on the track', () => {
    const st = newRace('hurdle', 3);
    expect(st.blocks.every(b => b.x > 0 && b.x < LENGTH && b.lane >= 0 && b.lane < 4)).toBe(true);
  });
});
