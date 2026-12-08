import { describe, it, expect } from 'vitest';
import { parseLog } from '../src/game/battle/text';
import { estimateDamage } from '../src/game/battle/calc';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { namedTrainer } from '../src/game/facility/luck';

describe('battle text and preview', () => {
  it('a miss names the Pokemon that dodged', () => {
    const evs = parseLog(['|-miss|p1a: m0|p2a: m1'], (s, i) => `${s}-${i}`);
    expect(evs.some(e => e.t === 'msg' && e.text === 'p2-1에게는 맞지 않았다!')).toBe(true);
  });
  it('augments of both sides change the damage preview', () => {
    const rng = new Rng(1);
    const a = createMon('charizard', { level: 50, rng, moves: ['flamethrower'] });
    const d = createMon('snorlax', { level: 50, rng });
    const base = estimateDamage('flamethrower', { mon: a, hpPct: 1 }, { mon: d, hpPct: 1 })!;
    const up = estimateDamage('flamethrower', { mon: a, hpPct: 1, augs: { s20: 3 } }, { mon: d, hpPct: 1 })!;
    const guard = estimateDamage('flamethrower', { mon: a, hpPct: 1 }, { mon: d, hpPct: 1, augs: { s22: 3 } })!;
    expect(up.max).toBeGreaterThan(base.max);
    expect(guard.max).toBeLessThan(base.max);
  });
  it('luck opponents are named trainers, no repeats in a bracket', () => {
    const names = Array.from({ length: 31 }, (_, i) => namedTrainer(5, i).name);
    expect(new Set(names).size).toBe(31);
  });
});
