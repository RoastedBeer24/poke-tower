import { describe, it, expect } from 'vitest';
import { newRun, addCaught, afterBattle, DEFAULT_OPTIONS, type BattleContent } from '../src/game/run';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';

// A reload during the steps after a climb battle (growth, catch, rewards) used to start the battle again: exp and
// prize paid twice, the reward pick and evolutions lost. The steps are now kept in run.pending.after
// (RunScreen initialView); the catch must then never be placed twice.
describe('after-battle steps survive a reload', () => {
  it('addCaught places a Pokemon once, even when the catch step is shown again', () => {
    const rng = new Rng(3);
    const run = newRun({ ...DEFAULT_OPTIONS }, createMon('charmander', { level: 5, rng }), 'solo', 9);
    const mon = createMon('pidgey', { level: 4, rng });
    expect(addCaught(run, mon)).toBe('party');
    const again = structuredClone(mon); // the save's copy after a reload
    expect(addCaught(run, again)).toBe('party');
    expect(run.party.filter(m => m.uid === mon.uid)).toHaveLength(1);
    expect(run.stats.caught).toBe(1);
  });
  it('the paid steps are plain data that a save keeps', () => {
    const rng = new Rng(4);
    const run = newRun({ ...DEFAULT_OPTIONS }, createMon('charmander', { level: 5, rng }), 'solo', 10);
    const wild = createMon('pidgey', { level: 3, rng });
    const battle: BattleContent = { kind: 'wild', wild };
    const outcome = { won: true, defeated: [{ species: 'pidgey', level: 3 }], participants: [run.party[0].uid] };
    const res = afterBattle(run, battle, outcome);
    run.pending = { nodeId: 'n', kind: 'battle', data: { type: 'battle', battle }, after: { battle, res, outcome, step: 'growth' } };
    const back = JSON.parse(JSON.stringify(run));
    expect(back.pending.after).toEqual(run.pending.after);
  });
});
