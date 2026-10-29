// A save leaves the text log out (display only), but the simulator kept positions in it: the line of the last move,
// which a move with no move line of its own annotates. Bide failing as it unleashes its energy does that: resumed
// while the foe was biding, the battle crashed right there ("reading 'startsWith'" in attrLastMove) and ended judged by
// HP (found by tests/fuzzBattles).
import { it, expect, vi } from 'vitest';
import { harness, resumeFrom, mon } from './switchHarness';

it('a battle saved while the foe stores energy with Bide resumes, and Bide fails without breaking it', () => {
  const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  try {
    let h = harness({ p1: [mon('gengar', ['nightshade'])], p2: [mon('snorlax', ['bide'])], ai: { p2: 1 } });
    // Two turns first (Bide starts on turn 1, stores on turn 2): the log, and the line of the last move, are long by the
    // time of the save, and on turn 3 Bide goes first (+1 priority) and fails (Night Shade never hurt the Normal type).
    for (let turn = 0; turn < 2; turn++) h.ctl.choose('p1', 0, { kind: 'move', slot: 0 });
    h = resumeFrom(h, h.ctl.snapshot());
    h.ctl.choose('p1', 0, { kind: 'move', slot: 0 });
    expect(err.mock.calls.filter(c => String(c[0]).startsWith('battle error'))).toEqual([]);
    expect(h.msgs.p1.some(m => m.includes('이어 갈 수 없어'))).toBe(false);
    expect(h.log().some(l => l.startsWith('|-fail|p2a'))).toBe(true);
    expect(h.ctl.s.battle.turn).toBe(4);
  } finally {
    err.mockRestore();
  }
});

it('a battle never stalls when the simulator breaks and recovery leaves nobody to ask', () => {
  const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  try {
    const h = harness({ p1: [mon('machamp', ['closecombat'])], p2: [mon('snorlax', ['tackle'])], ai: { p2: 1 } });
    // A broken turn: the simulator throws while the turn resolves and keeps throwing.
    const b = h.ctl.s.battle as unknown as { commitChoices: () => void };
    b.commitChoices = () => { throw new Error('broken effect'); };
    h.ctl.s.autoChoose = () => { throw new Error('still broken'); };
    h.ctl.choose('p1', 0, { kind: 'move', slot: 0 });
    expect(h.ctl.done).toBe(true);
    expect(h.msgs.p1.some(m => m.includes('이어 갈 수 없어'))).toBe(true);
  } finally {
    err.mockRestore();
  }
});
