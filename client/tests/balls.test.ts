import { describe, it, expect } from 'vitest';
import { changeBall } from '../src/game/storage';
import { BALLS } from '../src/game/balls';
import { createMon } from '../src/game/mon';
import type { Meta } from '../src/game/types';

describe('balls', () => {
  it('every main-series ball; moving a stored Pokemon costs TP', () => {
    expect(BALLS.length).toBe(28);
    const m = createMon('pikachu', { level: 50 });
    const meta = { tp: 4000 } as Meta;
    expect(changeBall(meta, m, 'duskball')).toBe(true);
    expect(m.ball).toBe('duskball');
    expect(meta.tp).toBe(2500);
    expect(changeBall(meta, m, 'duskball')).toBe(false);
    expect(changeBall(meta, m, 'masterball')).toBe(false); // 3,000 TP
  });
});
