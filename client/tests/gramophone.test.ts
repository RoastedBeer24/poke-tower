import { describe, it, expect } from 'vitest';
import { newHome, homeOf, homeMusic, setHomeMusic, buyDecor, hasGramophone, decorFree, ART_PENDING, GRAMOPHONE, GRAMOPHONE_PRICE } from '../src/game/home';
import type { Meta } from '../src/game/types';

describe('축음기', () => {
  it('changes a place only once it is owned; removing the choice brings the usual track back', () => {
    const m = { tp: GRAMOPHONE_PRICE, home: newHome() } as unknown as Meta, h = homeOf(m);
    setHomeMusic(h, 'day', 'beach');
    expect(homeMusic(h, 'day', [], 0)).toBeUndefined();
    expect(buyDecor(m, GRAMOPHONE).ok).toBe(true);
    expect(hasGramophone(h)).toBe(true);
    expect(homeMusic(h, 'day', [], 0)).toBe('beach');
    expect(homeMusic(h, 'night', [], 0)).toBeUndefined();
    setHomeMusic(h, 'room', '*fav');
    expect(homeMusic(h, 'room', [], 0.9)).toBeUndefined();
    expect(['a', 'b']).toContain(homeMusic(h, 'room', ['a', 'b'], 0.999));
    setHomeMusic(h, 'day', ''); setHomeMusic(h, 'room', '');
    expect(h.music).toBeUndefined();
    if (ART_PENDING.has(GRAMOPHONE)) expect(decorFree(h, GRAMOPHONE)).toBe(0); // no picture yet: can't be put down or given
  });
});
