import { describe, it, expect } from 'vitest';
import { changeBall } from '../src/game/storage';
import { BALLS } from '../src/game/balls';
import { createMon } from '../src/game/mon';
import type { Meta } from '../src/game/types';

describe('balls', () => {
  it('every main-series ball; moving a stored Pokemon costs BP', () => {
    expect(BALLS.length).toBe(28);
    const m = createMon('pikachu', { level: 50 });
    const meta = { bp: 400 } as Meta;
    expect(changeBall(meta, m, 'duskball')).toBe(true);
    expect(m.ball).toBe('duskball');
    expect(meta.bp).toBe(250);
    expect(changeBall(meta, m, 'duskball')).toBe(false);
    expect(changeBall(meta, m, 'masterball')).toBe(false); // 300 BP
  });
});
