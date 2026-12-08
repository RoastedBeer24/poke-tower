import { describe, it, expect } from 'vitest';
import { luckPools } from '../src/game/facility/sets';

describe('운빨 대전 pools', () => {
  it('never draws Eviolite (every 운빨 Pokemon is fully evolved)', () => {
    expect(luckPools(false).items).not.toContain('eviolite');
    expect(luckPools(true).items).not.toContain('eviolite');
  });
  it('draws partner-only moves and abilities in doubles only', () => {
    for (const id of ['healpulse', 'floralhealing']) {
      expect(luckPools(false).moves).not.toContain(id);
      expect(luckPools(true).moves).toContain(id);
    }
    for (const id of ['hospitality', 'propellertail', 'stalwart', 'curiousmedicine']) {
      expect(luckPools(false).abilities).not.toContain(id);
      expect(luckPools(true).abilities).toContain(id);
    }
  });
});
