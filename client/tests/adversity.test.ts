import { describe, it, expect } from 'vitest';
import { startFacility, winBattle } from '../src/game/facility/facility';
import { advOpponent, makeDoors, rest, isBossFloor } from '../src/game/facility/adversity';
import { createMon, maxHp } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import type { Meta } from '../src/game/types';

describe('하나의 난관', () => {
  it('doors, rewards after strong trainers, HP carries over, bosses every 10 floors', () => {
    const rng = new Rng(4);
    const own = ['garchomp', 'snorlax', 'starmie'].map(s => createMon(s, { level: 30, rng }));
    const st = startFacility('adversity', 50, own, 0, 9, 'white');
    expect(st.adv!.mode).toBe('white');
    expect(st.adv!.doors.length).toBe(3);
    st.team[0].hp = 10;
    st.adv!.current = 'elite';
    const meta = { bp: 0 } as Meta;
    winBattle(st, meta);
    expect(st.team[0].hp).toBe(10); // no heal between battles
    expect(st.adv!.reward!.length).toBe(3);
    expect(st.adv!.floor).toBe(1);
    expect(meta.bp).toBeGreaterThan(0);
    rest(st.team);
    expect(st.team[0].hp).toBeGreaterThan(10);
    expect(st.team[1].hp).toBe(maxHp(st.team[1]));
    expect(makeDoors(9, 9)).toEqual(['boss']);
    expect(isBossFloor(19)).toBe(true);
    for (let f = 0; f < 60; f += 9) {
      const b = advOpponent(9 + f, 9, 'boss', 50, []);
      expect(b.boss).toBe(true);
      expect(b.team.length).toBe(3);
    }
  });
});
