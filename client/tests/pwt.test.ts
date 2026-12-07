import { describe, it, expect } from 'vitest';
import { startFacility, winBattle } from '../src/game/facility/facility';
import { LuckHost } from '../src/ui/multi/luck';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { banned } from '../src/game/facility/rules';
import type { Meta } from '../src/game/types';

describe('포켓몬 월드 토너먼트', () => {
  it('solo: named trainers with their own fully evolved Pokemon, 3 rounds a tournament', () => {
    const rng = new Rng(2);
    const st = startFacility('pwt', 50, ['garchomp', 'snorlax', 'starmie'].map(s => createMon(s, { level: 40, rng })), 0, 11);
    const meta = { tp: 0 } as Meta;
    expect(st.opponent.title).toMatch(/^8강/);
    for (let i = 0; i < 9; i++) {
      expect(st.opponent.team.length).toBeGreaterThanOrEqual(2);
      expect(st.opponent.team.every(m => !banned(m.species))).toBe(true);
      winBattle(st, meta);
    }
    expect(st.opponent.title).toMatch(/^8강/); // the fourth tournament starts
    expect(meta.tp).toBeGreaterThan(60);
  });
  it('room: 8 entrants, 3 rounds', () => {
    const room = { me: 'a', code: 'PWT00', on: () => () => undefined, send: () => undefined } as never;
    const h = new LuckHost(room, 'A', 'pwt');
    h.handle('b', { t: 'lk-hello', name: 'B' });
    h.handle('a', { t: 'lk-start' });
    h.stop();
    expect(h.state.bracket.length).toBe(8);
    expect(h.state.matches.length).toBe(4);
    for (let g = 0; g < 10 && h.state.phase === 'play'; g++) {
      for (const m of h.state.matches.filter(x => x.winner === undefined)) {
        if (m.pvp) h.handle('b', { t: 'lk-forfeit' });
        else h.handle((h.state.bracket[m.a].user ?? h.state.bracket[m.b].user)!, { t: 'lk-result', id: m.id, won: true });
      }
    }
    expect(h.state.phase).toBe('done');
    expect(h.state.history.length).toBe(4);
  });
});
